// A progressively enhanced reading index. Titles, order and URLs come from the Wiki.
(() => {
  if (window.languageRedirect) return;
  const zh=document.documentElement.lang.startsWith('zh');
  const t=(cn,en)=>zh?cn:en;
  // Each published note has one topic. Preserve keys used in existing bookmarks.
  const topics=[
    ["frameworks","框架选型","Frameworks",["agentteams-agentscope-harness"],49,13],
    ["scheduling","调度与唤醒","Scheduling",["agent-loop-evidence","deer-flow-second-wake","deer-flow-goal-wakeups"],19,17],
    ["handoff","任务与消息投递","Task delivery",["agentteams-task-reliability"],78,11],
    ["learning","技能评估","Skill evaluation",["hermes-redundant-lessons","hermes-skill-evidence"],12,39],
    ["skills","技能更新与生效","Skill updates",["hermes-lesson-probe-writeback","hermes-skill-visibility"],38,33],
    ["sandbox","沙箱架构","Sandbox design",["opensandbox-architecture-and-internals"],63,39],
    ["recovery","取消与恢复","Recovery",["opensandbox-redis-cancellation","opensandbox-snapshot-recovery"],88,31],
    ["mcp","工具接入","Tool integration",["localmcp-java-reflection-spring-ai","dubbo-agent-tools"],49,55],
    ["transport","MCP 传输","MCP transport",["dubbo-mcp-ack","dubbo-mcp-http2"],22,60],
    ["rpc","RPC 服务注册","RPC registry",["dubbo-exporter-lifetime"],79,57],
    ["performance","SQL 查询优化","SQL tuning",["multica-six-buffers","multica-cursor-and-unread"],12,80],
    ["memory","Go 内存分配","Go allocations",["multica-timeline"],37,76],
    ["ci","测试稳定性","Test reliability",["dubbo-xds-fixture","dubbo-xds-line-141"],62,83],
    ["release","评审与版本","PR review",["dubbo-earthchen-diary"],88,77]
  ];
  const byNote=new Map();
  for(const [key,,,ids] of topics){
    for(const id of ids) byNote.set(id,key);
  }
  // Unclassified notes stay reachable until the next publication check.
  topics.push(['other','其他研究','Other research',[],50,92]);
  const topicOf=id=>byNote.get(id.toLowerCase()) || 'other';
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
  const index=document.querySelector('#index');
  const article=document.querySelector('#article');
  if (!index || !article) return;
  const layout=article.closest('.layout');
  const route=g=>'#topic-'+g.key;
  // The English reader can replace the static Wiki index after initial load.
  function groupSidebar(){
    if(index.querySelector('[data-note-topic]'))return;
    const home=index.querySelector('a[data-page="Home"]');
    const notes=[...index.querySelectorAll('li a[data-page]')];
    if(!home || !notes.length)return;
    const groups=document.createDocumentFragment();
    for(const [key,cn,en] of topics){
      const items=notes.filter(a=>topicOf(a.dataset.page)===key);
      if(!items.length)continue;
      const section=el('section','group');
      section.dataset.noteTopic=key;
      const title=t(cn,en);
      const heading=link('',home.pathname+'#topic-'+key,title);
      const ul=el('ul','');
      for(const a of items){
        const li=el('li','');
        li.append(a);
        ul.append(li);
      }
      section.append(heading,ul);
      groups.append(section);
    }
    index.replaceChildren(home,groups);
  }
  function describeArticle(){
    const context=document.getElementById('context');
    const active=byNote.get((article.dataset.id||'').toLowerCase());
    if(!context || !active)return;
    const [,cn,en]=topics.find(([key])=>key===active);
    context.textContent=t('研究笔记','Research Notes')+' / '+t(cn,en);
  }
  groupSidebar();
  describeArticle();
  new MutationObserver(groupSidebar).observe(index,{childList:true});
  new MutationObserver(describeArticle).observe(article,{childList:true,attributes:true,attributeFilter:['data-id']});
  if(article.dataset.id!=='Home'||new URLSearchParams(location.search).has('page'))return;
  const sky=el('div','sky');
  const head=el('div','sky-head');
  const title=el('h1','',article.querySelector('h1').textContent);
  const stats=el('span','sky-stats');
  const nav=el('nav','sky-nav');
  nav.setAttribute('aria-label',t('笔记视图','Note views'));
  const mapLink=link('','#galaxy',t('星图','Star map'));
  const listLink=link('','#list',t('列表','List'));
  nav.append(mapLink,listLink);
  head.append(title,stats,nav);
  const spread=el('div','sky-spread');
  const field=el('div','sky-field');
  const canvas=el('canvas','sky-dust');
  canvas.setAttribute('aria-hidden','true');
  const groups=el('div','sky-groups');
  const hint=el('div','sky-hint',t('点击星点，查看该分类的笔记','Select a star to browse a category'));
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
  function entries(){
    const buckets=topics.map(([key,cn,en,,x,y])=>({key,title:t(cn,en),x,y,notes:[]}));
    const seen=new Set();
    for (const a of article.querySelectorAll('li a[data-page]')){
      if(seen.has(a.pathname))continue;
      seen.add(a.pathname);
      const id=a.dataset.page.toLowerCase();
      const topic=buckets.find(b=>b.key===topicOf(id));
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
      item.append(a);
      ul.append(item);
    }
    return ul;
  }
  // A single link covers the star, label and count for each category.
  function category(g,index){
    const box=el('div','sky-node');
    box.style.setProperty('--x',g.x+'%');
    box.style.setProperty('--y',g.y+'%');
    const x=(index%2?74:26)+(Math.floor(index/2)%2?2:-2);
    const y=7+Math.floor(index/2)*12.65+(index%2?3:0);
    box.style.setProperty('--mx',x+'%');
    box.style.setProperty('--my',y+'%');
    g.link=link('sky-name',route(g));
    const dot=el('span','sky-star');
    dot.setAttribute('aria-hidden','true');
    const label=el('span','sky-label',g.title);
    label.append(el('sup','',g.notes.length));
    g.link.append(dot,label);
    g.link.setAttribute('aria-label',g.title+' · '+g.notes.length+t(' 篇笔记',g.notes.length===1?' note':' notes'));
    box.append(g.link);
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
    row.append(el('span','',t('分类 ','Category ')+pad(current+1)+' / '+pad(catalog.length)));
    for(const d of [-1,1]){
      const arrow=link('',route(catalog[(current+d+catalog.length)%catalog.length]),d===1?'→':'←');
      arrow.setAttribute('aria-label',d===1?t('下一分类','Next category'):t('上一分类','Previous category'));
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
    stats.textContent=catalog.length+t(' 个分类  ·  ',' categories  ·  ')+total+t(' 篇笔记',' notes');
    groups.replaceChildren(...catalog.map(category));
    all.replaceChildren(...catalog.map(g=>{
      const section=el('section','');
      const h=el('h2','');
      h.append(link('',route(g),g.title),el('sup','',g.notes.length));
      section.append(h,readingList(g));
      return section;
    }));
    display();
  }
  // A seeded band of stardust behind the category links. Render once on resize, not on every frame.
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
    const size=Math.min(w,h);
    ctx.translate(w*.5,h*.46);
    ctx.globalCompositeOperation='lighter';
    function glow(x,y,r,color,alpha) {
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba('+color+','+alpha+')');
      g.addColorStop(.42,'rgba('+color+','+alpha*.34+')');
      g.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=g;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    for(let i=0;i<w*h/138;i++){
      const x=(random()-.5)*w, y=(random()-.5)*h;
      const p=random()**6, s=.4+p*1.05;
      ctx.fillStyle='rgba(216,218,230,'+(.07+p*.53)+')';
      ctx.fillRect(x,y,s,s);
      if(p>.975)glow(x,y,4,'190,207,255',.16);
    }
    ctx.rotate(-.49);
    const blue='126,164,237', gold='253,193,122';
    const extent=Math.hypot(w,h);
    for(let i=0;i<26000;i++){
      const x=(random()-.5)*extent;
      const p=x/size;
      const bend=.036*Math.sin(p*10)+.017*Math.cos(p*20);
      const side=i%3===0?1:-1;
      const offset=noise()*(.11+.06*Math.cos(p*6))+.047*side;
      const y=size*(bend+offset);
      const color=(p+.22*Math.sin(p*6)+noise()*.45>0)?gold:blue;
      const strength=(.52+.24*Math.cos(12*p+side))*(1-Math.min(1,Math.abs(offset)*3));
      if(i<1000){
        glow(x,y,size*(.025+.12*random()),color,.029*strength);
      } else {
        const r=.4+random()**5*.9;
        ctx.fillStyle='rgba('+color+','+strength*.5*random()+')';
        ctx.fillRect(x,y,r,r);
      }
    }
    // Very fine celestial graticule, separate from the seven interactive markers.
    ctx.strokeStyle='rgba(196,190,172,.095)';
    ctx.lineWidth=.8;
    for(let i=-3;i<=3;i++){
      ctx.beginPath();
      ctx.arc(-.15*size,1.95*size,(2+i*.23)*size,Math.PI,2*Math.PI);
      ctx.stroke();
    }
    for(let i=-5;i<=5;i++){
      const a=i*.13;
      ctx.beginPath();
      ctx.moveTo(-.15*size+Math.sin(a)*size,1.95*size-Math.cos(a)*size);
      ctx.lineTo(-.15*size+Math.sin(a)*size*3,1.95*size-Math.cos(a)*size*3);
      ctx.stroke();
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
