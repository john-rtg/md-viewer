const express = require('express');
const { loadConfig } = require('./lib/config');

function createApp() {
  const app = express();

  app.get('/healthz', (req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}

if (require.main === module) {
  const config = loadConfig();
  const app = createApp();
  app.listen(config.port, config.host);
}

module.exports = { createApp };
