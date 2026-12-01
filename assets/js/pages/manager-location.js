/* ==========================================================================
   ClassTrack V2 — manager-location.js
   Pointage GPS du responsable : carte radar, coordonnées, précision, distance
   estimée par rapport à la salle et état de validation.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const state = { status: 'idle', result: null, sessions: [], sessionId: null, cls: null };

  CT.router.register({
    path: '/manager/location',
    title: 'Pointage GPS',
    subtitle: 'Confirmation de présence du responsable',
    roles: [CT.ROLES.MANAGER],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Pointage GPS',
            subtitle: 'Confirmez votre présence physique dans la salle avant de générer le QR Code de la séance.',
            actions: '<button class="btn btn-primary" id="geo-check">' + I.icon('locate-fixed') + 'Vérifier ma position</button>'
          }) +
          '<div id="geo-body">' + UI.loading('Chargement…') + '</div>' +
        '</div>';

      const body = root.querySelector('#geo-body');

      /* Données initiales : classe + séances du jour */
      const [dashboard, sessions] = await Promise.all([
        CT.api.getDashboard(),
        CT.api.getSessions({ scope: 'mine', date: U.todayISO() })
      ]);
      state.cls = dashboard.class;
      state.sessions = sessions.filter((s) => s.status === 'open' || s.status === 'scheduled');
      state.sessionId = (sessions.find((s) => s.status === 'open') || state.sessions[0] || {}).id || null;

      const validated = dashboard.locationValidated;
      state.status = validated ? 'valid' : 'idle';

      function render() {
        const meta = CT.geo.STATES[state.status] || CT.geo.STATES.idle;
        const r = state.result;
        const ref = state.cls || {};
        const off = r
          ? CT.geo.radarOffset(r.refLat != null ? r.refLat : ref.lat, r.refLng != null ? r.refLng : ref.lng, r.lat, r.lng, r.radius || ref.radius || 50)
          : { x: 50, y: 50, distance: null };

        body.innerHTML =
          '<div class="geo-layout">' +
            /* --- Radar --- */
            '<div class="stack">' +
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('radar') + 'Votre position par rapport à la salle</h3>' +
                  '<p>' + U.esc(ref.name || 'Classe non affectée') + ' · ' + U.esc(ref.room || 'salle non définie') + '</p></div>' +
                  '<span class="chip">' + I.icon('crosshair') + 'Rayon ' + (r ? r.radius : (ref.radius || 50)) + ' m</span></div>' +
                '<div class="card-body">' +
                  '<div class="radar">' +
                    '<div class="grid-lines"></div>' +
                    '<div class="zone' + (r && r.state === 'out' ? ' out' : '') + '"></div>' +
                    '<div class="pin"><span class="pin-badge">' + I.icon('door-open') + '</span>' +
                      '<span class="pin-label">' + U.esc(ref.room || 'Salle') + '</span></div>' +
                    '<div class="me' + (r && r.state === 'out' ? ' out' : '') + (state.status === 'valid' ? ' pulse' : '') + '"' +
                      ' style="left:' + off.x + '%;top:' + off.y + '%"></div>' +
                    '<div class="radar-scale">' + (r && r.distance != null ? 'Distance estimée : ' + r.distance + ' m' : 'Position non relevée') + '</div>' +
                  '</div>' +
                  '<div class="mt-3">' +
                    '<div class="geo-state ' + (state.status === 'valid' ? 'valid' : (state.status === 'idle' ? '' : 'invalid')) + '">' +
                      '<span class="list-icon ' + meta.tone + '">' + I.icon(state.status === 'locating' ? 'loader-2' : meta.icon) + '</span>' +
                      '<div class="grow"><div class="small strong">' + U.esc(meta.label) + '</div>' +
                        '<div class="tiny faint">' + U.esc(r ? r.message : meta.hint) + '</div></div>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
                '<div class="card-foot">' +
                  '<div class="row-between row-wrap">' +
                    '<span class="tiny faint">Le navigateur vous demandera l’autorisation de localisation.</span>' +
                    '<div class="btn-group">' +
                      '<button class="btn btn-primary" id="geo-check-2">' + I.icon('locate-fixed') + 'Vérifier ma position</button>' +
                      '<button class="btn btn-secondary" id="geo-sim">' + I.icon('flask-conical') + 'Positions de démonstration</button>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              UI.card({
                title: 'États possibles',
                icon: 'list-checks',
                body: '<div class="grid grid-2" style="gap:8px">' +
                  Object.keys(CT.geo.STATES).map((k) => {
                    const s = CT.geo.STATES[k];
                    return '<div class="geo-state" style="padding:10px 12px;' + (k === state.status ? 'border-color:var(--ct-blue-line);background:var(--ct-blue-soft)' : '') + '">' +
                      '<span class="list-icon ' + s.tone + '" style="width:28px;height:28px;border-radius:8px">' + I.icon(s.icon) + '</span>' +
                      '<div class="grow"><div class="tiny strong">' + U.esc(s.label) + '</div></div></div>';
                  }).join('') +
                '</div>'
              }) +
            '</div>' +

            /* --- Détails --- */
            '<div class="stack">' +
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('satellite') + 'Détails de la position</h3>' +
                  '<p>Relevé indicatif — validation officielle par le backend</p></div>' +
                  (r ? '<span class="badge ' + (r.valid ? 'present' : 'absent') + '">' + (r.valid ? 'Validée' : 'Refusée') + '</span>' : '') + '</div>' +
                '<div class="card-body">' +
                  '<div class="kv"><span class="k">Latitude</span><span class="v mono">' + (r ? r.lat.toFixed(6) : '—') + '</span></div>' +
                  '<div class="kv"><span class="k">Longitude</span><span class="v mono">' + (r ? r.lng.toFixed(6) : '—') + '</span></div>' +
                  '<div class="kv"><span class="k">Précision GPS</span><span class="v">' + (r && r.accuracy != null ? '± ' + Math.round(r.accuracy) + ' m' : '—') + '</span></div>' +
                  '<div class="kv"><span class="k">Distance estimée</span><span class="v">' + (r && r.distance != null ? r.distance + ' m' : '—') + '</span></div>' +
                  '<div class="kv"><span class="k">Rayon autorisé</span><span class="v">' + (r ? r.radius : (ref.radius || 50)) + ' m</span></div>' +
                  '<div class="kv"><span class="k">Salle de référence</span><span class="v">' + U.esc(ref.room || '—') + '</span></div>' +
                  '<div class="kv"><span class="k">État de validation</span><span class="v">' + U.esc(meta.label) + '</span></div>' +
                  '<div class="kv"><span class="k">Heure du contrôle</span><span class="v">' + (r ? U.formatTime(r.checkedAt) : '—') + '</span></div>' +
                '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('link') + 'Séance concernée</h3>' +
                  '<p>La validation est attachée à cette séance</p></div></div>' +
                '<div class="card-body">' +
                  (state.sessions.length
                    ? '<div class="field"><label for="geo-session">Séance</label>' +
                        '<select class="select" id="geo-session">' +
                          state.sessions.map((s) => '<option value="' + s.id + '"' + (s.id === state.sessionId ? ' selected' : '') + '>' +
                            U.esc(s.courseName) + ' · ' + U.esc(s.start) + '–' + U.esc(s.end) + ' (' + CT.SESSION_LABELS[s.status] + ')</option>').join('') +
                        '</select></div>' +
                      '<button class="btn btn-success btn-block" id="geo-validate">' + I.icon('shield-check') + 'Valider ma présence pour cette séance</button>'
                    : UI.alertHtml('warning', 'Aucune séance n’est prévue aujourd’hui. Créez ou ouvrez une séance pour valider votre position.')) +
                '</div>' +
              '</div>' +

              UI.card({
                title: 'Bon à savoir',
                icon: 'info',
                body: UI.alertHtml('info',
                  'Le calcul de distance affiché ici est <strong>indicatif</strong> (formule de Haversine). ' +
                  'La validation officielle du pointage du responsable est effectuée côté serveur par le backend PHP, ' +
                  'qui contrôle les coordonnées, le rayon autorisé et l’horodatage.') +
                  '<div class="mt-2">' + UI.alertHtml('warning',
                  'La géolocalisation nécessite une connexion <strong>HTTPS</strong> ou <strong>localhost</strong>.') + '</div>'
              }) +
            '</div>' +
          '</div>';

        I.refresh();

        /* --- Actions --- */
        const check = () => locate();
        body.querySelector('#geo-check-2').addEventListener('click', check);
        body.querySelector('#geo-sim').addEventListener('click', openSimulator);
        const sel = body.querySelector('#geo-session');
        if (sel) sel.addEventListener('change', (e) => { state.sessionId = e.target.value; });
        const validateBtn = body.querySelector('#geo-validate');
        if (validateBtn) validateBtn.addEventListener('click', () => {
          if (!state.result || !state.result.lat) { UI.warning('Vérifiez d’abord votre position.'); return; }
          send(state.result.lat, state.result.lng, state.result.accuracy);
        });
      }

      async function locate() {
        state.status = 'locating';
        render();
        try {
          const pos = await CT.geo.getPosition();
          await send(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
        } catch (err) {
          state.status = CT.geo.stateFromError(err);
          state.result = null;
          render();
          UI.error(CT.geo.errorMessage(state.status), 'Géolocalisation');
        }
      }

      async function send(lat, lng, accuracy) {
        try {
          const res = await CT.api.validateManagerLocation({ sessionId: state.sessionId, lat, lng, accuracy });
          state.result = res;
          state.status = res.state;
          render();
          if (res.valid) {
            UI.success(res.message + (state.sessionId ? ' Vous pouvez générer le QR Code.' : ''), 'Position validée');
          } else {
            UI.warning(res.message, 'Position non validée');
          }
          return res;
        } catch (err) {
          state.status = 'unavailable';
          render();
          UI.error(CT.api.errorMessage(err));
          return null;
        }
      }

      /** Positions fictives permettant de tester les trois états sans GPS. */
      function openSimulator() {
        const ref = state.cls || {};
        UI.modal({
          title: 'Positions de démonstration',
          subtitle: 'Testez les états de validation sans utiliser le GPS',
          size: 'narrow',
          body:
            UI.alertHtml('info', 'Ces positions sont <strong>fictives</strong> et calculées autour de la salle de référence (' +
              U.esc(ref.room || 'salle') + '). Elles ne remplacent pas la validation du backend.') +
            '<div class="stack-sm mt-3">' +
              '<button class="btn btn-secondary btn-block" data-sim="valid">' + I.icon('shield-check') + 'Position valide (12 m)</button>' +
              '<button class="btn btn-secondary btn-block" data-sim="out">' + I.icon('map-pin-off') + 'Position hors zone (420 m)</button>' +
              '<button class="btn btn-secondary btn-block" data-sim="accuracy">' + I.icon('crosshair') + 'Précision insuffisante (± 148 m)</button>' +
            '</div>',
          footer: '<button class="btn btn-secondary" data-close>Fermer</button>',
          onMount: (api, node) => {
            node.querySelectorAll('[data-sim]').forEach((b) => b.addEventListener('click', async () => {
              const kind = b.dataset.sim;
              if (ref.lat == null) {
                UI.error('Les coordonnées GPS de la salle ne sont pas définies. Renseignez-les depuis l’espace administrateur.');
                return;
              }
              const p = CT.geo.demoPosition(ref.lat, ref.lng, kind);
              api.close();
              state.status = 'locating';
              render();
              const res = await send(p.lat, p.lng, p.accuracy);
              if (res && res.valid) {
                UI.success('Position de démonstration validée : vous êtes dans la zone autorisée.', 'Présence confirmée');
              }
            }));
          }
        });
      }

      root.querySelector('#geo-check').addEventListener('click', locate);
      render();
    }
  });
})();
