/* ==========================================================================
   ClassTrack V2 — pages/shared.js
   Briques communes aux pages : cartes de séance, règle de pointage, tiroir de
   détail d'une séance (avec liste de présence et corrections administratives).
   ========================================================================== */
window.CT = window.CT || {};
CT.pages = CT.pages || {};

CT.pages.shared = (function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  /* ---------------- Carte de séance ---------------- */
  function timeBox(session) {
    return '<div class="session-time"><strong>' + U.esc(session.start) + '</strong><span>' + U.esc(session.end) + '</span></div>';
  }

  function actionButtons(session, role, opts) {
    const o = opts || {};
    const btns = [];
    const b = (action, label, icon, style) =>
      '<button class="btn btn-sm ' + (style || 'btn-secondary') + '" data-action="' + action + '" data-id="' + session.id + '">' +
        I.icon(icon) + label + '</button>';

    if (role === CT.ROLES.MANAGER || role === CT.ROLES.ADMIN) {
      if (session.status === CT.SESSION.SCHEDULED) {
        btns.push(b('open', 'Ouvrir', 'play', 'btn-primary'));
      }
      if (session.status === CT.SESSION.OPEN) {
        btns.push(b('qr', 'QR Code', 'qr-code', 'btn-primary'));
        btns.push(b('close', 'Clôturer', 'lock'));
      }
      if (session.status === CT.SESSION.SCHEDULED || session.status === CT.SESSION.OPEN) {
        btns.push(b('cancel', 'Annuler', 'ban', 'btn-danger-soft'));
      }
    }
    btns.push(b('details', o.detailsLabel || 'Détails', 'eye', 'btn-ghost'));
    return btns.join('');
  }

  function sessionCard(session, role, opts) {
    const cls = session.status === CT.SESSION.OPEN ? ' is-open' : '';
    return '<div class="session-card' + cls + '" data-session="' + session.id + '">' +
      timeBox(session) +
      '<div class="session-main">' +
        '<h4>' + U.esc(session.courseName) +
          UI.statusBadge(session.status, true) + '</h4>' +
        '<div class="session-meta">' +
          '<span>' + I.icon('calendar-days') + U.esc(U.formatDate(session.date, { short: true })) + '</span>' +
          '<span>' + I.icon('clock') + U.esc(session.start) + ' – ' + U.esc(session.end) + '</span>' +
          '<span>' + I.icon('map-pin') + U.esc(session.room || 'Salle non définie') + '</span>' +
          (session.managerName ? '<span>' + I.icon('user-round') + U.esc(session.managerName) + '</span>' : '') +
        '</div>' +
      '</div>' +
      '<div class="session-counts" style="text-align:right;flex:none">' +
        '<div class="small strong num" style="color:var(--ct-text)">' + (session.scanned || 0) + ' pointé' + ((session.scanned || 0) > 1 ? 's' : '') + '</div>' +
        '<div class="tiny faint">' + U.esc(session.className) + '</div>' +
      '</div>' +
      '<div class="session-actions">' + actionButtons(session, role, opts) + '</div>' +
    '</div>';
  }

  function sessionList(sessions, role, opts) {
    if (!sessions.length) {
      return UI.empty({
        icon: 'calendar-x',
        title: 'Aucune séance',
        message: 'Aucune séance ne correspond aux filtres sélectionnés.'
      });
    }
    return sessions.map((s) => sessionCard(s, role, opts)).join('');
  }

  /** Branche les boutons d'action d'une liste de séances. */
  function bindSessionActions(root, handlers) {
    root.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const action = btn.dataset.action;
        if (handlers && typeof handlers[action] === 'function') handlers[action](id, btn);
      });
    });
  }

  /* ---------------- Règle de pointage ---------------- */
  function rulesBox(session) {
    const r = {
      start: session.start,
      toleranceEnd: U.formatTime(U.addMinutes(
        U.parseDateTime(session.date, session.start),
        Number(session.toleranceMin || 0)
      )),
      limit: U.formatTime(U.addMinutes(
        U.parseDateTime(session.date, session.start),
        Number(session.checkinLimitMin || 0)
      )),
      end: session.end
    };
    return '<div class="rule-box">' +
      '<div><span>Présent jusqu’à</span><strong>' + U.esc(r.toleranceEnd) + '</strong></div>' +
      '<div><span>Retard jusqu’à</span><strong>' + U.esc(r.limit) + '</strong></div>' +
      '<div><span>Fin de séance</span><strong>' + U.esc(r.end) + '</strong></div>' +
    '</div>';
  }

  function statStrip(stats, opts) {
    const o = opts || {};
    return '<div class="stat-strip">' +
      '<div><span>Pointages</span><strong class="num">' + (o.scanned != null ? o.scanned : stats.total) + '</strong></div>' +
      '<div><span>Présents</span><strong class="num" style="color:var(--ct-present)">' + stats.present + '</strong></div>' +
      '<div><span>Retards</span><strong class="num" style="color:var(--ct-late)">' + stats.late + '</strong></div>' +
      '<div><span>Absents</span><strong class="num" style="color:var(--ct-absent)">' + stats.absent + '</strong></div>' +
      '<div><span>Taux</span><strong class="num">' + stats.rate + ' %</strong></div>' +
    '</div>';
  }

  /* ---------------- Tiroir de détail d'une séance ---------------- */
  function openSessionDetail(sessionId, opts) {
    const role = CT.store.getUser().role;
    const drawer = UI.drawer({
      title: 'Détail de la séance',
      subtitle: 'Chargement…',
      body: UI.loading('Chargement de la séance…'),
      onMount: async (api, node) => {
        let data = null;
        const body = node.querySelector('.modal-body');
        let filter = 'all';
        let query = '';
        let render = null;
        const refresh = async () => {
          data = await CT.api.getAttendance(sessionId);
          if (render) render();
        };
        try {
          data = await CT.api.getAttendance(sessionId);
          const s0 = data.session;
          node.querySelector('.modal-head h3').textContent = s0.courseName;
          node.querySelector('.modal-head p').textContent =
            s0.className + ' · ' + U.formatDate(s0.date) + ' · ' + s0.start + ' – ' + s0.end;

          render = function () {
            const s = data.session;
            let records = data.records.slice();
            if (filter !== 'all') records = records.filter((r) => r.status === filter);
            if (query) {
              const q = query.toLowerCase();
              records = records.filter((r) =>
                U.fullName(r.student).toLowerCase().includes(q) ||
                String(r.student.matricule || '').toLowerCase().includes(q));
            }

            body.innerHTML =
              '<div class="stack">' +
                statStrip(data.stats, { scanned: s.scanned }) +
                '<div>' + rulesBox(s) + '</div>' +
                '<div>' +
                  '<div class="kv"><span class="k">Statut</span><span class="v">' + UI.statusBadge(s.status, true) + '</span></div>' +
                  '<div class="kv"><span class="k">Responsable</span><span class="v">' + U.esc(s.managerName) + '</span></div>' +
                  '<div class="kv"><span class="k">Salle</span><span class="v">' + U.esc(s.room || '—') + '</span></div>' +
                  '<div class="kv"><span class="k">Étudiants attendus</span><span class="v">' + data.expected + '</span></div>' +
                  '<div class="kv"><span class="k">En attente de pointage</span><span class="v">' + data.pending + '</span></div>' +
                  (s.openedAt ? '<div class="kv"><span class="k">Ouverture</span><span class="v">' + U.formatDateTime(s.openedAt) + '</span></div>' : '') +
                  (s.closedAt ? '<div class="kv"><span class="k">Clôture</span><span class="v">' + U.formatDateTime(s.closedAt) + '</span></div>' : '') +
                  (s.note ? '<div class="alert warning mt-2">' + I.icon('sticky-note') + '<div class="grow">' + U.esc(s.note) + '</div></div>' : '') +
                '</div>' +
                '<div class="card">' +
                  '<div class="card-head"><div><h3>' + I.icon('users') + 'Liste de présence</h3>' +
                    '<p>' + records.length + ' ligne' + (records.length > 1 ? 's' : '') + '</p></div></div>' +
                  '<div class="toolbar">' +
                    '<div class="search">' + I.icon('search') +
                      '<input class="input input-sm" id="detail-search" placeholder="Rechercher un étudiant…"></div>' +
                    '<div class="filters">' + UI.segmented([
                      { value: 'all', label: 'Tous', count: data.records.length },
                      { value: 'present', label: 'Présents', count: data.stats.present },
                      { value: 'late', label: 'Retards', count: data.stats.late },
                      { value: 'absent', label: 'Absents', count: data.stats.absent }
                    ], filter, 'detail') + '</div>' +
                  '</div>' +
                  (records.length
                    ? '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
                        '<th>Étudiant</th><th>Matricule</th><th>Heure du scan</th><th>Statut</th><th></th>' +
                      '</tr></thead><tbody>' +
                      records.map((r) => attendanceRow(r, role)).join('') +
                      '</tbody></table></div>'
                    : (data.records.length === 0
                        ? UI.empty({
                            icon: 'scan-line',
                            title: 'Aucun pointage pour le moment',
                            message: 'Les pointages apparaîtront ici dès que les étudiants scanneront le QR Code de la séance.'
                          })
                        : UI.empty({ icon: 'search-x', title: 'Aucun résultat', message: 'Aucun pointage ne correspond à ce filtre.' }))) +
                '</div>' +
              '</div>';

            I.refresh();
            const search = body.querySelector('#detail-search');
            search.addEventListener('input', U.debounce(() => { query = search.value; render(); }, 200));
            UI.bindSegmented(body, (v) => { filter = v; render(); });
            bindRowActions(body, data.session, records, refresh);
          };

          render();
        } catch (err) {
          body.innerHTML = UI.alertHtml('danger', CT.api.errorMessage(err));
        }
      }
    });
    return drawer;
  }

  function attendanceRow(r, role) {
    return '<tr>' +
      '<td data-label="Étudiant">' + UI.person(r.student, r.student ? r.student.matricule : '') + '</td>' +
      '<td data-label="Matricule"><span class="mono">' + U.esc(r.student ? r.student.matricule : '—') + '</span></td>' +
      '<td data-label="Heure du scan">' + (r.scannedAt ? '<span class="num">' + U.formatTime(r.scannedAt) + '</span>' : '<span class="faint">—</span>') + '</td>' +
      '<td data-label="Statut">' + UI.statusBadge(r.status) + '</td>' +
      '<td class="cell-actions" data-label="Actions">' +
        (role === CT.ROLES.ADMIN
          ? '<button class="actions-mini" title="Corriger le statut" data-correct="' + r.id + '">' + I.icon('clipboard-pen-line') + '</button>'
          : '') +
        '<button class="actions-mini" title="Voir le détail" data-view="' + r.id + '">' + I.icon('eye') + '</button>' +
      '</td>' +
    '</tr>';
  }

  function bindRowActions(body, session, records, refresh) {
    const list = records || [];
    body.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = list.find((x) => U.sameId(x.id, btn.dataset.view));
        UI.modal({
          title: 'Détail du pointage',
          size: 'narrow',
          body: rec
            ? '<div class="scan-result"><span class="big-badge ' + rec.status + '">' + I.icon(CT.STATUS_META[rec.status].icon) + '</span>' +
                '<div><h4>' + U.esc(U.fullName(rec.student)) + '</h4>' +
                '<p>' + U.esc(rec.student.matricule || '') + '</p></div></div>' +
              '<div class="mt-3">' +
                '<div class="kv"><span class="k">Cours</span><span class="v">' + U.esc(session.courseName) + '</span></div>' +
                '<div class="kv"><span class="k">Date</span><span class="v">' + U.formatDate(session.date) + '</span></div>' +
                '<div class="kv"><span class="k">Heure du scan</span><span class="v">' + (rec.scannedAt ? U.formatDateTime(rec.scannedAt) : 'Aucun pointage') + '</span></div>' +
                '<div class="kv"><span class="k">Statut</span><span class="v">' + UI.statusBadge(rec.status) + '</span></div>' +
                '<div class="kv"><span class="k">Méthode</span><span class="v">' + U.esc(methodLabel(rec.method)) + '</span></div>' +
              '</div>'
            : UI.alertHtml('warning', 'Pointage introuvable.'),
          footer: '<button class="btn btn-secondary" data-close>Fermer</button>'
        });
      });
    });

    body.querySelectorAll('[data-correct]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = list.find((x) => U.sameId(x.id, btn.dataset.correct));
        if (rec) openCorrectionModal(rec, session, refresh);
      });
    });
  }

  function methodLabel(method) {
    return { qr: 'QR Code', gps: 'Géolocalisation', manual: 'Correction manuelle', system: 'Automatique (système)' }[method] || method || '—';
  }

  /** Modale de correction administrative (auteur, date et motif enregistrés). */
  function openCorrectionModal(record, session, afterSave) {
    const m = UI.modal({
      title: 'Corriger une présence',
      subtitle: (session ? session.courseName + ' · ' : '') + U.formatDate(session ? session.date : new Date()),
      body:
        '<div class="scan-result"><span class="big-badge ' + record.status + '">' + I.icon(CT.STATUS_META[record.status].icon) + '</span>' +
          '<div><h4>' + U.esc(U.fullName(record.student)) + '</h4>' +
          '<p>' + U.esc(record.student.matricule || '') + ' · statut actuel : ' + CT.ATT_LABELS[record.status] + '</p></div></div>' +
        '<div class="mt-3">' +
          '<div class="field"><label>Nouveau statut <span class="req">*</span></label>' +
            '<select class="select" id="corr-status">' +
              '<option value="present">Présent</option>' +
              '<option value="late">Retard</option>' +
              '<option value="absent">Absent</option>' +
            '</select></div>' +
          '<div class="field"><label>Motif de la correction <span class="req">*</span></label>' +
            '<textarea class="textarea" id="corr-reason" placeholder="Ex. : justificatif médical déposé au secrétariat"></textarea>' +
            '<span class="hint">Le motif, l’auteur et la date sont enregistrés dans l’historique des contrôles.</span>' +
            '<span class="error-text">Le motif est obligatoire.</span></div>' +
          UI.alertHtml('warning', '<strong>Trace d’audit :</strong> cette modification sera visible par les administrateurs et notifiée à l’étudiant.') +
        '</div>',
      footer:
        '<button class="btn btn-secondary" data-close>Annuler</button>' +
        '<button class="btn btn-primary" id="corr-save">' + I.icon('save') + 'Enregistrer la correction</button>',
      onMount: (api, node) => {
        const save = node.querySelector('#corr-save');
        save.addEventListener('click', async () => {
          const status = node.querySelector('#corr-status').value;
          const reason = node.querySelector('#corr-reason').value.trim();
          const field = node.querySelector('#corr-reason').closest('.field');
          if (!reason) { UI.markInvalid(field, 'Le motif est obligatoire.'); return; }
          field.classList.remove('invalid');
          UI.setLoading(save, true);
          try {
            await CT.api.createCorrection({ attendanceId: record.id, status, reason });
            UI.success('Présence corrigée et journalisée.');
            CT.store.emit('data:change', { entity: 'attendance' });
            api.close();
            if (afterSave) afterSave();
          } catch (err) {
            UI.setLoading(save, false);
            UI.error(CT.api.errorMessage(err));
          }
        });
      }
    });
    return m;
  }

  /* ---------------- Création de séance (admin & responsable) ---------------- */
  function newSessionModal(onCreated, opts) {
    const o = opts || {};
    const today = U.todayISO();
    const now = new Date();
    const defaultStart = U.pad(Math.min(23, now.getHours() + 1)) + ':00';
    const defaultEnd = U.pad(Math.min(23, now.getHours() + 3)) + ':00';

    const m = UI.modal({
      title: 'Nouvelle séance',
      subtitle: 'Les horaires et statuts définitifs sont validés par le backend.',
      size: 'wide',
      body:
        '<form id="session-form" novalidate>' +
          '<div class="form-section">' +
            '<h4>' + I.icon('book-open') + 'Cours et créneau</h4>' +
            '<div class="form-grid">' +
              '<div class="field span-2"><label for="ss-course">Cours <span class="req">*</span></label>' +
                '<select class="select" id="ss-course" name="courseId"><option value="">Chargement des cours…</option></select>' +
                '<span class="error-text">Veuillez sélectionner un cours.</span></div>' +
              '<div class="field"><label for="ss-date">Date <span class="req">*</span></label>' +
                '<input class="input" type="date" id="ss-date" name="date" value="' + today + '">' +
                '<span class="error-text">La date est obligatoire.</span></div>' +
              '<div class="field"><label for="ss-room">Salle</label>' +
                '<input class="input" type="text" id="ss-room" name="room" placeholder="Ex. Amphithéâtre A"></div>' +
              '<div class="field"><label for="ss-start">Heure de début <span class="req">*</span></label>' +
                '<input class="input" type="time" id="ss-start" name="start" value="' + defaultStart + '">' +
                '<span class="error-text">Heure de début obligatoire.</span></div>' +
              '<div class="field"><label for="ss-end">Heure de fin <span class="req">*</span></label>' +
                '<input class="input" type="time" id="ss-end" name="end" value="' + defaultEnd + '">' +
                '<span class="error-text">L’heure de fin doit être postérieure au début.</span></div>' +
            '</div>' +
          '</div>' +

          '<div class="form-section">' +
            '<h4>' + I.icon('timer') + 'Règles de pointage</h4>' +
            '<div class="form-grid">' +
              '<div class="field"><label for="ss-tolerance">Tolérance (minutes)</label>' +
                '<input class="input" type="number" id="ss-tolerance" name="toleranceMin" min="0" max="120" value="' + CT.config.DEFAULT_TOLERANCE_MIN + '">' +
                '<span class="hint">Délai accordé pour être considéré présent.</span></div>' +
              '<div class="field"><label for="ss-limit">Limite de pointage (minutes après le début)</label>' +
                '<input class="input" type="number" id="ss-limit" name="checkinLimitMin" min="1" max="600" value="' + CT.config.DEFAULT_CHECKIN_LIMIT_MIN + '">' +
                '<span class="hint">Au-delà, l’étudiant est marqué absent.</span></div>' +
            '</div>' +
            '<div class="rule-box mt-2" id="ss-preview"></div>' +
          '</div>' +

          '<div class="form-section">' +
            '<div class="field"><label for="ss-note">Note (optionnel)</label>' +
              '<input class="input" type="text" id="ss-note" name="note" placeholder="Ex. contrôle continu, salle inhabituelle…"></div>' +
          '</div>' +
        '</form>',
      footer:
        '<button class="btn btn-secondary" data-close>Annuler</button>' +
        '<button class="btn btn-primary" id="ss-save">' + I.icon('calendar-plus') + 'Créer la séance</button>',
      onMount: async (api, node) => {
        const form = node.querySelector('#session-form');
        const courseSelect = node.querySelector('#ss-course');
        const startInput = node.querySelector('#ss-start');
        const endInput = node.querySelector('#ss-end');
        const tolInput = node.querySelector('#ss-tolerance');
        const limInput = node.querySelector('#ss-limit');
        const dateInput = node.querySelector('#ss-date');
        const preview = node.querySelector('#ss-preview');

        /* Liste des cours */
        const courses = await CT.api.getCourses(o.classId ? { classId: o.classId } : {});
        courseSelect.innerHTML = '<option value="">— Sélectionner un cours —</option>' +
          courses.map((c) => '<option value="' + U.esc(c.id) + '">' +
            U.esc(c.name) + ' · ' + U.esc(c.className) + '</option>').join('');
        const hint = U.el('<p class="hint mt-1" id="ss-class-hint"></p>');
        courseSelect.closest('.field').appendChild(hint);
        courseSelect.addEventListener('change', () => {
          const opt = courseSelect.selectedOptions[0];
          hint.textContent = opt && opt.value ? 'Classe : ' + opt.textContent.split('·').pop().trim() : '';
        });

        function updatePreview() {
          const date = dateInput.value || today;
          const start = startInput.value || '08:00';
          const tol = parseInt(tolInput.value, 10) || 0;
          const lim = parseInt(limInput.value, 10) || 0;
          const s = U.parseDateTime(date, start);
          preview.innerHTML =
            '<div><span>Présent jusqu’à</span><strong>' + U.formatTime(U.addMinutes(s, tol)) + '</strong></div>' +
            '<div><span>Retard jusqu’à</span><strong>' + U.formatTime(U.addMinutes(s, lim)) + '</strong></div>' +
            '<div><span>Fin de séance</span><strong>' + (endInput.value || '—') + '</strong></div>';
        }
        [startInput, endInput, tolInput, limInput, dateInput].forEach((i) => i.addEventListener('input', updatePreview));
        updatePreview();

        const save = node.querySelector('#ss-save');
        save.addEventListener('click', async () => {
          UI.clearInvalid(form);
          let ok = true;
          const mark = (sel, cond) => {
            const field = node.querySelector(sel).closest('.field');
            if (!cond) { field.classList.add('invalid'); ok = false; }
          };
          mark('#ss-course', !!courseSelect.value);
          mark('#ss-date', !!dateInput.value);
          mark('#ss-start', !!startInput.value);
          mark('#ss-end', endInput.value > startInput.value);
          if (!ok) { UI.error('Veuillez corriger les champs signalés.'); return; }

          const payload = {
            courseId: courseSelect.value,
            date: dateInput.value,
            start: startInput.value,
            end: endInput.value,
            room: node.querySelector('#ss-room').value.trim(),
            toleranceMin: parseInt(tolInput.value, 10) || 0,
            checkinLimitMin: parseInt(limInput.value, 10) || 0,
            note: node.querySelector('#ss-note').value.trim()
          };
          if (o.managerId) payload.managerId = o.managerId;

          UI.setLoading(save, true);
          try {
            const created = await CT.api.createSession(payload);
            UI.success('Séance « ' + created.courseName + ' » créée pour le ' + U.formatDate(created.date) + '.', 'Séance enregistrée');
            api.close();
            if (typeof onCreated === 'function') onCreated(created);
          } catch (err) {
            UI.setLoading(save, false);
            UI.error(CT.api.errorMessage(err));
          }
        });
      }
    });
    return m;
  }

  return {
    sessionCard, sessionList, bindSessionActions, actionButtons, rulesBox,
    statStrip, openSessionDetail, openCorrectionModal, methodLabel, attendanceRow,
    newSessionModal
  };
})();

/* Raccourcis exposés aux pages */
CT.pages.newSessionModal = CT.pages.shared.newSessionModal;
