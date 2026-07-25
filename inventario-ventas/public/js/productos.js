// public/js/productos.js
// Lógica de la página productos.html: listar, crear, editar y eliminar.

document.addEventListener("DOMContentLoaded", () => {
  cargarProductos();

  document.getElementById("form-producto").addEventListener("submit", manejarCrearProducto);
  document.getElementById("form-editar").addEventListener("submit", manejarEditarProducto);
  document.getElementById("btn-eliminar").addEventListener("click", manejarEliminarProducto);
  document.getElementById("cerrar-modal").addEventListener("click", cerrarModal);

  document.getElementById("btn-escanear-nuevo").addEventListener("click", () => {
    EscanerCodigoBarras.abrir({
      onResultado: (codigo) => {
        document.getElementById("codigoEan").value = codigo;
      },
      onError: (mensaje) => {
        mostrarMensaje("mensaje-global", mensaje, "error");
      },
    });
  });

  document.getElementById("btn-escanear-editar").addEventListener("click", () => {
    EscanerCodigoBarras.abrir({
      onResultado: (codigo) => {
        document.getElementById("editar-codigoEan").value = codigo;
      },
      onError: (mensaje) => {
        mostrarMensaje("mensaje-modal", mensaje, "error");
      },
    });
  });
});

async function cargarProductos() {
  const contenedor = document.getElementById("lista-productos");
  try {
    const { productos } = await apiFetch("/api/productos");
    renderizarProductos(productos);
  } catch (err) {
    contenedor.innerHTML = "";
    mostrarMensaje("mensaje-global", err.message, "error");
  }
}

function renderizarProductos(productos) {
  const contenedor = document.getElementById("lista-productos");

  if (!productos || productos.length === 0) {
    contenedor.innerHTML = `<p class="texto-suave">Aún no has registrado productos.</p>`;
    return;
  }

  contenedor.innerHTML = productos
    .map((p) => {
      const stockBajo = p.stockActual <= p.stockMinimo;
      const badge = stockBajo
        ? `<span class="badge badge-stock-bajo">Stock bajo</span>`
        : `<span class="badge badge-stock-ok">OK</span>`;

      return `
        <div class="producto-item">
          <div class="producto-info">
            <h3>${escaparHtml(p.nombre)}</h3>
            <p>EAN: ${escaparHtml(p.codigoEan)} ${p.categoria ? "· " + escaparHtml(p.categoria) : ""}</p>
            <p>Stock: ${p.stockActual} unidades ${badge}</p>
          </div>
          <div>
            <p class="producto-precio">${formatearMoneda(p.precioVenta)}</p>
            <button class="btn btn-secundario btn-pequeno" onclick="abrirModalEdicion(${p.id})">Editar</button>
          </div>
        </div>
      `;
    })
    .join("");

  // Guardamos los productos en memoria para poder abrir el modal de
  // edición sin volver a pedirlos al servidor.
  window.__productosCache = productos;
}

async function manejarCrearProducto(evento) {
  evento.preventDefault();
  limpiarMensaje("mensaje-global");

  const form = evento.target;
  const payload = {
    codigoEan: form.codigoEan.value.trim(),
    nombre: form.nombre.value.trim(),
    categoria: form.categoria.value.trim(),
    precioCompra: form.precioCompra.value,
    precioVenta: form.precioVenta.value,
    stockActual: form.stockActual.value,
    stockMinimo: form.stockMinimo.value,
  };

  try {
    await apiFetch("/api/productos", { method: "POST", body: payload });
    mostrarMensaje("mensaje-global", "Producto guardado correctamente.", "exito");
    form.reset();
    document.getElementById("stockActual").value = 0;
    document.getElementById("stockMinimo").value = 5;
    await cargarProductos();
  } catch (err) {
    mostrarMensaje("mensaje-global", err.message, "error");
  }
}

function abrirModalEdicion(id) {
  const producto = (window.__productosCache || []).find((p) => p.id === id);
  if (!producto) return;

  document.getElementById("editar-id").value = producto.id;
  document.getElementById("editar-codigoEan").value = producto.codigoEan;
  document.getElementById("editar-nombre").value = producto.nombre;
  document.getElementById("editar-categoria").value = producto.categoria || "";
  document.getElementById("editar-precioCompra").value = producto.precioCompra;
  document.getElementById("editar-precioVenta").value = producto.precioVenta;
  document.getElementById("editar-stockActual").value = producto.stockActual;
  document.getElementById("editar-stockMinimo").value = producto.stockMinimo;

  limpiarMensaje("mensaje-modal");
  document.getElementById("modal-editar").classList.add("visible");
}

function cerrarModal() {
  document.getElementById("modal-editar").classList.remove("visible");
}

async function manejarEditarProducto(evento) {
  evento.preventDefault();
  limpiarMensaje("mensaje-modal");

  const id = document.getElementById("editar-id").value;
  const payload = {
    codigoEan: document.getElementById("editar-codigoEan").value.trim(),
    nombre: document.getElementById("editar-nombre").value.trim(),
    categoria: document.getElementById("editar-categoria").value.trim(),
    precioCompra: document.getElementById("editar-precioCompra").value,
    precioVenta: document.getElementById("editar-precioVenta").value,
    stockActual: document.getElementById("editar-stockActual").value,
    stockMinimo: document.getElementById("editar-stockMinimo").value,
  };

  try {
    await apiFetch(`/api/productos/${id}`, { method: "PUT", body: payload });
    cerrarModal();
    mostrarMensaje("mensaje-global", "Producto actualizado correctamente.", "exito");
    await cargarProductos();
  } catch (err) {
    mostrarMensaje("mensaje-modal", err.message, "error");
  }
}

async function manejarEliminarProducto() {
  const id = document.getElementById("editar-id").value;
  const nombre = document.getElementById("editar-nombre").value;

  const confirmado = window.confirm(`¿Eliminar "${nombre}"? Esta acción no se puede deshacer.`);
  if (!confirmado) return;

  try {
    await apiFetch(`/api/productos/${id}`, { method: "DELETE" });
    cerrarModal();
    mostrarMensaje("mensaje-global", "Producto eliminado correctamente.", "exito");
    await cargarProductos();
  } catch (err) {
    mostrarMensaje("mensaje-modal", err.message, "error");
  }
}
