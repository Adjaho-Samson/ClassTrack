<?php
declare(strict_types=1);

require_once __DIR__ . '/../../helpers/auth.php';
require_once __DIR__ . '/../../helpers/response.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    jsonError('Méthode non autorisée.', 405);
}

try {
    $user = requireAuth();

    jsonResponse(200, [
        'success' => true,
        'message' => 'Session valide.',
        'user' => $user
    ]);
} catch (Throwable $e) {
    error_log('[ClassTrack Auth Me] ' . $e->getMessage());

    jsonError(
        'Impossible de vérifier la session.',
        500
    );
}
