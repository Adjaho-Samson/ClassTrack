<?php
declare(strict_types=1);

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../helpers/response.php';
require_once __DIR__ . '/../../helpers/auth.php';

$currentUser = requireRole(['admin']);
$db = Database::connect();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$resource = $_GET['resource'] ?? 'users';
$id = isset($_GET['id']) ? (int) $_GET['id'] : null;
$subroute = $_GET['subroute'] ?? '';

/**
 * Lit les données JSON envoyées par le frontend.
 */
function readUserInput(): array
{
    $data = json_decode(file_get_contents('php://input'), true);

    if (!is_array($data)) {
        jsonError('Corps JSON invalide.', 400);
    }

    return $data;
}

/**
 * Vérifie qu'une classe existe.
 */
function validateUserClass(PDO $db, mixed $classId): ?int
{
    if ($classId === null || $classId === '') {
        return null;
    }

    $classId = filter_var($classId, FILTER_VALIDATE_INT);

    if ($classId === false || $classId < 1) {
        jsonError('Identifiant de classe invalide.', 422);
    }

    $stmt = $db->prepare(
        'SELECT id FROM classes WHERE id = :id LIMIT 1'
    );

    $stmt->execute(['id' => $classId]);

    if (!$stmt->fetch()) {
        jsonError('La classe sélectionnée est introuvable.', 404);
    }

    return (int) $classId;
}

/**
 * Génère un matricule unique.
 */
function generateUserMatricule(PDO $db, string $prefix): string
{
    for ($attempt = 0; $attempt < 10; $attempt++) {
        $matricule = $prefix . '-' . strtoupper(bin2hex(random_bytes(4)));

        $stmt = $db->prepare(
            'SELECT id FROM users WHERE matricule = :matricule LIMIT 1'
        );

        $stmt->execute(['matricule' => $matricule]);

        if (!$stmt->fetch()) {
            return $matricule;
        }
    }

    jsonError('Impossible de générer un matricule unique.', 500);
}

/**
 * Vérifie et normalise les champs communs.
 */
function validateUserFields(array $data): array
{
    foreach (['firstName', 'lastName', 'email', 'matricule', 'phone'] as $field) {
        if (isset($data[$field]) && !is_string($data[$field])) {
            jsonError('Le champ ' . $field . ' doit être une chaîne de caractères.', 422);
        }
    }

    $firstName = trim((string) ($data['firstName'] ?? ''));
    $lastName = trim((string) ($data['lastName'] ?? ''));
    $email = strtolower(trim((string) ($data['email'] ?? '')));
    $matricule = trim((string) ($data['matricule'] ?? ''));
    $phone = trim((string) ($data['phone'] ?? ''));

    if ($firstName === '' || $lastName === '') {
        jsonError('Le nom et le prénom sont obligatoires.', 422);
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonError('Adresse e-mail invalide.', 422);
    }

    if (
        mb_strlen($firstName) > 100 ||
        mb_strlen($lastName) > 100 ||
        mb_strlen($email) > 190 ||
        mb_strlen($matricule) > 50 ||
        mb_strlen($phone) > 30
    ) {
        jsonError(
            'Un ou plusieurs champs dépassent la longueur autorisée.',
            422
        );
    }

    return [
        'firstName' => $firstName,
        'lastName' => $lastName,
        'email' => $email,
        'matricule' => $matricule !== '' ? $matricule : null,
        'phone' => $phone !== '' ? $phone : null,
    ];
}

/* ==========================================================================
   1. LISTE DES UTILISATEURS ET DES ÉTUDIANTS
   ========================================================================== */

