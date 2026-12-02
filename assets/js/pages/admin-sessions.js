/* ==========================================================================
   ClassTrack V2 — admin-sessions.js
   Supervision des séances : consultation, responsables affectés, statistiques,
   séances terminées et annulées, création et annulation.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const state = { search: '', status: 'all', classId: 'all', from: '', to: '', page: 1, sessions: [], classes: [] };

  CT.router.register({
    path: '/admin/sessions',
    title: 'Séances',
    subtitle: 'Toutes les séances de l’établissement',
    roles: [CT.ROLES.ADMIN],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Séances',
            subtitle: 'Suivez les séances créées, les responsables affectés et les taux de présence associés.',
            actions: '<button class="btn btn-primary" id="ses-add">' + I.icon('calendar-plus') + 'Nouvelle séance</button>'
          }) +
          '<div class="card">' +
            '<div class="toolbar">' +
              '<div class="search">' + I.icon('search') +
                '<input class="input" id="ses-search" placeholder="Cours, classe ou responsable…"></div>' +
              '<div class="filters">' +
                '<select class="select" id="f-status">' +
                  '<option value="all">Tous les statuts</option>' +
                  '<option value="open">En cours</option>' +
                  '<option value="scheduled">À venir</option>' +
                  '<option value="closed">Clôturées</option>' +
                  '<option value="cancelled">Annulées</option>' +
                '</select>' +
                '<select class="select" id="f-class"><option value="all">Toutes les classes</option></select>' +
                '<input class="select" type="date" id="f-from" title="À partir du" style="min-width:150px">' +
                '<input class="select" type="date" id="f-to" title="Jusqu’au" style="min-width:150px">' +
                '<button class="btn btn-secondary btn-sm" id="f-reset">' + I.icon('rotate-ccw') + 'Réinitialiser</button>' +
              '</div>' +
            '</div>' +
            '<div id="ses-table">' + UI.loading('Chargement des séances…') + '</div>' +
            '<div id="ses-pagination"></div>' +
          '</div>' +
        '</div>';

      root.querySelector('#f-status').value = state.status;

      state.classes = await CT.api.getClasses();
      const classSel = root.querySelector('#f-class');
      classSel.innerHTML = '<option value="all">Toutes les classes</option>' +
        state.classes.map((c) => '<option value="' + U.esc(c.id) + '">' + U.esc(c.name) + '</option>').join('');
      classSel.value = state.classId;
      root.querySelector('#f-from').value = state.from;
      root.querySelector('#f-to').value = state.to;

      async function load() {
        root.querySelector('#ses-table').innerHTML = UI.loading('Chargement des séances…');
        state.sessions = await CT.api.getSessions({
          status: state.status === 'all' ? '' : state.status,
          classId: state.classId === 'all' ? '' : state.classId,
          from: state.from,
          to: state.to
        });
        render();
      }

      function render() {
        const host = root.querySelector('#ses-table');
        const pagHost = root.querySelector('#ses-pagination');
        let list = state.sessions;
        const q = state.search.trim().toLowerCase();
        if (q) {
          list = list.filter((s) =>
            (s.courseName + ' ' + s.className + ' ' + (s.managerName || '') + ' ' + (s.room || '')).toLowerCase().includes(q));
        }
        const total = list.length;
        const size = CT.config.PAGE_SIZE;
        const pages = Math.max(1, Math.ceil(total / size));
        if (state.page > pages) state.page = pages;
        const slice = list.slice((state.page - 1) * size, state.page * size);

        if (!total) {
          host.innerHTML = UI.empty({
            icon: 'calendar-x',
            title: 'Aucune séance',
            message: 'Aucune séance ne correspond aux filtres sélectionnés.',
            action: '<button class="btn btn-primary" id="empty-add">' + I.icon('calendar-plus') + 'Créer une séance</button>'
          });
          const b = host.querySelector('#empty-add');
          if (b) b.addEventListener('click', () => CT.pages.newSessionModal(load));
          pagHost.innerHTML = '';
          I.refresh();
          return;
        }

        const counts = { open: 0, closed: 0, cancelled: 0, scheduled: 0 };
        state.sessions.forEach((s) => { if (counts[s.status] != null) counts[s.status] += 1; });

        host.innerHTML =
          '<div class="toolbar" style="border-bottom:1px solid var(--ct-border)">' +
            '<div class="row-wrap">' +
              '<span class="badge present">' + I.icon('radio') + counts.open + ' en cours</span>' +
              '<span class="badge info">' + I.icon('calendar-clock') + counts.scheduled + ' à venir</span>' +
              '<span class="badge neutral">' + I.icon('lock') + counts.closed + ' clôturées</span>' +
              '<span class="badge outline">' + I.icon('ban') + counts.cancelled + ' annulées</span>' +
            '</div>' +
            '<span class="toolbar-count" style="padding:0;margin-left:auto">' + total + ' séance' + (total > 1 ? 's' : '') + '</span>' +
          '</div>' +
          '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
            '<th>Cours</th><th>Classe</th><th>Responsable</th><th>Date</th><th>Horaires</th><th>Statut</th><th>Présence</th><th></th>' +
          '</tr></thead><tbody>' +
          slice.map((s) =>
            '<tr class="clickable" data-session="' + s.id + '">' +
              '<td data-label="Cours"><span class="strong">' + U.esc(s.courseName) + '</span><br>' +
                '<span class="tiny faint">' + U.esc(s.room || 'Salle non définie') + '</span></td>' +
              '<td data-label="Classe">' + U.esc(s.className) + '</td>' +
              '<td data-label="Responsable">' + (s.manager
                ? UI.person(s.manager, null, 'sm')
                : '<span class="faint">Non affecté</span>') + '</td>' +
              '<td data-label="Date">' + U.formatDate(s.date, { short: true }) + '</td>' +
              '<td data-label="Horaires"><span class="num">' + U.esc(s.start) + ' – ' + U.esc(s.end) + '</span></td>' +
              '<td data-label="Statut">' + UI.statusBadge(s.status, true) + '</td>' +
              '<td data-label="Présence">' +
                '<div class="row" style="gap:8px">' +
                  '<div class="progress" style="width:74px"><span style="width:' + s.attendanceRate + '%"></span></div>' +
                  '<span class="num small">' + s.scanned + '</span>' +
                '</div>' +
                '<span class="tiny faint">' + s.present + ' P · ' + s.late + ' R · ' + s.absent + ' A</span>' +
              '</td>' +
              '<td class="cell-actions" data-label="Actions">' +
                '<button class="actions-mini" data-open="' + s.id + '" title="Consulter">' + I.icon('eye') + '</button>' +
                (s.status === 'scheduled' || s.status === 'open'
                  ? '<button class="actions-mini danger" data-cancel="' + s.id + '" title="Annuler la séance">' + I.icon('ban') + '</button>'
                  : '') +
              '</td>' +
            '</tr>').join('') +
          '</tbody></table></div>';

        pagHost.innerHTML = UI.pagination({ page: state.page, total, pageSize: size });
        UI.bindPagination(pagHost, (p) => { state.page = p; render(); });

        host.querySelectorAll('tr[data-session]').forEach((tr) => {
          tr.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            CT.pages.shared.openSessionDetail(tr.dataset.session);
          });
        });
        host.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', (e) => {
          e.stopPropagation();
          CT.pages.shared.openSessionDetail(b.dataset.open);
        }));
        host.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', (e) => {
          e.stopPropagation();
          cancelSession(b.dataset.cancel, load);
        }));
        I.refresh();
      }

      root.querySelector('#ses-search').addEventListener('input', U.debounce((e) => {
        state.search = e.target.value;
        state.page = 1;
        render();
      }, 200));
      root.querySelector('#f-status').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
      root.querySelector('#f-class').addEventListener('change', (e) => { state.classId = e.target.value; state.page = 1; load(); });
      root.querySelector('#f-from').addEventListener('change', (e) => { state.from = e.target.value; state.page = 1; load(); });
      root.querySelector('#f-to').addEventListener('change', (e) => { state.to = e.target.value; state.page = 1; load(); });
      root.querySelector('#f-reset').addEventListener('click', () => {
        state.search = ''; state.status = 'all'; state.classId = 'all'; state.from = ''; state.to = ''; state.page = 1;
        root.querySelector('#ses-search').value = '';
        root.querySelector('#f-status').value = 'all';
        root.querySelector('#f-class').value = 'all';
        root.querySelector('#f-from').value = '';
        root.querySelector('#f-to').value = '';
        load();
      });
      root.querySelector('#ses-add').addEventListener('click', () => CT.pages.newSessionModal(load));

      await load();
    }
  });

  async function cancelSession(id, onDone) {
    const session = state.sessions.find((s) => U.sameId(s.id, id));
    if (!session) return;
    const ok = await UI.confirm({
      title: 'Annuler cette séance ?',
      message: 'La séance <strong>' + U.esc(session.courseName) + '</strong> du ' + U.formatDate(session.date) +
        ' sera annulée. Les étudiants en seront informés.',
      confirmLabel: 'Annuler la séance',
      danger: true,
      icon: 'ban'
    });
    if (!ok) return;
    try {
      await CT.api.cancelSession(id, 'Annulée par l’administrateur');
      UI.success('Séance annulée.');
      if (onDone) onDone();
    } catch (err) {
      UI.error(CT.api.errorMessage(err));
    }
  }
})();
