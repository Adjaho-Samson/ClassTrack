/* ==========================================================================
   ClassTrack V2 — student-dashboard.js
   Tableau de bord étudiant : identité, indicateurs de présence, séance du jour
   et derniers pointages.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;
  const SH = CT.pages.shared;

  CT.router.register({
    path: '/student/dashboard',
    title: 'Tableau de bord',
    subtitle: 'Mes présences en un coup d’œil',
    roles: [CT.ROLES.STUDENT],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          '<div id="stu-body">' + UI.loading('Chargement de vos informations…') + '</div>' +
        '</div>';

      const body = root.querySelector('#stu-body');
      const data = await CT.api.getDashboard();
      const k = data.kpis;

      const trend = k.rate >= 80 ? 'up' : k.rate >= 65 ? 'flat' : 'down';

      body.innerHTML =
        /* --- Bandeau --- */
        '<div class="hero mb-3">' +
          UI.avatar(data.student, 'lg') +
          '<div class="grow">' +
            '<h2>' + U.esc(U.fullName(data.student)) + '</h2>' +
            '<p>' + U.esc(data.student.matricule || 'Matricule non renseigné') + ' · ' +
              U.esc(data.class ? data.class.name : 'Classe non affectée') + '</p>' +
            '<div class="chips">' +
              '<span class="chip">' + I.icon('calendar-days') + k.sessions + ' séance(s) pointée(s)</span>' +
              '<span class="chip">' + I.icon('percent') + k.rate + ' % de présence</span>' +
            '</div>' +
          '</div>' +
          '<div class="hero-actions">' +
            '<a class="btn btn-primary btn-lg" href="#/student/scan">' + I.icon('scan-line') + 'Scanner un QR Code</a>' +
            '<a class="btn btn-secondary" href="#/student/stats">' + I.icon('bar-chart-3') + 'Statistiques</a>' +
          '</div>' +
        '</div>' +

        /* --- Indicateurs --- */
        '<div class="grid grid-kpi mb-3">' +
          UI.kpi({ label: 'Séances au total', value: k.totalSessions, icon: 'calendar-days', tone: 'navy', foot: k.sessions + ' déjà pointée(s)' }) +
          UI.kpi({ label: 'Présences', value: k.presents, icon: 'check-circle-2', tone: 'green', foot: U.pct(k.presents, k.sessions) + ' % des séances' }) +
          UI.kpi({ label: 'Retards', value: k.lates, icon: 'alarm-clock', tone: 'orange', foot: U.pct(k.lates, k.sessions) + ' % des séances' }) +
          UI.kpi({ label: 'Absences', value: k.absents, icon: 'user-x', tone: 'red', foot: U.pct(k.absents, k.sessions) + ' % des séances' }) +
          UI.kpi({
            label: 'Taux de présence', value: k.rate, unit: '%', icon: 'percent', accent: true,
            trend: { value: k.rate >= 80 ? 'Bon niveau' : k.rate >= 65 ? 'À améliorer' : 'Insuffisant', direction: trend === 'down' ? 'down' : 'up' },
            foot: 'présents + retards sur l’ensemble des séances'
          }) +
        '</div>' +

        '<div class="grid grid-main">' +
          '<div class="stack">' +
            /* --- Séance en cours / prochaine --- */
            (data.openSession
              ? '<div class="card" style="border-color:#b7e6cb;background:linear-gradient(180deg,#fbfffd,#f4fbf7)">' +
                  '<div class="card-head"><div><h3>' + I.icon('radio') + 'Séance en cours</h3>' +
                    '<p>Le pointage est ouvert — scannez le QR Code du responsable</p></div>' +
                    UI.statusBadge(data.openSession.status, true) + '</div>' +
                  '<div class="card-body">' +
                    '<div class="row-between row-wrap">' +
                      '<div>' +
                        '<h4 style="font-size:17px">' + U.esc(data.openSession.courseName) + '</h4>' +
                        '<p class="small muted mt-1">' + U.esc(data.openSession.start) + ' – ' + U.esc(data.openSession.end) +
                          ' · ' + U.esc(data.openSession.room || 'Salle non définie') + '</p>' +
                      '</div>' +
                      '<a class="btn btn-primary btn-lg" href="#/student/scan">' + I.icon('scan-line') + 'Pointer maintenant</a>' +
                    '</div>' +
                  '</div></div>'
              : (data.nextSession
                ? '<div class="card">' +
                    '<div class="card-head"><div><h3>' + I.icon('calendar-clock') + 'Prochaine séance</h3>' +
                      '<p>Le pointage ouvrira à l’arrivée du responsable</p></div></div>' +
                    '<div class="card-body">' +
                      '<h4 style="font-size:16px">' + U.esc(data.nextSession.courseName) + '</h4>' +
                      '<p class="small muted mt-1">' + U.formatDayLabel(data.nextSession.date) + ' · ' +
                        U.esc(data.nextSession.start) + ' – ' + U.esc(data.nextSession.end) + ' · ' +
                        U.esc(data.nextSession.room || 'salle non définie') + '</p>' +
                      '<div class="mt-3">' + SH.rulesBox(data.nextSession) + '</div>' +
                    '</div></div>'
                : '<div class="card"><div class="card-body">' +
                    UI.alertHtml('info', '<strong>Aucune séance planifiée.</strong> Vos prochaines séances apparaîtront ici dès qu’elles seront programmées par le responsable de classe.') +
                  '</div></div>')) +

            /* --- Derniers pointages --- */
            '<div class="card">' +
              '<div class="card-head"><div><h3>' + I.icon('history') + 'Derniers pointages</h3>' +
                '<p>Vos dernières séances enregistrées</p></div>' +
                '<a class="link-sm" href="#/student/history">Tout voir ' + I.icon('arrow-right') + '</a></div>' +
              '<div class="list">' +
                (data.recentHistory.length
                  ? data.recentHistory.map((r) =>
                      '<div class="list-item">' +
                        '<span class="list-icon ' + (r.status === 'present' ? 'green' : r.status === 'late' ? 'orange' : 'red') + '">' +
                          I.icon(CT.STATUS_META[r.status].icon) + '</span>' +
                        '<div class="grow">' +
                          '<div class="small strong">' + U.esc(r.session.courseName) + '</div>' +
                          '<div class="tiny faint">' + U.formatDate(r.session.date, { short: true }) +
                            ' · ' + U.esc(r.session.className) + '</div>' +
                        '</div>' +
                        '<div class="right">' +
                          (r.scannedAt ? '<div class="small num strong">' + U.formatTime(r.scannedAt) + '</div>' : '<div class="tiny faint">aucun scan</div>') +
                          UI.statusBadge(r.status) +
                        '</div>' +
                      '</div>').join('')
                  : UI.empty({ icon: 'history', title: 'Aucun pointage', message: 'Votre historique apparaîtra dès votre première séance pointée.' })) +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="stack">' +
            /* --- Répartition --- */
            '<div class="card">' +
              '<div class="card-head"><div><h3>' + I.icon('pie-chart') + 'Ma répartition</h3>' +
                '<p>' + k.sessions + ' séance(s) enregistrée(s)</p></div></div>' +
              '<div class="card-body">' +
                '<div class="chart-box sm"><canvas id="stu-donut"></canvas></div>' +
                '<div class="legend mt-2" style="justify-content:center">' +
                  '<span><i style="background:var(--ct-present)"></i>Présents ' + data.breakdown.present + '</span>' +
                  '<span><i style="background:var(--ct-late)"></i>Retards ' + data.breakdown.late + '</span>' +
                  '<span><i style="background:var(--ct-absent)"></i>Absents ' + data.breakdown.absent + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +

            /* --- Par cours --- */
            '<div class="card">' +
              '<div class="card-head"><div><h3>' + I.icon('book-open') + 'Présence par cours</h3>' +
                '<p>Taux de présence et nombre de séances</p></div></div>' +
              '<div class="card-body">' +
                (data.courseStats.length
                  ? '<div class="rank-list">' + data.courseStats.slice(0, 5).map((c) =>
                      '<div class="rank-item">' +
                        '<div class="rank-top"><strong>' + U.esc(c.name) + '</strong><span>' + c.rate + ' % · ' + c.total + ' séance(s)</span></div>' +
                        '<div class="progress ' + (c.rate >= 80 ? 'green' : c.rate >= 65 ? 'orange' : 'red') + '">' +
                          '<span style="width:' + c.rate + '%"></span></div>' +
                      '</div>').join('') + '</div>'
                  : UI.empty({ icon: 'book-open', title: 'Aucune donnée', message: 'Vos statistiques par cours apparaîtront après vos premières séances.' })) +
              '</div>' +
            '</div>' +

            '<div class="cta-card">' +
              '<span class="list-icon">' + I.icon('scan-line') + '</span>' +
              '<div class="grow"><h3>Scanner un QR Code</h3><p>Pointez votre présence en quelques secondes.</p></div>' +
              '<a class="btn btn-secondary" href="#/student/scan">Ouvrir</a>' +
            '</div>' +
          '</div>' +
        '</div>';

      I.refresh();

      const canvas = root.querySelector('#stu-donut');
      CT.charts.doughnut(canvas, { data: [data.breakdown.present, data.breakdown.late, data.breakdown.absent] });
      CT.charts.centerText(canvas, k.rate + ' %', 'présence');
    }
  });
})();
