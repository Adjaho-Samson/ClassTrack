/* ==========================================================================
   ClassTrack V2 — scanner.js
   Encapsulation de html5-qrcode : démarrage/arrêt de la caméra, lecture du
   QR Code et gestion des erreurs (autorisation refusée, caméra absente,
   contexte non sécurisé). Compatible Android et iPhone (HTTPS requis).
   ========================================================================== */
window.CT = window.CT || {};

CT.scanner = (function () {
  'use strict';

  let instance = null;
  let running = false;
  let currentId = null;

  function libraryAvailable() {
    return typeof window.Html5Qrcode === 'function';
  }

  function secureContext() {
    return window.isSecureContext === true || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  }

  function supported() {
    return libraryAvailable() && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  function mapError(err) {
    const name = (err && (err.name || err)) || '';
    const msg = String((err && err.message) || err || '');
    if (/NotAllowed|Permission/i.test(name + msg)) return { code: 'denied', message: 'Accès à la caméra refusé. Autorisez la caméra dans les réglages du navigateur, puis réessayez.' };
    if (/NotFound|DevicesNotFound/i.test(name + msg)) return { code: 'nocamera', message: 'Aucune caméra détectée sur cet appareil.' };
    if (/NotReadable|TrackStart/i.test(name + msg)) return { code: 'busy', message: 'La caméra est déjà utilisée par une autre application.' };
    if (!secureContext()) return { code: 'insecure', message: 'La caméra nécessite une connexion HTTPS (ou localhost).' };
    return { code: 'unknown', message: 'Impossible de démarrer la caméra : ' + msg };
  }

  /**
   * Démarre la caméra.
   * @param {string} elementId id du conteneur vidéo
   * @param {object} opts { onScan(text), onFail(err), fps }
   */
  async function start(elementId, opts) {
    const o = opts || {};
    if (!libraryAvailable()) {
      throw mapError({ message: 'Bibliothèque de lecture QR indisponible.' });
    }
    if (!supported()) {
      throw mapError({ message: 'getUserMedia indisponible.' });
    }
    await stop();
    currentId = elementId;
    instance = new window.Html5Qrcode(elementId, {
      formatsToSupport: [window.Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false
    });
    const cameras = await window.Html5Qrcode.getCameras().catch(() => []);
    let cameraConfig = { facingMode: 'environment' };
    if (cameras && cameras.length) {
      const back = cameras.find((c) => /back|arrière|environment/i.test(c.label));
      if (back) cameraConfig = { deviceId: { exact: back.deviceId } };
    }
    await instance.start(
      cameraConfig,
      {
        fps: o.fps || 10,
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const size = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.68);
          return { width: size, height: size };
        },
        aspectRatio: 1.0
      },
      (decodedText) => { if (o.onScan) o.onScan(decodedText); },
      () => { /* image sans QR : ignoré */ }
    );
    running = true;
    return true;
  }

  async function stop() {
    if (instance) {
      try {
        if (running) await instance.stop();
        instance.clear();
      } catch (e) { /* déjà arrêté */ }
      instance = null;
    }
    running = false;
    currentId = null;
  }

  function isRunning() { return running; }

  return { start, stop, supported, libraryAvailable, secureContext, mapError, isRunning };
})();
