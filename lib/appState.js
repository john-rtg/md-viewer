const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_STATE = Object.freeze({
  theme: 'light',
  recentFolders: [],
  openTabs: [],
  activeTab: null,
});

function loadState(stateFilePath) {
  try {
    const raw = fs.readFileSync(stateFilePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function saveState(stateFilePath, state) {
  fs.mkdirSync(path.dirname(stateFilePath), { recursive: true });
  const tmpPath = `${stateFilePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state));
  fs.renameSync(tmpPath, stateFilePath);
}

module.exports = { DEFAULT_STATE, loadState, saveState };
