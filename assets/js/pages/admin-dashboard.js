/* ==========================================================================
   ClassTrack V2 — admin-dashboard.js
   Tableau de bord administrateur : indicateurs, graphiques, séances récentes,
   corrections et classes à surveiller.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  CT.router.register({
    path: '/admin/dashboard',
    title: 'Tableau de bord',
    subtitle: 'Vue d’ensemble de l’établissement',
    roles: [CT.ROLES.ADMIN],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Tableau de bord',
            subtitle: 'Supervision des classes, des séances et des présences',
            actions:
              '<button class="btn btn-secondary" id="dash-refresh">' + I.icon('refresh-cw') + 'Actualiser</button>' +
              '<button class="btn btn-primary" id="dash-new-session">' + I.icon('calendar-plus') + 'Nouvelle séance</button>'
          }) +
          '<div id="dash-body">' + UI.loading('Chargement des statistiques…') + '</div>' +
        '</div>';

      const body = root.querySelector('#dash-body');

      async function load() {
        body.innerHTML = UI.loading('Chargement des statistiques…');
        const data = await CT.api.getDashboard();
        render(data);
      }

      function render(data) {
        const k = data.kpis;
        const trend = data.rateTrend || 0;

        body.innerHTML =
          /* --- Indicateurs --- */
          '<div class="grid grid-kpi mb-3">' +
            UI.kpi({ label: 'Étudiants', value: k.students, icon: 'graduation-cap', tone: 'blue', foot: 'comptes actifs' }) +
            UI.kpi({ label: 'Classes', value: k.classes, icon: 'building-2', tone: 'navy', foot: k.todaySessions + ' séance(s) aujourd’hui' }) +
            UI.kpi({ label: 'Responsables', value: k.managers, icon: 'user-check', tone: 'gray', foot: k.activeManagers + ' actif(s)' }) +
            UI.kpi({ label: 'Séances', value: k.sessions, icon: 'calendar-days', tone: 'blue', accent: true, foot: k.openSessions + ' en cours' }) +
            UI.kpi({
              label: 'Taux global de présence', value: k.attendanceRate, unit: '%', icon: 'percent', tone: 'green',
              trend: { value: (trend >= 0 ? '+' : '') + trend + ' pts', direction: trend >= 0 ? 'up' : 'down' },
              foot: 'sur ' + U.formatNumber(k.totalRecords) + ' pointages'
            }) +
            UI.kpi({ label: 'Retards', value: k.lates, icon: 'alarm-clock', tone: 'orange', foot: U.pct(k.lates, k.totalRecords) + ' % des pointages' }) +
            UI.kpi({ label: 'Absences', value: k.absences, icon: 'user-x', tone: 'red', foot: U.pct(k.absences, k.totalRecords) + ' % des pointages' }) +
          '</div>' +

          /* --- Graphiques --- */
          '<div class="grid grid-main mb-3">' +
            '<div class="card">' +
              '<div class="card-head"><div><h3>' + I.icon('bar-chart-3') + 'Présences des 7 derniers jours</h3>' +
                '<p>Pointages enregistrés par jour et par statut</p></div>' +
                '<span class="chip">' + I.icon('activity') + 'Temps réel</span></div>' +
              '<div class="card-body"><div class="chart-box lg"><canvas id="chart-week"></canvas></div></div>' +
              '<div class="chart-legend">' +
                '<span><i style="background:var(--ct-present)"></i>Présents</span>' +
                '<span><i style="background:var(--ct-late)"></i>Retards</span>' +
                '<span><i style="background:var(--ct-absent)"></i>Absents</span>' +
              '</div>' +
            '</div>' +
            '<div class="stack">' +
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('pie-chart') + 'Répartition des statuts</h3>' +
                  '<p>Ensemble des pointages enregistrés</p></div></div>' +
                '<div class="card-body"><div class="chart-box sm"><canvas id="chart-status"></canvas></div>' +
                  '<div class="legend mt-2" style="justify-content:center">' +
                    '<span><i style="background:var(--ct-present)"></i>Présents ' + data.breakdown.present + '</span>' +
                    '<span><i style="background:var(--ct-late)"></i>Retards ' + data.breakdown.late + '</span>' +
                    '<span><i style="background:var(--ct-absent)"></i>Absents ' + data.breakdown.absent + '</span>' +
                  '</div></div>' +
              '</div>' +
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('trending-up') + 'Classes à surveiller</h3>' +
                  '<p>Taux de présence par classe</p></div></div>' +
                '<div class="card-body"><div class="rank-list">' +
                  data.topClasses.map((c) =>
                    '<div class="rank-item">' +
                      '<div class="rank-top"><strong>' + U.esc(c.name) + '</strong><span>' + c.rate + ' %</span></div>' +
                      '<div class="progress ' + (c.rate >= 80 ? 'green' : c.rate >= 65 ? 'orange' : 'red') + '">' +
                        '<span style="width:' + c.rate + '%"></span></div>' +
                    '</div>').join('') +
                '</div></div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          /* --- Séances récentes + contrôles --- */
          '<div class="grid grid-main">' +
            '<div class="card">' +
              '<div class="card-head"><div><h3>' + I.icon('calendar-days') + 'Séances récentes</h3>' +
                '<p>Dernières séances enregistrées</p></div>' +
                '<a class="link-sm" href="#/admin/sessions">Tout voir ' + I.icon('arrow-right') + '</a></div>' +
              '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
                '<th>Cours</th><th>Classe</th><th>Date</th><th>Horaires</th><th>Statut</th><th>Présence</th><th></th>' +
              '</tr></thead><tbody>' +
              (data.recentSessions.length
                ? data.recentSessions.map((s) =>
                    '<tr class="clickable" data-session="' + s.id + '">' +
                      '<td data-label="Cours"><span class="strong">' + U.esc(s.courseName) + '</span><br>' +
                        '<span class="tiny faint">' + U.esc(s.managerName) + '</span></td>' +
                      '<td data-label="Classe">' + U.esc(s.className) + '</td>' +
                      '<td data-label="Date">' + U.formatDate(s.date, { short: true }) + '</td>' +
                      '<td data-label="Horaires"><span class="num">' + U.esc(s.start) + ' – ' + U.esc(s.end) + '</span></td>' +
                      '<td data-label="Statut">' + UI.statusBadge(s.status, true) + '</td>' +
                      '<td data-label="Présence"><span class="num">' + s.scanned + '/' + (s.present + s.late + s.absent || '—') + '</span>' +
                        '<div class="progress mt-1" style="width:82px"><span style="width:' + s.attendanceRate + '%"></span></div></td>' +
                      '<td class="cell-actions" data-label="Actions"><button class="actions-mini" data-open="' + s.id + '" title="Détails">' + I.icon('eye') + '</button></td>' +
                    '</tr>').join('')
                : '<tr><td colspan="7">' + UI.empty({ icon: 'calendar-x', title: 'Aucune séance', message: 'Créez une première séance pour commencer.' }) + '</td></tr>') +
              '</tbody></table></div>' +
            '</div>' +

            '<div class="stack">' +
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('clipboard-pen-line') + 'Dernières corrections</h3>' +
                  '<p>Auteur, date et motif</p></div>' +
                  '<a class="link-sm" href="#/admin/history">Historique ' + I.icon('arrow-right') + '</a></div>' +
                '<div class="list">' +
                  (data.recentCorrections.length
                    ? data.recentCorrections.map((c) =>
                        '<div class="list-item">' +
                          '<span class="list-icon red">' + I.icon('clipboard-pen-line') + '</span>' +
                          '<div class="grow"><div class="small strong">' + U.esc(c.studentName) + '</div>' +
                            '<div class="tiny faint">' + U.esc(c.courseName) + ' · ' + U.timeAgo(c.createdAt) + '</div>' +
                            '<div class="tiny mt-1">' + UI.statusBadge(c.previousStatus) + ' ' + I.icon('arrow-right') + ' ' + UI.statusBadge(c.newStatus) + '</div>' +
                          '</div>' +
                        '</div>').join('')
                    : UI.empty({ icon: 'shield-check', title: 'Aucune correction', message: 'Aucune présence n’a été corrigée pour le moment.' })) +
                '</div>' +
              '</div>' +
              '<div class="cta-card">' +
                '<span class="list-icon">' + I.icon('users') + '</span>' +
                '<div class="grow"><h3>Gérer les comptes</h3><p>Ajouter un étudiant ou un responsable de classe.</p></div>' +
                '<a class="btn btn-secondary" href="#/admin/users">' + I.icon('user-plus') + 'Utilisateurs</a>' +
              '</div>' +
            '</div>' +
          '</div>';

        I.refresh();

        /* Graphiques */
        CT.charts.bars(root.querySelector('#chart-week'), {
          labels: data.weekly.map((d) => d.label),
          series: [
            { label: 'Présents', data: data.weekly.map((d) => d.present), color: CT.charts.PALETTE.green },
            { label: 'Retards', data: data.weekly.map((d) => d.late), color: CT.charts.PALETTE.orange },
            { label: 'Absents', data: data.weekly.map((d) => d.absent), color: CT.charts.PALETTE.red }
          ]
        });

        const statusCanvas = root.querySelector('#chart-status');
        CT.charts.doughnut(statusCanvas, {
          data: [data.breakdown.present, data.breakdown.late, data.breakdown.absent]
        });
        CT.charts.centerText(statusCanvas, k.attendanceRate + ' %', 'de présence');

        /* Interactions */
        root.querySelectorAll('[data-session]').forEach((tr) => {
          tr.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            CT.pages.shared.openSessionDetail(tr.dataset.session);
          });
        });
        root.querySelectorAll('[data-open]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            CT.pages.shared.openSessionDetail(btn.dataset.open);
          });
        });
        root.querySelector('#dash-refresh').addEventListener('click', load);
        root.querySelector('#dash-new-session').addEventListener('click', () => CT.pages.newSessionModal(load));
      }

      await load();
    }
  });
})();
