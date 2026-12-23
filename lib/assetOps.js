const fs = require('node:fs');
const path = require('node:path');
const { resolveSafePath } = require('./fsTree');

class NotAnImageError extends Error {}

const IMAGE_CONTENT_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function readImageAsset(root, relPath) {
  const ext = path.extname(relPath).toLowerCase();
  const contentType = IMAGE_CONTENT_TYPES[ext];
  if (!contentType) {
    throw new NotAnImageError(`Not a servable image path: ${relPath}`);
  }
  const absPath = resolveSafePath(root, relPath);
  const buffer = fs.readFileSync(absPath);
  return { buffer, contentType };
}

module.exports = { NotAnImageError, IMAGE_CONTENT_TYPES, readImageAsset };
