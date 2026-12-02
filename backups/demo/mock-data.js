/* ==========================================================================
   ClassTrack V2 — mock-data.js
   Données de démonstration + "backend" simulé.

   IMPORTANT : ce fichier n'est utilisé QUE lorsque CT.config.DEMO_MODE = true.
   Il expose exactement la même signature que la future API PHP, ce qui permet
   de basculer en mode API sans toucher à la couche de présentation.

   Les jetons QR générés ici sont des jetons FICTIFS, explicitement préfixés
   "DEMO". Aucune validation de sécurité réelle n'est effectuée côté client.
   ========================================================================== */
window.CT = window.CT || {};

/* Comptes de démonstration (affichés sur l'écran de connexion) */
CT.DEMO_ACCOUNTS = [
  { role: 'admin', email: 'admin@classtrack.bj', password: 'Admin@2026', name: 'Dr Florence Dagnon', title: 'Administration générale' },
  { role: 'manager', email: 'responsable@classtrack.bj', password: 'Resp@2026', name: 'Yannick Hounkpatin', title: 'Responsable · L1 Informatique' },
  { role: 'student', email: 'etudiant@classtrack.bj', password: 'Etu@2026', name: 'Samson Adjaho', title: 'Étudiant · 22A2451' }
];

CT.mock = (function () {
  'use strict';
  const U = CT.utils;
  const CFG = CT.config;
  const DB_KEY = 'demo-db';

  let db = null;

  /* ------------------------------------------------------------------
     Erreur métier (reprend les codes que renverra l'API PHP)
     ------------------------------------------------------------------ */
  class ApiError extends Error {
    constructor(code, message, status) {
      super(message);
      this.name = 'ApiError';
      this.code = code;
      this.status = status || 400;
    }
  }

  function latency(extra) {
    const [min, max] = CFG.DEMO_LATENCY;
    return U.sleep(min + Math.random() * (max - min) + (extra || 0));
  }

  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }

  function save() { U.storageSet(DB_KEY, db); }

  /* ==================================================================
     1. JEUX DE DONNÉES
     ================================================================== */
  const CLASS_SEED = [
    { id: 'cls_l1info', name: 'Licence 1 Informatique', code: 'L1-INFO', level: 'Licence 1', room: 'Amphithéâtre A', capacity: 120, lat: 6.370292, lng: 2.391256, radius: 60, managerId: 'usr_mgr1' },
    { id: 'cls_l2math', name: 'Licence 2 Mathématiques', code: 'L2-MATH', level: 'Licence 2', room: 'Salle B12', capacity: 80, lat: 6.371108, lng: 2.390244, radius: 50, managerId: 'usr_mgr2' },
    { id: 'cls_l3gc', name: 'Licence 3 Génie Civil', code: 'L3-GC', level: 'Licence 3', room: 'Amphithéâtre C', capacity: 100, lat: 6.369533, lng: 2.392811, radius: 70, managerId: 'usr_mgr3' },
    { id: 'cls_l1droit', name: 'Licence 1 Droit', code: 'L1-DROIT', level: 'Licence 1', room: 'Salle D04', capacity: 90, lat: 6.370512, lng: 2.389533, radius: 45, managerId: 'usr_mgr4' }
  ];

  const COURSE_SEED = [
    ['crs_alg', 'Algorithmique et structures de données', 'ALG101', 'cls_l1info', 'Dr Étienne Codjia'],
    ['crs_bdd', 'Bases de données', 'BDD201', 'cls_l1info', 'Mme Bérénice Sodjinou'],
    ['crs_web', 'Programmation Web', 'WEB210', 'cls_l1info', 'M. Ulrich Toguide'],
    ['crs_mat', 'Mathématiques discrètes', 'MAT110', 'cls_l1info', 'Dr Rachid Hountondji'],
    ['crs_arc', 'Architecture des ordinateurs', 'ARC120', 'cls_l1info', 'M. Hermann Yedomon'],
    ['crs_eng', 'Anglais technique', 'ENG100', 'cls_l1info', 'Mrs Grace Ogouyomi'],
    ['crs_ana', 'Analyse réelle', 'ANA301', 'cls_l2math', 'Dr Ferdinand Lokossou'],
    ['crs_alg2', 'Algèbre linéaire', 'ALG302', 'cls_l2math', 'Mme Clarisse Vigan'],
    ['crs_pro', 'Probabilités et statistiques', 'PRO303', 'cls_l2math', 'Dr Rachid Hountondji'],
    ['crs_rdm', 'Résistance des matériaux', 'RDM401', 'cls_l3gc', 'Ing. Blaise Agbodjan'],
    ['crs_ba', 'Béton armé', 'BA402', 'cls_l3gc', 'Ing. Nestor Dagnon'],
    ['crs_topo', 'Topographie', 'TOP403', 'cls_l3gc', 'M. Olivier Fanou'],
    ['crs_dc', 'Droit constitutionnel', 'DCO501', 'cls_l1droit', 'Me Prisca Adjoovi'],
    ['crs_dci', 'Droit civil : obligations', 'DCI502', 'cls_l1droit', 'Me Rachelle Aïssi'],
    ['crs_ij', 'Introduction à l’étude du droit', 'IED503', 'cls_l1droit', 'Me Prisca Adjoovi']
  ];

  const FIRST_M = ['Samson', 'Koffi', 'Hermann', 'Rodrigue', 'Ulrich', 'Fabrice', 'Sènanou', 'Didier', 'Armand', 'Blaise', 'Cédric', 'Darrel', 'Emmanuel', 'Félix', 'Gilles', 'Hugues', 'Ibrahim', 'Ludovic', 'Marcel', 'Nestor', 'Olivier', 'Patrick', 'Serge', 'Thierry', 'Wendy', 'Rudy', 'Josué', 'Aimé'];
  const FIRST_F = ['Nadège', 'Clarisse', 'Christelle', 'Émilie', 'Flore', 'Grâce', 'Hortense', 'Irène', 'Lauriane', 'Mariam', 'Noëlla', 'Odette', 'Prisca', 'Rachel', 'Sandrine', 'Tania', 'Vanessa', 'Yvette', 'Zulma', 'Aïcha', 'Bénédicte', 'Carine', 'Dorcas', 'Estelle', 'Farida', 'Gisèle', 'Hyacinthe', 'Inès', 'Joëlle', 'Sègla'];
  const LAST = ['ADJAHO', 'AGOSSOU', 'HOUNKPATIN', 'DOSSOU', 'SOSSOU', 'MENSAH', 'TOSSOU', 'GBAGUIDI', 'ZINSOU', 'AHOUANDJINOU', 'HOUNDELE', 'BOKO', 'AGBODJAN', 'LOKOSSOU', 'VIGAN', 'KPADE', 'SEGLA', 'ADJOVI', 'DAGNON', 'KPINDE', 'CODJIA', 'AISSI', 'AMOUSSOU', 'BADOU', 'DJOSSOU', 'EKLOU', 'FANOU', 'HOUNTONDJI', 'KIKI', 'LALEYE', 'MIVEDE', 'OGOUYOMI', 'SODJINOU', 'TOGUIDE', 'YEDEMON', 'GBAGNIDO', 'HOUNGBEDJI', 'AKPONDE', 'COMLAN', 'GBEDANDE'];

  function roundDown5(d) {
    const x = new Date(d);
    x.setSeconds(0, 0);
    x.setMinutes(x.getMinutes() - (x.getMinutes() % 5));
    return x;
  }

  function timeStr(d) { return U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); }

  /** Construit le jeu de données complet (relatif à la date du jour). */
  function buildSeed() {
    const rnd = U.seededRandom(20261201);
    const now = roundDown5(new Date());
    const today = U.todayISO();

    const data = {
      version: CFG.APP_VERSION,
      seedDate: today,
      classes: [],
      users: [],
      courses: [],
      sessions: [],
      attendance: [],
      corrections: [],
      notifications: [],
      qrTokens: {},
      meta: { locationValidated: {}, seq: 0 }
    };

    /* --- Classes --- */
    CLASS_SEED.forEach((c) => data.classes.push(Object.assign({}, c)));

    /* --- Cours --- */
    COURSE_SEED.forEach(([id, name, code, classId, teacher]) => {
      data.courses.push({ id, name, code, classId, teacher });
    });

    /* --- Responsables + administrateur --- */
    const managers = [
      { id: 'usr_mgr1', firstName: 'Yannick', lastName: 'HOUNKPATIN', email: 'responsable@classtrack.bj', password: 'Resp@2026', classId: 'cls_l1info', phone: '+229 97 24 18 06', active: true },
      { id: 'usr_mgr2', firstName: 'Nadège', lastName: 'AGOSSOU', email: 'n.agossou@classtrack.bj', password: 'Resp@2026', classId: 'cls_l2math', phone: '+229 95 40 21 78', active: true },
      { id: 'usr_mgr3', firstName: 'Rodrigue', lastName: 'SOSSOU', email: 'r.sossou@classtrack.bj', password: 'Resp@2026', classId: 'cls_l3gc', phone: '+229 96 12 55 03', active: true },
      { id: 'usr_mgr4', firstName: 'Clarisse', lastName: 'KPADE', email: 'c.kpade@classtrack.bj', password: 'Resp@2026', classId: 'cls_l1droit', phone: '+229 94 88 30 12', active: false }
    ];
    data.users.push({
      id: 'usr_admin', role: 'admin', firstName: 'Florence', lastName: 'DAGNON',
      email: 'admin@classtrack.bj', password: 'Admin@2026', matricule: 'AD-0001',
      phone: '+229 97 01 22 45', classId: null, active: true, createdAt: '2024-09-01T08:00:00'
    });
    managers.forEach((m, i) => {
      data.users.push(Object.assign({
        role: 'manager', matricule: 'RESP-00' + (i + 1), createdAt: '2024-10-0' + (i + 1) + 'T08:00:00'
      }, m));
    });

    /* --- Étudiants --- */
    const classCounts = { cls_l1info: 32, cls_l2math: 26, cls_l3gc: 24, cls_l1droit: 28 };
    const prefixes = { cls_l1info: '23A', cls_l2math: '22A', cls_l3gc: '21A', cls_l1droit: '23B' };
    let lastIdx = 0, firstIdx = 0;

    Object.keys(classCounts).forEach((classId) => {
      for (let i = 0; i < classCounts[classId]; i++) {
        const isDemo = classId === 'cls_l1info' && i === 0;
        let firstName, lastName;
        if (isDemo) {
          firstName = 'Samson'; lastName = 'ADJAHO';
        } else {
          const pool = rnd() > 0.52 ? FIRST_M : FIRST_F;
          firstName = pool[Math.floor(rnd() * pool.length)];
          lastName = LAST[lastIdx % LAST.length];
          lastIdx += 1;
          firstIdx += 1;
        }
        const seq = String(2400 + Math.floor(rnd() * 500) + i * 3).padStart(4, '0');
        data.users.push({
          id: 'usr_stu_' + classId + '_' + i,
          role: 'student',
          firstName,
          lastName,
          email: isDemo ? 'etudiant@classtrack.bj' : (firstName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '') + '.' +
            lastName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 6) + '@etudiant.univ.bj'),
          password: 'Etu@2026',
          matricule: prefixes[classId] + seq,
          classId,
          phone: '+229 9' + Math.floor(2 + rnd() * 7) + ' ' + String(Math.floor(10 + rnd() * 89)) + ' ' + String(Math.floor(10 + rnd() * 89)) + ' ' + String(Math.floor(10 + rnd() * 89)),
          active: true,
          createdAt: '2023-10-01T08:00:00'
        });
      }
    });

    /* --- Séances --- */
    const tolerance = CFG.DEFAULT_TOLERANCE_MIN;
    const limitMin = CFG.DEFAULT_CHECKIN_LIMIT_MIN;

    function addSession(opts) {
      data.sessions.push({
        id: 'ses_' + (data.sessions.length + 1),
        courseId: opts.courseId,
        classId: opts.classId,
        managerId: opts.managerId,
        date: opts.date,
        start: opts.start,
        end: opts.end,
        toleranceMin: tolerance,
        checkinLimitMin: limitMin,
        status: opts.status,
        room: opts.room,
        openedAt: opts.openedAt || null,
        closedAt: opts.closedAt || null,
        createdAt: opts.createdAt || opts.date + 'T07:00:00',
        note: opts.note || ''
      });
      return data.sessions[data.sessions.length - 1];
    }

    function isoDay(offset) { return U.toISODate(U.addDays(now, offset)); }
    function timeAt(offsetMin) { return timeStr(new Date(now.getTime() + offsetMin * 60000)); }

    const coursesByClass = {};
    data.courses.forEach((c) => { (coursesByClass[c.classId] = coursesByClass[c.classId] || []).push(c); });

    const classIds = ['cls_l1info', 'cls_l2math', 'cls_l3gc', 'cls_l1droit'];

    /* Séances passées (clôturées) — 5 jours pour la classe du responsable de démo, 3 pour les autres */
    classIds.forEach((classId, ci) => {
      const pastDays = ci === 0 ? [1, 2, 3, 4, 6] : [1, 2, 4];
      const courses = coursesByClass[classId];
      const managerId = data.classes.find((c) => c.id === classId).managerId;
      pastDays.forEach((d, di) => {
        const slots = [['08:00', '10:00'], ['10:15', '12:15'], ['14:00', '16:00']];
        const count = (ci === 0 && di % 2 === 0) ? 2 : 1;
        for (let s = 0; s < count; s++) {
          const course = courses[(di * 2 + s) % courses.length];
          const [st, en] = slots[(di + s) % slots.length];
          const session = addSession({
            courseId: course.id, classId, managerId, date: isoDay(-d),
            start: st, end: en, status: 'closed',
            openedAt: isoDay(-d) + 'T' + st + ':02:00',
            closedAt: isoDay(-d) + 'T' + en + ':00:00'
          });
          generateFullAttendance(data, session, rnd);
        }
      });
    });

    /* Séance du jour — EN COURS (permet de tester QR + scan + GPS à tout moment) */
    const openStart = timeAt(-5);
    const openEnd = timeAt(115);
    const openSession = addSession({
      courseId: 'crs_alg', classId: 'cls_l1info', managerId: 'usr_mgr1',
      date: today, start: openStart, end: openEnd, status: 'open',
      room: 'Amphithéâtre A',
      openedAt: new Date(now.getTime() - 5 * 60000).toISOString(),
      note: 'Séance de démonstration ouverte automatiquement.'
    });
    generatePartialAttendance(data, openSession, rnd, now);

    /* Autres séances du jour (à venir) */
    addSession({ courseId: 'crs_bdd', classId: 'cls_l1info', managerId: 'usr_mgr1', date: today, start: timeAt(165), end: timeAt(285), status: 'scheduled', room: 'Amphithéâtre A' });
    addSession({ courseId: 'crs_web', classId: 'cls_l1info', managerId: 'usr_mgr1', date: today, start: timeAt(300), end: timeAt(420), status: 'scheduled', room: 'Salle info 2' });
    addSession({ courseId: 'crs_ana', classId: 'cls_l2math', managerId: 'usr_mgr2', date: today, start: timeAt(60), end: timeAt(180), status: 'scheduled', room: 'Salle B12' });
    addSession({ courseId: 'crs_rdm', classId: 'cls_l3gc', managerId: 'usr_mgr3', date: today, start: timeAt(120), end: timeAt(240), status: 'scheduled', room: 'Amphithéâtre C' });
    addSession({ courseId: 'crs_dc', classId: 'cls_l1droit', managerId: 'usr_mgr4', date: today, start: timeAt(90), end: timeAt(210), status: 'scheduled', room: 'Salle D04' });

    /* Séances annulées (exemple) */
    addSession({ courseId: 'crs_topo', classId: 'cls_l3gc', managerId: 'usr_mgr3', date: isoDay(-2), start: '10:15', end: '12:15', status: 'cancelled', room: 'Amphithéâtre C', note: 'Enseignant indisponible' });

    /* Séances à venir (jours suivants) */
    [
      ['crs_mat', 'cls_l1info', 'usr_mgr1', 1, '08:00', '10:00', 'Amphithéâtre A'],
      ['crs_arc', 'cls_l1info', 'usr_mgr1', 2, '10:15', '12:15', 'Amphithéâtre A'],
      ['crs_alg2', 'cls_l2math', 'usr_mgr2', 1, '14:00', '16:00', 'Salle B12'],
      ['crs_ba', 'cls_l3gc', 'usr_mgr3', 1, '08:00', '10:00', 'Amphithéâtre C'],
      ['crs_dci', 'cls_l1droit', 'usr_mgr4', 2, '08:00', '10:00', 'Salle D04'],
      ['crs_eng', 'cls_l1info', 'usr_mgr1', 3, '14:00', '16:00', 'Salle info 2']
    ].forEach(([courseId, classId, managerId, dayOff, st, en, room]) => {
      addSession({ courseId, classId, managerId, date: isoDay(dayOff), start: st, end: en, status: 'scheduled', room });
    });

    /* --- Corrections administratives --- */
    const closedSessions = data.sessions.filter((s) => s.status === 'closed');
    const correctedPool = [];
    closedSessions.slice(0, 12).forEach((s) => {
      const recs = data.attendance.filter((a) => a.sessionId === s.id);
      recs.forEach((r) => { if (r.status === 'absent') correctedPool.push(r); });
    });
    const reasons = [
      'Justificatif médical déposé au secrétariat',
      'Erreur de pointage (téléphone déchargé)',
      'Étudiant présent mais QR Code non scanné',
      'Absence excusée par la direction de classe'
    ];
    correctedPool.slice(0, 5).forEach((r, i) => {
      const prev = r.status;
      r.status = i % 3 === 0 ? 'present' : 'late';
      r.scannedAt = data.sessions.find((s) => s.id === r.sessionId).date + 'T08:05:00';
      r.method = 'manual';
      data.corrections.push({
        id: 'cor_' + (i + 1),
        attendanceId: r.id,
        sessionId: r.sessionId,
        studentId: r.studentId,
        authorId: 'usr_admin',
        previousStatus: prev,
        newStatus: r.status,
        reason: reasons[i % reasons.length],
        createdAt: new Date(now.getTime() - (i + 1) * 26 * 3600000).toISOString()
      });
    });

    /* --- Notifications --- */
    const notif = (userId, type, title, message, minutesAgo, read) => {
      data.notifications.push({
        id: 'ntf_' + (data.notifications.length + 1),
        userId, type, title, message, read: !!read,
        createdAt: new Date(now.getTime() - minutesAgo * 60000).toISOString()
      });
    };

    /* Étudiant de démonstration */
    const demoStudentId = 'usr_stu_cls_l1info_0';
    notif(demoStudentId, 'success', 'Présence confirmée', 'Votre présence au cours de Mathématiques discrètes a été enregistrée à 08 h 04.', 60 * 26, false);
    notif(demoStudentId, 'warning', 'Vous avez été marqué en retard', 'Pointage enregistré à 10 h 32 pour le cours de Bases de données (tolérance : 10 min).', 60 * 50, false);
    notif(demoStudentId, 'session', 'La séance d’Algorithmique vient de commencer', 'Le QR Code est disponible auprès de votre responsable de classe.', 6, false);
    notif(demoStudentId, 'info', 'Nouvelle séance programmée', 'Programmation Web — ' + U.formatDate(isoDay(1), { short: true }) + ' de 08 h 00 à 10 h 00.', 60 * 5, true);
    notif(demoStudentId, 'info', 'Rappel de votre taux de présence', 'Votre taux de présence est de 85 % sur les 30 derniers jours.', 60 * 30, true);

    /* Responsable de démonstration */
    notif('usr_mgr1', 'gps', 'Position GPS validée', 'Vous êtes à 14 m de l’Amphithéâtre A — pointage du responsable accepté.', 8, false);
    notif('usr_mgr1', 'qr', 'QR Code renouvelé', 'Un nouveau jeton a été généré pour la séance d’Algorithmique.', 4, false);
    notif('usr_mgr1', 'session', 'Séance ouverte', 'Algorithmique et structures de données — 32 étudiants attendus.', 7, true);
    notif('usr_mgr1', 'info', 'Prochaine séance', 'Bases de données à ' + timeAt(165) + ' en Amphithéâtre A.', 30, true);

    /* Administrateur */
    notif('usr_admin', 'correction', 'Correction de présence enregistrée', 'Vous avez modifié le statut de Koffi DOSSOU (absent → présent).', 60 * 3, false);
    notif('usr_admin', 'session', 'Nouvelle séance créée', 'Yannick HOUNKPATIN a programmé « Programmation Web ».', 60 * 8, false);
    notif('usr_admin', 'info', 'Compte désactivé', 'Le compte de Clarisse KPADE a été désactivé.', 60 * 26, true);
    notif('usr_admin', 'warning', 'Taux de présence en baisse', 'La Licence 1 Droit passe sous le seuil de 70 % cette semaine.', 60 * 30, true);

    return data;
  }

  /** Présence complète pour une séance clôturée (présents / retards / absents). */
  function generateFullAttendance(data, session, rnd) {
    const students = data.users.filter((u) => u.role === 'student' && u.classId === session.classId);
    const start = U.parseDateTime(session.date, session.start);
    students.forEach((st) => {
      const r = rnd();
      if (r < 0.74) {
        pushAttendance(data, session, st, new Date(start.getTime() + rnd() * 8 * 60000).toISOString(), 'present', 'qr');
      } else if (r < 0.88) {
        const minutes = session.toleranceMin + 1 + rnd() * (session.checkinLimitMin - session.toleranceMin - 10);
        pushAttendance(data, session, st, new Date(start.getTime() + minutes * 60000).toISOString(), 'late', 'qr');
      } else {
        pushAttendance(data, session, st, null, 'absent', 'system');
      }
    });
  }

  /** Présence partielle pour une séance en cours. */
  function generatePartialAttendance(data, session, rnd, now) {
    const students = data.users.filter((u) => u.role === 'student' && u.classId === session.classId);
    const start = U.parseDateTime(session.date, session.start);
    const elapsed = Math.max(1, U.minutesBetween(start, now));
    let count = 0;
    students.forEach((st) => {
      if (count >= 11) return;
      if (rnd() > 0.42) return;
      const minuteOffset = Math.min(elapsed - 1, Math.floor(rnd() * elapsed));
      const when = new Date(start.getTime() + minuteOffset * 60000);
      const status = minuteOffset <= session.toleranceMin ? 'present' : 'late';
      pushAttendance(data, session, st, when.toISOString(), status, 'qr');
      count += 1;
    });
  }

  function pushAttendance(data, session, student, scannedAt, status, method) {
    data.attendance.push({
      id: 'att_' + (data.attendance.length + 1),
      sessionId: session.id,
      studentId: student.id,
      scannedAt,
      status,
      method: method || 'qr',
      createdAt: scannedAt || session.date + 'T' + session.end + ':00:00'
    });
  }

  /* ==================================================================
     2. ACCÈS AUX DONNÉES (jointures)
     ================================================================== */
  function load() {
    if (db) return db;
    const stored = U.storageGet(DB_KEY, null);
    if (stored && stored.version === CFG.APP_VERSION && stored.seedDate === U.todayISO()) {
      db = stored;
    } else {
      db = buildSeed();
      save();
    }
    return db;
  }

  function reset() {
    db = buildSeed();
    save();
    return clone(db);
  }

  const byId = (list, id) => list.find((x) => x.id === id);

  function publicUser(u) {
    if (!u) return null;
    const c = u.classId ? byId(load().classes, u.classId) : null;
    return {
      id: u.id, role: u.role, firstName: u.firstName, lastName: u.lastName,
      email: u.email, matricule: u.matricule || null, phone: u.phone || null,
      classId: u.classId || null, className: c ? c.name : null, classCode: c ? c.code : null,
      active: u.active !== false, createdAt: u.createdAt
    };
  }

  function decorateSession(s) {
    const d = load();
    const course = byId(d.courses, s.courseId);
    const cls = byId(d.classes, s.classId);
    const manager = byId(d.users, s.managerId);
    const recs = d.attendance.filter((a) => a.sessionId === s.id);
    const counts = U.countStatuses(recs);
    return Object.assign({}, s, {
      courseName: course ? course.name : '—',
      courseCode: course ? course.code : '',
      teacher: course ? course.teacher : '',
      className: cls ? cls.name : '—',
      classCode: cls ? cls.code : '',
      manager: manager ? publicUser(manager) : null,
      managerName: manager ? U.fullName(manager) : 'Non affecté',
      scanned: recs.filter((r) => r.scannedAt).length,
      present: counts.present,
      late: counts.late,
      absent: counts.absent,
      attendanceRate: counts.rate
    });
  }

  function decorateAttendance(r) {
    const d = load();
    const session = byId(d.sessions, r.sessionId);
    const student = byId(d.users, r.studentId);
    const course = session ? byId(d.courses, session.courseId) : null;
    const cls = session ? byId(d.classes, session.classId) : null;
    return Object.assign({}, r, {
      student: publicUser(student),
      session: session ? Object.assign({}, session, { courseName: course ? course.name : '', className: cls ? cls.name : '' }) : null
    });
  }

  function decorateCorrection(c) {
    const d = load();
    const student = byId(d.users, c.studentId);
    const author = byId(d.users, c.authorId);
    const session = byId(d.sessions, c.sessionId);
    const course = session ? byId(d.courses, session.courseId) : null;
    return Object.assign({}, c, {
      studentName: student ? U.fullName(student) : '—',
      studentMatricule: student ? student.matricule : '',
      authorName: author ? U.fullName(author) : '—',
      courseName: course ? course.name : '—',
      sessionDate: session ? session.date : '',
      sessionStart: session ? session.start : ''
    });
  }

  /* ==================================================================
     3. RÈGLES DE GESTION DES PRÉSENCES (simulation)
     ------------------------------------------------------------------
     Début 08:00 · Fin 13:00 · Tolérance 10 min · Limite de pointage +120 min
       - scan entre 08:00 et 08:10 inclus  -> PRESENT
       - scan après 08:10 et avant 10:00    -> RETARD
       - aucun scan à 10:00                 -> ABSENT
       - scan après clôture                 -> REFUSE
     ================================================================== */
  function computeStatus(session, when) {
    const start = U.parseDateTime(session.date, session.start);
    const toleranceEnd = U.addMinutes(start, session.toleranceMin);
    const limit = U.addMinutes(start, session.checkinLimitMin);
    const t = when || new Date();
    if (t.getTime() > limit.getTime()) return { status: 'absent', refused: true, reason: 'over-limit' };
    if (t.getTime() <= toleranceEnd.getTime()) return { status: 'present', refused: false, reason: 'on-time' };
    return { status: 'late', refused: false, reason: 'late' };
  }

  function statusRuleLabel(session) {
    const start = U.parseDateTime(session.date, session.start);
    const toleranceEnd = U.addMinutes(start, session.toleranceMin);
    const limit = U.addMinutes(start, session.checkinLimitMin);
    return {
      start: U.formatTime(start),
      toleranceEnd: U.formatTime(toleranceEnd),
      limit: U.formatTime(limit),
      end: U.formatTime(U.parseDateTime(session.date, session.end))
    };
  }

  /* ==================================================================
     4. JETONS QR (fictifs)
     ================================================================== */
  function makeToken(sessionId) {
    const d = load();
    d.meta.seq = (d.meta.seq || 0) + 1;
    const seq = d.meta.seq;
    const issuedAt = Date.now();
    const token = 'DEMO-CT2|' + sessionId + '|' + seq + '|' + issuedAt + '|' +
      Math.random().toString(36).slice(2, 8).toUpperCase();
    const entry = {
      token, sessionId, seq, issuedAt,
      expiresAt: issuedAt + CFG.QR_ROTATION_SECONDS * 1000,
      demo: true
    };
    d.qrTokens[sessionId] = entry;
    save();
    return clone(entry);
  }

  function parseToken(token) {
    if (!token) return null;
    const parts = String(token).trim().split('|');
    if (parts.length < 5 || parts[0] !== 'DEMO-CT2') return null;
    return { sessionId: parts[1], seq: parseInt(parts[2], 10), issuedAt: parseInt(parts[3], 10), rand: parts[4] };
  }

  /* ==================================================================
     5. NOTIFICATIONS INTERNES
     ================================================================== */
  function notify(userId, type, title, message) {
    const d = load();
    d.notifications.unshift({
      id: U.uid('ntf'), userId, type, title, message, read: false,
      createdAt: new Date().toISOString()
    });
    save();
  }

  /* ==================================================================
     6. SIMULATION DES POINTAGES EN DIRECT
     ================================================================== */
  const simTimers = {};
  function startSimulation(sessionId, intervalMs) {
    stopSimulation(sessionId);
    const tick = () => {
      const d = load();
      const session = byId(d.sessions, sessionId);
      if (!session || session.status !== 'open') { stopSimulation(sessionId); return; }
      const scanned = new Set(d.attendance.filter((a) => a.sessionId === sessionId).map((a) => a.studentId));
      const candidates = d.users.filter((u) => u.role === 'student' && u.classId === session.classId && !scanned.has(u.id));
      if (!candidates.length) { stopSimulation(sessionId); return; }
      const student = candidates[Math.floor(Math.random() * candidates.length)];
      const result = computeStatus(session, new Date());
      const record = {
        id: U.uid('att'), sessionId, studentId: student.id,
        scannedAt: new Date().toISOString(), status: result.status,
        method: 'qr', createdAt: new Date().toISOString()
      };
      d.attendance.push(record);
      save();
      CT.store.emit('attendance:new', { sessionId, record: decorateAttendance(record) });
      CT.store.emit('data:change', { entity: 'attendance' });
      if (result.status === 'absent') stopSimulation(sessionId);
    };
    simTimers[sessionId] = setInterval(tick, intervalMs || 5200);
    setTimeout(tick, 900);
    return function stop() { stopSimulation(sessionId); };
  }
  function stopSimulation(sessionId) {
    if (simTimers[sessionId]) { clearInterval(simTimers[sessionId]); delete simTimers[sessionId]; }
  }
  function stopAllSimulations() { Object.keys(simTimers).forEach(stopSimulation); }

  /* ==================================================================
     7. BACKEND SIMULÉ — même contrat que l'API PHP
     ================================================================== */
  const api = {};

  /* ---------- Authentification ---------- */
  api.login = async function (email, password) {
    await latency(220);
    const d = load();
    const user = d.users.find((u) => u.email.toLowerCase() === String(email || '').trim().toLowerCase());
    if (!user || user.password !== password) {
      throw new ApiError('INVALID_CREDENTIALS', 'Email ou mot de passe incorrect.', 401);
    }
    if (user.active === false) {
      throw new ApiError('ACCOUNT_DISABLED', 'Ce compte a été désactivé. Contactez l’administration.', 403);
    }
    return {
      token: 'demo-token.' + user.id + '.' + Date.now().toString(36),
      user: publicUser(user),
      mode: 'demo'
    };
  };

  api.logout = async function () {
    await latency(80);
    stopAllSimulations();
    return { ok: true };
  };

  api.getCurrentUser = async function () {
    await latency(90);
    const token = CT.store.getToken();
    const stored = CT.store.getStoredUser();
    if (!token || !stored) return null;
    const fresh = byId(load().users, stored.id);
    return fresh ? publicUser(fresh) : null;
  };

  /* ---------- Tableaux de bord ---------- */
  api.getDashboard = async function () {
    await latency();
    const user = CT.store.getUser();
    if (!user) throw new ApiError('UNAUTHENTICATED', 'Session expirée.', 401);
    if (user.role === CT.ROLES.ADMIN) return adminDashboard();
    if (user.role === CT.ROLES.MANAGER) return managerDashboard(user);
    return studentDashboard(user);
  };

  function sessionStats(list) {
    const recs = load().attendance.filter((a) => list.some((s) => s.id === a.sessionId));
    return U.countStatuses(recs);
  }

  function adminDashboard() {
    const d = load();
    const students = d.users.filter((u) => u.role === 'student');
    const managers = d.users.filter((u) => u.role === 'manager');
    const sessions = d.sessions.filter((s) => s.status !== 'cancelled');
    const counts = U.countStatuses(d.attendance);

    /* Derniers 7 jours */
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = U.toISODate(U.addDays(new Date(), -i));
      const recs = d.attendance.filter((a) => {
        const s = byId(d.sessions, a.sessionId);
        return s && s.date === date;
      });
      const c = U.countStatuses(recs);
      days.push({
        label: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][new Date(date + 'T12:00:00').getDay()],
        date,
        present: c.present, late: c.late, absent: c.absent, total: c.total,
        rate: c.rate
      });
    }

    const topClasses = d.classes.map((cl) => {
      const clsSessions = d.sessions.filter((s) => s.classId === cl.id && s.status !== 'cancelled');
      const c = U.countStatuses(d.attendance.filter((a) => clsSessions.some((s) => s.id === a.sessionId)));
      return {
        id: cl.id,
        name: cl.name,
        code: cl.code,
        students: students.filter((s) => s.classId === cl.id).length,
        rate: c.rate,
        present: c.present,
        late: c.late,
        absent: c.absent,
        total: c.total
      };
    }).sort((a, b) => b.rate - a.rate);

    const recentSessions = U.sortBy(sessions.filter((s) => s.status !== 'cancelled'), (s) => U.parseDateTime(s.date, s.start).getTime(), true)
      .slice(0, 6).map(decorateSession);

    const todaySessions = sessions.filter((s) => s.date === U.todayISO());

    return {
      kpis: {
        students: students.length,
        classes: d.classes.length,
        managers: managers.length,
        sessions: sessions.length,
        activeManagers: managers.filter((m) => m.active !== false).length,
        attendanceRate: counts.rate,
        presents: counts.present,
        absences: counts.absent,
        lates: counts.late,
        totalRecords: counts.total,
        openSessions: sessions.filter((s) => s.status === 'open').length,
        todaySessions: todaySessions.length
      },
      weekly: days,
      breakdown: { present: counts.present, late: counts.late, absent: counts.absent },
      topClasses,
      recentSessions,
      recentCorrections: U.sortBy(d.corrections, (c) => c.createdAt, true).slice(0, 5).map(decorateCorrection),
      rateTrend: days.length > 1 ? days[days.length - 1].rate - days[0].rate : 0
    };
  }

  function managerDashboard(user) {
    const d = load();
    const cls = byId(d.classes, user.classId);
    const today = U.todayISO();
    const mySessions = d.sessions.filter((s) => s.managerId === user.id || (cls && s.classId === cls.id));
    const todaySessions = mySessions.filter((s) => s.date === today);
    const now = Date.now();
    const nextSession = U.sortBy(
      mySessions.filter((s) => s.status === 'scheduled' && U.parseDateTime(s.date, s.start).getTime() > now),
      (s) => U.parseDateTime(s.date, s.start).getTime()
    )[0];

    const todayIds = todaySessions.map((s) => s.id);
    const todayRecords = d.attendance.filter((a) => todayIds.includes(a.sessionId));
    const todayCounts = U.countStatuses(todayRecords);

    const students = d.users.filter((u) => u.role === 'student' && u.classId === user.classId);
    const openSession = mySessions.find((s) => s.status === 'open') || null;

    const recentScans = U.sortBy(
      d.attendance.filter((a) => a.scannedAt && mySessions.some((s) => s.id === a.sessionId)),
      (a) => a.scannedAt, true
    ).slice(0, 8).map(decorateAttendance);

    return {
      manager: user,
      class: cls ? Object.assign({}, cls, { studentCount: students.length }) : null,
      kpis: {
        students: students.length,
        sessions: mySessions.length,
        todaySessions: todaySessions.length,
        presents: todayCounts.present,
        lates: todayCounts.late,
        absents: todayCounts.absent,
        scannedToday: todayRecords.filter((r) => r.scannedAt).length,
        rate: todayCounts.rate
      },
      todaySessions: U.sortBy(todaySessions, (s) => U.parseDateTime(s.date, s.start).getTime()).map(decorateSession),
      nextSession: nextSession ? decorateSession(nextSession) : null,
      openSession: openSession ? decorateSession(openSession) : null,
      locationValidated: !!(d.meta.locationValidated && Object.keys(d.meta.locationValidated).some((k) => d.meta.locationValidated[k].valid)),
      recentScans,
      rules: openSession ? statusRuleLabel(openSession) : null
    };
  }

  function studentDashboard(user) {
    const d = load();
    const cls = byId(d.classes, user.classId);
    const today = U.todayISO();
    const myRecords = d.attendance.filter((a) => a.studentId === user.id);
    const counts = U.countStatuses(myRecords);
    const classSessions = d.sessions.filter((s) => s.classId === user.classId && s.status !== 'cancelled');
    const todaySessions = classSessions.filter((s) => s.date === today);
    const now = Date.now();
    const nextSession = U.sortBy(
      classSessions.filter((s) => s.status === 'scheduled' && U.parseDateTime(s.date, s.start).getTime() > now),
      (s) => U.parseDateTime(s.date, s.start).getTime()
    )[0];
    const openSession = classSessions.find((s) => s.status === 'open') || null;

    /* Statistiques par cours */
    const byCourse = {};
    myRecords.forEach((r) => {
      const s = byId(d.sessions, r.sessionId);
      if (!s) return;
      const key = s.courseId;
      byCourse[key] = byCourse[key] || { courseId: key, name: (byId(d.courses, key) || {}).name || '—', present: 0, late: 0, absent: 0, total: 0 };
      byCourse[key][r.status] += 1;
      byCourse[key].total += 1;
    });
    const courseStats = Object.values(byCourse).map((c) => Object.assign(c, {
      rate: c.total ? Math.round(((c.present + c.late) / c.total) * 100) : 0
    })).sort((a, b) => b.total - a.total);

    return {
      student: user,
      class: cls,
      kpis: {
        sessions: myRecords.length,
        presents: counts.present,
        lates: counts.late,
        absents: counts.absent,
        rate: counts.rate,
        totalSessions: classSessions.length
      },
      todaySessions: U.sortBy(todaySessions, (s) => U.parseDateTime(s.date, s.start).getTime()).map(decorateSession),
      openSession: openSession ? decorateSession(openSession) : null,
      nextSession: nextSession ? decorateSession(nextSession) : null,
      recentHistory: U.sortBy(myRecords.filter((r) => r.scannedAt || r.status === 'absent'), (r) => r.scannedAt || r.createdAt, true).slice(0, 6).map(decorateAttendance),
      courseStats,
      breakdown: { present: counts.present, late: counts.late, absent: counts.absent }
    };
  }

  /* ---------- Classes ---------- */
  api.getClasses = async function () {
    await latency();
    const d = load();
    return d.classes.map((c) => {
      const students = d.users.filter((u) => u.role === 'student' && u.classId === c.id);
      const sessions = d.sessions.filter((s) => s.classId === c.id && s.status !== 'cancelled');
      const counts = U.countStatuses(d.attendance.filter((a) => sessions.some((s) => s.id === a.sessionId)));
      const manager = byId(d.users, c.managerId);
      return Object.assign({}, c, {
        studentCount: students.length,
        managerCount: d.users.filter((u) => u.role === 'manager' && u.classId === c.id).length,
        sessionCount: sessions.length,
        attendanceRate: counts.rate,
        managerName: manager ? U.fullName(manager) : 'Non affecté'
      });
    });
  };

  api.createClass = async function (data) {
    await latency();
    const d = load();
    if (!data.name) throw new ApiError('VALIDATION', 'Le nom de la classe est obligatoire.', 422);
    const cls = {
      id: U.uid('cls'),
      name: data.name,
      code: data.code || '',
      level: data.level || '',
      room: data.room || '',
      capacity: Number(data.capacity) || null,
      lat: data.lat != null && data.lat !== '' ? Number(data.lat) : null,
      lng: data.lng != null && data.lng !== '' ? Number(data.lng) : null,
      radius: Number(data.radius) || 50,
      managerId: data.managerId || null,
      createdAt: new Date().toISOString()
    };
    d.classes.push(cls);
    save();
    CT.store.emit('data:change', { entity: 'classes' });
    return clone(cls);
  };

  api.updateClass = async function (id, data) {
    await latency();
    const d = load();
    const cls = byId(d.classes, id);
    if (!cls) throw new ApiError('NOT_FOUND', 'Classe introuvable.', 404);
    ['name', 'code', 'level', 'room', 'capacity', 'lat', 'lng', 'radius', 'managerId'].forEach((k) => {
      if (data[k] !== undefined) cls[k] = data[k] === '' ? null : data[k];
    });
    if (data.radius != null) cls.radius = Number(data.radius) || cls.radius;
    if (data.lat !== undefined && data.lat !== null && data.lat !== '') cls.lat = Number(data.lat);
    if (data.lng !== undefined && data.lng !== null && data.lng !== '') cls.lng = Number(data.lng);
    save();
    CT.store.emit('data:change', { entity: 'classes' });
    return clone(cls);
  };

  api.deleteClass = async function (id) {
    await latency();
    const d = load();
    const idx = d.classes.findIndex((c) => c.id === id);
    if (idx < 0) throw new ApiError('NOT_FOUND', 'Classe introuvable.', 404);
    const students = d.users.filter((u) => u.classId === id).length;
    if (students > 0) {
      throw new ApiError('CLASS_NOT_EMPTY', 'Impossible : ' + students + ' compte(s) sont encore rattaché(s) à cette classe.', 409);
    }
    d.classes.splice(idx, 1);
    save();
    CT.store.emit('data:change', { entity: 'classes' });
    return { ok: true };
  };

  api.getClassStudents = async function (classId) {
    await latency();
    const d = load();
    return d.users.filter((u) => u.role === 'student' && u.classId === classId)
      .sort((a, b) => a.lastName.localeCompare(b.lastName))
      .map((u) => Object.assign(publicUser(u), {
        attendanceRate: U.countStatuses(d.attendance.filter((a) => a.studentId === u.id)).rate
      }));
  };

  /* ---------- Utilisateurs ---------- */
  function filterUsers(filters) {
    const d = load();
    const f = filters || {};
    const q = (f.search || '').trim().toLowerCase();
    return d.users.filter((u) => {
      if (f.role && u.role !== f.role) return false;
      if (f.classId && u.classId !== f.classId) return false;
      const activeFilter = f.active || f.status;
      if (activeFilter === 'active' && u.active === false) return false;
      if (activeFilter === 'inactive' && u.active !== false) return false;
      if (q) {
        const hay = (u.firstName + ' ' + u.lastName + ' ' + u.email + ' ' + (u.matricule || '')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  api.getStudents = async function (filters) {
    await latency();
    const d = load();
    return filterUsers(Object.assign({ role: 'student' }, filters || {})).map((u) => {
      const cls = byId(d.classes, u.classId);
      const counts = U.countStatuses(d.attendance.filter((a) => a.studentId === u.id));
      return Object.assign(publicUser(u), {
        attendanceRate: counts.rate, presents: counts.present, lates: counts.late, absents: counts.absent
      }, { className: cls ? cls.name : '—' });
    });
  };

  api.getUsers = async function (filters) {
    await latency();
    const d = load();
    return filterUsers(filters || {}).map((u) => {
      const cls = u.classId ? byId(d.classes, u.classId) : null;
      return Object.assign(publicUser(u), {
        className: cls ? cls.name : '—',
        attendanceRate: u.role === 'student' ? U.countStatuses(d.attendance.filter((a) => a.studentId === u.id)).rate : null
      });
    });
  };

  api.createStudent = async function (data) {
    await latency();
    return createUser(Object.assign({}, data, { role: 'student' }));
  };

  api.createManager = async function (data) {
    await latency();
    return createUser(Object.assign({}, data, { role: 'manager' }));
  };

  function createUser(data) {
    const d = load();
    if (!data.firstName || !data.lastName) throw new ApiError('VALIDATION', 'Le nom et le prénom sont obligatoires.', 422);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || '')) throw new ApiError('VALIDATION', 'Adresse email invalide.', 422);
    if (d.users.some((u) => u.email.toLowerCase() === data.email.toLowerCase())) {
      throw new ApiError('EMAIL_TAKEN', 'Un compte existe déjà avec cet email.', 409);
    }
    const user = {
      id: U.uid('usr'),
      role: data.role,
      firstName: data.firstName,
      lastName: (data.lastName || '').toUpperCase(),
      email: data.email,
      password: data.password || 'Classtrack@2026',
      matricule: data.matricule || (data.role === 'student' ? '24A' + String(1000 + Math.floor(Math.random() * 8999)) : 'RESP-' + String(10 + d.users.filter((u) => u.role === 'manager').length)),
      phone: data.phone || '',
      classId: data.classId || null,
      active: true,
      createdAt: new Date().toISOString()
    };
    d.users.push(user);
    save();
    CT.store.emit('data:change', { entity: 'users' });
    return publicUser(user);
  }

  api.updateStudent = async function (id, data) { return updateUser(id, data); };
  api.updateUser = async function (id, data) { return updateUser(id, data); };

  async function updateUser(id, data) {
    await latency();
    const d = load();
    const user = byId(d.users, id);
    if (!user) throw new ApiError('NOT_FOUND', 'Utilisateur introuvable.', 404);
    ['firstName', 'lastName', 'email', 'phone', 'matricule', 'classId'].forEach((k) => {
      if (data[k] !== undefined) user[k] = data[k] === '' ? null : data[k];
    });
    if (data.lastName) user.lastName = String(data.lastName).toUpperCase();
    save();
    CT.store.emit('data:change', { entity: 'users' });
    return publicUser(user);
  }

  api.deleteStudent = async function (id) {
    await latency();
    const d = load();
    const idx = d.users.findIndex((u) => u.id === id);
    if (idx < 0) throw new ApiError('NOT_FOUND', 'Utilisateur introuvable.', 404);
    d.users.splice(idx, 1);
    d.attendance = d.attendance.filter((a) => a.studentId !== id);
    save();
    CT.store.emit('data:change', { entity: 'users' });
    return { ok: true };
  };

  api.setUserActive = async function (id, active) {
    await latency();
    const d = load();
    const user = byId(d.users, id);
    if (!user) throw new ApiError('NOT_FOUND', 'Utilisateur introuvable.', 404);
    user.active = !!active;
    save();
    CT.store.emit('data:change', { entity: 'users' });
    return publicUser(user);
  };

  /* ---------- Cours ---------- */
  api.getCourses = async function (filters) {
    await latency();
    const d = load();
    return d.courses
      .filter((c) => !filters || !filters.classId || c.classId === filters.classId)
      .map((c) => Object.assign({}, c, { className: (byId(d.classes, c.classId) || {}).name || '' }));
  };

  /* ---------- Séances ---------- */
  api.getSessions = async function (filters) {
    await latency();
    const d = load();
    const f = filters || {};
    const user = CT.store.getUser();
    let list = d.sessions.slice();
    if (f.managerId) list = list.filter((s) => s.managerId === f.managerId);
    if (f.scope === 'mine' && user && user.role === CT.ROLES.MANAGER) {
      list = list.filter((s) => s.managerId === user.id || s.classId === user.classId);
    }
    if (f.scope === 'class' && user && user.classId) list = list.filter((s) => s.classId === user.classId);
    if (f.classId) list = list.filter((s) => s.classId === f.classId);
    if (f.status) list = list.filter((s) => s.status === f.status);
    if (f.date) list = list.filter((s) => s.date === f.date);
    if (f.from) list = list.filter((s) => s.date >= f.from);
    if (f.to) list = list.filter((s) => s.date <= f.to);
    return U.sortBy(list, (s) => U.parseDateTime(s.date, s.start).getTime(), !f.asc).map(decorateSession);
  };

  api.getSession = async function (id) {
    await latency();
    const d = load();
    const s = byId(d.sessions, id);
    if (!s) throw new ApiError('NOT_FOUND', 'Séance introuvable.', 404);
    return decorateSession(s);
  };

  api.createSession = async function (data) {
    await latency();
    const d = load();
    const user = CT.store.getUser();
    if (!data.courseId) throw new ApiError('VALIDATION', 'Le cours est obligatoire.', 422);
    if (!data.date) throw new ApiError('VALIDATION', 'La date est obligatoire.', 422);
    if (!data.start || !data.end) throw new ApiError('VALIDATION', 'Les heures de début et de fin sont obligatoires.', 422);
    if (data.end <= data.start) throw new ApiError('VALIDATION', 'L’heure de fin doit être postérieure à l’heure de début.', 422);
    const course = byId(d.courses, data.courseId);
    if (!course) throw new ApiError('NOT_FOUND', 'Cours introuvable.', 404);
    const session = {
      id: U.uid('ses'),
      courseId: course.id,
      classId: course.classId,
      managerId: user.role === CT.ROLES.MANAGER ? user.id : (data.managerId || (byId(d.classes, course.classId) || {}).managerId || user.id),
      date: data.date,
      start: data.start,
      end: data.end,
      toleranceMin: Number(data.toleranceMin) || CFG.DEFAULT_TOLERANCE_MIN,
      checkinLimitMin: Number(data.checkinLimitMin) || CFG.DEFAULT_CHECKIN_LIMIT_MIN,
      status: CT.SESSION.SCHEDULED,
      room: data.room || (byId(d.classes, course.classId) || {}).room || '',
      openedAt: null,
      closedAt: null,
      createdAt: new Date().toISOString(),
      note: data.note || ''
    };
    d.sessions.push(session);
    save();
    CT.store.emit('data:change', { entity: 'sessions' });
    notify('usr_admin', 'session', 'Nouvelle séance créée', U.fullName(user) + ' a programmé « ' + course.name + ' » le ' + U.formatDate(session.date) + '.');
    return decorateSession(session);
  };

  api.openSession = async function (id) {
    await latency();
    const d = load();
    const s = byId(d.sessions, id);
    if (!s) throw new ApiError('NOT_FOUND', 'Séance introuvable.', 404);
    if (s.status === CT.SESSION.CLOSED) throw new ApiError('INVALID_STATE', 'Cette séance est déjà clôturée.', 409);
    if (s.status === CT.SESSION.CANCELLED) throw new ApiError('INVALID_STATE', 'Une séance annulée ne peut pas être ouverte.', 409);
    s.status = CT.SESSION.OPEN;
    s.openedAt = new Date().toISOString();
    save();
    CT.store.emit('data:change', { entity: 'sessions' });
    CT.store.emit('session:open', { sessionId: id });
    d.users.filter((u) => u.role === 'student' && u.classId === s.classId).forEach((st) => {
      notify(st.id, 'session', 'La séance de ' + ((byId(d.courses, s.courseId) || {}).name || 'cours') + ' vient de commencer',
        'Le QR Code de présence est disponible auprès de votre responsable de classe.');
    });
    return decorateSession(s);
  };

  api.closeSession = async function (id) {
    await latency();
    const d = load();
    const s = byId(d.sessions, id);
    if (!s) throw new ApiError('NOT_FOUND', 'Séance introuvable.', 404);
    if (s.status === CT.SESSION.CLOSED) throw new ApiError('INVALID_STATE', 'Cette séance est déjà clôturée.', 409);
    s.status = CT.SESSION.CLOSED;
    s.closedAt = new Date().toISOString();
    /* Règle : tout étudiant sans pointage à la clôture est marqué ABSENT */
    d.users.filter((u) => u.role === 'student' && u.classId === s.classId).forEach((st) => {
      const exists = d.attendance.some((a) => a.sessionId === s.id && a.studentId === st.id);
      if (!exists) {
        pushAttendance(d, s, st, null, 'absent', 'system');
      }
    });
    save();
    stopSimulation(id);
    CT.store.emit('data:change', { entity: 'sessions' });
    CT.store.emit('session:closed', { sessionId: id });
    return decorateSession(s);
  };

  api.cancelSession = async function (id, reason) {
    await latency();
    const d = load();
    const s = byId(d.sessions, id);
    if (!s) throw new ApiError('NOT_FOUND', 'Séance introuvable.', 404);
    if (s.status === CT.SESSION.CLOSED) throw new ApiError('INVALID_STATE', 'Impossible d’annuler une séance clôturée.', 409);
    s.status = CT.SESSION.CANCELLED;
    s.note = reason || s.note;
    save();
    stopSimulation(id);
    CT.store.emit('data:change', { entity: 'sessions' });
    return decorateSession(s);
  };

  /* ---------- Présences ---------- */
  api.getAttendance = async function (sessionId) {
    await latency();
    const d = load();
    const s = byId(d.sessions, sessionId);
    if (!s) throw new ApiError('NOT_FOUND', 'Séance introuvable.', 404);
    const records = d.attendance.filter((a) => a.sessionId === sessionId)
      .sort((a, b) => String(a.scannedAt || '').localeCompare(String(b.scannedAt || '')))
      .map(decorateAttendance);
    const students = d.users.filter((u) => u.role === 'student' && u.classId === s.classId);
    return {
      session: decorateSession(s),
      records,
      stats: U.countStatuses(records),
      expected: students.length,
      pending: students.filter((st) => !records.some((r) => r.studentId === st.id)).length
    };
  };

  api.getMyAttendance = async function (filters) {
    await latency();
    const d = load();
    const user = CT.store.getUser();
    if (!user) throw new ApiError('UNAUTHENTICATED', 'Session expirée.', 401);
    const f = filters || {};
    let recs = d.attendance.filter((a) => a.studentId === user.id);
    if (f.status && f.status !== 'all') recs = recs.filter((a) => a.status === f.status);
    if (f.from) recs = recs.filter((a) => {
      const s = byId(d.sessions, a.sessionId);
      return s && s.date >= f.from;
    });
    if (f.to) recs = recs.filter((a) => {
      const s = byId(d.sessions, a.sessionId);
      return s && s.date <= f.to;
    });
    if (f.courseId && f.courseId !== 'all') recs = recs.filter((a) => {
      const s = byId(d.sessions, a.sessionId);
      return s && s.courseId === f.courseId;
    });
    const decorated = recs.map(decorateAttendance);
    decorated.sort((a, b) => {
      const da = a.session ? a.session.date + ' ' + a.session.start : '';
      const dbb = b.session ? b.session.date + ' ' + b.session.start : '';
      return dbb.localeCompare(da);
    });
    return { records: decorated, stats: U.countStatuses(recs) };
  };

  /* ---------- Géolocalisation du responsable ---------- */
  api.validateManagerLocation = async function (payload) {
    await latency(180);
    const d = load();
    const user = CT.store.getUser();
    const p = payload || {};
    if (!user || user.role !== CT.ROLES.MANAGER) {
      throw new ApiError('FORBIDDEN', 'Seul un responsable de classe peut valider sa position.', 403);
    }
    const cls = byId(d.classes, user.classId);
    if (!cls || cls.lat == null || cls.lng == null) {
      return { valid: false, state: 'unavailable', message: 'Coordonnées GPS de la salle non définies. Contactez l’administrateur.', distance: null, accuracy: p.accuracy || null, radius: cls ? cls.radius : null };
    }
    if (p.lat == null || p.lng == null || isNaN(p.lat) || isNaN(p.lng)) {
      return { valid: false, state: 'denied', message: 'Géolocalisation refusée ou indisponible.', distance: null, accuracy: p.accuracy || null, radius: cls.radius };
    }
    const distance = U.haversine(Number(p.lat), Number(p.lng), cls.lat, cls.lng);
    const accuracy = p.accuracy != null ? Number(p.accuracy) : null;
    let state = 'valid';
    let message = 'Position validée : vous êtes dans la zone autorisée.';
    if (accuracy != null && accuracy > CFG.GPS_MIN_ACCURACY_M) {
      state = 'accuracy';
      message = 'Précision GPS insuffisante (' + Math.round(accuracy) + ' m). Essayez à l’extérieur ou près d’une fenêtre.';
    } else if (distance > cls.radius) {
      state = 'out';
      message = 'Vous êtes hors de la zone autorisée (' + distance + ' m pour un rayon de ' + cls.radius + ' m).';
    }
    const result = {
      valid: state === 'valid',
      state,
      message,
      distance,
      accuracy,
      radius: cls.radius,
      room: cls.room,
      className: cls.name,
      lat: Number(p.lat),
      lng: Number(p.lng),
      refLat: cls.lat,
      refLng: cls.lng,
      sessionId: p.sessionId || null,
      checkedAt: new Date().toISOString(),
      indicativeOnly: true
    };
    if (state === 'valid' && p.sessionId) {
      d.meta.locationValidated = d.meta.locationValidated || {};
      d.meta.locationValidated[p.sessionId] = { valid: true, at: result.checkedAt, distance };
      save();
    }
    if (state === 'valid') {
      notify(user.id, 'gps', 'Position GPS validée', 'Vous êtes à ' + distance + ' m de ' + (cls.room || cls.name) + '.');
    } else {
      notify(user.id, 'gps', 'Position GPS non validée', message);
    }
    CT.store.emit('data:change', { entity: 'location' });
    return result;
  };

  /* ---------- QR Code ---------- */
  api.generateQrToken = async function (sessionId) {
    await latency(140);
    const d = load();
    const s = byId(d.sessions, sessionId);
    if (!s) throw new ApiError('NOT_FOUND', 'Séance introuvable.', 404);
    if (s.status !== CT.SESSION.OPEN) {
      throw new ApiError('SESSION_NOT_OPEN', 'La séance doit être ouverte pour générer un QR Code.', 409);
    }
    const validation = (d.meta.locationValidated || {})[sessionId];
    if (!validation || !validation.valid) {
      throw new ApiError('LOCATION_REQUIRED', 'Votre présence GPS doit être validée avant de générer le QR Code.', 403);
    }
    const token = makeToken(sessionId);
    notify(s.managerId, 'qr', 'QR Code renouvelé', 'Nouveau jeton de démonstration généré (n° ' + token.seq + ').');
    return token;
  };

  /**
   * DÉMONSTRATION UNIQUEMENT : génère un jeton fictif sans passer par la
   * validation GPS du responsable, afin de permettre le test du scanner
   * étudiant sur un seul appareil. N'existe pas dans l'API PHP.
   */
  api.demoQrToken = async function (sessionId) {
    await latency(80);
    const d = load();
    const s = byId(d.sessions, sessionId);
    if (!s) throw new ApiError('NOT_FOUND', 'Séance introuvable.', 404);
    if (s.status !== CT.SESSION.OPEN) {
      throw new ApiError('SESSION_NOT_OPEN', 'Aucune séance ouverte : impossible de simuler un scan.', 409);
    }
    return makeToken(sessionId);
  };

  api.getActiveQrToken = async function (sessionId) {
    await latency(60);
    const d = load();
    const t = d.qrTokens[sessionId];
    if (!t) return null;
    if (Date.now() > t.expiresAt) {
      return Object.assign({}, t, { expired: true });
    }
    return clone(t);
  };

  /* ---------- Scan étudiant ---------- */
  api.scanQrToken = async function (token, meta) {
    await latency(260);
    const d = load();
    const user = CT.store.getUser();
    if (!user) throw new ApiError('UNAUTHENTICATED', 'Session expirée.', 401);
    if (user.role !== CT.ROLES.STUDENT) {
      throw new ApiError('FORBIDDEN', 'Seul un compte étudiant peut pointer sa présence.', 403);
    }
    const parsed = parseToken(token);
    if (!parsed) {
      return { ok: false, code: 'INVALID_TOKEN', message: 'QR Code invalide ou illisible.' };
    }
    const session = byId(d.sessions, parsed.sessionId);
    if (!session) {
      return { ok: false, code: 'INVALID_TOKEN', message: 'QR Code invalide : séance inconnue.' };
    }
    if (session.status === CT.SESSION.CLOSED) {
      return { ok: false, code: 'SESSION_CLOSED', message: 'Cette séance est clôturée. Le pointage n’est plus possible.', session: decorateSession(session) };
    }
    if (session.status === CT.SESSION.CANCELLED) {
      return { ok: false, code: 'SESSION_CANCELLED', message: 'Cette séance a été annulée.', session: decorateSession(session) };
    }
    if (session.status !== CT.SESSION.OPEN) {
      return { ok: false, code: 'SESSION_NOT_OPEN', message: 'La séance n’est pas encore ouverte par le responsable.', session: decorateSession(session) };
    }
    const issued = parsed.issuedAt;
    if (Date.now() - issued > CFG.QR_ROTATION_SECONDS * 1000) {
      return { ok: false, code: 'TOKEN_EXPIRED', message: 'Ce QR Code a expiré (validité : ' + CFG.QR_ROTATION_SECONDS + ' s). Scannez le nouveau code.', session: decorateSession(session) };
    }
    const existing = d.attendance.find((a) => a.sessionId === session.id && a.studentId === user.id && a.scannedAt);
    if (existing) {
      return {
        ok: false, code: 'ALREADY_SCANNED',
        message: 'Vous avez déjà pointé votre présence pour cette séance à ' + U.formatTime(existing.scannedAt) + '.',
        status: existing.status, scannedAt: existing.scannedAt, session: decorateSession(session)
      };
    }
    if (session.classId !== user.classId) {
      return { ok: false, code: 'WRONG_CLASS', message: 'Ce QR Code ne correspond pas à votre classe (' + ((byId(d.classes, session.classId) || {}).name || '') + ').', session: decorateSession(session) };
    }
    const result = computeStatus(session, new Date());
    if (result.refused) {
      return { ok: false, code: 'CHECKIN_LIMIT', message: 'La limite de pointage est dépassée : votre présence ne peut plus être enregistrée.', session: decorateSession(session) };
    }
    /* Supprime un éventuel enregistrement "absent" automatique */
    d.attendance = d.attendance.filter((a) => !(a.sessionId === session.id && a.studentId === user.id && !a.scannedAt));
    const record = {
      id: U.uid('att'), sessionId: session.id, studentId: user.id,
      scannedAt: new Date().toISOString(), status: result.status,
      method: 'qr', source: meta && meta.simulated ? 'demo-simulation' : 'camera',
      createdAt: new Date().toISOString()
    };
    d.attendance.push(record);
    save();
    const decorated = decorateAttendance(record);
    CT.store.emit('attendance:new', { sessionId: session.id, record: decorated });
    CT.store.emit('data:change', { entity: 'attendance' });
    notify(user.id, result.status === 'present' ? 'success' : 'warning',
      result.status === 'present' ? 'Présence confirmée' : 'Vous avez été marqué en retard',
      'Pointage enregistré à ' + U.formatTime(record.scannedAt) + ' pour le cours de ' + decorated.session.courseName + '.');
    notify(session.managerId, 'session', 'Nouveau pointage',
      U.fullName(user) + ' a pointé (' + CT.ATT_LABELS[result.status].toLowerCase() + ') à ' + U.formatTime(record.scannedAt) + '.');
    return {
      ok: true, code: 'OK', status: result.status,
      message: result.status === 'present' ? 'Présence confirmée.' : 'Présence enregistrée avec un retard de ' +
        Math.max(1, U.minutesBetween(U.parseDateTime(session.date, session.start), new Date())) + ' min.',
      scannedAt: record.scannedAt, record: decorated, session: decorateSession(session)
    };
  };

  /* ---------- Corrections / historique ---------- */
  api.getCorrections = async function (filters) {
    await latency();
    const d = load();
    let list = d.corrections.slice();
    const f = filters || {};
    if (f.sessionId) list = list.filter((c) => c.sessionId === f.sessionId);
    if (f.studentId) list = list.filter((c) => c.studentId === f.studentId);
    return U.sortBy(list, (c) => c.createdAt, true).map(decorateCorrection);
  };

  api.createCorrection = async function (payload) {
    await latency();
    const d = load();
    const user = CT.store.getUser();
    if (!user || user.role !== CT.ROLES.ADMIN) {
      throw new ApiError('FORBIDDEN', 'Seul un administrateur peut corriger une présence.', 403);
    }
    const p = payload || {};
    const record = d.attendance.find((a) => a.id === p.attendanceId);
    if (!record) throw new ApiError('NOT_FOUND', 'Pointage introuvable.', 404);
    if (!p.reason || !p.reason.trim()) throw new ApiError('VALIDATION', 'Le motif de la correction est obligatoire.', 422);
    if (!['present', 'late', 'absent'].includes(p.status)) throw new ApiError('VALIDATION', 'Statut invalide.', 422);
    const previous = record.status;
    record.status = p.status;
    if (p.status === 'absent') record.scannedAt = null;
    else if (!record.scannedAt) record.scannedAt = record.createdAt || new Date().toISOString();
    record.method = 'manual';
    const correction = {
      id: U.uid('cor'),
      attendanceId: record.id,
      sessionId: record.sessionId,
      studentId: record.studentId,
      authorId: user.id,
      previousStatus: previous,
      newStatus: p.status,
      reason: p.reason.trim(),
      createdAt: new Date().toISOString()
    };
    d.corrections.unshift(correction);
    save();
    CT.store.emit('data:change', { entity: 'attendance' });
    notify(user.id, 'correction', 'Correction de présence enregistrée', 'Statut modifié : ' + CT.ATT_LABELS[previous] + ' → ' + CT.ATT_LABELS[p.status] + '.');
    notify(record.studentId, 'correction', 'Votre présence a été corrigée',
      'Un administrateur a modifié votre statut (' + CT.ATT_LABELS[previous] + ' → ' + CT.ATT_LABELS[p.status] + ') pour motif : ' + correction.reason);
    return decorateCorrection(correction);
  };

  /* ---------- Notifications ---------- */
  api.getNotifications = async function () {
    await latency(120);
    const d = load();
    const user = CT.store.getUser();
    if (!user) return { items: [], unread: 0 };
    const items = U.sortBy(d.notifications.filter((n) => n.userId === user.id), (n) => n.createdAt, true);
    return { items: clone(items), unread: items.filter((n) => !n.read).length };
  };

  api.markNotificationRead = async function (id) {
    await latency(60);
    const d = load();
    const n = d.notifications.find((x) => x.id === id);
    if (n) { n.read = true; save(); }
    return { ok: true };
  };

  api.markAllNotificationsRead = async function () {
    await latency(80);
    const d = load();
    const user = CT.store.getUser();
    d.notifications.forEach((n) => { if (n.userId === user.id) n.read = true; });
    save();
    return { ok: true };
  };

  api.deleteNotification = async function (id) {
    await latency(60);
    const d = load();
    d.notifications = d.notifications.filter((n) => n.id !== id);
    save();
    return { ok: true };
  };

  /* ---------- Profil ---------- */
  api.updateProfile = async function (data) {
    await latency();
    const d = load();
    const user = CT.store.getUser();
    if (!user) throw new ApiError('UNAUTHENTICATED', 'Session expirée.', 401);
    const stored = byId(d.users, user.id);
    if (!stored) throw new ApiError('NOT_FOUND', 'Compte introuvable.', 404);
    if (data.firstName !== undefined) stored.firstName = data.firstName;
    if (data.lastName !== undefined) stored.lastName = String(data.lastName || '').toUpperCase();
    if (data.email !== undefined) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new ApiError('VALIDATION', 'Adresse email invalide.', 422);
      stored.email = data.email;
    }
    if (data.phone !== undefined) stored.phone = data.phone;
    save();
    const updated = publicUser(stored);
    CT.store.setUser(updated);
    CT.store.persistUser(updated, CT.store.isRemembered());
    return updated;
  };

  api.changePassword = async function (data) {
    await latency(260);
    const d = load();
    const user = CT.store.getUser();
    const stored = byId(d.users, user.id);
    if (!data.currentPassword) throw new ApiError('VALIDATION', 'Le mot de passe actuel est obligatoire.', 422);
    if (stored.password !== data.currentPassword) {
      throw new ApiError('INVALID_PASSWORD', 'Le mot de passe actuel est incorrect.', 401);
    }
    if (!data.newPassword || data.newPassword.length < 8) {
      throw new ApiError('VALIDATION', 'Le nouveau mot de passe doit contenir au moins 8 caractères.', 422);
    }
    if (data.newPassword !== data.confirmPassword) {
      throw new ApiError('VALIDATION', 'La confirmation ne correspond pas au nouveau mot de passe.', 422);
    }
    stored.password = data.newPassword;
    save();
    return { ok: true };
  };

  /* ---------- Divers ---------- */
  api.resetDemoData = async function () {
    await latency(200);
    stopAllSimulations();
    reset();
    CT.store.emit('data:change', { entity: 'reset' });
    return { ok: true };
  };

  /** Permet à l'interface de démo de forcer l'arrêt d'une simulation. */
  api.stopSimulation = stopSimulation;
  api.startSimulation = startSimulation;
  api.statusRules = statusRuleLabel;
  api.ApiError = ApiError;

  load();
  return api;
})();
