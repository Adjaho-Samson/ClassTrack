/* ==========================================================================
   ClassTrack V2 — icons.js
   Encapsulation de Lucide Icons (assets/vendor/lucide.min.js).
   Les icônes s'écrivent `<i data-lucide="nom"></i>` puis sont converties en SVG.
   ========================================================================== */
window.CT = window.CT || {};

CT.icons = (function () {
  'use strict';

  const ATTRS = { 'stroke-width': 2, 'aria-hidden': 'true', focusable: 'false' };

  /** Convertit toutes les balises <i data-lucide> du document en SVG. */
  function refresh() {
    try {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ attrs: ATTRS, nameAttr: 'data-lucide' });
      }
    } catch (e) {
      console.warn('[ClassTrack] Icônes non disponibles :', e);
    }
  }

  /** Renvoie le HTML d'une icône (à insérer dans un template). */
  function icon(name, cls) {
    return '<i data-lucide="' + name + '"' + (cls ? ' class="' + cls + '"' : '') + '></i>';
  }

  return { refresh, icon };
})();
