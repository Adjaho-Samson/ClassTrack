/* ==========================================================================
   ClassTrack V2 — student-stats.js
   Statistiques personnelles : taux de présence, retards, absences, évolution
   et répartition des statuts (Chart.js).
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  CT.router.register({
    path: '/student/stats',
    title: 'Statistiques',
    subtitle: 'Analyse de mes présences',
    roles: [CT.ROLES.STUDENT],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Mes statistiques',
            subtitle: 'Évolution de votre assiduité, répartition des statuts et détail par cours.',
            actions: '<a class="btn btn-secondary" href="#/student/history">' + I.icon('history') + 'Historique</a>'
          }) +
          '<div id="stats-body">' + UI.loading('Calcul de vos statistiques…') + '</div>' +
        '</div>';

      const body = root.querySelector('#stats-body');
      const [data, mine] = await Promise.all([CT.api.getDashboard(), CT.api.getMyAttendance({})]);
      const records = mine.records.filter((r) => r.session);
      const stats = mine.stats;

      /* --- Agrégation par semaine --- */
      const byWeek = {};
      records.forEach((r) => {
        const key = U.isoWeekKey(U.parseDateTime(r.session.date, '12:00'));
        byWeek[key] = byWeek[key] || { present: 0, late: 0, absent: 0, total: 0 };
        byWeek[key][r.status] += 1;
        byWeek[key].total += 1;
      });
      const weeks = Object.keys(byWeek).sort().slice(-8);
      const weekLabels = weeks.map((w) => 'S' + w.split('-S')[1]);
      const weekRates = weeks.map((w) => {
        const c = byWeek[w];
        return c.total ? Math.round(((c.present + c.late) / c.total) * 100) : 0;
      });

      /* --- Agrégation par mois --- */
      const byMonth = {};
      records.forEach((r) => {
        const key = r.session.date.slice(0, 7);
        byMonth[key] = byMonth[key] || { present: 0, late: 0, absent: 0 };
        byMonth[key][r.status] += 1;
      });
      const months = Object.keys(byMonth).sort().slice(-6);
      const monthLabels = months.map((m) => {
        const [y, mm] = m.split('-');
        return U.MONTHS_FR_SHORT[parseInt(mm, 10) - 1] + ' ' + y.slice(2);
      });

      body.innerHTML =
        /* --- Indicateurs --- */
        '<div class="stat-hero mb-3">' +
          '<div><span>' + I.icon('percent') + 'Taux de présence</span><strong>' + stats.rate + '<small> %</small></strong></div>' +
          '<div class="present"><span>' + I.icon('check-circle-2') + 'Présences</span><strong>' + stats.present + '</strong></div>' +
          '<div class="late"><span>' + I.icon('alarm-clock') + 'Retards</span><strong>' + stats.late + '</strong></div>' +
          '<div class="absent"><span>' + I.icon('user-x') + 'Absences</span><strong>' + stats.absent + '</strong></div>' +
          '<div><span>' + I.icon('calendar-days') + 'Séances suivies</span><strong>' + data.kpis.totalSessions + '</strong></div>' +
        '</div>' +

        (stats.rate < 75
          ? '<div class="mb-3">' + UI.alertHtml('warning',
              '<strong>Votre taux de présence est de ' + stats.rate + ' %.</strong> ' +
              'Un taux inférieur à 75 % peut entraîner un refus d’admission aux examens. Rapprochez-vous de votre responsable de classe.') + '</div>'
          : '') +

        '<div class="grid grid-main mb-3">' +
          '<div class="card">' +
            '<div class="card-head"><div><h3>' + I.icon('trending-up') + 'Évolution de mon taux de présence</h3>' +
              '<p>Par semaine, sur les ' + weekLabels.length + ' dernières semaines</p></div></div>' +
            '<div class="card-body"><div class="chart-box lg"><canvas id="chart-evolution"></canvas></div></div>' +
          '</div>' +
          '<div class="card">' +
            '<div class="card-head"><div><h3>' + I.icon('pie-chart') + 'Répartition des statuts</h3>' +
              '<p>' + stats.total + ' séance(s) enregistrée(s)</p></div></div>' +
            '<div class="card-body">' +
              '<div class="chart-box sm"><canvas id="chart-status"></canvas></div>' +
              '<div class="legend mt-2" style="justify-content:center">' +
                '<span><i style="background:var(--ct-present)"></i>Présents</span>' +
                '<span><i style="background:var(--ct-late)"></i>Retards</span>' +
                '<span><i style="background:var(--ct-absent)"></i>Absents</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="grid grid-2 mb-3">' +
          '<div class="card">' +
            '<div class="card-head"><div><h3>' + I.icon('bar-chart-3') + 'Présences par mois</h3>' +
              '<p>Nombre de séances par statut et par mois</p></div></div>' +
            '<div class="card-body"><div class="chart-box"><canvas id="chart-months"></canvas></div>' +
              '<div class="chart-legend" style="padding:14px 0 0">' +
                '<span><i style="background:var(--ct-present)"></i>Présents</span>' +
                '<span><i style="background:var(--ct-late)"></i>Retards</span>' +
                '<span><i style="background:var(--ct-absent)"></i>Absents</span>' +
              '</div></div>' +
          '</div>' +
          '<div class="card">' +
            '<div class="card-head"><div><h3>' + I.icon('book-open') + 'Détail par cours</h3>' +
              '<p>Taux de présence et volume de séances</p></div></div>' +
            '<div class="card-body"><div class="rank-list">' +
              (data.courseStats.length
                ? data.courseStats.map((c) =>
                    '<div class="rank-item">' +
                      '<div class="rank-top"><strong>' + U.esc(c.name) + '</strong>' +
                        '<span>' + c.rate + ' % · ' + c.total + ' séance(s)</span></div>' +
                      '<div class="progress ' + (c.rate >= 80 ? 'green' : c.rate >= 65 ? 'orange' : 'red') + '">' +
                        '<span style="width:' + c.rate + '%"></span></div>' +
                    '</div>').join('')
                : UI.empty({ icon: 'book-open', title: 'Aucune donnée', message: 'Vos statistiques par cours apparaîtront après vos premières séances.' })) +
            '</div></div>' +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-head"><div><h3>' + I.icon('calendar-range') + 'Détail hebdomadaire</h3>' +
            '<p>Synthèse des ' + weeks.length + ' dernières semaines</p></div></div>' +
          '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
            '<th>Semaine</th><th>Séances</th><th>Présents</th><th>Retards</th><th>Absents</th><th>Taux</th>' +
          '</tr></thead><tbody>' +
          weeks.slice().reverse().map((w) => {
            const c = byWeek[w];
            const rate = c.total ? Math.round(((c.present + c.late) / c.total) * 100) : 0;
            return '<tr><td data-label="Semaine"><span class="strong">Semaine ' + w.split('-S')[1] + '</span> <span class="tiny faint">(' + w.split('-S')[0] + ')</span></td>' +
              '<td data-label="Séances"><span class="num">' + c.total + '</span></td>' +
              '<td data-label="Présents"><span class="num">' + c.present + '</span></td>' +
              '<td data-label="Retards"><span class="num">' + c.late + '</span></td>' +
              '<td data-label="Absents"><span class="num">' + c.absent + '</span></td>' +
              '<td data-label="Taux"><span class="badge ' + (rate >= 80 ? 'present' : rate >= 65 ? 'late' : 'absent') + '">' + rate + ' %</span></td></tr>';
          }).join('') +
          '</tbody></table></div>' +
        '</div>';

      I.refresh();

      /* --- Graphiques --- */
      CT.charts.area(root.querySelector('#chart-evolution'), {
        labels: weekLabels,
        data: weekRates,
        label: 'Taux de présence',
        unit: '%',
        max: 100,
        color: CT.charts.PALETTE.blue
      });

      const donut = root.querySelector('#chart-status');
      CT.charts.doughnut(donut, { data: [stats.present, stats.late, stats.absent] });
      CT.charts.centerText(donut, stats.rate + ' %', 'présence');

      CT.charts.bars(root.querySelector('#chart-months'), {
        labels: monthLabels,
        stacked: true,
        series: [
          { label: 'Présents', data: months.map((m) => byMonth[m].present), color: CT.charts.PALETTE.green },
          { label: 'Retards', data: months.map((m) => byMonth[m].late), color: CT.charts.PALETTE.orange },
          { label: 'Absents', data: months.map((m) => byMonth[m].absent), color: CT.charts.PALETTE.red }
        ]
      });
    }
  });
})();
