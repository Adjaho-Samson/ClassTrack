/* ==========================================================================
   ClassTrack V2 — router.js
   Routeur par hash (#/chemin) avec garde de rôle, titre de page et nettoyage
   automatique des ressources de la page précédente.
   ========================================================================== */
window.CT = window.CT || {};

CT.router = (function () {
  'use strict';
  const U = CT.utils;

  const routes = {};
  let currentPath = null;
  let currentRoute = null;
  let rendering = false;
  let pendingResolve = false;

  function register(def) {
    routes[def.path] = def;
    return def;
  }

  function all() { return routes; }

  function parse() {
    const raw = (location.hash || '').replace(/^#/, '');
    const [pathPart, queryPart] = raw.split('?');
    const path = pathPart || '/';
    return { path, query: new URLSearchParams(queryPart || '') };
  }

  function navigate(path) {
    const target = '#' + path;
    if (location.hash === target) {
      resolve();
    } else {
      location.hash = target;
    }
  }

  function homeFor(user) {
    return (user && CT.ROLE_HOME[user.role]) || '/';
  }

  async function resolve() {
    if (rendering) {
      /* Une navigation arrive pendant le rendu en cours : on la rejoue ensuite */
      pendingResolve = true;
      return;
    }
    const user = CT.store.getUser();
    if (!user) {
      CT.auth.showLogin();
      return;
    }
    const { path, query } = parse();
    let route = routes[path];

    if (!route) {
      navigate(homeFor(user));
      return;
    }
    if (route.roles && route.roles.indexOf(user.role) === -1) {
      CT.ui.warning('Cette page n’est pas accessible pour votre rôle (' + CT.ROLE_LABELS[user.role] + ').');
      navigate(homeFor(user));
      return;
    }

    rendering = true;
    CT.store.runCleanups();
    CT.ui.closeAllOverlays();

    currentPath = path;
    currentRoute = route;
    document.title = (route.title || 'ClassTrack') + ' · ClassTrack';
    if (CT.app && CT.app.setActiveNav) CT.app.setActiveNav(path);

    const root = document.getElementById('page-root');
    root.innerHTML = CT.ui.loading('Chargement…');
    window.scrollTo({ top: 0, behavior: 'auto' });

    try {
      await route.render(root, { query, user, path });
      CT.icons.refresh();
    } catch (err) {
      console.error('[ClassTrack] erreur de rendu :', path, err);
      root.innerHTML =
        '<div class="page">' + CT.ui.pageHead({ title: route.title || 'Erreur' }) +
        CT.ui.card({ body: CT.ui.alertHtml('danger',
          '<strong>Impossible d’afficher cette page.</strong><br>' + CT.api.errorMessage(err) +
          '<div class="mt-2"><button class="btn btn-secondary btn-sm" id="ct-retry">' + CT.icons.icon('rotate-ccw') +
          'Réessayer</button></div>') }) + '</div>';
      const retry = root.querySelector('#ct-retry');
      if (retry) retry.addEventListener('click', () => { rendering = false; resolve(); });
    } finally {
      rendering = false;
      if (pendingResolve) {
        pendingResolve = false;
        resolve();
      }
    }
  }

  function start() {
    window.addEventListener('hashchange', () => { resolve(); });
  }

  return { register, all, parse, navigate, resolve, start, homeFor, current: () => currentPath, currentRoute: () => currentRoute };
})();
