export function initTheme({ getInitialTheme, onToggle } = {}) {
  const toggleBtn = document.getElementById('theme-toggle');
  const initial = (getInitialTheme && getInitialTheme()) || 'light';
  document.documentElement.setAttribute('data-theme', initial);

  toggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    if (onToggle) onToggle(next);
  });
}
