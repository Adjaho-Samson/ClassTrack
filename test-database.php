<?php

require_once __DIR__ . '/config/database.php';

try {
    $db = Database::connect();

    $result = $db->query('SELECT DATABASE() AS database_name');

    $data = $result->fetch();

    echo 'Connexion réussie !<br>';
    echo 'Base utilisée : ' . htmlspecialchars($data['database_name']);

} catch (Throwable $e) {
    http_response_code(500);
    echo 'Erreur : ' . htmlspecialchars($e->getMessage());
}