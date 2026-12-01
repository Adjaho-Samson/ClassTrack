/* ==========================================================================
   ClassTrack V2 — config.js
   Configuration centralisée. C'est le SEUL endroit à modifier pour basculer
   du mode démonstration vers le mode API PHP.
   ========================================================================== */
window.CT = window.CT || {};

CT.config = {
  APP_NAME: 'ClassTrack',
  APP_VERSION: '2.0.0',
  APP_TAGLINE: 'Gestion intelligente des présences universitaires',

  /**
   * DEMO_MODE = true  -> toutes les données viennent de assets/js/mock-data.js
   * DEMO_MODE = false -> tous les appels partent vers l'API PHP (API_BASE_URL)
   */
  DEMO_MODE: true,

  /** Racine de la future API REST PHP 8 (ex. '/api/' ou 'https://api.exemple.bj/api/') */
  API_BASE_URL: '/api/',

  /** Délai maximal d'attente d'une réponse API (ms) */
  API_TIMEOUT: 12000,

  /** Préfixe des clés localStorage / sessionStorage */
  STORAGE_PREFIX: 'classtrack.v2.',

  /** Durée de validité d'un jeton QR (secondes) — doit correspondre au backend */
  QR_ROTATION_SECONDS: 20,

  /** Règles de pointage par défaut (minutes) */
  DEFAULT_TOLERANCE_MIN: 10,
  DEFAULT_CHECKIN_LIMIT_MIN: 120,

  /** Précision GPS minimale acceptée pour un pointage indicatif (mètres) */
  GPS_MIN_ACCURACY_M: 30,

  /** Fréquence de rafraîchissement des listes de présence (ms) */
  SCAN_POLL_MS: 3000,

  /** Latence simulée des appels en mode démo : [min, max] en ms */
  DEMO_LATENCY: [160, 420],

  /** Nombre de lignes par page dans les tableaux paginés */
  PAGE_SIZE: 10,

  /** Durée d'affichage des toasts (ms) */
  TOAST_DURATION: 4200
};

/* Rôles */
CT.ROLES = { ADMIN: 'admin', MANAGER: 'manager', STUDENT: 'student' };
CT.ROLE_LABELS = {
  admin: 'Administrateur',
  manager: 'Responsable de classe',
  student: 'Étudiant'
};
CT.ROLE_HOME = { admin: '/admin/dashboard', manager: '/manager/dashboard', student: '/student/dashboard' };

/* Statuts de présence */
CT.ATT = { PRESENT: 'present', LATE: 'late', ABSENT: 'absent' };
CT.ATT_LABELS = { present: 'Présent', late: 'Retard', absent: 'Absent' };
CT.ATT_LABELS_LONG = {
  present: 'Présence confirmée',
  late: 'Enregistré en retard',
  absent: 'Absent'
};

/* Statuts de séance */
CT.SESSION = { SCHEDULED: 'scheduled', OPEN: 'open', CLOSED: 'closed', CANCELLED: 'cancelled' };
CT.SESSION_LABELS = {
  scheduled: 'À venir',
  open: 'En cours',
  closed: 'Clôturée',
  cancelled: 'Annulée'
};

/* Métadonnées d'affichage (icône + couleur) partagées par toute l'UI */
CT.STATUS_META = {
  present: { label: 'Présent', icon: 'check-circle-2', badge: 'present', dot: 'present' },
  late: { label: 'Retard', icon: 'alarm-clock', badge: 'late', dot: 'late' },
  absent: { label: 'Absent', icon: 'user-x', badge: 'absent', dot: 'absent' },
  scheduled: { label: 'À venir', icon: 'calendar-clock', badge: 'neutral', dot: 'scheduled' },
  open: { label: 'En cours', icon: 'radio', badge: 'present', dot: 'live' },
  closed: { label: 'Clôturée', icon: 'lock', badge: 'neutral', dot: 'neutral' },
  cancelled: { label: 'Annulée', icon: 'ban', badge: 'outline', dot: 'neutral' }
};
