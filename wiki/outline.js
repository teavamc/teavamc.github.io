(() => {
  const article = document.querySelector('#article');
  const outline = document.createElement('details');
  outline.id = 'outline';
  outline.innerHTML = '<summary>On this page</summary><nav aria-label="On this page"></nav>';
  document.querySelector('.aside').append(outline);
  const nav = outline.querySelector('nav');
  const compact = matchMedia('(max-width: 44rem)');
  let sections = [];
  let current;
  function track() {
    const next = sections.filter(h => h.getBoundingClientRect().top <= 118).length - 1;
    if (current === next) return;
    current = next;
    [...nav.children].forEach((link, i) => {
      if (i === next) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function prepare() {
    sections = [...article.querySelectorAll('h2[id]')];
    const long = article.dataset.id !== 'Home' && sections.length >= 3;
    article.classList.toggle('long', long);
    outline.hidden = !long;
    if (!long) sections = [];
    outline.open = !compact.matches;
    nav.replaceChildren(...sections.map(h => {
      const link = document.createElement('a');
      link.href = '#' + encodeURIComponent(h.id);
      link.textContent = h.textContent;
      return link;
    }));
    for (const table of article.querySelectorAll('table')) {
      const labels = [...table.querySelectorAll('thead th')].map(th => th.textContent);
      if (labels.length !== 3) continue;
      table.classList.add('compare');
      for (const row of table.querySelectorAll('tbody tr')) {
        [...row.cells].forEach((cell, i) => cell.dataset.label = labels[i]);
      }
    }
    for (const img of article.querySelectorAll('img:only-child')) {
      // Reserve space for diagrams named with their pixel dimensions before lazy loading.
      const size = img.src.match(/-(\d+)x(\d+)\.(?:png|svg)$/);
      if (size) { img.width = Number(size[1]); img.height = Number(size[2]); }
      if (img.closest('a')) continue;
      const a = document.createElement('a');
      a.href = img.src;
      a.target = '_blank';
      a.rel = 'noopener';
      a.title = 'Open full-size diagram';
      img.replaceWith(a);
      a.append(img);
    }
    current = null;
    track();
  }
  nav.addEventListener('click', () => { if (compact.matches) outline.open = false; });
  compact.addEventListener('change', () => outline.open = !compact.matches);
  window.addEventListener('scroll', track, {passive:true});
  new MutationObserver(prepare).observe(article, {childList:true});
  prepare();
})();
