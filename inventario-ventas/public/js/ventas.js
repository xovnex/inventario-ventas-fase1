// public/js/ventas.js
// Lógica de la página ventas.html: buscar producto por EAN (escaneado o
// manual), mostrar detalle, confirmar cantidad, y registrar la venta.

let productoEncontrado = null;
const ventasRecientesSesion = [];

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btn-escanear-venta").addEventListener("click", () => {
    EscanerCodigoBarras.abrir({
      onResultado: (codigo) => {
        document.getElementById("codigoEanVenta").value = codigo;
        buscarProducto(codigo);
      },
      onError: (mensaje) => {
        mostrarMensaje("mensaje-global", mensaje, "error");
      },
    });
  });

  document.getElementById("btn-buscar-manual").addEventListener("click", () => {
    const codigo = document.getElementById("codigoEanVenta").value.trim();
    if (!codigo) {
      mostrarMensaje("mensaje-global", "Ingresa un código EAN para buscar.", "error");
      return;
    }
    buscarProducto(codigo);
  });

  document.getElementById("cantidadVenta").addEventListener("input", actualizarTotalVenta);
  document.getElementById("btn-confirmar-venta").addEventListener("click", confirmarVenta);
  document.getElementById("btn-cancelar-venta").addEventListener("click", resetearBusqueda);
});

async function buscarProducto(codigoEan) {
  limpiarMensaje("mensaje-global");
  try {
    const { producto } = await apiFetch(`/api/productos?codigoEan=${encodeURIComponent(codigoEan)}`);
    productoEncontrado = producto;
    mostrarProductoEncontrado(producto);
  } catch (err) {
    productoEncontrado = null;
    mostrarMensaje("mensaje-global", err.message, "error");
  }
}

function mostrarProductoEncontrado(producto) {
  document.getElementById("seccion-buscar").style.display = "none";
  document.getElementById("seccion-confirmar").style.display = "block";

  const stockBajo = producto.stockActual <= producto.stockMinimo;
  document.getElementById("detalle-producto").innerHTML = `
    <div class="producto-item" style="border-bottom:none; padding-top:0;">
      <div class="producto-info">
        <h3>${escaparHtml(producto.nombre)}</h3>
        <p>EAN: ${escaparHtml(producto.codigoEan)}</p>
        <p>Stock disponible: ${producto.stockActual} unidades ${stockBajo ? '<span class="badge badge-stock-bajo">Stock bajo</span>' : ""}</p>
      </div>
      <div>
        <p class="producto-precio">${formatearMoneda(producto.precioVenta)}</p>
      </div>
    </div>
  `;

  const cantidadInput = document.getElementById("cantidadVenta");
  cantidadInput.value = 1;
  cantidadInput.max = producto.stockActual;
  actualizarTotalVenta();
}

function actualizarTotalVenta() {
  if (!productoEncontrado) return;
  const cantidad = Number(document.getElementById("cantidadVenta").value) || 0;
  const total = cantidad * Number(productoEncontrado.precioVenta);
  document.getElementById("total-venta").textContent = `Total: ${formatearMoneda(total)}`;
}

async function confirmarVenta() {
  if (!productoEncontrado) return;
  limpiarMensaje("mensaje-global");

  const cantidad = Number(document.getElementById("cantidadVenta").value);

  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    mostrarMensaje("mensaje-global", "La cantidad debe ser un número entero mayor a 0.", "error");
    return;
  }

  if (cantidad > productoEncontrado.stockActual) {
    mostrarMensaje(
      "mensaje-global",
      `No hay stock suficiente. Disponible: ${productoEncontrado.stockActual}, solicitado: ${cantidad}.`,
      "error"
    );
    return;
  }

  const btnConfirmar = document.getElementById("btn-confirmar-venta");
  btnConfirmar.disabled = true;
  btnConfirmar.textContent = "Registrando...";

  try {
    const { venta, producto } = await apiFetch("/api/ventas", {
      method: "POST",
      body: { codigoEan: productoEncontrado.codigoEan, cantidad },
    });

    mostrarMensaje(
      "mensaje-global",
      `Venta registrada: ${venta.cantidad} x ${venta.nombreProducto} — ${formatearMoneda(venta.total)}. Stock restante: ${producto.stockActual}.`,
      "exito"
    );

    agregarVentaReciente(venta);
    resetearBusqueda();
  } catch (err) {
    mostrarMensaje("mensaje-global", err.message, "error");
  } finally {
    btnConfirmar.disabled = false;
    btnConfirmar.textContent = "Confirmar venta";
  }
}

function agregarVentaReciente(venta) {
  ventasRecientesSesion.unshift(venta);
  if (ventasRecientesSesion.length > 10) ventasRecientesSesion.pop();

  const seccion = document.getElementById("seccion-recientes");
  seccion.style.display = "block";

  document.getElementById("lista-ventas-recientes").innerHTML = ventasRecientesSesion
    .map((v) => {
      const fecha = new Date(v.fecha);
      const horaTexto = isNaN(fecha.getTime())
        ? ""
        : ` — ${fecha.toLocaleTimeString("es-PE")}`;
      return `
      <div class="producto-item">
        <div class="producto-info">
          <h3>${escaparHtml(v.nombreProducto)}</h3>
          <p>${v.cantidad} unidad(es)${horaTexto}</p>
        </div>
        <div class="producto-precio">${formatearMoneda(v.total)}</div>
      </div>
    `;
    })
    .join("");
}

function resetearBusqueda() {
  productoEncontrado = null;
  document.getElementById("codigoEanVenta").value = "";
  document.getElementById("seccion-buscar").style.display = "block";
  document.getElementById("seccion-confirmar").style.display = "none";
}
