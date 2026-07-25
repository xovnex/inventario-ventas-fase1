// lib/validaciones.js
// Validaciones compartidas por las API routes. El objetivo es que NINGÚN
// dato corrupto (ej. un escaneo fallido, un campo vacío, un número negativo)
// llegue a tocar la base de datos.

const STOCK_MINIMO_GLOBAL_POR_DEFECTO = 5;

/**
 * Valida que un código EAN tenga un formato aceptable.
 * Estándares comunes: EAN-8 (8 dígitos), EAN-13 (13 dígitos), UPC-A (12 dígitos).
 * Se acepta cualquiera de esas longitudes, solo dígitos.
 */
function validarCodigoEan(codigo) {
  if (typeof codigo !== "string") return { valido: false, error: "El código EAN debe ser texto." };

  const limpio = codigo.trim();

  if (limpio.length === 0) {
    return { valido: false, error: "El código EAN no puede estar vacío." };
  }

  if (!/^\d+$/.test(limpio)) {
    return { valido: false, error: "El código EAN solo puede contener dígitos." };
  }

  if (![8, 12, 13].includes(limpio.length)) {
    return {
      valido: false,
      error: `Longitud de código EAN inválida (${limpio.length} dígitos). Se esperaba 8, 12 o 13.`,
    };
  }

  return { valido: true, valor: limpio };
}

/**
 * Valida los datos de un producto nuevo o editado.
 * Devuelve { valido, errores, datos } donde `datos` ya viene normalizado
 * (strings recortados, números convertidos) si valido === true.
 */
function validarProducto(body) {
  const errores = [];

  if (!body || typeof body !== "object") {
    return { valido: false, errores: ["Cuerpo de la petición vacío o inválido."] };
  }

  const eanCheck = validarCodigoEan(body.codigoEan ?? "");
  if (!eanCheck.valido) errores.push(eanCheck.error);

  const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
  if (nombre.length < 2) {
    errores.push("El nombre del producto debe tener al menos 2 caracteres.");
  }

  const precioCompra = Number(body.precioCompra);
  if (!Number.isFinite(precioCompra) || precioCompra < 0) {
    errores.push("El precio de compra debe ser un número mayor o igual a 0.");
  }

  const precioVenta = Number(body.precioVenta);
  if (!Number.isFinite(precioVenta) || precioVenta < 0) {
    errores.push("El precio de venta debe ser un número mayor o igual a 0.");
  }

  if (
    Number.isFinite(precioCompra) &&
    Number.isFinite(precioVenta) &&
    precioVenta < precioCompra
  ) {
    // No es un error bloqueante, pero lo señalamos como advertencia dentro
    // del array de errores "suaves" solo si el caller decide tratarlo así.
    // Para mantenerlo simple en esta fase, lo dejamos pasar sin bloquear.
  }

  let stockActual = body.stockActual === undefined ? 0 : Number(body.stockActual);
  if (!Number.isInteger(stockActual) || stockActual < 0) {
    errores.push("El stock actual debe ser un número entero mayor o igual a 0.");
  }

  let stockMinimo =
    body.stockMinimo === undefined || body.stockMinimo === null || body.stockMinimo === ""
      ? STOCK_MINIMO_GLOBAL_POR_DEFECTO
      : Number(body.stockMinimo);
  if (!Number.isInteger(stockMinimo) || stockMinimo < 0) {
    errores.push("El stock mínimo debe ser un número entero mayor o igual a 0.");
  }

  const categoria =
    typeof body.categoria === "string" && body.categoria.trim().length > 0
      ? body.categoria.trim()
      : null;

  if (errores.length > 0) {
    return { valido: false, errores };
  }

  return {
    valido: true,
    errores: [],
    datos: {
      codigoEan: eanCheck.valor,
      nombre,
      categoria,
      precioCompra,
      precioVenta,
      stockActual,
      stockMinimo,
    },
  };
}

/**
 * Valida los datos para registrar una venta.
 */
function validarVenta(body) {
  const errores = [];

  if (!body || typeof body !== "object") {
    return { valido: false, errores: ["Cuerpo de la petición vacío o inválido."] };
  }

  const eanCheck = validarCodigoEan(body.codigoEan ?? "");
  if (!eanCheck.valido) errores.push(eanCheck.error);

  const cantidad = Number(body.cantidad);
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    errores.push("La cantidad debe ser un número entero mayor a 0.");
  }

  if (errores.length > 0) {
    return { valido: false, errores };
  }

  return {
    valido: true,
    errores: [],
    datos: {
      codigoEan: eanCheck.valor,
      cantidad,
    },
  };
}

module.exports = {
  validarCodigoEan,
  validarProducto,
  validarVenta,
  STOCK_MINIMO_GLOBAL_POR_DEFECTO,
};
