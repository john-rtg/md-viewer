import { saveFile } from './api.js';
import { renderMarkdown } from './markdown.js';

function detectLineEnding(content) {
  return content.includes('\r\n') ? '\r\n' : '\n';
}

function toLineEnding(content, lineEnding) {
  const normalized = content.replace(/\r\n/g, '\n');
  return lineEnding === '\r\n' ? normalized.replace(/\n/g, '\r\n') : normalized;
}

export function createEditor(editorEl, previewEl, tabManager) {
  let debounceTimer = null;
  let lineEndings = new Map();

  function renderPreview(content, relPath) {
    const baseDir = relPath && relPath.includes('/') ? relPath.slice(0, relPath.lastIndexOf('/')) : '';
    previewEl.innerHTML = renderMarkdown(window.markdownit, window.hljs, content, baseDir);
    for (const link of previewEl.querySelectorAll('a[href]')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  }

  editorEl.addEventListener('input', () => {
    const relPath = tabManager.getActive();
    if (!relPath) return;
    tabManager.updateContent(relPath, editorEl.value);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => renderPreview(editorEl.value, relPath), 150);
  });

  function loadContent(relPath, content) {
    if (!lineEndings.has(relPath)) {
      lineEndings.set(relPath, detectLineEnding(content));
    }
    editorEl.value = content;
    renderPreview(content, relPath);
  }

  function getCurrentContent() {
    return editorEl.value;
  }

  function withLineEnding(relPath, content) {
    const lineEnding = lineEndings.get(relPath) || '\n';
    return toLineEnding(content, lineEnding);
  }

  async function save() {
    const relPath = tabManager.getActive();
    if (!relPath) return;
    const tab = tabManager.getTab(relPath);
    const content = tab.content;
    const outgoing = withLineEnding(relPath, content);

    try {
      const result = await saveFile(relPath, outgoing, tab.mtimeMs);
      tabManager.markSaved(relPath, content, result.mtimeMs);
      return result;
    } catch (err) {
      if (err.status === 409) {
        const name = relPath.split('/').pop();
        const overwrite = window.confirm(
          `"${name}" changed on disk since you opened it.\nOK = overwrite with your version. Cancel = reload the on-disk version (discards your edits).`
        );
        if (overwrite) {
          const result = await saveFile(relPath, outgoing, null);
          tabManager.markSaved(relPath, content, result.mtimeMs);
          return result;
        }
        const { currentContent, currentMtimeMs } = err.body;
        lineEndings.set(relPath, detectLineEnding(currentContent));
        tabManager.markSaved(relPath, currentContent, currentMtimeMs);
        if (tabManager.getActive() === relPath) {
          editorEl.value = currentContent;
          renderPreview(currentContent, relPath);
        }
        return { mtimeMs: currentMtimeMs };
      }
      throw err;
    }
  }

  return { loadContent, getCurrentContent, save };
}
