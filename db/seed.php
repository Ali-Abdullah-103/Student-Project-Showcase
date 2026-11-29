<?php
// Usage: php db/seed.php [--reset]   – creates the schema and loads the 8 sample projects from db/seed.json
declare(strict_types=1);
require __DIR__ . '/../src/projects.php';

$pdo = db();
if (in_array('--reset', $argv ?? [], true)) {
    $pdo->exec('DELETE FROM project_tags; DELETE FROM project_members; DELETE FROM projects; DELETE FROM sqlite_sequence');
}
if ((int) $pdo->query('SELECT COUNT(*) FROM projects')->fetchColumn() > 0) {
    echo "Database already has projects – use --reset to reload.\n";
    exit(0);
}
$rows = json_decode(file_get_contents(__DIR__ . '/seed.json'), true, 512, JSON_THROW_ON_ERROR);
foreach ($rows as $r) {
    [$clean, $errors] = validate_project($r);
    if ($errors) { fwrite(STDERR, "Seed '{$r['title']}' invalid: " . json_encode($errors) . "\n"); exit(1); }
    insert_project($clean, null, (int) $r['likes'], $r['added']);   // owner NULL = nobody can edit seeded records
}
echo 'Seeded ' . count($rows) . " projects.\n";
