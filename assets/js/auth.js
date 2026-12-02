
/* ==========================================================================
   ClassTrack V2 — auth.js
   Authentification réelle via le backend PHP et gestion des sessions.
   ========================================================================== */

window.CT = window.CT || {};

CT.auth = (function () {
  'use strict';

  const U = CT.utils;
  const I = CT.icons;
  const S = CT.store;
  const UI = CT.ui;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* ---------------- Écran de connexion ---------------- */

  function screenHtml() {
    return '' +
      '<div class="auth">' +

        '<section class="auth-brand">' +
          '<div class="brand">' +
            '<span class="brand-mark">' + I.icon('qr-code') + '</span>' +
            '<span class="brand-text">' +
              '<span class="brand-name">ClassTrack</span>' +
              '<span class="brand-sub">Présences universitaires</span>' +
            '</span>' +
          '</div>' +

          '<div>' +
            '<h2>La présence en cours, <em>automatisée</em> et fiabilisée.</h2>' +
            '<p class="lead">' +
              'ClassTrack pilote les séances, sécurise le pointage par QR Code dynamique ' +
              'et permet de suivre les statistiques de présence.' +
            '</p>' +

            '<div class="auth-feats">' +
              '<div class="auth-feat">' +
                '<span class="list-icon">' + I.icon('qr-code') + '</span>' +
                '<div><strong>QR Code dynamique</strong>' +
                  '<span>Un code renouvelé automatiquement pour le pointage des étudiants.</span>' +
                '</div>' +
              '</div>' +

              '<div class="auth-feat">' +
                '<span class="list-icon">' + I.icon('map-pin') + '</span>' +
                '<div><strong>Géolocalisation</strong>' +
                  '<span>Vérification de la position du responsable avant le pointage.</span>' +
                '</div>' +
              '</div>' +

              '<div class="auth-feat">' +
                '<span class="list-icon">' + I.icon('bar-chart-3') + '</span>' +
                '<div><strong>Suivi des présences</strong>' +
                  '<span>Consultation des présences, retards et absences enregistrés.</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="auth-brand-foot">' +
            '<span class="chip">' + I.icon('shield-check') + 'Authentification serveur</span>' +
            '<span class="chip">' + I.icon('smartphone') + 'Interface adaptée au mobile</span>' +
            '<span>© ' + new Date().getFullYear() + ' ClassTrack</span>' +
          '</div>' +
        '</section>' +

        '<section class="auth-panel">' +
          '<div class="auth-box">' +

            '<div class="auth-head">' +
              '<h1>Connexion à votre espace</h1>' +
              '<p>Accédez à votre tableau de bord selon votre rôle : administrateur, responsable de classe ou étudiant.</p>' +
            '</div>' +

            '<div class="auth-error" id="auth-error">' +
              UI.alertHtml('danger', '<span id="auth-error-text"></span>') +
            '</div>' +

            '<form class="auth-form" id="login-form" novalidate>' +

              '<div class="field" data-field="email">' +
                '<label for="login-email">Adresse email</label>' +
                '<div class="input-wrap">' +
                  I.icon('mail', 'lead') +
                  '<input class="input has-lead" type="email" id="login-email" name="email" placeholder="vous@etablissement.bj" autocomplete="username" inputmode="email">' +
                '</div>' +
                '<span class="error-text"></span>' +
              '</div>' +

              '<div class="field" data-field="password">' +
                '<label for="login-password">Mot de passe</label>' +
                '<div class="input-wrap">' +
                  I.icon('lock', 'lead') +
                  '<input class="input has-lead has-trail" type="password" id="login-password" name="password" placeholder="••••••••" autocomplete="current-password">' +
                  '<button type="button" class="trail-btn" id="toggle-password" aria-label="Afficher le mot de passe" aria-pressed="false">' +
                    I.icon('eye') +
                  '</button>' +
                '</div>' +
                '<span class="error-text"></span>' +
              '</div>' +

              '<div class="auth-meta">' +
                '<label class="check-row">' +
                  '<input type="checkbox" id="login-remember" name="remember">' +
                  '<span>Rester connecté sur cet appareil</span>' +
                '</label>' +
                '<button type="button" class="btn btn-ghost btn-sm" id="forgot-password" style="padding:0 4px">' +
                  'Mot de passe oublié ?' +
                '</button>' +
              '</div>' +

              '<button class="btn btn-primary btn-lg btn-block" type="submit" id="login-submit">' +
                I.icon('log-in') + 'Se connecter' +
              '</button>' +

            '</form>' +

            '<div class="auth-foot">' +
              'Authentification effectuée par le serveur ClassTrack.' +
            '</div>' +

          '</div>' +
        '</section>' +

      '</div>';
  }

  function renderLogin() {
    const root = document.getElementById('auth-root');
    if (!root) return;

    root.innerHTML = screenHtml();
    I.refresh();
    bind(root);

    if (S.getStoredUser() && S.getToken()) {
      restore();
    }
  }

  /* ---------------- Événements du formulaire ---------------- */

  function bind(root) {
    const form = root.querySelector('#login-form');
    const email = root.querySelector('#login-email');
    const password = root.querySelector('#login-password');
    const remember = root.querySelector('#login-remember');
    const submit = root.querySelector('#login-submit');
    const errorBox = root.querySelector('#auth-error');
    const errorText = root.querySelector('#auth-error-text');

    const toggle = root.querySelector('#toggle-password');

    toggle.addEventListener('click', () => {
      const visible = password.type === 'text';

      password.type = visible ? 'password' : 'text';

      toggle.setAttribute('aria-pressed', String(!visible));
      toggle.setAttribute(
        'aria-label',
        visible ? 'Afficher le mot de passe' : 'Masquer le mot de passe'
      );

      toggle.innerHTML = I.icon(visible ? 'eye' : 'eye-off');

      I.refresh();
      password.focus();
    });

    function showError(message) {
      errorText.textContent = message;
      errorBox.classList.add('show');
      I.refresh();
    }

    function hideError() {
      errorBox.classList.remove('show');
    }

    function setFieldError(name, message) {
      const wrap = root.querySelector(
        '.field[data-field="' + name + '"]'
      );

      UI.markInvalid(wrap, message);
    }

    function validate() {
      let ok = true;

      root.querySelectorAll('.field').forEach((field) => {
        field.classList.remove('invalid');
      });

      const emailValue = email.value.trim();

      if (!emailValue) {
        setFieldError('email', 'Veuillez saisir votre adresse email.');
        ok = false;
      } else if (!EMAIL_RE.test(emailValue)) {
        setFieldError('email', 'Adresse email invalide.');
        ok = false;
      }

      if (!password.value) {
        setFieldError('password', 'Veuillez saisir votre mot de passe.');
        ok = false;
      } else if (password.value.length < 6) {
        setFieldError(
          'password',
          'Le mot de passe doit contenir au moins 6 caractères.'
        );
        ok = false;
      }

      return ok;
    }

    [email, password].forEach((input) => {
      input.addEventListener('input', () => {
        input.closest('.field').classList.remove('invalid');
        hideError();
      });
    });

    async function doLogin(emailValue, passwordValue) {
      hideError();
      UI.setLoading(submit, true);

      try {
        const res = await CT.api.login(
          emailValue,
          passwordValue,
          remember.checked
        );

        UI.success(
          'Bienvenue ' + (res.user.firstName || '') + ' !',
          'Connexion réussie'
        );

        enterApp();

      } catch (err) {
        UI.setLoading(submit, false);
        showError(CT.api.errorMessage(err));
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      if (!validate()) return;

      doLogin(email.value.trim(), password.value);
    });

    /* ---------------- Mot de passe oublié ---------------- */

    root.querySelector('#forgot-password').addEventListener('click', () => {
      UI.modal({
        title: 'Mot de passe oublié',
        subtitle: 'Récupération de votre accès',
        body: UI.alertHtml(
          'info',
          'La réinitialisation automatique du mot de passe n’est pas encore disponible. Contactez l’administrateur de votre établissement pour récupérer votre accès.'
        ),
        footer:
          '<button class="btn btn-secondary" data-close>Fermer</button>'
      });
    });
  }

  /* ---------------- Cycle de session ---------------- */

  function enterApp() {
    const authRoot = document.getElementById('auth-root');
    const appRoot = document.getElementById('app-root');

    if (authRoot) authRoot.classList.add('hidden');
    if (appRoot) appRoot.classList.remove('hidden');

    document.body.classList.add('app-mode');

    CT.app.mount(CT.store.getUser());

    CT.notifications.load().then(() => {
      CT.notifications.refreshBadges();
    });

    CT.router.resolve();
  }

  function showLogin() {
    CT.store.runCleanups();
    CT.ui.closeAllOverlays();

    const authRoot = document.getElementById('auth-root');
    const appRoot = document.getElementById('app-root');

    if (appRoot) appRoot.classList.add('hidden');
    if (authRoot) authRoot.classList.remove('hidden');

    document.body.classList.remove('app-mode');

    if (CT.app && CT.app.unmount) {
      CT.app.unmount();
    }

    renderLogin();
  }

  async function restore() {
    try {
      const user = await CT.api.getCurrentUser();

      if (user) {
        CT.store.setUser(user);
        enterApp();
        return;
      }

      CT.store.clearSession();
      showLogin();
    } catch (e) {
      /* Une session non restaurable doit toujours ramener à l'écran de connexion. */
      CT.store.clearSession();
      showLogin();
    }
  }

  async function logout() {
    let revocationError = null;

    try {
      await CT.api.logout();
    } catch (err) {
      /* La session locale doit pouvoir être fermée même hors connexion. */
      revocationError = err;
    } finally {
      CT.store.clearSession();
      showLogin();
    }

    if (revocationError) {
      CT.ui.warning(
        'Vous êtes déconnecté de ce navigateur, mais la révocation serveur du jeton n’a pas pu être confirmée.',
        'Déconnexion locale'
      );
      return;
    }

    CT.ui.info('Vous avez été déconnecté.', 'À bientôt');
  }

  function expire() {
    CT.store.clearSession();

    if (CT.app && CT.app.unmount) {
      CT.app.unmount();
    }

    showLogin();

    CT.ui.warning(
      'Votre session a expiré. Merci de vous reconnecter.'
    );
  }

  return {
    renderLogin,
    showLogin,
    enterApp,
    restore,
    logout,
    expire
  };

})();
