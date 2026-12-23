function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function isExternalOrData(src) {
  return /^([a-z][a-z0-9+.-]*:)?\/\//i.test(src) || src.startsWith('data:') || src.startsWith('#');
}

function resolveRelativePath(baseDir, src) {
  const combined = baseDir ? `${baseDir}/${src}` : src;
  const segments = combined.split('/');
  const resolved = [];
  for (const seg of segments) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') resolved.pop();
    else resolved.push(seg);
  }
  return resolved.join('/');
}

export function renderMarkdown(markdownitFactory, hljs, content, baseDir) {
  const md = markdownitFactory({
    html: false,
    highlight(str, lang) {
      if (lang && hljs.getLanguage(lang)) {
        try {
          return (
            '<pre class="hljs"><code>' +
            hljs.highlight(str, { language: lang, ignoreIllegals: true }).value +
            '</code></pre>'
          );
        } catch {
          // fall through to the escaped, unhighlighted fallback below
        }
      }
      return '<pre class="hljs"><code>' + escapeHtml(str) + '</code></pre>';
    },
  });

  const defaultImageRender =
    md.renderer.rules.image ||
    function (tokens, idx, options, env, self) {
      return self.renderToken(tokens, idx, options);
    };

  md.renderer.rules.image = function (tokens, idx, options, env, self) {
    const token = tokens[idx];
    const srcIndex = token.attrIndex('src');
    if (srcIndex >= 0) {
      const src = token.attrs[srcIndex][1];
      if (!isExternalOrData(src)) {
        const resolved = resolveRelativePath(baseDir || '', src);
        token.attrs[srcIndex][1] = `/api/asset?path=${encodeURIComponent(resolved)}`;
      }
    }
    return defaultImageRender(tokens, idx, options, env, self);
  };

  let html = md.render(content || '');
  html = html.replace(/<li>\[ \] /gi, '<li><input type="checkbox" disabled> ');
  html = html.replace(/<li>\[x\] /gi, '<li><input type="checkbox" disabled checked> ');
  return html;
}
