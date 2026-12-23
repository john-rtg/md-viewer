import { getFile, createFile, getState, saveState } from './api.js';
import { createTabManager } from './tabs.js';
import { renderTree } from './tree.js';
import { createEditor } from './editor.js';
import { initTheme } from './theme.js';
import { initCheatsheet } from './cheatsheet.js';

const treeEl = document.getElementById('file-tree');
const tabBarEl = document.getElementById('tab-bar');
const previewEl = document.getElementById('preview');
const editorEl = document.getElementById('editor');

const MAX_RECENT_FOLDERS = 10;

let currentTheme = 'light';
let recentFolders = [];
let saveTimer = null;

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveState({
      theme: currentTheme,
      recentFolders,
      openTabs: tabManager.getAllPaths(),
      activeTab: tabManager.getActive(),
    }).catch(() => {});
  }, 500);
}

function topFolderOf(relPath) {
  return relPath.includes('/') ? relPath.split('/')[0] : null;
}

function renderRecentFolders() {
  let container = document.getElementById('recent-folders');
  if (!container) {
    container = document.createElement('div');
    container.id = 'recent-folders';
    treeEl.parentElement.insertBefore(container, treeEl);
  }
  container.innerHTML = '';
  if (!recentFolders.length) return;

  const heading = document.createElement('div');
  heading.className = 'recent-folders-heading';
  heading.textContent = 'Recent folders';
  container.appendChild(heading);

  const list = document.createElement('ul');
  for (const folder of recentFolders) {
    const li = document.createElement('li');
    li.textContent = folder;
    list.appendChild(li);
  }
  container.appendChild(list);
}

function touchRecentFolder(relPath) {
  const folder = topFolderOf(relPath);
  if (!folder) return;
  recentFolders = [folder, ...recentFolders.filter((f) => f !== folder)].slice(0, MAX_RECENT_FOLDERS);
  renderRecentFolders();
}

const tabManager = createTabManager(tabBarEl, {
  onActivate(relPath, tab) {
    if (tab) {
      editor.loadContent(relPath, tab.content, tab.mtimeMs);
    } else {
      editorEl.value = '';
      previewEl.innerHTML = '';
    }
    scheduleSave();
  },
});

const editor = createEditor(editorEl, previewEl, {
  onDirtyChange(isDirty) {
    tabManager.setDirty(tabManager.getActive(), isDirty);
  },
});

async function onOpenFile(relPath) {
  const { content, mtimeMs } = await getFile(relPath);
  touchRecentFolder(relPath);
  tabManager.openTab(relPath, content, mtimeMs);
}

async function onCreateFile(parentRelPath, filename) {
  const trimmed = (filename || '').trim();
  if (!trimmed) return { ok: false, error: 'Filename is required.' };

  const name = trimmed.endsWith('.md') ? trimmed : `${trimmed}.md`;
  const relPath = parentRelPath ? `${parentRelPath}/${name}` : name;

  try {
    const { mtimeMs } = await createFile(relPath);
    touchRecentFolder(relPath);
    tabManager.openTab(relPath, '', mtimeMs);
    return { ok: true };
  } catch (err) {
    if (err.status === 409) {
      return { ok: false, error: `"${name}" already exists.` };
    }
    throw err;
  }
}

async function restoreSession() {
  const state = await getState();

  currentTheme = state.theme;
  recentFolders = state.recentFolders || [];
  renderRecentFolders();
  initTheme({
    getInitialTheme: () => currentTheme,
    onToggle: (theme) => {
      currentTheme = theme;
      scheduleSave();
    },
  });

  for (const relPath of state.openTabs || []) {
    try {
      const { content, mtimeMs } = await getFile(relPath);
      tabManager.openTab(relPath, content, mtimeMs);
    } catch {
      // File may have disappeared since the last session; skip it.
    }
  }

  if (state.activeTab && tabManager.getAllPaths().includes(state.activeTab)) {
    tabManager.openTab(state.activeTab);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderTree(treeEl, { onOpenFile, onCreateFile });
  restoreSession();
  initCheatsheet(document.getElementById('cheatsheet-trigger'), document.getElementById('cheatsheet-modal'));
});

document.addEventListener('keydown', (event) => {
  const isSaveShortcut = (event.ctrlKey || event.metaKey) && event.key === 's';
  if (isSaveShortcut) {
    event.preventDefault();
    if (tabManager.getActive()) editor.save();
  }
});
