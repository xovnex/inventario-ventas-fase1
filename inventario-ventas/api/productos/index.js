// api/productos/index.js
// GET  /api/productos       -> lista todos los productos
// POST /api/productos       -> crea un producto nuevo
//
// Esta función corre en Vercel como Serverless Function. Nunca se ejecuta
// en el navegador, así que puede usar DATABASE_URL de forma segura.

const { db } = require("../../db");
const { productos } = require("../../db/schema");
const { validarProducto } = require("../../lib/validaciones");
const { obtenerBodyJson } = require("../../lib/parseBody");
const { eq, asc } = require("drizzle-orm");

module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      return await listarProductos(req, res);
    }

    if (req.method === "POST") {
      req.body = await obtenerBodyJson(req);
      return await crearProducto(req, res);
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: `Método ${req.method} no permitido.` });
  } catch (err) {
    console.error("Error en /api/productos:", err);
    return res.status(500).json({ error: "Error interno del servidor." });
  }
};

async function listarProductos(req, res) {
  const filas = await db
    .select()
    .from(productos)
    .orderBy(asc(productos.nombre));

  return res.status(200).json({ productos: filas });
}

async function crearProducto(req, res) {
  const resultado = validarProducto(req.body);

  if (!resultado.valido) {
    return res.status(400).json({ error: "Datos de producto inválidos.", detalles: resultado.errores });
  }

  const datos = resultado.datos;

  // Verificar que el código EAN no esté ya registrado (evita duplicados
  // silenciosos que confundirían el escaneo de ventas más adelante).
  const existente = await db
    .select({ id: productos.id })
    .from(productos)
    .where(eq(productos.codigoEan, datos.codigoEan))
    .limit(1);

  if (existente.length > 0) {
    return res.status(409).json({
      error: `Ya existe un producto con el código EAN ${datos.codigoEan}.`,
    });
  }

  const [nuevo] = await db
    .insert(productos)
    .values({
      codigoEan: datos.codigoEan,
      nombre: datos.nombre,
      categoria: datos.categoria,
      precioCompra: String(datos.precioCompra),
      precioVenta: String(datos.precioVenta),
      stockActual: datos.stockActual,
      stockMinimo: datos.stockMinimo,
    })
    .returning();

  return res.status(201).json({ producto: nuevo });
}
