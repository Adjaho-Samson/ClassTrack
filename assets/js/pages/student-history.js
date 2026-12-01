/* ==========================================================================
   ClassTrack V2 — student-history.js
   Historique personnel des présences : filtres par période et par statut,
   recherche, export CSV.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const state = { period: 'all', status: 'all', search: '', page: 1, records: [] };

  function fromFor(period) {
    if (period === 'all') return '';
    const days = parseInt(period, 10);
    return U.toISODate(U.addDays(new Date(), -days));
  }

  CT.router.register({
    path: '/student/history',
    title: 'Mon historique',
    subtitle: 'Toutes mes présences enregistrées',
    roles: [CT.ROLES.STUDENT],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Mon historique',
            subtitle: 'Retrouvez chaque séance, l’heure de votre scan et le statut qui vous a été attribué.',
            actions: '<button class="btn btn-secondary" id="hist-export">' + I.icon('download') + 'Exporter (CSV)</button>'
          }) +
          '<div id="hist-kpis" class="mb-3"></div>' +
          '<div class="card">' +
            '<div class="toolbar">' +
              '<div class="search">' + I.icon('search') +
                '<input class="input" id="hist-search" placeholder="Rechercher un cours…"></div>' +
              '<div class="filters">' +
                '<select class="select" id="f-period">' +
                  '<option value="all">Toute la période</option>' +
                  '<option value="7">7 derniers jours</option>' +
                  '<option value="30">30 derniers jours</option>' +
                  '<option value="90">90 derniers jours</option>' +
                '</select>' +
                '<select class="select" id="f-status">' +
                  '<option value="all">Tous les statuts</option>' +
                  '<option value="present">Présents</option>' +
                  '<option value="late">Retards</option>' +
                  '<option value="absent">Absents</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<div id="hist-table">' + UI.loading('Chargement de votre historique…') + '</div>' +
            '<div id="hist-pagination"></div>' +
          '</div>' +
        '</div>';

      root.querySelector('#f-period').value = state.period;
      root.querySelector('#f-status').value = state.status;

      async function load() {
        root.querySelector('#hist-table').innerHTML = UI.loading('Chargement de votre historique…');
        const res = await CT.api.getMyAttendance({ period: state.period, from: fromFor(state.period), status: state.status });
        state.records = res.records;
        renderKpis(res.stats, res.records);
        render();
      }

      function renderKpis(stats, records) {
        const courses = U.unique(records.map((r) => r.session && r.session.courseId).filter(Boolean)).length;
        root.querySelector('#hist-kpis').innerHTML =
          UI.kpi({ label: 'Séances enregistrées', value: stats.total, icon: 'calendar-days', tone: 'navy' }) +
          UI.kpi({ label: 'Présences', value: stats.present, icon: 'check-circle-2', tone: 'green' }) +
          UI.kpi({ label: 'Retards', value: stats.late, icon: 'alarm-clock', tone: 'orange' }) +
          UI.kpi({ label: 'Absences', value: stats.absent, icon: 'user-x', tone: 'red' }) +
          UI.kpi({ label: 'Taux de présence', value: stats.rate, unit: '%', icon: 'percent', accent: true, foot: courses + ' cours suivis' });
        I.refresh();
      }

      function render() {
        const host = root.querySelector('#hist-table');
        const pagHost = root.querySelector('#hist-pagination');
        const q = state.search.trim().toLowerCase();
        let list = state.records;
        if (q) list = list.filter((r) => (r.session.courseName + ' ' + (r.session.className || '')).toLowerCase().includes(q));

        const total = list.length;
        const size = CT.config.PAGE_SIZE;
        const pages = Math.max(1, Math.ceil(total / size));
        if (state.page > pages) state.page = pages;
        const slice = list.slice((state.page - 1) * size, state.page * size);

        if (!total) {
          host.innerHTML = UI.empty({
            icon: 'history',
            title: 'Aucun pointage trouvé',
            message: state.search || state.status !== 'all' || state.period !== 'all'
              ? 'Aucune présence ne correspond à ces filtres.'
              : 'Votre historique se remplira dès votre première séance pointée.',
            action: '<a class="btn btn-primary" href="#/student/scan">' + I.icon('scan-line') + 'Scanner un QR Code</a>'
          });
          pagHost.innerHTML = '';
          I.refresh();
          return;
        }

        host.innerHTML =
          '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
            '<th>Cours</th><th>Date</th><th>Heure du scan</th><th>Statut</th><th>Classe</th>' +
          '</tr></thead><tbody>' +
          slice.map((r) =>
            '<tr>' +
              '<td data-label="Cours"><span class="strong">' + U.esc(r.session.courseName) + '</span><br>' +
                '<span class="tiny faint">' + U.esc(r.session.start) + ' – ' + U.esc(r.session.end) + '</span></td>' +
              '<td data-label="Date">' + U.formatDate(r.session.date, { short: true }) + '</td>' +
              '<td data-label="Heure du scan">' + (r.scannedAt
                ? '<span class="num strong">' + U.formatTime(r.scannedAt) + '</span>'
                : '<span class="faint">Aucun scan</span>') + '</td>' +
              '<td data-label="Statut">' + UI.statusBadge(r.status, true) + '</td>' +
              '<td data-label="Classe">' + U.esc(r.session.className || '—') + '</td>' +
            '</tr>').join('') +
          '</tbody></table></div>';

        pagHost.innerHTML = UI.pagination({ page: state.page, total, pageSize: size });
        UI.bindPagination(pagHost, (p) => { state.page = p; render(); });
        I.refresh();
      }

      root.querySelector('#hist-search').addEventListener('input', U.debounce((e) => {
        state.search = e.target.value;
        state.page = 1;
        render();
      }, 200));
      root.querySelector('#f-period').addEventListener('change', (e) => { state.period = e.target.value; state.page = 1; load(); });
      root.querySelector('#f-status').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
      root.querySelector('#hist-export').addEventListener('click', () => {
        if (!state.records.length) { UI.warning('Aucune donnée à exporter.'); return; }
        U.downloadCSV(
          'classtrack-mes-presences.csv',
          ['Cours', 'Date', 'Heure du scan', 'Statut', 'Classe'],
          state.records.map((r) => [
            r.session.courseName, r.session.date,
            r.scannedAt ? U.formatTime(r.scannedAt) : '',
            CT.ATT_LABELS[r.status], r.session.className || ''
          ])
        );
        UI.success(state.records.length + ' ligne(s) exportée(s).', 'Export CSV');
      });

      await load();
    }
  });
})();
