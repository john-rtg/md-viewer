function setHljsTheme(theme) {
  const link = document.getElementById('hljs-theme');
  if (link) link.setAttribute('href', `vendor/hljs-${theme === 'dark' ? 'dark' : 'light'}.min.css`);
}

export function initTheme({ getInitialTheme, onToggle } = {}) {
  const toggleBtn = document.getElementById('theme-toggle');
  const initial = (getInitialTheme && getInitialTheme()) || 'light';
  document.documentElement.setAttribute('data-theme', initial);
  setHljsTheme(initial);

  toggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    setHljsTheme(next);
    if (onToggle) onToggle(next);
  });
}
