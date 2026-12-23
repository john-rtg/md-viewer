const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DEFAULT_STATE, loadState, saveState } = require('../lib/appState');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-'));
}

test('loadState returns defaults when the file does not exist', () => {
  const dir = tempDir();
  const result = loadState(path.join(dir, 'state.json'));
  assert.deepEqual(result, DEFAULT_STATE);
});

test('loadState returns defaults when the file is not valid JSON', () => {
  const dir = tempDir();
  const statePath = path.join(dir, 'state.json');
  fs.writeFileSync(statePath, 'not json');
  const result = loadState(statePath);
  assert.deepEqual(result, DEFAULT_STATE);
});

test('saveState then loadState round-trips the same object', () => {
  const dir = tempDir();
  const statePath = path.join(dir, 'state.json');
  const state = { theme: 'dark', recentFolders: ['foo'], openTabs: [], activeTab: null };
  saveState(statePath, state);
  assert.deepEqual(loadState(statePath), state);
});

test('saveState creates the parent directory if it does not exist yet', () => {
  const dir = tempDir();
  const statePath = path.join(dir, 'nested', 'deeper', 'state.json');
  const state = { theme: 'light', recentFolders: [], openTabs: [], activeTab: null };
  saveState(statePath, state);
  assert.deepEqual(loadState(statePath), state);
});

test('loadState returns defaults when the file contains valid JSON null', () => {
  const dir = tempDir();
  const statePath = path.join(dir, 'state.json');
  fs.writeFileSync(statePath, 'null');
  assert.deepEqual(loadState(statePath), DEFAULT_STATE);
});

test('loadState returns defaults when the file contains a JSON array', () => {
  const dir = tempDir();
  const statePath = path.join(dir, 'state.json');
  fs.writeFileSync(statePath, '[]');
  assert.deepEqual(loadState(statePath), DEFAULT_STATE);
});

test('loadState sanitizes a wrong-shaped object, filling in defaults for bad fields', () => {
  const dir = tempDir();
  const statePath = path.join(dir, 'state.json');
  fs.writeFileSync(statePath, JSON.stringify({ openTabs: 5, theme: 'purple' }));
  assert.deepEqual(loadState(statePath), DEFAULT_STATE);
});
