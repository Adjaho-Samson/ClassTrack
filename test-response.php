<?php
declare(strict_types=1);

require_once __DIR__ . '/helpers/response.php';

jsonSuccess(
    'ClassTrack API fonctionne correctement.',
    [
        'application' => 'ClassTrack',
        'version' => '2.0.0',
        'database' => 'classtrack_db'
    ]
);