<?php
declare(strict_types=1);

/**
 * ClassTrack V2
 * Configuration de la connexion à MariaDB avec PDO.
 */

final class Database
{
    private const HOST = '127.0.0.1';
    private const PORT = '3306';
    private const NAME = 'classtrack_db';
    private const USER = 'root';
    private const PASS = '';

    private static ?PDO $connection = null;

    public static function connect(): PDO
    {
        if (self::$connection === null) {
            $dsn = sprintf(
                'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
                self::HOST,
                self::PORT,
                self::NAME
            );

            try {
                self::$connection = new PDO(
                    $dsn,
                    self::USER,
                    self::PASS,
                    [
                        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                        PDO::ATTR_EMULATE_PREPARES => false,
                    ]
                );
            } catch (PDOException $e) {
                error_log('[ClassTrack Database] ' . $e->getMessage());

                throw new RuntimeException(
                    'Impossible de se connecter à la base de données.'
                );
            }
        }

        return self::$connection;
    }
}