if (
    $method === 'GET' &&
    in_array($resource, ['users', 'students'], true) &&
    $id === null
) {
    $conditions = [];
    $params = [];

    $search = trim((string) ($_GET['search'] ?? ''));
    $role = trim((string) ($_GET['role'] ?? ''));
    $classId = $_GET['classId'] ?? '';
    $status = trim((string) ($_GET['status'] ?? ''));

    if ($resource === 'students') {
        $conditions[] = "u.role = 'student'";
    }

    /*
     * Recherche avec des paramètres distincts.
     * PDO utilise les préparations natives : un même paramètre nommé
     * ne doit pas être réutilisé plusieurs fois dans cette requête.
     */
    if ($search !== '') {
        $conditions[] = "(
            u.first_name LIKE :search_first
            OR u.last_name LIKE :search_last
            OR u.email LIKE :search_email
            OR u.matricule LIKE :search_matricule
        )";

        $searchTerm = '%' . $search . '%';

        $params['search_first'] = $searchTerm;
        $params['search_last'] = $searchTerm;
        $params['search_email'] = $searchTerm;
        $params['search_matricule'] = $searchTerm;
    }

    if (
        $role !== '' &&
        in_array($role, ['admin', 'manager', 'student'], true)
    ) {
        $conditions[] = 'u.role = :role';
        $params['role'] = $role;
    }

    if ($classId !== '') {
        $validatedClassId = filter_var(
            $classId,
            FILTER_VALIDATE_INT
        );

        if ($validatedClassId === false || $validatedClassId < 1) {
            jsonError('Filtre de classe invalide.', 422);
        }

        $conditions[] = 'u.class_id = :class_id';
        $params['class_id'] = $validatedClassId;
    }

    if ($status === 'active') {
        $conditions[] = 'u.is_active = 1';
    } elseif ($status === 'inactive') {
        $conditions[] = 'u.is_active = 0';
    }

    $where = $conditions
        ? 'WHERE ' . implode(' AND ', $conditions)
        : '';

    $sql = "
        SELECT
            u.id,
            u.first_name AS firstName,
            u.last_name AS lastName,
            u.email,
            u.matricule,
            u.phone,
            u.class_id AS classId,
            c.name AS className,
            u.role,
            u.is_active AS active,

            CASE
                WHEN u.role != 'student' THEN 0
                ELSE COALESCE((
                    SELECT ROUND(
                        100 * SUM(
                            CASE
                                WHEN a.status IN ('present', 'late') THEN 1
                                ELSE 0
                            END
                        ) / NULLIF(COUNT(*), 0),
                        1
                    )
                    FROM sessions s
                    LEFT JOIN attendance a
                        ON a.session_id = s.id
                        AND a.student_id = u.id
                    WHERE s.class_id = u.class_id
                      AND s.status != 'cancelled'
                ), 0)
            END AS attendanceRate

        FROM users u
        LEFT JOIN classes c ON c.id = u.class_id

        $where

        ORDER BY u.created_at DESC, u.id DESC
    ";

    $stmt = $db->prepare($sql);
    $stmt->execute($params);

    $users = $stmt->fetchAll();

    foreach ($users as &$user) {
        $user['id'] = (int) $user['id'];

        $user['classId'] = $user['classId'] !== null
            ? (int) $user['classId']
            : null;

        $user['active'] = (bool) $user['active'];
        $user['attendanceRate'] = (float) $user['attendanceRate'];
    }

    unset($user);

    jsonResponse(200, $users);
}

/* ==========================================================================
   2. CRÉATION D'UN ÉTUDIANT OU D'UN RESPONSABLE
   ========================================================================== */

if (
    $method === 'POST' &&
    in_array($resource, ['students', 'managers'], true)
) {
    $data = readUserInput();
    $fields = validateUserFields($data);

    $role = $resource === 'students'
        ? 'student'
        : 'manager';

    $password = $data['password'] ?? '';

    if (!is_string($password) || strlen($password) < 12) {
        jsonError(
            'Le mot de passe doit contenir au moins 12 caractères.',
            422
        );
    }

    $classId = validateUserClass(
        $db,
        $data['classId'] ?? null
    );

    if ($fields['matricule'] === null) {
        $fields['matricule'] = generateUserMatricule(
            $db,
            $role === 'student' ? 'ETU' : 'RES'
        );
    }

    try {
        $sql = "
            INSERT INTO users (
                class_id,
                first_name,
                last_name,
                email,
                password_hash,
                matricule,
                phone,
                role,
                is_active
            ) VALUES (
                :class_id,
                :first_name,
                :last_name,
                :email,
                :password_hash,
                :matricule,
                :phone,
                :role,
                1
            )
        ";

        $stmt = $db->prepare($sql);

        $stmt->execute([
            'class_id' => $classId,
            'first_name' => $fields['firstName'],
            'last_name' => $fields['lastName'],
            'email' => $fields['email'],
            'password_hash' => password_hash(
                $password,
                PASSWORD_DEFAULT
            ),
            'matricule' => $fields['matricule'],
            'phone' => $fields['phone'],
            'role' => $role,
        ]);

        jsonSuccess(
            'Utilisateur créé avec succès.',
            [
                'id' => (int) $db->lastInsertId()
            ],
            201
        );

    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            jsonError(
                'Cette adresse e-mail ou ce matricule est déjà utilisé.',
                409
            );
        }

        error_log('[ClassTrack Users Create] ' . $e->getMessage());

        jsonError(
            'Erreur lors de la création de l’utilisateur.',
            500
        );
    }
}

/* ==========================================================================
   3. MODIFICATION D'UN UTILISATEUR
   ========================================================================== */

if (
    $method === 'PUT' &&
    $resource === 'users' &&
    $id !== null &&
    $id > 0
) {
    $data = readUserInput();
    $fields = validateUserFields($data);

    $classId = validateUserClass(
        $db,
        $data['classId'] ?? null
    );

    $check = $db->prepare(
        'SELECT id FROM users WHERE id = :id LIMIT 1'
    );

    $check->execute(['id' => $id]);

    if (!$check->fetch()) {
        jsonError('Utilisateur introuvable.', 404);
    }

    try {
        $stmt = $db->prepare("
            UPDATE users
            SET
                class_id = :class_id,
                first_name = :first_name,
                last_name = :last_name,
                email = :email,
                matricule = :matricule,
                phone = :phone
            WHERE id = :id
        ");

        $stmt->execute([
            'class_id' => $classId,
            'first_name' => $fields['firstName'],
            'last_name' => $fields['lastName'],
            'email' => $fields['email'],
            'matricule' => $fields['matricule'],
            'phone' => $fields['phone'],
            'id' => $id,
        ]);

        jsonSuccess('Utilisateur modifié avec succès.');

    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            jsonError(
                'Cette adresse e-mail ou ce matricule est déjà utilisé.',
                409
            );
        }

        error_log('[ClassTrack Users Update] ' . $e->getMessage());

        jsonError(
            'Erreur lors de la modification de l’utilisateur.',
            500
        );
    }
}

