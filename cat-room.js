(() => {
  const room = document.querySelector('.cat-room');
  if (!room) return;
  const stage = room.querySelector('.cat-stage');
  const actor = room.querySelector('#cat-actor');
  const facing = room.querySelector('#cat-facing');
  const frames = [...room.querySelectorAll('[data-pose]')];
  const sound = room.querySelector('#cat-sound');
  const button = room.querySelector('.cat-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const shadow = room.querySelector('#cat-shadow');
  const roomXY = [[173,250],[367,216],[652,205],[795,253],[953,269]];
  let route, span, previous = 0, clock = 0, raf = 0, pose = '';
  let playing = !motion.matches;
  const smooth = x => x*x*(3-2*x);
  function layout() {
    const [[bx,by],[tx,ty],[lx,ly],[wx,wy],[fx,fy]]=roomXY;
    const frames=[
      [bx+53,by,0,1.2,'sit'], [tx-56,ty+12,0,1.3,'run'],
      [tx+43,ty,39,.63,'jump',14], [tx-35,ty,80,.54,'jump',14],
      [tx+21,ty,129,.66,'jump',15], [tx+21,ty,129,2.4,'sit'],
      [tx+54,ty,43,.66,'jump',13], [tx+58,ty+31,0,.54,'jump',10],
      [lx-76,ly+24,0,1.6,'walk'], [lx-76,ly+24,0,.8,'sit'],
      [wx-44,wy,0,1.4,'run'], [wx-44,wy,0,2.1,'drink'],
      [fx-46,fy,0,1.05,'walk'], [fx-46,fy,0,1.85,'eat'],
      [tx+48,263,0,2.6,'run'], [bx+18,by,0,1.45,'walk'],
      [bx+18,by,0,4.5,'sleep'], [bx+53,by,0,.7,'walk']
    ];
    route=[];
    span=0;
    let from=[bx+53,0,by];
    let dir=1;
    for(const [x,y,h,seconds,action,arc=0] of frames){
      if (Math.abs(x-from[0])>1) dir=x>from[0]?1:-1;
      route.push({from,x,y,h,start:span,end:span+seconds,action,arc,dir});
      span+=seconds;from=[x,h,y];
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
    const ground=p.from[2]+(p.y-p.from[2])*pace;
    const walk=p.action==='walk'||p.action==='run';
    const foot=Math.floor(clock/(p.action==='run'?105:165))%2;
    const bob=walk&&p.x!==p.from[0]?foot*1.8:0;
    const next=p.action==='sleep'?'sleep':(p.action==='drink'||p.action==='eat')?(foot?'low':'sit'):p.action==='sit'?(clock%2700>2510?'sitBlink':'sit'):p.action==='walk'?(foot?'walk':'run1'):(foot?'run1':'run2');
    actor.setAttribute('transform','translate('+x.toFixed(2)+' '+(ground-lift-bob).toFixed(2)+')');
    shadow.setAttribute('cx',x.toFixed(2));shadow.setAttribute('cy',(ground+1).toFixed(2));shadow.setAttribute('opacity',(1-lift/180).toFixed(2));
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
