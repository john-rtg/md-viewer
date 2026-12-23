const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server');
const { DEFAULT_STATE } = require('../lib/appState');

function makeFixture() {
  const websRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-webs-'));
  fs.writeFileSync(path.join(websRoot, 'notes.md'), '# notes');
  fs.writeFileSync(path.join(websRoot, 'image.png'), 'binary');
  fs.mkdirSync(path.join(websRoot, 'sub'));
  fs.writeFileSync(path.join(websRoot, 'sub', 'a.md'), '# a');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-state-'));
  return { websRoot, stateDir };
}

async function withServer(t, fn) {
  const { websRoot, stateDir } = makeFixture();
  const app = createApp({ websRoot, stateDir });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    await fn(base, { websRoot, stateDir });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/tree lists the fixture root', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/api/tree?path=`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.entries, [
      { name: 'sub', path: 'sub', type: 'folder' },
      { name: 'notes.md', path: 'notes.md', type: 'file' },
    ]);
  });
});

test('GET /api/tree rejects a path-traversal attempt with 400', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/api/tree?path=..%2F..%2Fetc`);
    assert.equal(res.status, 400);
  });
});

test('GET /api/file returns content and mtimeMs for an existing file', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/api/file?path=notes.md`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.content, '# notes');
    assert.equal(typeof body.mtimeMs, 'number');
  });
});

test('GET /api/file rejects a non-markdown path with 400', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/api/file?path=image.png`);
    assert.equal(res.status, 400);
  });
});

test('PUT /api/file saves new content when expectedMtimeMs matches', async (t) => {
  await withServer(t, async (base) => {
    const getRes = await fetch(`${base}/api/file?path=notes.md`);
    const { mtimeMs } = await getRes.json();

    const putRes = await fetch(`${base}/api/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'notes.md', content: 'updated', expectedMtimeMs: mtimeMs }),
    });
    assert.equal(putRes.status, 200);

    const followUp = await fetch(`${base}/api/file?path=notes.md`);
    const followUpBody = await followUp.json();
    assert.equal(followUpBody.content, 'updated');
  });
});

test('PUT /api/file returns 409 with current content on a stale expectedMtimeMs', async (t) => {
  await withServer(t, async (base) => {
    const putRes = await fetch(`${base}/api/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'notes.md', content: 'updated', expectedMtimeMs: 1 }),
    });
    assert.equal(putRes.status, 409);
    const body = await putRes.json();
    assert.equal(body.currentContent, '# notes');
    assert.equal(typeof body.currentMtimeMs, 'number');
  });
});

test('POST /api/file creates a new file then 409s on a second create', async (t) => {
  await withServer(t, async (base) => {
    const createRes = await fetch(`${base}/api/file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'new.md' }),
    });
    assert.equal(createRes.status, 201);

    const dupeRes = await fetch(`${base}/api/file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'new.md' }),
    });
    assert.equal(dupeRes.status, 409);
  });
});

test('GET /api/state returns defaults on first run', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/api/state`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, DEFAULT_STATE);
  });
});

test('PUT /api/state persists and GET /api/state reflects it', async (t) => {
  await withServer(t, async (base) => {
    const newState = { theme: 'dark', recentFolders: [], openTabs: [], activeTab: null };
    const putRes = await fetch(`${base}/api/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newState),
    });
    assert.equal(putRes.status, 200);

    const getRes = await fetch(`${base}/api/state`);
    const body = await getRes.json();
    assert.deepEqual(body, newState);
  });
});

test('PUT /api/file accepts a payload larger than the old 100KB default limit', async (t) => {
  await withServer(t, async (base) => {
    const getRes = await fetch(`${base}/api/file?path=notes.md`);
    const { mtimeMs } = await getRes.json();

    const bigContent = 'x'.repeat(150000);
    const putRes = await fetch(`${base}/api/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'notes.md', content: bigContent, expectedMtimeMs: mtimeMs }),
    });
    assert.equal(putRes.status, 200);
  });
});

test('responses include a Content-Security-Policy header restricting to self', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/`);
    const csp = res.headers.get('content-security-policy');
    assert.ok(csp, 'expected a Content-Security-Policy header');
    assert.match(csp, /default-src 'self'/);
  });
});

test('rejects a request whose Host header is not loopback (DNS rebinding protection)', async (t) => {
  await withServer(t, async (base) => {
    const { port } = new URL(base);
    const result = await new Promise((resolve, reject) => {
      const req = http.request(
        { hostname: '127.0.0.1', port, path: '/healthz', method: 'GET', headers: { Host: 'evil.example' } },
        (res) => {
          let body = '';
          res.on('data', (chunk) => (body += chunk));
          res.on('end', () => resolve({ status: res.statusCode, body }));
        }
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(result.status, 403);
  });
});

test('allows a request whose Host header is 127.0.0.1 with the mapped port', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/healthz`);
    assert.equal(res.status, 200);
  });
});

test('a filename containing a literal % round-trips through create/list/read/write', async (t) => {
  await withServer(t, async (base) => {
    const createRes = await fetch(`${base}/api/file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '100%.md' }),
    });
    assert.equal(createRes.status, 201);

    const treeRes = await fetch(`${base}/api/tree?path=`);
    const tree = await treeRes.json();
    assert.ok(tree.entries.some((e) => e.name === '100%.md'));

    const readRes = await fetch(`${base}/api/file?path=${encodeURIComponent('100%.md')}`);
    assert.equal(readRes.status, 200);

    const { mtimeMs } = await readRes.json();
    const writeRes = await fetch(`${base}/api/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '100%.md', content: 'updated', expectedMtimeMs: mtimeMs }),
    });
    assert.equal(writeRes.status, 200);
  });
});

test('GET /api/asset serves an image file with the right content-type', async (t) => {
  await withServer(t, async (base, { websRoot }) => {
    fs.mkdirSync(path.join(websRoot, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(websRoot, 'assets', 'pic.png'), Buffer.from([1, 2, 3]));

    const res = await fetch(`${base}/api/asset?path=${encodeURIComponent('assets/pic.png')}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/png');
    const buf = Buffer.from(await res.arrayBuffer());
    assert.deepEqual(buf, Buffer.from([1, 2, 3]));
  });
});

test('GET /api/asset rejects a non-image extension and a traversal attempt', async (t) => {
  await withServer(t, async (base) => {
    const nonImage = await fetch(`${base}/api/asset?path=notes.md`);
    assert.equal(nonImage.status, 400);

    const traversal = await fetch(`${base}/api/asset?path=..%2F..%2Fetc%2Fx.png`);
    assert.equal(traversal.status, 400);
  });
});
