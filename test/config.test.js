const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('../lib/config');

test('loadConfig returns defaults when env has no overrides', () => {
  assert.deepEqual(loadConfig({}), {
    port: 7417,
    host: '127.0.0.1',
    websRoot: '/webs',
    stateDir: '/appstate',
  });
});

test('loadConfig applies overrides from env and leaves the rest default', () => {
  const config = loadConfig({ PORT: '9000', WEBS_ROOT: '/data/webs' });
  assert.equal(config.port, 9000);
  assert.equal(typeof config.port, 'number');
  assert.equal(config.websRoot, '/data/webs');
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.stateDir, '/appstate');
});
