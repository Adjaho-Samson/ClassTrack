<?php
declare(strict_types=1);

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../helpers/response.php';
require_once __DIR__ . '/../../helpers/auth.php';

// L'administration est réservée aux administrateurs. Un responsable peut
// uniquement consulter les étudiants de sa propre classe (contrôle ci-dessous).
$currentUser = requireAuth();

$db = Database::connect();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$id = isset($_GET['id'])
    ? filter_var($_GET['id'], FILTER_VALIDATE_INT)
    : null;

$subroute = $_GET['subroute'] ?? '';

$isManagerClassStudentsRead = $method === 'GET'
    && $id !== null
    && $id > 0
    && $subroute === 'students'
    && $currentUser['role'] === 'manager';

if ($currentUser['role'] !== 'admin' && !$isManagerClassStudentsRead) {
    jsonError('Accès interdit pour ce rôle.', 403);
}

/**
 * Lit le corps JSON de la requête.
 */
function getJsonInput(): array
{
    $input = json_decode(file_get_contents('php://input'), true);

    if (!is_array($input)) {
        jsonError('Corps JSON invalide.', 400);
    }

    return $input;
}

/**
 * Vérifie qu'une classe existe.
 */
function requireClass(PDO $db, int $id): array
{
    $stmt = $db->prepare(
        'SELECT * FROM classes WHERE id = :id LIMIT 1'
    );

    $stmt->execute(['id' => $id]);
    $class = $stmt->fetch();

    if (!$class) {
        jsonError('Classe introuvable.', 404);
    }

    return $class;
}

/**
 * Valide les données d'une classe.
 */
function validateClassData(array $data): array
{
    foreach (['name', 'code', 'level', 'room'] as $field) {
        if (isset($data[$field]) && !is_string($data[$field])) {
            jsonError('Le champ ' . $field . ' doit être une chaîne de caractères.', 422);
        }
    }

    $name = trim($data['name'] ?? '');

    if ($name === '') {
        jsonError('Le nom de la classe est obligatoire.', 422);
    }

    $capacity = $data['capacity'] ?? null;
    $lat = $data['lat'] ?? null;
    $lng = $data['lng'] ?? null;
    $radius = $data['radius'] ?? 50;

    if (
        $capacity !== null &&
        (
            filter_var($capacity, FILTER_VALIDATE_INT) === false ||
            (int) $capacity < 1
        )
    ) {
        jsonError('La capacité doit être un entier positif.', 422);
    }

    if (($lat === null) !== ($lng === null)) {
        jsonError(
            'La latitude et la longitude doivent être renseignées ensemble.',
            422
        );
    }

    if (
        $lat !== null &&
        (
            !is_numeric($lat) ||
            (float) $lat < -90 ||
            (float) $lat > 90
        )
    ) {
        jsonError('Latitude invalide.', 422);
    }

    if (
        $lng !== null &&
        (
            !is_numeric($lng) ||
            (float) $lng < -180 ||
            (float) $lng > 180
        )
    ) {
        jsonError('Longitude invalide.', 422);
    }

    if (
        filter_var($radius, FILTER_VALIDATE_INT) === false ||
        (int) $radius < 5 ||
        (int) $radius > 2000
    ) {
        jsonError(
            'Le rayon GPS doit être compris entre 5 et 2000 mètres.',
            422
        );
    }

    return [
        'name' => $name,
        'code' => trim($data['code'] ?? '') ?: null,
        'level' => trim($data['level'] ?? '') ?: null,
        'room' => trim($data['room'] ?? '') ?: null,
        'capacity' => $capacity,
        'latitude' => $lat,
        'longitude' => $lng,
        'radius' => (int) $radius,
    ];
}

/**
 * Liste toutes les classes avec leurs statistiques.
 */
if ($method === 'GET' && $id === null && $subroute === '') {
    $sql = "
        SELECT
            c.id,
            c.name,
            c.code,
            c.level,
            c.room,
            c.capacity,
            c.latitude AS lat,
            c.longitude AS lng,
            c.gps_radius_m AS radius,

            (
                SELECT COUNT(*)
                FROM users u
                WHERE u.class_id = c.id
                  AND u.role = 'student'
            ) AS studentCount,

            (
                SELECT CONCAT(m.first_name, ' ', m.last_name)
                FROM sessions ms
                INNER JOIN users m ON m.id = ms.manager_id
                WHERE ms.class_id = c.id
                  AND ms.status != 'cancelled'
                ORDER BY ms.starts_at DESC
                LIMIT 1
            ) AS managerName,

            COUNT(a.id) AS totalAttendance,

            COALESCE(
                SUM(
                    CASE
                        WHEN a.status IN ('present', 'late') THEN 1
                        ELSE 0
                    END
                ),
                0
            ) AS successfulAttendance

        FROM classes c

        LEFT JOIN sessions s
            ON s.class_id = c.id
            AND s.status != 'cancelled'

        LEFT JOIN attendance a
            ON a.session_id = s.id

        GROUP BY
            c.id,
            c.name,
            c.code,
            c.level,
            c.room,
            c.capacity,
            c.latitude,
            c.longitude,
            c.gps_radius_m

        ORDER BY c.name ASC
    ";

    $classes = $db->query($sql)->fetchAll();

    foreach ($classes as &$class) {
        $total = (int) $class['totalAttendance'];

        $class['id'] = (int) $class['id'];

        $class['capacity'] = $class['capacity'] !== null
            ? (int) $class['capacity']
            : null;

        $class['lat'] = $class['lat'] !== null
            ? (float) $class['lat']
            : null;

        $class['lng'] = $class['lng'] !== null
            ? (float) $class['lng']
            : null;

        $class['radius'] = (int) $class['radius'];
        $class['studentCount'] = (int) $class['studentCount'];

        $class['attendanceRate'] = $total > 0
            ? round(
                ((int) $class['successfulAttendance'] / $total) * 100,
                1
            )
            : 0;

        unset(
            $class['totalAttendance'],
            $class['successfulAttendance']
        );
    }

    unset($class);

    jsonResponse(200, $classes);
}

