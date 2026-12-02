# ClassTrack V2

Application de gestion des présences universitaires avec séances, géolocalisation du responsable, QR Code dynamique et suivi des présences.

Le projet est une application PHP / MariaDB avec un frontend JavaScript sans framework ni étape de build. Toutes les données métier doivent provenir de l’API PHP connectée à la base MariaDB existante. Le navigateur ne conserve aucune source de données métier de remplacement.

## 1. Prérequis

- Ubuntu avec XAMPP installé dans `/opt/lampp` ;
- PHP **8.1 ou supérieur** ;
- extensions PHP `pdo_mysql` et `mbstring` ;
- MariaDB avec la base existante `classtrack_db` ;
- Apache avec `mod_rewrite` ;
- HTTPS en production pour la caméra, la géolocalisation et la PWA.

Aucune installation Composer ou npm n’est nécessaire. Les bibliothèques frontend sont embarquées dans `assets/vendor/`.

## 2. Installation locale

Le chemin attendu par la configuration frontend est :

```text
/opt/lampp/htdocs/ClassTrack
```

L’application est alors accessible à l’adresse suivante, après démarrage d’Apache et MariaDB dans XAMPP :

```text
http://localhost/ClassTrack/
```

L’URL de l’API est configurée dans `assets/js/config.js` :

```js
API_BASE_URL: "/ClassTrack/api/"
```

Si le projet est déployé ailleurs, adapter cette valeur et vérifier les règles de réécriture Apache.

## 3. Base de données

L’application utilise la base **existante** `classtrack_db`. Elle ne crée pas de base, n’exécute pas de migration automatique et ne réinitialise aucune donnée au démarrage.

La connexion est définie dans `config/database.php`. Les valeurs XAMPP suivantes restent les valeurs par défaut pour le développement local :

| Paramètre | Variable d’environnement | Valeur locale par défaut |
|---|---|---|
| Hôte | `CT_DB_HOST` | `127.0.0.1` |
| Port | `CT_DB_PORT` | `3306` |
| Base | `CT_DB_NAME` | `classtrack_db` |
| Utilisateur | `CT_DB_USER` | `root` |
| Mot de passe | `CT_DB_PASS` | chaîne vide |

En production, utiliser un compte MariaDB dédié avec les seuls privilèges nécessaires et définir ces variables dans la configuration du service, hors du dépôt.

## 4. Création initiale d’un administrateur

Si aucun administrateur n’existe, l’outil CLI `tools/create-admin.php` peut créer le compte `admin@classtrack.local`. Il exige un mot de passe d’au moins 12 caractères et refuse toute exécution depuis le serveur web.

```bash
cd /opt/lampp/htdocs/ClassTrack
read -rsp "Mot de passe administrateur : " CT_ADMIN_PASSWORD
printf '\n'
export CT_ADMIN_PASSWORD
/opt/lampp/bin/php tools/create-admin.php
unset CT_ADMIN_PASSWORD
```

L’outil ne remplace pas un compte existant.

## 5. Architecture

```text
ClassTrack/
├── index.html                  # Coquille HTML de la SPA
├── manifest.json               # Manifeste PWA
├── service-worker.js           # Cache limité à la coque publique
├── .htaccess                   # Réécriture des routes /api/*
├── api/
│   ├── index.php               # Routeur HTTP principal
│   ├── auth/                   # Login, session courante, logout
│   ├── classes-controller/     # Administration et consultation des classes
│   ├── users-controller/       # Administration des comptes
│   └── dashboard.php           # Agrégats du dashboard administrateur
├── config/
│   └── database.php            # Connexion PDO MariaDB
├── helpers/
│   ├── auth.php                # Bearer, session et rôles
│   └── response.php            # Réponses et erreurs JSON
├── tools/
│   ├── create-admin.php        # Bootstrap administrateur en CLI
│   └── make-icons.py           # Génération des icônes PWA
└── assets/
    ├── css/                    # Design, composants et responsive
    ├── images/                 # Icônes
    ├── vendor/                 # Bibliothèques embarquées
    └── js/
        ├── api.js              # Unique couche d’accès HTTP
        ├── auth.js             # Cycle d’authentification
        ├── store.js            # Session et état partagé
        ├── router.js           # Routes hash et gardes de rôle
        ├── app.js              # Navigation et amorçage
        └── pages/              # Modules des trois espaces
```

