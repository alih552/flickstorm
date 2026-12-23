'use strict';
/* Flickstorm 2.0 Trial kind GATES (lane T kinds, PLAN-2.0 7a row GATES, flag trials through trials.js; cycle 80 phase 2).
   Six blue toy ring gates (r 34) are shown one at a time in one of 12 hand-made patterns (arena units), mirrored left/right and
   top/bottom by trR(). Fly the HERO comet through them in order WHILE FAST (hero.blaze and at least half of S.vmax): a pass is the comet's path this frame
   (the segment from last frame's spot to this one, a swept test, so a fast comet cannot skip a gate) meeting the gate disc.
   From the wave start the player has 20 s (trLeft; trFail('time') at 0). One flight (between two flicks) through 2+ gates:
   THREADED (a stamp and score only, R.wsc). Slow passes and out-of-order gates do not count; a slow comet touching the next
   gate shows "TOO SLOW" once a wave. Prize: one full level. The full wave (budget, elites) stays: the gates are extra.
   Placement: arena(v) checks every gate against the built arena (bumpers, fort/mason blocks, hazards, the HUD band, the walls,
   the other gates); a blocked gate is nudged (rings of 16..96 u), and a pattern that cannot be fixed is swapped for the next.
   No rnd()/rr()/pick()/Math.random: the set-up uses trR(), the confetti a mulberry of its own (looks only). */

const GT_R=34,GT_N=6,GT_LIM=20,GT_SPD=.5,GT_SC=150,GT_COL='#3d8bff';
/* 12 patterns of 6 gate centres (x 70..330, y 150..590; any two at least 110 u apart; the HUD band is y < 120) */
const GT_PAT=[
  [[110,570],[290,480],[110,390],[290,300],[110,210],[290,150]],   /* zigzag up */
  [[200,230],[321,300],[321,440],[200,510],[79,440],[79,300]],     /* ring */
  [[300,580],[120,520],[110,390],[290,330],[280,200],[100,160]],   /* S */
  [[90,170],[310,170],[310,570],[90,570],[200,300],[200,450]],     /* corners, then the middle */
  [[200,150],[90,260],[310,370],[90,480],[310,580],[200,430]],     /* slalom down */
  [[200,230],[282,493],[67,337],[333,337],[118,493],[200,375]],    /* star */
  [[100,580],[300,580],[100,400],[300,400],[100,220],[300,220]],   /* ladder */
  [[200,590],[330,380],[200,160],[70,380],[200,470],[200,280]],    /* diamond, then the spine */
  [[70,500],[110,300],[200,170],[290,300],[330,500],[200,580]],    /* arch */
  [[200,160],[200,580],[70,370],[330,370],[200,260],[200,470]],    /* cross */
  [[75,200],[325,330],[75,460],[325,590],[200,400],[200,200]],     /* rail banks */
  [[200,170],[330,560],[70,560],[200,420],[290,280],[110,280]]];   /* triangle loop */
/* live state (module variables; reset() clears them) */
const GT={g:[],lx:null,ly:null,t1:null,fl:null,fc:0,slow:0,rng:null,pat:-1,mx:0,my:0,nudged:0,swap:0};
function gtReset(){GT.kt=0;GT.moved=0;GT.g.length=0;GT.lx=GT.ly=null;GT.t1=null;GT.fl=null;GT.fc=0;GT.slow=0;GT.rng=null;GT.pat=-1;GT.mx=GT.my=0;GT.nudged=0;GT.swap=0}
/* is a gate at x,y blocked by the built arena (or too near an earlier placed gate in P)? Ice glide fields never block (the comet
   crosses them). lv 1 (the fallback) keeps smaller margins and less spacing, but never lets a gate touch a bumper, block or hazard */
