const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { NotAnImageError, readImageAsset } = require('../lib/assetOps');
const { PathTraversalError } = require('../lib/fsTree');

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-'));
  fs.mkdirSync(path.join(root, 'sub'));
  fs.writeFileSync(path.join(root, 'sub', 'pic.png'), Buffer.from([1, 2, 3, 4]));
  fs.writeFileSync(path.join(root, 'notes.md'), '# notes');
  return root;
}

test('readImageAsset returns bytes and content-type for a known image extension', () => {
  const root = makeFixture();
  const { buffer, contentType } = readImageAsset(root, 'sub/pic.png');
  assert.deepEqual(buffer, Buffer.from([1, 2, 3, 4]));
  assert.equal(contentType, 'image/png');
});

test('readImageAsset throws NotAnImageError for a non-image extension', () => {
  const root = makeFixture();
  assert.throws(() => readImageAsset(root, 'notes.md'), NotAnImageError);
});

test('readImageAsset throws PathTraversalError for a traversal attempt', () => {
  const root = makeFixture();
  assert.throws(() => readImageAsset(root, '../../etc/x.png'), PathTraversalError);
});

test('readImageAsset throws an ENOENT-coded error for a missing file', () => {
  const root = makeFixture();
  assert.throws(() => readImageAsset(root, 'missing.png'), (err) => err.code === 'ENOENT');
});
