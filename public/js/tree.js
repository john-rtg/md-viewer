import { getTree } from './api.js';

function addCreateControl(parentRelPath, onCreateFile, refresh) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'new-file-control';
  btn.textContent = '+';
  btn.title = 'New file';

  btn.addEventListener('click', async (event) => {
    event.stopPropagation();
    let filename = '';
    for (;;) {
      filename = window.prompt('New file name:', filename);
      if (filename === null) return;
      const result = await onCreateFile(parentRelPath, filename);
      if (result && result.ok) {
        await refresh();
        return;
      }
      window.alert((result && result.error) || 'Could not create file.');
    }
  });

  return btn;
}

export async function renderTree(containerEl, { onOpenFile, onCreateFile }) {
  async function renderFolder(ul, relPath) {
    const { entries } = await getTree(relPath);
    ul.innerHTML = '';
    for (const entry of entries) {
      const li = document.createElement('li');

      if (entry.type === 'folder') {
        li.classList.add('folder');
        li.dataset.expanded = 'false';

        const row = document.createElement('div');
        row.className = 'folder-row';

        const label = document.createElement('span');
        label.className = 'folder-label';
        label.textContent = entry.name;

        const childUl = document.createElement('ul');
        childUl.hidden = true;

        const expand = async () => {
          await renderFolder(childUl, entry.path);
          childUl.dataset.loaded = 'true';
          childUl.hidden = false;
          li.dataset.expanded = 'true';
        };

        label.addEventListener('click', async () => {
          const expanded = li.dataset.expanded === 'true';
          if (expanded) {
            childUl.hidden = true;
            li.dataset.expanded = 'false';
            return;
          }
          if (childUl.dataset.loaded !== 'true') {
            await expand();
          } else {
            childUl.hidden = false;
            li.dataset.expanded = 'true';
          }
        });

        row.appendChild(label);
        if (onCreateFile) {
          row.appendChild(addCreateControl(entry.path, onCreateFile, expand));
        }
        li.appendChild(row);
        li.appendChild(childUl);
      } else {
        li.classList.add('file');
        li.textContent = entry.name;
        li.addEventListener('click', () => onOpenFile(entry.path));
      }

      ul.appendChild(li);
    }
  }

  containerEl.innerHTML = '';

  const rootUl = document.createElement('ul');
  const refreshRoot = () => renderFolder(rootUl, '');

  if (onCreateFile) {
    containerEl.appendChild(addCreateControl('', onCreateFile, refreshRoot));
  }
  containerEl.appendChild(rootUl);
  await refreshRoot();
}
