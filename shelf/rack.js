(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  for (const rack of document.querySelectorAll('.work [data-previews]')) setup(rack);

  function fitTitles(titles) {
    // Fit the full headline above the excerpt, including long code identifiers.
    for (const el of titles) el.style.removeProperty('font-size');
    const sizes = titles.map(el => parseFloat(getComputedStyle(el).fontSize));
    for (let pass = 0; pass < 20; pass++) {
      const large = titles.map(el => el.offsetHeight > el.parentElement.offsetHeight * .425 ||
        el.scrollWidth > el.clientWidth + 1);
      if (!large.some(Boolean)) break;
      large.forEach((shrink, i) => {
        if (shrink) titles[i].style.fontSize = (sizes[i] *= .95) + 'px';
      });
    }
  }

  function setup(rack) {
    const pager = rack.closest('section').querySelector('.paging');
    const cards = [...rack.children];
    if (!pager || !cards.length) return;
    const titles = [...rack.querySelectorAll('.press-title')];
    const [previous, next] = pager.querySelectorAll('button');
    const counter = pager.querySelector('output');
    let stride, slots, rows, columns, start = 0;

    function clamp(index) {
      return Math.max(0, Math.min(columns - slots, index));
    }

    function update() {
      if (!stride) return;
      start = clamp(Math.round(rack.scrollLeft / stride));
      const last = Math.min((start + slots) * rows, cards.length);
      const label = (start * rows + 1) + '–' + last + ' / ' + cards.length;
      if (counter.textContent !== label) counter.textContent = label;
      previous.disabled = start === 0;
      next.disabled = last === cards.length;
    }

    function fit() {
      const style = getComputedStyle(rack);
      rows = parseInt(style.getPropertyValue('--rows'), 10) || 1;
      columns = Math.ceil(cards.length / rows);
      slots = parseInt(style.getPropertyValue('--slots'), 10);
      stride = columns > 1 ? cards[rows].offsetLeft - cards[0].offsetLeft : rack.clientWidth;
      pager.hidden = columns <= slots;
      rack.scrollLeft = clamp(start) * stride;
      update();
      if (titles.length) fitTitles(titles);
    }

    function go(index) {
      rack.scrollTo({left: clamp(index) * stride, behavior: motion.matches ? 'instant' : 'smooth'});
    }

    next.addEventListener('click', () => go(start + slots));
    previous.addEventListener('click', () => go(Math.floor((start - 1) / slots) * slots));
    rack.addEventListener('scroll', update, {passive:true});
    rack.addEventListener('keydown', event => {
      const link = event.target.closest('a');
      if (!link || event.altKey || event.metaKey || event.ctrlKey) return;
      const index = cards.indexOf(link.closest('li'));
      const delta = {ArrowRight:rows, ArrowLeft:-rows, ArrowUp:-1, ArrowDown:1}[event.key];
      if (!delta || index < 0) return;
      if (['ArrowUp', 'ArrowDown'].includes(event.key) &&
          Math.floor(index / rows) !== Math.floor((index + delta) / rows)) return;
      const target = cards[index + delta];
      if (!target) return;
      event.preventDefault();
      target.querySelector(link.matches('.upstream') ? '.upstream' : '.sheet,.memo').focus();
    });

    new ResizeObserver(fit).observe(rack);
    fit();
    document.fonts.ready.then(fit);
  }
})();
