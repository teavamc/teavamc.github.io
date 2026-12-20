(() => {
  const rack = document.querySelector('[data-previews="notes"]');
  const pager = document.querySelector('.paging');
  const books = [...rack.querySelectorAll('.binding')];
  if (!books.length) return;
  const [previous, next] = pager.querySelectorAll('button');
  const counter = pager.querySelector('output');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const covers = {
  "multica-six-buffers": [
    "Multica",
    "Six|Buffers"
  ],
  "multica-cursor-and-unread": [
    "Multica",
    "995,000|Rows"
  ],
  "multica-timeline": [
    "Multica",
    "15 MB|Allocated"
  ],
  "dubbo-mcp-ack": [
    "Dubbo",
    "The 43-Byte|Reply"
  ],
  "dubbo-mcp-http2": [
    "Dubbo",
    "20 Lost|Replies"
  ],
  "opensandbox-redis-cancellation": [
    "OpenSandbox",
    "Waiting|on Redis"
  ],
  "dubbo-earthchen-diary": [
    "Dubbo",
    "Five|Approvals"
  ],
  "dubbo-xds-fixture": [
    "Dubbo",
    "Two Ready|Invokers"
  ],
  "dubbo-xds-line-141": [
    "Dubbo",
    "Line 141"
  ],
  "dubbo-agent-tools": [
    "Dubbo",
    "Local to|Remote"
  ],
  "hermes-redundant-lessons": [
    "Hermes",
    "One Blank|Line"
  ],
  "hermes-lesson-probe-writeback": [
    "Hermes",
    "A Winning|Skill"
  ],
  "hermes-skill-evidence": [
    "Hermes",
    "Measuring|a Skill"
  ],
  "hermes-skill-visibility": [
    "Hermes",
    "The Next|Turn"
  ],
  "agent-loop-evidence": [
    "Agents",
    "Another|Turn"
  ],
  "dubbo-exporter-lifetime": [
    "Dubbo",
    "Three|References"
  ],
  "deer-flow-second-wake": [
    "DeerFlow",
    "A Second|Wake"
  ],
  "deer-flow-goal-wakeups": [
    "DeerFlow",
    "One Wake,|Two Calls"
  ],
  "opensandbox-snapshot-recovery": [
    "OpenSandbox",
    "Snapshot|Recovery"
  ],
  "opensandbox-architecture-and-internals": [
    "OpenSandbox",
    "Architecture|& Internals"
  ],
  "localmcp-java-reflection-spring-ai": [
    "Spring AI",
    "Building|LocalMCP"
  ]
};
  const caption = document.createElement('a');
  caption.className = 'caption';
  caption.innerHTML = '<span class="serial"></span><span class="headline"></span><svg width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" fill="none" stroke-width="1.4" aria-hidden="true"><path d="M2 14L14 2M4 2H14V12"/></svg>';
  rack.after(caption);
  function select(i) {
    const book = books[i];
    if (!book) return;
    caption.setAttribute('href',book.getAttribute('href'));
    if (book.target) {caption.target=book.target; caption.rel=book.rel;}
    caption.querySelector('.serial').textContent='Nº '+String(i+1).padStart(2,'0');
    caption.querySelector('.headline').textContent=book.getAttribute('aria-label');
  }
  function engraving(i) {
    let curves = '';
    const id = 'stamp-'+i;
    for (let j=0; j<20; j++) {
      const t=j/19;
      switch(i%6) {
        case 0: curves+='<ellipse cx="60" cy="'+(18+t*38)+'" rx="'+(50-15*Math.sin(t*Math.PI))+'" ry="16"/>'; break;
        case 1: curves+='<path d="M'+(5+30*t)+' 66 L'+(51+22*t)+' 5 L'+(115-34*t)+' 66Z"/>';break;
        case 2: curves+='<ellipse cx="60" cy="37" rx="47" ry="17" transform="rotate('+(t*115-60)+' 60 37) scale(1 .92)"/>';break;
        case 3: curves+='<path d="M0 '+(10+48*t)+'C30 '+(-27+122*t)+' 36 '+(91-108*t)+' 60 37S90 '+(14+t*41)+' 120 '+(53-t*39)+'"/>'; break;
        case 4: curves+='<rect x="31" y="8" width="58" height="58" transform="rotate('+(t*80)+' 60 37)"/>';break;
        case 5: curves+='<ellipse cx="'+(24+t*72)+'" cy="37" rx="13" ry="32" transform="rotate('+(42*Math.cos(Math.PI*t))+' '+(24+t*72)+' 37)"/>'; break;
      }
    }
    return '<svg class="engraving" aria-hidden="true" viewBox="0 0 120 74" stroke-width=".84" fill="none"><defs><linearGradient id="'+id+'" x2="1" y2=".34"><stop stop-color="var(--dim)"/><stop offset=".34" stop-color="var(--bright)"/><stop offset=".62" stop-color="var(--stamp)"/><stop offset="1" stop-color="var(--dim)"/></linearGradient></defs><g stroke="url(#'+id+')">'+curves+'</g></svg>';
  }
  books.forEach((book,i)=>{
    const slug=book.pathname.split('/').filter(Boolean).pop();
    const title=book.querySelector('.bookTitle');
    const full=title.textContent;
    const [series,short]=covers[slug]||[book.querySelector('.colophon').textContent,full];
    const num=String(i+1).padStart(2,'0');
    book.setAttribute('aria-label',full);
    title.replaceChildren();
    if (covers[slug]) {
      for(const line of short.split('|')){
        const span=document.createElement('span');
        span.textContent=line; title.append(span);
      }
    } else { title.textContent=full; title.style.fontSize='9cqw'; }
    const imprint = book.querySelector('.imprint');
    imprint.innerHTML='<span></span><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 0V20M0 10H20M3 3L17 17M17 3L3 17"/></svg>';
    imprint.firstChild.textContent=series;
    book.querySelector('.colophon').textContent='Nº '+num;
    book.querySelector('.jacket').insertAdjacentHTML('beforeend',engraving(i)+'<span class="foil"></span>');
    book.insertAdjacentHTML('afterbegin','<span aria-hidden="true" class="rear"></span><span aria-hidden="true" class="paper-edge"></span><span aria-hidden="true" class="spine"><b>'+num+'</b><em>Research</em><i></i></span>');
    book.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')select(i)});
    book.addEventListener('focus',()=>select(i));
  });
  select(0);
  const labels = books.map(book => book.querySelector('.bookTitle'));
  let slots, stride, start = 0;
  function update() {
    if (!stride) return;
    const oldStart = start;
    start = Math.max(0, Math.min(books.length - slots, Math.round(rack.scrollLeft / stride)));
    if (oldStart!==start) {
      const focused=books.indexOf(document.activeElement);
      select(focused>=start && focused<start+slots ? focused : start);
    }
    counter.textContent = (start + 1) + (slots > 1 ? '–' + Math.min(start + slots,books.length) : '') + ' / ' + books.length;
    previous.disabled = start === 0;
    next.disabled = start + slots >= books.length;
  }
  function fit() {
    slots = parseInt(getComputedStyle(rack).getPropertyValue('--slots'),10);
    stride = books.length > 1 ? rack.children[1].offsetLeft - rack.children[0].offsetLeft : rack.clientWidth;
    rack.scrollLeft = Math.max(0,Math.min(start, books.length - slots)) * stride;
    update();
    for (const el of labels) el.style.removeProperty('font-size');
    for (let pass = 0; pass < 20; pass++) {
      const large = labels.map(el => el.offsetHeight > el.parentElement.offsetHeight * .272 || el.scrollWidth > el.clientWidth + 1);
      if (!large.some(Boolean)) break;
      const sizes=labels.map(el => parseFloat(getComputedStyle(el).fontSize));
      large.forEach((shrink,i) => {
        if (shrink) labels[i].style.fontSize = (sizes[i] * .95) + 'px';
      });
    }
  }
  function go(index) {
    rack.scrollTo({left:Math.max(0,Math.min(index,books.length - slots)) * stride,behavior:motion.matches ? 'instant' : 'smooth'});
  }
  next.addEventListener('click',() => go(start + slots));
  previous.addEventListener('click',() => go(Math.floor((start - 1)/slots)*slots));
  rack.addEventListener('scroll',update,{passive:true});
  rack.addEventListener('keydown',e => {
    const i = books.indexOf(e.target.closest('a'));
    if (i < 0 || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    books[Math.min(books.length-1,Math.max(0,i+(e.key==='ArrowRight'?1:-1)))].focus();
  });
  pager.hidden = false;
  new ResizeObserver(fit).observe(rack);
  fit();
  document.fonts.ready.then(fit);
})();
