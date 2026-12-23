import { getFile } from './api.js';
import { createTabManager } from './tabs.js';
import { renderTree } from './tree.js';

const treeEl = document.getElementById('file-tree');
const tabBarEl = document.getElementById('tab-bar');
const previewEl = document.getElementById('preview');
const editorEl = document.getElementById('editor');

function renderPreview(content) {
  const md = window.markdownit({
    html: false,
    highlight(str) {
      try {
        return window.hljs.highlightAuto(str).value;
      } catch {
        return '';
      }
    },
  });
  previewEl.innerHTML = md.render(content || '');
}

const tabManager = createTabManager(tabBarEl, {
  onActivate(relPath, tab) {
    editorEl.value = tab.content;
    renderPreview(tab.content);
  },
});

async function onOpenFile(relPath) {
  const { content, mtimeMs } = await getFile(relPath);
  tabManager.openTab(relPath, content, mtimeMs);
}

document.addEventListener('DOMContentLoaded', () => {
  renderTree(treeEl, { onOpenFile });
});
