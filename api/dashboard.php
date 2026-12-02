<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../helpers/response.php';
require_once __DIR__ . '/../helpers/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    jsonError('Méthode non autorisée.', 405);
}

// Seul l'administrateur peut consulter ce tableau de bord.
$user = requireRole(['admin']);

$db = Database::connect();

/**
 * Calcule les statistiques de présence.
 *
 * La jointure avec sessions permet de filtrer les présences
 * par date de séance.
 */
function getAttendanceStats(
    PDO $db,
    string $condition = '1 = 1',
    array $params = []
): array {
    $sql = "
        SELECT
            COUNT(a.id) AS total,
            COALESCE(SUM(a.status = 'present'), 0) AS present,
            COALESCE(SUM(a.status = 'late'), 0) AS late,
            COALESCE(SUM(a.status = 'absent'), 0) AS absent
        FROM attendance a
        INNER JOIN sessions s ON s.id = a.session_id
        WHERE $condition
    ";

    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    $row = $stmt->fetch();

    $total = (int) ($row['total'] ?? 0);
    $present = (int) ($row['present'] ?? 0);
    $late = (int) ($row['late'] ?? 0);
    $absent = (int) ($row['absent'] ?? 0);

    return [
        'present' => $present,
        'late' => $late,
        'absent' => $absent,
        'total' => $total,
        'rate' => $total > 0
            ? round((($present + $late) / $total) * 100, 1)
            : 0
    ];
}

// ==========================================
// 1. INDICATEURS GÉNÉRAUX
// ==========================================

