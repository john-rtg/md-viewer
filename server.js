const express = require('express');
const path = require('node:path');
const { loadConfig } = require('./lib/config');
const { createApiRouter } = require('./routes/api');

function createApp(configOverrides = {}) {
  const config = { ...loadConfig(), ...configOverrides };
  const stateFilePath = path.join(config.stateDir, 'state.json');

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.use((req, res, next) => {
    const hostname = (req.headers.host || '').split(':')[0];
    if (hostname !== '127.0.0.1' && hostname !== 'localhost') {
      return res.status(403).json({ error: 'Invalid Host header' });
    }
    next();
  });

  app.use((req, res, next) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'"
    );
    next();
  });

  app.get('/healthz', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', createApiRouter({ websRoot: config.websRoot, stateFilePath }));
  app.use(express.static(path.join(__dirname, 'public')));

  return app;
}

if (require.main === module) {
  const config = loadConfig();
  const app = createApp();
  app.listen(config.port, config.host);
}

module.exports = { createApp };
