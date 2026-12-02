/* ==========================================================================
   ClassTrack V2 — api.js
   Couche unique d'accès au backend PHP et aux données MariaDB.
   Aucune source de données métier locale ou de secours côté navigateur.
   ========================================================================== */

window.CT = window.CT || {};

CT.api = (function () {
  "use strict";

  const CFG = CT.config;

  const ENDPOINTS = {
    login: ["POST", "auth/login"],
    me: ["GET", "auth/me"],
    logout: ["POST", "auth/logout"],
    dashboard: ["GET", "dashboard"],

    students: ["GET", "students"],
    createStudent: ["POST", "students"],
    updateStudent: ["PUT", "students/{id}"],
    deleteStudent: ["DELETE", "students/{id}"],

    classes: ["GET", "classes"],
    createClass: ["POST", "classes"],
    updateClass: ["PUT", "classes/{id}"],
    deleteClass: ["DELETE", "classes/{id}"],
    classStudents: ["GET", "classes/{id}/students"],

    users: ["GET", "users"],
    createManager: ["POST", "managers"],
    updateUser: ["PUT", "users/{id}"],
    deleteUser: ["DELETE", "users/{id}"],
    setUserActive: ["PATCH", "users/{id}/active"],

    courses: ["GET", "courses"],
    sessions: ["GET", "sessions"],
    session: ["GET", "sessions/{id}"],
    createSession: ["POST", "sessions"],
    openSession: ["POST", "sessions/{id}/open"],
    closeSession: ["POST", "sessions/{id}/close"],
    cancelSession: ["POST", "sessions/{id}/cancel"],

    attendance: ["GET", "attendance"],
    myAttendance: ["GET", "attendance/me"],

    validateLocation: ["POST", "geolocation/validate"],
    qrToken: ["POST", "sessions/{id}/qr-token"],
    qrTokenCurrent: ["GET", "sessions/{id}/qr-token/current"],
    scan: ["POST", "scan"],

    corrections: ["GET", "corrections"],
    createCorrection: ["POST", "corrections"],

    notifications: ["GET", "notifications"],
    notificationRead: ["PATCH", "notifications/{id}/read"],
    notificationsReadAll: ["POST", "notifications/read-all"],
    notificationDelete: ["DELETE", "notifications/{id}"],

    profile: ["PUT", "profile"],
    password: ["PUT", "profile/password"],
  };

  /* ------------------------------------------------------------------
     Erreurs
     ------------------------------------------------------------------ */

  class ApiError extends Error {
    constructor(code, message, status) {
      super(message);
      this.name = "ApiError";
      this.code = code || "ERROR";
      this.status = status || 400;
    }
  }

  const ERROR_MESSAGES = {
    NETWORK: "Impossible de joindre le serveur.",
    TIMEOUT: "Le serveur met trop de temps à répondre.",
    BAD_REQUEST: "La requête envoyée est invalide.",
    METHOD_NOT_ALLOWED: "Cette méthode n’est pas autorisée.",
    RATE_LIMIT: "Trop de tentatives. Veuillez réessayer plus tard.",
    SERVER_ERROR: "Le serveur a rencontré une erreur inattendue.",
    INVALID_CREDENTIALS: "Email ou mot de passe incorrect.",
    ACCOUNT_DISABLED: "Ce compte a été désactivé.",
    UNAUTHENTICATED: "Votre session a expiré. Reconnectez-vous.",
    FORBIDDEN: "Action non autorisée pour votre rôle.",
    NOT_FOUND: "Élément introuvable.",
    VALIDATION: "Certaines informations sont invalides.",
    LOCATION_REQUIRED: "Votre position GPS doit être validée.",
    SESSION_NOT_OPEN: "La séance doit être ouverte.",
    SESSION_CLOSED: "Cette séance est clôturée.",
    TOKEN_EXPIRED: "Ce QR Code a expiré.",
    ALREADY_SCANNED: "Vous avez déjà pointé votre présence.",
    INVALID_TOKEN: "QR Code invalide.",
    CHECKIN_LIMIT: "La limite de pointage est dépassée.",
    CLASS_NOT_EMPTY: "Cette classe contient encore des comptes.",
    EMAIL_TAKEN: "Un compte existe déjà avec cet email.",
    INVALID_STATE: "Action impossible dans l'état actuel.",
  };

  function normalizeError(err) {
    if (err instanceof ApiError) return err;

    return new ApiError(
      err && err.code ? err.code : "ERROR",
      err && err.message ? err.message : "Une erreur est survenue.",
      err && err.status ? err.status : 500
    );
  }

  function errorMessage(err) {
    const e = normalizeError(err);
    return ERROR_MESSAGES[e.code] || e.message;
  }

  /* ------------------------------------------------------------------
     Construction des URL
     ------------------------------------------------------------------ */

  function buildUrl(path, params) {
    const base = CFG.API_BASE_URL.endsWith("/")
      ? CFG.API_BASE_URL
      : CFG.API_BASE_URL + "/";

    let url = base + path.replace(/^\//, "");

    if (params && Object.keys(params).length) {
      const query = Object.keys(params)
        .filter(
          key =>
            params[key] !== undefined &&
            params[key] !== null &&
            params[key] !== ""
        )
        .map(
          key =>
            encodeURIComponent(key) +
            "=" +
            encodeURIComponent(params[key])
        )
        .join("&");

      if (query) {
        url += (url.includes("?") ? "&" : "?") + query;
      }
    }

    return url;
  }

  function fillPath(path, id) {
    return path.replace("{id}", encodeURIComponent(id));
  }

  /* ------------------------------------------------------------------
     Requêtes HTTP
     ------------------------------------------------------------------ */

  async function request(method, path, body, options) {
    const opts = options || {};

    const controller =
      "AbortController" in window ? new AbortController() : null;

    const timer = controller
      ? setTimeout(() => controller.abort(), CFG.API_TIMEOUT)
      : null;

    const headers = {
      Accept: "application/json",
    };

    if (body !== undefined && body !== null) {
      headers["Content-Type"] = "application/json";
    }

    const token = CT.store.getToken();

    if (token) {
      headers.Authorization = "Bearer " + token;
    }

    let response;

    try {
      response = await fetch(buildUrl(path, opts.query), {
        method,
        headers,
        body:
          body === undefined || body === null
            ? undefined
            : JSON.stringify(body),
        credentials: "same-origin",
        signal: controller ? controller.signal : undefined,
        cache: "no-store",
      });
    } catch (err) {
      if (timer) clearTimeout(timer);

      const aborted = err && err.name === "AbortError";

      throw new ApiError(
        aborted ? "TIMEOUT" : "NETWORK",
        aborted ? ERROR_MESSAGES.TIMEOUT : ERROR_MESSAGES.NETWORK,
        0
      );
    }

    if (timer) clearTimeout(timer);

    if (
      response.status === 401 &&
      path !== ENDPOINTS.login[1] &&
      path !== ENDPOINTS.logout[1]
    ) {
      if (CT.auth && typeof CT.auth.expire === "function") {
        CT.auth.expire();
      }

      throw new ApiError(
        "UNAUTHENTICATED",
        ERROR_MESSAGES.UNAUTHENTICATED,
        401
      );
    }

    const responseText = await response.text();
    let data = null;

    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch (_) {
        data = { message: responseText };
      }
    }

    if (!response.ok) {
      const payload = data || {};

      throw new ApiError(
        payload.code || payload.error || "ERROR",
        payload.message || "Erreur serveur (" + response.status + ")",
        response.status
      );
    }

    return data;
  }

  /* ------------------------------------------------------------------
     Helpers HTTP
     ------------------------------------------------------------------ */

  function get(path, query) {
    return request("GET", path, undefined, { query });
  }

  function post(path, data) {
    return request("POST", path, data === undefined ? {} : data);
  }

  function put(path, data) {
    return request("PUT", path, data);
  }

  function patch(path, data) {
    return request("PATCH", path, data);
  }

  function del(path) {
    return request("DELETE", path);
  }

  /* ------------------------------------------------------------------
     API publique
     ------------------------------------------------------------------ */

  const api = {
    mode: "api",
    ENDPOINTS,
    request,
    ApiError,
    errorMessage,
  };

  /* Authentification */

  api.login = async function (email, password, remember) {
    const res = await post(ENDPOINTS.login[1], {
      email,
      password,
      remember: !!remember,
    });

    if (!res || !res.token || !res.user) {
      throw new ApiError(
        "INVALID_RESPONSE",
        "Réponse de connexion invalide.",
        500
      );
    }

    CT.store.setToken(res.token, remember);
    CT.store.persistUser(res.user, remember);
    CT.store.setUser(res.user);

    return res;
  };

  api.logout = async function () {
    try {
      await post(ENDPOINTS.logout[1], {});
      return { ok: true, revoked: true };
    } catch (err) {
      /* Un jeton déjà expiré ou révoqué ne doit pas empêcher la déconnexion. */
      if (err && err.status === 401) {
        return { ok: true, revoked: true };
      }
      throw err;
    } finally {
      CT.store.clearSession();
    }
  };

  api.getCurrentUser = async function () {
    const res = await get(ENDPOINTS.me[1]);
    return res && res.user ? res.user : null;
  };

  api.getDashboard = () => get(ENDPOINTS.dashboard[1]);

  /* Classes */

  api.getClasses = () => get(ENDPOINTS.classes[1]);

  api.createClass = data => post(ENDPOINTS.createClass[1], data);

  api.updateClass = (id, data) =>
    put(fillPath(ENDPOINTS.updateClass[1], id), data);

  api.deleteClass = id =>
    del(fillPath(ENDPOINTS.deleteClass[1], id));

  api.getClassStudents = id =>
    get(fillPath(ENDPOINTS.classStudents[1], id));

  /* Étudiants et utilisateurs */

  api.getStudents = filters =>
    get(ENDPOINTS.students[1], filters);

  api.createStudent = data =>
    post(ENDPOINTS.createStudent[1], data);

  api.updateStudent = (id, data) =>
    put(fillPath(ENDPOINTS.updateStudent[1], id), data);

  api.deleteStudent = id =>
    del(fillPath(ENDPOINTS.deleteStudent[1], id));

  api.getUsers = filters =>
    get(ENDPOINTS.users[1], filters);

  api.createManager = data =>
    post(ENDPOINTS.createManager[1], data);

  api.updateUser = (id, data) =>
    put(fillPath(ENDPOINTS.updateUser[1], id), data);

  api.deleteUser = id =>
    del(fillPath(ENDPOINTS.deleteUser[1], id));

  api.setUserActive = (id, active) =>
    patch(fillPath(ENDPOINTS.setUserActive[1], id), { active });

  /* Cours et séances */

  api.getCourses = filters =>
    get(ENDPOINTS.courses[1], filters);

  api.getSessions = filters =>
    get(ENDPOINTS.sessions[1], filters);

  api.getSession = id =>
    get(fillPath(ENDPOINTS.session[1], id));

  api.createSession = data =>
    post(ENDPOINTS.createSession[1], data);

  api.openSession = id =>
    post(fillPath(ENDPOINTS.openSession[1], id), {});

  api.closeSession = id =>
    post(fillPath(ENDPOINTS.closeSession[1], id), {});

  api.cancelSession = (id, reason) =>
    post(fillPath(ENDPOINTS.cancelSession[1], id), { reason });

  /* Présences */

  api.getAttendance = sessionId =>
    get(ENDPOINTS.attendance[1], { sessionId });

  api.getMyAttendance = filters =>
    get(ENDPOINTS.myAttendance[1], filters);

  /* GPS et QR Code */

  api.validateManagerLocation = data =>
    post(ENDPOINTS.validateLocation[1], data);

  api.generateQrToken = sessionId =>
    post(fillPath(ENDPOINTS.qrToken[1], sessionId), {});

  api.getActiveQrToken = sessionId =>
    get(fillPath(ENDPOINTS.qrTokenCurrent[1], sessionId));

  api.scanQrToken = token =>
    post(ENDPOINTS.scan[1], { token });

  /* Corrections */

  api.getCorrections = filters =>
    get(ENDPOINTS.corrections[1], filters);

  api.createCorrection = data =>
    post(ENDPOINTS.createCorrection[1], data);

  /* Notifications */

  api.getNotifications = () =>
    get(ENDPOINTS.notifications[1]);

  api.markNotificationRead = id =>
    patch(fillPath(ENDPOINTS.notificationRead[1], id), {});

  api.markAllNotificationsRead = () =>
    post(ENDPOINTS.notificationsReadAll[1], {});

  api.deleteNotification = id =>
    del(fillPath(ENDPOINTS.notificationDelete[1], id));

  /* Profil */

  api.updateProfile = data =>
    put(ENDPOINTS.profile[1], data);

  api.changePassword = data =>
    put(ENDPOINTS.password[1], data);

  return api;
})();
