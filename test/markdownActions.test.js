const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function loadActions() {
  const modPath = path.join(__dirname, '..', 'public', 'js', 'markdownActions.js');
  return import(pathToFileURL(modPath).href);
}

test('wrapSelection wraps a selection with the given markers', async () => {
  const { wrapSelection } = await loadActions();
  const result = wrapSelection('hello world', 6, 11, '**');
  assert.equal(result.value, 'hello **world**');
  assert.equal(result.selectionStart, 8);
  assert.equal(result.selectionEnd, 13);
});

test('wrapSelection inserts a placeholder when there is no selection', async () => {
  const { wrapSelection } = await loadActions();
  const result = wrapSelection('hello ', 6, 6, '*', '*', 'text');
  assert.equal(result.value, 'hello *text*');
  assert.equal(result.selectionStart, 7);
  assert.equal(result.selectionEnd, 11);
});

test('wrapSelection unwraps an already-wrapped selection', async () => {
  const { wrapSelection } = await loadActions();
  const result = wrapSelection('hello **world**', 8, 13, '**');
  assert.equal(result.value, 'hello world');
  assert.equal(result.selectionStart, 6);
  assert.equal(result.selectionEnd, 11);
});

test('toggleLinePrefix adds a prefix to every line in the selection', async () => {
  const { toggleLinePrefix } = await loadActions();
  const value = 'one\ntwo\nthree';
  const result = toggleLinePrefix(value, 0, value.length, '- ');
  assert.equal(result.value, '- one\n- two\n- three');
});

test('toggleLinePrefix removes the prefix when every line already has it', async () => {
  const { toggleLinePrefix } = await loadActions();
  const value = '- one\n- two';
  const result = toggleLinePrefix(value, 0, value.length, '- ');
  assert.equal(result.value, 'one\ntwo');
});

test('numberList numbers each line sequentially', async () => {
  const { numberList } = await loadActions();
  const value = 'a\nb\nc';
  const result = numberList(value, 0, value.length);
  assert.equal(result.value, '1. a\n2. b\n3. c');
});

test('numberList strips numbering when already numbered', async () => {
  const { numberList } = await loadActions();
  const value = '1. a\n2. b';
  const result = numberList(value, 0, value.length);
  assert.equal(result.value, 'a\nb');
});

test('insertCodeBlock wraps the selection in a fenced block', async () => {
  const { insertCodeBlock } = await loadActions();
  const result = insertCodeBlock('before console.log() after', 7, 20);
  assert.equal(result.value, 'before \n```\nconsole.log()\n```\n after');
});

test('insertCodeBlock inserts a placeholder block with no selection', async () => {
  const { insertCodeBlock } = await loadActions();
  const result = insertCodeBlock('', 0, 0);
  assert.equal(result.value, '```\ncode\n```');
});

test('insertLink builds a markdown link and selects the url placeholder', async () => {
  const { insertLink } = await loadActions();
  const result = insertLink('see docs', 4, 8);
  assert.equal(result.value, 'see [docs](url)');
  assert.equal(result.value.slice(result.selectionStart, result.selectionEnd), 'url');
});

test('insertImage builds a markdown image and selects the url placeholder', async () => {
  const { insertImage } = await loadActions();
  const result = insertImage('', 0, 0);
  assert.equal(result.value, '![alt text](url)');
  assert.equal(result.value.slice(result.selectionStart, result.selectionEnd), 'url');
});

test('insertTable inserts a table template', async () => {
  const { insertTable } = await loadActions();
  const result = insertTable('', 0, 0);
  assert.match(result.value, /\| Column 1 \| Column 2 \|/);
  assert.match(result.value, /\| --- \| --- \|/);
});
