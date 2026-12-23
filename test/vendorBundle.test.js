const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execSync } = require('node:child_process');

const vendorDir = path.join(__dirname, '..', 'public', 'vendor');
const bundlePath = path.join(vendorDir, 'libs.bundle.js');
const picoPath = path.join(vendorDir, 'pico.min.css');

test('npm run build:vendor produces a working browser bundle and pico css', () => {
  fs.rmSync(vendorDir, { recursive: true, force: true });

  execSync('npm run build:vendor', { cwd: path.join(__dirname, '..') });

  assert.ok(fs.existsSync(bundlePath), 'libs.bundle.js should exist');
  assert.ok(fs.statSync(bundlePath).size > 0, 'libs.bundle.js should be non-empty');
  assert.ok(fs.existsSync(picoPath), 'pico.min.css should exist');
  assert.ok(fs.statSync(picoPath).size > 0, 'pico.min.css should be non-empty');

  const code = fs.readFileSync(bundlePath, 'utf8');
  const sandbox = {};
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  new vm.Script(code).runInContext(sandbox);

  assert.equal(typeof sandbox.window.markdownit, 'function');
  assert.equal(typeof sandbox.window.hljs, 'object');
});
