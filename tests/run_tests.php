<?php
// Usage: php tests/run_tests.php
// Starts a throw-away PHP server on port 8099 with a temporary seeded SQLite file and runs HTTP tests against the JSON API.
declare(strict_types=1);

$root = dirname(__DIR__);
$dbFile = sys_get_temp_dir() . '/showcase-test-' . getmypid() . '.sqlite';
@unlink($dbFile);
putenv("SHOWCASE_DB=$dbFile");
passthru('php ' . escapeshellarg("$root/db/seed.php") . ' --reset');

$port = 8099;
$server = proc_open(['php', '-S', "127.0.0.1:$port", '-t', "$root/public"], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes, null, ['SHOWCASE_DB' => $dbFile, 'PATH' => getenv('PATH')]);
register_shutdown_function(function () use ($server, $dbFile) { proc_terminate($server); @unlink($dbFile); });
for ($i = 0; $i < 50; $i++) { if (@fsockopen('127.0.0.1', $port)) break; usleep(100000); }

/** Tiny HTTP client that keeps a cookie jar so each "browser" has its own session. */
final class Client
{
    public string $cookie = '';
    public string $csrf = '';
    public function __construct(private int $port) {}
    public function boot(): void
    {
        $r = $this->raw('GET', '/index.php');
        preg_match('/name="csrf-token" content="([a-f0-9]+)"/', $r['body'], $m);
        $this->csrf = $m[1] ?? '';
    }
    public function raw(string $method, string $path, ?string $body = null, array $headers = []): array
    {
        $h = array_merge($this->cookie ? ["Cookie: {$this->cookie}"] : [], $headers);
        $ctx = stream_context_create(['http' => ['method' => $method, 'header' => implode("\r\n", $h), 'content' => $body ?? '', 'ignore_errors' => true]]);
        $resp = file_get_contents("http://127.0.0.1:{$this->port}$path", false, $ctx);
        $status = 0;
        foreach ($http_response_header ?? [] as $line) {
            if (preg_match('#^HTTP/\S+ (\d{3})#', $line, $m)) $status = (int) $m[1];
            if (stripos($line, 'Set-Cookie:') === 0) $this->cookie = trim(explode(';', substr($line, 11))[0]);
        }
        return ['status' => $status, 'body' => (string) $resp, 'json' => json_decode((string) $resp, true)];
    }
    public function api(string $method, string $query = '', ?array $data = null, bool $csrf = true): array
    {
        $headers = ['Accept: application/json'];
        if ($data !== null) $headers[] = 'Content-Type: application/json';
        if ($csrf) $headers[] = 'X-CSRF-Token: ' . $this->csrf;
        return $this->raw($method, '/api/projects.php' . $query, $data !== null ? json_encode($data) : null, $headers);
    }
}

$valid = ['title' => 'Test Garden', 'category' => 'Web App', 'semester' => 'Fall 2026', 'course' => 'cs344',
          'summary' => 'A small project used by the automated tests to exercise the API.', 'tags' => ['PHP', 'SQLite'],
          'members' => ['Ali Abdullah'], 'email' => 'test@example.edu', 'repo' => 'https://github.com/demo/test', 'demo' => 'https://test.example.app'];

$pass = 0; $fail = 0;
function check(string $name, bool $ok, string $detail = ''): void
{
    global $pass, $fail;
    $ok ? $pass++ : $fail++;
    echo ($ok ? 'PASS' : 'FAIL') . "  $name" . ($ok ? '' : "  -> $detail") . "\n";
}

$a = new Client($port); $a->boot();
$b = new Client($port); $b->boot();

// 1. read
$r = $a->api('GET');
check('GET list returns the 8 seeded projects', $r['status'] === 200 && count($r['json']['data']) === 8, $r['body']);

// 2. invalid / missing input
$r = $a->api('POST', '', ['title' => 'ab', 'category' => 'Nope', 'members' => 'A,B,C,D,E']);
check('POST with invalid/missing input -> 422 with field errors',
    $r['status'] === 422 && isset($r['json']['errors']['title'], $r['json']['errors']['category'], $r['json']['errors']['members'], $r['json']['errors']['email']), $r['body']);

// 3. CSRF
$r = $a->api('POST', '', $valid, false);
check('POST without CSRF token -> 403', $r['status'] === 403, $r['body']);

// 4. create
$r = $a->api('POST', '', $valid);
$id = $r['json']['data']['id'] ?? 0;
check('POST valid project -> 201, owned by this session, featured',
    $r['status'] === 201 && $r['json']['data']['mine'] === true && $r['json']['data']['featured'] === true && $r['json']['data']['course'] === 'CS344', $r['body']);

// 5. duplicate title in same semester (case-insensitive)
$r = $a->api('POST', '', array_merge($valid, ['title' => '  test GARDEN ']));
check('Duplicate title in same semester -> 422', $r['status'] === 422 && isset($r['json']['errors']['title']), $r['body']);
$r = $a->api('POST', '', array_merge($valid, ['title' => 'Test Garden', 'semester' => 'Spring 2026']));
check('Same title in a different semester is allowed', $r['status'] === 201, $r['body']);
$otherId = $r['json']['data']['id'] ?? 0;

// 6. update own
$r = $a->api('PUT', "?id=$id", array_merge($valid, ['title' => 'Test Garden v2', 'demo' => '']));
check('PUT own project -> 200, title changed, no longer featured',
    $r['status'] === 200 && $r['json']['data']['title'] === 'Test Garden v2' && $r['json']['data']['featured'] === false, $r['body']);

// 7. unauthorized operations
$r = $b->api('PUT', "?id=$id", $valid);
check("PUT someone else's project -> 403", $r['status'] === 403, $r['body']);
$r = $b->api('DELETE', "?id=$id");
check("DELETE someone else's project -> 403", $r['status'] === 403, $r['body']);
$r = $a->api('DELETE', '?id=1');
check('DELETE a seeded (unowned) project -> 403', $r['status'] === 403, $r['body']);
$r = $a->api('PUT', '?id=99999', $valid);
check('PUT unknown id -> 404', $r['status'] === 404, $r['body']);
$r = $a->api('GET', '?id=abc');
check('GET with non-numeric id -> 400', $r['status'] === 400, $r['body']);

// 8. injection / XSS are stored as plain data
$r = $a->api('POST', '', array_merge($valid, ['title' => "x'); DROP TABLE projects;-- <b>", 'summary' => '<script>alert(1)</script> padding padding padding']));
$xssId = $r['json']['data']['id'] ?? 0;
$list = $a->api('GET');
check('SQL-injection text is stored literally and the table still works', $r['status'] === 201 && count($list['json']['data']) === 11, $r['body']);
check('Raw <script> never appears unescaped in the JSON body', !str_contains($list['body'], '<script>'), 'found raw <script>');

// 9. like
$before = $a->api('GET', '?id=2')['json']['data']['likes'];
$r = $b->api('POST', '?id=2&action=like');
check('POST like increments the counter', $r['status'] === 200 && $r['json']['data']['likes'] === $before + 1, $r['body']);

// 10. delete own
$r = $a->api('DELETE', "?id=$id");
$gone = $a->api('GET', "?id=$id");
check('DELETE own project -> 200, then GET -> 404', $r['status'] === 200 && $gone['status'] === 404, $r['body']);
$a->api('DELETE', "?id=$otherId"); $a->api('DELETE', "?id=$xssId");

echo "\n$pass passed, $fail failed\n";
exit($fail === 0 ? 0 : 1);