## 6. État fonctionnel du dépôt

### API actuellement disponible

| Méthode | Route | Accès |
|---|---|---|
| `POST` | `auth/login` | Public |
| `GET` | `auth/me` | Authentifié |
| `POST` | `auth/logout` | Authentifié |
| `GET` | `dashboard` | Administrateur |
| `GET`, `POST` | `classes` | Administrateur |
| `PUT`, `DELETE` | `classes/{id}` | Administrateur |
| `GET` | `classes/{id}/students` | Administrateur ou responsable de cette classe |
| `GET` | `users`, `students` | Administrateur |
| `POST` | `students`, `managers` | Administrateur |
| `PUT`, `DELETE` | `users/{id}` | Administrateur |
| `PATCH` | `users/{id}/active` | Administrateur |
| `DELETE` | `students/{id}` | Administrateur |

Les autres pages déjà dessinées dans le frontend ne doivent pas être considérées comme disponibles tant que leurs routes correspondantes ne sont pas implémentées. Cela concerne notamment les cours, les transitions de séances, le GPS serveur, les QR tokens, le scan, les historiques complets, les corrections, les notifications et le profil.

### Authentification

- mots de passe vérifiés avec `password_verify()` ;
- nouveaux mots de passe hachés avec `password_hash()` ;
- jetons Bearer de 32 octets aléatoires, encodés en hexadécimal ;
- seul le SHA-256 du jeton est enregistré dans `api_tokens` ;
- expiration après 8 heures, ou 30 jours avec « Rester connecté » ;
- vérification de l’expiration, de la révocation et du compte actif à chaque requête ;
- révocation du jeton courant lors de la déconnexion ;
- révocation des jetons lors de la désactivation d’un compte, dans la même transaction que la désactivation.

Le jeton est conservé dans `sessionStorage`, ou dans `localStorage` si la persistance est demandée. Les préférences d’interface sont uniquement des réglages locaux et ne constituent pas des données métier.

## 7. Règles API

- corps de requête JSON ;
- réponses JSON UTF-8 ;
- en-tête `Authorization: Bearer <jeton>` ;
- requêtes PDO préparées avec préparations natives ;
- erreurs contenant `success`, `code` et `message` ;
- absence de cache HTTP sur les réponses API ;
- exceptions techniques journalisées sans détails internes exposés au client.

Exemple d’erreur :

```json
{
  "success": false,
  "code": "VALIDATION",
  "message": "Certaines informations sont invalides."
}
```

## 8. Service worker et sécurité du cache

Le service worker est enregistré uniquement en HTTPS. Il met en cache les fichiers publics de la coque applicative et exclut les routes `/api/` ainsi que les requêtes contenant un jeton.

Il ne doit jamais mettre en cache :

- une réponse API ;
- un utilisateur ou une présence ;
- un jeton Bearer ;
- un jeton QR ;
- une notification privée.

## 9. Vérifications statiques

Sans dépendance supplémentaire, la syntaxe JavaScript peut être contrôlée avec Node.js :

```bash
find assets/js -name '*.js' -print0 | xargs -0 -n1 node --check
node --check service-worker.js
```

Dans XAMPP, la syntaxe PHP peut être contrôlée ainsi :

```bash
find api config helpers tools -name '*.php' -print0 \
  | xargs -0 -n1 /opt/lampp/bin/php -l
```

Ces contrôles ne remplacent pas les tests HTTP et SQL dans l’environnement XAMPP réel.

## 10. Bibliothèques embarquées

- Chart.js 4.4.3 ;
- Lucide 0.453.0 ;
- qrcode-generator ;
- html5-qrcode.

Les licences applicables restent celles indiquées dans les fichiers de `assets/vendor/` et dans leurs projets d’origine.
