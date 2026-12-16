(() => {
  'use strict';
  const endpoint = document.querySelector('meta[name=reader-service]')?.content;
  const map = document.getElementById('readers');
  const views = document.getElementById('article-views');
  const query = new URLSearchParams(location.search);
  if (query.has('page') || !endpoint) return;
  const page = location.pathname.replace(/index\.html$/, '');
  const count = n => new Intl.NumberFormat('en').format(n);
  const get = (path, options={}) => fetch(endpoint + path, {
    credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(5500), ...options
  }).then(r => {
    if (!r.ok) throw new Error('Unavailable');
    return r.json();
  });
  function displayViews(data) {
    if (views && Number.isSafeInteger(data.views)) {
      views.textContent = count(data.views) + (data.views === 1 ? ' view' : ' views');
      views.hidden = false;
    }
  }
  function collect() {
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl || navigator.webdriver) {
      if (views) get('/views?page='+encodeURIComponent(page)).then(displayViews).catch(()=>{});
      return;
    }
    const tag = key => {
      const value = (query.get('utm_'+key)||'').toLowerCase();
      return /^[a-z0-9_-]{1,64}$/.test(value) ? value : '';
    };
    const ref = document.referrer ? new URL(document.referrer).hostname : '';
    const sources = {'x.com':'x','t.co':'x','twitter.com':'x','github.com':'github','reddit.com':'reddit',
      'google.com':'google','linkedin.com':'linkedin','news.ycombinator.com':'hackernews','juejin.cn':'juejin','bing.com':'bing'};
    const channel = Object.entries(sources).find(([host])=>ref===host||ref.endsWith('.'+host))?.[1];
    let attribution = {source:tag('source') || channel || (ref && ref!==location.hostname ? 'other' : 'direct'),
      medium:tag('medium'), campaign:tag('campaign')};
    let entry=true;
    try {
      const now=Date.now();
      const previous=JSON.parse(sessionStorage.getItem('reading-session'));
      if (previous && now-previous.time<1800000 && !tag('source') && (!ref || ref===location.hostname)) {
        entry=false;
        attribution=previous.attribution;
      }
      sessionStorage.setItem('reading-session',JSON.stringify({time:now,attribution}));
    } catch { /* Storage may be disabled. */ }
    const send = kind => get('/collect',{method:'POST',keepalive:true,
      body:JSON.stringify({kind,page,entry,...attribution})}).catch(()=>({}));
    send('view').then(displayViews);
    if (!views) return;
    const article=document.querySelector('article');
    let seconds=0, deepest=0;
    const timer=setInterval(()=>{
      if (document.hidden || !document.hasFocus()) return;
      const rect=article.getBoundingClientRect();
      deepest=Math.max(deepest,(innerHeight-rect.top)/rect.height);
      if (++seconds>=30 && deepest>=0.5) {
        clearInterval(timer);
        send('read');
      }
    },1000);
    const clicked = e => {
      const a=e.target.closest('a');
      if(a?.hostname==='github.com'){
        document.removeEventListener('click',clicked);
        send('github');
      }
    };
    document.addEventListener('click',clicked);
  }

  async function setupMap() {
    map.querySelectorAll('[hidden]').forEach(el=>el.hidden=false);
    let serial=0;
    const out=map.querySelector('output'), plane=map.querySelector('.atlas');
    const names=new Intl.DisplayNames(['en'],{type:'region'});
    const centers=await fetch('/analytics/centers.json').then(r=>r.json());
    const periods=[...map.querySelectorAll('[data-days]')];
    async function draw(days) {
      const id=++serial;
      periods.forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.days===days)));
      out.textContent='Loading readership…';
      try {
        const data=await get('/summary?days='+days);
        if(id!==serial)return;
        plane.replaceChildren();
        const peak=data.countries[0]?.views||1;
        const summary=data.countries.length ? 'Explore a gold marker' : 'No regions recorded for this period';
        for (const {code,views,today} of data.countries) {
          if (!centers[code]) continue;
          const [x,y]=centers[code];
          const pin=document.createElement('button');
          const label=names.of(code)+' · '+count(views)+(views===1?' view':' views');
          pin.className=today?'pin today':'pin';
          pin.style.left=x/9.6+'%'; pin.style.top=y/4.36+'%';
          pin.style.setProperty('--size',(6+10*Math.sqrt(views/peak))+'px');
          pin.setAttribute('aria-label',label);
          for (const event of ['focus','pointerenter','click']) pin.addEventListener(event,()=>out.textContent=label);
          for (const event of ['blur','pointerleave']) pin.addEventListener(event,()=>out.textContent=summary);
          plane.append(pin);
        }
        const totals=[data.countries.length,data.visits,data.views];
        map.querySelectorAll('dd').forEach((n,i)=>n.textContent=count(totals[i]));
        out.textContent=summary;
      } catch {
        if(id!==serial)return;
        plane.replaceChildren();
        map.querySelectorAll('dd').forEach(n=>n.textContent='—');
        out.textContent='Statistics temporarily unavailable';
      }
    }
    periods.forEach(b=>b.onclick=()=>draw(b.dataset.days));
    draw('30');
  }
  function start(){
    if(document.hidden)return;
    document.removeEventListener('visibilitychange',start);
    if (map) setupMap().catch(()=>map.querySelector('output').textContent='Map unavailable');
    collect();
  }
  document.addEventListener('visibilitychange',start);
  start();
})();
