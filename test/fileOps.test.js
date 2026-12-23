const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  NotMarkdownError,
  ConflictError,
  AlreadyExistsError,
  readFile,
  writeFile,
  createFile,
} = require('../lib/fileOps');

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-'));
  fs.writeFileSync(path.join(root, 'a.md'), '# Hi');
  fs.writeFileSync(path.join(root, 'a.png'), 'binary');
  return root;
}

test('readFile returns content and mtimeMs matching the filesystem', () => {
  const root = makeFixture();
  const result = readFile(root, 'a.md');
  assert.equal(result.content, '# Hi');
  assert.equal(result.mtimeMs, fs.statSync(path.join(root, 'a.md')).mtimeMs);
});

test('readFile throws NotMarkdownError for a non-.md path', () => {
  const root = makeFixture();
  assert.throws(() => readFile(root, 'a.png'), NotMarkdownError);
});

test('writeFile succeeds when expectedMtimeMs matches and persists the new content', () => {
  const root = makeFixture();
  const { mtimeMs } = readFile(root, 'a.md');
  writeFile(root, 'a.md', 'new content', mtimeMs);
  assert.equal(readFile(root, 'a.md').content, 'new content');
});

test('writeFile throws ConflictError when expectedMtimeMs is stale', () => {
  const root = makeFixture();
  readFile(root, 'a.md');
  assert.throws(() => writeFile(root, 'a.md', 'new content', 1), ConflictError);
});

test('writeFile with expectedMtimeMs null force-overwrites regardless of current mtime', () => {
  const root = makeFixture();
  writeFile(root, 'a.md', 'forced content', null);
  assert.equal(readFile(root, 'a.md').content, 'forced content');
});

test('createFile creates an empty file and returns a numeric mtimeMs', () => {
  const root = makeFixture();
  const { mtimeMs } = createFile(root, 'new.md');
  assert.equal(typeof mtimeMs, 'number');
  assert.equal(readFile(root, 'new.md').content, '');
});

test('createFile throws AlreadyExistsError when the path already exists', () => {
  const root = makeFixture();
  assert.throws(() => createFile(root, 'a.md'), AlreadyExistsError);
});

test('createFile throws NotMarkdownError for a non-.md path', () => {
  const root = makeFixture();
  assert.throws(() => createFile(root, 'new.txt'), NotMarkdownError);
});
