<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

function normalise_text(string $s): string
{
    return mb_strtolower(trim(preg_replace('/\s+/u', ' ', $s) ?? ''), 'UTF-8');
}

function split_list(mixed $v): array
{
    $items = is_array($v) ? $v : explode(',', is_string($v) ? $v : '');
    $out = [];
    foreach ($items as $i) {
        if (is_string($i) && trim($i) !== '') {
            $out[] = trim($i);
        }
    }
    return $out;
}

function title_exists(string $title, string $semester, ?int $ignoreId): bool
{
    $st = db()->prepare('SELECT COUNT(*) FROM projects WHERE title_key = :k AND semester = :s AND id <> :id');
    $st->execute([':k' => normalise_text($title), ':s' => $semester, ':id' => $ignoreId ?? 0]);
    return (int) $st->fetchColumn() > 0;
}

/** Server-side validation. Returns [cleanData, errorsByField]. */
function validate_project(array $in, ?int $ignoreId = null): array
{
    $err = [];
    $str = fn(string $k): string => isset($in[$k]) && is_string($in[$k]) ? trim($in[$k]) : '';

    $title = $str('title');
    $len = mb_strlen($title);
    if ($title === '') $err['title'] = 'Title is required.';
    elseif ($len < 4 || $len > 60) $err['title'] = 'Title must be 4–60 characters.';

    $category = $str('category');
    if (!in_array($category, CATEGORIES, true)) $err['category'] = 'Choose a valid category.';
    $semester = $str('semester');
    if (!in_array($semester, SEMESTERS, true)) $err['semester'] = 'Choose a valid semester.';

    if (!isset($err['title']) && !isset($err['semester']) && title_exists($title, $semester, $ignoreId)) {
        $err['title'] = "\"$title\" already exists in $semester. Choose another title.";
    }

    $course = strtoupper($str('course'));
    if (!preg_match('/^[A-Z]{2,4}-?[0-9]{3}$/', $course)) $err['course'] = 'Course code must look like CS344 or SE-312.';

    $summary = $str('summary');
    $sl = mb_strlen($summary);
    if ($sl < 20 || $sl > 240) $err['summary'] = 'Summary must be 20–240 characters.';

    $tags = array_values(array_unique(split_list($in['tags'] ?? [])));
    if (count($tags) < 1 || count($tags) > 6) $err['tags'] = 'Provide 1–6 technologies.';
    elseif (array_filter($tags, fn($t) => mb_strlen($t) > 20)) $err['tags'] = 'Each tag must be 20 characters or fewer.';

    $members = split_list($in['members'] ?? []);
    if (count($members) < 1 || count($members) > 4) {
        $err['members'] = 'Teams must have 1–4 members (you entered ' . count($members) . ').';
    } elseif (array_filter($members, fn($n) => mb_strlen($n) < 3 || !preg_match("/^[A-Za-z][A-Za-z .'-]*$/", $n))) {
        $err['members'] = 'Use full names with letters only.';
    } elseif (count(array_unique(array_map('normalise_text', $members))) !== count($members)) {
        $err['members'] = 'The same member is listed twice.';
    }

    $email = $str('email');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 120) $err['email'] = 'Enter a valid email address.';

    $repo = $str('repo');
    if ($repo !== '' && (!preg_match('#^https://github\.com/[^/\s]+/[^/\s]+$#', $repo) || mb_strlen($repo) > 200)) {
        $err['repo'] = 'Use a GitHub link like https://github.com/user/repo';
    }
    $demo = $str('demo');
    if ($demo !== '' && (!preg_match('#^https?://#i', $demo) || !filter_var($demo, FILTER_VALIDATE_URL) || mb_strlen($demo) > 200)) {
        $err['demo'] = 'Enter a full http(s) URL.';
    }

    return [compact('title', 'category', 'semester', 'course', 'summary', 'tags', 'members', 'email', 'repo', 'demo'), $err];
}

