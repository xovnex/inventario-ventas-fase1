// api/ventas/index.js
// GET  /api/ventas         -> historial de ventas (más recientes primero)
// POST /api/ventas         -> registra una venta: busca el producto por
//                             EAN, descuenta stock, guarda el registro.
//
// NOTA TÉCNICA IMPORTANTE sobre atomicidad:
// El driver "neon-http" (usado en db/index.js) NO soporta transacciones
// interactivas, y su modo sql.transaction([...]) arma todas las queries
// de antemano, por lo que no puede decidir condicionalmente en base al
// resultado de una query anterior (ej. "solo descuenta si hay stock").
// Además, dos ventas simultáneas del mismo producto podrían generar una
// condición de carrera si primero se LEE el stock y luego se ESCRIBE.
//
// Solución: se usa una única sentencia UPDATE atómica con condición
// (WHERE stock_actual >= cantidad). Postgres garantiza que esta
// operación es atómica por sí misma a nivel de fila, sin necesidad de
// una transacción explícita, y es inmune a condiciones de carrera:
// si dos ventas llegan al mismo tiempo, Postgres las serializa a nivel
// de fila y la segunda ve el stock ya actualizado por la primera.
// Si el UPDATE no afecta ninguna fila, significa que no había stock
// suficiente (o el producto no existe), y no se guarda la venta.

const { db, sql } = require("../../db");
const { ventas, productos } = require("../../db/schema");
const { validarVenta } = require("../../lib/validaciones");
const { obtenerBodyJson } = require("../../lib/parseBody");
const { eq, desc } = require("drizzle-orm");

module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      return await listarVentas(req, res);
    }

    if (req.method === "POST") {
      req.body = await obtenerBodyJson(req);
      return await registrarVenta(req, res);
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: `Método ${req.method} no permitido.` });
  } catch (err) {
    console.error("Error en /api/ventas:", err);
    return res.status(500).json({ error: "Error interno del servidor." });
  }
};

async function listarVentas(req, res) {
  // Límite razonable por defecto para no traer un historial gigante de
  // una vez; el query param ?limite= permite pedir más si hace falta.
  const limiteSolicitado = Number(req.query.limite);
  const limite = Number.isInteger(limiteSolicitado) && limiteSolicitado > 0
    ? Math.min(limiteSolicitado, 500)
    : 100;

  const filas = await db
    .select()
    .from(ventas)
    .orderBy(desc(ventas.fecha))
    .limit(limite);

  return res.status(200).json({ ventas: filas });
}

async function registrarVenta(req, res) {
  const resultado = validarVenta(req.body);

  if (!resultado.valido) {
    return res.status(400).json({ error: "Datos de venta inválidos.", detalles: resultado.errores });
  }

  const { codigoEan, cantidad } = resultado.datos;

  // 1. Buscar el producto por EAN (fuera de la actualización atómica,
  //    solo para poder dar un mensaje de error claro si no existe).
  const [producto] = await db
    .select()
    .from(productos)
    .where(eq(productos.codigoEan, codigoEan))
    .limit(1);

  if (!producto) {
    return res.status(404).json({
      error: `No se encontró ningún producto con el código EAN ${codigoEan}. Verifica que esté registrado en el catálogo.`,
    });
  }

  // 2. Descuento atómico y seguro ante condiciones de carrera: el UPDATE
  //    solo afecta una fila si el stock actual alcanza para la cantidad
  //    pedida. Se usa SQL crudo (vía el cliente `sql` de Neon) en vez de
  //    los helpers de Drizzle porque necesitamos la condición dentro del
  //    propio WHERE, comparando contra el valor ya almacenado en la fila.
  const filasActualizadas = await sql`
    UPDATE productos
    SET stock_actual = stock_actual - ${cantidad},
        actualizado_en = now()
    WHERE id = ${producto.id}
      AND stock_actual >= ${cantidad}
    RETURNING *
  `;

  if (filasActualizadas.length === 0) {
    return res.status(409).json({
      error: `Stock insuficiente para "${producto.nombre}". Stock actual: ${producto.stockActual}, cantidad solicitada: ${cantidad}.`,
    });
  }

  const productoActualizado = filasActualizadas[0];

  // 3. Registrar la venta. Si este paso fallara después de haber
  //    descontado el stock (muy improbable, pero posible ante un corte
  //    de red), el stock quedaría descontado sin venta registrada.
  //    Se prioriza no perder nunca el descuento de stock real (que
  //    refleja la salida física del producto) antes que la posibilidad
  //    remota de un registro huérfano, que además queda visible para
  //    revisión manual en los logs del servidor.
  let nuevaVenta;
  try {
    const precioUnitario = Number(producto.precioVenta);
    const total = precioUnitario * cantidad;

    [nuevaVenta] = await db
      .insert(ventas)
      .values({
        productoId: producto.id,
        nombreProducto: producto.nombre,
        codigoEan: producto.codigoEan,
        cantidad,
        precioUnitario: String(precioUnitario),
        total: String(total),
      })
      .returning();
  } catch (errorVenta) {
    console.error(
      `ALERTA: el stock del producto ${producto.id} (${producto.nombre}) ya fue descontado en ${cantidad} unidades, ` +
        `pero no se pudo guardar el registro de venta. Revisar manualmente. Error:`,
      errorVenta
    );
    return res.status(500).json({
      error:
        "El stock se descontó pero hubo un problema al guardar el registro de la venta. " +
        "Por favor verifica el stock del producto e informa a soporte si es necesario.",
    });
  }

  return res.status(201).json({
    venta: nuevaVenta,
    producto: productoActualizado,
  });
}