function gtBlocked(x,y,P,lv){const m=lv?0:1;
  if(x<(lv?52:64)||x>AW-(lv?52:64)||y<120||y>AH-(lv?64:84))return true;/* walls and the HUD band */
  for(const o of OBS)if(Math.hypot(o.x-x,o.y-y)<o.r+GT_R+2+10*m)return true;
  if(typeof BLK!=='undefined')for(const b of BLK){if(b.dead)continue;if(typeof blkNear==='function'?blkNear(b,x,y).d<GT_R+2+8*m:Math.hypot(b.x-x,b.y-y)<GT_R+30)return true}
  for(const h of HAZ)if(h.k!=='ice'&&Math.hypot(h.x-x,h.y-y)<(h.r||20)+GT_R+2+6*m)return true;
  if(P)for(const p of P)if(Math.hypot(p.x-x,p.y-y)<GT_R*2+(lv?8:30))return true;
  return false}
/* place pattern i (mirrored): every gate free, nudged when it must be (up to rmax u); null when a gate cannot be fixed */
function gtPlace(i,mx,my,lv){const P=[];let nud=0;const rmax=lv?160:96;
  for(const q of GT_PAT[i]){let x=mx?AW-q[0]:q[0],y=my?AH+40-q[1]:q[1];/* the y mirror keeps the 120..620 play band */
    if(gtBlocked(x,y,P,lv)){let f=null;
      for(let r=16;r<=rmax&&!f;r+=16)for(let k=0;k<16;k++){const a=k*TAU/16+r*.05,nx=x+Math.cos(a)*r,ny=y+Math.sin(a)*r;if(!gtBlocked(nx,ny,P,lv)){f=[nx,ny];break}}
      if(!f)return null;x=f[0];y=f[1];nud++}
    P.push({x,y,i:P.length,p:0})}
  P.nud=nud;return P}
/* the last resort: each gate on the free grid spot nearest its pattern spot (never over a block) */
function gtGrid(i,mx,my){const P=[];
  for(const q of GT_PAT[i]){const x0=mx?AW-q[0]:q[0],y0=my?AH+40-q[1]:q[1];let best=null,bd=1e9;
    for(let y=130;y<=AH-70;y+=20)for(let x=56;x<=AW-56;x+=20){const d=Math.hypot(x-x0,y-y0);if(d<bd&&!gtBlocked(x,y,P,1)){bd=d;best=[x,y]}}
    if(!best)return null;P.push({x:best[0],y:best[1],i:P.length,p:0})}
  P.nud=6;return P}

TRIAL.tr_gates={id:'gates',
  n:N_('GATES'),
  d:N_('Fly through the 6 gates in order at high speed'),
  tip:N_('Flick hard through the glowing gate. The faint one comes next. 20 s from the wave start.'),
  how:N_('6 numbered gates, one at a time: fly through them in order at high speed (half the comet\'s top speed or more), within 20 s of the wave start. Slower passes do not count. Two in one flick: THREADED. Prize: a full level.'),
  col:GT_COL,prize:'lvl',
  need:()=>GT_N,
  begin(){gtReset()},
  arena(v){
    const i0=Math.floor(trR()*GT_PAT.length)%GT_PAT.length,mx=trR()<.5?1:0,my=trR()<.5?1:0;
    let P=null,i=i0,ux=mx,uy=my;const MR=[[mx,my],[1-mx,my],[mx,1-my],[1-mx,1-my]];
    for(let lv=0;lv<2&&!P;lv++)for(let k=0;k<GT_PAT.length&&!P;k++){i=(i0+k)%GT_PAT.length;for(const [a,b] of MR){P=gtPlace(i,a,b,lv);if(P){ux=a;uy=b;break}}if(!P)GT.swap++}
    for(let k=0;k<GT_PAT.length&&!P;k++){i=(i0+k)%GT_PAT.length;P=gtGrid(i,mx,my);ux=mx;uy=my}
    if(!P){i=i0;P=gtGrid(i,mx,my)||[];P.nud=0}/* never seen: an arena with no free spot at all */
    GT.g=P;GT.pat=i;GT.mx=ux;GT.my=uy;GT.nudged=P.nud|0;
    GT.rng=mulberry(trHash(v.w,31));
    GT.t1=0;/* the 20 s clock runs from the wave start (review: from the first gate read easier than a normal wave plus its door) */
    GT.lx=hero?hero.x:null;GT.ly=hero?hero.y:null},
  update(dt,wdt,v){
    const t=v.tr;
    if(t.done||t.fail){trLeft(null);return}
    if(GT.t1!=null&&GT_LIM-(t.t-GT.t1)<=0){trLeft(0);trFail('time');gtFizzle();return}/* honest seconds: 0 is out */
    gtSweep(t);
    if(!t.done&&((GT.kt=(GT.kt|0)+1)%10===0))gtKeep(t);
    trLeft(t.done||GT.t1==null?null:GT_LIM-(t.t-GT.t1))},
  draw(c,v){
    const t=v.tr;if(!t||v.phase!=='fight'||t.done||t.fail)return;
    const a=GT.g[t.n],b=GT.g[t.n+1];
    if(b)gtRing(c,b,0);
    if(a)gtRing(c,a,1)},
  hud(v){return T('GATE {0}/{1}',v.tr.n,v.tr.need)},
  reset:gtReset};

