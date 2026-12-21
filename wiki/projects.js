// Enhance the published index. Its project and report links remain the single source of truth.
(() => {
  const article = document.getElementById('article');
  if (window.languageRedirect || !article || article.dataset.id !== 'Home') return;
  const layout = article.closest('.layout');
  const zh = document.documentElement.lang.startsWith('zh');
  const order = ['agentscope','agent-teams','paperclip','multica','deepagents','deer-flow',
                 'opensandbox','hermes-agent','hermes-agent-self-evolution','spring-ai','dubbo'];
  const marks = { 'agent-teams':'agentteams', 'deer-flow':'deer-flow', 'hermes-agent':'hermes',
    'hermes-agent-self-evolution':'hermes', 'spring-ai':'spring', dubbo:'dubbo',
    multica:'multica', opensandbox:'opensandbox' };
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function link(cls, href, text) {
    const a = el('a',cls,text);
    a.href = href;
    return a;
  }
  function entries() {
    return [...article.querySelectorAll('h2 > a[data-page]')].map(a=>{
      const id = a.dataset.page;
      let ul = a.parentElement.nextElementSibling;
      while (ul && !ul.matches('ul,h2')) ul = ul.nextElementSibling;
      const reports = ul?.matches('ul') ? [...ul.querySelectorAll('li a[data-page]')].map(r=>{
        const text = r.textContent.trim();
        const number = text.match(/^#\d+/)?.[0];
        return {number, text, href:r.getAttribute('href')};
      }) : [];
      const pos = order.indexOf(id);
      return {id, name:a.textContent.trim(), href:a.getAttribute('href'), reports,
              pos:pos < 0 ? order.length : pos};
    }).sort((a,b)=>a.pos-b.pos);
  }
  const atlas = el('div','atlas');
  const header = el('div','atlas-heading');
  const title = el('h1','',article.querySelector('h1').textContent);
  const stats = el('div','atlas-stats');
  const tabs = el('nav','atlas-tabs');
  tabs.setAttribute('aria-label',zh?'贡献视图':'Contribution view');
  const map = link('atlas-toggle','#map',zh?'项目地图':'Map');
  const list = link('atlas-toggle','#list',zh?'列表':'List');
  tabs.append(map,list);
  header.append(title,stats,tabs);
  const area = el('div','atlas-area');
  const field = el('canvas','atlas-lines');
  field.setAttribute('aria-hidden','true');
  const board = el('nav','atlas-board');
  board.setAttribute('aria-label',zh?'项目及最近的贡献记录':'Projects and recent contributions');
  const footer = el('div','atlas-foot');
  const hint = el('span','atlas-hint');
  const source = article.querySelector(':scope > p > a[href^="https://github.com/teavamc/engineering-notes"]');
  footer.append(hint);
  if (source) footer.append(link('',source.href,zh?'原文仓库 ↗':'Source repository ↗'));
  area.append(field,board);
  atlas.append(header,area,footer);
  const back = link('atlas-back','#map',zh?'← 项目地图':'← Project map');

  const legend = zh ? '等高线越多，贡献记录越多' : 'More contours indicate more reports';
  function peak({id,href,name,reports}) {
    const node = el('div','peak');
    node.dataset.project = id;
    node.dataset.count = reports.length;
    const project = link('peak-project',href);
    const mark = el('span','peak-mark');
    mark.setAttribute('aria-hidden','true');
    if (marks[id]) {
      const img = el('img','');
      img.src = '/brands/notes/'+marks[id]+'.svg';
      img.alt = '';
      mark.append(img);
    } else if (id==='paperclip') {
      mark.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 11 11 20a6 6 0 0 1-8-9l9-9a4.25 4.25 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8"/></svg>';
    } else {
      mark.textContent = ({agentscope:'AS',deepagents:'DA'})[id] || name.slice(0,2);
    }
    const label = el('span','peak-name',name);
    const total = el('sup','',reports.length);
    label.append(total);
    project.append(mark,label);
    project.setAttribute('aria-label',name+' · '+reports.length+(zh?' 篇记录':' reports'));
    const tags = el('div','peak-tags');
    for (const r of reports.slice(0,2)) {
      const local = /history/.test(r.href) ? (zh?'历史记录':'History') : (zh?'文件上传':'Upload');
      const tag = link('peak-tag',r.href,r.number || (id==='deepagents'?local:(zh?'记录':'Report')));
      const detail = (id==='deepagents' && !r.number ? (zh?'本地验证 · ':'Local verification · '):'') + r.text;
      tag.title = detail;
      tag.setAttribute('aria-label',name+' · '+detail);
      for (const event of ['mouseenter','focus']) tag.addEventListener(event,()=>hint.textContent=detail);
      for (const event of ['mouseleave','blur']) tag.addEventListener(event,()=>hint.textContent=legend);
      tags.append(tag);
    }
    if (reports.length > 2) {
      const more = link('peak-more',href,'+'+(reports.length-2));
      more.setAttribute('aria-label',(zh?'查看全部记录 · ':'All reports · ')+name);
      tags.append(more);
    }
    node.append(project,tags);
    return node;
  }

  // Treat each project as a hill. Its height is logarithmic in the number of reports.
  // Interpolate contours on a small triangular mesh, independent of the screen's DPI.
  function contours() {
    const width = area.clientWidth, height = area.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(2,window.devicePixelRatio||1);
    field.width = width*scale;
    field.height = height*scale;
    const pen = field.getContext('2d');
    if (!pen) return;
    pen.scale(scale,scale);
    pen.strokeStyle = getComputedStyle(field).color;
    const base = area.getBoundingClientRect();
    const hills = [...board.children].map(node=>{
      const mark = node.querySelector('.peak-mark').getBoundingClientRect();
      return {x:mark.left+mark.width/2-base.left,y:mark.top+mark.height/2-base.top,
              h:1.6+1.42*Math.log2(1+Number(node.dataset.count))};
    });
    const radius = Math.min(98,board.firstElementChild.offsetWidth*.345);
    const step = 6;
    const point = (x,y) => {
      const u = x + 9*Math.sin(y/39+x/72)+4*Math.cos(y/14);
      const v = y + 7*Math.cos(x/37-y/90)+3*Math.sin(x/18+y/24);
      let z = 0;
      for (const hill of hills) {
        const dx=(u-hill.x)/radius, dy=(v-hill.y)/(radius*.82);
        z += hill.h*Math.exp(-.72*(dx*dx+dy*dy));
      }
      return {x,y,z};
    };
    const paths = [];
    function triangle(a,b,c) {
      const low = Math.min(a.z,b.z,c.z), high = Math.max(a.z,b.z,c.z);
      for(let i=Math.max(0,Math.ceil(low-.55)); i+.55<high; i++) {
        const path = paths[i] ||= new Path2D();
        const level = i+.55;
        let started = false;
        function edge(p,q) {
          if ((p.z>level)===(q.z>level)) return;
          const t=(level-p.z)/(q.z-p.z);
          const x=p.x+t*(q.x-p.x), y=p.y+t*(q.y-p.y);
          if(started) path.lineTo(x,y); else path.moveTo(x,y);
          started = true;
        }
        edge(a,b); edge(b,c); edge(c,a);
      }
    }
    let previous;
    for(let y=0;y<height+step;y+=step) {
      const row=[];
      for(let x=0;x<width+step;x+=step) {
        const i=row.length, p=point(x,y);
        if (previous && i) {
          triangle(previous[i-1],previous[i],p);
          triangle(previous[i-1],row[i-1],p);
        }
        row.push(p);
      }
      previous=row;
    }
    pen.lineCap='round';
    paths.forEach((path,i)=>{
      pen.lineWidth=i%3===0 ? 1.15 : .8;
      pen.globalAlpha=.17+.022*i;
      pen.stroke(path);
    });
  }

  function view() {
    const active = !location.hash || location.hash==='#map' || location.hash==='#content';
    layout.classList.toggle('map-open',active);
    atlas.hidden=!active;
    back.hidden=active;
    map.setAttribute('aria-current',active?'page':'false');
    if (active) requestAnimationFrame(contours);
  }
  function refresh() {
    const projects = entries();
    if (!projects.length) return;
    const records = projects.flatMap(p=>p.reports);
    const prs = records.filter(r=>r.number).length;
    const other = records.length-prs;
    const parts = zh ? [projects.length+' 个项目',prs+' 个 PR'] : [projects.length+' projects',prs+' PRs'];
    if (other) parts.push(zh?other+' 篇本地验证':other+' local reports');
    stats.textContent=parts.join('  ·  ');
    hint.textContent=legend;
    board.replaceChildren(...projects.map(peak));
    view();
  }
  article.before(atlas,back);
  refresh();
  new MutationObserver(refresh).observe(article,{childList:true});
  new ResizeObserver(contours).observe(board);
  new MutationObserver(contours).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',contours);
  addEventListener('hashchange',()=>{
    view();
    if (location.hash==='#map' || location.hash==='#list') {
      window.scrollTo(0,0);
      (atlas.hidden?back:list).focus({preventScroll:true});
    }
  });
})();
