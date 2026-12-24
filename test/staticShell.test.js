const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server');

const REQUIRED_IDS = [
  'file-tree',
  'tab-bar',
  'editor',
  'preview',
  'format-toolbar',
  'theme-toggle',
  'new-file-btn',
  'cheatsheet-trigger',
  'cheatsheet-modal',
];

test('GET / serves the static shell with all required element ids', async () => {
  const websRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-webs-'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-state-'));
  const app = createApp({ websRoot, stateDir });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    for (const id of REQUIRED_IDS) {
      assert.ok(html.includes(`id="${id}"`), `expected html to contain id="${id}"`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
