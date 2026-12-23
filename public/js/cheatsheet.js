export function initCheatsheet(triggerEl, modalEl) {
  triggerEl.addEventListener('click', () => modalEl.showModal());

  modalEl.addEventListener('click', (event) => {
    if (event.target === modalEl) modalEl.close();
  });

  const closeBtn = modalEl.querySelector('[data-cheatsheet-close]');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => modalEl.close());
  }
}
