// lib/parseBody.js
// Vercel normalmente parsea automáticamente el body JSON en funciones
// serverless cuando el Content-Type es application/json, dejándolo listo
// en req.body. Sin embargo, esto puede variar según el runtime exacto
// (ej. al usar `vercel dev` localmente, o si el cliente no envía el
// header correcto). Para no depender de ese comportamiento implícito,
// esta función se asegura de siempre devolver un objeto JSON parseado,
// o un objeto vacío si no hay body — nunca undefined y nunca lanza
// una excepción no controlada por JSON malformado.

async function obtenerBodyJson(req) {
  // Si el runtime ya lo parseó como objeto, lo usamos tal cual.
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body;
  }

  // Si llegó como string (algunos runtimes lo dejan así), lo parseamos.
  if (typeof req.body === "string") {
    if (req.body.trim().length === 0) return {};
    try {
      return JSON.parse(req.body);
    } catch (_) {
      return {};
    }
  }

  // Último recurso: leer el stream crudo de la petición.
  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const texto = Buffer.concat(chunks).toString("utf8").trim();
    if (texto.length === 0) return {};
    return JSON.parse(texto);
  } catch (_) {
    return {};
  }
}

module.exports = { obtenerBodyJson };
