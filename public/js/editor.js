import { saveFile } from './api.js';

export function createEditor(editorEl, previewEl, { onDirtyChange } = {}) {
  let currentPath = null;
  let loadedMtimeMs = null;
  let debounceTimer = null;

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

  editorEl.addEventListener('input', () => {
    if (onDirtyChange) onDirtyChange(true);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => renderPreview(editorEl.value), 150);
  });

  function loadContent(relPath, content, mtimeMs) {
    currentPath = relPath;
    loadedMtimeMs = mtimeMs;
    editorEl.value = content;
    renderPreview(content);
  }

  function getCurrentContent() {
    return editorEl.value;
  }

  async function save() {
    try {
      const result = await saveFile(currentPath, editorEl.value, loadedMtimeMs);
      loadedMtimeMs = result.mtimeMs;
      if (onDirtyChange) onDirtyChange(false);
      return result;
    } catch (err) {
      if (err.status === 409) {
        const name = currentPath.split('/').pop();
        const overwrite = window.confirm(
          `"${name}" changed on disk since you opened it.\nOK = overwrite with your version. Cancel = reload the on-disk version (discards your edits).`
        );
        if (overwrite) {
          const result = await saveFile(currentPath, editorEl.value, null);
          loadedMtimeMs = result.mtimeMs;
          if (onDirtyChange) onDirtyChange(false);
          return result;
        }
        const { currentContent, currentMtimeMs } = err.body;
        editorEl.value = currentContent;
        loadedMtimeMs = currentMtimeMs;
        renderPreview(currentContent);
        if (onDirtyChange) onDirtyChange(false);
        return { mtimeMs: currentMtimeMs };
      }
      throw err;
    }
  }

  return { loadContent, getCurrentContent, save };
}
