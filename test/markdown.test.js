const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const markdownitFactory = require('markdown-it');
const hljs = require('highlight.js');

async function loadRenderMarkdown() {
  const modPath = path.join(__dirname, '..', 'public', 'js', 'markdown.js');
  const mod = await import(pathToFileURL(modPath).href);
  return mod.renderMarkdown;
}

test('renderMarkdown renders basic markdown (headings, bold)', async () => {
  const renderMarkdown = await loadRenderMarkdown();
  const html = renderMarkdown(markdownitFactory, hljs, '# Title\n\n**bold**', '');
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
});

test('renderMarkdown converts task-list syntax into real checkboxes', async () => {
  const renderMarkdown = await loadRenderMarkdown();
  const html = renderMarkdown(markdownitFactory, hljs, '- [ ] todo\n- [x] done', '');
  assert.match(html, /<input type="checkbox" disabled> todo/);
  assert.match(html, /<input type="checkbox" disabled checked> done/);
});

test('renderMarkdown syntax-highlights a fenced code block with a known language', async () => {
  const renderMarkdown = await loadRenderMarkdown();
  const html = renderMarkdown(markdownitFactory, hljs, '```js\nconst a = 1;\n```', '');
  assert.match(html, /class="hljs-keyword"/);
  assert.match(html, /const/);
});

test('renderMarkdown rewrites a relative image path to the asset API, scoped to baseDir', async () => {
  const renderMarkdown = await loadRenderMarkdown();
  const html = renderMarkdown(markdownitFactory, hljs, '![alt](pic.png)', 'sub');
  assert.match(html, /src="\/api\/asset\?path=sub%2Fpic\.png"/);
});

test('renderMarkdown leaves an absolute/external image URL untouched', async () => {
  const renderMarkdown = await loadRenderMarkdown();
  const html = renderMarkdown(markdownitFactory, hljs, '![alt](http://example.com/pic.png)', 'sub');
  assert.match(html, /src="http:\/\/example\.com\/pic\.png"/);
});
