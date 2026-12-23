const fs = require('node:fs');
const { resolveSafePath } = require('./fsTree');

class NotMarkdownError extends Error {}
class ConflictError extends Error {}
class AlreadyExistsError extends Error {}

function assertMarkdown(relPath) {
  if (!relPath.endsWith('.md')) {
    throw new NotMarkdownError(`Not a markdown path: ${relPath}`);
  }
}

function readFile(root, relPath) {
  assertMarkdown(relPath);
  const absPath = resolveSafePath(root, relPath);
  const content = fs.readFileSync(absPath, 'utf8');
  const { mtimeMs } = fs.statSync(absPath);
  return { content, mtimeMs };
}

function writeFile(root, relPath, content, expectedMtimeMs) {
  assertMarkdown(relPath);
  const absPath = resolveSafePath(root, relPath);

  if (expectedMtimeMs !== null && expectedMtimeMs !== undefined) {
    const current = fs.statSync(absPath).mtimeMs;
    if (current !== expectedMtimeMs) {
      throw new ConflictError(`File changed on disk: ${relPath}`);
    }
  }

  fs.writeFileSync(absPath, content);
  return { mtimeMs: fs.statSync(absPath).mtimeMs };
}

function createFile(root, relPath) {
  assertMarkdown(relPath);
  const absPath = resolveSafePath(root, relPath);

  if (fs.existsSync(absPath)) {
    throw new AlreadyExistsError(`File already exists: ${relPath}`);
  }

  fs.writeFileSync(absPath, '');
  return { mtimeMs: fs.statSync(absPath).mtimeMs };
}

module.exports = {
  NotMarkdownError,
  ConflictError,
  AlreadyExistsError,
  readFile,
  writeFile,
  createFile,
};