/* ==========================================================================
   4. ACTIVATION ET DÉSACTIVATION D'UN COMPTE
   ========================================================================== */

if (
    $method === 'PATCH' &&
    $resource === 'users' &&
    $id !== null &&
    $id > 0 &&
    $subroute === 'active'
) {
    $data = readUserInput();

    if (
        !array_key_exists('active', $data) ||
        !is_bool($data['active'])
    ) {
        jsonError(
            'Le statut active doit être un booléen.',
            422
        );
    }

    $check = $db->prepare(
        'SELECT id FROM users WHERE id = :id LIMIT 1'
    );

    $check->execute(['id' => $id]);

    if (!$check->fetch()) {
        jsonError('Utilisateur introuvable.', 404);
    }

    if (
        $id === (int) $currentUser['id'] &&
        $data['active'] === false
    ) {
        jsonError(
            'Vous ne pouvez pas désactiver votre propre compte.',
            409
        );
    }

    $db->beginTransaction();

    try {
        $stmt = $db->prepare(
            'UPDATE users SET is_active = :active WHERE id = :id'
        );

        $stmt->execute([
            'active' => $data['active'] ? 1 : 0,
            'id' => $id,
        ]);

        /* La désactivation et la révocation des accès sont atomiques. */
        if ($data['active'] === false) {
            $revoke = $db->prepare("
                UPDATE api_tokens
                SET revoked_at = NOW()
                WHERE user_id = :id
                  AND revoked_at IS NULL
            ");

            $revoke->execute(['id' => $id]);
        }

        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        error_log('[ClassTrack Users Active] ' . $e->getMessage());
        jsonError('Impossible de modifier le statut du compte.', 500);
    }

    jsonSuccess(
        $data['active']
            ? 'Compte activé avec succès.'
            : 'Compte désactivé avec succès.'
    );
}

/* ==========================================================================
   5. SUPPRESSION PROTÉGÉE D'UN UTILISATEUR
   ========================================================================== */

if (
    $method === 'DELETE' &&
    in_array($resource, ['users', 'students'], true) &&
    $id !== null &&
    $id > 0
) {
    $check = $db->prepare(
        'SELECT id FROM users WHERE id = :id LIMIT 1'
    );

    $check->execute(['id' => $id]);

    if (!$check->fetch()) {
        jsonError('Utilisateur introuvable.', 404);
    }

    if ($id === (int) $currentUser['id']) {
        jsonError(
            'Vous ne pouvez pas supprimer votre propre compte.',
            409
        );
    }

    /*
     * Vérification des dépendances avant toute suppression.
     * L'historique et les données associées sont protégés.
     */
    $dependencies = [
        'présences étudiantes' =>
            'SELECT COUNT(*) FROM attendance WHERE student_id = :id',

        'demandes de correction' =>
            'SELECT COUNT(*) FROM attendance_corrections WHERE requested_by = :id',

        'corrections examinées' =>
            'SELECT COUNT(*) FROM attendance_corrections WHERE reviewed_by = :id',

        'présences des responsables' =>
            'SELECT COUNT(*) FROM manager_attendance WHERE manager_id = :id',

        'séances gérées' =>
            'SELECT COUNT(*) FROM sessions WHERE manager_id = :id',

        'notifications' =>
            'SELECT COUNT(*) FROM notifications WHERE user_id = :id',
    ];

    $found = [];

    foreach ($dependencies as $label => $sql) {
        $stmt = $db->prepare($sql);
        $stmt->execute(['id' => $id]);

        if ((int) $stmt->fetchColumn() > 0) {
            $found[] = $label;
        }
    }

    if ($found !== []) {
        jsonError(
            'Suppression impossible : cet utilisateur possède des données liées. Désactivez plutôt son compte.',
            409,
            [
                'dependencies' => $found
            ]
        );
    }

    try {
        $delete = $db->prepare(
            'DELETE FROM users WHERE id = :id'
        );

        $delete->execute(['id' => $id]);

        jsonSuccess('Utilisateur supprimé avec succès.');

    } catch (PDOException $e) {
        error_log('[ClassTrack Users Delete] ' . $e->getMessage());

        jsonError(
            'Impossible de supprimer cet utilisateur.',
            409
        );
    }
}

/* ==========================================================================
   6. ROUTE NON PRISE EN CHARGE
   ========================================================================== */

jsonError(
    'Méthode ou route utilisateur non prise en charge.',
    404
);
