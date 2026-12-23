export function createTabManager(tabBarEl, { onActivate } = {}) {
  const tabs = new Map();
  let activePath = null;

  function render() {
    tabBarEl.innerHTML = '';
    for (const [relPath, tab] of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab' + (relPath === activePath ? ' active' : '') + (tab.dirty ? ' dirty' : '');
      btn.dataset.path = relPath;

      const label = document.createElement('span');
      label.className = 'tab-label';
      const baseName = relPath.split('/').pop();
      label.textContent = tab.dirty ? `${baseName} \u2022` : baseName;
      btn.appendChild(label);

      const closeBtn = document.createElement('span');
      closeBtn.className = 'tab-close';
      closeBtn.textContent = '\u00d7';
      closeBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        closeTab(relPath);
      });
      btn.appendChild(closeBtn);

      btn.addEventListener('click', () => activate(relPath));
      tabBarEl.appendChild(btn);
    }
  }

  function activate(relPath) {
    if (!tabs.has(relPath)) return;
    activePath = relPath;
    render();
    if (onActivate) onActivate(relPath, tabs.get(relPath));
  }

  function openTab(relPath, content, mtimeMs) {
    if (!tabs.has(relPath)) {
      tabs.set(relPath, { content, mtimeMs, dirty: false });
    }
    activate(relPath);
  }

  function closeTab(relPath) {
    const tab = tabs.get(relPath);
    if (tab && tab.dirty) {
      const name = relPath.split('/').pop();
      const discard = window.confirm(`Discard unsaved changes to ${name}?`);
      if (!discard) return;
    }
    tabs.delete(relPath);
    if (activePath === relPath) {
      const remaining = [...tabs.keys()];
      activePath = remaining.length ? remaining[remaining.length - 1] : null;
    }
    render();
    if (onActivate) onActivate(activePath, activePath ? tabs.get(activePath) : null);
  }

  function setDirty(relPath, isDirty) {
    const tab = tabs.get(relPath);
    if (!tab) return;
    tab.dirty = isDirty;
    render();
  }

  function getActive() {
    return activePath;
  }

  function getAllPaths() {
    return [...tabs.keys()];
  }

  return { openTab, closeTab, setDirty, getActive, getAllPaths };
}
