import { getTree } from './api.js';

export async function renderTree(containerEl, { onOpenFile }) {
  async function renderFolder(ul, relPath) {
    const { entries } = await getTree(relPath);
    ul.innerHTML = '';
    for (const entry of entries) {
      const li = document.createElement('li');

      if (entry.type === 'folder') {
        li.classList.add('folder');
        li.dataset.expanded = 'false';

        const label = document.createElement('span');
        label.className = 'folder-label';
        label.textContent = entry.name;

        const childUl = document.createElement('ul');
        childUl.hidden = true;

        label.addEventListener('click', async () => {
          const expanded = li.dataset.expanded === 'true';
          if (expanded) {
            childUl.hidden = true;
            li.dataset.expanded = 'false';
            return;
          }
          if (childUl.dataset.loaded !== 'true') {
            await renderFolder(childUl, entry.path);
            childUl.dataset.loaded = 'true';
          }
          childUl.hidden = false;
          li.dataset.expanded = 'true';
        });

        li.appendChild(label);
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
  containerEl.appendChild(rootUl);
  await renderFolder(rootUl, '');
}
