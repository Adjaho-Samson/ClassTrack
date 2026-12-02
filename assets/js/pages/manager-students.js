/* ==========================================================================
   ClassTrack V2 — manager-students.js
   Liste des étudiants d'une séance : pointages en direct, filtres par statut,
   heure du scan et consultation du détail. Aucun rechargement de page n'est
   nécessaire : la liste se rafraîchit automatiquement.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const state = {
    sessions: [], sessionId: null, filter: 'all', search: '',
    rows: [], stats: null, knownIds: new Set(), refreshing: false
  };

  CT.router.register({
    path: '/manager/students',
    title: 'Étudiants',
    subtitle: 'Pointages de la séance en cours',
    roles: [CT.ROLES.MANAGER],

    async render(root, ctx) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Étudiants & pointages',
            subtitle: 'Suivi en direct des présences. Les nouveaux pointages apparaissent sans recharger la page.',
            actions: '<button class="btn btn-secondary" id="st-refresh">' + I.icon('refresh-cw') + 'Actualiser</button>'
          }) +
          '<div class="card mb-3"><div class="card-body tight">' +
            '<div class="row-between row-wrap">' +
              '<div class="field" style="margin:0;flex:1 1 280px;max-width:520px">' +
                '<label for="st-session">Séance suivie</label>' +
                '<select class="select" id="st-session"><option>Chargement…</option></select>' +
              '</div>' +
              '<span class="chip" id="st-live">' + I.icon('radio') + 'Actualisation automatique</span>' +
            '</div>' +
          '</div></div>' +
          '<div id="st-kpis" class="mb-3"></div>' +
          '<div class="card">' +
            '<div class="toolbar">' +
              '<div class="search">' + I.icon('search') +
                '<input class="input" id="st-search" placeholder="Nom ou matricule…"></div>' +
              '<div class="filters"><div id="st-filters"></div></div>' +
            '</div>' +
            '<div id="st-table">' + UI.loading('Chargement des étudiants…') + '</div>' +
          '</div>' +
        '</div>';

      const tableHost = root.querySelector('#st-table');
      const kpiHost = root.querySelector('#st-kpis');
      const sessionSelect = root.querySelector('#st-session');

      /* --- Chargement des séances --- */
      const sessions = await CT.api.getSessions({ scope: 'mine' });
      state.sessions = sessions.filter((s) => s.status !== 'cancelled');
      const fromQuery = ctx && ctx.query ? ctx.query.get('session') : null;
      const open = state.sessions.find((s) => s.status === CT.SESSION.OPEN);
      state.sessionId = fromQuery && state.sessions.some((s) => U.sameId(s.id, fromQuery))
        ? fromQuery
        : (open ? open.id : (state.sessions[0] ? state.sessions[0].id : null));

      sessionSelect.innerHTML = state.sessions.length
        ? state.sessions.map((s) =>
            '<option value="' + s.id + '"' + (U.sameId(s.id, state.sessionId) ? ' selected' : '') + '>' +
              U.esc(s.courseName) + ' · ' + U.formatDate(s.date, { short: true }) + ' ' + U.esc(s.start) +
              ' (' + CT.SESSION_LABELS[s.status] + ')</option>').join('')
        : '<option value="">Aucune séance</option>';

      sessionSelect.addEventListener('change', () => {
        state.sessionId = sessionSelect.value;
        state.knownIds = new Set();
        refresh(true);
      });

      root.querySelector('#st-refresh').addEventListener('click', () => refresh(true));
      root.querySelector('#st-search').addEventListener('input', U.debounce((e) => {
        state.search = e.target.value;
        renderTable();
      }, 180));

      async function refresh(showSpinner) {
        if (!state.sessionId) {
          tableHost.innerHTML = UI.empty({ icon: 'calendar-x', title: 'Aucune séance', message: 'Créez d’abord une séance pour suivre les pointages.' });
          kpiHost.innerHTML = '';
          return;
        }
        if (state.refreshing) return;
        state.refreshing = true;
        if (showSpinner) {
          const live = root.querySelector('#st-live');
          if (live) live.innerHTML = '<span class="spinner" style="width:13px;height:13px"></span>Actualisation…';
        }
        try {
          const data = await CT.api.getAttendance(state.sessionId);
          const session = data.session;
          const students = await CT.api.getClassStudents(session.classId);
          state.stats = data.stats;
          state.rows = students.map((st) => {
            const rec = data.records.find((r) => U.sameId(r.studentId, st.id));
            return { student: st, record: rec || null, status: rec ? rec.status : 'pending' };
          }).sort((a, b) => {
            const order = { present: 0, late: 1, pending: 2, absent: 3 };
            return (order[a.status] - order[b.status]) ||
              U.fullName(a.student).localeCompare(U.fullName(b.student));
          });
          renderKpis(data);
          renderTable();
        } catch (err) {
          tableHost.innerHTML = UI.alertHtml('danger', CT.api.errorMessage(err));
        } finally {
          state.refreshing = false;
          const live = root.querySelector('#st-live');
          if (live) live.innerHTML = I.icon('radio') + 'Actualisation automatique';
          I.refresh();
        }
      }

      function renderKpis(data) {
        const pending = data.expected - data.stats.total;
        kpiHost.innerHTML =
          UI.card({ body: '<div class="stat-strip">' +
            '<div><span>Ont pointé</span><strong class="num">' + data.stats.total + '</strong></div>' +
            '<div><span>Présents</span><strong class="num" style="color:var(--ct-present)">' + data.stats.present + '</strong></div>' +
            '<div><span>Retards</span><strong class="num" style="color:var(--ct-late)">' + data.stats.late + '</strong></div>' +
            '<div><span>Absents</span><strong class="num" style="color:var(--ct-absent)">' + data.stats.absent + '</strong></div>' +
            '<div><span>En attente</span><strong class="num" style="color:var(--ct-text-3)">' + Math.max(0, pending) + '</strong></div>' +
            '<div><span>Attendus</span><strong class="num">' + data.expected + '</strong></div>' +
          '</div>' });
        I.refresh();
      }

      function renderTable() {
        const f = state.filter;
        const q = state.search.trim().toLowerCase();
        let rows = state.rows.slice();
        if (f !== 'all') rows = rows.filter((r) => r.status === f);
        if (q) {
          rows = rows.filter((r) =>
            U.fullName(r.student).toLowerCase().includes(q) ||
            String(r.student.matricule || '').toLowerCase().includes(q));
        }

        const counts = {
          all: state.rows.length,
          present: state.rows.filter((r) => r.status === 'present').length,
          late: state.rows.filter((r) => r.status === 'late').length,
          absent: state.rows.filter((r) => r.status === 'absent').length,
          pending: state.rows.filter((r) => r.status === 'pending').length
        };

        root.querySelector('#st-filters').innerHTML = UI.segmented([
          { value: 'all', label: 'Tous', count: counts.all },
          { value: 'present', label: 'Présents', count: counts.present },
          { value: 'late', label: 'Retards', count: counts.late },
          { value: 'absent', label: 'Absents', count: counts.absent },
          { value: 'pending', label: 'En attente', count: counts.pending }
        ], f, 'st');
        UI.bindSegmented(root, (v) => { state.filter = v; renderTable(); });

        if (!rows.length) {
          tableHost.innerHTML = UI.empty({
            icon: f === 'all' ? 'users' : 'filter-x',
            title: f === 'all' ? 'Aucun étudiant dans cette classe' : 'Aucun étudiant pour ce filtre',
            message: f === 'all'
              ? 'Ajoutez des étudiants depuis l’espace administrateur.'
              : 'Changez de filtre pour voir les autres pointages.'
          });
          I.refresh();
          return;
        }

        const fresh = rows.filter((r) => r.record && !state.knownIds.has(r.record.id));
        state.knownIds = new Set(state.rows.filter((r) => r.record).map((r) => r.record.id));

        tableHost.innerHTML =
          '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
            '<th>Étudiant</th><th>Matricule</th><th>Heure du scan</th><th>Statut</th><th>Actions</th>' +
          '</tr></thead><tbody>' +
          rows.map((r) => {
            const isNew = fresh.some((x) => x.record && x.record.id === (r.record && r.record.id));
            return '<tr class="' + (isNew ? 'anim-slide' : '') + '"' + (isNew ? ' style="background:#f3fbf6"' : '') + '>' +
              '<td data-label="Étudiant">' + UI.person(r.student, r.student.email) + '</td>' +
              '<td data-label="Matricule"><span class="mono">' + U.esc(r.student.matricule || '—') + '</span></td>' +
              '<td data-label="Heure du scan">' + (r.record && r.record.scannedAt
                ? '<span class="num strong">' + U.formatTime(r.record.scannedAt) + '</span>'
                : '<span class="faint">—</span>') + '</td>' +
              '<td data-label="Statut">' + (r.status === 'pending'
                ? '<span class="badge neutral">' + I.icon('clock') + 'En attente</span>'
                : UI.statusBadge(r.status)) + '</td>' +
              '<td class="cell-actions" data-label="Actions">' +
                '<button class="actions-mini" data-detail="' + r.student.id + '" title="Consulter le détail">' + I.icon('eye') + '</button>' +
              '</td></tr>';
          }).join('') +
          '</tbody></table></div>';

        tableHost.querySelectorAll('[data-detail]').forEach((b) => b.addEventListener('click', () => {
          const row = state.rows.find((r) => U.sameId(r.student.id, b.dataset.detail));
          if (row) openStudentDetail(row);
        }));
        I.refresh();
      }

      function openStudentDetail(row) {
        const rec = row.record;
        UI.drawer({
          title: U.fullName(row.student),
          subtitle: (row.student.matricule || '') + ' · ' + (row.student.email || ''),
          body:
            '<div class="scan-result">' +
              '<span class="big-badge ' + (row.status === 'pending' ? 'absent' : row.status) + '">' +
                I.icon(row.status === 'pending' ? 'clock' : CT.STATUS_META[row.status].icon) + '</span>' +
              '<div><h4>' + (row.status === 'pending' ? 'Aucun pointage enregistré' : CT.ATT_LABELS_LONG[row.status]) + '</h4>' +
                '<p>' + (rec && rec.scannedAt ? 'Scan à ' + U.formatDateTime(rec.scannedAt) : 'En attente du scan du QR Code') + '</p></div>' +
            '</div>' +
            '<div class="mt-3">' +
              '<div class="kv"><span class="k">Nom et prénom</span><span class="v">' + U.esc(U.fullName(row.student)) + '</span></div>' +
              '<div class="kv"><span class="k">Matricule</span><span class="v mono">' + U.esc(row.student.matricule || '—') + '</span></div>' +
              '<div class="kv"><span class="k">Classe</span><span class="v">' + U.esc(row.student.className || '—') + '</span></div>' +
              '<div class="kv"><span class="k">Heure du scan</span><span class="v">' + (rec && rec.scannedAt ? U.formatDateTime(rec.scannedAt) : '—') + '</span></div>' +
              '<div class="kv"><span class="k">Statut</span><span class="v">' + (row.status === 'pending' ? 'En attente' : UI.statusBadge(row.status)) + '</span></div>' +
              '<div class="kv"><span class="k">Taux de présence global</span><span class="v">' + (row.student.attendanceRate != null ? row.student.attendanceRate + ' %' : '—') + '</span></div>' +
            '</div>' +
            UI.alertHtml('info', 'Les statuts définitifs sont calculés par le backend à partir de l’heure de scan et des règles de la séance.'),
          footer: '<button class="btn btn-secondary" data-close>Fermer</button>'
        });
      }

      /* Actualisation automatique */
      CT.store.interval(() => refresh(false), CT.config.SCAN_POLL_MS);
      CT.store.onPage('attendance:new', U.debounce(() => refresh(false), 400));

      await refresh(true);
    }
  });
})();
