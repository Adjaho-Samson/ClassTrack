/* ==========================================================================
   ClassTrack V2 — notifications.js
   Centre de notifications : données (via CT.api), badge de non-lus, aperçu
   dans la barre supérieure et rendu partagé des éléments.
   ========================================================================== */
window.CT = window.CT || {};

CT.notifications = (function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const S = CT.store;

  const TYPE_META = {
    success: { icon: 'check-circle-2', tone: 'green', label: 'Présence' },
    warning: { icon: 'alert-triangle', tone: 'orange', label: 'Alerte' },
    info: { icon: 'info', tone: '', label: 'Information' },
    session: { icon: 'calendar-clock', tone: 'navy', label: 'Séance' },
    qr: { icon: 'qr-code', tone: '', label: 'QR Code' },
    gps: { icon: 'map-pin', tone: 'orange', label: 'Géolocalisation' },
    correction: { icon: 'clipboard-pen-line', tone: 'red', label: 'Correction' },
    error: { icon: 'x-circle', tone: 'red', label: 'Erreur' }
  };

  const state = { items: [], unread: 0 };

  /* ---------------- Données ---------------- */
  async function load(rethrowError) {
    try {
      const res = await CT.api.getNotifications();
      state.items = (res && res.items) || [];
      state.unread = (res && res.unread) || 0;
      S.setUnread(state.unread);
      refreshBadges();
      return state;
    } catch (e) {
      console.warn('[ClassTrack] notifications', e);
      if (rethrowError === true) throw e;
      return state;
    }
  }

  async function markAll() {
    await CT.api.markAllNotificationsRead();
    await load();
    CT.ui.success('Toutes les notifications ont été marquées comme lues.');
    S.emit('notifications:change', state);
  }

  async function markRead(id) {
    await CT.api.markNotificationRead(id);
    const item = state.items.find((n) => U.sameId(n.id, id));
    if (item && !item.read) {
      item.read = true;
      state.unread = Math.max(0, state.unread - 1);
    }
    S.setUnread(state.unread);
    refreshBadges();
    S.emit('notifications:change', state);
  }

  async function remove(id) {
    await CT.api.deleteNotification(id);
    state.items = state.items.filter((n) => !U.sameId(n.id, id));
    await load();
    S.emit('notifications:change', state);
  }

  function reset() {
    state.items = [];
    state.unread = 0;
    S.setUnread(0);
    refreshBadges();
    S.emit('notifications:change', state);
  }

  /* ---------------- Badge ---------------- */
  function refreshBadges() {
    document.querySelectorAll('[data-unread]').forEach((node) => {
      const n = state.unread;
      if (n > 0) {
        node.innerHTML = n > 99 ? '99+' : String(n);
        node.classList.remove('hidden');
      } else {
        node.classList.add('hidden');
        node.innerHTML = '';
      }
    });
    document.querySelectorAll('[data-unread-dot]').forEach((node) => {
      node.classList.toggle('hidden', state.unread === 0);
    });
  }

  /* ---------------- Rendu ---------------- */
  function itemHtml(n, opts) {
    const meta = TYPE_META[n.type] || TYPE_META.info;
    const compact = opts && opts.compact;
    return '<div class="notif-item ' + (n.read ? '' : 'unread') + '" data-id="' + U.esc(n.id) + '">' +
      '<span class="list-icon ' + meta.tone + '">' + I.icon(meta.icon) + '</span>' +
      '<div class="notif-body">' +
        '<div class="notif-title">' + U.esc(n.title) + (n.read ? '' : '<span class="unread-mark"></span>') + '</div>' +
        '<div class="notif-msg">' + U.esc(n.message) + '</div>' +
        '<div class="notif-time">' + U.timeAgo(n.createdAt) + '</div>' +
      '</div>' +
      (compact ? '' :
        '<div class="notif-actions">' +
          (n.read ? '' : '<button class="icon-btn" data-read="' + U.esc(n.id) + '" title="Marquer comme lue">' + I.icon('check') + '</button>') +
          '<button class="icon-btn" data-delete="' + U.esc(n.id) + '" title="Supprimer">' + I.icon('trash-2') + '</button>' +
        '</div>') +
    '</div>';
  }

  /* ---------------- Aperçu dans la barre supérieure ---------------- */
  function bindBell(button) {
    if (!button) return;
    let panel = null;

    async function open() {
      await load();
      const items = state.items.slice(0, 6);
      const html =
        '<div class="menu-head row-between" style="align-items:center">' +
          '<div><strong>Notifications</strong><span>' +
            (state.unread ? state.unread + ' non lue' + (state.unread > 1 ? 's' : '') : 'Tout est lu') + '</span></div>' +
          (state.unread ? '<button class="btn btn-ghost btn-sm" data-mark-all>' + I.icon('check-check') + 'Tout lire</button>' : '') +
        '</div>' +
        (items.length
          ? '<div style="max-height:330px;overflow-y:auto">' + items.map((n) => itemHtml(n, { compact: true })).join('') + '</div>'
          : '<div class="empty" style="padding:26px 14px">' +
              '<span class="empty-icon">' + I.icon('bell-off') + '</span>' +
              '<h4>Aucune notification</h4><p>Vous serez averti ici des pointages et séances.</p></div>') +
        '<div class="menu-sep"></div>' +
        '<button class="menu-item" data-see-all>' + I.icon('list') + 'Voir toutes les notifications</button>';

      if (panel) panel.remove();
      panel = U.el('<div class="menu" style="min-width:340px;max-width:min(380px,92vw);right:0"></div>');
      panel.innerHTML = html;
      button.parentElement.appendChild(panel);
      I.refresh();

      panel.querySelectorAll('.notif-item').forEach((node) => {
        node.style.cursor = 'pointer';
        node.addEventListener('click', () => markRead(node.dataset.id));
      });
      const markAllBtn = panel.querySelector('[data-mark-all]');
      if (markAllBtn) {
        markAllBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await markAll();
          close();
        });
      }
      const seeAll = panel.querySelector('[data-see-all]');
      if (seeAll) {
        seeAll.addEventListener('click', () => {
          close();
          CT.router.navigate('/notifications');
        });
      }
    }

    function close() {
      if (panel) { panel.remove(); panel = null; }
    }

    button.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (panel) { close(); return; }
      await open();
    });

    document.addEventListener('click', (e) => {
      if (panel && !panel.contains(e.target) && e.target !== button && !button.contains(e.target)) close();
    });

    return { close };
  }

  return { load, markAll, markRead, remove, reset, refreshBadges, itemHtml, bindBell, TYPE_META, state };
})();
