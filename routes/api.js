const express = require('express');
const { listChildren, PathTraversalError } = require('../lib/fsTree');
const {
  readFile,
  writeFile,
  createFile,
  NotMarkdownError,
  ConflictError,
  AlreadyExistsError,
} = require('../lib/fileOps');
const { loadState, saveState } = require('../lib/appState');
const { readImageAsset, NotAnImageError } = require('../lib/assetOps');

function isBadPathError(err) {
  return err instanceof PathTraversalError || err instanceof NotMarkdownError || err instanceof URIError;
}

function createApiRouter({ websRoot, stateFilePath }) {
  const router = express.Router();

  router.get('/tree', (req, res) => {
    try {
      const relPath = req.query.path || '';
      const entries = listChildren(websRoot, relPath);
      res.json({ entries });
    } catch (err) {
      if (isBadPathError(err)) return res.status(400).json({ error: err.message });
      if (err.code === 'ENOENT') return res.status(404).json({ error: 'Not found' });
      throw err;
    }
  });

  router.get('/file', (req, res) => {
    try {
      const relPath = req.query.path || '';
      const result = readFile(websRoot, relPath);
      res.json(result);
    } catch (err) {
      if (isBadPathError(err)) return res.status(400).json({ error: err.message });
      if (err.code === 'ENOENT') return res.status(404).json({ error: 'Not found' });
      throw err;
    }
  });

  router.put('/file', (req, res) => {
    try {
      const relPath = req.body.path || '';
      const { content, expectedMtimeMs } = req.body;
      const result = writeFile(websRoot, relPath, content, expectedMtimeMs);
      res.json(result);
    } catch (err) {
      if (err instanceof ConflictError) {
        const relPath = req.body.path || '';
        const current = readFile(websRoot, relPath);
        return res.status(409).json({ currentContent: current.content, currentMtimeMs: current.mtimeMs });
      }
      if (isBadPathError(err)) return res.status(400).json({ error: err.message });
      if (err.code === 'ENOENT') return res.status(404).json({ error: 'Not found' });
      throw err;
    }
  });

  router.post('/file', (req, res) => {
    try {
      const relPath = req.body.path || '';
      const result = createFile(websRoot, relPath);
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof AlreadyExistsError) return res.status(409).json({ error: err.message });
      if (isBadPathError(err)) return res.status(400).json({ error: err.message });
      throw err;
    }
  });

  router.get('/asset', (req, res) => {
    try {
      const relPath = req.query.path || '';
      const { buffer, contentType } = readImageAsset(websRoot, relPath);
      res.setHeader('Content-Type', contentType);
      res.send(buffer);
    } catch (err) {
      if (err instanceof PathTraversalError || err instanceof NotAnImageError) {
        return res.status(400).json({ error: err.message });
      }
      if (err.code === 'ENOENT') return res.status(404).json({ error: 'Not found' });
      throw err;
    }
  });

  router.get('/state', (req, res) => {
    res.json(loadState(stateFilePath));
  });

  router.put('/state', (req, res) => {
    saveState(stateFilePath, req.body);
    res.json({ ok: true });
  });

  return router;
}

module.exports = { createApiRouter };
