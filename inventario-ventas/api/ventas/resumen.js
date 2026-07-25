// api/ventas/resumen.js
// GET /api/ventas/resumen -> datos agregados para el dashboard:
//   - productos con stock bajo (stock_actual <= stock_minimo)
//   - total vendido hoy y cantidad de ventas hoy
//
// Se separa del resto de /api/ventas porque agrega datos de DOS tablas
// (productos y ventas) con un propósito distinto (resumen, no CRUD).

const { db } = require("../../db");
const { productos, ventas } = require("../../db/schema");
const { gte, sql } = require("drizzle-orm");

module.exports = async (req, res) => {
  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return res.status(405).json({ error: `Método ${req.method} no permitido.` });
    }

    // Productos con stock en o por debajo de su umbral configurado.
    // Se compara la propia columna stock_actual contra stock_minimo con
    // SQL crudo dentro del where, ya que Drizzle no tiene un helper para
    // comparar dos columnas entre sí directamente con los operadores
    // importados (lte/gte comparan una columna contra un valor fijo).
    const productosStockBajo = await db
      .select()
      .from(productos)
      .where(sql`${productos.stockActual} <= ${productos.stockMinimo}`)
      .orderBy(productos.stockActual);

    // Ventas del día calendario actual (hora del servidor de Neon, UTC
    // por defecto). Se usa un rango [inicio del día, ahora] en vez de
    // funciones de fecha específicas del cliente para mantenerlo simple.
    const inicioDelDia = new Date();
    inicioDelDia.setUTCHours(0, 0, 0, 0);

    const ventasHoy = await db
      .select()
      .from(ventas)
      .where(gte(ventas.fecha, inicioDelDia));

    const totalVendidoHoy = ventasHoy.reduce((suma, v) => suma + Number(v.total), 0);

    return res.status(200).json({
      productosStockBajo,
      cantidadStockBajo: productosStockBajo.length,
      ventasHoy: ventasHoy.length,
      totalVendidoHoy,
    });
  } catch (err) {
    console.error("Error en /api/ventas/resumen:", err);
    return res.status(500).json({ error: "Error interno del servidor." });
  }
};
