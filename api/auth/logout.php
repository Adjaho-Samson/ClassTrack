<?php
declare(strict_types=1);

require_once __DIR__ . '/../../helpers/auth.php';
require_once __DIR__ . '/../../helpers/response.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    jsonError('Méthode non autorisée.', 405);
}

try {
    $user = requireAuth();
    $token = getBearerToken();

    if ($token === null) {
        jsonError('Authentification requise.', 401);
    }

    $db = Database::connect();
    $stmt = $db->prepare(
        'UPDATE api_tokens
         SET revoked_at = NOW()
         WHERE token_hash = :token_hash
           AND user_id = :user_id
           AND revoked_at IS NULL'
    );

    $stmt->execute([
        'token_hash' => hash('sha256', $token),
        'user_id' => $user['id'],
    ]);

    jsonResponse(200, [
        'success' => true,
        'message' => 'Déconnexion réussie.',
        'revoked' => $stmt->rowCount() > 0,
    ]);
} catch (Throwable $e) {
    error_log('[ClassTrack Logout] ' . $e->getMessage());

    jsonError(
        'Une erreur est survenue lors de la déconnexion.',
        500
    );
}
