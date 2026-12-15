(() => {
  const room = document.querySelector('.cat-room');
  if (!room) return;
  const actor = room.querySelector('#cat-actor');
  const facing = room.querySelector('#cat-facing');
  const frames = new Map([...room.querySelectorAll('[data-pose]')].map(el=>[el.dataset.pose,el]));
  const sound = room.querySelector('#cat-sound');
  const button = room.querySelector('.cat-surface');
  const set = room.querySelector('#cat-set');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const shadow = room.querySelector('#cat-shadow');
  const scale = Number(actor.dataset.scale) || 1.24;
  const [treeX,treeY]=[367,216];
  const perch = [[42,51],[-34,87],[22,128]].map(([x,h])=>[treeX+1.18*x,treeY,1.14*h]);
  const initial = [222,245,0];
  const path = [
    [initial,1.6,'look',1], [[458,273,0],1.85,'walk'],
    [[543,318,0],1.0,'approach',1], [[554,329,0],.64,'lensSniff',1],
    [[554,329,0],1.27,'lensTap',1], [[554,329,0],.58,'lensLook',1],
    [[510,276,0],1.03,'backstep',1], [[324,223,0],1.65,'walk',-1],
    [[332,218,0],.38,'walk'],[[332,218,0],1.62,'scratch',1],
    [[447,231,0],1.53,'walk'],[[447,231,0],.36,'crouch',-1],
    [perch[0],.72,'jump',-1,12],[perch[0],.27,'settle',-1],
    [perch[1],.68,'jump',-1,13],[perch[1],.29,'settle',1],
    [perch[2],.64,'jump',1,13],[perch[2],1.75,'look',1],
    [perch[2],2.65,'groom',1],
    [perch[0],.64,'jump',1,8],[perch[0],.23,'settle'],
    [[504,236,0],.71,'jump',1,9],[[504,236,0],.30,'settle'],
    [[565,227,0],1.02,'walk'],[[565,227,0],.94,'sniff',1],
    [[752,251,0],2.42,'walk'],[[752,251,0],2.35,'drink',1],
    [[915,263,0],2.12,'walk'],[[915,263,0],1.72,'eat',1],
    [[549,281,0],2.48,'run'],[[267,272,0],3.20,'walk'],
    [[182,235,0],1.15,'walk'],[[182,235,0],4.05,'sleep',1],
    [[182,235,0],1.05,'stretch',1],[initial,1.1,'walk',1]
  ];
  const curve=x=>x*x*(3-2*x);
  const mixScale=([a,b],n)=>a+(b-a)*n;
  let from=initial,span=0,dir=1;
  const route=path.map(([to,duration,action,heading,arc=0])=>{
    if(heading) dir=heading;
    else if(Math.abs(to[0]-from[0])>1) dir=Math.sign(to[0]-from[0]);
    const leg={from,to,duration,action,dir,arc,start:span};
    span+=duration;from=to;return leg;
  });
  let previous=0,clock=0,raf=0,pose='sit',playing=!motion.matches;
  // Walk stance uses the same distance as the contact phase in the source sprite.
  // Observational references: https://pmc.ncbi.nlm.nih.gov/articles/PMC4044364/
  // and https://commons.wikimedia.org/wiki/File:Cat_behaviour_-_self-grooming.webm
  function paint(){
    const t=(clock/1000)%span;
    const p=route.find(seg=>t<seg.start+seg.duration)||route[0];
    const f=(t-p.start)/p.duration;
    const pace=p.action==='jump'?f:curve(f);
    const [x,ground,h]=p.from.map((s,i)=>s+(p.to[i]-s)*pace);
    const lift=h+4*f*(1-f)*p.arc;
    const step=p.action==='run'||p.action==='walk';
    const travel=Math.hypot(x-p.from[0],ground-p.from[1]);
    const stride=(p.action==='run'?48:35)*scale;
    const beat=travel/stride;
    const chew=Math.sin((t-p.start)*19);
    const a=p.action;
    let next;
    let dy=0,sx=p.dir,sy=1,zoom=1,shake=0;
    if(a==='approach'||a==='backstep'){
      const toward=a==='approach';
      const u=toward?pace:1-pace;
      zoom=mixScale(toward?[1,1.88]:[1,2.14],u);
      const stepCycle=Math.floor(travel/18*8)%8;
      next='toward'+(toward?stepCycle:(8-stepCycle)%8);
      sx=1;
    }else if(a==='lensSniff'){
      zoom=mixScale([1.88,2.14],pace);next=f>.22?'lensSniff':'lensLook';sx=1;
    }else if(a==='lensTap'){
      const hit=f<.52?.29:.71;
      const delta=f-hit;
      const contact=Math.max(0,1-Math.abs(delta)/.12);
      zoom=2.14+.25*contact;
      next=contact>.18?(hit<.5?'tapL':'tapR'):'lensLook';
      if(delta>=0&&delta<.19)shake=(1-delta/.19)*Math.cos(delta*62)*3.9*(hit<.5?1:-1);
      sx=1;dy=-contact*2.5;
    }else if(a==='lensLook'){
      zoom=2.14;sx=1;next=f>.26&&f<.63?'lensBlink':'lensLook';
    }else if(step){
      const n=a==='run'?12:16;
      next=a+(Math.floor(beat*n)%n);
      // Ground steps stay close to the deck; only a gallop has suspension.
      dy=a==='run'?3.9*Math.max(0,Math.cos(beat*Math.PI*4+.7)):0;
    }else if(a==='jump'){
      next=f<.12?'launch':f<.51?'tuck':f<.91?'reach':'touch';
    }else if(a==='look'){
      next=f<.22?'seatedSide':f<.35?'quarter':f<.43?'earTwitch':f<.73?'sit':f<.87?'blink':'quarter';
    }else if(a==='crouch'){
      next=f<.42?'target':'crouch';
    }else if(a==='groom'){
      const acts=['quarter','groomLift','groomLift','groomEar','groomCheek','groomLift','groomEar','groomCheek','seatedSide'];
      next=acts[Math.min(acts.length-1,Math.floor(f*acts.length))];
    }else if(a==='scratch'){
      next=f<.14?'target':f>.84?'land' : Math.sin(f*28)>0?'scratchUp':'scratchDown';
      if(next==='land')next='settle';
    }else if(a==='sniff'){
      next=f<.20||f>.8?'sniff':'sniffDeep';
    }else if(a==='drink'){
      next=f>.12&&f<.9&&Math.sin(f*49)>-.25?'lap':'sniffDeep';
    }else if(a==='eat'){
      next=Math.sin(f*32)>.15?'bite':'sniffDeep';
      dy=.55*chew;
    }else if(a==='sleep'){
      next='sleep';sy=1+.04*Math.sin(t*2.8);
    }else next=a;
    actor.dataset.action=a;
    actor.dataset.frame=next;
    set.setAttribute('transform',shake?'translate('+(-shake*.7).toFixed(2)+' '+(Math.abs(shake)*.24).toFixed(2)+')':'');
    actor.setAttribute('transform','translate('+(x+shake).toFixed(2)+' '+(ground-lift-dy-Math.abs(shake)*.30).toFixed(2)+') scale('+(scale*zoom).toFixed(3)+')');
    shadow.setAttribute('cx',(x-shake*.7).toFixed(2));
    shadow.setAttribute('cy',(ground-h+1).toFixed(2));
    shadow.setAttribute('opacity',((1-(lift-h)/24)*(1-(zoom-1)*.73)).toFixed(2));
    facing.setAttribute('transform','scale('+sx+' '+sy.toFixed(3)+')');
    if(pose!==next){frames.get(pose).style.display='none';frames.get(next).style.display='';pose=next;}
    sound.style.display=a==='drink'||a==='eat'||(a==='sleep'&&f>.24)?'':'none';
    if(sound.style.display===''){
      sound.textContent=a==='sleep'?'z z':a==='drink'?'sip…':'nom…';
      sound.setAttribute('x',x+12*scale*p.dir);
      sound.setAttribute('y',ground-47*scale-(a==='sleep'?6*f:2*chew));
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
    if(playing)raf=requestAnimationFrame(update);
  }
  button.addEventListener('click',()=>setPlaying(!playing));
  motion.addEventListener('change',()=>setPlaying(!motion.matches));
  if(playing)paint();
  button.hidden=false;setPlaying(playing);
})();