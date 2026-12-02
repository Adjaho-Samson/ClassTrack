/* ==========================================================================
   ClassTrack V2 — admin-users.js
   Gestion des utilisateurs : étudiants et responsables de classe.
   Recherche, filtres, ajout, modification, activation / désactivation.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const state = { search: '', role: 'all', classId: 'all', status: 'all', page: 1, users: [], classes: [] };

  CT.router.register({
    path: '/admin/users',
    title: 'Utilisateurs',
    subtitle: 'Étudiants, responsables et comptes',
    roles: [CT.ROLES.ADMIN],

    async render(root, ctx) {
      if (ctx && ctx.query && ctx.query.get('classId')) state.classId = ctx.query.get('classId');

      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Utilisateurs',
            subtitle: 'Créez les comptes étudiants et responsables, affectez-les à une classe et contrôlez leur accès.',
            actions:
              '<button class="btn btn-secondary" id="user-add-manager">' + I.icon('user-cog') + 'Ajouter un responsable</button>' +
              '<button class="btn btn-primary" id="user-add-student">' + I.icon('user-plus') + 'Ajouter un étudiant</button>'
          }) +
          '<div class="card">' +
            '<div class="toolbar">' +
              '<div class="search">' + I.icon('search') +
                '<input class="input" id="user-search" placeholder="Nom, email ou matricule…"></div>' +
              '<div class="filters">' +
                '<select class="select" id="f-role">' +
                  '<option value="all">Tous les rôles</option>' +
                  '<option value="student">Étudiants</option>' +
                  '<option value="manager">Responsables</option>' +
                  '<option value="admin">Administrateurs</option>' +
                '</select>' +
                '<select class="select" id="f-class"><option value="all">Toutes les classes</option></select>' +
                '<select class="select" id="f-status">' +
                  '<option value="all">Tous les comptes</option>' +
                  '<option value="active">Actifs</option>' +
                  '<option value="inactive">Désactivés</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<div id="user-table">' + UI.loading('Chargement des utilisateurs…') + '</div>' +
            '<div id="user-pagination"></div>' +
          '</div>' +
        '</div>';

      /* Filtres conservés entre deux visites */
      root.querySelector('#f-role').value = state.role;
      root.querySelector('#f-status').value = state.status;

      async function loadClasses() {
        state.classes = await CT.api.getClasses();
        const sel = root.querySelector('#f-class');
        sel.innerHTML = '<option value="all">Toutes les classes</option>' +
          state.classes.map((c) => '<option value="' + U.esc(c.id) + '">' + U.esc(c.name) + '</option>').join('');
        sel.value = state.classId;
        sel.addEventListener('change', (e) => { state.classId = e.target.value; state.page = 1; render(); });
      }

      async function load() {
        root.querySelector('#user-table').innerHTML = UI.loading('Chargement des utilisateurs…');
        state.users = await CT.api.getUsers({
          search: state.search,
          role: state.role === 'all' ? '' : state.role,
          classId: state.classId === 'all' ? '' : state.classId,
          status: state.status === 'all' ? '' : state.status
        });
        render();
      }

      function render() {
        const host = root.querySelector('#user-table');
        const pagHost = root.querySelector('#user-pagination');
        const list = state.users;
        const total = list.length;
        const size = CT.config.PAGE_SIZE;
        const pages = Math.max(1, Math.ceil(total / size));
        if (state.page > pages) state.page = pages;
        const slice = list.slice((state.page - 1) * size, state.page * size);

        if (!total) {
          host.innerHTML = UI.empty({
            icon: 'users',
            title: 'Aucun utilisateur trouvé',
            message: state.search || state.role !== 'all' || state.classId !== 'all' || state.status !== 'all'
              ? 'Aucun compte ne correspond à ces critères de recherche.'
              : 'Ajoutez un étudiant ou un responsable de classe pour commencer.',
            action: '<button class="btn btn-primary" id="empty-add-student">' + I.icon('user-plus') + 'Ajouter un étudiant</button>'
          });
          const b = host.querySelector('#empty-add-student');
          if (b) b.addEventListener('click', () => openForm(null, 'student', load));
          pagHost.innerHTML = '';
          I.refresh();
          return;
        }

        host.innerHTML = '<div class="toolbar-count">' + total + ' compte' + (total > 1 ? 's' : '') + ' · page ' + state.page + '/' + pages + '</div>' +
          '<div class="table-wrap"><table class="table cards-mobile"><thead><tr>' +
            '<th>Utilisateur</th><th>Matricule</th><th>Classe</th><th>Rôle</th><th>Compte</th><th>Taux</th><th>Actions</th>' +
          '</tr></thead><tbody>' +
          slice.map((u) =>
            '<tr data-user="' + u.id + '">' +
              '<td data-label="Utilisateur">' + UI.person(u, u.email) + '</td>' +
              '<td data-label="Matricule"><span class="mono">' + U.esc(u.matricule || '—') + '</span></td>' +
              '<td data-label="Classe">' + U.esc(u.className || '—') + '</td>' +
              '<td data-label="Rôle">' + UI.roleBadge(u.role) + '</td>' +
              '<td data-label="Compte">' + (u.active
                ? '<span class="badge present">' + I.icon('check') + 'Actif</span>'
                : '<span class="badge absent">' + I.icon('ban') + 'Désactivé</span>') + '</td>' +
              '<td data-label="Taux">' + (u.role === 'student'
                ? '<span class="num strong">' + (u.attendanceRate || 0) + ' %</span>'
                : '<span class="faint">—</span>') + '</td>' +
              '<td class="cell-actions" data-label="Actions">' +
                '<button class="actions-mini" data-edit="' + u.id + '" title="Modifier">' + I.icon('pencil') + '</button>' +
                '<button class="actions-mini" data-toggle="' + u.id + '" title="' + (u.active ? 'Désactiver' : 'Réactiver') + '">' +
                  I.icon(u.active ? 'user-x' : 'user-check') + '</button>' +
                '<button class="actions-mini danger" data-delete="' + u.id + '" title="Supprimer">' + I.icon('trash-2') + '</button>' +
              '</td>' +
            '</tr>').join('') +
          '</tbody></table></div>';

        pagHost.innerHTML = UI.pagination({ page: state.page, total, pageSize: size });
        UI.bindPagination(pagHost, (p) => { state.page = p; render(); });

        host.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
          openForm(state.users.find((u) => String(u.id) === String(b.dataset.edit)), null, load);
        }));
        host.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => toggleActive(b.dataset.toggle, load)));
        host.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => removeUser(b.dataset.delete, load)));
        I.refresh();
      }

      /* --- Toolbar --- */
      root.querySelector('#user-search').addEventListener('input', U.debounce((e) => {
        state.search = e.target.value;
        state.page = 1;
        load();
      }, 220));
      root.querySelector('#f-role').addEventListener('change', (e) => { state.role = e.target.value; state.page = 1; load(); });
      root.querySelector('#f-status').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
      root.querySelector('#user-add-student').addEventListener('click', () => openForm(null, 'student', load));
      root.querySelector('#user-add-manager').addEventListener('click', () => openForm(null, 'manager', load));

      await loadClasses();
      await load();
    }
  });

  /* ---------------- Formulaire utilisateur ---------------- */
  async function openForm(user, forcedRole, onSaved) {
    const isEdit = !!user;
    const role = user ? user.role : forcedRole;
    const classes = await CT.api.getClasses();

    const m = UI.modal({
      title: isEdit ? 'Modifier l’utilisateur' : (role === 'manager' ? 'Ajouter un responsable' : 'Ajouter un étudiant'),
      subtitle: role === 'manager'
        ? 'Le responsable de classe gère les séances, valide sa position GPS et génère le QR Code.'
        : 'L’étudiant pourra scanner le QR Code pour pointer sa présence.',
      body:
        '<form id="user-form" novalidate>' +
          '<div class="form-grid">' +
            '<div class="field"><label for="u-first">Prénom <span class="req">*</span></label>' +
              '<input class="input" id="u-first" name="firstName" value="' + U.esc(user ? user.firstName : '') + '" placeholder="Prénom">' +
              '<span class="error-text">Le prénom est obligatoire.</span></div>' +
            '<div class="field"><label for="u-last">Nom <span class="req">*</span></label>' +
              '<input class="input" id="u-last" name="lastName" value="' + U.esc(user ? user.lastName : '') + '" placeholder="Nom de famille">' +
              '<span class="error-text">Le nom est obligatoire.</span></div>' +
            '<div class="field span-2"><label for="u-email">Email <span class="req">*</span></label>' +
              '<input class="input" id="u-email" name="email" type="email" value="' + U.esc(user ? user.email : '') + '" placeholder="prenom.nom@etudiant.univ.bj">' +
              '<span class="error-text">Adresse email invalide.</span></div>' +
            '<div class="field"><label for="u-matricule">Matricule</label>' +
              '<input class="input" id="u-matricule" name="matricule" value="' + U.esc(user ? user.matricule || '' : '') + '" placeholder="Généré automatiquement si vide"></div>' +
            '<div class="field"><label for="u-phone">Téléphone</label>' +
              '<input class="input" id="u-phone" name="phone" value="' + U.esc(user ? user.phone || '' : '') + '" placeholder="+229 …"></div>' +
            '<div class="field span-2"><label for="u-class">' + (role === 'manager' ? 'Classe gérée' : 'Classe') + '</label>' +
              '<select class="select" id="u-class" name="classId">' +
                '<option value="">— Aucune —</option>' +
                classes.map((c) => '<option value="' + U.esc(c.id) + '"' +
                  (user && user.classId === c.id ? ' selected' : '') + '>' + U.esc(c.name) + '</option>').join('') +
              '</select></div>' +
            (!isEdit
              ? '<div class="field span-2"><label for="u-password">Mot de passe initial <span class="req">*</span></label>' +
                  '<div class="input-wrap">' + I.icon('lock', 'lead') +
                    '<input class="input has-lead" id="u-password" name="password" type="password" autocomplete="new-password" placeholder="12 caractères minimum">' +
                  '</div>' +
                  '<span class="hint">Définissez un mot de passe unique de 12 caractères minimum et transmettez-le par un canal sécurisé.</span>' +
                  '<span class="error-text">12 caractères minimum.</span></div>'
              : '') +
          '</div>' +
          UI.alertHtml('info', 'La sécurité réelle des comptes est assurée par le backend PHP (hachage des mots de passe, jetons de session).') +
        '</form>',
      footer:
        '<button class="btn btn-secondary" data-close>Annuler</button>' +
        '<button class="btn btn-primary" id="u-save">' + I.icon('save') + (isEdit ? 'Enregistrer' : 'Créer le compte') + '</button>',
      onMount: (api, node) => {
        node.querySelector('#u-save').addEventListener('click', async () => {
          const form = node.querySelector('#user-form');
          UI.clearInvalid(form);
          const data = {
            firstName: node.querySelector('#u-first').value.trim(),
            lastName: node.querySelector('#u-last').value.trim(),
            email: node.querySelector('#u-email').value.trim().toLowerCase(),
            matricule: node.querySelector('#u-matricule').value.trim(),
            phone: node.querySelector('#u-phone').value.trim(),
            classId: node.querySelector('#u-class').value || null,
            password: node.querySelector('#u-password') ? node.querySelector('#u-password').value : undefined
          };
          let ok = true;
          if (!data.firstName) { UI.markInvalid(node.querySelector('#u-first').closest('.field'), 'Le prénom est obligatoire.'); ok = false; }
          if (!data.lastName) { UI.markInvalid(node.querySelector('#u-last').closest('.field'), 'Le nom est obligatoire.'); ok = false; }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) { UI.markInvalid(node.querySelector('#u-email').closest('.field'), 'Adresse email invalide.'); ok = false; }
          if (!isEdit && (!data.password || data.password.length < 12)) {
            UI.markInvalid(node.querySelector('#u-password').closest('.field'), 'Le mot de passe doit contenir au moins 12 caractères.');
            ok = false;
          }
          if (!ok) return;

          const save = node.querySelector('#u-save');
          UI.setLoading(save, true);
          try {
            if (isEdit) {
              await CT.api.updateUser(user.id, data);
              UI.success('Compte mis à jour.', 'Modification enregistrée');
            } else if (role === 'manager') {
              await CT.api.createManager(data);
              UI.success('Responsable de classe ajouté.', 'Compte créé');
            } else {
              await CT.api.createStudent(data);
              UI.success('Étudiant ajouté.', 'Compte créé');
            }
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

  async function toggleActive(id, onDone) {
    const user = state.users.find((u) => String(u.id) === String(id));
    if (!user) return;
    if (user.active) {
      const ok = await UI.confirm({
        title: 'Désactiver ce compte ?',
        message: '<strong>' + U.esc(U.fullName(user)) + '</strong> ne pourra plus se connecter. ' +
          'Son historique de présence est conservé.',
        confirmLabel: 'Désactiver',
        danger: true,
        icon: 'user-x'
      });
      if (!ok) return;
    }
    try {
      await CT.api.setUserActive(id, !user.active);
      UI.success(user.active ? 'Compte désactivé.' : 'Compte réactivé.', 'Statut mis à jour');
      if (onDone) onDone();
    } catch (err) {
      UI.error(CT.api.errorMessage(err));
    }
  }

  async function removeUser(id, onDone) {
    const user = state.users.find((u) => String(u.id) === String(id));
    if (!user) return;
    const ok = await UI.confirm({
      title: 'Supprimer ce compte ?',
      message: 'La suppression sera refusée si ce compte possède des données liées. Son historique et les données associées ne seront jamais supprimés.',
      confirmLabel: 'Supprimer définitivement',
      danger: true
    });
    if (!ok) return;
    try {
      await CT.api.deleteUser(id);
      UI.success('Compte supprimé.');
      if (onDone) onDone();
    } catch (err) {
      UI.error(CT.api.errorMessage(err));
    }
  }
})();
