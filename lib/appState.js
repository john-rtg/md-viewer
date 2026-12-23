const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_STATE = Object.freeze({
  theme: 'light',
  recentFolders: [],
  openTabs: [],
  activeTab: null,
});

function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_STATE };
  }
  return {
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    recentFolders: Array.isArray(raw.recentFolders)
      ? raw.recentFolders.filter((f) => typeof f === 'string')
      : [],
    openTabs: Array.isArray(raw.openTabs) ? raw.openTabs.filter((p) => typeof p === 'string') : [],
    activeTab: typeof raw.activeTab === 'string' ? raw.activeTab : null,
  };
}

function loadState(stateFilePath) {
  try {
    const raw = fs.readFileSync(stateFilePath, 'utf8');
    return sanitizeState(JSON.parse(raw));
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
