<?php
declare(strict_types=1);

/* Les erreurs techniques sont journalisées, jamais affichées dans l'API. */
ini_set('display_errors', '0');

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
    header('Pragma: no-cache');
    header('X-Content-Type-Options: nosniff');

    echo json_encode(
        $payload,
        JSON_UNESCAPED_UNICODE
        | JSON_UNESCAPED_SLASHES
        | JSON_INVALID_UTF8_SUBSTITUTE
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
 * Code d'erreur par défaut, surchargeable pour les règles métier.
 */
function defaultErrorCode(int $statusCode): string
{
    return match ($statusCode) {
        400 => 'BAD_REQUEST',
        401 => 'UNAUTHENTICATED',
        403 => 'FORBIDDEN',
        404 => 'NOT_FOUND',
        405 => 'METHOD_NOT_ALLOWED',
        409 => 'INVALID_STATE',
        422 => 'VALIDATION',
        429 => 'RATE_LIMIT',
        default => $statusCode >= 500 ? 'SERVER_ERROR' : 'ERROR',
    };
}

/**
 * Réponse en cas d'erreur.
 */
function jsonError(
    string $message,
    int $statusCode = 400,
    mixed $details = null,
    ?string $code = null
): never {
    $payload = [
        'success' => false,
        'code' => $code ?? defaultErrorCode($statusCode),
        'message' => $message
    ];

    if ($details !== null) {
        $payload['details'] = $details;
    }

    jsonResponse($statusCode, $payload);
}

/* Dernier filet de sécurité pour les exceptions non interceptées par une route. */
set_exception_handler(static function (Throwable $e): void {
    error_log('[ClassTrack API] ' . $e->getMessage());

    if (!headers_sent()) {
        jsonError(
            'Une erreur interne est survenue. Veuillez réessayer.',
            500,
            null,
            'SERVER_ERROR'
        );
    }

    echo json_encode([
        'success' => false,
        'code' => 'SERVER_ERROR',
        'message' => 'Une erreur interne est survenue. Veuillez réessayer.',
    ]);
});
