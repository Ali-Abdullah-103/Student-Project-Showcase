<?php
declare(strict_types=1);

const CATEGORIES = ['Web App', 'Mobile App', 'Machine Learning', 'Game', 'IoT / Embedded', 'Data Visualization'];
const SEMESTERS  = ['Fall 2025', 'Spring 2026', 'Fall 2026'];

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $path = getenv('SHOWCASE_DB') ?: __DIR__ . '/../data/showcase.sqlite';
    if (!is_dir(dirname($path))) {
        mkdir(dirname($path), 0775, true);
    }
    $pdo = new PDO('sqlite:' . $path, null, null, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');
    $pdo->exec(file_get_contents(__DIR__ . '/../db/schema.sql'));
    return $pdo;
}

/** HTML-encode text for output in HTML context. */
function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_set_cookie_params([
        'lifetime' => 60 * 60 * 24 * 30,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => !empty($_SERVER['HTTPS']),
    ]);
    session_name('SPSESSID');
    session_start();
    if (empty($_SESSION['owner'])) {
        $_SESSION['owner'] = bin2hex(random_bytes(16));   // identifies who may edit/delete what they created
    }
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
}

function owner_key(): string { start_session(); return $_SESSION['owner']; }
function csrf_token(): string { start_session(); return $_SESSION['csrf']; }

function security_headers(): void
{
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: same-origin');
    header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'self'; form-action 'self'");
}

function json_out(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(int $status, string $message, array $errors = []): never
{
    json_out($status, ['ok' => false, 'message' => $message, 'errors' => (object) $errors]);
}

function require_csrf(): void
{
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($sent) || $sent === '' || !hash_equals(csrf_token(), $sent)) {
        fail(403, 'Invalid or missing CSRF token. Reload the page and try again.');
    }
}

function read_json(): array
{
    $raw = file_get_contents('php://input', false, null, 0, 20001);
    if ($raw === false || $raw === '' || strlen($raw) > 20000) {
        fail(400, 'Request body is missing or too large.');
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        fail(400, 'Request body must be a JSON object.');
    }
    return $data;
}

set_exception_handler(function (Throwable $t): void {
    error_log((string) $t);                        // details go to the server log only
    if (!headers_sent()) {
        json_out(500, ['ok' => false, 'message' => 'Unexpected server error.', 'errors' => (object) []]);
    }
});
