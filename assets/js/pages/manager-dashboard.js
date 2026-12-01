/* ==========================================================================
   ClassTrack V2 — manager-dashboard.js
   Tableau de bord du responsable de classe : séances du jour, prochaine séance,
   pointage GPS, présences du jour et flux de pointages en direct.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;
  const SH = CT.pages.shared;

  CT.router.register({
    path: '/manager/dashboard',
    title: 'Tableau de bord',
    subtitle: 'Vue d’ensemble de ma classe',
    roles: [CT.ROLES.MANAGER],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          '<div id="mgr-body">' + UI.loading('Chargement de votre tableau de bord…') + '</div>' +
        '</div>';

      const body = root.querySelector('#mgr-body');

      async function load() {
        const data = await CT.api.getDashboard();
        render(data);
        return data;
      }

      function render(data) {
        const k = data.kpis;
        const open = data.openSession;

        body.innerHTML =
          /* --- Bandeau --- */
          '<div class="hero mb-3">' +
            UI.avatar(data.manager, 'lg') +
            '<div class="grow">' +
              '<h2>Bonjour ' + U.esc(data.manager.firstName) + ' 👋</h2>' +
              '<p>' + U.esc(CT.ROLE_LABELS[data.manager.role]) + ' · ' + U.esc(data.class ? data.class.name : 'Classe non affectée') +
                (data.class && data.class.room ? ' · ' + U.esc(data.class.room) : '') + '</p>' +
              '<div class="chips">' +
                '<span class="chip">' + I.icon('users') + k.students + ' étudiants</span>' +
                '<span class="chip">' + I.icon('calendar-days') + k.todaySessions + ' séance(s) aujourd’hui</span>' +
                (open ? '<span class="chip">' + I.icon('radio') + 'Séance en cours</span>' : '') +
              '</div>' +
            '</div>' +
            '<div class="hero-actions">' +
              '<button class="btn btn-secondary" id="go-gps">' + I.icon('map-pin') + 'Pointage GPS</button>' +
              '<button class="btn btn-primary" id="go-qr">' + I.icon('qr-code') + 'QR Code</button>' +
            '</div>' +
          '</div>' +

          /* --- Indicateurs --- */
          '<div class="grid grid-kpi mb-3">' +
            UI.kpi({ label: 'Étudiants', value: k.students, icon: 'graduation-cap', tone: 'blue' }) +
            UI.kpi({ label: 'Séances du jour', value: k.todaySessions, icon: 'calendar-days', tone: 'navy' }) +
            UI.kpi({ label: 'Présents du jour', value: k.presents, icon: 'check-circle-2', tone: 'green' }) +
            UI.kpi({ label: 'Retards du jour', value: k.lates, icon: 'alarm-clock', tone: 'orange' }) +
            UI.kpi({ label: 'Absents du jour', value: k.absents, icon: 'user-x', tone: 'red' }) +
            UI.kpi({ label: 'Taux du jour', value: k.rate, unit: '%', icon: 'percent', accent: true }) +
          '</div>' +

          '<div class="grid grid-main">' +
            '<div class="stack">' +
              /* --- Séances du jour --- */
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('calendar-days') + 'Séances du jour</h3>' +
                  '<p>' + U.formatDate(U.todayISO()) + '</p></div>' +
                  '<a class="link-sm" href="#/manager/sessions">Toutes mes séances ' + I.icon('arrow-right') + '</a></div>' +
                '<div id="today-sessions">' +
                  (data.todaySessions.length
                    ? data.todaySessions.map((s) => SH.sessionCard(s, CT.ROLES.MANAGER)).join('')
                    : UI.empty({ icon: 'calendar-x', title: 'Aucune séance aujourd’hui', message: 'Créez une séance pour permettre le pointage des étudiants.', action: '<button class="btn btn-primary" id="empty-new">' + I.icon('calendar-plus') + 'Créer une séance</button>' })) +
                '</div>' +
              '</div>' +

              /* --- Pointages en direct --- */
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('activity') + 'Derniers pointages</h3>' +
                  '<p>' + (open ? 'Mise à jour automatique pendant la séance' : 'Aucune séance ouverte actuellement') + '</p></div>' +
                  (open ? '<span class="chip">' + I.icon('radio') + 'En direct</span>' : '') + '</div>' +
                '<div class="live-feed" id="live-feed">' +
                  (data.recentScans.length
                    ? data.recentScans.map(scanRow).join('')
                    : UI.empty({ icon: 'scan-line', title: 'Aucun pointage', message: 'Les pointages apparaîtront ici dès qu’un étudiant scannera le QR Code.' })) +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="stack">' +
              /* --- Prochaine séance --- */
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('calendar-clock') + 'Prochaine séance</h3></div></div>' +
                '<div class="card-body">' +
                  (data.nextSession
                    ? '<h4 style="font-size:15px">' + U.esc(data.nextSession.courseName) + '</h4>' +
                      '<p class="small muted mt-1">' + U.formatDayLabel(data.nextSession.date) + ' · ' +
                        U.esc(data.nextSession.start) + ' – ' + U.esc(data.nextSession.end) + '</p>' +
                      '<p class="tiny faint mt-1">' + I.icon('map-pin') + ' ' + U.esc(data.nextSession.room || 'Salle non définie') + '</p>' +
                      '<div class="mt-3">' + SH.rulesBox(data.nextSession) + '</div>' +
                      '<button class="btn btn-secondary btn-block mt-3" id="next-details">' + I.icon('eye') + 'Voir le détail</button>'
                    : UI.empty({ icon: 'calendar-plus', title: 'Aucune séance à venir', message: 'Planifiez vos prochaines séances depuis l’onglet « Mes séances ».' })) +
                '</div>' +
              '</div>' +

              /* --- État GPS --- */
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('map-pin') + 'Ma présence GPS</h3>' +
                  '<p>Prérequis à la génération du QR Code</p></div></div>' +
                '<div class="card-body">' +
                  '<div class="geo-state ' + (data.locationValidated ? 'valid' : 'pending') + '">' +
                    '<span class="list-icon ' + (data.locationValidated ? 'green' : 'orange') + '">' +
                      I.icon(data.locationValidated ? 'shield-check' : 'map-pin') + '</span>' +
                    '<div class="grow">' +
                      '<div class="small strong">' + (data.locationValidated ? 'Position validée' : 'Position à vérifier') + '</div>' +
                      '<div class="tiny faint">' + (data.locationValidated
                        ? 'Vous pouvez générer le QR Code de la séance ouverte.'
                        : 'Vérifiez votre position par rapport à la salle avant de générer le QR Code.') + '</div>' +
                    '</div>' +
                  '</div>' +
                  '<button class="btn ' + (data.locationValidated ? 'btn-secondary' : 'btn-primary') + ' btn-block mt-3" id="go-gps-2">' +
                    I.icon('locate-fixed') + 'Vérifier ma position</button>' +
                '</div>' +
              '</div>' +

              /* --- Séance en cours --- */
              (open
                ? '<div class="cta-card">' +
                    '<span class="list-icon">' + I.icon('qr-code') + '</span>' +
                    '<div class="grow"><h3>' + U.esc(open.courseName) + '</h3>' +
                      '<p>' + open.scanned + ' pointage(s) · ' + open.present + ' présent(s) · ' + open.late + ' retard(s)</p></div>' +
                    '<button class="btn btn-secondary" id="go-qr-2">' + I.icon('qr-code') + 'Afficher le QR</button>' +
                  '</div>'
                : '') +
            '</div>' +
          '</div>';

        I.refresh();

        /* Actions de séance */
        SH.bindSessionActions(body, {
          open: (id, btn) => runAction(() => CT.api.openSession(id), 'Séance ouverte. Vous pouvez valider votre position puis générer le QR Code.', btn, load),
          close: (id, btn) => runAction(() => CT.api.closeSession(id), 'Séance clôturée. Les étudiants sans pointage ont été marqués absents.', btn, load),
          cancel: (id, btn) => confirmCancel(id, btn, load),
          qr: () => CT.router.navigate('/manager/qr'),
          details: (id) => SH.openSessionDetail(id)
        });

        body.querySelector('#go-gps').addEventListener('click', () => CT.router.navigate('/manager/location'));
        body.querySelector('#go-qr').addEventListener('click', () => CT.router.navigate('/manager/qr'));
        const gps2 = body.querySelector('#go-gps-2');
        if (gps2) gps2.addEventListener('click', () => CT.router.navigate('/manager/location'));
        const qr2 = body.querySelector('#go-qr-2');
        if (qr2) qr2.addEventListener('click', () => CT.router.navigate('/manager/qr'));
        const nextDetails = body.querySelector('#next-details');
        if (nextDetails) nextDetails.addEventListener('click', () => SH.openSessionDetail(data.nextSession.id));
        const emptyNew = body.querySelector('#empty-new');
        if (emptyNew) emptyNew.addEventListener('click', () => CT.pages.newSessionModal(load, { classId: data.manager.classId }));
      }

      function scanRow(rec) {
        return '<div class="live-row">' + UI.avatar(rec.student, 'sm') +
          '<div class="grow"><div class="small strong">' + U.esc(U.fullName(rec.student)) + '</div>' +
            '<div class="tiny faint">' + U.esc(rec.student.matricule || '') + '</div></div>' +
          UI.statusBadge(rec.status) +
          '<span class="time">' + U.formatTime(rec.scannedAt) + '</span>' +
        '</div>';
      }

      async function runAction(fn, successMessage, btn, after) {
        UI.setLoading(btn, true);
        try {
          await fn();
          UI.success(successMessage);
          if (after) after();
        } catch (err) {
          UI.setLoading(btn, false);
          UI.error(CT.api.errorMessage(err));
        }
      }

      async function confirmCancel(id, btn, after) {
        const ok = await UI.confirm({
          title: 'Annuler cette séance ?',
          message: 'Les étudiants seront informés de l’annulation. Cette action est définitive.',
          confirmLabel: 'Annuler la séance',
          danger: true,
          icon: 'ban'
        });
        if (!ok) return;
        runAction(() => CT.api.cancelSession(id, 'Annulée par le responsable'), 'Séance annulée.', btn, after);
      }

      /* Mise à jour en direct des pointages (sans recharger la page) */
      CT.store.onPage('attendance:new', U.debounce(() => { load(); }, 800));
      CT.store.onPage('session:closed', U.debounce(() => { load(); }, 400));

      await load();
    }
  });
})();
