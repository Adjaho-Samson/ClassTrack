/* ==========================================================================
   ClassTrack V2 — manager-qr.js
   Génération et affichage du QR Code dynamique de la séance :
   jeton fourni par le backend, renouvellement toutes les 20 secondes,
   compteurs de présence en direct.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  CT.router.register({
    path: '/manager/qr',
    title: 'QR Code dynamique',
    subtitle: 'Jeton de présence renouvelé toutes les 20 secondes',
    roles: [CT.ROLES.MANAGER],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'QR Code dynamique',
            subtitle: 'Affichez ce code aux étudiants : chacun le scanne pour pointer sa présence.',
            actions:
              '<button class="btn btn-secondary" id="qr-renew">' + I.icon('refresh-cw') + 'Renouveler</button>' +
              '<button class="btn btn-primary" id="qr-fullscreen">' + I.icon('maximize-2') + 'Plein écran</button>'
          }) +
          '<div id="qr-body">' + UI.loading('Préparation du QR Code…') + '</div>' +
        '</div>';

      const body = root.querySelector('#qr-body');
      let session = null;
      let token = null;
      let timer = null;
      let targets = [];
      let stopSim = null;

      function gate(opts) {
        body.innerHTML =
          '<div class="card"><div class="gate">' +
            '<span class="gate-icon">' + I.icon(opts.icon) + '</span>' +
            '<h3>' + U.esc(opts.title) + '</h3>' +
            '<p>' + U.esc(opts.message) + '</p>' +
            '<div class="btn-group" style="justify-content:center">' +
              (opts.secondary ? '<a class="btn btn-secondary" href="#' + opts.secondary.path + '">' + I.icon(opts.secondary.icon) + opts.secondary.label + '</a>' : '') +
              '<a class="btn btn-primary" href="#' + opts.ctaPath + '">' + I.icon(opts.ctaIcon || 'arrow-right') + opts.ctaLabel + '</a>' +
            '</div>' +
          '</div></div>';
        I.refresh();
      }

      function drawQr() {
        targets.forEach((t) => { if (document.body.contains(t)) CT.qr.render(t, token.token, { label: 'QR Code de présence — ' + session.courseName }); });
        const txt = body.querySelector('#qr-token-text');
        if (txt) txt.textContent = token.token;
      }

      async function renew(animate) {
        if (!session) return false;
        const card = body.querySelector('#qr-card');
        try {
          const next = await CT.api.generateQrToken(session.id);
          token = next;
          if (animate && card) {
            card.classList.add('renewing');
            setTimeout(() => card.classList.remove('renewing'), 750);
          }
          drawQr();
          return true;
        } catch (err) {
          if (err && err.code === 'LOCATION_REQUIRED') {
            stopAll();
            gate({
              icon: 'map-pin-off',
              title: 'Présence GPS non validée',
              message: 'Vous devez confirmer votre position dans la salle avant de pouvoir générer le QR Code. Cliquez sur « Vérifier ma position » pour lancer la géolocalisation.',
              ctaLabel: 'Vérifier ma position',
              ctaIcon: 'locate-fixed',
              ctaPath: '/manager/location',
              secondary: { path: '/manager/sessions', icon: 'calendar-days', label: 'Mes séances' }
            });
            return;
          }
          if (err && err.code === 'SESSION_NOT_OPEN') {
            stopAll();
            gate({
              icon: 'lock',
              title: 'La séance n’est plus ouverte',
              message: 'Le QR Code n’est disponible que pendant une séance ouverte. Ouvrez une séance pour autoriser le pointage.',
              ctaLabel: 'Ouvrir une séance',
              ctaIcon: 'play',
              ctaPath: '/manager/sessions'
            });
            return;
          }
          UI.error(CT.api.errorMessage(err));
          return false;
        }
      }

      function stopAll() {
        if (timer) timer.stop();
        if (stopSim) stopSim();
        CT.api.stopSimulation(session ? session.id : null);
      }
      CT.store.onLeave(stopAll);

      async function refreshCounters() {
        if (!session) return;
        try {
          const data = await CT.api.getAttendance(session.id);
          session = data.session;
          const set = (id, v) => { const n = body.querySelector(id); if (n) n.textContent = v; };
          set('#c-scanned', data.stats.total);
          set('#c-present', data.stats.present);
          set('#c-late', data.stats.late);
          set('#c-absent', data.stats.absent);
          set('#c-expected', data.expected);
          const feed = body.querySelector('#qr-live');
          if (feed) {
            const recent = data.records.filter((r) => r.scannedAt).slice(-6).reverse();
            feed.innerHTML = recent.length
              ? recent.map((r) =>
                  '<div class="live-row">' + UI.avatar(r.student, 'sm') +
                    '<div class="grow"><div class="small strong">' + U.esc(U.fullName(r.student)) + '</div>' +
                      '<div class="tiny faint">' + U.esc(r.student.matricule || '') + '</div></div>' +
                    UI.statusBadge(r.status) +
                    '<span class="time">' + U.formatTime(r.scannedAt) + '</span>' +
                  '</div>').join('')
              : UI.empty({ icon: 'scan-line', title: 'En attente du premier scan', message: 'Les pointages apparaîtront ici en temps réel.' });
          }
        } catch (e) { /* silencieux : le rafraîchissement suivant réessaiera */ }
      }

      function stage() {
        const rules = CT.api.statusRules(session) || {};
        body.innerHTML =
          '<div class="qr-stage">' +
            '<div class="qr-card" id="qr-card">' +
              '<div class="qr-head"><h3>' + U.esc(session.courseName) + '</h3>' + UI.statusBadge(session.status, true) + '</div>' +
              '<div class="qr-frame" id="qr-target"></div>' +
              '<div class="qr-timer">' +
                '<div id="qr-ring"></div>' +
                '<div class="qr-timer-text"><strong id="qr-timer-label">Renouvellement automatique</strong>' +
                  '<span>Nouveau jeton toutes les ' + CT.config.QR_ROTATION_SECONDS + ' secondes</span></div>' +
              '</div>' +
              '<div class="qr-token">' +
                '<span class="tag">' + (CT.api.isDemo ? 'DEMO' : 'LIVE') + '</span>' +
                '<span id="qr-token-text" class="mono"></span>' +
                '<button id="qr-copy" title="Copier le jeton">' + I.icon('copy') + '</button>' +
              '</div>' +
              (CT.api.isDemo
                ? '<p class="tiny faint mt-2">Jeton de démonstration — aucun jeton de sécurité réel n’est généré côté client.</p>'
                : '') +
            '</div>' +

            '<div class="qr-side">' +
              '<div class="card"><div class="card-body tight">' +
                '<div class="kv"><span class="k">Classe</span><span class="v">' + U.esc(session.className) + '</span></div>' +
                '<div class="kv"><span class="k">Date</span><span class="v">' + U.formatDate(session.date) + '</span></div>' +
                '<div class="kv"><span class="k">Horaires</span><span class="v num">' + U.esc(session.start) + ' – ' + U.esc(session.end) + '</span></div>' +
                '<div class="kv"><span class="k">Salle</span><span class="v">' + U.esc(session.room || '—') + '</span></div>' +
                '<div class="kv"><span class="k">Présent jusqu’à</span><span class="v">' + U.esc(rules.toleranceEnd || '—') + '</span></div>' +
                '<div class="kv"><span class="k">Limite de pointage</span><span class="v">' + U.esc(rules.limit || '—') + '</span></div>' +
              '</div></div>' +

              '<div class="qr-counters">' +
                '<div><strong id="c-scanned">0</strong><span>ont pointé</span></div>' +
                '<div class="present"><strong id="c-present">0</strong><span>présents</span></div>' +
                '<div class="late"><strong id="c-late">0</strong><span>retards</span></div>' +
              '</div>' +
              '<div class="qr-counters" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
                '<div class="absent"><strong id="c-absent">0</strong><span>absents</span></div>' +
                '<div><strong id="c-expected">—</strong><span>attendus</span></div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('activity') + 'Pointages en direct</h3></div>' +
                  '<span class="chip">' + I.icon('radio') + 'Live</span></div>' +
                '<div class="live-feed" id="qr-live" style="max-height:250px"></div>' +
              '</div>' +

              '<div class="btn-group">' +
                '<a class="btn btn-secondary grow" href="#/manager/students?session=' + session.id + '">' + I.icon('users') + 'Liste des étudiants</a>' +
                '<button class="btn btn-secondary" id="qr-renew-2">' + I.icon('refresh-cw') + 'Renouveler</button>' +
              '</div>' +
            '</div>' +
          '</div>';

        I.refresh();
        targets = [body.querySelector('#qr-target')];
        drawQr();

        body.querySelector('#qr-copy').addEventListener('click', async () => {
          try {
            await U.copyToClipboard(token.token);
            UI.success('Jeton copié dans le presse-papiers.');
          } catch (e) {
            UI.error('Copie impossible sur ce navigateur.');
          }
        });
        body.querySelector('#qr-renew-2').addEventListener('click', async () => {
          await renew(true);
          if (timer) timer.reset();
        });

        timer = CT.qr.countdown({
          seconds: CT.config.QR_ROTATION_SECONDS,
          onTick: (remaining) => {
            const ring = body.querySelector('#qr-ring');
            if (ring) ring.outerHTML = '<div id="qr-ring">' + CT.qr.ringMarkup(remaining, CT.config.QR_ROTATION_SECONDS) + '</div>';
            const label = body.querySelector('#qr-timer-label');
            if (label) label.textContent = remaining <= 5 ? 'Renouvellement imminent…' : 'Jeton valide pendant ' + remaining + ' s';
          },
          onExpire: () => { renew(true); }
        });

        refreshCounters();
        S_interval = CT.store.interval(refreshCounters, 5000);
        CT.store.onPage('attendance:new', U.debounce(refreshCounters, 500));
        if (CT.api.isDemo) stopSim = CT.api.startSimulation(session.id, 5200);
      }

      let S_interval = null;

      /* --- Initialisation --- */
      async function init() {
        try {
          const sessions = await CT.api.getSessions({ scope: 'mine', status: CT.SESSION.OPEN });
          if (!sessions.length) {
            gate({
              icon: 'calendar-x',
              title: 'Aucune séance ouverte',
              message: 'Le QR Code n’est disponible que pendant une séance ouverte. Ouvrez une séance depuis la liste de vos séances, puis revenez ici.',
              ctaLabel: 'Ouvrir une séance',
              ctaIcon: 'play',
              ctaPath: '/manager/sessions'
            });
            return;
          }
          if (sessions.length === 1) {
            session = sessions[0];
            const ok = await renew(false);
            if (ok) stage();
            return;
          }
          UI.modal({
            title: 'Plusieurs séances ouvertes',
            subtitle: 'Choisissez la séance pour laquelle générer le QR Code',
            size: 'narrow',
            body: '<div class="stack-sm">' + sessions.map((s) =>
              '<button class="btn btn-secondary btn-block" data-ses="' + s.id + '" style="justify-content:flex-start">' +
                I.icon('book-open') + U.esc(s.courseName) + ' · ' + U.esc(s.start) + '</button>').join('') + '</div>',
            footer: '<button class="btn btn-secondary" data-close>Annuler</button>',
            onMount: (api, node) => {
              node.querySelectorAll('[data-ses]').forEach((b) => b.addEventListener('click', async () => {
                session = sessions.find((s) => s.id === b.dataset.ses);
                api.close();
                const ok = await renew(false);
                if (ok) stage();
              }));
            }
          });
        } catch (err) {
          body.innerHTML = UI.alertHtml('danger', CT.api.errorMessage(err));
        }
      }
      await init();

      /* --- Boutons d'en-tête --- */
      root.querySelector('#qr-renew').addEventListener('click', async () => {
        await renew(true);
        if (timer) timer.reset();
      });
      root.querySelector('#qr-fullscreen').addEventListener('click', openFullscreen);

      function openFullscreen() {
        if (!token || !session) { UI.warning('Aucun QR Code à afficher.'); return; }
        const overlay = U.el(
          '<div class="qr-fullscreen">' +
            '<div class="row-between" style="width:min(560px,90vw)">' +
              '<div><h3 style="font-size:19px">' + U.esc(session.courseName) + '</h3>' +
                '<p class="small muted">' + U.esc(session.className) + ' · ' + U.esc(session.start) + ' – ' + U.esc(session.end) + '</p></div>' +
              '<button class="btn btn-secondary btn-sm" id="fs-close">' + I.icon('minimize-2') + 'Quitter</button>' +
            '</div>' +
            '<div class="qr-frame" id="qr-target-fs"></div>' +
            '<div class="row" style="gap:14px">' +
              '<div id="qr-ring-fs"></div>' +
              '<div class="qr-timer-text"><strong id="fs-label">Plein écran</strong><span>Les étudiants scannent ce code</span></div>' +
            '</div>' +
          '</div>'
        );
        document.body.appendChild(overlay);
        I.refresh();
        const fsTarget = overlay.querySelector('#qr-target-fs');
        targets.push(fsTarget);
        CT.qr.render(fsTarget, token.token, { label: 'QR Code plein écran' });
        overlay.querySelector('#qr-ring-fs').innerHTML = CT.qr.ringMarkup(timer ? timer.remaining : CT.config.QR_ROTATION_SECONDS, CT.config.QR_ROTATION_SECONDS);
        const close = () => { overlay.remove(); targets = targets.filter((t) => t !== fsTarget); };
        overlay.querySelector('#fs-close').addEventListener('click', close);
        document.addEventListener('keydown', function onEsc(e) {
          if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onEsc); }
        });
        CT.store.onLeave(close);
        /* Miroir du compte à rebours */
        const mirror = CT.store.interval(() => {
          if (!document.body.contains(overlay)) { clearInterval(mirror); return; }
          const ring = overlay.querySelector('#qr-ring-fs');
          if (ring && timer) ring.innerHTML = CT.qr.ringMarkup(timer.remaining, CT.config.QR_ROTATION_SECONDS);
        }, 1000);
      }
    }
  });
})();
