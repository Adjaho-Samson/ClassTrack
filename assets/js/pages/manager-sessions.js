/* ==========================================================================
   ClassTrack V2 — manager-sessions.js
   Séances du responsable : création, ouverture, clôture, annulation,
   visualisation de la limite de pointage.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;
  const SH = CT.pages.shared;

  const state = { status: 'all', period: 'all', search: '', sessions: [] };

  CT.router.register({
    path: '/manager/sessions',
    title: 'Mes séances',
    subtitle: 'Planifiez, ouvrez et clôturez vos séances',
    roles: [CT.ROLES.MANAGER],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Mes séances',
            subtitle: 'Une séance doit être ouverte pour autoriser le pointage. La clôture marque automatiquement les étudiants non pointés comme absents.',
            actions: '<button class="btn btn-primary" id="ses-add">' + I.icon('calendar-plus') + 'Nouvelle séance</button>'
          }) +
          '<div class="card mb-3">' +
            '<div class="toolbar">' +
              '<div class="search">' + I.icon('search') +
                '<input class="input" id="ses-search" placeholder="Rechercher un cours, une salle…"></div>' +
              '<div class="filters">' +
                '<select class="select" id="f-period">' +
                  '<option value="all">Toutes les périodes</option>' +
                  '<option value="upcoming">À venir</option>' +
                  '<option value="past">Passées</option>' +
                  '<option value="today">Aujourd’hui</option>' +
                '</select>' +
                '<select class="select" id="f-status">' +
                  '<option value="all">Tous les statuts</option>' +
                  '<option value="open">En cours</option>' +
                  '<option value="scheduled">À venir</option>' +
                  '<option value="closed">Clôturées</option>' +
                  '<option value="cancelled">Annulées</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<div id="ses-list" style="padding:16px">' + UI.loading('Chargement de vos séances…') + '</div>' +
          '</div>' +
          UI.card({
            title: 'Règles de pointage appliquées',
            icon: 'info',
            body:
              '<div class="rule-box">' +
                '<div><span>Présent</span><strong>Du début jusqu’à la fin de la tolérance</strong></div>' +
                '<div><span>Retard</span><strong>Après la tolérance, avant la limite de pointage</strong></div>' +
                '<div><span>Absent</span><strong>Aucun scan avant la clôture</strong></div>' +
              '</div>' +
              '<div class="mt-2">' + UI.alertHtml('info',
                'Les horaires et les statuts définitifs sont calculés et validés par le backend PHP. ' +
                'Les informations affichées ici servent uniquement d’aperçu avant enregistrement.') + '</div>'
          }) +
        '</div>';

      root.querySelector('#f-period').value = state.period;
      root.querySelector('#f-status').value = state.status;

      async function load() {
        root.querySelector('#ses-list').innerHTML = UI.loading('Chargement de vos séances…');
        state.sessions = await CT.api.getSessions({ scope: 'mine' });
        render();
      }

      function filtered() {
        let list = state.sessions.slice();
        const q = state.search.trim().toLowerCase();
        if (q) list = list.filter((s) => (s.courseName + ' ' + (s.room || '')).toLowerCase().includes(q));
        if (state.status !== 'all') list = list.filter((s) => s.status === state.status);
        const today = U.todayISO();
        const now = Date.now();
        if (state.period === 'today') list = list.filter((s) => s.date === today);
        if (state.period === 'upcoming') list = list.filter((s) => U.parseDateTime(s.date, s.start).getTime() >= now && s.status !== 'cancelled');
        if (state.period === 'past') list = list.filter((s) => U.parseDateTime(s.date, s.end).getTime() < now);
        return list;
      }

      function render() {
        const host = root.querySelector('#ses-list');
        const list = filtered();

        if (!list.length) {
          host.innerHTML = UI.empty({
            icon: 'calendar-x',
            title: 'Aucune séance',
            message: 'Aucune séance ne correspond à ces filtres. Créez une séance pour autoriser le pointage.',
            action: '<button class="btn btn-primary" id="empty-add">' + I.icon('calendar-plus') + 'Créer une séance</button>'
          });
          const b = host.querySelector('#empty-add');
          if (b) b.addEventListener('click', () => CT.pages.newSessionModal(load));
          I.refresh();
          return;
        }

        /* Regroupement par jour pour une lecture rapide */
        const groups = {};
        list.forEach((s) => { (groups[s.date] = groups[s.date] || []).push(s); });
        const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

        host.innerHTML = dates.map((date) =>
          '<div class="mb-3">' +
            '<div class="row-between mb-1"><span class="eyebrow">' + U.esc(U.formatDayLabel(date)) + '</span>' +
              '<span class="tiny faint">' + groups[date].length + ' séance(s)</span></div>' +
            groups[date].map((s) => SH.sessionCard(s, CT.ROLES.MANAGER, { detailsLabel: 'Détails & présence' })).join('') +
          '</div>').join('');

        I.refresh();
        SH.bindSessionActions(host, {
          open: (id, btn) => act(() => CT.api.openSession(id), 'Séance ouverte. Validez votre position GPS puis générez le QR Code.', btn),
          close: (id, btn) => confirmClose(id, btn),
          cancel: (id, btn) => confirmCancel(id, btn),
          qr: () => CT.router.navigate('/manager/qr'),
          details: (id) => SH.openSessionDetail(id)
        });
      }

      async function act(fn, message, btn) {
        UI.setLoading(btn, true);
        try {
          await fn();
          UI.success(message);
          await load();
        } catch (err) {
          UI.setLoading(btn, false);
          UI.error(CT.api.errorMessage(err));
        }
      }

      async function confirmClose(id, btn) {
        const session = state.sessions.find((s) => U.sameId(s.id, id));
        const ok = await UI.confirm({
          title: 'Clôturer la séance ?',
          message: 'Les étudiants sans pointage seront automatiquement marqués <strong>absents</strong> (' +
            (session ? session.courseName : 'cette séance') + '). Le QR Code ne sera plus disponible.',
          confirmLabel: 'Clôturer la séance',
          danger: false,
          icon: 'lock'
        });
        if (ok) act(() => CT.api.closeSession(id), 'Séance clôturée. Les absences ont été enregistrées.', btn);
      }

      async function confirmCancel(id, btn) {
        const session = state.sessions.find((s) => U.sameId(s.id, id));
        const ok = await UI.confirm({
          title: 'Annuler cette séance ?',
          message: 'La séance <strong>' + U.esc(session ? session.courseName : '') + '</strong> sera annulée et ne pourra plus être ouverte.',
          confirmLabel: 'Annuler la séance',
          danger: true,
          icon: 'ban'
        });
        if (ok) act(() => CT.api.cancelSession(id, 'Annulée par le responsable de classe'), 'Séance annulée.', btn);
      }

      root.querySelector('#ses-search').addEventListener('input', U.debounce((e) => {
        state.search = e.target.value;
        render();
      }, 180));
      root.querySelector('#f-status').addEventListener('change', (e) => { state.status = e.target.value; render(); });
      root.querySelector('#f-period').addEventListener('change', (e) => { state.period = e.target.value; render(); });
      root.querySelector('#ses-add').addEventListener('click', () => CT.pages.newSessionModal(load));

      await load();
    }
  });
})();
