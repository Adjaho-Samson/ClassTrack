<?php
declare(strict_types=1);

require_once __DIR__ . '/../helpers/response.php';

$route = trim($_GET['route'] ?? '', '/');

$routes = [
    'auth/login' => __DIR__ . '/auth/login.php',
    'auth/me' => __DIR__ . '/auth/me.php',
    'auth/logout' => __DIR__ . '/auth/logout.php',
    'dashboard' => __DIR__ . '/dashboard.php',
];

/*
|--------------------------------------------------------------------------
| Routes Classes
|--------------------------------------------------------------------------
*/
if ($route === 'classes') {
    require __DIR__ . '/classes-controller/index.php';
}

if (preg_match('#^classes/([1-9][0-9]*)$#', $route, $matches)) {
    $_GET['id'] = $matches[1];
    $_GET['subroute'] = '';
    require __DIR__ . '/classes-controller/index.php';
}

if (preg_match('#^classes/([1-9][0-9]*)/students$#', $route, $matches)) {
    $_GET['id'] = $matches[1];
    $_GET['subroute'] = 'students';
    require __DIR__ . '/classes-controller/index.php';
}

/*
|--------------------------------------------------------------------------
| Routes Utilisateurs
|--------------------------------------------------------------------------
*/
if (in_array($route, ['users', 'students', 'managers'], true)) {
    $_GET['resource'] = $route;
    $_GET['id'] = null;
    $_GET['subroute'] = '';
    require __DIR__ . '/users-controller/index.php';
}

if (
    preg_match(
        '#^(users|students)/([1-9][0-9]*)(?:/(active))?$#',
        $route,
        $matches
    )
) {
    $_GET['resource'] = $matches[1];
    $_GET['id'] = $matches[2];
    $_GET['subroute'] = $matches[3] ?? '';
    require __DIR__ . '/users-controller/index.php';
}

/*
|--------------------------------------------------------------------------
| Routes simples
|--------------------------------------------------------------------------
*/
if (!isset($routes[$route])) {
    jsonError('Route API introuvable.', 404);
}

require $routes[$route];
