export function createTabManager(tabBarEl, { onActivate, onTabsChanged } = {}) {
  const tabs = new Map();
  let activePath = null;

  function render() {
    tabBarEl.innerHTML = '';
    for (const [relPath, tab] of tabs) {
      const dirty = tab.content !== tab.savedContent;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab' + (relPath === activePath ? ' active' : '') + (dirty ? ' dirty' : '');
      btn.dataset.path = relPath;

      const label = document.createElement('span');
      label.className = 'tab-label';
      const baseName = relPath.split('/').pop();
      label.textContent = dirty ? `${baseName} \u2022` : baseName;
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
    if (!tabs.has(relPath) || relPath === activePath) return;
    activePath = relPath;
    render();
    if (onActivate) onActivate(activePath, tabs.get(activePath));
  }

  function openTab(relPath, content, mtimeMs) {
    const isNew = !tabs.has(relPath);
    if (isNew) {
      tabs.set(relPath, { content, savedContent: content, mtimeMs });
    }

    if (relPath === activePath) {
      if (isNew) {
        render();
        if (onTabsChanged) onTabsChanged();
      }
      return;
    }

    activePath = relPath;
    render();
    if (onActivate) onActivate(activePath, tabs.get(activePath));
    if (isNew && onTabsChanged) onTabsChanged();
  }

  function updateContent(relPath, content) {
    const tab = tabs.get(relPath);
    if (!tab) return;
    tab.content = content;
    render();
  }

  function markSaved(relPath, content, mtimeMs) {
    const tab = tabs.get(relPath);
    if (!tab) return;
    tab.content = content;
    tab.savedContent = content;
    tab.mtimeMs = mtimeMs;
    render();
  }

  function closeTab(relPath) {
    const tab = tabs.get(relPath);
    if (!tab) return;
    if (tab.content !== tab.savedContent) {
      const name = relPath.split('/').pop();
      const discard = window.confirm(`Discard unsaved changes to ${name}?`);
      if (!discard) return;
    }

    const wasActive = activePath === relPath;
    tabs.delete(relPath);

    if (wasActive) {
      const remaining = [...tabs.keys()];
      activePath = remaining.length ? remaining[remaining.length - 1] : null;
    }

    render();
    if (onTabsChanged) onTabsChanged();
    if (wasActive && onActivate) onActivate(activePath, activePath ? tabs.get(activePath) : null);
  }

  function isDirty(relPath) {
    const tab = tabs.get(relPath);
    return !!tab && tab.content !== tab.savedContent;
  }

  function anyDirty() {
    for (const tab of tabs.values()) {
      if (tab.content !== tab.savedContent) return true;
    }
    return false;
  }

  function getTab(relPath) {
    return tabs.get(relPath);
  }

  function getActive() {
    return activePath;
  }

  function getAllPaths() {
    return [...tabs.keys()];
  }

  return {
    openTab,
    updateContent,
    markSaved,
    closeTab,
    isDirty,
    anyDirty,
    getTab,
    getActive,
    getAllPaths,
  };
}
