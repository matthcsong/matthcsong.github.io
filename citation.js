document.querySelectorAll('.resources [aria-controls]').forEach(toggle => {
  const box = document.getElementById(toggle.getAttribute('aria-controls'));
  const copy = box.querySelector('.copy');
  const statusLine = box.querySelector('[role="status"]');
  toggle.addEventListener('click', () => {
    box.hidden = !box.hidden;
    toggle.setAttribute('aria-expanded', String(!box.hidden));
    statusLine.textContent = '';
  });
  copy.addEventListener('click', async () => {
    const entry = box.querySelector('pre');
    try {
      await navigator.clipboard.writeText(entry.textContent);
      statusLine.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(entry);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      statusLine.textContent = 'Selected for manual copying';
    }
  });
});
