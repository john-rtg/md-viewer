const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function loadTextEdit() {
  const modPath = path.join(__dirname, '..', 'public', 'js', 'textEdit.js');
  return import(pathToFileURL(modPath).href);
}

test('diffReplacement finds a wrapping change (shared prefix, diverging suffix)', async () => {
  const { diffReplacement } = await loadTextEdit();
  const oldValue = 'hello world';
  const newValue = 'hello **world**';
  const result = diffReplacement(oldValue, newValue);
  assert.deepEqual(result, { start: 6, end: 11, text: '**world**' });
  const rebuilt = oldValue.slice(0, result.start) + result.text + oldValue.slice(result.end);
  assert.equal(rebuilt, newValue);
});

test('diffReplacement finds a middle replacement with wrapping on both sides', async () => {
  const { diffReplacement } = await loadTextEdit();
  const result = diffReplacement('hello world', 'hello **world** extra');
  assert.equal('hello world'.slice(0, result.start), 'hello ');
  assert.equal('hello world'.slice(result.end), '');
  assert.equal(result.text, '**world** extra');
});

test('diffReplacement returns an empty replacement for identical strings', async () => {
  const { diffReplacement } = await loadTextEdit();
  const result = diffReplacement('same', 'same');
  assert.deepEqual(result, { start: 4, end: 4, text: '' });
});

test('diffReplacement handles a full replacement with no shared affixes', async () => {
  const { diffReplacement } = await loadTextEdit();
  const result = diffReplacement('abc', 'xyz');
  assert.deepEqual(result, { start: 0, end: 3, text: 'xyz' });
});

test('diffReplacement handles deletions (new value shorter)', async () => {
  const { diffReplacement } = await loadTextEdit();
  const result = diffReplacement('- one\n- two', 'one\ntwo');
  const rebuilt = '- one\n- two'.slice(0, result.start) + result.text + '- one\n- two'.slice(result.end);
  assert.equal(rebuilt, 'one\ntwo');
});
