(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const article = document.querySelector('#article');
  const outline = document.createElement('details');
  outline.id = 'outline';
  outline.innerHTML = zh ? '<summary>本文目录</summary><nav aria-label="本文目录"></nav>' : '<summary>On this page</summary><nav aria-label="On this page"></nav>';
  const layout = document.querySelector('.layout');
  const pane = article.closest('.pane');
  const aside = layout.querySelector('.aside');
  const nav = outline.querySelector('nav');
  const mobile = matchMedia('(max-width: 44rem)');
  const wide = matchMedia('(min-width: 72rem)');
  function placeOutline() {
    if (wide.matches) layout.append(outline);
    else if (mobile.matches) aside.append(outline);
    else pane.prepend(outline);
    outline.open = wide.matches;
    // On phones only one navigation panel should cover the article at a time.
    for (const panel of [aside.querySelector('#menu'), outline]) {
      if (mobile.matches) panel.setAttribute('name', 'reader-navigation');
      else panel.removeAttribute('name');
    }
  }
  placeOutline();
  let sections = [];
  let current;
  function track() {
    if (!sections.length) return;
    const end = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const threshold = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) + 4;
    const next = end ? sections.length - 1 :
      sections.filter(h => h.getBoundingClientRect().top <= threshold).length - 1;
    if (current === next) return;
    current = next;
    [...nav.children].forEach((link, i) => {
      if (i === next) {
        link.setAttribute('aria-current', 'location');
        if (wide.matches && outline.open) {
          const top = link.offsetTop - outline.scrollTop;
          if (top < 0 || top + link.offsetHeight > outline.clientHeight)
            outline.scrollTop = link.offsetTop - outline.clientHeight / 2;
        }
      }
      else link.removeAttribute('aria-current');
    });
  }
  // Deferred scripts can run after an image has already failed.
  const watched = new WeakSet();
  function watchFigure(img) {
    if (!img.dataset.original || watched.has(img)) return;
    watched.add(img);
    function recover() {
      const zoom = img.closest('a[data-zoom]');
      if (img.src !== img.dataset.original) {
        img.src = img.dataset.original;
        if (zoom) zoom.href = img.src;
        return;
      }
      // Preserve the description and a manual link without an empty canvas.
      (zoom || img).replaceWith(Object.assign(document.createElement('a'), {
        href: img.dataset.original,
        textContent: (img.alt || (zh ? '示意图' : 'Diagram')) + (zh ? '（打开原图 ↗）' : ' (Open original ↗)'),
        target: '_blank', rel: 'noopener'
      }));
    }
    img.addEventListener('error', recover);
    if (img.complete && !img.naturalWidth) recover();
  }
  function prepare() {
    sections = [...article.querySelectorAll('h2[id]')];
    const long = article.dataset.id !== 'Home' && sections.length >= 3;
    article.classList.toggle('long', long);
    outline.hidden = !long;
    if (!long) sections = [];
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
      a.dataset.zoom = '';
      a.href = img.src;
      a.target = '_blank';
      a.rel = 'noopener';
      a.title = zh ? '查看大图' : 'Open full-size diagram';
      img.replaceWith(a);
      a.append(img);
    }
    article.querySelectorAll('img[data-original]').forEach(watchFigure);
    current = null;
    track();
  }
  nav.addEventListener('click', () => { if (!wide.matches) outline.open = false; });
  wide.addEventListener('change', placeOutline);
  mobile.addEventListener('change', placeOutline);
  window.addEventListener('scroll', track, {passive:true});
  new MutationObserver(prepare).observe(article, {childList:true});
  prepare();
})();
