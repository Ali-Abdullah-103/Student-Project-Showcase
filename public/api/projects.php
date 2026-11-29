<?php
declare(strict_types=1);
require __DIR__ . '/../../src/projects.php';

security_headers();
start_session();
$owner  = owner_key();
$method = $_SERVER['REQUEST_METHOD'];

$id = null;
if (isset($_GET['id'])) {
    $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
    if ($id === false || $id < 1) fail(400, 'Invalid project id.');
}

if ($method !== 'GET') require_csrf();            // every state-changing request needs the token

/** Load a project and make sure the current session owns it (403) – 404 if missing. */
function owned_project(int $id, string $owner): array
{
    $found = fetch_projects($id, $owner);
    if (!$found) fail(404, 'Project not found.');
    if (!$found[0]['mine']) fail(403, 'You can only change projects you submitted in this browser session.');
    return $found[0];
}

switch ($method) {
    case 'GET':
        $list = fetch_projects($id, $owner);
        if ($id !== null && !$list) fail(404, 'Project not found.');
        json_out(200, ['ok' => true, 'data' => $id !== null ? $list[0] : $list,
                       'meta' => ['categories' => CATEGORIES, 'semesters' => SEMESTERS]]);

    case 'POST':
        if ($id !== null && ($_GET['action'] ?? '') === 'like') {
            $st = db()->prepare('UPDATE projects SET likes = likes + 1 WHERE id = :id');
            $st->execute([':id' => $id]);
            if ($st->rowCount() === 0) fail(404, 'Project not found.');
            json_out(200, ['ok' => true, 'data' => fetch_projects($id, $owner)[0]]);
        }
        if ($id !== null) fail(400, 'Unknown action.');
        [$clean, $errors] = validate_project(read_json());
        if ($errors) fail(422, 'Please fix the highlighted fields.', $errors);
        $newId = insert_project($clean, $owner);
        json_out(201, ['ok' => true, 'data' => fetch_projects($newId, $owner)[0]]);

    case 'PUT':
        if ($id === null) fail(400, 'Project id is required.');
        owned_project($id, $owner);
        [$clean, $errors] = validate_project(read_json(), $id);
        if ($errors) fail(422, 'Please fix the highlighted fields.', $errors);
        update_project($id, $clean);
        json_out(200, ['ok' => true, 'data' => fetch_projects($id, $owner)[0]]);

    case 'DELETE':
        if ($id === null) fail(400, 'Project id is required.');
        owned_project($id, $owner);
        $st = db()->prepare('DELETE FROM projects WHERE id = :id');
        $st->execute([':id' => $id]);
        json_out(200, ['ok' => true, 'data' => ['deleted' => $id]]);

    default:
        header('Allow: GET, POST, PUT, DELETE');
        fail(405, 'Method not allowed.');
}
