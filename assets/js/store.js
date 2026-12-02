/* ==========================================================================
   ClassTrack V2 — store.js
   État partagé (session courante, préférences), bus d'événements et nettoyage
   des ressources lors des changements de page (timers, caméra, graphiques).
   ========================================================================== */
window.CT = window.CT || {};

CT.store = (function () {
  'use strict';
  const U = CT.utils;

  /* ---------- État ---------- */
  const state = {
    user: null,
    token: null,
    remember: false,
    unread: 0,
    settings: U.storageGet('settings', {
      notifPresence: true,
      notifSession: true,
      notifQr: true,
      notifGps: true,
      notifEmail: false
    })
  };

  /* ---------- Bus d'événements ---------- */
  const listeners = {};

  function on(event, fn) {
    (listeners[event] = listeners[event] || []).push(fn);
    return () => off(event, fn);
  }
  function off(event, fn) {
    if (!listeners[event]) return;
    listeners[event] = listeners[event].filter((f) => f !== fn);
  }
  function emit(event, payload) {
    (listeners[event] || []).slice().forEach((fn) => {
      try { fn(payload); } catch (e) { console.error('[ClassTrack] listener ' + event, e); }
    });
    (listeners['*'] || []).slice().forEach((fn) => fn({ event, payload }));
  }

  /* ---------- Session ---------- */
  function setUser(user) {
    state.user = user || null;
    emit('user:change', state.user);
  }
  function getUser() { return state.user; }
  function setToken(token, remember) {
    state.token = token || null;
    state.remember = !!remember;
    if (token) {
      if (remember) {
        U.sessionRemove('token');
        U.storageSet('token', token);
      } else {
        U.storageRemove('token');
        U.sessionSet('token', token);
      }
    } else {
      U.storageRemove('token');
      U.sessionRemove('token');
    }
  }
  function getToken() {
    if (state.token) return state.token;
    return U.storageGet('token', null) || U.sessionGet('token', null);
  }
  function getStoredUser() {
    return U.storageGet('user', null) || U.sessionGet('user', null);
  }
  /** Vrai si la session a été mémorisée (localStorage) plutôt que stockée pour l'onglet uniquement. */
  function isRemembered() {
    if (state.remember) return true;
    return !!U.storageGet('user', null);
  }
  function persistUser(user, remember) {
    if (user) {
      if (remember) {
        U.sessionRemove('user');
        U.storageSet('user', user);
      } else {
        U.storageRemove('user');
        U.sessionSet('user', user);
      }
    } else {
      U.storageRemove('user');
      U.sessionRemove('user');
    }
  }
  function clearSession() {
    state.token = null;
    state.user = null;
    state.unread = 0;
    U.storageRemove('user');
    U.storageRemove('token');
    U.sessionRemove('user');
    U.sessionRemove('token');

    /* Évite toute exposition des données privées du compte précédent. */
    if (CT.notifications && typeof CT.notifications.reset === 'function') {
      CT.notifications.reset();
    }
  }

  /* ---------- Préférences ---------- */
  function getSettings() { return state.settings; }
  function setSetting(key, value) {
    state.settings[key] = value;
    U.storageSet('settings', state.settings);
    emit('settings:change', state.settings);
  }
  function saveSettings(next) {
    state.settings = Object.assign({}, state.settings, next);
    U.storageSet('settings', state.settings);
    emit('settings:change', state.settings);
    return state.settings;
  }

  function setUnread(n) {
    state.unread = Math.max(0, n | 0);
    emit('notifications:unread', state.unread);
  }
  function getUnread() { return state.unread; }

  /* ---------- Cycle de vie des pages ---------- */
  let cleanups = [];

  /** Enregistre une fonction de nettoyage exécutée avant le rendu de la page suivante. */
  function onLeave(fn) {
    if (typeof fn === 'function') cleanups.push(fn);
    return fn;
  }
  function runCleanups() {
    const list = cleanups;
    cleanups = [];
    list.forEach((fn) => {
      try { fn(); } catch (e) { console.error('[ClassTrack] cleanup', e); }
    });
  }
  /** Enregistre un interval/timer automatiquement nettoyé au changement de page. */
  function interval(fn, ms) {
    const id = setInterval(fn, ms);
    onLeave(() => clearInterval(id));
    return id;
  }
  function timeout(fn, ms) {
    const id = setTimeout(fn, ms);
    onLeave(() => clearTimeout(id));
    return id;
  }

  /** Abonnement au bus automatiquement retiré au changement de page. */
  function onPage(event, fn) {
    const offFn = on(event, fn);
    onLeave(offFn);
  }

  return {
    on, off, emit,
    setUser, getUser, setToken, getToken, getStoredUser, persistUser, clearSession, isRemembered,
    getSettings, setSetting, saveSettings,
    setUnread, getUnread,
    onLeave, runCleanups, interval, timeout, onPage
  };
})();
