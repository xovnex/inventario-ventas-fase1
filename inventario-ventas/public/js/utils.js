// public/js/utils.js
// Funciones compartidas por todas las páginas del frontend.

/**
 * Wrapper de fetch que asume JSON en request/response y lanza un error
 * legible si la API responde con un código de error.
 */
async function apiFetch(url, opciones = {}) {
  const config = {
    ...opciones,
    headers: {
      "Content-Type": "application/json",
      ...(opciones.headers || {}),
    },
  };

  if (config.body && typeof config.body !== "string") {
    config.body = JSON.stringify(config.body);
  }

  const respuesta = await fetch(url, config);
  let datos = null;

  try {
    datos = await respuesta.json();
  } catch (_) {
    // Respuesta sin cuerpo JSON (ej. algunos 204), lo dejamos como null.
  }

  if (!respuesta.ok) {
    const mensaje =
      (datos && (datos.error || (datos.detalles && datos.detalles.join(" ")))) ||
      `Error ${respuesta.status} al conectar con el servidor.`;
    throw new Error(mensaje);
  }

  return datos;
}

function formatearMoneda(valor) {
  const num = Number(valor);
  return `S/ ${num.toFixed(2)}`;
}

function mostrarMensaje(contenedorId, texto, tipo = "error") {
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return;
  contenedor.innerHTML = `<div class="mensaje mensaje-${tipo === "error" ? "error" : "exito"}">${escaparHtml(texto)}</div>`;

  if (tipo === "exito") {
    setTimeout(() => {
      contenedor.innerHTML = "";
    }, 3500);
  }
}

function limpiarMensaje(contenedorId) {
  const contenedor = document.getElementById(contenedorId);
  if (contenedor) contenedor.innerHTML = "";
}

function escaparHtml(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}
