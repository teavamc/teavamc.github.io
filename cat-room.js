(() => {
  const room = document.querySelector('.cat-room');
  if (!room) return;
  const stage = room.querySelector('.cat-stage');
  const actor = room.querySelector('#cat-actor');
  const facing = room.querySelector('#cat-facing');
  const props = [...room.querySelectorAll('.cat-prop')];
  const frames = [...room.querySelectorAll('[data-pose]')];
  const sound = room.querySelector('#cat-sound');
  const button = room.querySelector('.cat-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ground = 224;
  const roomX = [144,306,458,563,675];
  let centers, route, span, previous = 0, clock = 0, raf = 0, pose = '';
  let playing = !motion.matches;
  const smooth = x => x*x*(3-2*x);
  function layout() {
    centers = roomX;
    props.forEach((prop,i) => prop.setAttribute('transform','translate('+centers[i]+' '+ground+') scale(.85)'));
    const [bed, tree, pan, water, food]=centers;
    const frames = [
      [bed+43,0,.8,'sit'],
      [tree-39,0,1.25,'run'],
      [tree+34,44,.62,'jump',11],
      [tree-28,78,.56,'jump',14],
      [tree+24,116,.67,'jump',12],
      [tree+24,116,2.3,'sit'],
      [tree+41,43,.64,'jump',13],
      [tree+63,0,.53,'jump',7],
      [pan-34,0,1,'walk'],
      [pan-34,0,.83,'sit'],
      [water-35,0,1.24,'run'],
      [water-35,0,2.05,'drink'],
      [food-38,0,1.13,'walk'],
      [food-38,0,1.8,'eat'],
      [tree+54,0,2.25,'run'],
      [bed+16,0,1.55,'walk'],
      [bed+16,0,4.6,'sleep'],
      [bed+43,0,.73,'walk']
    ];
    route = [];
    span=0;
    let from = [bed+43,0];
    let dir = 1;
    for(const [x,h,seconds,action,arc=0] of frames){
      if (Math.abs(x-from[0])>1) dir=x>from[0]?1:-1;
      route.push({from,x,h,start:span,end:span+seconds,action,arc,dir});
      span+=seconds;from=[x,h];
    }
    paint();
  }
  function paint() {
    if(!route)return;
    const t=(clock/1000)%span;
    const p=route.find(seg=>t<seg.end)||route[0];
    const f=(t-p.start)/(p.end-p.start);
    const pace=p.action==='jump'?f:smooth(f);
    const x=p.from[0]+(p.x-p.from[0])*pace;
    const lift=p.from[1]+(p.h-p.from[1])*pace+Math.sin(f*Math.PI)*p.arc;
    const walk=p.action==='walk'||p.action==='run';
    const foot=Math.floor(clock/(p.action==='run'?105:165))%2;
    const bob=walk&&p.x!==p.from[0]?foot*1.8:0;
    const next=p.action==='sleep'?'sleep':(p.action==='drink'||p.action==='eat')?(foot?'low':'sit'):p.action==='sit'?'sit':p.action==='walk'?(foot?'walk':'run1'):(foot?'run1':'run2');
    actor.setAttribute('transform','translate('+x.toFixed(2)+' '+(ground-lift-bob).toFixed(2)+')');
    actor.dataset.action=p.action;
    facing.setAttribute('transform','scale('+p.dir+' 1)');
    if(pose!==next){pose=next;frames.forEach(frame=>frame.style.display=frame.dataset.pose===pose?'':'none');}
    sound.style.display=p.action==='drink'||p.action==='eat'?'':'none';
    if(p.action==='drink'||p.action==='eat'){
      sound.textContent=p.action==='drink'?'sip…':'nom…';
      sound.setAttribute('x',x+17);sound.setAttribute('y',ground-54-(foot?3:0));
    }
  }
  function update(now){
    if(!playing)return;
    if(previous) clock+=Math.min(now-previous,70);
    previous=now;
    paint();
    raf=requestAnimationFrame(update);
  }
  function setPlaying(value){
    playing=value;
    cancelAnimationFrame(raf);raf=0;previous=0;
    button.setAttribute('aria-label',playing?'Pause cat animation':'Play cat animation');
    button.title=playing?'Pause animation':'Play animation';
    button.textContent=playing?'Ⅱ':'▶';
    if(playing)raf=requestAnimationFrame(update);
  }
  button.addEventListener('click',()=>setPlaying(!playing));
  motion.addEventListener('change',()=>setPlaying(!motion.matches));
  layout();
  button.hidden=false;
  setPlaying(playing);
})();
