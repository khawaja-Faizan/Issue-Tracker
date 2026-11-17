// Apply the saved palette before React mounts. An external script works with CSP.
(() => {
  let selected = 'olive';
  try {
    const saved = localStorage.getItem('zartash.theme');
    if (['olive', 'classic', 'dark'].includes(saved)) selected = saved;
  } catch {
    // Restricted browser storage must not prevent sign-in or rendering.
  }
  document.documentElement.dataset.theme = selected;
  document.documentElement.style.colorScheme =
    selected === 'dark' ? 'dark' : 'light';
})();
