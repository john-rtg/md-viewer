// Pure text-transform helpers for the editor toolbar. Each function takes the
// current textarea value plus selection bounds and returns the new value and
// where the selection should land afterward, so the DOM-wiring code in
// toolbar.js stays a thin shell around these.

function lineBounds(value, start, end) {
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const nextNewline = value.indexOf('\n', end);
  const lineEnd = nextNewline === -1 ? value.length : nextNewline;
  return { lineStart, lineEnd };
}

export function wrapSelection(value, start, end, prefix, suffix = prefix, placeholder = 'text') {
  const selected = value.slice(start, end);

  const before = value.slice(start - prefix.length, start);
  const after = value.slice(end, end + suffix.length);
  if (selected && before === prefix && after === suffix) {
    const newValue = value.slice(0, start - prefix.length) + selected + value.slice(end + suffix.length);
    const cursor = start - prefix.length;
    return { value: newValue, selectionStart: cursor, selectionEnd: cursor + selected.length };
  }

  if (!selected) {
    const newValue = value.slice(0, start) + prefix + placeholder + suffix + value.slice(end);
    return {
      value: newValue,
      selectionStart: start + prefix.length,
      selectionEnd: start + prefix.length + placeholder.length,
    };
  }

  const newValue = value.slice(0, start) + prefix + selected + suffix + value.slice(end);
  return {
    value: newValue,
    selectionStart: start + prefix.length,
    selectionEnd: start + prefix.length + selected.length,
  };
}

export function toggleLinePrefix(value, start, end, prefix) {
  const { lineStart, lineEnd } = lineBounds(value, start, end);
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  const allPrefixed = lines.every((line) => line.startsWith(prefix));
  const newLines = allPrefixed
    ? lines.map((line) => line.slice(prefix.length))
    : lines.map((line) => prefix + line);

  const newBlock = newLines.join('\n');
  const newValue = value.slice(0, lineStart) + newBlock + value.slice(lineEnd);

  return {
    value: newValue,
    selectionStart: lineStart,
    selectionEnd: lineStart + newBlock.length,
  };
}

export function numberList(value, start, end) {
  const { lineStart, lineEnd } = lineBounds(value, start, end);
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  const alreadyNumbered = lines.every((line) => /^\d+\.\s/.test(line));
  const newLines = alreadyNumbered
    ? lines.map((line) => line.replace(/^\d+\.\s/, ''))
    : lines.map((line, i) => `${i + 1}. ${line}`);

  const newBlock = newLines.join('\n');
  const newValue = value.slice(0, lineStart) + newBlock + value.slice(lineEnd);

  return {
    value: newValue,
    selectionStart: lineStart,
    selectionEnd: lineStart + newBlock.length,
  };
}

export function insertCodeBlock(value, start, end) {
  const selected = value.slice(start, end);
  const needsLeadingNewline = start > 0 && value[start - 1] !== '\n';
  const needsTrailingNewline = end < value.length && value[end] !== '\n';
  const lead = needsLeadingNewline ? '\n' : '';
  const trail = needsTrailingNewline ? '\n' : '';

  const body = selected || 'code';
  const snippet = `${lead}\`\`\`\n${body}\n\`\`\`${trail}`;
  const newValue = value.slice(0, start) + snippet + value.slice(end);

  const bodyStart = start + lead.length + 4;
  return {
    value: newValue,
    selectionStart: bodyStart,
    selectionEnd: bodyStart + body.length,
  };
}

export function insertLink(value, start, end) {
  const selected = value.slice(start, end);
  const text = selected || 'text';
  const snippet = `[${text}](url)`;
  const newValue = value.slice(0, start) + snippet + value.slice(end);

  const urlStart = start + text.length + 3;
  return {
    value: newValue,
    selectionStart: urlStart,
    selectionEnd: urlStart + 3,
  };
}

export function insertImage(value, start, end) {
  const selected = value.slice(start, end);
  const alt = selected || 'alt text';
  const snippet = `![${alt}](url)`;
  const newValue = value.slice(0, start) + snippet + value.slice(end);

  const urlStart = start + alt.length + 4;
  return {
    value: newValue,
    selectionStart: urlStart,
    selectionEnd: urlStart + 3,
  };
}

export function insertTable(value, start, end) {
  const needsLeadingNewline = start > 0 && value[start - 1] !== '\n';
  const needsTrailingNewline = end < value.length && value[end] !== '\n';
  const lead = needsLeadingNewline ? '\n' : '';
  const trail = needsTrailingNewline ? '\n' : '';

  const table = [
    '| Column 1 | Column 2 |',
    '| --- | --- |',
    '| Cell 1 | Cell 2 |',
  ].join('\n');

  const snippet = `${lead}${table}${trail}`;
  const newValue = value.slice(0, start) + snippet + value.slice(end);
  const cursor = start + lead.length;

  return { value: newValue, selectionStart: cursor, selectionEnd: cursor + table.length };
}
