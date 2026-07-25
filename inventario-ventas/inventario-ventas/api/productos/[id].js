// api/productos/[id].js
// PUT    /api/productos/:id -> edita un producto existente
// DELETE /api/productos/:id -> elimina un producto
//
// El nombre de archivo [id].js es una convención de Vercel para rutas
// dinámicas: captura el segmento de la URL en req.query.id

const { db } = require("../../db");
const { productos, ventas } = require("../../db/schema");
const { validarProducto } = require("../../lib/validaciones");
const { obtenerBodyJson } = require("../../lib/parseBody");
const { eq, and, ne } = require("drizzle-orm");

module.exports = async (req, res) => {
  try {
    const id = Number(req.query.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "ID de producto inválido." });
    }

    if (req.method === "PUT") {
      req.body = await obtenerBodyJson(req);
      return await editarProducto(req, res, id);
    }

    if (req.method === "DELETE") {
      return await eliminarProducto(req, res, id);
    }

    res.setHeader("Allow", "PUT, DELETE");
    return res.status(405).json({ error: `Método ${req.method} no permitido.` });
  } catch (err) {
    console.error("Error en /api/productos/[id]:", err);
    return res.status(500).json({ error: "Error interno del servidor." });
  }
};

async function editarProducto(req, res, id) {
  const resultado = validarProducto(req.body);

  if (!resultado.valido) {
    return res.status(400).json({ error: "Datos de producto inválidos.", detalles: resultado.errores });
  }

  const datos = resultado.datos;

  // Confirmar que el producto existe.
  const [actual] = await db.select().from(productos).where(eq(productos.id, id)).limit(1);
  if (!actual) {
    return res.status(404).json({ error: `No existe un producto con ID ${id}.` });
  }

  // Si cambia el EAN, verificar que no choque con OTRO producto.
  const duplicado = await db
    .select({ id: productos.id })
    .from(productos)
    .where(and(eq(productos.codigoEan, datos.codigoEan), ne(productos.id, id)))
    .limit(1);

  if (duplicado.length > 0) {
    return res.status(409).json({
      error: `Ya existe otro producto con el código EAN ${datos.codigoEan}.`,
    });
  }

  const [actualizado] = await db
    .update(productos)
    .set({
      codigoEan: datos.codigoEan,
      nombre: datos.nombre,
      categoria: datos.categoria,
      precioCompra: String(datos.precioCompra),
      precioVenta: String(datos.precioVenta),
      stockActual: datos.stockActual,
      stockMinimo: datos.stockMinimo,
      actualizadoEn: new Date(),
    })
    .where(eq(productos.id, id))
    .returning();

  return res.status(200).json({ producto: actualizado });
}

async function eliminarProducto(req, res, id) {
  const [actual] = await db.select().from(productos).where(eq(productos.id, id)).limit(1);
  if (!actual) {
    return res.status(404).json({ error: `No existe un producto con ID ${id}.` });
  }

  // Verificar si tiene ventas asociadas. La foreign key con "restrict" ya
  // lo impediría a nivel de base de datos, pero lo comprobamos antes para
  // devolver un mensaje claro en vez de un error genérico de SQL.
  const [ventaAsociada] = await db
    .select({ id: ventas.id })
    .from(ventas)
    .where(eq(ventas.productoId, id))
    .limit(1);

  if (ventaAsociada) {
    return res.status(409).json({
      error:
        "No se puede eliminar este producto porque tiene ventas registradas en el historial. " +
        "Si ya no lo vendes, considera dejarlo con stock en 0 en vez de eliminarlo.",
    });
  }

  await db.delete(productos).where(eq(productos.id, id));

  return res.status(200).json({ mensaje: "Producto eliminado correctamente." });
}
