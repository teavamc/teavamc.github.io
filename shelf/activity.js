(() => {
  const host = document.querySelector('.activity');
  if (!host || window.languageRedirect) return;
  const zh = document.documentElement.lang.startsWith('zh');
  const locale = zh ? 'zh-CN' : 'en-US';
  const dayMs = 86400000;
  const fmt = new Intl.DateTimeFormat(locale, {timeZone:'UTC',year:'numeric',month:'short',day:'numeric'});
  const count = n => zh ? n.toLocaleString(locale)+' 次贡献'
    : n.toLocaleString(locale)+(n===1 ? ' contribution' : ' contributions');

  function draw({start,end,days}) {
    const first = Date.parse(start);
    if (!Array.isArray(days) || days.length < 181 || days.length > 184 ||
        first + (days.length - 1)*dayMs !== Date.parse(end) ||
        !days.every(([n,level]) => Number.isInteger(n) && n >= 0 && Number.isInteger(level) && level >= 0 && level <= 4))
      throw new Error('Invalid contribution calendar');
    const grid = document.createElement('div');
    grid.className = 'activity-days';
    const offset = new Date(first).getUTCDay();
    grid.style.setProperty('--weeks',Math.ceil((days.length + offset) / 7));
    const summary = count(days.reduce((sum,[n]) => sum+n,0));
    const range = fmt.format(first)+' – '+fmt.format(Date.parse(end));
    const label = document.createElement('figcaption');
    const link = document.createElement('a');
    link.href = 'https://github.com/teavamc?tab=overview&from='+start+'&to='+end;
    link.textContent = zh ? 'GitHub · 近半年 ↗' : 'GitHub · 6 months ↗';
    link.title = range;
    const detail = document.createElement('span');
    detail.textContent = summary;
    label.append(link,detail);

    let current;
    function show(index, focus=false) {
      if (current) current.removeAttribute('data-active');
      current = grid.children[index];
      detail.textContent = current ? current.getAttribute('aria-label') : summary;
      if (!current) return;
      current.dataset.active = '';
      if (focus) {
        grid.querySelector('[tabindex="0"]').tabIndex = -1;
        current.tabIndex = 0;
        current.focus({preventScroll:true});
      }
    }
    days.forEach(([n,level],i) => {
      const day = document.createElement('button');
      day.type = 'button';
      day.tabIndex = i === days.length-1 ? 0 : -1;
      day.dataset.level = level;
      day.setAttribute('aria-label',fmt.format(first+i*dayMs)+' · '+count(n));
      if (i === 0) day.style.gridRowStart = String(offset+1);
      day.addEventListener('pointerenter',()=>show(i));
      day.addEventListener('focus',()=>show(i));
      day.addEventListener('click',()=>show(i));
      day.addEventListener('keydown',e=>{
        const to = {ArrowUp:i-1,ArrowDown:i+1,ArrowLeft:i-7,ArrowRight:i+7,Home:0,End:days.length-1}[e.key];
        if (to === undefined) return;
        e.preventDefault();
        show(Math.max(0,Math.min(days.length-1,to)),true);
      });
      grid.append(day);
    });
    grid.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse') show(-1); });
    grid.addEventListener('focusout',()=>show(-1));
    host.setAttribute('aria-label','GitHub · '+range+' · '+summary);
    host.replaceChildren(grid,label);
    host.hidden = false;
  }
  fetch('/shelf/activity.json',{cache:'no-cache'}).then(response=>{
    if (!response.ok) throw new Error(response.status);
    return response.json();
  }).then(draw).catch(()=>{host.hidden = true;});
})();
