// Reduces an old/new textarea value pair down to the minimal replaced
// region (common prefix/suffix trimmed off). Used so a toolbar action's
// full-value result can be applied through document.execCommand('insertText')
// instead of a raw `.value =` assignment, which keeps it on the textarea's
// native undo/redo stack alongside normal typing.
export function diffReplacement(oldValue, newValue) {
  const maxPrefix = Math.min(oldValue.length, newValue.length);
  let prefix = 0;
  while (prefix < maxPrefix && oldValue[prefix] === newValue[prefix]) prefix++;

  let oldEnd = oldValue.length;
  let newEnd = newValue.length;
  while (oldEnd > prefix && newEnd > prefix && oldValue[oldEnd - 1] === newValue[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }

  return { start: prefix, end: oldEnd, text: newValue.slice(prefix, newEnd) };
}
