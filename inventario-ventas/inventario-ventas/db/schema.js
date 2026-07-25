// db/schema.js
// Definición de las tablas de la base de datos usando Drizzle ORM.
// Este archivo es la única "fuente de verdad" del esquema.
// Cualquier cambio en la estructura de la base debe hacerse aquí,
// y luego generar/aplicar una migración (ver README para el comando).

const {
  pgTable,
  serial,
  varchar,
  integer,
  numeric,
  timestamp,
  index,
} = require("drizzle-orm/pg-core");

// ---------------------------------------------------------------------
// Tabla: productos
// ---------------------------------------------------------------------
const productos = pgTable(
  "productos",
  {
    id: serial("id").primaryKey(),

    // Código EAN (8, 12 o 13 dígitos según estándar). Se guarda como texto
    // porque puede tener ceros a la izquierda y no es un valor aritmético.
    codigoEan: varchar("codigo_ean", { length: 20 }).notNull().unique(),

    nombre: varchar("nombre", { length: 200 }).notNull(),

    categoria: varchar("categoria", { length: 100 }),

    // numeric en vez de float: evita errores de redondeo con dinero.
    precioCompra: numeric("precio_compra", { precision: 10, scale: 2 }).notNull(),
    precioVenta: numeric("precio_venta", { precision: 10, scale: 2 }).notNull(),

    stockActual: integer("stock_actual").notNull().default(0),

    // Umbral configurable por producto para alertas de stock bajo.
    // Si es NULL, se usa un umbral global por defecto (ver lib/validaciones.js).
    stockMinimo: integer("stock_minimo").notNull().default(5),

    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (tabla) => ({
    // Índice para búsquedas rápidas al escanear un código.
    codigoEanIdx: index("idx_productos_codigo_ean").on(tabla.codigoEan),
  })
);

// ---------------------------------------------------------------------
// Tabla: ventas
// ---------------------------------------------------------------------
const ventas = pgTable(
  "ventas",
  {
    id: serial("id").primaryKey(),

    productoId: integer("producto_id")
      .notNull()
      .references(() => productos.id, { onDelete: "restrict" }),

    // Se duplica el nombre y el código EAN al momento de la venta.
    // Esto es intencional: si el producto se edita o elimina después,
    // el historial de ventas debe seguir mostrando lo que realmente
    // se vendió ese día (integridad histórica).
    nombreProducto: varchar("nombre_producto", { length: 200 }).notNull(),
    codigoEan: varchar("codigo_ean", { length: 20 }).notNull(),

    cantidad: integer("cantidad").notNull(),
    precioUnitario: numeric("precio_unitario", { precision: 10, scale: 2 }).notNull(),
    total: numeric("total", { precision: 10, scale: 2 }).notNull(),

    fecha: timestamp("fecha").notNull().defaultNow(),
  },
  (tabla) => ({
    fechaIdx: index("idx_ventas_fecha").on(tabla.fecha),
    productoIdx: index("idx_ventas_producto_id").on(tabla.productoId),
  })
);

module.exports = { productos, ventas };
