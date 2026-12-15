(() => {
  const room = document.querySelector('.cat-room');
  if (!room) return;
  const stage = room.querySelector('.cat-stage');
  const actor = room.querySelector('#cat-actor');
  const facing = room.querySelector('#cat-facing');
  const props = [...room.querySelectorAll('.cat-prop')];
  const frames = [...room.querySelectorAll('[data-pose]')];
  const sound = room.querySelector('#cat-sound');
  const floor = room.querySelector('.cat-floor');
  const button = room.querySelector('.cat-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 44rem)');
  const ground = 218;
  const desktop = [156,420,690,990,1260];
  const mobile = [69,220,351,505,646];
  let centers, route, span, previous = 0, clock = 0, raf = 0, pose = '';
  let playing = !motion.matches;
  const smooth = x => x*x*(3-2*x);
  function layout() {
    centers = narrow.matches ? mobile : desktop;
    const w = narrow.matches ? 720 : 1440;
    stage.setAttribute('viewBox','0 0 '+w+' 269');
    floor.setAttribute('d','M15 219H'+(w-15));
    props.forEach((prop,i) => prop.setAttribute('transform','translate('+centers[i]+' '+ground+')'));
    const [bed, tree, pan, water, food]=centers;
    const frames = [
      [bed+59,0, 1.1,'sit'],
      [tree-46,0, 1.9,'run'],
      [tree+21,50, .8,'jump',16],
      [tree-29,91, .65,'jump',16],
      [tree+25,134, .65,'jump',15],
      [tree+25,134, 2.7,'sit'],
      [tree+50,50, .65,'jump',14],
      [tree+65,0, .6,'jump',8],
      [pan-30,0, 1.25,'walk'],
      [pan-30,0, .95,'sit'],
      [water-45,0, 1.8,'run'],
      [water-45,0, 2.4,'drink'],
      [food-43,0, 1.5,'walk'],
      [food-43,0, 2.2,'eat'],
      [tree+103,0, 3.4,'run'],
      [bed+18,0, 1.8,'walk'],
      [bed+18,0, 4.8,'sleep'],
      [bed+59,0, .7,'walk']
    ];
    route = [];
    span=0;
    let from = [bed+59,0];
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
  narrow.addEventListener('change',layout);
  layout();
  button.hidden=false;
  setPlaying(playing);
})();
