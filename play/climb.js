'use strict';
/* Flickstorm 2.0b, cycle 85 lane C: THE CLIMB, the gameplay (PLAN-2.0 section 7b; the shell, records, run-over panel, pace ruler
   and riser sound are lane U's climbui.js). A tower, floor by floor: floor n is wave n through the real startWave path (its
   budget, elites, events, Heat and Pressure, spawnPool, forts, the land's hazards); the run ends on death.
   Everything here runs only while climbRun() (core.js: R.mode ends in 'climb'); a normal run, the Daily Rift, Boss Rush and
   practice never reach a line below that draws rnd(), writes R or draws, so they stay per-seed identical. No rnd() in this file
   outside a Climb's newRun (the run seed, once).
   The rules, as the player reads them:
   - The hatch: a CL_HW u gap in the top wall at x 100, 200 or 300 (mulberry of the floor number and the run seed). Closed it is
     a sprung lid that bounces like the wall. It opens when CL_THR of the floor's budget is dead (by cost, the wave bar's own
     sum) or when the spawner is done and fewer than CL_LEFT enemies are left. Open, the MAIN comet passes through (no bounce):
     the floor ends, enemies left behind are gone and pay nothing (no kill emit, no drops), bullets, forts, rubble, hazards and
     pickups are cleared; ghost comets bounce off it. A boss floor's hatch opens when the boss is down, its picks are taken and
     its chest is in.
   - The flood: a red hatched band rising from the bottom from CL_FDEL s into each floor (a CL_TEL s telegraph first) at
     min(CL_FMAX, CL_FB + CL_FK n) u/s. A SLOW comet in it loses hitN() at once and every CL_FHIT s it stays; a fast one is safe.
     Enemies ignore it. It waits on a Landing's calm and never comes on a boss floor. At the top it covers everything.
   - Landings: floors 4, 7, 13, 16, ... (n > 1, (n-1) % CL_LAND == 0, not a boss floor) open with CL_CALM s of calm: no
     enemies, the flood waits, the held picks open. Between Landings (and boss floors) picks are held ('hold' claim).
   - Boss floors every 10: the land's boss at slot k-1 health (R.route [0,1,2,3], so SLOT_HP[k-1]), no flood, +1 heart.
     The land changes after it, in route order (Night Shallows, Frozen Rift, Ember Wastes, Void Garden, then again), with a
     banner cut (no slide), so the background rebuild happens on a still screen. Bumper Works is not in the Climb (cycle 85).
   - The slide: CL_SLIDE s; the old floor slides down while the next one (the same land: one bgC, drawn twice) slides in from
     the top with the comet bursting up through it (render.js 'climbDy' claim). No spawns, no rnd() of the Climb's own.
   - Gold banks at CLIMB_GOLD (core.js) of a run's rate; score = metres x 10 + kills and chains as a run (ui.js runScore).
   - A Climb is not saved for resume this cycle (newRun writes G.run=null).
   API (lane U, bots, checks): startClimb(kind), climbRun() (core.js), climbState(), climbHud(), R.climb={n,m,land,floorT,seed};
   FSH 'climbFloor'(n,m,R.time) once per floor reached (n >= 2, after its slide or cut), 'climbEnd'(R.climb) in gameOver. */