$kpisStmt = $db->query("
    SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
        (SELECT COUNT(*) FROM classes) AS classes,
        (SELECT COUNT(*) FROM users WHERE role = 'manager') AS managers,
        (SELECT COUNT(*) FROM sessions WHERE status != 'cancelled') AS sessions,
        (SELECT COUNT(*) FROM users WHERE role = 'manager' AND is_active = 1) AS activeManagers,
        (SELECT COUNT(*) FROM sessions WHERE status = 'open') AS openSessions,
        (SELECT COUNT(*) FROM sessions WHERE DATE(starts_at) = CURDATE() AND status != 'cancelled') AS todaySessions
");

$kpis = $kpisStmt->fetch() ?: [];

$globalStats = getAttendanceStats($db);

$kpis = array_merge($kpis, [
    'attendanceRate' => $globalStats['rate'],
    'presents' => $globalStats['present'],
    'absences' => $globalStats['absent'],
    'lates' => $globalStats['late'],
    'totalRecords' => $globalStats['total']
]);

foreach ($kpis as $key => $value) {
    $kpis[$key] = (float) $value;

    if (floor($kpis[$key]) === $kpis[$key]) {
        $kpis[$key] = (int) $kpis[$key];
    }
}

// ==========================================
// 2. STATISTIQUES HEBDOMADAIRES
// ==========================================

$weekly = [];

$dayLabels = [
    'dim.',
    'lun.',
    'mar.',
    'mer.',
    'jeu.',
    'ven.',
    'sam.'
];

for ($i = 6; $i >= 0; $i--) {
    $date = date('Y-m-d', strtotime("-$i days"));

    $stats = getAttendanceStats(
        $db,
        'DATE(s.starts_at) = :date',
        ['date' => $date]
    );

    $weekly[] = [
        'label' => $dayLabels[(int) date('w', strtotime($date))],
        'date' => $date,
        'present' => $stats['present'],
        'late' => $stats['late'],
        'absent' => $stats['absent'],
        'total' => $stats['total'],
        'rate' => $stats['rate']
    ];
}

// ==========================================
// 3. STATISTIQUES PAR CLASSE
// ==========================================

$classesStmt = $db->query("
    SELECT
        c.id,
        c.name,

        (
            SELECT COUNT(*)
            FROM users u
            WHERE u.class_id = c.id
              AND u.role = 'student'
        ) AS students,

        COALESCE(SUM(a.status = 'present'), 0) AS present,
        COALESCE(SUM(a.status = 'late'), 0) AS late,
        COALESCE(SUM(a.status = 'absent'), 0) AS absent,
        COUNT(a.id) AS total

    FROM classes c

    LEFT JOIN sessions s
        ON s.class_id = c.id
        AND s.status != 'cancelled'

    LEFT JOIN attendance a
        ON a.session_id = s.id

    GROUP BY c.id, c.name
");

$topClasses = [];

foreach ($classesStmt->fetchAll() as $class) {
    $total = (int) $class['total'];
    $present = (int) $class['present'];
    $late = (int) $class['late'];

    $topClasses[] = [
        'id' => (int) $class['id'],
        'name' => $class['name'],
        'code' => null,
        'students' => (int) $class['students'],

        'rate' => $total > 0
            ? round((($present + $late) / $total) * 100, 1)
            : 0,

        'present' => $present,
        'late' => $late,
        'absent' => (int) $class['absent'],
        'total' => $total
    ];
}

usort(
    $topClasses,
    fn($a, $b) => $b['rate'] <=> $a['rate']
);

// ==========================================
// 4. SIX SÉANCES RÉCENTES
// ==========================================

$sessionsStmt = $db->query("
    SELECT
        s.id,
        s.title,
        s.starts_at,
        s.ends_at,
        s.status,

        c.name AS className,
        co.name AS courseName,

        CONCAT(u.first_name, ' ', u.last_name) AS managerName,

        COUNT(a.id) AS scanned,

        COALESCE(SUM(a.status = 'present'), 0) AS present,
        COALESCE(SUM(a.status = 'late'), 0) AS late,
        COALESCE(SUM(a.status = 'absent'), 0) AS absent

    FROM sessions s

    INNER JOIN classes c
        ON c.id = s.class_id

    INNER JOIN courses co
        ON co.id = s.course_id

    INNER JOIN users u
        ON u.id = s.manager_id

    LEFT JOIN attendance a
        ON a.session_id = s.id

    WHERE s.status != 'cancelled'

    GROUP BY
        s.id,
        s.title,
        s.starts_at,
        s.ends_at,
        s.status,
        c.name,
        co.name,
        u.first_name,
        u.last_name

    ORDER BY s.starts_at DESC

    LIMIT 6
");

$recentSessions = [];

foreach ($sessionsStmt->fetchAll() as $session) {
    $scanned = (int) $session['scanned'];
    $present = (int) $session['present'];
    $late = (int) $session['late'];

    $recentSessions[] = [
        'id' => (int) $session['id'],
        'title' => $session['title'],

        'date' => date(
            'Y-m-d',
            strtotime($session['starts_at'])
        ),

        'start' => date(
            'H:i',
            strtotime($session['starts_at'])
        ),

        'end' => date(
            'H:i',
            strtotime($session['ends_at'])
        ),

        'status' => $session['status'],
        'className' => $session['className'],
        'courseName' => $session['courseName'],
        'managerName' => $session['managerName'],

        'scanned' => $scanned,
        'present' => $present,
        'late' => $late,
        'absent' => (int) $session['absent'],

        'attendanceRate' => $scanned > 0
            ? round((($present + $late) / $scanned) * 100, 1)
            : 0
    ];
}

// ==========================================
// 5. CINQ DERNIÈRES DEMANDES DE CORRECTION
// ==========================================

$correctionsStmt = $db->query("
    SELECT
        ac.id,
        ac.requested_status,
        ac.status,
        ac.reason,
        ac.created_at,

        a.status AS previousStatus,

        CONCAT(
            student.first_name,
            ' ',
            student.last_name
        ) AS studentName,

        co.name AS courseName

    FROM attendance_corrections ac

    INNER JOIN attendance a
        ON a.id = ac.attendance_id

    INNER JOIN users student
        ON student.id = ac.requested_by

    INNER JOIN sessions s
        ON s.id = a.session_id

    INNER JOIN courses co
        ON co.id = s.course_id

    ORDER BY ac.created_at DESC

    LIMIT 5
");

$recentCorrections = [];

foreach ($correctionsStmt->fetchAll() as $correction) {
    $recentCorrections[] = [
        'id' => (int) $correction['id'],
        'studentName' => $correction['studentName'],
        'courseName' => $correction['courseName'],
        'previousStatus' => $correction['previousStatus'],
        'newStatus' => $correction['requested_status'],
        'status' => $correction['status'],
        'reason' => $correction['reason'],
        'createdAt' => $correction['created_at']
    ];
}

// ==========================================
// 6. ÉVOLUTION DU TAUX DE PRÉSENCE
// ==========================================

$rateTrend = count($weekly) > 1
    ? round(
        $weekly[count($weekly) - 1]['rate']
        - $weekly[0]['rate'],
        1
    )
    : 0;

// ==========================================
// 7. RÉPONSE JSON
// ==========================================

jsonResponse(200, [
    'kpis' => $kpis,
    'weekly' => $weekly,

    'breakdown' => [
        'present' => $globalStats['present'],
        'late' => $globalStats['late'],
        'absent' => $globalStats['absent']
    ],

    'topClasses' => $topClasses,
    'recentSessions' => $recentSessions,
    'recentCorrections' => $recentCorrections,
    'rateTrend' => $rateTrend
]);
