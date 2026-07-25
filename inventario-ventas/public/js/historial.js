// public/js/historial.js
// Lógica de la página historial.html: resumen del día y listado completo
// de ventas registradas (más recientes primero).

document.addEventListener("DOMContentLoaded", () => {
  cargarResumen();
  cargarHistorial();
});

async function cargarResumen() {
  const contenedor = document.getElementById("resumen-historial");
  try {
    const resumen = await apiFetch("/api/ventas/resumen");
    contenedor.innerHTML = `
      <h2 style="margin-top:0;">Resumen de hoy</h2>
      <p>🧾 ${resumen.ventasHoy} venta(s) registrada(s)</p>
      <p>💰 Total vendido: ${formatearMoneda(resumen.totalVendidoHoy)}</p>
    `;
  } catch (err) {
    contenedor.innerHTML = `<p class="texto-suave">No se pudo cargar el resumen del día.</p>`;
  }
}

async function cargarHistorial() {
  const contenedor = document.getElementById("lista-historial");
  try {
    const { ventas } = await apiFetch("/api/ventas?limite=200");
    renderizarHistorial(ventas);
  } catch (err) {
    contenedor.innerHTML = "";
    mostrarMensaje("mensaje-global", err.message, "error");
  }
}

function renderizarHistorial(ventas) {
  const contenedor = document.getElementById("lista-historial");

  if (!ventas || ventas.length === 0) {
    contenedor.innerHTML = `<p class="texto-suave">Aún no hay ventas registradas.</p>`;
    return;
  }

  contenedor.innerHTML = ventas
    .map((v) => {
      const fecha = new Date(v.fecha);
      const fechaTexto = isNaN(fecha.getTime())
        ? ""
        : fecha.toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" });

      return `
        <div class="producto-item">
          <div class="producto-info">
            <h3>${escaparHtml(v.nombreProducto)}</h3>
            <p>EAN: ${escaparHtml(v.codigoEan)} · ${v.cantidad} unidad(es)</p>
            <p>${fechaTexto}</p>
          </div>
          <div class="producto-precio">${formatearMoneda(v.total)}</div>
        </div>
      `;
    })
    .join("");
}
