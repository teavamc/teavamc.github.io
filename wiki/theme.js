(() => {
  const root = document.documentElement;
  let theme;
  try { theme = localStorage.getItem('teavamc.shelf.theme'); } catch {}
  if (['dark','light'].includes(theme)) root.dataset.theme = theme;
})();

document.addEventListener("DOMContentLoaded", () => {
  const root = document.documentElement;
  const control = document.querySelector('#color-switch');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : system.matches;
  function label() {
    const title = document.documentElement.lang.startsWith('zh') ? (dark() ? '切换到浅色' : '切换到深色') : dark() ? 'Use light background' : 'Use dark background';
    control.title = title;
    control.setAttribute('aria-label',title);
    control.querySelector('.moon').style.display = dark() ? 'none' : '';
    control.querySelector('.sun').style.display = dark() ? '' : 'none';
  }
  control.addEventListener('click', () => {
    root.dataset.theme = dark() ? 'light' : 'dark';
    try { localStorage.setItem('teavamc.shelf.theme',root.dataset.theme); } catch {}
    label();
  });
  control.hidden = false;
  system.addEventListener('change',label);
  label();
});
