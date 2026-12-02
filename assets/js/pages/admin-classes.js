/* ==========================================================================
   ClassTrack V2 — admin-classes.js
   Gestion des classes : création, modification, suppression, coordonnées GPS
   de référence, rayon autorisé et consultation des étudiants.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const state = { search: '', sort: 'name', filter: 'all', classes: [] };

  CT.router.register({
    path: '/admin/classes',
    title: 'Classes',
    subtitle: 'Salles, coordonnées GPS et rayon autorisé',
    roles: [CT.ROLES.ADMIN],

    async render(root) {
      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Classes',
            subtitle: 'Chaque classe possède une salle de référence, des coordonnées GPS et un rayon autorisé pour le pointage du responsable.',
            actions: '<button class="btn btn-primary" id="class-add">' + I.icon('plus') + 'Ajouter une classe</button>'
          }) +
          '<div class="card mb-3"><div class="toolbar">' +
            '<div class="search">' + I.icon('search') +
              '<input class="input" id="class-search" placeholder="Rechercher une classe, un code, une salle…"></div>' +
            '<div class="filters">' +
              '<select class="select" id="class-filter">' +
                '<option value="all">Toutes les classes</option>' +
                '<option value="gps">GPS défini</option>' +
                '<option value="nogps">GPS manquant</option>' +
              '</select>' +
              '<select class="select" id="class-sort">' +
                '<option value="name">Trier : nom</option>' +
                '<option value="students">Trier : étudiants</option>' +
                '<option value="rate">Trier : taux de présence</option>' +
              '</select>' +
            '</div>' +
          '</div></div>' +
          '<div id="class-grid" class="grid grid-even"></div>' +
        '</div>';

      const grid = root.querySelector('#class-grid');

      async function load() {
        grid.innerHTML = '<div class="card">' + UI.loading('Chargement des classes…') + '</div>';
        state.classes = await CT.api.getClasses();
        render();
      }

      function filtered() {
        let list = state.classes.slice();
        const q = state.search.trim().toLowerCase();
        if (q) {
          list = list.filter((c) =>
            (c.name + ' ' + (c.code || '') + ' ' + (c.room || '') + ' ' + (c.managerName || '')).toLowerCase().includes(q));
        }
        if (state.filter === 'gps') list = list.filter((c) => c.lat != null && c.lng != null);
        if (state.filter === 'nogps') list = list.filter((c) => c.lat == null || c.lng == null);
        if (state.sort === 'students') list.sort((a, b) => b.studentCount - a.studentCount);
        else if (state.sort === 'rate') list.sort((a, b) => b.attendanceRate - a.attendanceRate);
        else list.sort((a, b) => a.name.localeCompare(b.name));
        return list;
      }

      function render() {
        const list = filtered();
        if (!list.length) {
          grid.innerHTML = '<div class="card">' + UI.empty({
            icon: 'building-2',
            title: 'Aucune classe trouvée',
            message: state.search || state.filter !== 'all'
              ? 'Aucune classe ne correspond à ces critères.'
              : 'Créez une première classe pour organiser vos séances.',
            action: '<button class="btn btn-primary" id="empty-add">' + I.icon('plus') + 'Ajouter une classe</button>'
          }) + '</div>';
          const btn = grid.querySelector('#empty-add');
          if (btn) btn.addEventListener('click', () => openForm(null, load));
          I.refresh();
          return;
        }

        grid.innerHTML = list.map((c) => {
          const hasGps = c.lat != null && c.lng != null;
          return '<div class="card card-hover class-card" data-class="' + c.id + '">' +
            '<div class="class-card-top">' +
              '<span class="list-icon navy">' + I.icon('building-2') + '</span>' +
              '<div class="grow"><h4>' + U.esc(c.name) + '</h4>' +
                '<p>' + U.esc(c.code || '') + (c.level ? ' · ' + U.esc(c.level) : '') + '</p></div>' +
              (hasGps ? '<span class="badge present" title="Coordonnées GPS définies">' + I.icon('map-pin') + 'GPS</span>'
                      : '<span class="badge absent" title="Coordonnées GPS manquantes">' + I.icon('map-pin-off') + 'GPS requis</span>') +
            '</div>' +
            '<div class="class-meta">' +
              '<div><span>Étudiants</span><strong class="num">' + c.studentCount + '</strong></div>' +
              '<div><span>Salle</span><strong>' + U.esc(c.room || '—') + '</strong></div>' +
              '<div><span>Rayon GPS</span><strong class="num">' + (c.radius || 50) + ' m</strong></div>' +
              '<div><span>Responsable</span><strong>' + U.esc(c.managerName || '—') + '</strong></div>' +
            '</div>' +
            '<div>' +
              '<div class="row-between small mb-1"><span class="faint">Taux de présence</span>' +
                '<span class="strong num">' + c.attendanceRate + ' %</span></div>' +
              '<div class="progress ' + (c.attendanceRate >= 80 ? 'green' : c.attendanceRate >= 65 ? 'orange' : 'red') + '">' +
                '<span style="width:' + c.attendanceRate + '%"></span></div>' +
            '</div>' +
            '<div class="mono tiny faint truncate">' + (hasGps ? c.lat.toFixed(6) + ', ' + c.lng.toFixed(6) : 'Coordonnées GPS non renseignées') + '</div>' +
            '<div class="btn-group">' +
              '<button class="btn btn-secondary btn-sm" data-students="' + c.id + '">' + I.icon('users') + 'Étudiants</button>' +
              '<button class="btn btn-ghost btn-sm" data-edit="' + c.id + '">' + I.icon('pencil') + 'Modifier</button>' +
              '<button class="btn btn-ghost btn-sm" style="color:var(--ct-absent)" data-delete="' + c.id + '">' + I.icon('trash-2') + 'Supprimer</button>' +
            '</div>' +
          '</div>';
        }).join('');

        I.refresh();

        grid.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
          const cls = state.classes.find((c) => U.sameId(c.id, b.dataset.edit));
          openForm(cls, load);
        }));
        grid.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => removeClass(b.dataset.delete, load)));
        grid.querySelectorAll('[data-students]').forEach((b) => b.addEventListener('click', () => openStudents(b.dataset.students)));
      }

      /* --- Interactions de la barre d'outils --- */
      root.querySelector('#class-search').addEventListener('input', U.debounce((e) => {
        state.search = e.target.value;
        render();
      }, 180));
      root.querySelector('#class-filter').addEventListener('change', (e) => { state.filter = e.target.value; render(); });
      root.querySelector('#class-sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
      root.querySelector('#class-add').addEventListener('click', () => openForm(null, load));

      await load();
    }
  });

  /* ---------------- Formulaire classe ---------------- */
  function openForm(cls, onSaved) {
    const isEdit = !!cls;
    const m = UI.modal({
      title: isEdit ? 'Modifier la classe' : 'Ajouter une classe',
      subtitle: isEdit ? cls.name : 'Renseignez la salle et les coordonnées GPS de référence.',
      size: 'wide',
      body:
        '<form id="class-form" novalidate>' +
          '<div class="form-section">' +
            '<h4>' + I.icon('building-2') + 'Identité de la classe</h4>' +
            '<div class="form-grid">' +
              '<div class="field span-2"><label for="cl-name">Nom de la classe <span class="req">*</span></label>' +
                '<input class="input" id="cl-name" name="name" value="' + U.esc(cls ? cls.name : '') + '" placeholder="Ex. Licence 1 Informatique">' +
                '<span class="error-text">Le nom est obligatoire.</span></div>' +
              '<div class="field"><label for="cl-code">Code</label>' +
                '<input class="input" id="cl-code" name="code" value="' + U.esc(cls ? cls.code || '' : '') + '" placeholder="Ex. L1-INFO"></div>' +
              '<div class="field"><label for="cl-level">Niveau</label>' +
                '<input class="input" id="cl-level" name="level" value="' + U.esc(cls ? cls.level || '' : '') + '" placeholder="Ex. Licence 1"></div>' +
              '<div class="field"><label for="cl-room">Salle de référence</label>' +
                '<input class="input" id="cl-room" name="room" value="' + U.esc(cls ? cls.room || '' : '') + '" placeholder="Ex. Amphithéâtre A"></div>' +
              '<div class="field"><label for="cl-capacity">Capacité</label>' +
                '<input class="input" id="cl-capacity" name="capacity" type="number" min="1" value="' + U.esc(cls ? cls.capacity || '' : '') + '" placeholder="Ex. 120"></div>' +
            '</div>' +
          '</div>' +
          '<div class="form-section">' +
            '<h4>' + I.icon('map-pin') + 'Géolocalisation de la salle</h4>' +
            '<div class="form-grid">' +
              '<div class="field"><label for="cl-lat">Latitude</label>' +
                '<input class="input" id="cl-lat" name="lat" inputmode="decimal" value="' + (cls && cls.lat != null ? cls.lat : '') + '" placeholder="Ex. 6.370292"></div>' +
              '<div class="field"><label for="cl-lng">Longitude</label>' +
                '<input class="input" id="cl-lng" name="lng" inputmode="decimal" value="' + (cls && cls.lng != null ? cls.lng : '') + '" placeholder="Ex. 2.391256"></div>' +
              '<div class="field span-2"><label for="cl-radius">Rayon GPS autorisé (mètres)</label>' +
                '<input class="input" id="cl-radius" name="radius" type="number" min="5" max="2000" value="' + U.esc(cls ? cls.radius || 50 : 50) + '">' +
                '<span class="hint">Le responsable doit se trouver à moins de ' + (cls ? cls.radius || 50 : 50) + ' m de la salle pour valider sa présence.</span></div>' +
              '<div class="span-2"><button type="button" class="btn btn-secondary btn-sm" id="cl-locate">' +
                I.icon('locate-fixed') + 'Utiliser ma position actuelle</button>' +
                '<span class="hint" id="cl-locate-hint" style="margin-left:10px"></span></div>' +
            '</div>' +
            UI.alertHtml('info', 'Le calcul de distance est <strong>indicatif</strong> : la validation officielle de la position du responsable est effectuée par le backend.') +
          '</div>' +
        '</form>',
      footer:
        '<button class="btn btn-secondary" data-close>Annuler</button>' +
        '<button class="btn btn-primary" id="cl-save">' + I.icon('save') + (isEdit ? 'Enregistrer' : 'Créer la classe') + '</button>',
      onMount: async (api, node) => {
        const form = node.querySelector('#class-form');

        node.querySelector('#cl-locate').addEventListener('click', () => {
          if (!navigator.geolocation) {
            UI.error('La géolocalisation n’est pas disponible sur cet appareil.');
            return;
          }
          const hint = node.querySelector('#cl-locate-hint');
          hint.textContent = 'Localisation en cours… (autorisez l’accès à votre position)';
          navigator.geolocation.getCurrentPosition((pos) => {
            node.querySelector('#cl-lat').value = pos.coords.latitude.toFixed(6);
            node.querySelector('#cl-lng').value = pos.coords.longitude.toFixed(6);
            hint.textContent = 'Position relevée (précision ± ' + Math.round(pos.coords.accuracy) + ' m).';
            UI.success('Coordonnées GPS renseignées à partir de votre position.');
          }, (err) => {
            hint.textContent = '';
            UI.error(err.code === 1
              ? 'Autorisation de géolocalisation refusée. Saisissez les coordonnées manuellement.'
              : 'Position indisponible. Saisissez les coordonnées manuellement.');
          }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
        });

        node.querySelector('#cl-save').addEventListener('click', async () => {
          UI.clearInvalid(form);
          const name = node.querySelector('#cl-name').value.trim();
          if (!name) { UI.markInvalid(node.querySelector('#cl-name').closest('.field'), 'Le nom est obligatoire.'); return; }
          const lat = node.querySelector('#cl-lat').value.trim();
          const lng = node.querySelector('#cl-lng').value.trim();
          if ((lat && !lng) || (!lat && lng)) {
            UI.error('Renseignez la latitude et la longitude, ou aucune des deux.');
            return;
          }
          const payload = {
            name,
            code: node.querySelector('#cl-code').value.trim(),
            level: node.querySelector('#cl-level').value.trim(),
            room: node.querySelector('#cl-room').value.trim(),
            capacity: node.querySelector('#cl-capacity').value ? Number(node.querySelector('#cl-capacity').value) : null,
            lat: lat ? Number(lat) : null,
            lng: lng ? Number(lng) : null,
            radius: Number(node.querySelector('#cl-radius').value) || 50
          };
          const save = node.querySelector('#cl-save');
          UI.setLoading(save, true);
          try {
            if (isEdit) await CT.api.updateClass(cls.id, payload);
            else await CT.api.createClass(payload);
            UI.success(isEdit ? 'Classe mise à jour.' : 'Classe créée.', isEdit ? 'Modification enregistrée' : 'Classe ajoutée');
            api.close();
            if (onSaved) onSaved();
          } catch (err) {
            UI.setLoading(save, false);
            UI.error(CT.api.errorMessage(err));
          }
        });
      }
    });
    return m;
  }

  async function removeClass(id, onDone) {
    const cls = state.classes.find((c) => U.sameId(c.id, id));
    if (!cls) return;
    const ok = await UI.confirm({
      title: 'Supprimer la classe ?',
      message: 'La classe <strong>' + U.esc(cls.name) + '</strong> sera définitivement supprimée. ' +
        'Cette action est impossible si des comptes y sont encore rattachés.',
      confirmLabel: 'Supprimer',
      danger: true
    });
    if (!ok) return;
    try {
      await CT.api.deleteClass(id);
      UI.success('Classe supprimée.');
      if (onDone) onDone();
    } catch (err) {
      UI.error(CT.api.errorMessage(err));
    }
  }

  /* ---------------- Étudiants d'une classe ---------------- */
  async function openStudents(classId) {
    const cls = state.classes.find((c) => U.sameId(c.id, classId));
    const drawer = UI.drawer({
      title: cls ? cls.name : 'Étudiants',
      subtitle: cls ? (cls.room || '') + ' · ' + cls.studentCount + ' étudiant(s)' : '',
      body: UI.loading('Chargement des étudiants…'),
      footer: '<button class="btn btn-secondary" data-close>Fermer</button>' +
        (cls ? '<a class="btn btn-primary" href="#/admin/users?classId=' + cls.id + '">' + I.icon('user-plus') + 'Ajouter un étudiant</a>' : '')
    });
    try {
      const students = await CT.api.getClassStudents(classId);
      const body = drawer.el.querySelector('.modal-body');
      body.innerHTML = students.length
        ? '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
            '<th>Étudiant</th><th>Matricule</th><th>Taux</th></tr></thead><tbody>' +
            students.map((s) =>
              '<tr><td data-label="Étudiant">' + UI.person(s, s.email) + '</td>' +
              '<td data-label="Matricule"><span class="mono">' + U.esc(s.matricule || '—') + '</span></td>' +
              '<td data-label="Taux"><span class="num strong">' + s.attendanceRate + ' %</span></td></tr>').join('') +
            '</tbody></table></div>'
        : UI.empty({ icon: 'users', title: 'Aucun étudiant', message: 'Ajoutez des étudiants à cette classe depuis la page Utilisateurs.' });
      I.refresh();
    } catch (err) {
      drawer.el.querySelector('.modal-body').innerHTML = UI.alertHtml('danger', CT.api.errorMessage(err));
    }
    return drawer;
  }
})();
