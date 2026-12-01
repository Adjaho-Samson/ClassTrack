# ClassTrack V2 — Frontend

Application web de **gestion intelligente des présences universitaires par QR Code dynamique**, pensée pour les établissements du Bénin.

Ce dépôt contient **uniquement le frontend** (HTML5 · CSS3 · JavaScript Vanilla ES6+), prêt à être connecté à un backend **PHP 8 / MySQL-MariaDB** développé séparément.

---

## 1. Démarrage rapide

Aucune dépendance à installer, aucun build : tout est embarqué dans le dépôt.

```bash
# depuis la racine du projet
python3 -m http.server 8000
# ou
php -S localhost:8000
# ou
npx serve .
```

Puis ouvrir **http://localhost:8000**.

> ⚠️ La **caméra** (scan QR) et la **géolocalisation** exigent un contexte sécurisé :
> `https://…` ou `http://localhost`. Elles sont bloquées en `http://` sur un nom de domaine ou une IP.
> Il est donc recommandé de **servir le projet** (et non d'ouvrir `index.html` en `file://`).

---

## 2. Comptes de démonstration

L'écran de connexion affiche trois comptes cliquables (remplissage + connexion automatique) :

| Rôle | Email | Mot de passe | Espace |
|---|---|---|---|
| **Administrateur** | `admin@classtrack.bj` | `Admin@2026` | Pilotage de l'établissement |
| **Responsable de classe** | `responsable@classtrack.bj` | `Resp@2026` | Classe « Licence 1 Informatique » |
| **Étudiant** | `etudiant@classtrack.bj` | `Etu@2026` | Samson ADJAHO · matricule `22A2451` |

Tous les autres comptes étudiants créés par le jeu de données utilisent le mot de passe `Etu@2026`,
et les responsables `Resp@2026`.

### Parcours de test recommandé

1. **Responsable** → tableau de bord → la séance d'*Algorithmique* du jour est **ouverte**.
2. Onglet **Pointage GPS** → « Vérifier ma position » (ou « Positions de démonstration » → *Position valide*) → présence validée.
3. Onglet **QR Code dynamique** → le QR s'affiche, le jeton se renouvelle toutes les **20 s**, les compteurs montent en direct.
4. Dans un autre onglet (ou un autre appareil), se connecter en **étudiant** → **Scanner** → « Simuler un scan » (ou vraie caméra) → présence confirmée / retard.
5. Revenir en **responsable** : le nouveau pointage est apparu dans « Étudiants » **sans rechargement**.
6. **Administrateur** → « Historique & contrôle » → corriger une présence (motif obligatoire) → la correction apparaît dans l'historique avec auteur, date et motif.

---

## 3. Mode démonstration (DEMO_MODE)

Toute la configuration est centralisée dans **`assets/js/config.js`** :

```js
CT.config = {
  DEMO_MODE: true,          // true = données fictives | false = appels vers l'API PHP
  API_BASE_URL: '/api/',    // racine de la future API PHP 8
  QR_ROTATION_SECONDS: 20,  // durée de validité d'un jeton QR
  // …
};
```

En mode démo :

* les données sont **fictives mais cohérentes** (4 classes, ~110 étudiants, ~30 séances, historique de présences, corrections, notifications) ;
* elles sont générées **relativement à la date du jour**, de sorte qu'il y ait toujours une séance « en cours » à tester ;
* elles sont stockées dans le `localStorage` du navigateur (clé `classtrack.v2.demo-db`) ;
* elles sont **régénérées automatiquement** chaque jour, ou manuellement depuis *Mon profil → Réinitialiser les données de démonstration* ;
* les CRUD (classes, utilisateurs, séances, corrections, profil) **fonctionnent réellement** et persistent dans le navigateur ;
* les jetons QR sont **fictifs** et explicitement préfixés `DEMO-CT2|…`.

> Aucune donnée de démonstration n'est mélangée à la logique de présentation : les pages ne parlent qu'à `CT.api`.

---

## 4. Passer en mode API (backend PHP)

1. Dans `assets/js/config.js`, passer `DEMO_MODE: false`.
2. Renseigner `API_BASE_URL` (ex. `'/api/'` ou `'https://api.mon-universite.bj/api/'`).
3. Implémenter côté PHP les routes décrites dans **`assets/js/api.js`** (tableau `ENDPOINTS`) — contrat de données identique au mode démo.

Aucun autre fichier n'est à modifier : les pages, le routeur et les composants consomment exclusivement `CT.api`.

### Routes PHP attendues

| Méthode | Route | Corps / paramètres |
|---|---|---|
| `POST` | `auth/login` | `{ email, password, remember }` → `{ token, user }` |
| `POST` | `auth/logout` | — |
| `GET` | `auth/me` | — |
| `GET` | `dashboard` | — (payload propre au rôle) |
| `GET` | `students?search=&classId=&status=` | — |
| `POST` / `PUT` / `DELETE` | `students`, `students/{id}` | `{ firstName, lastName, email, matricule, phone, classId, password }` |
| `GET` | `classes` | — |
| `POST` / `PUT` / `DELETE` | `classes`, `classes/{id}` | `{ name, code, level, room, capacity, lat, lng, radius, managerId }` |
| `GET` | `classes/{id}/students` | — |
| `GET` | `users?role=&classId=&search=&status=` | — |
| `POST` | `managers` | idem `students` |
| `PATCH` | `users/{id}/active` | `{ active: true\|false }` |
| `GET` | `courses?classId=` | — |
| `GET` | `sessions?scope=&status=&classId=&from=&to=` | — |
| `POST` | `sessions` | `{ courseId, date, start, end, toleranceMin, checkinLimitMin, room, note }` |
| `POST` | `sessions/{id}/open` · `/close` · `/cancel` | `cancel : { reason }` |
| `GET` | `attendance?sessionId=` | — |
| `GET` | `attendance/me?status=&from=&to=` | — |
| `POST` | `geolocation/validate` | `{ sessionId, lat, lng, accuracy }` |
| `POST` | `sessions/{id}/qr-token` | — → `{ token, expiresAt, seq }` |
| `GET` | `sessions/{id}/qr-token/current` | — |
| `POST` | `scan` | `{ token }` → `{ ok, code, status, message }` |
| `GET` | `corrections` | — |
| `POST` | `corrections` | `{ attendanceId, status, reason }` |
| `GET` | `notifications` | — |
| `PATCH` / `DELETE` | `notifications/{id}/read`, `notifications/{id}` | — |
| `POST` | `notifications/read-all` | — |
| `PUT` | `profile` · `profile/password` | `{ … }` · `{ currentPassword, newPassword, confirmPassword }` |

### Format d'erreur attendu

```json
{ "code": "INVALID_CREDENTIALS", "message": "Email ou mot de passe incorrect." }
```

Les codes normalisés (avec message français associé) sont listés dans `ERROR_MESSAGES` dans `assets/js/api.js`.
Un `401` déclenche automatiquement l'expiration de session côté client.

---

## 5. Architecture du projet

```
classtrack/
├── index.html                  # coquille HTML (auth + espace connecté)
├── manifest.json               # PWA : installation écran d'accueil, raccourcis
├── service-worker.js           # cache de la coque uniquement (jamais l'API ni les jetons)
├── README.md
├── tools/
│   └── make-icons.py           # génération des icônes PNG (sans dépendance)
└── assets/
    ├── css/
    │   ├── main.css            # design tokens, reset, coquille (sidebar/topbar)
    │   ├── components.css      # boutons, formulaires, cartes, badges, tableaux, modales, toasts
    │   ├── dashboard.css       # widgets, séances, QR, radar GPS, scanner, notifications
    │   ├── auth.css            # écran de connexion
    │   └── responsive.css      # mobile-first : tiroir, nav basse, tableaux → cartes
    ├── images/                 # icônes PWA (PNG + SVG)
    ├── vendor/                 # bibliothèques embarquées
    │   ├── lucide.min.js       # icônes
    │   ├── chart.umd.js        # graphiques
    │   ├── qrcode.js           # génération visuelle du QR Code
    │   └── html5-qrcode.min.js # lecture QR par la caméra
    └── js/
        ├── config.js           # ⚙️ configuration centrale (DEMO_MODE, API_BASE_URL…)
        ├── utils.js            # DOM, dates, GPS (Haversine), CSV, stockage
        ├── icons.js            # encapsulation Lucide
        ├── store.js            # état de session, bus d'événements, nettoyage des pages
        ├── mock-data.js        # jeu de données + backend simulé (mode démo)
        ├── api.js              # 🔌 COUCHE D'ACCÈS AUX DONNÉES (seul point de contact)
        ├── ui.js               # toasts, modales, tiroirs, badges, KPI, pagination
        ├── charts.js           # encapsulation Chart.js (palette ClassTrack)
        ├── notifications.js    # centre de notifications + badge de non-lus
        ├── geolocation.js      # API Geolocation, états, rendu radar
        ├── qr-display.js       # rendu SVG du QR + compte à rebours de renouvellement
        ├── scanner.js          # encapsulation html5-qrcode (caméra, erreurs)
        ├── router.js           # routeur hash + garde de rôle
        ├── auth.js             # connexion, session, déconnexion
        ├── app.js              # coquille applicative (sidebar, topbar, nav mobile)
        └── pages/              # une page = un module qui s'enregistre auprès du routeur
            ├── shared.js                  # cartes de séance, tiroir de détail, corrections
            ├── admin-dashboard.js         # KPI, graphiques, séances récentes
            ├── admin-classes.js           # classes, salle, GPS, rayon
            ├── admin-users.js             # étudiants & responsables
            ├── admin-sessions.js          # supervision des séances
            ├── admin-history.js           # corrections & séances à contrôler
            ├── manager-dashboard.js       # classe, séances du jour, flux en direct
            ├── manager-sessions.js        # création / ouverture / clôture
            ├── manager-location.js        # pointage GPS (radar + états)
            ├── manager-qr.js              # QR Code dynamique (20 s)
            ├── manager-students.js        # liste de présence temps réel
            ├── student-dashboard.js       # identité + indicateurs
            ├── student-scan.js            # scanner caméra + états
            ├── student-history.js         # historique filtrable + export CSV
            ├── student-stats.js           # statistiques Chart.js
            ├── notifications-page.js      # centre de notifications
            └── profile-page.js            # profil, mot de passe, préférences
```

### Principes retenus

* **Séparation stricte** : les pages ne manipulent jamais les données directement, uniquement `CT.api`.
* **Pas de framework** : ES6+, modules en IIFE sur un espace de noms `CT` (chargement en `<script>` classique → fonctionne aussi en `file://`, sans bundler).
* **Routeur par hash** (`#/manager/qr`) avec **garde de rôle** et nettoyage automatique des ressources (timers, caméra, graphiques) à chaque changement de page.
* **Permissions** : les routes et les actions sont filtrées par rôle dans l'interface ; la sécurité réelle reste la responsabilité du backend.

---

## 6. Fonctionnalités livrées

### Administrateur
Indicateurs (étudiants, classes, responsables, séances, taux global, absences, retards) · graphiques 7 jours et répartition des statuts · **classes** (création, modification, suppression, salle, coordonnées GPS, rayon autorisé, étudiants de la classe) · **utilisateurs** (étudiants et responsables, recherche nom/email/matricule, filtres rôle/classe/statut, activation-désactivation, suppression) · **séances** (consultation, responsables affectés, statistiques, séances terminées et annulées) · **historique & contrôle** (corrections administratives avec auteur, date, motif, statuts avant/après, export CSV, séances à surveiller).

### Responsable de classe
Tableau de bord (nom, classe, étudiants, séances du jour, prochaine séance, présents/retards/absents du jour) · **séances** (création avec cours, date, horaires, tolérance, limite de pointage visualisée en direct, ouverture, clôture, annulation) · **pointage GPS** (radar, latitude, longitude, précision, distance estimée, états : position vérifiée / valide / hors zone / géolocalisation refusée / position indisponible / précision insuffisante) · **QR Code dynamique** (accès conditionné à la présence GPS validée, compte à rebours 20 s, animation de renouvellement, état de la séance, cours, horaires, nombre de pointés/présents/retardataires, plein écran, copie du jeton) · **liste des étudiants** (nom, matricule, heure du scan, statut, détail, filtres Tous/Présents/Retards/Absents/En attente, rafraîchissement automatique sans rechargement).

### Étudiant
Tableau de bord (nom, matricule, classe, séances, présences, retards, absences, taux) · **scanner** (caméra, cadre de lecture, instructions, autorisation, états : en attente / QR détecté / vérification / présence confirmée / QR expiré / séance fermée / déjà pointé / QR invalide / erreur de connexion) · **historique** (cours, date, heure du scan, statut, classe ; filtres période et statut ; export CSV) · **statistiques** (taux, retards, absences, évolution, répartition, détail par cours et par semaine).

### Transverse
Notifications (badge de non-lus, aperçu, centre complet, marquage lu) · profil (informations, mot de passe, préférences de notifications, déconnexion) · toasts, modales, tiroirs, états vides, squelettes de chargement, confirmations avant suppression, pagination, recherche dynamique, design responsive (tableaux → cartes sur mobile), PWA installable.

---

## 7. Règles de présence appliquées (simulation)

Pour une séance `08:00 → 13:00`, tolérance **10 min**, limite de pointage **+120 min** (10:00) :

| Moment du scan | Statut |
|---|---|
| 08:00 → 08:10 inclus | **Présent** |
| après 08:10 et avant 10:00 | **Retard** |
| aucun scan à la clôture | **Absent** |
| après clôture | **Refusé** |

> Les horaires et les statuts **définitifs** sont calculés et validés par le backend PHP.
> Les calculs du frontend sont des simulations destinées à la démonstration.

---

## 8. Sécurité & données sensibles

* Le frontend **ne génère jamais** de vrai jeton de sécurité : les jetons QR viennent du backend (en démo : jetons fictifs préfixés `DEMO`).
* Le service worker ne met en cache que la **coque publique** ; aucune requête `/api/`, aucune réponse contenant des données privées, aucun jeton QR n'est stocké.
* Les mots de passe ne sont pas conservés côté client ; en mode démo la comparaison est faite sur le jeu de données local (à remplacer par le hachage côté serveur).
* Les permissions d'interface ne constituent pas une sécurité : le backend doit vérifier le rôle et la légitimité de chaque action.

---

## 9. Personnalisation rapide

| Élément | Emplacement |
|---|---|
| Couleurs, rayons, ombres | `:root` dans `assets/css/main.css` |
| Mode démo / API, URL, durée du QR, règles | `CT.config` dans `assets/js/config.js` |
| Libellés des statuts et des séances | `assets/js/config.js` (`CT.STATUS_META`, `CT.ATT_LABELS`…) |
| Navigation et pages par rôle | `NAV` dans `assets/js/app.js` + `CT.router.register()` dans chaque page |
| Données de démonstration | `buildSeed()` dans `assets/js/mock-data.js` |
| Icônes PWA | `python3 tools/make-icons.py` (modifiez le dessin dans le script) |

---

## 10. Dépannage

| Symptôme | Cause / solution |
|---|---|
| La caméra ne démarre pas | Contexte non sécurisé (`http://` hors `localhost`) ou autorisation refusée → utiliser HTTPS, ou la **saisie manuelle** du jeton |
| « Géolocalisation refusée » | Autoriser la localisation dans le navigateur, ou tester les **positions de démonstration** |
| Aucune séance ouverte (QR) | Le responsable doit d'abord **ouvrir** une séance et **valider sa position GPS** |
| QR Code expiré au scan | Normal : le jeton change toutes les 20 s → scanner le code actuellement affiché |
| Données inattendues | *Mon profil → Réinitialiser les données de démonstration* |
| Icônes ou graphiques absents | Vérifier que `assets/vendor/*` est bien chargé (onglet Réseau) |

---

## 11. Licence & crédits

Projet frontend **ClassTrack V2**. Bibliothèques embarquées sous licence MIT :
[Lucide](https://lucide.dev) (icônes), [Chart.js](https://www.chartjs.org) (graphiques),
[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (génération QR),
[html5-qrcode](https://github.com/mebjas/html5-qrcode) (lecture caméra).
