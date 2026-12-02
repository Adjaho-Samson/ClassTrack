<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/response.php';

/**
 * Récupère le token Bearer envoyé par le frontend.
 */
function getBearerToken(): ?string
{
    $headers = function_exists('getallheaders')
        ? getallheaders()
        : [];

    $authorization = $headers['Authorization']
        ?? $headers['authorization']
        ?? $_SERVER['HTTP_AUTHORIZATION']
        ?? '';

    if (preg_match('/^Bearer\s+(\S+)$/i', trim($authorization), $matches)) {
        return $matches[1];
    }

    return null;
}

/**
 * Vérifie le token et retourne l'utilisateur connecté.
 */
function requireAuth(): array
{
    $token = getBearerToken();

    if ($token === null) {
        jsonError('Authentification requise.', 401);
    }

    $db = Database::connect();

    $tokenHash = hash('sha256', $token);

    $sql = "
        SELECT
            t.id AS token_id,
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            u.class_id,
            u.matricule,
            u.phone
        FROM api_tokens t
        INNER JOIN users u ON u.id = t.user_id
        WHERE t.token_hash = :token_hash
          AND t.expires_at > NOW()
          AND t.revoked_at IS NULL
          AND u.is_active = 1
        LIMIT 1
    ";

    $stmt = $db->prepare($sql);
    $stmt->execute(['token_hash' => $tokenHash]);

    $user = $stmt->fetch();

    if (!$user) {
        jsonError('Token invalide ou expiré.', 401);
    }

    $update = $db->prepare(
        'UPDATE api_tokens SET last_used_at = NOW() WHERE id = :id'
    );

    $update->execute(['id' => $user['token_id']]);

    return [
        'id' => (int) $user['id'],
        'firstName' => $user['first_name'],
        'lastName' => $user['last_name'],
        'email' => $user['email'],
        'role' => $user['role'],
        'classId' => $user['class_id'] !== null
            ? (int) $user['class_id']
            : null,
        'matricule' => $user['matricule'],
        'phone' => $user['phone']
    ];
}

/**
 * Vérifie que l'utilisateur possède l'un des rôles autorisés.
 */
function requireRole(array $allowedRoles): array
{
    $user = requireAuth();

    if (!in_array($user['role'], $allowedRoles, true)) {
        jsonError('Accès interdit pour ce rôle.', 403);
    }

    return $user;
}
