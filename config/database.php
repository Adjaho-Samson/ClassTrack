<?php
declare(strict_types=1);

/**
 * ClassTrack V2
 * Connexion PDO à la base MariaDB existante.
 *
 * Les valeurs par défaut correspondent à un XAMPP local. Elles peuvent être
 * remplacées sans modifier le code avec CT_DB_HOST, CT_DB_PORT, CT_DB_NAME,
 * CT_DB_USER et CT_DB_PASS.
 */
final class Database
{
    private static ?PDO $connection = null;

    public static function connect(): PDO
    {
        if (self::$connection !== null) {
            return self::$connection;
        }

        $host = self::env('CT_DB_HOST', '127.0.0.1');
        $port = self::env('CT_DB_PORT', '3306');
        $name = self::env('CT_DB_NAME', 'classtrack_db');
        $user = self::env('CT_DB_USER', 'root');
        $pass = getenv('CT_DB_PASS');
        $pass = $pass === false ? '' : $pass;

        if (!ctype_digit($port) || (int) $port < 1 || (int) $port > 65535) {
            throw new RuntimeException('Le port MariaDB configuré est invalide.');
        }

        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            $host,
            $port,
            $name
        );

        try {
            self::$connection = new PDO(
                $dsn,
                $user,
                $pass,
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

        return self::$connection;
    }

    private static function env(string $name, string $default): string
    {
        $value = getenv($name);

        return $value === false || trim($value) === ''
            ? $default
            : trim($value);
    }
}
