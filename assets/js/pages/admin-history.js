/* ==========================================================================
   ClassTrack V2 — admin-history.js
   Historique et contrôle : modifications de présence, corrections
   administratives (auteur, date, motif) et séances à surveiller.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const state = { search: '', period: 'all', target: 'all', page: 1, corrections: [] };

  CT.router.register({
    path: '/admin/history',
    title: 'Historique & contrôle',
    subtitle: 'Modifications de présence et corrections administratives',
    roles: [CT.ROLES.ADMIN],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Historique & contrôle',
            subtitle: 'Chaque correction de présence est tracée : auteur, date, motif et statuts avant / après.',
            actions: '<button class="btn btn-secondary" id="hist-export">' + I.icon('download') + 'Exporter (CSV)</button>'
          }) +
          '<div id="hist-kpis" class="grid grid-kpi mb-3"></div>' +
          '<div class="card mb-3">' +
            '<div class="toolbar">' +
              '<div class="search">' + I.icon('search') +
                '<input class="input" id="hist-search" placeholder="Étudiant, cours ou motif…"></div>' +
              '<div class="filters">' +
                '<select class="select" id="f-period">' +
                  '<option value="all">Toutes les périodes</option>' +
                  '<option value="7">7 derniers jours</option>' +
                  '<option value="30">30 derniers jours</option>' +
                '</select>' +
                '<select class="select" id="f-target">' +
                  '<option value="all">Toutes les corrections</option>' +
                  '<option value="present">Vers « présent »</option>' +
                  '<option value="late">Vers « retard »</option>' +
                  '<option value="absent">Vers « absent »</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<div id="hist-table">' + UI.loading('Chargement de l’historique…') + '</div>' +
            '<div id="hist-pagination"></div>' +
          '</div>' +
          '<div class="card">' +
            '<div class="card-head"><div><h3>' + I.icon('shield-alert') + 'Séances à contrôler</h3>' +
              '<p>Séances clôturées dont le taux de présence est inférieur à 75 %</p></div></div>' +
            '<div id="hist-watch">' + UI.loading('Analyse des séances…') + '</div>' +
          '</div>' +
        '</div>';

      root.querySelector('#f-period').value = state.period;
      root.querySelector('#f-target').value = state.target;

      async function load() {
        root.querySelector('#hist-table').innerHTML = UI.loading('Chargement de l’historique…');
        const [corrections, sessions] = await Promise.all([CT.api.getCorrections(), CT.api.getSessions({})]);
        state.corrections = corrections;
        renderKpis(corrections);
        render();
        renderWatch(sessions);
      }

      function renderKpis(corrections) {
        const authors = {};
        corrections.forEach((c) => { authors[c.authorName] = (authors[c.authorName] || 0) + 1; });
        const mainAuthor = Object.keys(authors).sort((a, b) => authors[b] - authors[a])[0] || '—';
        const toPresent = corrections.filter((c) => c.newStatus === 'present').length;
        const last7 = corrections.filter((c) => Date.now() - new Date(c.createdAt).getTime() < 7 * 86400000).length;

        root.querySelector('#hist-kpis').innerHTML =
          UI.kpi({ label: 'Corrections enregistrées', value: corrections.length, icon: 'clipboard-pen-line', tone: 'navy' }) +
          UI.kpi({ label: '7 derniers jours', value: last7, icon: 'calendar-clock', tone: 'blue' }) +
          UI.kpi({ label: 'Remises en « présent »', value: toPresent, icon: 'check-circle-2', tone: 'green' }) +
          UI.kpi({ label: 'Auteur principal', value: '<span style="font-size:17px">' + U.esc(mainAuthor) + '</span>', icon: 'user-check', tone: 'gray' });
        I.refresh();
      }

      function filtered() {
        let list = state.corrections.slice();
        const q = state.search.trim().toLowerCase();
        if (q) {
          list = list.filter((c) =>
            (c.studentName + ' ' + (c.studentMatricule || '') + ' ' + c.courseName + ' ' + c.reason + ' ' + c.authorName).toLowerCase().includes(q));
        }
        if (state.period !== 'all') {
          const days = parseInt(state.period, 10);
          const limit = Date.now() - days * 86400000;
          list = list.filter((c) => new Date(c.createdAt).getTime() >= limit);
        }
        if (state.target !== 'all') list = list.filter((c) => c.newStatus === state.target);
        return list;
      }

      function render() {
        const host = root.querySelector('#hist-table');
        const pagHost = root.querySelector('#hist-pagination');
        const list = filtered();
        const total = list.length;
        const size = CT.config.PAGE_SIZE;
        const pages = Math.max(1, Math.ceil(total / size));
        if (state.page > pages) state.page = pages;
        const slice = list.slice((state.page - 1) * size, state.page * size);

        if (!total) {
          host.innerHTML = UI.empty({
            icon: 'shield-check',
            title: 'Aucune correction',
            message: 'Aucune modification de présence n’a été enregistrée pour ces critères.'
          });
          pagHost.innerHTML = '';
          return;
        }

        host.innerHTML =
          '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
            '<th>Date</th><th>Étudiant</th><th>Cours</th><th>Modification</th><th>Auteur</th><th>Motif</th>' +
          '</tr></thead><tbody>' +
          slice.map((c) =>
            '<tr>' +
              '<td data-label="Date"><span class="num">' + U.formatDateTime(c.createdAt) + '</span></td>' +
              '<td data-label="Étudiant"><span class="strong">' + U.esc(c.studentName) + '</span><br>' +
                '<span class="tiny faint mono">' + U.esc(c.studentMatricule || '') + '</span></td>' +
              '<td data-label="Cours">' + U.esc(c.courseName) + '<br><span class="tiny faint">' + U.formatDate(c.sessionDate, { short: true }) + '</span></td>' +
              '<td data-label="Modification"><span class="diff-pair">' + UI.statusBadge(c.previousStatus) +
                '<span class="arrow">' + I.icon('arrow-right') + '</span>' + UI.statusBadge(c.newStatus) + '</span></td>' +
              '<td data-label="Auteur"><span class="small">' + U.esc(c.authorName) + '</span></td>' +
              '<td data-label="Motif"><span class="small">' + U.esc(c.reason) + '</span></td>' +
            '</tr>').join('') +
          '</tbody></table></div>';

        pagHost.innerHTML = UI.pagination({ page: state.page, total, pageSize: size });
        UI.bindPagination(pagHost, (p) => { state.page = p; render(); });
        I.refresh();
      }

      function renderWatch(sessions) {
        const host = root.querySelector('#hist-watch');
        const watch = sessions.filter((s) => s.status === 'closed' && s.attendanceRate < 75).slice(0, 6);
        host.innerHTML = watch.length
          ? '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
              '<th>Séance</th><th>Classe</th><th>Date</th><th>Taux</th><th>Absents</th><th></th></tr></thead><tbody>' +
              watch.map((s) =>
                '<tr><td data-label="Séance"><span class="strong">' + U.esc(s.courseName) + '</span></td>' +
                  '<td data-label="Classe">' + U.esc(s.className) + '</td>' +
                  '<td data-label="Date">' + U.formatDate(s.date, { short: true }) + '</td>' +
                  '<td data-label="Taux"><span class="badge ' + (s.attendanceRate >= 60 ? 'late' : 'absent') + '">' + s.attendanceRate + ' %</span></td>' +
                  '<td data-label="Absents"><span class="num">' + s.absent + '</span></td>' +
                  '<td class="cell-actions" data-label="Actions">' +
                    '<button class="btn btn-secondary btn-sm" data-open="' + s.id + '">' + I.icon('eye') + 'Contrôler</button>' +
                  '</td></tr>').join('') +
            '</tbody></table></div>'
          : UI.empty({ icon: 'shield-check', title: 'Rien à signaler', message: 'Toutes les séances clôturées dépassent le seuil de 75 % de présence.' });

        host.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
          CT.pages.shared.openSessionDetail(b.dataset.open);
        }));
        I.refresh();
      }

      /* --- Interactions --- */
      root.querySelector('#hist-search').addEventListener('input', U.debounce((e) => {
        state.search = e.target.value;
        state.page = 1;
        render();
      }, 200));
      root.querySelector('#f-period').addEventListener('change', (e) => { state.period = e.target.value; state.page = 1; render(); });
      root.querySelector('#f-target').addEventListener('change', (e) => { state.target = e.target.value; state.page = 1; render(); });
      root.querySelector('#hist-export').addEventListener('click', () => {
        const list = filtered();
        if (!list.length) { UI.warning('Aucune correction à exporter.'); return; }
        U.downloadCSV(
          'classtrack-corrections.csv',
          ['Date', 'Étudiant', 'Matricule', 'Cours', 'Statut précédent', 'Nouveau statut', 'Auteur', 'Motif'],
          list.map((c) => [
            new Date(c.createdAt).toLocaleString('fr-FR'), c.studentName, c.studentMatricule,
            c.courseName, CT.ATT_LABELS[c.previousStatus], CT.ATT_LABELS[c.newStatus], c.authorName, c.reason
          ])
        );
        UI.success(list.length + ' correction(s) exportée(s).', 'Export CSV');
      });

      await load();
    }
  });
})();
