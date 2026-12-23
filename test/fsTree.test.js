const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { PathTraversalError, resolveSafePath, listChildren } = require('../lib/fsTree');

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-'));
  fs.writeFileSync(path.join(root, 'notes.md'), '# notes');
  fs.writeFileSync(path.join(root, 'image.png'), 'binary');
  fs.mkdirSync(path.join(root, 'sub'));
  fs.writeFileSync(path.join(root, 'sub', 'a.md'), '# a');
  fs.writeFileSync(path.join(root, 'sub', 'b.txt'), 'text');
  return root;
}

test('resolveSafePath resolves a valid relative path inside root', () => {
  const root = makeFixture();
  const resolved = resolveSafePath(root, 'sub/a.md');
  assert.equal(resolved, path.join(root, 'sub', 'a.md'));
});

test('resolveSafePath rejects a relative traversal above root', () => {
  const root = makeFixture();
  assert.throws(() => resolveSafePath(root, '../../etc/passwd'), PathTraversalError);
});

test('resolveSafePath rejects an absolute path outside root', () => {
  const root = makeFixture();
  assert.throws(() => resolveSafePath(root, '/etc/passwd'), PathTraversalError);
});

test('resolveSafePath rejects a decoded traversal segment', () => {
  const root = makeFixture();
  assert.throws(() => resolveSafePath(root, 'sub/../../etc'), PathTraversalError);
});

test('listChildren lists folders before files, filtering to .md files only', () => {
  const root = makeFixture();
  const entries = listChildren(root, '');
  assert.deepEqual(entries, [
    { name: 'sub', path: 'sub', type: 'folder' },
    { name: 'notes.md', path: 'notes.md', type: 'file' },
  ]);
});

test('listChildren on a subfolder filters out non-.md files', () => {
  const root = makeFixture();
  const entries = listChildren(root, 'sub');
  assert.deepEqual(entries, [
    { name: 'a.md', path: 'sub/a.md', type: 'file' },
  ]);
});

test('listChildren throws an ENOENT-coded error for a missing folder', () => {
  const root = makeFixture();
  assert.throws(() => listChildren(root, 'does-not-exist'), (err) => err.code === 'ENOENT');
});
