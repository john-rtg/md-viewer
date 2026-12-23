import { getFile } from './api.js';
import { createTabManager } from './tabs.js';
import { renderTree } from './tree.js';
import { createEditor } from './editor.js';

const treeEl = document.getElementById('file-tree');
const tabBarEl = document.getElementById('tab-bar');
const previewEl = document.getElementById('preview');
const editorEl = document.getElementById('editor');

const tabManager = createTabManager(tabBarEl, {
  onActivate(relPath, tab) {
    editor.loadContent(relPath, tab.content, tab.mtimeMs);
  },
});

const editor = createEditor(editorEl, previewEl, {
  onDirtyChange(isDirty) {
    tabManager.setDirty(tabManager.getActive(), isDirty);
  },
});

async function onOpenFile(relPath) {
  const { content, mtimeMs } = await getFile(relPath);
  tabManager.openTab(relPath, content, mtimeMs);
}

document.addEventListener('DOMContentLoaded', () => {
  renderTree(treeEl, { onOpenFile });
});

document.addEventListener('keydown', (event) => {
  const isSaveShortcut = (event.ctrlKey || event.metaKey) && event.key === 's';
  if (isSaveShortcut) {
    event.preventDefault();
    if (tabManager.getActive()) editor.save();
  }
});
