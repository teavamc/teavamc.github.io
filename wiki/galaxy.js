// A progressively enhanced reading index. Titles, order and URLs come from the Wiki.
(() => {
  const article=document.querySelector('#article[data-id="Home"]');
  if (!article || window.languageRedirect || new URLSearchParams(location.search).has('page')) return;
  const layout=article.closest('.layout');
  const zh=document.documentElement.lang.startsWith('zh');
  const t=(cn,en)=>zh?cn:en;
  // Match stable page IDs, independent of translation. Specific rules precede project defaults.
  const topics=[
    ['scheduling','调度与唤醒','Agent scheduling',/^(agentteams-|agent-loop-|deer-flow-)/,21,22],
    ['learning','技能学习与评估','Skill evaluation',/^hermes-/,54,13],
    ['sandbox','沙箱运行时','Sandbox runtimes',/opensandbox/,83,30],
    ['performance','查询与内存优化','Queries & memory',/^multica-/,78,68],
    ['mcp','MCP 与工具调用','MCP & tools',/mcp/,48,81],
    ['rpc','RPC 与服务注册','RPC & registration',/^dubbo-(agent-tools|exporter-)/,16,71],
    ['ci','CI 与版本验证','CI & releases',/^dubbo-/,23,46],
    ['other','其他研究','Other research',/.*/,66,45]
  ];
  const patterns=[
    [[-48,6],[-20,-13],[10,7],[46,-6]],
    [[-47,-8],[-14,7],[14,-13],[47,5]],
    [[-33,9],[0,-12],[36,1]],
    [[-34,-10],[-2,8],[36,-6]],
    [[-36,2],[-3,-10],[34,9]],
    [[-20,-7],[20,8]],
    [[-22,7],[22,-10]]
  ];
  function shape(count,i) {
    if(patterns[i]?.length===count)return patterns[i];
    return Array.from({length:count},(_,j)=>[(j-(count-1)/2)*Math.min(34,100/Math.max(1,count-1)),(j%2?1:-1)*8]);
  }
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  };
  function link(cls,href,label){
    const node=el('a',cls,label);
    node.href=href;
    return node;
  }
  const sky=el('div','sky');
  const head=el('div','sky-head');
  const title=el('h1','',article.querySelector('h1').textContent);
  const stats=el('span','sky-stats');
  const nav=el('nav','sky-nav');
  nav.setAttribute('aria-label',t('笔记视图','Note views'));
  const mapLink=link('','#galaxy',t('星图','Galaxy'));
  const listLink=link('','#list',t('列表','List'));
  nav.append(mapLink,listLink);
  head.append(title,stats,nav);
  const spread=el('div','sky-spread');
  const field=el('div','sky-field');
  const canvas=el('canvas','sky-dust');
  canvas.setAttribute('aria-hidden','true');
  const groups=el('div','sky-groups');
  const hint=el('div','sky-hint',t('选主题看目录，点星星读笔记','Select a topic or open a note by its star'));
  const panel=el('section','sky-panel');
  panel.setAttribute('aria-live','polite');
  panel.setAttribute('aria-atomic','true');
  const all=el('div','sky-list');
  const legacy=link('sky-back','#galaxy',t('← 返回星图','← Galaxy'));
  field.append(canvas,groups,hint);
  spread.append(field,panel);
  sky.append(head,spread,all);
  let catalog=[], current=0;
  const pad=n=>String(n).padStart(2,'0');
  const route=g=>'#topic-'+g.key;
  function entries(){
    const buckets=topics.map(([key,cn,en,match,x,y],i)=>({key,title:t(cn,en),match,x,y,i,notes:[]}));
    const seen=new Set();
    for (const a of article.querySelectorAll('li a[data-page]')){
      if(seen.has(a.pathname))continue;
      seen.add(a.pathname);
      const id=a.dataset.page.toLowerCase();
      const topic=buckets.find(b=>b.match.test(id));
      topic.notes.push({id,href:a.getAttribute('href'),title:a.textContent.trim()});
    }
    return buckets.filter(b=>b.notes.length);
  }
  function readingList(g){
    const ul=el('ul','sky-entries');
    for(const [i,n] of g.notes.entries()){
      const item=el('li','');
      const a=link('',n.href);
      const number=el('span','sky-no',pad(i+1));
      number.setAttribute('aria-hidden','true');
      a.append(number,el('span','',n.title));
      const star=g.stars[i];
      for(const event of ['mouseenter','focus'])a.addEventListener(event,()=>star.classList.add('lit'));
      for(const event of ['mouseleave','blur'])a.addEventListener(event,()=>star.classList.remove('lit'));
      item.append(a);
      ul.append(item);
    }
    return ul;
  }
  function constellation(g,index){
    const box=el('div','constellation');
    box.style.setProperty('--x',g.x+'%');
    box.style.setProperty('--y',g.y+'%');
    box.style.setProperty('--mx',((index===6 && catalog.length===7)?50:index%2?75:25)+'%');
    box.style.setProperty('--my',(11+Math.floor(index/2)*23+(index%2?4:0))+'%');
    const points=shape(g.notes.length,g.i);
    const belt=el('div','sky-belt');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('viewBox','-60 -20 120 40');
    const path=document.createElementNS(svg.namespaceURI,'polyline');
    path.setAttribute('points',points.join(' '));
    svg.append(path);
    belt.append(svg);
    g.stars=g.notes.map((n,i)=>{
      const star=link('sky-star',n.href);
      star.setAttribute('aria-label',n.title);
      star.style.left=(60+points[i][0])+'px';
      star.style.top=(20+points[i][1])+'px';
      const tooltip=el('span','sky-tip',n.title);
      tooltip.setAttribute('aria-hidden','true');
      star.append(tooltip);
      for(const event of ['mouseenter','focus'])star.addEventListener(event,()=>{
        const rect=star.getBoundingClientRect();
        const x=rect.left+14;
        tooltip.style.bottom=rect.top < tooltip.offsetHeight+85 ? 'auto' : '';
        tooltip.style.top=rect.top < tooltip.offsetHeight+85 ? 'calc(100% + .22rem)' : '';
        const dx=Math.max(10+tooltip.offsetWidth/2-x,Math.min(0,innerWidth-10-tooltip.offsetWidth/2-x));
        tooltip.style.setProperty('--dx',dx+'px');
      });
      belt.append(star);
      return star;
    });
    g.link=link('sky-name',route(g),g.title);
    g.link.append(el('sup','',g.notes.length));
    g.link.setAttribute('aria-label',g.title+' · '+g.notes.length+t(' 篇',' notes'));
    box.append(belt,g.link);
    return box;
  }
  function display(){
    const hash=location.hash;
    const chosen=catalog.findIndex(g=>route(g)===hash);
    const list=hash==='#list';
    const useSky=list || chosen>=0 || ['','#content','#galaxy','#research-notes'].includes(hash);
    layout.classList.toggle('with-sky',useSky);
    legacy.hidden=useSky;
    sky.hidden=!useSky;
    if(!useSky)return;
    spread.hidden=list;
    all.hidden=!list;
    mapLink.toggleAttribute('aria-current',!list);
    listLink.toggleAttribute('aria-current',list);
    (list?listLink:mapLink).setAttribute('aria-current','page');
    if(list)return;
    current=chosen<0?0:chosen;
    const g=catalog[current];
    catalog.forEach((b,i)=>{
      b.link.parentElement.classList.toggle('chosen',current===i);
      if(i===current)b.link.setAttribute('aria-current','true');
      else b.link.removeAttribute('aria-current');
    });
    const row=el('div','sky-step');
    row.append(el('span','',t('主题 ','Topic ')+pad(current+1)+' / '+pad(catalog.length)));
    for(const d of [-1,1]){
      const arrow=link('',route(catalog[(current+d+catalog.length)%catalog.length]),d===1?'→':'←');
      arrow.setAttribute('aria-label',d===1?t('下一主题','Next topic'):t('上一主题','Previous topic'));
      row.append(arrow);
    }
    const heading=el('h2','',g.title);
    heading.append(el('sup','',g.notes.length));
    const focused=[...panel.querySelectorAll('.sky-step a')].indexOf(document.activeElement);
    panel.replaceChildren(row,heading,readingList(g));
    if(focused>=0)row.querySelectorAll('a')[focused].focus({preventScroll:true});
  }
  function refresh(){
    catalog=entries();
    if(!catalog.length){
      layout.classList.remove('with-sky');
      sky.hidden=legacy.hidden=true;
      return;
    }
    const total=catalog.reduce((n,g)=>n+g.notes.length,0);
    stats.textContent=catalog.length+t(' 个主题  ·  ',' topics  ·  ')+total+t(' 篇笔记',' notes');
    groups.replaceChildren(...catalog.map(constellation));
    all.replaceChildren(...catalog.map(g=>{
      const section=el('section','');
      const h=el('h2','');
      h.append(link('',route(g),g.title),el('sup','',g.notes.length));
      section.append(h,readingList(g));
      return section;
    }));
    display();
  }
  // Seeded spiral arms, seen at an angle. Render once on resize, not on every frame.
  function drawSky(canvas) {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    const dpi=Math.min(2,window.devicePixelRatio||1);
    const ctx=canvas.getContext('2d');
    if (!ctx) return;
    canvas.width=Math.round(w*dpi);
    canvas.height=Math.round(h*dpi);
    ctx.scale(dpi,dpi);
    let seed=2371;
    const random=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296;
    const noise=()=> random()+random()+random()-1.5;
    const tau=2*Math.PI;
    const size=Math.min(w*.54,h*.83);
    ctx.translate(w*.505,h*.485);
    ctx.globalCompositeOperation='lighter';
    function glow(x,y,r,color,alpha) {
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba('+color+','+alpha+')');
      g.addColorStop(.42,'rgba('+color+','+alpha*.34+')');
      g.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=g;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    for(let i=0;i<w*h/180;i++){
      const x=(random()-.5)*w, y=(random()-.5)*h;
      const p=random()**6, s=.4+p*1.05;
      ctx.fillStyle='rgba(216,218,230,'+(.07+p*.53)+')';
      ctx.fillRect(x,y,s,s);
      if(p>.975)glow(x,y,4,'190,207,255',.16);
    }
    ctx.rotate(-.40);
    ctx.scale(1,.62);
    const gold='255,192,121', blue='138,171,240', ivory='255,238,205';
    glow(0,0,size*.91,blue,.095);
    glow(0,0,size*.48,gold,.14);
    // Vary the width, density and hue of each arm along its length.
    for(let i=0;i<49000;i++){
      const arm=i%4, t=random(), a=arm*1.5708+4.6*Math.log(.45+t)+.52;
      const r=size*(.025+t*.97);
      const band=Math.sin(15*t+arm)*.025+Math.sin(39*t+arm)*.009;
      const angle=a+band+noise()*(i%3?.19:.52);
      const spread=.035*size*t;
      const x=r*Math.cos(angle)+noise()*spread, y=r*Math.sin(angle)+noise()*spread;
      const alpha=(1-t*t)*(arm%2?.50:1)*(.35+random()*.65);
      const color=t<.24?gold:(arm%2?gold:blue);
      if(i<1400) {
        glow(x,y,size*(.03+random()*.096),color,alpha*.03);
      } else {
        const dot=.3+random()**4*1.08;
        ctx.fillStyle='rgba('+(random()<.33?ivory:color)+','+alpha*.60+')';
        ctx.fillRect(x,y,dot,dot);
      }
    }
    glow(0,0,size*.23,gold,.35);
    glow(0,0,size*.104,gold,.54);
    glow(0,0,size*.042,ivory,.96);
    ctx.scale(1,1/.62);
    glow(0,0,size*.016,ivory,1);
    // A thin reference orbit and sparse ticks around the edge of the disk.
    ctx.scale(1,.71);
    ctx.lineWidth=.75;
    ctx.strokeStyle='rgba(232,207,170,.16)';
    ctx.beginPath();
    ctx.arc(0,0,size*.86,0,tau);
    ctx.stroke();
    for(let i=0;i<120;i++){
      ctx.rotate(tau/120);
      ctx.fillStyle='rgba(230,210,175,'+(i%5===0?.38:.17)+')';
      ctx.fillRect(size*.86,-.45,i%5===0?6:2,.9);
    }
  }

  article.before(sky,legacy);
  refresh();
  new MutationObserver(refresh).observe(article,{childList:true});
  new ResizeObserver(()=>drawSky(canvas)).observe(canvas);
  function reveal(){
    if (location.hash.startsWith('#topic-') && matchMedia('(max-width:60rem)').matches){
      panel.scrollIntoView({block:'nearest'});
    }
  }
  sky.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if (a && a.hash===location.hash && a.hash)reveal();
  });
  addEventListener('hashchange',()=>{
    const wasList=!all.hidden;
    display();
    if(sky.hidden)return;
    if(wasList || !all.hidden || location.hash==='#galaxy') window.scrollTo(0,0);
    if(wasList && all.hidden)catalog[current].link.focus({preventScroll:true});
    reveal();
  });
})();
