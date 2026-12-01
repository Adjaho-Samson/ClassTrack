/* ==========================================================================
   ClassTrack V2 — api.js
   COUCHE D'ACCÈS AUX DONNÉES — unique point de contact avec le backend.

   Deux modes :
     · DEMO_MODE = true  -> les appels sont résolus par CT.mock (mock-data.js)
     · DEMO_MODE = false -> les appels partent en HTTP vers l'API PHP 8
                            (racine : CT.config.API_BASE_URL, ex. '/api/')

   La couche de présentation (pages) n'utilise JAMAIS CT.mock directement :
   elle passe toujours par CT.api. Pour connecter le backend PHP, il suffit
   donc de basculer CT.config.DEMO_MODE à false et d'implémenter les routes
   décrites dans ENDPOINTS ci-dessous.
   ========================================================================== */
window.CT = window.CT || {};

CT.api = (function () {
  'use strict';
  const CFG = CT.config;
  const MODE = CFG.DEMO_MODE ? 'demo' : 'api';

  /* ------------------------------------------------------------------
     Cartographie des routes PHP attendues (documentation vivante)
     ------------------------------------------------------------------
     Méthode  Route PHP attendue            Corps / requête
     POST     auth/login                     { email, password, remember }
     POST     auth/logout                    —
     GET      auth/me                        —
     GET      dashboard                      —
     GET      students?search=&classId=      —
     POST     students                       { firstName, lastName, email, ... }
     PUT      students/{id}                  { ...champs }
     DELETE   students/{id}                  —
     GET      classes                        —
     POST     classes                        { name, code, lat, lng, radius, ... }
     PUT      classes/{id}                   —
     DELETE   classes/{id}                   —
     GET      classes/{id}/students          —
     GET      users?role=&classId=&search=   —
     POST     managers                       { ... }
     PATCH    users/{id}/active              { active: true|false }
     GET      courses?classId=               —
     GET      sessions?scope=&status=&date=  —
     POST     sessions                       { courseId, date, start, end, ... }
     POST     sessions/{id}/open             —
     POST     sessions/{id}/close            —
     POST     sessions/{id}/cancel           { reason }
     GET      attendance?sessionId=          —
     GET      attendance/me?status=&from=    —
     POST     geolocation/validate           { sessionId, lat, lng, accuracy }
     POST     sessions/{id}/qr-token         —
     GET      sessions/{id}/qr-token/current —
     POST     scan                           { token }
     GET      corrections                    —
     POST     corrections                    { attendanceId, status, reason }
     GET      notifications                  —
     PATCH    notifications/{id}/read        —
     POST     notifications/read-all         —
     PUT      profile                        { ... }
     PUT      profile/password               { currentPassword, newPassword }
     ------------------------------------------------------------------ */
  const ENDPOINTS = {
    login: ['POST', 'auth/login'],
    logout: ['POST', 'auth/logout'],
    me: ['GET', 'auth/me'],
    dashboard: ['GET', 'dashboard'],
    students: ['GET', 'students'],
    createStudent: ['POST', 'students'],
    updateStudent: ['PUT', 'students/{id}'],
    deleteStudent: ['DELETE', 'students/{id}'],
    classes: ['GET', 'classes'],
    createClass: ['POST', 'classes'],
    updateClass: ['PUT', 'classes/{id}'],
    deleteClass: ['DELETE', 'classes/{id}'],
    classStudents: ['GET', 'classes/{id}/students'],
    users: ['GET', 'users'],
    createManager: ['POST', 'managers'],
    updateUser: ['PUT', 'users/{id}'],
    setUserActive: ['PATCH', 'users/{id}/active'],
    courses: ['GET', 'courses'],
    sessions: ['GET', 'sessions'],
    session: ['GET', 'sessions/{id}'],
    createSession: ['POST', 'sessions'],
    openSession: ['POST', 'sessions/{id}/open'],
    closeSession: ['POST', 'sessions/{id}/close'],
    cancelSession: ['POST', 'sessions/{id}/cancel'],
    attendance: ['GET', 'attendance'],
    myAttendance: ['GET', 'attendance/me'],
    validateLocation: ['POST', 'geolocation/validate'],
    qrToken: ['POST', 'sessions/{id}/qr-token'],
    qrTokenCurrent: ['GET', 'sessions/{id}/qr-token/current'],
    scan: ['POST', 'scan'],
    corrections: ['GET', 'corrections'],
    createCorrection: ['POST', 'corrections'],
    notifications: ['GET', 'notifications'],
    notificationRead: ['PATCH', 'notifications/{id}/read'],
    notificationsReadAll: ['POST', 'notifications/read-all'],
    notificationDelete: ['DELETE', 'notifications/{id}'],
    profile: ['PUT', 'profile'],
    password: ['PUT', 'profile/password']
  };

  /* ------------------------------------------------------------------
     Erreur normalisée (identique en mode démo et en mode API)
     ------------------------------------------------------------------ */
  class ApiError extends Error {
    constructor(code, message, status) {
      super(message);
      this.name = 'ApiError';
      this.code = code || 'ERROR';
      this.status = status || 400;
    }
  }

  const ERROR_MESSAGES = {
    NETWORK: 'Impossible de joindre le serveur. Vérifiez votre connexion internet.',
    TIMEOUT: 'Le serveur met trop de temps à répondre. Réessayez.',
    INVALID_CREDENTIALS: 'Email ou mot de passe incorrect.',
    ACCOUNT_DISABLED: 'Ce compte a été désactivé.',
    UNAUTHENTICATED: 'Votre session a expiré. Merci de vous reconnecter.',
    FORBIDDEN: 'Action non autorisée pour votre rôle.',
    NOT_FOUND: 'Élément introuvable.',
    VALIDATION: 'Certaines informations sont invalides.',
    LOCATION_REQUIRED: 'Votre présence GPS doit être validée avant cette action.',
    SESSION_NOT_OPEN: 'La séance doit être ouverte pour effectuer cette action.',
    SESSION_CLOSED: 'Cette séance est clôturée.',
    TOKEN_EXPIRED: 'Ce QR Code a expiré.',
    ALREADY_SCANNED: 'Vous avez déjà pointé votre présence pour cette séance.',
    INVALID_TOKEN: 'QR Code invalide.',
    CHECKIN_LIMIT: 'La limite de pointage est dépassée.',
    CLASS_NOT_EMPTY: 'Cette classe contient encore des comptes.',
    EMAIL_TAKEN: 'Un compte existe déjà avec cet email.',
    INVALID_STATE: 'Action impossible dans l’état actuel.'
  };

  function normalizeError(err) {
    if (err instanceof ApiError) return err;
    const anyErr = err || {};
    return new ApiError(anyErr.code || 'ERROR', anyErr.message || ERROR_MESSAGES[anyErr.code] || 'Une erreur est survenue.', anyErr.status || 500);
  }

  /** Message lisible pour l'utilisateur. */
  function errorMessage(err) {
    const e = normalizeError(err);
    return ERROR_MESSAGES[e.code] && !e.message ? ERROR_MESSAGES[e.code] : (e.message || ERROR_MESSAGES.ERROR);
  }

  /* ------------------------------------------------------------------
     Transport HTTP (mode API)
     ------------------------------------------------------------------ */
  function buildUrl(path, params) {
    const base = CFG.API_BASE_URL.endsWith('/') ? CFG.API_BASE_URL : CFG.API_BASE_URL + '/';
    let url = base + path.replace(/^\//, '');
    if (params && Object.keys(params).length) {
      const qs = Object.keys(params)
        .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
        .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
        .join('&');
      if (qs) url += (url.includes('?') ? '&' : '?') + qs;
    }
    return url;
  }

  function fillPath(path, id) {
    return path.replace('{id}', encodeURIComponent(id));
  }

  async function request(method, path, body, options) {
    const opts = options || {};
    const controller = ('AbortController' in window) ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), CFG.API_TIMEOUT) : null;

    const headers = { Accept: 'application/json' };
    if (body !== undefined && body !== null && !(typeof body === 'object' && Object.keys(body).length === 0 && method === 'GET')) {
      headers['Content-Type'] = 'application/json';
    }
    const token = CT.store.getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    let response;
    try {
      response = await fetch(buildUrl(path, opts.query), {
        method,
        headers,
        body: body === undefined || body === null ? undefined : JSON.stringify(body),
        credentials: 'same-origin',
        signal: controller ? controller.signal : undefined,
        cache: 'no-store' // aucune donnée privée n'est mise en cache
      });
    } catch (e) {
      if (timer) clearTimeout(timer);
      const aborted = e && e.name === 'AbortError';
      throw new ApiError(aborted ? 'TIMEOUT' : 'NETWORK', aborted ? ERROR_MESSAGES.TIMEOUT : ERROR_MESSAGES.NETWORK, 0);
    }
    if (timer) clearTimeout(timer);

    if (response.status === 401 && path !== ENDPOINTS.login[1]) {
      CT.auth && CT.auth.expire();
      throw new ApiError('UNAUTHENTICATED', ERROR_MESSAGES.UNAUTHENTICATED, 401);
    }

    let data = null;
    const text = await response.text();
    if (text) {
      try { data = JSON.parse(text); } catch (e) { data = { message: text }; }
    }
    if (!response.ok) {
      const payload = data || {};
      throw new ApiError(payload.code || payload.error || 'ERROR', payload.message || ('Erreur serveur (' + response.status + ')'), response.status);
    }
    return data;
  }

  /* ------------------------------------------------------------------
     Délégation mode démo
     ------------------------------------------------------------------ */
  function demo(name) {
    return function () {
      const args = Array.prototype.slice.call(arguments);
      const fn = CT.mock[name];
      if (typeof fn !== 'function') {
        return Promise.reject(new ApiError('NOT_IMPLEMENTED', 'Fonction de démonstration indisponible : ' + name, 501));
      }
      let result;
      try {
        result = fn.apply(CT.mock, args);
      } catch (e) {
        return Promise.reject(normalizeError(e));
      }
      return Promise.resolve(result).catch((e) => { throw normalizeError(e); });
    };
  }

  /* ------------------------------------------------------------------
     API publique — chaque fonction choisit son mode
     ------------------------------------------------------------------ */
  const api = { mode: MODE, isDemo: MODE === 'demo', ENDPOINTS, request, ApiError, errorMessage };

  api.login = async function (email, password, remember) {
    const res = MODE === 'demo'
      ? await demo('login')(email, password)
      : await request('POST', ENDPOINTS.login[1], { email, password, remember: !!remember });
    CT.store.setToken(res.token, remember);
    CT.store.persistUser(res.user, remember);
    CT.store.setUser(res.user);
    return res;
  };

  api.logout = async function () {
    try {
      if (MODE === 'api') await request('POST', ENDPOINTS.logout[1], {});
      else await demo('logout')();
    } catch (e) { /* la déconnexion locale doit aboutir même si le serveur échoue */ }
    CT.store.clearSession();
    return { ok: true };
  };

  api.getCurrentUser = async function () {
    if (MODE === 'demo') return demo('getCurrentUser')();
    return request('GET', ENDPOINTS.me[1]);
  };

  api.getDashboard = () => (MODE === 'demo' ? demo('getDashboard')() : request('GET', ENDPOINTS.dashboard[1]));

  /* Classes */
  api.getClasses = () => (MODE === 'demo' ? demo('getClasses')() : request('GET', ENDPOINTS.classes[1]));
  api.createClass = (data) => (MODE === 'demo' ? demo('createClass')(data) : request('POST', ENDPOINTS.createClass[1], data));
  api.updateClass = (id, data) => (MODE === 'demo' ? demo('updateClass')(id, data) : request('PUT', fillPath(ENDPOINTS.updateClass[1], id), data));
  api.deleteClass = (id) => (MODE === 'demo' ? demo('deleteClass')(id) : request('DELETE', fillPath(ENDPOINTS.deleteClass[1], id)));
  api.getClassStudents = (id) => (MODE === 'demo' ? demo('getClassStudents')(id) : request('GET', fillPath(ENDPOINTS.classStudents[1], id)));

  /* Utilisateurs */
  api.getStudents = (filters) => (MODE === 'demo' ? demo('getStudents')(filters) : request('GET', ENDPOINTS.students[1], undefined, { query: filters }));
  api.createStudent = (data) => (MODE === 'demo' ? demo('createStudent')(data) : request('POST', ENDPOINTS.createStudent[1], data));
  api.updateStudent = (id, data) => (MODE === 'demo' ? demo('updateStudent')(id, data) : request('PUT', fillPath(ENDPOINTS.updateStudent[1], id), data));
  api.deleteStudent = (id) => (MODE === 'demo' ? demo('deleteStudent')(id) : request('DELETE', fillPath(ENDPOINTS.deleteStudent[1], id)));
  api.getUsers = (filters) => (MODE === 'demo' ? demo('getUsers')(filters) : request('GET', ENDPOINTS.users[1], undefined, { query: filters }));
  api.createManager = (data) => (MODE === 'demo' ? demo('createManager')(data) : request('POST', ENDPOINTS.createManager[1], data));
  api.updateUser = (id, data) => (MODE === 'demo' ? demo('updateUser')(id, data) : request('PUT', fillPath(ENDPOINTS.updateUser[1], id), data));
  api.setUserActive = (id, active) => (MODE === 'demo' ? demo('setUserActive')(id, active) : request('PATCH', fillPath(ENDPOINTS.setUserActive[1], id), { active }));

  /* Cours & séances */
  api.getCourses = (filters) => (MODE === 'demo' ? demo('getCourses')(filters) : request('GET', ENDPOINTS.courses[1], undefined, { query: filters }));
  api.getSessions = (filters) => (MODE === 'demo' ? demo('getSessions')(filters) : request('GET', ENDPOINTS.sessions[1], undefined, { query: filters }));
  api.getSession = (id) => (MODE === 'demo' ? demo('getSession')(id) : request('GET', fillPath(ENDPOINTS.session[1], id)));
  api.createSession = (data) => (MODE === 'demo' ? demo('createSession')(data) : request('POST', ENDPOINTS.createSession[1], data));
  api.openSession = (id) => (MODE === 'demo' ? demo('openSession')(id) : request('POST', fillPath(ENDPOINTS.openSession[1], id), {}));
  api.closeSession = (id) => (MODE === 'demo' ? demo('closeSession')(id) : request('POST', fillPath(ENDPOINTS.closeSession[1], id), {}));
  api.cancelSession = (id, reason) => (MODE === 'demo' ? demo('cancelSession')(id, reason) : request('POST', fillPath(ENDPOINTS.cancelSession[1], id), { reason }));

  /* Présences */
  api.getAttendance = (sessionId) => (MODE === 'demo' ? demo('getAttendance')(sessionId) : request('GET', ENDPOINTS.attendance[1], undefined, { query: { sessionId } }));
  api.getMyAttendance = (filters) => (MODE === 'demo' ? demo('getMyAttendance')(filters) : request('GET', ENDPOINTS.myAttendance[1], undefined, { query: filters }));

  /* Géolocalisation & QR */
  api.validateManagerLocation = (data) => (MODE === 'demo' ? demo('validateManagerLocation')(data) : request('POST', ENDPOINTS.validateLocation[1], data));
  api.generateQrToken = (sessionId) => (MODE === 'demo' ? demo('generateQrToken')(sessionId) : request('POST', fillPath(ENDPOINTS.qrToken[1], sessionId), {}));
  api.getActiveQrToken = (sessionId) => (MODE === 'demo' ? demo('getActiveQrToken')(sessionId) : request('GET', fillPath(ENDPOINTS.qrTokenCurrent[1], sessionId)));
  /** Réservé au mode démonstration : jeton fictif généré sans validation GPS. */
  api.demoQrToken = (sessionId) => (MODE === 'demo' ? demo('demoQrToken')(sessionId) : Promise.reject(new ApiError('NOT_IMPLEMENTED', 'Fonction réservée au mode démonstration.', 501)));
  api.scanQrToken = (token, meta) => (MODE === 'demo' ? demo('scanQrToken')(token, meta) : request('POST', ENDPOINTS.scan[1], { token }));

  /* Corrections */
  api.getCorrections = (filters) => (MODE === 'demo' ? demo('getCorrections')(filters) : request('GET', ENDPOINTS.corrections[1], undefined, { query: filters }));
  api.createCorrection = (data) => (MODE === 'demo' ? demo('createCorrection')(data) : request('POST', ENDPOINTS.createCorrection[1], data));

  /* Notifications */
  api.getNotifications = () => (MODE === 'demo' ? demo('getNotifications')() : request('GET', ENDPOINTS.notifications[1]));
  api.markNotificationRead = (id) => (MODE === 'demo' ? demo('markNotificationRead')(id) : request('PATCH', fillPath(ENDPOINTS.notificationRead[1], id), {}));
  api.markAllNotificationsRead = () => (MODE === 'demo' ? demo('markAllNotificationsRead')() : request('POST', ENDPOINTS.notificationsReadAll[1], {}));
  api.deleteNotification = (id) => (MODE === 'demo' ? demo('deleteNotification')(id) : request('DELETE', fillPath(ENDPOINTS.notificationDelete[1], id)));

  /* Profil */
  api.updateProfile = (data) => (MODE === 'demo' ? demo('updateProfile')(data) : request('PUT', ENDPOINTS.profile[1], data));
  api.changePassword = (data) => (MODE === 'demo' ? demo('changePassword')(data) : request('PUT', ENDPOINTS.password[1], data));

  /* Spécifique au mode démonstration */
  api.resetDemoData = () => (MODE === 'demo' ? demo('resetDemoData')() : Promise.resolve({ ok: false }));
  api.startSimulation = (sessionId, ms) => { if (MODE === 'demo' && CT.mock.startSimulation) return CT.mock.startSimulation(sessionId, ms); return function () {}; };
  api.stopSimulation = (sessionId) => { if (MODE === 'demo' && CT.mock.stopSimulation) CT.mock.stopSimulation(sessionId); };
  api.statusRules = (session) => (MODE === 'demo' && CT.mock.statusRules ? CT.mock.statusRules(session) : null);

  return api;
})();
