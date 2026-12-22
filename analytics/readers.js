(() => {
  'use strict';
  const zh = document.documentElement.lang.startsWith('zh');
  if (window.languageRedirect) return;
  const endpoint = document.querySelector('meta[name=reader-service]')?.content;
  const map = document.getElementById('readers');
  const views = document.getElementById('article-views');
  const query = new URLSearchParams(location.search);
  if (query.has('page') || !endpoint) return;
  const page = location.pathname.replace(/^\/zh\//, '/').replace(/index\.html$/, '');
  const count = n => new Intl.NumberFormat('en').format(n);
  const get = (path, options={}) => fetch(endpoint + path, {
    credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(5500), ...options
  }).then(r => {
    if (!r.ok) throw new Error('Unavailable');
    return r.json();
  });
  const snapshot = (map || views) && fetch('/analytics/readership.json', {
    credentials:'omit', referrerPolicy:'no-referrer', cache:'no-cache'
  }).then(r=>r.ok ? r.json() : null).catch(()=>null);
  let liveViews=false;
  if (views) snapshot.then(saved=>{
    if (!liveViews && saved?.articles) displayViews({views:saved.articles[page]},saved.asOf);
  });
  function displayViews(data, asOf) {
    if (views && Number.isSafeInteger(data.views)) {
      views.textContent = count(data.views) + (zh ? ' 次浏览' : data.views === 1 ? ' view' : ' views');
      liveViews=!asOf;
      if (asOf) views.textContent+=(zh ? ' · 截至 ' : ' · As of ')+asOf;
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
    const names=new Intl.DisplayNames([zh?'zh-CN':'en'],{type:'region'});
    const centers=await fetch('/analytics/centers.json').then(r=>r.json());
    const periods=[...map.querySelectorAll('[data-days]')];
    const panel=map.querySelector('.reader-log'), rows=panel.querySelector('.reader-rows');
    const title=panel.querySelector('h3'), unit=panel.querySelector('small');
    const regionName=code=>names.of(code)||code;
    const formatSlot=iso=>{
      // Fixed UTC+8 for both languages, independent of the reader's browser.
      const local=new Date(Date.parse(iso)+8*3600000).toISOString();
      return [local.slice(5,10).replace('-','/'),local.slice(11,16)];
    };
    function renderRegions(data, asOf) {
      const countries=new Map(data.countries.map(c=>[c.code,c]));
      const recent=(data.recent||[]).filter(r=>countries.has(r.code) && Number.isFinite(Date.parse(r.slot)))
        .sort((a,b)=>Date.parse(b.slot)-Date.parse(a.slot)).slice(0,8);
      const timed=recent.length>0;
      panel.hidden=!countries.size;
      rows.replaceChildren();
      plane.replaceChildren();
      title.textContent=timed ? (zh?'最近访问':'Recent visits') : (zh?'地区浏览量':'Views by region');
      unit.textContent=timed ? ('UTC+8') : (zh?'浏览量':'Views');
      const pins=new Map(), items=[];
      const peak=Math.max(1,...data.countries.map(c=>c.views));
      const group=document.createElement('span');
      group.className='reader-callout';
      group.setAttribute('aria-hidden','true');
      const place=document.createElement('b'), metric=document.createElement('span');
      group.append(place,metric);
      plane.append(group);
      const stamp=asOf ? (zh?'快照 · ':'Snapshot · ')+asOf : '';
      out.textContent=stamp;
      if(!countries.size && !stamp) out.textContent=zh?'本时段暂无地区数据':'No regions for this period';
      function label(code) {
        const n=countries.get(code).views;
        return regionName(code)+' · '+count(n)+(zh?' 次浏览':n===1?' view':' views');
      }
      let selected, chosen;
      function highlight(code, row) {
        for(const [key, pin] of pins) pin.classList.toggle('active',key===code);
        for(const item of items) item.classList.toggle('active',row ? item===row : item.dataset.region===code);
        const pin=pins.get(code);
        group.hidden=!pin;
        if(pin){
          const east=parseFloat(pin.style.left)>58;
          group.classList.toggle('east',east);
          group.style.top=pin.style.top;
          group.style.left=pin.style.left;
          place.textContent=regionName(code);
          const n=countries.get(code).views;
          metric.textContent=count(n)+(zh?' 次浏览':n===1?' view':' views');
        }
      }
      function connect(button, code, row) {
        const show=()=>highlight(code,row);
        const restore=()=>highlight(selected,chosen);
        button.addEventListener('pointerenter',show);
        button.addEventListener('pointerleave',()=>{if(button!==document.activeElement)restore()});
        button.addEventListener('focus',show);
        button.addEventListener('blur',restore);
        button.addEventListener('click',()=>{
          selected=code;
          chosen=row;
          show();
          for(const item of items) item.setAttribute('aria-pressed',String(row ? row===item : code===item.dataset.region));
          if(!row){
            const first=items.find(item=>item.dataset.region===code);
            if(first) rows.scrollTop=first.offsetTop;
          }
        });
      }
      for(const {code,views,today} of data.countries) {
        if(!centers[code]) continue;
        const [x,y]=centers[code];
        const pin=document.createElement('button');
        pin.type='button';
        pin.className=today?'pin today':'pin';
        pin.style.left=x/9.6+'%'; pin.style.top=y/4.36+'%';
        pin.style.setProperty('--size',(6+8*Math.sqrt(views/peak))+'px');
        pin.setAttribute('aria-label',label(code));
        pins.set(code,pin);
        connect(pin,code);
        plane.append(pin);
      }
      for(const {code,slot,views} of timed ? recent : data.countries) {
        const button=document.createElement('button');
        button.type='button';
        button.className='reader-row';
        button.dataset.region=code;
        const iso=document.createElement('span');
        iso.className='reader-iso';
        iso.textContent=code;
        iso.setAttribute('aria-hidden','true');
        const name=document.createElement('span');
        name.className='reader-place';
        name.textContent=regionName(code);
        name.title=name.textContent;
        const value=document.createElement(timed?'time':'span');
        value.className='reader-value';
        if(timed){
          const [date,time]=formatSlot(slot);
          const day=document.createElement('span');
          day.textContent=date;
          value.dateTime=slot;
          value.append(day,' '+time);
          button.append(iso,name,value);
          button.setAttribute('aria-label',date+' '+time+' UTC+8 · '+label(code));
        } else {
          value.textContent=count(views);
          button.append(iso,name,value);
        }
        connect(button,code,button);
        rows.append(button);
        items.push(button);
      }
      rows.scrollTop=0;
      chosen=items[0];
      selected=chosen?.dataset.region;
      for(const item of items) item.setAttribute('aria-pressed',String(chosen===item));
      highlight(selected,chosen);
    }
    async function draw(days) {
      const id=++serial;
      periods.forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.days===days)));
      panel.hidden=true;
      plane.replaceChildren();
      map.querySelectorAll('dd').forEach(n=>n.textContent='—');
      out.textContent=zh?'正在加载读者分布…':'Loading readership…';
      function render(data, asOf) {
        if(id!==serial)return;
        renderRegions(data,asOf);
        const totals=[data.countries.length,data.visits,data.views];
        map.querySelectorAll('dd').forEach((n,i)=>n.textContent=count(totals[i]));
      }
      let live=false;
      const fallback=snapshot.then(saved=>{
        if (!live && saved?.periods?.[days]) {
          render(saved.periods[days],saved.asOf);
          return true;
        }
        return false;
      }).catch(()=>false);
      try {
        const data=await get('/summary?days='+days);
        render(data);
        live=true;
      } catch {
        if(await fallback || id!==serial)return;
        plane.replaceChildren();
        panel.hidden=true;
        map.querySelectorAll('dd').forEach(n=>n.textContent='—');
        out.textContent=zh?'统计暂不可用':'Statistics temporarily unavailable';
      }
    }
    periods.forEach(b=>b.onclick=()=>draw(b.dataset.days));
    draw('30');
  }
  function start(){
    if(document.hidden)return;
    document.removeEventListener('visibilitychange',start);
    if (map) setupMap().catch(()=>map.querySelector('output').textContent=zh?'地图暂不可用':'Map unavailable');
    collect();
  }
  document.addEventListener('visibilitychange',start);
  start();
})();

