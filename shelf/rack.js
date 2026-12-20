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
    "Tuning a|Comment|Lookup"
  ],
  "multica-cursor-and-unread": [
    "Multica",
    "The Cost of|Paging|Through Chat"
  ],
  "multica-timeline": [
    "Multica",
    "Why a|Timeline|Used 15 MB"
  ],
  "dubbo-mcp-ack": [
    "Dubbo",
    "A Stalled|MCP|Handshake"
  ],
  "dubbo-mcp-http2": [
    "Dubbo",
    "Lost Tool|Replies on|HTTP/2"
  ],
  "opensandbox-redis-cancellation": [
    "OpenSandbox",
    "A Race in|Sandbox|Cleanup"
  ],
  "dubbo-earthchen-diary": [
    "Dubbo",
    "Inside Five|PR Reviews"
  ],
  "dubbo-xds-fixture": [
    "Dubbo",
    "An xDS|Startup|Timeout"
  ],
  "dubbo-xds-line-141": [
    "Dubbo",
    "A Race in|an xDS Test"
  ],
  "dubbo-agent-tools": [
    "Dubbo",
    "Calling RPC|Services|from MCP"
  ],
  "hermes-redundant-lessons": [
    "Hermes",
    "The Lesson|Probe That|Never Ran"
  ],
  "hermes-lesson-probe-writeback": [
    "Hermes",
    "Why a Saved|Skill Failed|to Load"
  ],
  "hermes-skill-evidence": [
    "Hermes",
    "Did the Skill|Improve?"
  ],
  "hermes-skill-visibility": [
    "Hermes",
    "Stale Skill|Descriptions"
  ],
  "agent-loop-evidence": [
    "Agents",
    "When Should|an Agent|Continue?"
  ],
  "dubbo-exporter-lifetime": [
    "Dubbo",
    "An Exporter|That Never|Shut Down"
  ],
  "deer-flow-second-wake": [
    "DeerFlow",
    "Why a Goal|Stayed Asleep"
  ],
  "deer-flow-goal-wakeups": [
    "DeerFlow",
    "Why a Tool|Ran Twice"
  ],
  "opensandbox-snapshot-recovery": [
    "OpenSandbox",
    "Retrying|Snapshot|Recovery"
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
  // A single foil stamp per cover. Each path uses the same 64-unit die.
  const stamps = [
    'M8 48L13 12L23 6L17 43Z M21 46L27 13L38 8L30 41Z M29 47L43 17L54 15L39 42Z M19 52L58 30V41L19 57Z',
    'M6 30A26 26 0 0 1 58 30Z M6 34H58L56 41H8Z M11 45H53Q32 69 11 45Z',
    'M32 5A27 27 0 1 0 32 59A27 27 0 1 0 32 5Z M37 12A20 20 0 1 0 37 52A20 20 0 1 0 37 12Z M42 26A6 6 0 1 0 42 38A6 6 0 1 0 42 26Z',
    'M6 7H30V31A24 24 0 0 1 6 7Z M34 7V31H58A24 24 0 0 0 34 7Z M6 35H30V59A24 24 0 0 0 6 35Z M34 35H58A24 24 0 0 1 34 59Z',
    'M3 52L28 10H39L14 52Z M21 52L46 10H57L32 52Z M39 52L52 30L62 52Z',
    'M8 56V31A24 24 0 1 1 56 31V56H45V31A13 13 0 1 0 19 31V56Z M25 49A7 7 0 1 0 39 49A7 7 0 1 0 25 49Z',
  ];
  function engraving(i) {
    const id = 'stamp-'+i;
    return `<svg class="engraving" aria-hidden="true" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="1" y2=".65">
          <stop stop-color="var(--dim)"/>
          <stop offset=".42" stop-color="var(--bright)"/>
          <stop offset=".7" stop-color="var(--stamp)"/>
          <stop offset="1" stop-color="var(--dim)"/>
        </linearGradient>
      </defs>
      <path fill="url(#${id})" fill-rule="evenodd" d="${stamps[i % stamps.length]}"/>
    </svg>`;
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
        span.textContent=line;
        if (title.childElementCount) title.append(' ');
        title.append(span);
      }
    } else { title.textContent=full; title.style.fontSize='9cqw'; }
    const imprint = book.querySelector('.imprint');
    imprint.textContent=series;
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
      const large = labels.map(el => el.offsetHeight > el.parentElement.offsetHeight * .306 || el.scrollWidth > el.clientWidth + 1);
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
