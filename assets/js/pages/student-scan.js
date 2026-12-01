/* ==========================================================================
   ClassTrack V2 — student-scan.js
   Page de scan du QR Code pour l'étudiant : caméra plein cadre, instructions,
   états de lecture, vérification du jeton et confirmation de présence.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const ERRORS = {
    TOKEN_EXPIRED: { title: 'QR Code expiré', icon: 'timer-off', tone: 'warning', hint: 'Le jeton est renouvelé toutes les ' + CT.config.QR_ROTATION_SECONDS + ' secondes. Scannez le nouveau code affiché par le responsable.' },
    SESSION_CLOSED: { title: 'Séance fermée', icon: 'lock', tone: 'error', hint: 'Le pointage n’est plus possible : la séance a été clôturée par le responsable.' },
    ALREADY_SCANNED: { title: 'Vous avez déjà pointé', icon: 'check-circle-2', tone: 'success', hint: 'Votre présence est déjà enregistrée pour cette séance.' },
    INVALID_TOKEN: { title: 'QR Code invalide', icon: 'qr-code', tone: 'error', hint: 'Ce code ne provient pas de ClassTrack ou est illisible. Scannez le code affiché par votre responsable.' },
    SESSION_NOT_OPEN: { title: 'Séance non ouverte', icon: 'calendar-clock', tone: 'warning', hint: 'Le responsable n’a pas encore ouvert la séance. Attendez l’ouverture du pointage.' },
    SESSION_CANCELLED: { title: 'Séance annulée', icon: 'ban', tone: 'error', hint: 'Cette séance a été annulée.' },
    WRONG_CLASS: { title: 'QR Code d’une autre classe', icon: 'users', tone: 'error', hint: 'Ce code correspond à une séance d’une autre classe que la vôtre.' },
    CHECKIN_LIMIT: { title: 'Limite de pointage dépassée', icon: 'alarm-clock-off', tone: 'error', hint: 'La limite de pointage de la séance est dépassée : votre présence ne peut plus être enregistrée.' },
    NETWORK: { title: 'Erreur de connexion', icon: 'wifi-off', tone: 'error', hint: 'Impossible de joindre le serveur. Vérifiez votre connexion internet puis réessayez.' },
    CAMERA: { title: 'Caméra indisponible', icon: 'camera-off', tone: 'error', hint: '' }
  };

  CT.router.register({
    path: '/student/scan',
    title: 'Scanner',
    subtitle: 'Pointer ma présence',
    roles: [CT.ROLES.STUDENT],

    async render(root) {
      const state = { view: 'idle', result: null, token: null, busy: false, openSession: null };

      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Scanner un QR Code',
            subtitle: 'Visez le code affiché par votre responsable de classe pour enregistrer votre présence.',
            actions: '<a class="btn btn-secondary" href="#/student/history">' + I.icon('history') + 'Mon historique</a>'
          }) +
          '<div class="scan-layout">' +
            /* --- Caméra --- */
            '<div class="stack">' +
              '<div class="scanner idle" id="scanner">' +
                '<div id="ct-scanner-view"></div>' +
                '<div class="scan-frame"><div class="box"><i></i><div class="line"></div></div></div>' +
                '<div class="scan-hud">' +
                  '<span class="chip" id="hud-status">' + I.icon('scan-line') + 'En attente</span>' +
                  '<span class="spacer"></span>' +
                  '<span class="chip" id="hud-secure">' + I.icon(CT.scanner.secureContext() ? 'shield-check' : 'shield-alert') +
                    (CT.scanner.secureContext() ? 'Connexion sécurisée' : 'HTTPS requis') + '</span>' +
                '</div>' +
                '<div class="scan-controls" id="scan-controls" style="position:absolute;bottom:14px;left:0;right:0;display:flex;justify-content:center;gap:8px;z-index:5"></div>' +
                '<div class="scanner-overlay" id="scan-overlay"></div>' +
              '</div>' +
              '<div id="scan-result"></div>' +
            '</div>' +

            /* --- Panneau latéral --- */
            '<div class="stack">' +
              '<div class="card" id="session-card">' + UI.loading('Recherche d’une séance ouverte…') + '</div>' +
              UI.card({
                title: 'Comment pointer ma présence ?',
                icon: 'list-checks',
                body:
                  '<div class="steps">' +
                    '<div class="step"><span class="step-num"></span><div><strong>Activez le scanner</strong>' +
                      '<span>Autorisez l’accès à la caméra lorsque le navigateur vous le demande.</span></div></div>' +
                    '<div class="step"><span class="step-num"></span><div><strong>Visez le QR Code</strong>' +
                      '<span>Placez le code affiché par le responsable dans le cadre de lecture.</span></div></div>' +
                    '<div class="step"><span class="step-num"></span><div><strong>Votre statut est calculé</strong>' +
                      '<span>Présent si le scan a lieu dans la tolérance, sinon retard. Après la limite, vous êtes marqué absent.</span></div></div>' +
                  '</div>' +
                  '<div class="mt-3">' + UI.alertHtml('info', 'Les statuts définitifs sont calculés et validés par le backend à partir de l’heure de scan.') + '</div>'
              }) +
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('keyboard') + 'Saisie manuelle</h3>' +
                  '<p>Utile si la caméra est indisponible</p></div></div>' +
                '<div class="card-body">' +
                  '<div class="field" style="margin-bottom:10px"><label for="manual-token">Jeton du QR Code</label>' +
                    '<input class="input mono" id="manual-token" placeholder="Collez le jeton affiché par le responsable">' +
                  '</div>' +
                  '<button class="btn btn-secondary btn-block" id="manual-submit">' + I.icon('check-circle-2') + 'Vérifier ce code</button>' +
                '</div>' +
              '</div>' +
              (CT.api.isDemo
                ? '<div class="card"><div class="card-head"><div><h3>' + I.icon('flask-conical') + 'Mode démonstration</h3>' +
                    '<p>Tester le parcours sans second appareil</p></div></div>' +
                  '<div class="card-body">' +
                    '<p class="small muted mb-2">Simule la lecture du jeton de démonstration de la séance ouverte (jeton fictif préfixé « DEMO »).</p>' +
                    '<button class="btn btn-primary btn-block" id="sim-scan">' + I.icon('scan-line') + 'Simuler un scan</button>' +
                  '</div></div>'
                : '') +
            '</div>' +
          '</div>' +
        '</div>';

      const scannerEl = root.querySelector('#scanner');
      const overlay = root.querySelector('#scan-overlay');
      const controls = root.querySelector('#scan-controls');
      const hud = root.querySelector('#hud-status');

      CT.store.onLeave(() => { CT.scanner.stop(); });

      /* ---------------- Rendu des états ---------------- */
      function setHud(text, icon) {
        hud.innerHTML = I.icon(icon || 'scan-line') + U.esc(text);
        I.refresh();
      }

      function setView(view, payload) {
        state.view = view;
        state.result = payload || null;
        const p = payload || {};

        if (view === 'scanning') {
          overlay.classList.add('hidden');
          scannerEl.classList.remove('idle');
          setHud('Recherche d’un QR Code…', 'scan-line');
          controls.innerHTML = '<button class="btn btn-danger" id="cam-stop">' + I.icon('square') + 'Arrêter</button>';
          controls.querySelector('#cam-stop').addEventListener('click', stopCamera);
          I.refresh();
          return;
        }

        overlay.classList.remove('hidden');
        controls.innerHTML = '';
        scannerEl.classList.add('idle');

        if (view === 'idle') {
          overlay.className = 'scanner-overlay';
          setHud('En attente', 'scan-line');
          overlay.innerHTML =
            '<span class="state-icon">' + I.icon('scan-line') + '</span>' +
            '<h3>Prêt à scanner</h3>' +
            '<p>Activez la caméra et placez le QR Code du responsable dans le cadre.</p>' +
            '<button class="btn btn-primary btn-lg" id="cam-start">' + I.icon('camera') + 'Activer le scanner</button>' +
            (CT.scanner.secureContext() ? '' : '<p class="tiny">La caméra nécessite HTTPS ou localhost.</p>');
          overlay.querySelector('#cam-start').addEventListener('click', startCamera);
          I.refresh();
          return;
        }

        if (view === 'starting') {
          overlay.className = 'scanner-overlay';
          overlay.innerHTML = '<span class="state-icon">' + I.icon('camera') + '</span>' +
            '<h3>Démarrage de la caméra…</h3><p>Le navigateur va demander l’autorisation d’accès à la caméra.</p>' +
            '<span class="spinner lg"></span>';
          I.refresh();
          return;
        }

        if (view === 'detected') {
          overlay.className = 'scanner-overlay';
          setHud('QR Code détecté', 'check-circle-2');
          overlay.innerHTML =
            '<span class="state-icon">' + I.icon('qr-code') + '</span>' +
            '<h3>QR Code détecté</h3>' +
            '<p class="mono" style="word-break:break-all;max-width:38ch">' + U.esc(p.token || '') + '</p>' +
            '<span class="spinner lg"></span>';
          I.refresh();
          return;
        }

        if (view === 'verifying') {
          overlay.className = 'scanner-overlay';
          setHud('Vérification…', 'loader-2');
          overlay.innerHTML =
            '<span class="state-icon"><span class="spinner lg" style="border-color:rgba(255,255,255,.35);border-top-color:#fff"></span></span>' +
            '<h3>Vérification du QR Code</h3>' +
            '<p>Le serveur contrôle le jeton, la séance et calcule votre statut de présence.</p>';
          I.refresh();
          return;
        }

        if (view === 'confirmed') {
          const isLate = p.status === CT.ATT.LATE;
          overlay.className = 'scanner-overlay success';
          setHud('Présence confirmée', 'check-circle-2');
          overlay.innerHTML =
            '<span class="state-icon">' + I.icon(isLate ? 'alarm-clock' : 'check-circle-2') + '</span>' +
            '<h3>' + (isLate ? 'Présence enregistrée en retard' : 'Présence confirmée') + '</h3>' +
            '<p>' + U.esc(p.session.courseName) + ' · ' + U.esc(p.session.className) + '</p>' +
            '<div class="row" style="gap:8px;flex-wrap:wrap;justify-content:center">' +
              UI.statusBadge(p.status, true) +
              '<span class="chip" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.2);color:#eaf2ff">' +
                I.icon('clock') + 'Scan à ' + U.formatTime(p.scannedAt) + '</span>' +
            '</div>' +
            '<p class="small">' + U.esc(p.message) + '</p>' +
            '<div class="btn-group" style="justify-content:center">' +
              '<button class="btn btn-secondary" id="again">' + I.icon('scan-line') + 'Scanner un autre code</button>' +
              '<a class="btn btn-primary" href="#/student/history">' + I.icon('history') + 'Voir mon historique</a>' +
            '</div>';
          overlay.querySelector('#again').addEventListener('click', reset);
          I.refresh();
          renderResult(p);
          return;
        }

        if (view === 'error') {
          const meta = ERRORS[p.code] || { title: 'Scan impossible', icon: 'x-circle', tone: 'error', hint: '' };
          overlay.className = 'scanner-overlay ' + (meta.tone === 'warning' ? 'warning' : meta.tone === 'success' ? 'success' : 'error');
          setHud(meta.title, meta.icon);
          overlay.innerHTML =
            '<span class="state-icon">' + I.icon(meta.icon) + '</span>' +
            '<h3>' + U.esc(meta.title) + '</h3>' +
            '<p>' + U.esc(p.message || meta.hint) + '</p>' +
            (meta.hint && p.message && meta.hint !== p.message ? '<p class="tiny">' + U.esc(meta.hint) + '</p>' : '') +
            '<div class="btn-group" style="justify-content:center">' +
              '<button class="btn btn-secondary" id="retry">' + I.icon('rotate-ccw') + 'Réessayer</button>' +
              '<button class="btn btn-primary" id="to-dashboard">' + I.icon('layout-dashboard') + 'Tableau de bord</button>' +
            '</div>';
          overlay.querySelector('#retry').addEventListener('click', reset);
          overlay.querySelector('#to-dashboard').addEventListener('click', () => CT.router.navigate('/student/dashboard'));
          I.refresh();
          return;
        }
      }

      function reset() {
        state.busy = false;
        CT.scanner.stop();
        setView('idle');
      }

      function renderResult(res) {
        const host = root.querySelector('#scan-result');
        if (!res || !res.ok) { host.innerHTML = ''; return; }
        host.innerHTML = '<div class="card"><div class="card-body tight">' +
          '<div class="scan-result">' +
            '<span class="big-badge ' + res.status + '">' + I.icon(CT.STATUS_META[res.status].icon) + '</span>' +
            '<div class="grow"><h4>' + CT.ATT_LABELS_LONG[res.status] + '</h4>' +
              '<p>' + U.esc(res.session.courseName) + ' · ' + U.formatDate(res.session.date) + '</p></div>' +
            UI.statusBadge(res.status) +
          '</div></div></div>';
        I.refresh();
      }

      /* ---------------- Actions ---------------- */
      async function startCamera() {
        if (!CT.scanner.secureContext()) {
          setView('error', { code: 'CAMERA', message: 'La caméra nécessite une connexion HTTPS ou localhost. Utilisez la saisie manuelle du jeton.' });
          return;
        }
        setView('starting');
        try {
          await CT.scanner.start('ct-scanner-view', { onScan: onScan });
          setView('scanning');
        } catch (err) {
          const mapped = CT.scanner.mapError(err);
          setView('error', { code: 'CAMERA', message: mapped.message });
        }
      }

      async function stopCamera() {
        await CT.scanner.stop();
        setView('idle');
      }

      function onScan(text) {
        if (state.busy) return;
        state.busy = true;
        setView('detected', { token: text });
        setTimeout(() => verify(text, { simulated: false }), 600);
      }

      async function verify(text, opts) {
        if (!text) return;
        setView('verifying', { token: text });
        await CT.scanner.stop();
        try {
          const res = await CT.api.scanQrToken(text, { simulated: !!(opts && opts.simulated) });
          if (res && res.ok) {
            setView('confirmed', res);
            UI.success('Votre présence a été enregistrée.', 'Pointage réussi');
          } else {
            setView('error', res || { code: 'INVALID_TOKEN', message: 'QR Code invalide.' });
          }
        } catch (err) {
          setView('error', { code: err && err.code ? err.code : 'NETWORK', message: CT.api.errorMessage(err) });
        } finally {
          state.busy = false;
        }
      }

      /* --- Séance ouverte de ma classe --- */
      async function loadOpenSession() {
        const host = root.querySelector('#session-card');
        try {
          const sessions = await CT.api.getSessions({ scope: 'class' });
          const open = sessions.find((s) => s.status === CT.SESSION.OPEN) || null;
          state.openSession = open;
          if (!open) {
            host.innerHTML = '<div class="card-body tight">' +
              UI.alertHtml('warning', '<strong>Aucune séance ouverte</strong><br>' +
                'Le QR Code sera disponible dès que votre responsable de classe aura ouvert la séance.') + '</div>';
            return;
          }
          const rules = CT.api.statusRules(open) || {};
          host.innerHTML =
            '<div class="card-head"><div><h3>' + I.icon('radio') + 'Séance en cours</h3>' +
              '<p>Le pointage est ouvert</p></div>' + UI.statusBadge(open.status, true) + '</div>' +
            '<div class="card-body tight">' +
              '<h4 style="font-size:15px">' + U.esc(open.courseName) + '</h4>' +
              '<p class="small muted mt-1">' + U.esc(open.className) + ' · ' + U.esc(open.start) + ' – ' + U.esc(open.end) + '</p>' +
              '<p class="tiny faint mt-1">' + I.icon('map-pin') + ' ' + U.esc(open.room || 'Salle non définie') + ' · ' + U.esc(open.managerName) + '</p>' +
              '<div class="mt-3">' +
                '<div class="rule-box" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
                  '<div><span>Présent jusqu’à</span><strong>' + U.esc(rules.toleranceEnd || '—') + '</strong></div>' +
                  '<div><span>Retard jusqu’à</span><strong>' + U.esc(rules.limit || '—') + '</strong></div>' +
                '</div>' +
              '</div>' +
            '</div>';
          I.refresh();
        } catch (err) {
          host.innerHTML = UI.alertHtml('danger', CT.api.errorMessage(err));
        }
      }

      /* --- Simulation de démonstration --- */
      root.querySelector('#sim-scan') && root.querySelector('#sim-scan').addEventListener('click', async () => {
        if (state.busy) return;
        try {
          const sessions = state.openSession ? [state.openSession] : (await CT.api.getSessions({ scope: 'class' })).filter((s) => s.status === CT.SESSION.OPEN);
          const open = sessions[0];
          if (!open) {
            setView('error', { code: 'SESSION_NOT_OPEN', message: ERRORS.SESSION_NOT_OPEN.hint });
            return;
          }
          state.busy = true;
          const token = await CT.api.demoQrToken(open.id);
          setView('detected', { token: token.token });
          setTimeout(() => verify(token.token, { simulated: true }), 600);
        } catch (err) {
          state.busy = false;
          setView('error', { code: err.code || 'NETWORK', message: CT.api.errorMessage(err) });
        }
      });

      /* --- Saisie manuelle --- */
      root.querySelector('#manual-submit').addEventListener('click', () => {
        const value = root.querySelector('#manual-token').value.trim();
        if (!value) { UI.warning('Saisissez le jeton affiché par le responsable.'); return; }
        if (state.busy) return;
        state.busy = true;
        setView('detected', { token: value });
        setTimeout(() => verify(value, { simulated: false }), 600);
      });

      setView('idle');
      await loadOpenSession();
    }
  });
})();
