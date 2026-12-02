<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$password = getenv('CT_ADMIN_PASSWORD');

if (!$password || strlen($password) < 12) {
    exit("Erreur : mot de passe absent ou trop court (12 caractères minimum).\n");
}

$email = 'admin@classtrack.local';

try {
    $db = Database::connect();

    // Vérifier que le compte n'existe pas déjà.
    $check = $db->prepare(
        'SELECT id FROM users WHERE email = :email'
    );

    $check->execute(['email' => $email]);

    if ($check->fetch()) {
        exit("Ce compte administrateur existe déjà.\n");
    }

    // Hacher le mot de passe.
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    // Créer le compte.
    $stmt = $db->prepare("
        INSERT INTO users (
            first_name,
            last_name,
            email,
            password_hash,
            role,
            is_active
        ) VALUES (
            :first_name,
            :last_name,
            :email,
            :password_hash,
            'admin',
            1
        )
    ");

    $stmt->execute([
        'first_name' => 'Administrateur',
        'last_name' => 'ClassTrack',
        'email' => $email,
        'password_hash' => $passwordHash
    ]);

    echo "Compte administrateur créé avec succès.\n";
    echo "Email : $email\n";
    echo "Identifiant utilisateur : " . $db->lastInsertId() . "\n";

} catch (Throwable $e) {
    error_log($e->getMessage());
    exit("Erreur lors de la création du compte.\n");
}