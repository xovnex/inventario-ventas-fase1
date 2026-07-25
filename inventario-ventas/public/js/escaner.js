// public/js/escaner.js
// Componente reutilizable de escaneo de códigos de barras (EAN-8, EAN-13,
// UPC-A) usando la cámara del dispositivo, basado en ZXing-js.
//
// Uso desde cualquier página:
//   1. Incluir el script de ZXing por CDN en el HTML (ver productos.html).
//   2. Incluir este archivo después.
//   3. Llamar a EscanerCodigoBarras.abrir({ onResultado, onError, onCerrar })
//
// Este módulo NO asume ninguna estructura de HTML fija: crea su propio
// overlay con el video y lo destruye al cerrar, así no interfiere con
// el resto de la página.

const EscanerCodigoBarras = (() => {
  let lector = null;
  let overlayEl = null;
  let streamActivo = null;
  let escaneando = false;

  const FORMATOS_SOPORTADOS_TEXTO = "EAN-13, EAN-8, UPC-A, UPC-E, Code128";

  function crearOverlay() {
    const overlay = document.createElement("div");
    overlay.id = "escaner-overlay";
    overlay.innerHTML = `
      <style>
        #escaner-overlay {
          position: fixed;
          inset: 0;
          background: #000;
          z-index: 1000;
          display: flex;
          flex-direction: column;
        }
        #escaner-overlay .escaner-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px;
          background: rgba(0,0,0,0.6);
          color: white;
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          z-index: 2;
        }
        #escaner-overlay .escaner-header h2 {
          margin: 0;
          font-size: 1rem;
          font-weight: 500;
        }
        #escaner-overlay .escaner-cerrar {
          background: rgba(255,255,255,0.15);
          border: none;
          color: white;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          font-size: 1.3rem;
          cursor: pointer;
          line-height: 1;
        }
        #escaner-overlay video {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        #escaner-overlay .escaner-guia {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 80%;
          max-width: 320px;
          height: 120px;
          border: 3px solid #22c55e;
          border-radius: 12px;
          box-shadow: 0 0 0 2000px rgba(0,0,0,0.35);
          pointer-events: none;
        }
        #escaner-overlay .escaner-estado {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          padding: 20px 16px 32px;
          background: linear-gradient(to top, rgba(0,0,0,0.75), transparent);
          color: white;
          text-align: center;
          font-size: 0.9rem;
        }
        #escaner-overlay .escaner-mensaje-error {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: white;
          color: #1e293b;
          padding: 20px;
          border-radius: 12px;
          max-width: 320px;
          width: 85%;
          text-align: center;
        }
        #escaner-overlay .escaner-mensaje-error button {
          margin-top: 14px;
          padding: 10px 20px;
          border: none;
          border-radius: 8px;
          background: #2563eb;
          color: white;
          font-weight: 600;
          cursor: pointer;
        }
      </style>
      <div class="escaner-header">
        <h2>Escanea el código de barras</h2>
        <button class="escaner-cerrar" type="button" aria-label="Cerrar escáner">&times;</button>
      </div>
      <video autoplay muted playsinline></video>
      <div class="escaner-guia"></div>
      <div class="escaner-estado">Formatos soportados: ${FORMATOS_SOPORTADOS_TEXTO}</div>
    `;
    document.body.appendChild(overlay);
    return overlay;
  }

  function mostrarErrorEnOverlay(mensaje) {
    if (!overlayEl) return;
    const existente = overlayEl.querySelector(".escaner-mensaje-error");
    if (existente) existente.remove();

    const caja = document.createElement("div");
    caja.className = "escaner-mensaje-error";
    caja.innerHTML = `
      <p>${mensaje}</p>
      <button type="button">Cerrar</button>
    `;
    caja.querySelector("button").addEventListener("click", cerrar);
    overlayEl.appendChild(caja);
  }

  async function abrir({ onResultado, onError, onCerrar } = {}) {
    if (escaneando) return; // evita abrir dos veces
    escaneando = true;

    if (!window.ZXingBrowser) {
      const msg = "La librería de escaneo no cargó correctamente. Verifica tu conexión a internet.";
      escaneando = false;
      if (onError) onError(msg);
      else alert(msg);
      return;
    }

    overlayEl = crearOverlay();
    const videoEl = overlayEl.querySelector("video");
    overlayEl.querySelector(".escaner-cerrar").addEventListener("click", cerrar);

    try {
      lector = new window.ZXingBrowser.BrowserMultiFormatReader();

      // Capturamos el stream en cuanto el navegador lo asigna al <video>,
      // para poder detenerlo explícitamente al cerrar (ver cerrar()).
      // No usamos await sobre decodeFromVideoDevice: al pasarle un
      // callback, la promesa que devuelve solo se resuelve cuando se
      // llama a lector.reset() (escaneo continuo por diseño), así que
      // esperarla aquí bloquearía el resto del flujo hasta cerrar.
      videoEl.addEventListener(
        "loadedmetadata",
        () => {
          streamActivo = videoEl.srcObject;
        },
        { once: true }
      );

      // decodeFromVideoDevice maneja getUserMedia internamente cuando el
      // deviceId es undefined: elige automáticamente la cámara,
      // prefiriendo la trasera (environment-facing) en celulares.
      // getUserMedia (y por lo tanto esta llamada) requiere HTTPS en
      // producción; localhost es la excepción permitida para desarrollo.
      lector
        .decodeFromVideoDevice(undefined, videoEl, (resultado, error) => {
          if (resultado) {
            const texto = resultado.getText();
            if (onResultado) onResultado(texto);
            cerrar();
          }
          // Los errores de "no encontré nada en este frame" son normales
          // y continuos mientras se busca el código; no se muestran.
        })
        .catch((err) => {
          // Solo llega aquí si falla el arranque inicial de la cámara
          // (permiso denegado, sin dispositivo, etc.), no en cada frame.
          if (escaneando) {
            escaneando = false;
            const mensaje = interpretarErrorCamara(err);
            if (onError) {
              onError(mensaje);
              cerrar();
            } else {
              mostrarErrorEnOverlay(mensaje);
            }
          }
        });
    } catch (err) {
      escaneando = false;
      const mensaje = interpretarErrorCamara(err);
      if (onError) {
        onError(mensaje);
        cerrar();
      } else {
        mostrarErrorEnOverlay(mensaje);
      }
    }

    overlayEl.__onCerrarCallback = onCerrar;
  }

  function interpretarErrorCamara(err) {
    const nombre = err && err.name;

    if (nombre === "NotAllowedError" || nombre === "PermissionDeniedError") {
      return "No se pudo acceder a la cámara porque el permiso fue denegado. Ve a la configuración de tu navegador y permite el acceso a la cámara para este sitio.";
    }
    if (nombre === "NotFoundError" || nombre === "DevicesNotFoundError") {
      return "No se encontró ninguna cámara en este dispositivo.";
    }
    if (nombre === "NotReadableError" || nombre === "TrackStartError") {
      return "La cámara está siendo usada por otra aplicación. Ciérrala e inténtalo de nuevo.";
    }
    if (location.protocol !== "https:" && location.hostname !== "localhost") {
      return "El escaneo con cámara requiere una conexión segura (HTTPS). Esta página no cumple ese requisito.";
    }
    return "No se pudo abrir la cámara. Puedes ingresar el código manualmente como respaldo.";
  }

  function cerrar() {
    if (lector) {
      try {
        lector.reset();
      } catch (_) {
        /* noop */
      }
      lector = null;
    }
    if (streamActivo) {
      streamActivo.getTracks().forEach((track) => track.stop());
      streamActivo = null;
    }
    if (overlayEl) {
      const callback = overlayEl.__onCerrarCallback;
      overlayEl.remove();
      overlayEl = null;
      if (callback) callback();
    }
    escaneando = false;
  }

  return { abrir, cerrar };
})();
