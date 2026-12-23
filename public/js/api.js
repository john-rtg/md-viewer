async function parseJsonOrThrow(res) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || `Request failed with status ${res.status}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

export async function getTree(relPath) {
  const res = await fetch(`/api/tree?path=${encodeURIComponent(relPath)}`);
  return parseJsonOrThrow(res);
}

export async function getFile(relPath) {
  const res = await fetch(`/api/file?path=${encodeURIComponent(relPath)}`);
  return parseJsonOrThrow(res);
}

export async function saveFile(relPath, content, expectedMtimeMs) {
  const res = await fetch('/api/file', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: relPath, content, expectedMtimeMs }),
  });
  return parseJsonOrThrow(res);
}

export async function createFile(relPath) {
  const res = await fetch('/api/file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: relPath }),
  });
  return parseJsonOrThrow(res);
}

export async function getState() {
  const res = await fetch('/api/state');
  return parseJsonOrThrow(res);
}

export async function saveState(state) {
  const res = await fetch('/api/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state),
  });
  return parseJsonOrThrow(res);
}