function fetch_projects(?int $id, string $owner): array
{
    $pdo = db();
    if ($id !== null) {
        $st = $pdo->prepare('SELECT * FROM projects WHERE id = :id');
        $st->execute([':id' => $id]);
    } else {
        $st = $pdo->query('SELECT * FROM projects ORDER BY added DESC, id DESC');
    }
    $rows = $st->fetchAll();
    if (!$rows) return [];
    $members = $tags = [];
    foreach ($pdo->query('SELECT project_id, name FROM project_members ORDER BY project_id, position') as $m) $members[$m['project_id']][] = $m['name'];
    foreach ($pdo->query('SELECT project_id, tag FROM project_tags ORDER BY rowid') as $t) $tags[$t['project_id']][] = $t['tag'];
    return array_map(fn($r) => [
        'id' => (int) $r['id'], 'title' => $r['title'], 'category' => $r['category'], 'semester' => $r['semester'],
        'course' => $r['course'], 'summary' => $r['summary'], 'email' => $r['email'], 'repo' => $r['repo'], 'demo' => $r['demo'],
        'likes' => (int) $r['likes'], 'added' => $r['added'],
        'tags' => $tags[$r['id']] ?? [], 'members' => $members[$r['id']] ?? [],
        'featured' => $r['repo'] !== '' && $r['demo'] !== '',        // rule: both links required
        'mine' => $r['owner_key'] !== null && hash_equals($r['owner_key'], $owner),
    ], $rows);
}

function save_children(int $id, array $c): void
{
    $pdo = db();
    $pdo->prepare('DELETE FROM project_members WHERE project_id = :id')->execute([':id' => $id]);
    $pdo->prepare('DELETE FROM project_tags WHERE project_id = :id')->execute([':id' => $id]);
    $m = $pdo->prepare('INSERT INTO project_members (project_id, position, name) VALUES (:id, :p, :n)');
    foreach ($c['members'] as $i => $name) $m->execute([':id' => $id, ':p' => $i, ':n' => $name]);
    $t = $pdo->prepare('INSERT INTO project_tags (project_id, tag) VALUES (:id, :t)');
    foreach ($c['tags'] as $tag) $t->execute([':id' => $id, ':t' => $tag]);
}

function insert_project(array $c, ?string $owner, int $likes = 0, ?string $added = null): int
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare('INSERT INTO projects (title, title_key, category, semester, course, summary, email, repo, demo, likes, added, owner_key)
            VALUES (:title, :key, :category, :semester, :course, :summary, :email, :repo, :demo, :likes, :added, :owner)');
        $st->execute([
            ':title' => $c['title'], ':key' => normalise_text($c['title']), ':category' => $c['category'], ':semester' => $c['semester'],
            ':course' => $c['course'], ':summary' => $c['summary'], ':email' => $c['email'], ':repo' => $c['repo'], ':demo' => $c['demo'],
            ':likes' => $likes, ':added' => $added ?? date('Y-m-d'), ':owner' => $owner,
        ]);
        $id = (int) $pdo->lastInsertId();
        save_children($id, $c);
        $pdo->commit();
        return $id;
    } catch (Throwable $t) {
        $pdo->rollBack();
        throw $t;
    }
}

function update_project(int $id, array $c): void
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare('UPDATE projects SET title=:title, title_key=:key, category=:category, semester=:semester, course=:course,
            summary=:summary, email=:email, repo=:repo, demo=:demo WHERE id=:id');
        $st->execute([
            ':title' => $c['title'], ':key' => normalise_text($c['title']), ':category' => $c['category'], ':semester' => $c['semester'],
            ':course' => $c['course'], ':summary' => $c['summary'], ':email' => $c['email'], ':repo' => $c['repo'], ':demo' => $c['demo'], ':id' => $id,
        ]);
        save_children($id, $c);
        $pdo->commit();
    } catch (Throwable $t) {
        $pdo->rollBack();
        throw $t;
    }
}
