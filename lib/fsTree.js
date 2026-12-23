const fs = require('node:fs');
const path = require('node:path');

class PathTraversalError extends Error {}

function resolveSafePath(root, relPath) {
  const resolved = path.resolve(root, relPath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new PathTraversalError(`Path escapes root: ${relPath}`);
  }
  return resolved;
}

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

function listChildren(root, relPath) {
  const dirPath = resolveSafePath(root, relPath);
  const dirents = fs.readdirSync(dirPath, { withFileTypes: true });

  const folders = [];
  const files = [];

  for (const dirent of dirents) {
    const childRelPath = toPosix(path.join(relPath, dirent.name));
    if (dirent.isDirectory()) {
      folders.push({ name: dirent.name, path: childRelPath, type: 'folder' });
    } else if (dirent.isFile() && dirent.name.endsWith('.md')) {
      files.push({ name: dirent.name, path: childRelPath, type: 'file' });
    }
  }

  const byNameCaseInsensitive = (a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

  folders.sort(byNameCaseInsensitive);
  files.sort(byNameCaseInsensitive);

  return [...folders, ...files];
}

module.exports = { PathTraversalError, resolveSafePath, listChildren };
