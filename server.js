const express = require('express');

function createApp() {
  const app = express();

  app.get('/healthz', (req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(7417, '127.0.0.1');
}

module.exports = { createApp };
