(() => {
  const rack = document.querySelector('[data-previews="notes"]');
  const pager = document.querySelector('.paging');
  const notes = [...rack.querySelectorAll('.sheet')];
  if (!notes.length) return;
  const titles = notes.map(note => note.querySelector('.press-title'));
  const [previous, next] = pager.querySelectorAll('button');
  const counter = pager.querySelector('output');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let slots, stride, start = 0;

  function clamp(index) {
    return Math.max(0, Math.min(notes.length - slots, index));
  }

  function update() {
    if (!stride) return;
    start = clamp(Math.round(rack.scrollLeft / stride));
    counter.textContent = (start + 1) + '–' + Math.min(start + slots, notes.length) + ' / ' + notes.length;
    previous.disabled = start === 0;
    next.disabled = start + slots >= notes.length;
  }

  function fit() {
    slots = parseInt(getComputedStyle(rack).getPropertyValue('--slots'), 10);
    stride = notes.length > 1 ? rack.children[1].offsetLeft - rack.children[0].offsetLeft : rack.clientWidth;
    rack.scrollLeft = clamp(start) * stride;
    update();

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

  function go(index) {
    rack.scrollTo({left: clamp(index) * stride, behavior: motion.matches ? 'instant' : 'smooth'});
  }

  next.addEventListener('click', () => go(start + slots));
  previous.addEventListener('click', () => go(Math.floor((start - 1) / slots) * slots));
  rack.addEventListener('scroll', update, {passive:true});
  rack.addEventListener('keydown', event => {
    const i = notes.indexOf(event.target.closest('a'));
    if (i < 0 || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const target = notes[i + (event.key === 'ArrowRight' ? 1 : -1)];
    if (target) target.focus();
  });
  pager.hidden = false;
  new ResizeObserver(fit).observe(rack);
  fit();
  document.fonts.ready.then(fit);
})();