/* a block that slides or lands on a gate still to come later in the wave: that gate steps aside to the nearest free
   spot (up to 160 u, the fallback margins), so a gate never sits on a block; the arena is never moved */
function gtKeep(t){
  if(typeof BLK==='undefined'||!BLK.length||typeof blkNear!=='function')return;
  for(let j=t.n;j<GT.g.length;j++){const g=GT.g[j];let hit=false;
    for(const b of BLK)if(!b.dead&&blkNear(b,g.x,g.y).d<GT_R){hit=true;break}
    if(!hit)continue;
    const P=GT.g.filter(q=>q!==g&&q.i>=t.n);let f=null;
    for(let r=16;r<=160&&!f;r+=16)for(let k=0;k<16;k++){const a=k*TAU/16+r*.05,nx=g.x+Math.cos(a)*r,ny=g.y+Math.sin(a)*r;if(!gtBlocked(nx,ny,P,1)){f=[nx,ny];break}}
    if(f){g.x=f[0];g.y=f[1];GT.moved=(GT.moved|0)+1}}}
/* the swept test: this frame's path of the hero comet (last spot -> this spot) against the next gate's disc */
function gtSweep(t){
  if(!hero)return;
  let x0=GT.lx,y0=GT.ly;const x1=hero.x,y1=hero.y;GT.lx=x1;GT.ly=y1;
  if(x0==null)return;
  if(Math.hypot(x1-x0,y1-y0)>160){x0=x1;y0=y1}/* a portal or a reset: only where it is now */
  const g=GT.g[t.n];if(!g)return;
  const ex=x1-x0,ey=y1-y0,L2=ex*ex+ey*ey,u=L2>0?clamp(((g.x-x0)*ex+(g.y-y0)*ey)/L2,0,1):0,d=Math.hypot(x0+ex*u-g.x,y0+ey*u-g.y);
  if(d>=GT_R)return;
  if(!hero.blaze||Math.hypot(hero.vx,hero.vy)<S.vmax*GT_SPD){/* slower than half the top speed: does not count; one hint a wave */
    if(!GT.slow){GT.slow=1;txt(g.x,g.y-GT_R-16,'TOO SLOW','#cfe0ff',13,.9)}
    return}
  gtPass(g,t)}
/* a pass: the step, confetti, THREADED when this flick already went through one */
function gtPass(g,t){
  g.p=1;
  if(GT.t1==null)GT.t1=t.t;
  const f=hero.ft;if(f!=null&&f===GT.fl)GT.fc++;else{GT.fl=f;GT.fc=1}
  gtBurst(g.x,g.y,lowFx()?6:16);
  shake(2);
  trStep(g.x,g.y);
  if(GT.fc>=2){
    R.wsc=(R.wsc|0)+GT_SC*(GT.fc-1);/* score only */
    if(!t.done)trStamp(T('THREADED!'),'#9fd0ff');
    else txt(g.x,g.y-56,'THREADED!','#9fd0ff',16,1);
    if(!lowFx())RING.push({x:g.x,y:g.y,r0:GT_R,r1:GT_R+46,t:0,life:.4,col:'#9fd0ff',w:3})
  }}
