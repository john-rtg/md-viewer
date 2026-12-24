import {
  wrapSelection,
  toggleLinePrefix,
  numberList,
  insertCodeBlock,
  insertLink,
  insertImage,
  insertTable,
} from './markdownActions.js';
import { diffReplacement } from './textEdit.js';

const FORMAT_ACTIONS = [
  { id: 'toolbar-heading', label: 'H', title: 'Heading', run: (v, s, e) => toggleLinePrefix(v, s, e, '## ') },
  { id: 'toolbar-bold', label: 'B', title: 'Bold', run: (v, s, e) => wrapSelection(v, s, e, '**') },
  { id: 'toolbar-italic', label: 'I', title: 'Italic', run: (v, s, e) => wrapSelection(v, s, e, '*') },
  { id: 'toolbar-ulist', label: '\u2022 List', title: 'Bulleted list', run: (v, s, e) => toggleLinePrefix(v, s, e, '- ') },
  { id: 'toolbar-olist', label: '1. List', title: 'Numbered list', run: numberList },
  { id: 'toolbar-task', label: 'Task', title: 'Task list', run: (v, s, e) => toggleLinePrefix(v, s, e, '- [ ] ') },
  { id: 'toolbar-link', label: 'Link', title: 'Link', run: insertLink },
  { id: 'toolbar-image', label: 'Image', title: 'Image', run: insertImage },
  { id: 'toolbar-code', label: 'Code', title: 'Inline code', run: (v, s, e) => wrapSelection(v, s, e, '`', '`', 'code') },
  { id: 'toolbar-codeblock', label: 'Code block', title: 'Fenced code block', run: insertCodeBlock },
  { id: 'toolbar-table', label: 'Table', title: 'Table', run: insertTable },
];

// Applies a {value, selectionStart, selectionEnd} result through
// execCommand('insertText') over just the changed region (found by diffing
// the old/new values), rather than overwriting the whole textarea value.
// That keeps toolbar-driven edits on the textarea's native undo/redo stack,
// alongside typed edits, so Ctrl+Z and the Undo button behave consistently.
function applyResult(editorEl, oldValue, result) {
  const { start, end, text } = diffReplacement(oldValue, result.value);

  editorEl.focus();
  editorEl.setSelectionRange(start, end);
  const applied = document.execCommand('insertText', false, text);
  if (!applied) {
    editorEl.value = result.value;
    editorEl.dispatchEvent(new Event('input', { bubbles: true }));
  }
  editorEl.setSelectionRange(result.selectionStart, result.selectionEnd);
}

function addButton(toolbarEl, { id, label, title }, handler) {
  const btn = document.createElement('button');
  btn.id = id;
  btn.type = 'button';
  btn.title = title;
  btn.textContent = label;
  btn.className = 'toolbar-format-btn';
  btn.addEventListener('click', handler);
  toolbarEl.appendChild(btn);
  return btn;
}

function addSeparator(toolbarEl) {
  const sep = document.createElement('span');
  sep.className = 'toolbar-separator';
  sep.setAttribute('aria-hidden', 'true');
  toolbarEl.appendChild(sep);
}

async function pasteFromClipboard(editorEl) {
  let text;
  try {
    text = await navigator.clipboard.readText();
  } catch {
    // Clipboard read was blocked or denied; nothing we can do without it.
    return;
  }
  if (!text) return;

  const start = editorEl.selectionStart;
  const end = editorEl.selectionEnd;
  editorEl.focus();
  editorEl.setSelectionRange(start, end);
  const applied = document.execCommand('insertText', false, text);
  if (!applied) {
    const value = editorEl.value;
    editorEl.value = value.slice(0, start) + text + value.slice(end);
    editorEl.setSelectionRange(start + text.length, start + text.length);
    editorEl.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

export function initToolbar(toolbarEl, editorEl) {
  addButton(toolbarEl, { id: 'toolbar-undo', label: '\u21b6', title: 'Undo (Ctrl+Z)' }, () => {
    editorEl.focus();
    document.execCommand('undo');
  });
  addButton(toolbarEl, { id: 'toolbar-redo', label: '\u21b7', title: 'Redo (Ctrl+Y)' }, () => {
    editorEl.focus();
    document.execCommand('redo');
  });

  addSeparator(toolbarEl);

  for (const action of FORMAT_ACTIONS) {
    addButton(toolbarEl, action, () => {
      const { selectionStart, selectionEnd, value } = editorEl;
      const result = action.run(value, selectionStart, selectionEnd);
      applyResult(editorEl, value, result);
    });
  }

  addSeparator(toolbarEl);

  addButton(toolbarEl, { id: 'toolbar-cut', label: 'Cut', title: 'Cut (Ctrl+X)' }, () => {
    editorEl.focus();
    document.execCommand('cut');
  });
  addButton(toolbarEl, { id: 'toolbar-copy', label: 'Copy', title: 'Copy (Ctrl+C)' }, () => {
    editorEl.focus();
    document.execCommand('copy');
  });
  addButton(toolbarEl, { id: 'toolbar-paste', label: 'Paste', title: 'Paste (Ctrl+V)' }, () => {
    pasteFromClipboard(editorEl);
  });
}
