/* ==========================================================================
   ClassTrack V2 — notifications-page.js
   Centre de notifications : liste complète, filtre non lues, marquage
   individuel ou global, suppression.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const state = { filter: 'all', items: [] };

  CT.router.register({
    path: '/notifications',
    title: 'Notifications',
    subtitle: 'Pointages, séances et alertes',
    roles: [CT.ROLES.ADMIN, CT.ROLES.MANAGER, CT.ROLES.STUDENT],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Notifications',
            subtitle: 'Restez informé de vos pointages, de l’ouverture des séances et des alertes de présence.',
            actions:
              '<button class="btn btn-secondary" id="ntf-refresh">' + I.icon('refresh-cw') + 'Actualiser</button>' +
              '<button class="btn btn-primary" id="ntf-read-all">' + I.icon('check-check') + 'Tout marquer comme lu</button>'
          }) +
          '<div class="card">' +
            '<div class="toolbar">' +
              '<div id="ntf-filters"></div>' +
              '<div class="filters"><span class="chip" id="ntf-count"></span></div>' +
            '</div>' +
            '<div id="ntf-list">' + UI.loading('Chargement des notifications…') + '</div>' +
          '</div>' +
        '</div>';

      const list = root.querySelector('#ntf-list');

      async function load() {
        list.innerHTML = UI.loading('Chargement des notifications…');
        const notificationState = await CT.notifications.load(true);
        state.items = notificationState.items;
        render();
      }

      async function perform(action, successMessage) {
        try {
          await action();
          if (successMessage) UI.info(successMessage);
        } catch (err) {
          UI.error(CT.api.errorMessage(err));
        }
      }

      CT.store.onPage('notifications:change', (notificationState) => {
        state.items = notificationState.items;
        render();
      });

      function render() {
        const items = state.filter === 'unread' ? state.items.filter((n) => !n.read) : state.items;
        const unreadCount = state.items.filter((n) => !n.read).length;

        root.querySelector('#ntf-filters').innerHTML = UI.segmented([
          { value: 'all', label: 'Toutes', count: state.items.length },
          { value: 'unread', label: 'Non lues', count: unreadCount }
        ], state.filter, 'ntf');
        UI.bindSegmented(root, (v) => { state.filter = v; render(); });
        root.querySelector('#ntf-count').innerHTML = I.icon('bell') +
          (unreadCount ? unreadCount + ' non lue' + (unreadCount > 1 ? 's' : '') : 'tout est lu');
        I.refresh();

        if (!items.length) {
          list.innerHTML = UI.empty({
            icon: 'bell-off',
            title: state.filter === 'unread' ? 'Aucune notification non lue' : 'Aucune notification',
            message: 'Vous serez averti ici dès qu’un pointage, une séance ou une alerte vous concernera.'
          });
          return;
        }

        list.innerHTML = '<div class="list">' + items.map((n) => CT.notifications.itemHtml(n)).join('') + '</div>';

        list.querySelectorAll('.notif-item').forEach((node) => {
          node.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            perform(() => CT.notifications.markRead(node.dataset.id));
          });
        });
        list.querySelectorAll('[data-read]').forEach((b) => b.addEventListener('click', (e) => {
          e.stopPropagation();
          perform(() => CT.notifications.markRead(b.dataset.read));
        }));
        list.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', (e) => {
          e.stopPropagation();
          perform(
            () => CT.notifications.remove(b.dataset.delete),
            'Notification supprimée.'
          );
        }));
        I.refresh();
      }

      root.querySelector('#ntf-read-all').addEventListener('click', () => {
        if (!state.items.some((n) => !n.read)) { UI.info('Toutes vos notifications sont déjà lues.'); return; }
        perform(() => CT.notifications.markAll());
      });
      root.querySelector('#ntf-refresh').addEventListener('click', load);

      await load();
    }
  });
})();
