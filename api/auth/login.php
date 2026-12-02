<?php
declare(strict_types=1);

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../helpers/response.php';

// Seules les requêtes POST sont autorisées.
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    jsonError('Méthode non autorisée.', 405);
}

// Récupération des données JSON.
$input = json_decode(file_get_contents('php://input'), true);

if (!is_array($input)) {
    jsonError('Corps de requête invalide.', 400);
}

$email = isset($input['email']) && is_string($input['email'])
    ? strtolower(trim($input['email']))
    : '';
$password = $input['password'] ?? '';
$remember = filter_var(
    $input['remember'] ?? false,
    FILTER_VALIDATE_BOOLEAN
);

// Validation des champs.
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonError('Adresse e-mail invalide.', 422);
}

if (!is_string($password) || $password === '') {
    jsonError('Le mot de passe est obligatoire.', 422);
}

try {
    $db = Database::connect();

    // Recherche de l'utilisateur.
    $stmt = $db->prepare("
        SELECT
            id,
            first_name,
            last_name,
            email,
            password_hash,
            role,
            class_id,
            matricule,
            phone,
            is_active
        FROM users
        WHERE email = :email
        LIMIT 1
    ");

    $stmt->execute(['email' => $email]);

    $user = $stmt->fetch();

    // Vérification du compte et du mot de passe.
    if (
        !$user ||
        !password_verify($password, $user['password_hash'])
    ) {
        jsonError(
            'Email ou mot de passe incorrect.',
            401,
            null,
            'INVALID_CREDENTIALS'
        );
    }

    if (!(bool) $user['is_active']) {
        jsonError(
            'Ce compte a été désactivé.',
            403,
            null,
            'ACCOUNT_DISABLED'
        );
    }

    // Génération d'un jeton aléatoire sécurisé.
    $token = bin2hex(random_bytes(32));

    // Seul le hash du jeton sera conservé en base.
    $tokenHash = hash('sha256', $token);

    // Durée de validité du jeton.
    $expiresAt = $remember
        ? new DateTimeImmutable('+30 days')
        : new DateTimeImmutable('+8 hours');

    $expiresAtFormatted = $expiresAt->format('Y-m-d H:i:s');

    // Enregistrement du jeton.
    $insert = $db->prepare("
        INSERT INTO api_tokens (
            user_id,
            token_hash,
            expires_at
        ) VALUES (
            :user_id,
            :token_hash,
            :expires_at
        )
    ");

    $insert->execute([
        'user_id' => $user['id'],
        'token_hash' => $tokenHash,
        'expires_at' => $expiresAtFormatted
    ]);

    // Informations publiques de l'utilisateur.
    $publicUser = [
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

    // Réponse attendue par le frontend.
    jsonResponse(200, [
        'success' => true,
        'message' => 'Connexion réussie.',
        'token' => $token,
        'user' => $publicUser
    ]);

} catch (Throwable $e) {
    error_log('[ClassTrack Login] ' . $e->getMessage());

    jsonError(
        'Une erreur est survenue lors de la connexion.',
        500
    );
}