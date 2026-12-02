<?php
declare(strict_types=1);

/**
 * ClassTrack V2
 * Gestion centralisée des réponses JSON de l'API.
 */

/**
 * Envoie une réponse JSON et termine l'exécution.
 */
function jsonResponse(
    int $statusCode,
    array $payload
): never {
    http_response_code($statusCode);

    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');

    echo json_encode(
        $payload,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );

    exit;
}

/**
 * Réponse en cas de succès.
 */
function jsonSuccess(
    string $message,
    mixed $data = null,
    int $statusCode = 200
): never {
    jsonResponse($statusCode, [
        'success' => true,
        'message' => $message,
        'data' => $data
    ]);
}

/**
 * Réponse en cas d'erreur.
 */
function jsonError(
    string $message,
    int $statusCode = 400,
    mixed $details = null
): never {
    $payload = [
        'success' => false,
        'message' => $message
    ];

    if ($details !== null) {
        $payload['details'] = $details;
    }

    jsonResponse($statusCode, $payload);
}
