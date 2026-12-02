/* ==========================================================================
   ClassTrack V2 — qr-display.js
   Rendu visuel du QR Code (bibliothèque qrcode-generator) + compte à rebours
   de renouvellement. Le jeton affiché est exclusivement fourni par le backend ;
   cette bibliothèque ne participe jamais à sa création ni à sa validation.
   ========================================================================== */
window.CT = window.CT || {};

CT.qr = (function () {
  'use strict';
  const U = CT.utils;

  function available() {
    return typeof window.qrcode === 'function';
  }

  /**
   * Dessine le QR Code dans `target` (conteneur) sous forme de SVG vectoriel.
   * @param {HTMLElement} target conteneur
   * @param {string} token jeton à encoder
   * @param {object} opts { dark, light, label }
   */
  function render(target, token, opts) {
    if (!target) return false;
    if (!available()) {
      target.innerHTML = '<div class="empty" style="padding:20px"><span class="empty-icon">' +
        CT.icons.icon('qr-code') + '</span><h4>Bibliothèque QR indisponible</h4>' +
        '<p>Vérifiez le chargement de assets/vendor/qrcode.js</p></div>';
      return false;
    }
    const o = opts || {};
    const qr = window.qrcode(0, 'M');
    qr.addData(String(token), 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
      }
    }
    target.innerHTML =
      '<svg viewBox="0 0 ' + n + ' ' + n + '" preserveAspectRatio="xMidYMid meet" ' +
        'shape-rendering="crispEdges" role="img" aria-label="' + U.esc(o.label || 'QR Code de présence') + '">' +
        '<rect width="' + n + '" height="' + n + '" fill="' + (o.light || '#ffffff') + '"/>' +
        '<path d="' + d + '" fill="' + (o.dark || '#101b36') + '"/>' +
      '</svg>';
    return true;
  }

  /** Anneau de progression SVG (compte à rebours). */
  function ringMarkup(remaining, total, warnBelow) {
    const r = 24;
    const c = 2 * Math.PI * r;
    const ratio = total > 0 ? U.clamp(remaining / total, 0, 1) : 0;
    const warn = remaining <= (warnBelow == null ? 5 : warnBelow);
    return '<div class="qr-ring' + (warn ? ' warn' : '') + '">' +
      '<svg viewBox="0 0 54 54" width="54" height="54">' +
        '<circle class="bg" cx="27" cy="27" r="' + r + '"/>' +
        '<circle class="fg" cx="27" cy="27" r="' + r + '" stroke-dasharray="' + c.toFixed(2) + '" ' +
          'stroke-dashoffset="' + (c * (1 - ratio)).toFixed(2) + '"/>' +
      '</svg>' +
      '<span>' + remaining + '</span>' +
    '</div>';
  }

  /**
   * Compte à rebours de renouvellement du jeton.
   * @returns {{stop: Function, reset: Function, remaining: number}}
   */
  function countdown(opts) {
    const seconds = opts.seconds || CT.config.QR_ROTATION_SECONDS;
    let remaining = seconds;
    let stopped = false;
    let id = null;

    function emit() {
      if (opts.onTick) opts.onTick(remaining, seconds);
    }
    function loop() {
      if (stopped) return;
      remaining -= 1;
      if (remaining <= 0) {
        remaining = seconds;
        emit();
        if (opts.onExpire) opts.onExpire();
        return;
      }
      emit();
    }

    id = setInterval(loop, 1000);
    emit();
    CT.store.onLeave(() => { stopped = true; clearInterval(id); });

    return {
      get remaining() { return remaining; },
      stop() { stopped = true; clearInterval(id); },
      reset() { remaining = seconds; emit(); }
    };
  }

  return { available, render, ringMarkup, countdown };
})();
