(() => {
  const room = document.querySelector('.cat-room');
  if (!room) return;
  const actor = room.querySelector('#cat-actor');
  const facing = room.querySelector('#cat-facing');
  const frames = new Map([...room.querySelectorAll('[data-pose]')].map(el=>[el.dataset.pose,el]));
  const sound = room.querySelector('#cat-sound');
  const button = room.querySelector('.cat-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const shadow = room.querySelector('#cat-shadow');
  const perch = [[409,216,51],[333,216,87],[389,216,128]];
  const initial = [226,250,0];
  const path = [
    [initial,1.55,'look'], [[468,220,0],1.55,'run'],[[455,218,0],.5,'walk'],[[455,218,0],.28,'crouch',-1],
    [perch[0],.63,'jump',-1,12],[perch[0],.27,'settle',-1],
    [perch[1],.57,'jump',-1,13],[perch[1],.26,'settle',1],
    [perch[2],.55,'jump',1,13],[perch[2],1.65,'look'],
    [perch[0],.53,'jump',1,8],[perch[0],.23,'settle'],
    [[503,236,0],.63,'jump',1,9],[[503,236,0],.26,'settle'],
    [[565,227,0],.87,'walk'],[[565,227,0],.7,'sniff'],
    [[710,257,0],1.17,'run'],[[749,248,0],.55,'walk'],[[749,248,0],1.85,'drink'],
    [[899,264,0],1.33,'walk'],[[899,264,0],1.6,'eat'],
    [[246,274,0],3.95,'run'],[[194,237,0],.95,'walk'],[[194,237,0],3.75,'sleep'],
    [initial,.6,'walk']
  ];
  const curve=x=>x*x*(3-2*x);
  let from=initial,span=0,dir=1;
  const route=path.map(([to,duration,action,heading,arc=0])=>{
    if(heading) dir=heading;
    else if(Math.abs(to[0]-from[0])>1) dir=Math.sign(to[0]-from[0]);
    const leg={from,to,duration,action,dir,arc,start:span};
    span+=duration;from=to;return leg;
  });
  let previous=0,clock=0,raf=0,pose='sit',playing=!motion.matches;
  function paint(){
    const t=(clock/1000)%span;
    const p=route.find(seg=>t<seg.start+seg.duration)||route[0];
    const f=(t-p.start)/p.duration;
    const pace=p.action==='jump'?f:curve(f);
    const [x,ground,h]=p.from.map((s,i)=>s+(p.to[i]-s)*pace);
    const lift=h+4*f*(1-f)*p.arc;
    const step=p.action==='run'||p.action==='walk';
    const travel=Math.hypot(x-p.from[0],ground-p.from[1]);
    const stride=p.action==='run'?39:27;
    const beat=travel/stride;
    const chew=Math.sin((t-p.start)*19);
    const a=p.action;
    let next;
    let dy=0,sx=p.dir,sy=1;
    if(step){
      next=a+(Math.floor(beat*8)%8);
      dy=a==='run'?1.8*Math.sin(beat*Math.PI)**2:0;
    }else if(a==='jump'){
      next=f<.10?'crouch':f>.84?'land':'reach';
    }else if(a==='look'){
      next=f<.23?'sit':f<.6?'peek':f<.68?'blink':'sit';
    }else if(a==='drink'||a==='eat'){
      next=chew>.25?'sip':'sniff';
      dy=a==='eat'?-.8*chew:0;
    }else if(a==='sleep'){
      next='sleep';sy=1+.035*Math.sin(t*2.8);
    }else next=a==='settle'?'land':a;
    actor.dataset.action=a;
    actor.dataset.frame=next;
    actor.setAttribute('transform','translate('+x.toFixed(2)+' '+(ground-lift-dy).toFixed(2)+')');
    shadow.setAttribute('cx',x.toFixed(2));
    shadow.setAttribute('cy',(ground-h+1).toFixed(2));
    shadow.setAttribute('opacity',(1-(lift-h)/24).toFixed(2));
    facing.setAttribute('transform','scale('+sx+' '+sy.toFixed(3)+')');
    if(pose!==next){frames.get(pose).style.display='none';frames.get(next).style.display='';pose=next;}
    sound.style.display=a==='drink'||a==='eat'||(a==='sleep'&&f>.24)?'':'none';
    if(sound.style.display===''){
      sound.textContent=a==='sleep'?'z z':a==='drink'?'sip…':'nom…';
      sound.setAttribute('x',x+12*p.dir);
      sound.setAttribute('y',ground-47-(a==='sleep'?6*f:2*chew));
    }
  }
  function update(now){
    if(!playing)return;
    if(previous)clock+=Math.min(now-previous,70);
    previous=now;paint();raf=requestAnimationFrame(update);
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
  paint();button.hidden=false;setPlaying(playing);
})();