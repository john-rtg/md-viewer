const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const rootDir = path.join(__dirname, '..');
const vendorDir = path.join(rootDir, 'public', 'vendor');
const entryPath = path.join(__dirname, 'vendor-entry.js');
const bundlePath = path.join(vendorDir, 'libs.bundle.js');
const picoSrc = path.join(rootDir, 'node_modules', '@sveti', 'blades', 'css', 'pico.min.css');
const picoDest = path.join(vendorDir, 'pico.min.css');
const hljsLightSrc = path.join(rootDir, 'node_modules', 'highlight.js', 'styles', 'github.min.css');
const hljsLightDest = path.join(vendorDir, 'hljs-light.min.css');
const hljsDarkSrc = path.join(rootDir, 'node_modules', 'highlight.js', 'styles', 'github-dark.min.css');
const hljsDarkDest = path.join(vendorDir, 'hljs-dark.min.css');

fs.mkdirSync(vendorDir, { recursive: true });

esbuild.buildSync({
  entryPoints: [entryPath],
  bundle: true,
  format: 'iife',
  outfile: bundlePath,
});

fs.copyFileSync(picoSrc, picoDest);
fs.copyFileSync(hljsLightSrc, hljsLightDest);
fs.copyFileSync(hljsDarkSrc, hljsDarkDest);