/**
 * Crée une classe.
 */
if ($method === 'POST' && $id === null && $subroute === '') {
    $data = validateClassData(getJsonInput());

    $stmt = $db->prepare("
        INSERT INTO classes (
            name,
            code,
            level,
            room,
            capacity,
            latitude,
            longitude,
            gps_radius_m
        ) VALUES (
            :name,
            :code,
            :level,
            :room,
            :capacity,
            :latitude,
            :longitude,
            :radius
        )
    ");

    $stmt->execute($data);

    jsonSuccess(
        'Classe créée.',
        ['id' => (int) $db->lastInsertId()],
        201
    );
}

/**
 * Modifie une classe.
 */
if (
    $method === 'PUT' &&
    $id !== null &&
    $id > 0 &&
    $subroute === ''
) {
    requireClass($db, $id);

    $data = validateClassData(getJsonInput());

    $stmt = $db->prepare("
        UPDATE classes SET
            name = :name,
            code = :code,
            level = :level,
            room = :room,
            capacity = :capacity,
            latitude = :latitude,
            longitude = :longitude,
            gps_radius_m = :radius
        WHERE id = :id
    ");

    $data['id'] = $id;

    $stmt->execute($data);

    jsonSuccess('Classe mise à jour.');
}

/**
 * Supprime une classe sans utilisateurs, cours ni séances associés.
 */
if (
    $method === 'DELETE' &&
    $id !== null &&
    $id > 0 &&
    $subroute === ''
) {
    requireClass($db, $id);

    $check = $db->prepare("
        SELECT
            (
                SELECT COUNT(*)
                FROM users
                WHERE class_id = :class_users
            ) AS users_count,

            (
                SELECT COUNT(*)
                FROM sessions
                WHERE class_id = :class_sessions
            ) AS sessions_count,

            (
                SELECT COUNT(*)
                FROM courses
                WHERE class_id = :class_courses
            ) AS courses_count
    ");

    $check->execute([
        'class_users' => $id,
        'class_sessions' => $id,
        'class_courses' => $id,
    ]);

    $counts = $check->fetch();

    if (
        (int) $counts['users_count'] > 0 ||
        (int) $counts['sessions_count'] > 0 ||
        (int) $counts['courses_count'] > 0
    ) {
        jsonError(
            'Impossible de supprimer cette classe : des utilisateurs, cours ou séances y sont encore rattachés.',
            409
        );
    }

    $stmt = $db->prepare(
        'DELETE FROM classes WHERE id = :id'
    );

    $stmt->execute(['id' => $id]);

    jsonSuccess('Classe supprimée.');
}

/**
 * Récupère les étudiants d'une classe.
 */
if (
    $method === 'GET' &&
    $id !== null &&
    $id > 0 &&
    $subroute === 'students'
) {
    requireClass($db, $id);

    if (
        $currentUser['role'] === 'manager'
        && (int) ($currentUser['classId'] ?? 0) !== $id
    ) {
        jsonError('Vous ne pouvez consulter que les étudiants de votre classe.', 403);
    }

    $stmt = $db->prepare("
        SELECT
            u.id,
            u.first_name AS firstName,
            u.last_name AS lastName,
            u.email,
            u.matricule,

            COUNT(a.id) AS totalAttendance,

            COALESCE(
                SUM(
                    CASE
                        WHEN a.status IN ('present', 'late') THEN 1
                        ELSE 0
                    END
                ),
                0
            ) AS successfulAttendance

        FROM users u

        LEFT JOIN sessions s
            ON s.class_id = u.class_id
            AND s.status != 'cancelled'

        LEFT JOIN attendance a
            ON a.session_id = s.id
            AND a.student_id = u.id

        WHERE u.class_id = :class_id
          AND u.role = 'student'

        GROUP BY
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.matricule

        ORDER BY
            u.last_name ASC,
            u.first_name ASC
    ");

    $stmt->execute(['class_id' => $id]);

    $students = $stmt->fetchAll();

    foreach ($students as &$student) {
        $total = (int) $student['totalAttendance'];

        $student['id'] = (int) $student['id'];

        $student['attendanceRate'] = $total > 0
            ? round(
                ((int) $student['successfulAttendance'] / $total) * 100,
                1
            )
            : 0;

        unset(
            $student['totalAttendance'],
            $student['successfulAttendance']
        );
    }

    unset($student);

    jsonResponse(200, $students);
}

jsonError('Méthode ou route non autorisée.', 405);