/* the gates left when the time runs out pop softly (grey), so the arena reads "over" */
function gtFizzle(){const t=WV&&WV.tr;if(!t)return;const g=GT.g[t.n];if(g){gtBurst(g.x,g.y,lowFx()?4:8,'#a8b2c8');RING.push({x:g.x,y:g.y,r0:GT_R,r1:GT_R+16,t:0,life:.3,col:'#a8b2c8',w:3})}}
/* k0-style confetti in the gate colour (and white), from the kind's own mulberry: no rnd() */
function gtBurst(x,y,n,col){const r=GT.rng||(GT.rng=mulberry(77));
  for(let i=0;i<n;i++){if(PT.length>PTMAX)PT.shift();const a=(i+r())*TAU/n,s=120+200*r(),c=col||(i%3===2?'#ffffff':i%3?GT_COL:'#9fd0ff');
    PT.push({x:x+Math.cos(a)*GT_R*.8,y:y+Math.sin(a)*GT_R*.8,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.35+.3*r(),max:.6,col:c,sz:2+1.6*r(),k:i%2?1:0,drag:4})}}
/* one toy ring gate: soft shadow, darker extrusion, INK outline, blue band, highlight arc, a paper number sticker.
   on=1: the next gate (a pulsing glow ring; lowFx: a still one); on=0: the one after, faint. No gradients. */
function gtRing(c,g,on){
  const lf=lowFx(),x=g.x,y=g.y,R0=GT_R-5,bw=9,pu=on&&!lf?.5+.5*Math.sin(gT*6.5):0,dk=toneH(GT_COL,-.42),hi=toneH(GT_COL,.55);
  c.save();c.globalAlpha=on?1:.42;c.setLineDash([]);c.lineCap='round';
  if(!lf&&on)shadowAt(c,x,y+7,GT_R+6,GT_R*.55,.3);
  if(on){/* the glow: a pale halo that breathes */
    c.beginPath();c.arc(x,y,GT_R+6+4*pu,0,TAU);c.lineWidth=lf?3:3+3*pu;c.strokeStyle=lf?'rgba(159,208,255,.7)':'rgba(159,208,255,'+(.35+.45*pu).toFixed(3)+')';c.stroke()}
  /* extrusion (darker side, straight down) */
  c.beginPath();c.arc(x,y+3,R0,0,TAU);c.lineWidth=bw+3.4;c.strokeStyle=TC.ink;c.stroke();
  c.lineWidth=bw;c.strokeStyle=dk;c.stroke();
  /* the band with its INK outline */
  c.beginPath();c.arc(x,y,R0,0,TAU);c.lineWidth=bw+3.4;c.strokeStyle=TC.ink;c.stroke();
  c.lineWidth=bw;c.strokeStyle=GT_COL;c.stroke();
  /* highlight from the top-left */
  c.beginPath();c.arc(x,y,R0,3.5,4.7);c.lineWidth=2.6;c.strokeStyle=hi;c.stroke();
  /* the number sticker (top right of the band) */
  const sx=x+R0*.72,sy=y-R0*.72;
  c.beginPath();c.arc(sx,sy,9.5,0,TAU);c.fillStyle=TC.ink;c.fill();
  c.beginPath();c.arc(sx,sy,8,0,TAU);c.fillStyle=on?'#fffaf0':'#e8eefc';c.fill();
  c.font='800 12px '+FT;c.textAlign='center';c.textBaseline='middle';c.fillStyle=TC.ink;c.fillText(String(g.i+1),sx,sy+.5);
  c.restore()}
