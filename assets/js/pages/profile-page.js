/* ==========================================================================
   ClassTrack V2 — profile-page.js
   Profil utilisateur : informations personnelles, informations académiques,
   modification du mot de passe (interface), préférences de notifications,
   déconnexion.
   ========================================================================== */
(function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const UI = CT.ui;

  const NOTIF_SETTINGS = [
    { key: 'notifPresence', label: 'Pointages de présence', hint: 'Confirmation ou refus de mes pointages' },
    { key: 'notifSession', label: 'Séances', hint: 'Ouverture, clôture et annulation des séances' },
    { key: 'notifQr', label: 'QR Code', hint: 'Renouvellement du jeton de présence' },
    { key: 'notifGps', label: 'Géolocalisation', hint: 'Validation ou refus de ma position GPS' },
    { key: 'notifEmail', label: 'Récapitulatif par email', hint: 'Envoi quotidien de mon taux de présence' }
  ];

  CT.router.register({
    path: '/profile',
    title: 'Mon profil',
    subtitle: 'Informations, sécurité et préférences',
    roles: [CT.ROLES.ADMIN, CT.ROLES.MANAGER, CT.ROLES.STUDENT],

    async render(root) {
      const user = CT.store.getUser();
      const settings = CT.store.getSettings();

      root.innerHTML =
        '<div class="page">' +
          UI.pageHead({
            title: 'Mon profil',
            subtitle: 'Gérez vos informations personnelles, votre mot de passe et vos préférences de notification.'
          }) +

          /* --- En-tête --- */
          '<div class="profile-head mb-3">' +
            UI.avatar(user, 'lg') +
            '<div class="grow profile-id">' +
              '<h2>' + U.esc(U.fullName(user)) + '</h2>' +
              '<p>' + U.esc(user.email || '') + '</p>' +
              '<div class="row-wrap">' + UI.roleBadge(user.role) +
                (user.matricule ? '<span class="chip">' + I.icon('hash') + 'Matricule ' + U.esc(user.matricule) + '</span>' : '') +
                (user.className ? '<span class="chip">' + I.icon('building-2') + U.esc(user.className) + '</span>' : '') +
                '<span class="chip">' + I.icon(user.active === false ? 'ban' : 'shield-check') + (user.active === false ? 'Compte désactivé' : 'Compte actif') + '</span>' +
              '</div>' +
            '</div>' +
            '<button class="btn btn-danger-soft" id="logout-btn">' + I.icon('log-out') + 'Se déconnecter</button>' +
          '</div>' +

          '<div class="grid grid-2">' +
            /* --- Informations personnelles --- */
            '<div class="card">' +
              '<div class="card-head"><div><h3>' + I.icon('user-round') + 'Informations personnelles</h3>' +
                '<p>Nom, prénom, email et téléphone</p></div></div>' +
              '<div class="card-body">' +
                '<form id="profile-form" novalidate>' +
                  '<div class="form-grid">' +
                    '<div class="field"><label for="p-first">Prénom <span class="req">*</span></label>' +
                      '<input class="input" id="p-first" value="' + U.esc(user.firstName || '') + '">' +
                      '<span class="error-text">Le prénom est obligatoire.</span></div>' +
                    '<div class="field"><label for="p-last">Nom <span class="req">*</span></label>' +
                      '<input class="input" id="p-last" value="' + U.esc(user.lastName || '') + '">' +
                      '<span class="error-text">Le nom est obligatoire.</span></div>' +
                    '<div class="field span-2"><label for="p-email">Email <span class="req">*</span></label>' +
                      '<input class="input" id="p-email" type="email" value="' + U.esc(user.email || '') + '">' +
                      '<span class="error-text">Adresse email invalide.</span></div>' +
                    '<div class="field span-2"><label for="p-phone">Téléphone</label>' +
                      '<input class="input" id="p-phone" value="' + U.esc(user.phone || '') + '" placeholder="+229 …"></div>' +
                  '</div>' +
                  '<div class="row-between row-wrap mt-1">' +
                    '<span class="hint">Certaines informations (matricule, classe, rôle) ne peuvent être modifiées que par un administrateur.</span>' +
                    '<button class="btn btn-primary" type="submit" id="p-save">' + I.icon('save') + 'Enregistrer</button>' +
                  '</div>' +
                '</form>' +
              '</div>' +
            '</div>' +

            /* --- Sécurité + académique --- */
            '<div class="stack">' +
              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('key-round') + 'Mot de passe</h3>' +
                  '<p>Interface de modification — le hachage est assuré par le backend</p></div></div>' +
                '<div class="card-body">' +
                  '<form id="password-form" novalidate>' +
                    '<div class="field"><label for="pw-current">Mot de passe actuel</label>' +
                      '<input class="input" id="pw-current" type="password" autocomplete="current-password">' +
                      '<span class="error-text">Champ obligatoire.</span></div>' +
                    '<div class="form-grid">' +
                      '<div class="field"><label for="pw-new">Nouveau mot de passe</label>' +
                        '<input class="input" id="pw-new" type="password" autocomplete="new-password" placeholder="8 caractères minimum">' +
                        '<span class="error-text">8 caractères minimum.</span></div>' +
                      '<div class="field"><label for="pw-confirm">Confirmation</label>' +
                        '<input class="input" id="pw-confirm" type="password" autocomplete="new-password">' +
                        '<span class="error-text">Les mots de passe ne correspondent pas.</span></div>' +
                    '</div>' +
                    '<button class="btn btn-secondary btn-block" type="submit" id="pw-save">' + I.icon('shield-check') + 'Mettre à jour le mot de passe</button>' +
                  '</form>' +
                '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="card-head"><div><h3>' + I.icon('graduation-cap') + 'Informations académiques</h3></div></div>' +
                '<div class="card-body">' +
                  '<div class="kv"><span class="k">Rôle</span><span class="v">' + U.esc(CT.ROLE_LABELS[user.role] || '—') + '</span></div>' +
                  '<div class="kv"><span class="k">Matricule</span><span class="v mono">' + U.esc(user.matricule || '—') + '</span></div>' +
                  '<div class="kv"><span class="k">Classe</span><span class="v">' + U.esc(user.className || '—') + '</span></div>' +
                  '<div class="kv"><span class="k">Compte</span><span class="v">' + (user.active === false ? 'Désactivé' : 'Actif') + '</span></div>' +
                  '<div class="kv"><span class="k">Membre depuis</span><span class="v">' + (user.createdAt ? U.formatDate(user.createdAt) : '—') + '</span></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          /* --- Préférences --- */
          '<div class="card mt-3">' +
            '<div class="card-head"><div><h3>' + I.icon('bell-ring') + 'Préférences de notifications</h3>' +
              '<p>Choisissez les alertes affichées dans votre centre de notifications</p></div></div>' +
            '<div class="card-body">' +
              NOTIF_SETTINGS.map((s) =>
                '<div class="settings-row">' +
                  '<div><strong>' + U.esc(s.label) + '</strong><span>' + U.esc(s.hint) + '</span></div>' +
                  '<label class="switch"><input type="checkbox" data-setting="' + s.key + '"' + (settings[s.key] ? ' checked' : '') + '>' +
                    '<span class="track"></span></label>' +
                '</div>').join('') +
            '</div>' +
          '</div>' +

          (CT.api.isDemo
            ? '<div class="card mt-3"><div class="card-head"><div><h3>' + I.icon('flask-conical') + 'Données de démonstration</h3>' +
                '<p>Les données fictives sont stockées dans ce navigateur</p></div></div>' +
              '<div class="card-body">' + UI.alertHtml('info',
                'Le mode démonstration régénère un jeu de données cohérent chaque jour. ' +
                'Vous pouvez réinitialiser ces données à tout moment pour retrouver l’état initial.') +
                '<div class="mt-2"><button class="btn btn-danger-soft" id="reset-demo">' + I.icon('rotate-ccw') + 'Réinitialiser les données de démonstration</button></div>' +
              '</div></div>'
            : '') +
        '</div>';

      I.refresh();

      /* --- Enregistrement du profil --- */
      const profileForm = root.querySelector('#profile-form');
      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.clearInvalid(profileForm);
        const first = root.querySelector('#p-first');
        const last = root.querySelector('#p-last');
        const email = root.querySelector('#p-email');
        let ok = true;
        if (!first.value.trim()) { UI.markInvalid(first.closest('.field'), 'Le prénom est obligatoire.'); ok = false; }
        if (!last.value.trim()) { UI.markInvalid(last.closest('.field'), 'Le nom est obligatoire.'); ok = false; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) { UI.markInvalid(email.closest('.field'), 'Adresse email invalide.'); ok = false; }
        if (!ok) return;

        const btn = root.querySelector('#p-save');
        UI.setLoading(btn, true);
        try {
          await CT.api.updateProfile({
            firstName: first.value.trim(),
            lastName: last.value.trim(),
            email: email.value.trim(),
            phone: root.querySelector('#p-phone').value.trim()
          });
          UI.success('Vos informations ont été mises à jour.', 'Profil enregistré');
        } catch (err) {
          UI.error(CT.api.errorMessage(err));
        } finally {
          UI.setLoading(btn, false);
        }
      });

      /* --- Mot de passe --- */
      root.querySelector('#password-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        UI.clearInvalid(form);
        const current = root.querySelector('#pw-current');
        const next = root.querySelector('#pw-new');
        const confirm = root.querySelector('#pw-confirm');
        let ok = true;
        if (!current.value) { UI.markInvalid(current.closest('.field'), 'Champ obligatoire.'); ok = false; }
        if (next.value.length < 8) { UI.markInvalid(next.closest('.field'), '8 caractères minimum.'); ok = false; }
        if (next.value !== confirm.value) { UI.markInvalid(confirm.closest('.field'), 'Les mots de passe ne correspondent pas.'); ok = false; }
        if (!ok) return;

        const btn = root.querySelector('#pw-save');
        UI.setLoading(btn, true);
        try {
          await CT.api.changePassword({
            currentPassword: current.value,
            newPassword: next.value,
            confirmPassword: confirm.value
          });
          UI.success('Votre mot de passe a été modifié.', 'Sécurité');
          form.reset();
        } catch (err) {
          UI.error(CT.api.errorMessage(err));
        } finally {
          UI.setLoading(btn, false);
        }
      });

      /* --- Préférences --- */
      root.querySelectorAll('[data-setting]').forEach((input) => {
        input.addEventListener('change', () => {
          CT.store.setSetting(input.dataset.setting, input.checked);
          UI.info('Préférence enregistrée : ' + input.closest('.settings-row').querySelector('strong').textContent);
        });
      });

      /* --- Déconnexion --- */
      root.querySelector('#logout-btn').addEventListener('click', async () => {
        const ok = await UI.confirm({
          title: 'Se déconnecter ?',
          message: 'Vous devrez vous reconnecter pour accéder à votre espace.',
          confirmLabel: 'Se déconnecter',
          icon: 'log-out'
        });
        if (ok) CT.auth.logout();
      });

      /* --- Réinitialisation démo --- */
      const resetBtn = root.querySelector('#reset-demo');
      if (resetBtn) {
        resetBtn.addEventListener('click', async () => {
          const ok = await UI.confirm({
            title: 'Réinitialiser les données de démonstration ?',
            message: 'Toutes les modifications effectuées en mode démonstration (classes, comptes, séances, pointages) seront remplacées par le jeu de données initial.',
            confirmLabel: 'Réinitialiser',
            danger: true,
            icon: 'database'
          });
          if (!ok) return;
          UI.setLoading(resetBtn, true);
          await CT.api.resetDemoData();
          const fresh = await CT.api.getCurrentUser();
          if (fresh) CT.store.setUser(fresh);
          CT.notifications.load().then(() => CT.notifications.refreshBadges());
          UI.success('Données de démonstration réinitialisées.');
          CT.router.resolve();
        });
      }
    }
  });
})();