const CL_M=70,CL_HW=96,CL_HX=[100,200,300],CL_THR=.7,CL_LEFT=3,CL_FDEL=6,CL_TEL=1.5,CL_FB=14,CL_FK=.9,CL_FMAX=40,CL_FHIT=1.2;
const CL_LAND=3,CL_CALM=3,CL_SLIDE=.5,CL_RED='#ff3d4a',CL_GRN='#9dff7a';
/* live floor state (cleared in resetArena / newRun); R.climb holds the plain numbers */
const CB={hx:200,px:200,open:0,openT:0,fy:AH,ft:0,on:0,hitT:0,sl:0,slide:0,pass:0,lid:0,cut:0,boss:0,land:0,rnd:0};
const clSpeed=n=>Math.min(CL_FMAX,CL_FB+CL_FK*n);
const clLanding=n=>n>1&&(n-1)%CL_LAND===0&&n%10!==0;
function clHatchX(n){const m=mulberry(((R.climb.seed|0)^Math.imul(n|0,0x9e3779b1))>>>0);m();return CL_HX[Math.floor(m()*3)%3]}
const clEase=t=>t<.5?2*t*t:1-2*(1-t)*(1-t);
/* start a Climb with the current hero and Heat (kind 'climb'; 'dclimb'/'wclimb' reserved for the Daily/Weekly Climb) */
function startClimb(kind){
  if(!v2('climb'))return false;
  kind=/^(climb|dclimb|wclimb)$/.test(kind||'')?kind:'climb';
  if(kind!=='climb')return typeof dcStart==='function'?dcStart(kind):false;/* 2.0.20 lane D: the Daily/Weekly Climb plays its spec (dclimb.js) */
  newRun(G.hero,null,null,null,{mode:kind});
  return true
}
/* for bots, checks and lane U's art and sound */
function climbState(){
  if(!climbRun()||!WV)return{hatch:{x:CB.hx,w:CL_HW,open:0},flood:{y:AH,on:0},landing:0,slide:0};
  return{hatch:{x:CB.hx,w:CL_HW,open:CB.open?1:0},flood:{y:CB.fy,on:CB.on?1:0},landing:WV.phase==='calm'?1:0,slide:CB.slide?clamp(CB.sl,0,1):0}
}
/* the HUD's wave label in a Climb */
function climbHud(){const c=R&&R.climb;return c?T('FLOOR {0} · {1} m',c.n,c.m):''}
FSH.on('newRun',(opt,snap)=>{
  CB.slide=0;CB.sl=0;CB.pass=0;CB.cut=0;
  if(snap||!climbRun())return;
  R.climb={n:0,m:0,land:0,floorT:0,seed:Math.floor(rnd()*2147483647)};
  R.route=[0,1,2,3];R.gateO=null;/* the Climb is the route: the four main lands in order, no Land Gate */
  R.spW=0;R.spK=null;R.spG=0;R.lapW=0;
  if(R.mode!=='climb'&&typeof dcApply==='function')dcApply()/* 2.0.20 lane D: a Daily/Weekly Climb's seed and land order (dclimb.js) */
});
FSH.on('leave',()=>{CB.slide=0;CB.sl=0});/* quitting mid-slide (cycle 85 review) */
FSH.on('reset',()=>{CB.open=0;CB.on=0;CB.fy=AH;CB.ft=0;CB.hitT=0;CB.lid=0;CB.pass=0});
/* a floor begins (startWave(n) from the pass, or floor 1 from newRun) */
FSH.on('waveStart',w=>{
  if(!climbRun()||!WV)return;
  const c=R.climb,v=WV,boss=v.boss,ln=clLanding(w),land=landOf(w);
  c.n=w;c.m=w*CL_M;c.floorT=0;c.land=land;
  CB.px=CB.hx;CB.hx=clHatchX(w);CB.open=0;CB.openT=0;CB.on=0;CB.fy=AH;CB.ft=0;CB.hitT=0;CB.lid=0;CB.boss=boss?1:0;
  const lab=T('FLOOR {0} · {1} m',w,c.m),cut=CB.cut;
  if(boss)banner.sub=lab;
  else banner={t:0,txt:cut?T(BIOMES[land].name).toUpperCase():ln?T('LANDING'):lab,sub:cut||ln?lab:w===1?T('Fly up through the trapdoor'):v.ev&&EVT[v.ev]?T(EVT[v.ev].n):'',sub2:ln?T('Catch your breath. Your picks open here.'):'',col:cut?BIOMES[land].acc:ln?CL_GRN:'#7ff6ff'};
  if(w>1&&!cut){/* the slide: the next floor comes down from above, the comet bursting up through its floor */
    CB.slide=1;CB.sl=0;v.phase='slide';
    hero.x=clamp(CB.px,hero.r,AW-hero.r);hero.y=AH-hero.r-1;hero.vx=0;hero.vy=0;hero.inv=Math.max(hero.inv,CL_SLIDE+.3);
    sfx('whiz',{vol:.7});
  }else if(ln)v.phase='calm';
  if(ln)CB.calmT=CL_CALM;
  if(cut){CB.cut=0;flash('255,255,255',.35);shake(5);FSH.emit('climbFloor',w,c.m,R.time)}
});
/* the fight begins after a slide or a Landing: the Super button and the fight music (startWave set both before the phase changed) */
function clGo(){stormUI();mus('setMode',WV.boss?'boss':'battle')}
/* the floor's own flow: the slide, the Landing's calm and a boss floor's clear; the 'fight' phase is the wave's own */
FSH.on('flow',rdt=>{
  if(!climbRun())return 0;
  const v=WV;if(!v)return 1;
  if(v.phase==='slide'){
    CB.sl+=rdt/CL_SLIDE;
    if(CB.sl>=1){
      CB.slide=0;CB.sl=0;
      v.phase=clLanding(v.w)?'calm':'fight';
      hero.y=AH*.74;hero.vx=0;hero.vy=-240;
      FSH.emit('climbFloor',v.w,R.climb.m,R.time);
      if(v.phase==='calm')sfx('heal',{vol:.6});else clGo()
    }
    return 1
  }
  if(v.phase==='calm'){
    CB.calmT-=rdt;
    if(CB.calmT<=0&&!hasPend()){v.phase='fight';clGo();sfx('waveStart');txt(AW/2,AH*.3,'GO','#7ff6ff',20,.9)}
    return 1
  }
  if(v.phase==='clear'||v.phase==='inter'){
    v.clearT+=rdt;
    if(!CB.open&&v.clearT>1&&!hasPend()&&!PK.some(p=>p.t==='chest'))clOpen();
    return 1
  }
  return 1
});
/* a Climb floor ends at the hatch, never when the last enemy falls (a boss floor clears as a wave when its boss is down) */
FSH.on('waveHold',v=>climbRun()&&(!v||!v.boss)?1:0);
/* picks wait for a Landing's calm or a boss floor's end */
FSH.on('hold',()=>climbRun()&&!!WV&&!(WV.phase==='calm'||WV.boss&&WV.bossDead)?1:0);
FSH.on('cleared',v=>{
  if(!climbRun()||!v||!v.boss)return;
  R.hp=Math.min(S.maxHp,R.hp+1);updHUD(true);
  txt(hero.x,hero.y-34,TN('+{n} HP',1),'#ff7aa0',16,1.2);sfx('heal')
});
function clOpen(){
  CB.open=1;CB.openT=0;
  sfx('chest',{vol:.8});haptic(20);
  txt(CB.hx,70,'TRAPDOOR OPEN',CL_GRN,18,1.5);
  RING.push({x:CB.hx,y:6,r0:10,r1:CL_HW*.9,t:0,life:.5,col:CL_GRN,w:5});
  sparks(CB.hx,4,CL_GRN,10,220)
}
/* game.js updComet: a comet past a wall. The open hatch lets the main comet through; the closed lid is the wall (with a twang) */
FSH.on('cWall',c=>{
  if(!climbRun()||!(c.y<c.r)||Math.abs(c.x-CB.hx)>CL_HW/2)return 0;
  if(c!==hero||c.ghost||!CB.open||!WV||WV.phase==='slide'){
    if(c===hero&&!CB.open&&CB.lid<.3){CB.lid=1;sfx('bounce',{pitch:.6,vol:.6})}
    return 0
  }
  if(!CB.pass){CB.pass=1;burst(c.x,0,CL_GRN,14,300);haptic(30)}
  c.y=-c.r;c.vx=0;c.vy=0;
  return 1
});
function clPass(){
  CB.pass=0;
  const v=WV;
  /* the floor is left behind: its enemies pay nothing, its world is cleared */
  for(const a of [E,BUL,LAS,PK,FIRE,SHD,BOLT,HOLE,MRK,BLK,PT,RING])a.length=0;
  for(let i=COM.length-1;i>=0;i--)if(COM[i]!==hero)COM.splice(i,1);
  hero.trail.length=0;
  if(!v.boss&&v.phase==='fight')waveCleared();/* Pressure, the clear's gold, the Run Strip, as a wave */
  CB.cut=v.boss?1:0;/* after a boss floor the land changes: a banner cut, no slide */
  if(CB.cut){hero.x=AW/2;hero.y=AH*.74;hero.vx=0;hero.vy=-200}
  startWave(v.w+1)
}
FSH.on('update',(wdt,rdt)=>{
  if(!climbRun()||!WV||state!=='play')return;
  const v=WV,c=R.climb;
  if(CB.pass){clPass();return}
  if(CB.lid>0)CB.lid=Math.max(0,CB.lid-rdt*3);
  if(CB.open)CB.openT+=rdt;
  if(v.phase==='slide'){/* the comet rises with the camera: from the new floor's bottom edge to its spot */
    const e=clEase(clamp(CB.sl,0,1));
    hero.x=clamp(CB.px,hero.r,AW-hero.r);hero.y=AH-hero.r-1-(AH*.26-hero.r)*e;hero.vx=0;hero.vy=0;aim=null;
    return
  }
  if(v.phase!=='fight')return;
  c.floorT+=wdt;
  if(!v.boss&&!CB.open){
    let al=0,n=0;
    for(const e of E)if(!e.dead&&EN[e.type]){al+=e.bc!=null?e.bc:EN[e.type].cost;n++}
    if(v.spent-al>=CL_THR*v.budget||v.spent>=v.budget&&n<CL_LEFT)clOpen()
  }
  if(v.boss)return;
  /* the flood */
  const t0=CB.ft;CB.ft+=wdt;
  if(t0<CL_FDEL-CL_TEL&&CB.ft>=CL_FDEL-CL_TEL)sfx('ventWarn',{vol:.6});
  if(CB.ft>=CL_FDEL){
    if(!CB.on){CB.on=1;sfx('vent',{vol:.8});shake(3);haptic(25);txt(AW/2,AH-60,'THE FLOOD',CL_RED,18,1.4)}
    CB.fy=Math.max(0,CB.fy-clSpeed(v.w)*wdt);
    if(hero.y+hero.r*.5>CB.fy&&!hero.blaze){
      CB.hitT-=wdt;
      if(CB.hitT<=0){CB.hitT=CL_FHIT;hurt(hitN(),hero.x,Math.min(AH+60,hero.y+60),'flood');sparks(hero.x,hero.y,CL_RED,8,200)}
    }else CB.hitT=0
  }
});
/* render.js: the world's offset during the slide (the next floor above, world units) */
FSH.on('climbDy',()=>CB.slide&&climbRun()?-AH*(1-clEase(clamp(CB.sl,0,1))):0);
/* the flood band: red hatch, an INK ridge, under the fight; the telegraph line before it starts */
FSH.on('drawFloorFx',()=>{
  if(!climbRun()||!WV||WV.boss||state==='home')return;
  const c=cx,lo=lowFx();
  if(!CB.on&&WV.phase==='fight'&&CB.ft>=CL_FDEL-CL_TEL){
    const k=clamp((CB.ft-(CL_FDEL-CL_TEL))/CL_TEL,0,1),p=lo?1:.5+.5*Math.sin(gT*14);
    c.save();c.globalAlpha=.35+.5*p;c.fillStyle=CL_RED;c.fillRect(0,AH-6-10*k,AW,6+10*k);
    c.setLineDash([10,8]);c.lineWidth=3;c.strokeStyle=INK;c.beginPath();c.moveTo(0,AH-8-10*k);c.lineTo(AW,AH-8-10*k);c.stroke();c.restore();
    return
  }
  if(!CB.on||CB.fy>=AH)return;
  const y=CB.fy,h=AH-y;
  c.save();
  c.fillStyle='rgba(255,61,74,.30)';c.fillRect(0,y,AW,h);
  c.beginPath();c.rect(0,y,AW,h);c.clip();
  c.strokeStyle='rgba(255,61,74,.75)';c.lineWidth=6;c.beginPath();
  const o=lo?0:(gT*30)%28;
  for(let x=-h-28+o;x<AW+28;x+=28){c.moveTo(x,AH);c.lineTo(x+h,y)}
  c.stroke();c.restore();
  /* the ridge: a toy wave line, INK 3 u over a red crest */
  c.save();c.lineWidth=7;c.strokeStyle=CL_RED;c.beginPath();
  for(let x=0;x<=AW;x+=10){const yy=y+(lo?0:Math.sin(x*.05+gT*4)*2.5);x?c.lineTo(x,yy):c.moveTo(x,yy)}
  c.stroke();c.lineWidth=3;c.strokeStyle=INK;c.stroke();c.restore()
});
/* the hatch in the top wall: a yellow sprung lid on a hinge; open, the lid folds back and a lit frame glows round the gap */
function clDrawHatch(c,x,y,open,ot){
  const w=CL_HW,ww=Math.max(4,wallW()),x0=x-w/2,D=15;/* the trapdoor sits in the wall and reaches D u into the field */
  c.save();c.translate(0,y);c.setLineDash([]);c.lineJoin='round';
  if(open){
    const p=lowFx()?1:.6+.4*Math.sin(ot*8);
    c.fillStyle=INK;c.beginPath();c.roundRect?c.roundRect(x0,-ww,w,ww+D,4):c.rect(x0,-ww,w,ww+D);c.fill();
    c.globalAlpha=.55+.45*p;c.strokeStyle=CL_GRN;c.lineWidth=4;c.stroke();c.globalAlpha=1;
    /* the lid, swung up on its left hinge, and the up chevrons under the gap */
    c.save();c.translate(x0,D*.5);c.rotate(-1.25);c.fillStyle=YEL;c.strokeStyle=INK;c.lineWidth=2.5;c.beginPath();c.roundRect?c.roundRect(0,-6,w*.24,12,3):c.rect(0,-6,w*.24,12);c.fill();c.stroke();c.restore();
    c.fillStyle=INK;c.beginPath();c.arc(x0,D*.5,4,0,TAU);c.fill();
    const a=lowFx()?.3:(ot*1.6)%1;
    c.strokeStyle=CL_GRN;c.lineWidth=4;c.lineCap='round';
    for(let i=0;i<2;i++){const yy=D+40-((a+i*.5)%1)*28;c.globalAlpha=clamp((yy-D)/10,0,1);c.beginPath();c.moveTo(x-13,yy+9);c.lineTo(x,yy);c.lineTo(x+13,yy+9);c.stroke()}
  }else{
    const wob=CB.lid*Math.sin(CB.lid*18)*.06;
    c.translate(x0,D*.5);c.rotate(wob);c.translate(0,-D*.5);
    c.fillStyle='#c98f00';c.beginPath();c.roundRect?c.roundRect(0,-ww,w,ww+D,4):c.rect(0,-ww,w,ww+D);c.fill();
    c.fillStyle=YEL;c.beginPath();c.roundRect?c.roundRect(0,-ww,w,ww+D-4,4):c.rect(0,-ww,w,ww+D-4);c.fill();
    c.strokeStyle=INK;c.lineWidth=2.5;c.beginPath();c.roundRect?c.roundRect(0,-ww,w,ww+D,4):c.rect(0,-ww,w,ww+D);c.stroke();
    c.fillStyle='rgba(28,20,51,.28)';c.beginPath();c.moveTo(w/2-9,D-6);c.lineTo(w/2,D-13);c.lineTo(w/2+9,D-6);c.closePath();c.fill();
    c.fillStyle=INK;c.beginPath();c.arc(7,D*.45,3.4,0,TAU);c.fill();c.beginPath();c.arc(w-7,D*.45,2.4,0,TAU);c.fill()
  }
  c.restore()
}
FSH.on('drawTop',()=>{
  if(!climbRun()||!WV||state==='home')return;
  const c=cx;
  if(CB.slide){const dy=-AH*(1-clEase(clamp(CB.sl,0,1)));
    c.save();c.beginPath();c.rect(0,0,AW,AH);c.clip();
    c.fillStyle='#2a2350';c.fillRect(0,dy+AH-Math.max(6,wallW()+2),AW,Math.max(6,wallW()+2));/* the slab between the two floors */
    clDrawHatch(c,CB.px,dy+AH,1,0);clDrawHatch(c,CB.hx,dy,0,0);c.restore();return}
  if(WV.boss&&!WV.bossDead&&!CB.open)return;/* a boss floor: the boss bar owns the top until the boss is down (the wall still bounces) */
  clDrawHatch(c,CB.hx,0,CB.open,CB.openT)
});
