import { getFile, createFile, getState, saveState } from './api.js';
import { createTabManager } from './tabs.js';
import { renderTree } from './tree.js';
import { createEditor } from './editor.js';
import { initTheme } from './theme.js';
import { initCheatsheet } from './cheatsheet.js';
import { initToolbar } from './toolbar.js';

const treeEl = document.getElementById('file-tree');
const tabBarEl = document.getElementById('tab-bar');
const previewEl = document.getElementById('preview');
const editorEl = document.getElementById('editor');
const saveBtn = document.getElementById('save-btn');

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

function showError(message) {
  let banner = document.getElementById('error-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'error-banner';
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.textContent = '\u00d7';
    dismiss.addEventListener('click', () => {
      banner.hidden = true;
    });
    const text = document.createElement('span');
    text.className = 'error-banner-text';
    banner.appendChild(text);
    banner.appendChild(dismiss);
    document.body.prepend(banner);
  }
  banner.querySelector('.error-banner-text').textContent = message;
  banner.hidden = false;
}

function updateSaveButton() {
  const active = tabManager.getActive();
  saveBtn.disabled = !active || !tabManager.isDirty(active);
}

const tabManager = createTabManager(tabBarEl, {
  onActivate(relPath, tab) {
    if (tab) {
      editor.loadContent(relPath, tab.content);
    } else {
      editorEl.value = '';
      previewEl.innerHTML = '';
    }
    updateSaveButton();
    scheduleSave();
  },
  onTabsChanged() {
    updateSaveButton();
    scheduleSave();
  },
});

const editor = createEditor(editorEl, previewEl, tabManager);

async function saveActiveFile() {
  if (!tabManager.getActive()) return;
  try {
    await editor.save();
  } catch (err) {
    showError(err.message || 'Could not save file.');
  } finally {
    updateSaveButton();
  }
}

saveBtn.addEventListener('click', saveActiveFile);
editorEl.addEventListener('input', updateSaveButton);

async function onOpenFile(relPath) {
  try {
    const { content, mtimeMs } = await getFile(relPath);
    touchRecentFolder(relPath);
    tabManager.openTab(relPath, content, mtimeMs);
  } catch (err) {
    showError(err.message || `Could not open "${relPath}".`);
  }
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
    return { ok: false, error: err.message || 'Could not create file.' };
  }
}

async function createFileAtRoot() {
  let filename = '';
  for (;;) {
    filename = window.prompt('New file name:', filename);
    if (filename === null) return;
    const result = await onCreateFile('', filename);
    if (result.ok) return;
    window.alert(result.error || 'Could not create file.');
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
  updateSaveButton();
}

document.addEventListener('DOMContentLoaded', () => {
  renderTree(treeEl, { onOpenFile, onCreateFile });
  restoreSession();
  initCheatsheet(document.getElementById('cheatsheet-trigger'), document.getElementById('cheatsheet-modal'));
  initToolbar(document.getElementById('format-toolbar'), editorEl);
  document.getElementById('new-file-btn').addEventListener('click', createFileAtRoot);
});

document.addEventListener('keydown', (event) => {
  const isSaveShortcut = (event.ctrlKey || event.metaKey) && event.key === 's';
  if (isSaveShortcut) {
    event.preventDefault();
    saveActiveFile();
  }
});

window.addEventListener('beforeunload', (event) => {
  if (tabManager.anyDirty()) {
    event.preventDefault();
    event.returnValue = '';
  }
});
