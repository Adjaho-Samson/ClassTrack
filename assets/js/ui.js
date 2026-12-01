/* ==========================================================================
   ClassTrack V2 — ui.js
   Composants d'interface réutilisables : toasts, modales, tiroirs, badges,
   cartes KPI, états vides / chargement, pagination, formulaires.
   ========================================================================== */
window.CT = window.CT || {};

CT.ui = (function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;

  /* ======================================================================
     Toasts
     ====================================================================== */
  let toastStack = null;
  function stack() {
    if (!toastStack || !document.body.contains(toastStack)) {
      toastStack = U.el('<div class="toast-stack" id="ct-toast-stack" role="status" aria-live="polite"></div>');
      document.body.appendChild(toastStack);
    }
    return toastStack;
  }

  const TOAST_ICON = {
    success: 'check-circle-2',
    error: 'x-circle',
    warning: 'alert-triangle',
    info: 'info'
  };

  function toast(opts) {
    if (typeof opts === 'string') opts = { message: opts };
    const type = opts.type || 'info';
    const node = U.el(
      '<div class="toast ' + type + '">' +
        '<span class="toast-icon">' + I.icon(TOAST_ICON[type] || 'info') + '</span>' +
        '<div class="toast-body">' +
          (opts.title ? '<div class="toast-title">' + U.esc(opts.title) + '</div>' : '') +
          (opts.message ? '<div class="toast-msg">' + U.esc(opts.message) + '</div>' : '') +
        '</div>' +
        '<button class="toast-close" aria-label="Fermer">' + I.icon('x') + '</button>' +
      '</div>'
    );
    stack().appendChild(node);
    I.refresh();

    const remove = () => {
      if (!node.parentNode) return;
      node.classList.add('leaving');
      setTimeout(() => node.remove(), 220);
    };
    node.querySelector('.toast-close').addEventListener('click', remove);
    const timer = setTimeout(remove, opts.duration || CT.config.TOAST_DURATION);
    node.addEventListener('mouseenter', () => clearTimeout(timer));
    return remove;
  }

  const success = (message, title) => toast({ type: 'success', message, title: title || 'Succès' });
  const error = (message, title) => toast({ type: 'error', message, title: title || 'Erreur' });
  const warning = (message, title) => toast({ type: 'warning', message, title: title || 'Attention' });
  const info = (message, title) => toast({ type: 'info', message, title: title || 'Information' });

  /* ======================================================================
     Badges, avatars, cellules
     ====================================================================== */
  function statusBadge(status, withIcon) {
    const m = CT.STATUS_META[status] || { label: status, badge: 'neutral', icon: 'circle' };
    return '<span class="badge ' + m.badge + '">' +
      (withIcon ? I.icon(m.icon) : '<i class="dot"></i>') + U.esc(m.label) + '</span>';
  }

  function statusDot(status) {
    const m = CT.STATUS_META[status] || { label: status, dot: '' };
    return '<span class="status-dot ' + m.dot + '">' + U.esc(m.label) + '</span>';
  }

  function roleBadge(role) {
    const map = { admin: 'navy', manager: 'blue', student: 'info' };
    return '<span class="badge ' + (map[role] || 'neutral') + '">' +
      '<i class="dot"></i>' + U.esc(CT.ROLE_LABELS[role] || role) + '</span>';
  }

  const AVATAR_TONES = ['blue', 'navy', 'green', 'orange', 'info'];
  function avatar(user, size) {
    const name = U.fullName(user) || '?';
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 9973;
    const tone = AVATAR_TONES[hash % AVATAR_TONES.length];
    const styles = {
      blue: 'background:#eef2fd;color:#1c46b0;border-color:#d9e3fb',
      navy: 'background:#eaeef7;color:#101b36;border-color:#d8e0f0',
      green: 'background:#e8f7ee;color:#12813c;border-color:#c9ecd7',
      orange: 'background:#fdf1df;color:#b26a00;border-color:#f6ddb3',
      info: 'background:#e6f3fb;color:#0b639c;border-color:#c8e6f7'
    };
    const cls = 'avatar' + (size === 'lg' ? ' lg' : size === 'sm' ? ' sm' : '');
    const parts = name.split(/\s+/);
    const txt = (parts[0] ? parts[0][0] : '') + (parts.length > 1 ? parts[parts.length - 1][0] : '');
    return '<span class="' + cls + '" style="' + styles[tone] + '" title="' + U.esc(name) + '">' +
      U.esc(txt.toUpperCase()) + '</span>';
  }

  function person(user, sub, size) {
    return '<div class="person">' + avatar(user, size) +
      '<div class="person-info">' +
        '<span class="person-name">' + U.esc(U.fullName(user)) + '</span>' +
        '<span class="person-sub">' + U.esc(sub || '') + '</span>' +
      '</div></div>';
  }

  /* ======================================================================
     KPI
     ====================================================================== */
  function kpi(opts) {
    const trendHtml = opts.trend
      ? '<span class="trend ' + (opts.trend.direction === 'down' ? 'down' : 'up') + '">' +
          I.icon(opts.trend.direction === 'down' ? 'trending-down' : 'trending-up') +
          U.esc(opts.trend.value) + '</span>'
      : '';
    return '<div class="kpi' + (opts.accent ? ' accent' : '') + '">' +
      '<div class="kpi-top">' +
        '<span class="kpi-label">' + U.esc(opts.label) + '</span>' +
        (opts.icon ? '<span class="kpi-icon ' + (opts.tone || '') + '">' + I.icon(opts.icon) + '</span>' : '') +
      '</div>' +
      '<div class="kpi-value">' + opts.value + (opts.unit ? '<small>' + U.esc(opts.unit) + '</small>' : '') + '</div>' +
      (opts.foot || trendHtml
        ? '<div class="kpi-foot">' + trendHtml + (opts.foot ? '<span>' + opts.foot + '</span>' : '') + '</div>'
        : '') +
    '</div>';
  }

  /* ======================================================================
     États vides / chargement / squelettes
     ====================================================================== */
  function empty(opts) {
    if (typeof opts === 'string') opts = { title: opts };
    return '<div class="empty">' +
      '<span class="empty-icon">' + I.icon(opts.icon || 'inbox') + '</span>' +
      '<h4>' + U.esc(opts.title || 'Aucune donnée') + '</h4>' +
      (opts.message ? '<p>' + U.esc(opts.message) + '</p>' : '') +
      (opts.action || '') +
    '</div>';
  }

  function loading(label) {
    return '<div class="loading-block"><span class="spinner lg"></span><span>' +
      U.esc(label || 'Chargement…') + '</span></div>';
  }

  function skeletonRows(n) {
    let html = '<div style="padding:18px">';
    for (let i = 0; i < (n || 5); i++) {
      html += '<div class="skeleton skeleton-line" style="width:' + (92 - (i % 3) * 13) + '%"></div>';
    }
    return html + '</div>';
  }

  function alertHtml(type, html, opts) {
    const icons = { info: 'info', warning: 'alert-triangle', danger: 'alert-octagon', success: 'check-circle-2' };
    const icon = (opts && opts.icon) || icons[type] || 'info';
    return '<div class="alert ' + (type === 'info' ? '' : type) + '">' + I.icon(icon) +
      '<div class="grow">' + html + '</div></div>';
  }

  /* ======================================================================
     Modales & tiroirs
     ====================================================================== */
  const overlays = [];

  function closeTopOverlay() {
    const top = overlays[overlays.length - 1];
    if (top) top.close();
    return !!top;
  }

  function closeAllOverlays() {
    overlays.slice().forEach((o) => { try { o.close(); } catch (e) { /* ignore */ } });
  }

  function bindOverlay(node, onClose) {
    const api = {
      el: node,
      close() {
        if (!node.parentNode) return;
        node.style.animation = 'ct-fade .18s ease reverse both';
        const done = () => { node.remove(); };
        node.addEventListener('animationend', done, { once: true });
        setTimeout(done, 220);
        const idx = overlays.indexOf(api);
        if (idx > -1) overlays.splice(idx, 1);
        document.removeEventListener('keydown', onKey);
        if (typeof onClose === 'function') onClose();
      }
    };
    function onKey(e) {
      if (e.key === 'Escape' && overlays[overlays.length - 1] === api) api.close();
    }
    node.addEventListener('mousedown', (e) => {
      if (e.target === node) api.close();
    });
    document.addEventListener('keydown', onKey);
    node.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => api.close()));
    overlays.push(api);
    return api;
  }

  function modal(opts) {
    const size = opts.size === 'wide' ? ' wide' : opts.size === 'narrow' ? ' narrow' : '';
    const node = U.el(
      '<div class="overlay" role="dialog" aria-modal="true">' +
        '<div class="modal' + size + '">' +
          '<div class="modal-head">' +
            '<div><h3>' + U.esc(opts.title || '') + '</h3>' +
              (opts.subtitle ? '<p>' + U.esc(opts.subtitle) + '</p>' : '') + '</div>' +
            '<button class="modal-close" data-close aria-label="Fermer">' + I.icon('x') + '</button>' +
          '</div>' +
          '<div class="modal-body">' + (opts.body || '') + '</div>' +
          (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '') +
        '</div>' +
      '</div>'
    );
    document.body.appendChild(node);
    I.refresh();
    const api = bindOverlay(node, opts.onClose);
    const body = node.querySelector('.modal-body');
    if (opts.bodyNode) { body.innerHTML = ''; body.appendChild(opts.bodyNode); }
    const focusable = node.querySelector('input:not([type=hidden]), select, textarea, button.btn-primary');
    if (focusable) setTimeout(() => focusable.focus(), 60);
    if (typeof opts.onMount === 'function') opts.onMount(api, node);
    return api;
  }

  function drawer(opts) {
    const node = U.el(
      '<div class="overlay drawer-overlay" role="dialog" aria-modal="true">' +
        '<div class="drawer">' +
          '<div class="modal-head">' +
            '<div><h3>' + U.esc(opts.title || '') + '</h3>' +
              (opts.subtitle ? '<p>' + U.esc(opts.subtitle) + '</p>' : '') + '</div>' +
            '<button class="modal-close" data-close aria-label="Fermer">' + I.icon('x') + '</button>' +
          '</div>' +
          '<div class="modal-body">' + (opts.body || '') + '</div>' +
          (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '') +
        '</div>' +
      '</div>'
    );
    document.body.appendChild(node);
    I.refresh();
    const api = bindOverlay(node, opts.onClose);
    if (typeof opts.onMount === 'function') opts.onMount(api, node);
    return api;
  }

  function confirm(opts) {
    return new Promise((resolve) => {
      let settled = false;
      const settle = (v) => { if (!settled) { settled = true; resolve(v); } };
      const m = modal({
        title: opts.title || 'Confirmer l’action',
        size: 'narrow',
        body: '<div class="row" style="align-items:flex-start;gap:13px">' +
            '<span class="list-icon ' + (opts.danger ? 'red' : 'orange') + '">' +
              I.icon(opts.icon || (opts.danger ? 'trash-2' : 'alert-triangle')) + '</span>' +
            '<div class="grow" style="font-size:13.4px;color:var(--ct-text-2);line-height:1.6">' +
              (opts.message || 'Cette action est définitive.') +
            '</div></div>',
        footer:
          '<button class="btn btn-secondary" data-cancel>' + U.esc(opts.cancelLabel || 'Annuler') + '</button>' +
          '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-ok>' +
            U.esc(opts.confirmLabel || 'Confirmer') + '</button>',
        onClose: () => settle(false)
      });
      m.el.querySelector('[data-ok]').addEventListener('click', () => { settle(true); m.close(); });
      m.el.querySelector('[data-cancel]').addEventListener('click', () => { settle(false); m.close(); });
    });
  }

  /* ======================================================================
     Formulaires
     ====================================================================== */
  function setLoading(button, isLoading) {
    if (!button) return;
    if (isLoading) {
      button.dataset._html = button.innerHTML;
      button.classList.add('loading');
      button.disabled = true;
    } else {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }

  function markInvalid(fieldWrap, message) {
    if (!fieldWrap) return;
    fieldWrap.classList.add('invalid');
    const t = fieldWrap.querySelector('.error-text');
    if (t && message) t.textContent = message;
  }
  function clearInvalid(form) {
    (form || document).querySelectorAll('.field.invalid').forEach((f) => f.classList.remove('invalid'));
  }
  function serializeForm(form) {
    const data = {};
    new FormData(form).forEach((v, k) => { data[k] = typeof v === 'string' ? v.trim() : v; });
    form.querySelectorAll('input[type=checkbox]').forEach((cb) => { data[cb.name] = cb.checked; });
    return data;
  }

  /* ======================================================================
     Pagination
     ====================================================================== */
  function pagination(opts) {
    const page = opts.page || 1;
    const total = opts.total || 0;
    const size = opts.pageSize || CT.config.PAGE_SIZE;
    const pages = Math.max(1, Math.ceil(total / size));
    if (total === 0) return '';
    const from = (page - 1) * size + 1;
    const to = Math.min(total, page * size);
    let btns = '';
    const add = (p, label, active, disabled) => {
      btns += '<button data-page="' + p + '"' + (active ? ' class="active"' : '') +
        (disabled ? ' disabled' : '') + '>' + label + '</button>';
    };
    add(page - 1, I.icon('chevron-left'), false, page === 1);
    if (pages <= 7) {
      for (let p = 1; p <= pages; p++) add(p, p, p === page, false);
    } else {
      add(1, '1', page === 1, false);
      if (page > 3) add(Math.max(2, page - 1), '…', false, true);
      for (let p = Math.max(2, page - 1); p <= Math.min(pages - 1, page + 1); p++) add(p, p, p === page, false);
      if (page < pages - 2) add(Math.min(pages - 1, page + 1), '…', false, true);
      add(pages, String(pages), page === pages, false);
    }
    add(page + 1, I.icon('chevron-right'), false, page === pages);
    return '<div class="pagination"><span>' + from + '–' + to + ' sur ' + total + '</span>' +
      '<div class="pages">' + btns + '</div></div>';
  }

  function bindPagination(root, cb) {
    if (!root) return;
    root.querySelectorAll('.pagination [data-page]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.disabled) return;
        cb(parseInt(b.dataset.page, 10));
      });
    });
  }

  /* ======================================================================
     Segmented control (filtres Tous / Présents / Retards / Absents)
     ====================================================================== */
  function segmented(items, active, name) {
    return '<div class="segmented" role="tablist" data-seg="' + U.esc(name || '') + '">' +
      items.map((it) =>
        '<button role="tab" data-value="' + U.esc(it.value) + '"' + (it.value === active ? ' class="active"' : '') +
        ' aria-selected="' + (it.value === active) + '">' + U.esc(it.label) +
        (it.count != null ? '<span class="seg-count">' + it.count + '</span>' : '') + '</button>'
      ).join('') + '</div>';
  }

  function bindSegmented(root, cb) {
    root.querySelectorAll('.segmented [data-value]').forEach((b) => {
      b.addEventListener('click', () => {
        const seg = b.closest('.segmented');
        seg.querySelectorAll('[data-value]').forEach((x) => {
          x.classList.toggle('active', x === b);
          x.setAttribute('aria-selected', x === b ? 'true' : 'false');
        });
        cb(b.dataset.value);
      });
    });
  }

  /* ======================================================================
     Divers
     ====================================================================== */
  function pageHead(opts) {
    return '<div class="page-head"><div><h2>' + U.esc(opts.title) + '</h2>' +
      (opts.subtitle ? '<p>' + U.esc(opts.subtitle) + '</p>' : '') + '</div>' +
      (opts.actions ? '<div class="row">' + opts.actions + '</div>' : '') + '</div>';
  }

  function card(opts) {
    return '<div class="card' + (opts.className ? ' ' + opts.className : '') + '">' +
      (opts.title
        ? '<div class="card-head"><div><h3>' + (opts.icon ? I.icon(opts.icon) : '') + U.esc(opts.title) + '</h3>' +
            (opts.subtitle ? '<p>' + U.esc(opts.subtitle) + '</p>' : '') + '</div>' +
            (opts.actions || '') + '</div>'
        : '') +
      (opts.body != null ? '<div class="card-body' + (opts.tight ? ' tight' : '') + '">' + opts.body + '</div>' : '') +
      (opts.raw || '') +
      (opts.foot ? '<div class="card-foot">' + opts.foot + '</div>' : '') +
    '</div>';
  }

  return {
    toast, success, error, warning, info,
    statusBadge, statusDot, roleBadge, avatar, person,
    kpi, empty, loading, skeletonRows, alertHtml,
    modal, drawer, confirm, closeTopOverlay, closeAllOverlays,
    setLoading, markInvalid, clearInvalid, serializeForm,
    pagination, bindPagination, segmented, bindSegmented,
    pageHead, card
  };
})();