// Share the canonical URL with an optional channel tag. No external requests.
(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const info=document.querySelector('.reading-info');
  const canonical=document.querySelector('link[rel=canonical]');
  if (!info || !canonical || new URLSearchParams(location.search).has('page')) return;
  const menu=document.createElement('details');
  menu.className='share-links';
  menu.innerHTML=zh?'<summary>分享 ↗</summary><div><strong>复制分享链接</strong><output aria-live="polite"></output></div>':'<summary>Share ↗</summary><div><strong>Copy link for</strong><output aria-live="polite"></output></div>';
  const panel=menu.querySelector('div'), result=menu.querySelector('output');
  for(const [label,source,medium] of [[zh?'直接链接':'Direct link','',''],['X','x','social'],['LinkedIn','linkedin','social'],
      ['Reddit','reddit','community'],['Hacker News','hackernews','community'],['GitHub','github','profile'],['Juejin','juejin','community']]) {
    const url=new URL(canonical.href);
    if(source) {
      url.searchParams.set('utm_source',source);
      url.searchParams.set('utm_medium',medium);
      url.searchParams.set('utm_campaign',url.pathname.split('/').filter(Boolean).pop());
    }
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.onclick=async()=>{
      try {
        await navigator.clipboard.writeText(url.href);
        result.textContent=(zh?'已复制 · ':'Copied · ')+label;
      } catch {
        const input=document.createElement('input');
        input.readOnly=true;
        input.setAttribute('aria-label',zh?'复制分享链接':'Copy share link');
        input.value=url.href;
        result.replaceChildren(input);
        input.select();
      }
    };
    panel.insertBefore(button,result);
  }
  menu.addEventListener('toggle',()=>result.replaceChildren());
  document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false});
  menu.addEventListener('keydown',e=>{
    if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
  });
  info.append(menu);
})();
