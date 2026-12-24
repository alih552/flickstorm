'use strict';
/* Flickstorm "Sent Flying" + "Sprays follow the flick" + "Contact star" (PLAN-2.0 7e, P6 and P7 e/f; flag fly). Drawing and
   sound only: no game rule, timing, position, drop, score or random draw changes; ebot is identical with the flag on and off.
   P6 Sent Flying: a blaze kill (killEnemy with the hero comet while hero.blaze; not a boss, not a 'self' kill, not a bomber,
      a volatile toy or a Chain Reaction wave kill, whose blast stays on the spot; the Flood and Mason kills are claimed before
      the 'kill' emit and never reach this) throws a ghost of the toy: its own sprite, baked once at 70% saturation, drawn over
      the comet trail and flame but under the comet ball (in the hero's 'drawHero', between its flame and its
      ball, so over the live toys it crosses for a moment: re-drawing them broke the layering (the TOTAL dark, echoes, baked
      shadows); when the hero is not drawn, right after the comets), thrown like a
      billiard ball: along the line of centres (comet to toy at the kill) blended 30% toward the comet's travel (degenerate line,
      under 1 u: the travel), at .55x the comet's speed (cap 520 u/s;
      big kinds, r > 14 or elites, x.6 of that) for at most FLY_T 0.3 s of game time (dt: it slows with the aim slow-mo and the
      hit-stop like the world). The kill pop (pop() star, the kill burst and shatter, the big kill ring, the kill / bigkill sound
      and the floor kill mark of marks.js) plays where the ghost meets the rail (arena wall), a fort block or a bumper, or where
      it stops at 0.3 s. Ghosts touch nothing. At most FLY_MAX 6 alive; above the cap, on lowFx or with the flag off the kill pops
      on the spot as before (squash.js's kill pose included). The ghost replaces squash.js's kill pose for the kills it sends.
      Logic stays on the kill frame: killEnemy runs exactly as before (gems, gold, drops, chain, STORM, score, missions, the
      hit-stop and the shake); the kill burst/shatter still draw every rnd()/rr() value on the kill frame and their particles
      stay in PT with the same life (PT.length gates random draws elsewhere: wreck.js ice, game.js vents and trails), only
      hidden (p.hid, render.js drawParticles skips them); a copy of each, made on the kill frame, is held by the ghost and
      released at the pop into FLY.fp, which this file moves and draws (after 'particles').
   P7e Sprays follow the flick: the burst() and shatter() of a kill by a comet (c in COM): each piece's angle a = u*TAU is read
      back from its velocity and mapped: u < .7 -> dir +- 35 deg (u spread over the cone), else (u-.7)/.3 of a full turn; so
      >= 70% (about 76%) go within +-35 deg of dir: the ghost's direction for a sent kill, the comet's travel for the others. No draw added or removed; the speed is kept. A sent ghost's pieces turn
      off the surface it meets (the velocity reflected about the contact normal when it points into it).
   P7f Contact star: a comet hit that does not kill (cometHit returns with the toy alive and its e.lht set this tick, so a
      shield break or a Warden BLOCK draws none) draws a small flat 5-point star, white with an INK outline (Soft flashes:
      cream), at the contact point, for 0.12 s of drawn real time; at most FLY_STARS 8 (the oldest is reused); its turn comes
      from a hash of the point. lowFx: no outline, 4 points.
   Rules: v2('fly') (drawing only: the Daily Rift too). No rnd(), rr() or Math.random anywhere here. Ghost, clone and star
   objects are pooled; the 70% saturation bakes share one page (flyCell, no pixel read-back).
   Hooks: kill, killPose (put first, before squash.js), update, newRun, reset, leave, arena (bus); WORLD_LAYERS; wraps killEnemy
   (the frame of each kill), burst, shatter, sfx and cometHit. Nothing is saved. v2off=fly: every wrapper passes straight through. */

const FLY_TR=.3,FLY_MAX=6,FLY_T=.3,FLY_K=.55,FLY_CAP=520,FLY_BIG=.6,FLY_CONE=35*Math.PI/180,FLY_STARS=8,FLY_FP=260,FLY_ST=.12;
const FLY={sq:[],st:[],gh:[],gp:[],fp:[],stars:[],n:0,pops:0,sent:0,log:null};
const flyOn=()=>typeof v2==='function'&&v2('fly');
const flyTop=()=>FLY.st.length?FLY.st[FLY.st.length-1]:null;
/* a piece's angle read back from its velocity, mapped into the travel cone (see P7e) */
function flyMap(p,dir){const s=Math.hypot(p.vx,p.vy);if(!(s>0))return;let u=Math.atan2(p.vy,p.vx)/TAU;u-=Math.floor(u);
  const a=u<.7?dir+(u/.7*2-1)*FLY_CONE:dir+(u-.7)/.3*TAU;p.vx=Math.cos(a)*s;p.vy=Math.sin(a)*s}

/* ---------- the kill frame ---------- */
if(typeof killEnemy==='function'){const k0=killEnemy;killEnemy=function(e,c,src){
  if(!flyOn()||!e||e.dead)return k0.apply(this,arguments);
  const f={e,c,src,dir:null,g:null,ok:0};
  if(c&&src!=='self'&&!e.boss&&COM.indexOf(c)>=0&&Math.hypot(c.vx,c.vy)>1)f.dir=Math.atan2(c.vy,c.vx);
  FLY.st.push(f);
  try{return k0.apply(this,arguments)}finally{FLY.st.pop();if(f.g)flyArm(f)}}}
function flyEligible(e,c,src){return c===hero&&hero&&hero.blaze&&src!=='self'&&!e.boss&&!!CR[e.type]&&!lowFx()&&FLY.gh.length<FLY_MAX&&
  e.type!=='bomber'&&!hasA(e,'volatile')&&!(WV&&WV.ev==='blast')&&!(state!=='play')}
FSH.on('kill',(e,src,c)=>{const f=flyTop();if(!f||f.e!==e||!flyOn())return;f.ok=1;
  if(!flyEligible(e,c,src))return;
  const sp=Math.hypot(c.vx,c.vy);if(!(sp>1))return;
  const big=e.r>14||e.elite,v=Math.min(FLY_K*sp,FLY_CAP)*(big?FLY_BIG:1),tx=c.vx/sp,ty=c.vy/sp;
  /* a billiard throw: the line of centres (comet to toy) blended FLY_TR toward the travel; degenerate (< 1 u): the travel */
  let ux=tx,uy=ty;const lx=e.x-c.x,ly=e.y-c.y,ld=Math.hypot(lx,ly);
  if(ld>=1){const bx=(1-FLY_TR)*lx/ld+FLY_TR*tx,by=(1-FLY_TR)*ly/ld+FLY_TR*ty,bd=Math.hypot(bx,by);if(bd>1e-6){ux=bx/bd;uy=by/bd}}
  const g=FLY.gp.pop()||{pt:[],ring:[],cv:null};
  g.e=e;g.type=e.type;g.x=g.x0=e.x;g.y=g.y0=e.y;g.r=e.r;g.vx=ux*v;g.vy=uy*v;g.v=v;g.cx=c.x;g.cy=c.y;g.tx=tx;g.ty=ty;f.dir=Math.atan2(uy,ux);g.t=0;g.pt.length=0;g.ring.length=0;
  g.snd=null;g.mk=null;g.bk=0;g.end=0;g.nx=0;g.ny=0;g.id=++FLY.n;g.sq={id:g.id,snd:null,ok:0};FLY.sq.push(g.sq);f.g=g;FLY.gh.push(g);FLY.sent++;
  /* marks.js (registered before this file) has just pushed the kill mark at e.x, e.y: take it, it lands with the pop */
  if(typeof MK==='object'&&MK&&MK.L&&MK.L.length){const m=MK.L[MK.L.length-1],cx0=Math.max(4,Math.min(AW-4,e.x)),cy0=Math.max(4,Math.min(AH-4,e.y));
    if(m.k===0&&!m.b&&Math.abs(m.x-cx0)<1e-6&&Math.abs(m.y-cy0)<1e-6){MK.L.pop();g.mk=[m.col,m.sz]}}});
/* first in line: a sent kill has no kill pose and no pop on the spot */
(FSH.h.killPose||(FSH.h.killPose=[])).unshift((e,c)=>{const f=flyTop();return f&&f.e===e&&f.g?1:0});
/* after killEnemy: the toy's own big kill ring (r0 = r/2, the newest) goes with the ghost; others (a Bastion's DOME DOWN) stay */
function flyArm(f){const e=f.e,g=f.g;for(let i=RING.length-1;i>=0;i--){const q=RING[i];if(q.x===e.x&&q.y===e.y&&q.col===e.col&&q.t===0&&q.r0===e.r*.5){RING.splice(i,1);g.ring.push(q);break}}}
/* burst / shatter of the kill: directional for comet kills; a sent kill's pieces are hidden in PT and held by the ghost */
function flyPW(fn){return function(x,y,col,n){const f=flyTop();
  if(!f||!f.ok||f.dir==null||x!==f.e.x||y!==f.e.y||col!==f.e.col||!flyOn())return fn.apply(this,arguments);
  const r=fn.apply(this,arguments),m=Math.min(PT.length,PTMAX<650?Math.ceil(n/2):n);FLY.dir=f.dir;
  for(let i=PT.length-m;i<PT.length;i++){const p=PT[i];flyMap(p,f.dir);if(f.g){f.g.pt.push(Object.assign({},p));p.hid=1}}
  return r}}
if(typeof burst==='function')burst=flyPW(burst);
if(typeof shatter==='function')shatter=flyPW(shatter);
/* the kill sound of a sent kill waits for its pop */
if(typeof sfx==='function'){const s0=sfx;FLY.s0=s0;sfx=function(n,o){if(n==='kill'||n==='bigkill'){const f=flyTop();if(f&&f.g&&!f.g.snd&&f.e===f.g.e){f.g.snd=f.g.sq.snd=[n,o];return}}
  return FLY.s0.apply(this,arguments)}}

/* ---------- the flight (game time) ---------- */
function flyHit(g){const r=g.r*.8;
  if(g.x<r){g.x=r;g.nx=1;g.ny=0;return 1}if(g.x>AW-r){g.x=AW-r;g.nx=-1;g.ny=0;return 1}
  if(g.y<r){g.y=r;g.nx=0;g.ny=1;return 1}if(g.y>AH-r){g.y=AH-r;g.nx=0;g.ny=-1;return 1}
  for(const b of OBS){if(b.t<.3)continue;const dx=g.x-b.x,dy=g.y-b.y,rs=b.r+r;if(dx*dx+dy*dy>=rs*rs)continue;
    const d=Math.sqrt(dx*dx+dy*dy)||.01;g.nx=dx/d;g.ny=dy/d;g.x=b.x+g.nx*rs;g.y=b.y+g.ny*rs;return 2}
  if(BLK.length&&typeof blkNear==='function')for(const b of BLK){if(b.dead||b.fall)continue;const q=blkNear(b,g.x,g.y);if(q.d>=r)continue;
    g.nx=q.nx;g.ny=q.ny;g.x=q.px+q.nx*r;g.y=q.py+q.ny*r;return 3}
  return 0}
function flyPop(g){if(g.end===1){const k=Math.max(0,(9+.9*g.r)*.9-g.r*.8);g.x+=g.nx*k;g.y+=g.ny*k}/* on the rail: the pop star clear of the rail */
  const x=g.x,y=g.y;FLY.pops++;
  pop(x,y,g.r);
  for(const q of g.ring){q.x=x;q.y=y;q.t=0;RING.push(q)}
  for(const p of g.pt){p.x=x;p.y=y;if(g.end){const vn=p.vx*g.nx+p.vy*g.ny;if(vn<0){p.vx-=2*vn*g.nx;p.vy-=2*vn*g.ny}}
    if(FLY.fp.length>=FLY_FP)FLY.fp.shift();FLY.fp.push(p)}
  g.sq.ok=1;flySnd();
  if(g.mk&&typeof mkAdd==='function'&&typeof mkOn==='function'&&mkOn()){
    if(MK.shut||MK.fade>=0){/* the wave has cleared since the kill: straight into the layer, fading out with the rest */
      MK.L.push({k:0,x:Math.max(4,Math.min(AW-4,x)),y:Math.max(4,Math.min(AH-4,y)),col:g.mk[0],sz:g.mk[1],side:0,
        s:(Math.imul(Math.round(x*8),73856093)^Math.imul(Math.round(y*8),19349663)^Math.imul(++MK.seq,83492791))|0,b:0});if(MK.fade<0)MK.fade=0}
    else mkAdd(0,x,y,g.mk[0],g.mk[1])}
  if(FLY.log)FLY.log.push({id:g.id,x,y,x0:g.x0,y0:g.y0,t:g.t,end:g.end,v:g.v,snd:g.snd?g.snd[0]:null,n:g.pt.length,ring:g.ring.length,gT});
  g.e=null;g.pt.length=0;g.ring.length=0;g.snd=null}
FSH.on('update',(wdt,rdt,dt)=>{
  if(FLY.gh.length){if(!flyOn()){for(const g of FLY.gh)flyPop(g);FLY.gh.length=0}
    for(let i=0;i<FLY.gh.length;i++){const g=FLY.gh[i],h=Math.min(dt,FLY_T-g.t);g.t+=dt;g.x+=g.vx*h;g.y+=g.vy*h;
      const k=flyHit(g);if(k||g.t>=FLY_T){g.end=k;flyPop(g);FLY.gh.splice(i--,1);FLY.gp.push(g)}}}
  if(FLY.fp.length){for(const p of FLY.fp){p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.k===2)p.rot+=p.vr*dt;const f=Math.exp(-p.drag*dt);p.vx*=f;p.vy*=f;p.life-=dt}
    filterInPlace(FLY.fp,p=>p.life>0)}});
/* held kill sounds play in ghost-id order (a row of kills keeps its rising pitch): each waits for the ghosts sent before it */
function flySnd(){while(FLY.sq.length&&FLY.sq[0].ok){const q=FLY.sq.shift();if(q.snd)FLY.s0(q.snd[0],q.snd[1])}}
function flyClear(){FLY.sq.length=0;for(const g of FLY.gh){g.e=null;g.pt.length=0;g.ring.length=0;FLY.gp.push(g)}FLY.gh.length=0;FLY.fp.length=0;for(const s of FLY.stars)s.on=0}
for(const n of ['newRun','reset','leave','arena'])FSH.on(n,flyClear);

/* ---------- the contact star ---------- */
if(typeof cometHit==='function'){const h0=cometHit;cometHit=function(c,e,nx,ny){const r=h0.apply(this,arguments);
  if(e&&!e.dead&&e.lht===wT&&flyOn())flyStar(e.x+nx*e.r,e.y+ny*e.r);return r}}
function flyStar(x,y){let s=null,o=null;for(const q of FLY.stars){if(!q.on){s=q;break}if(!o||q.t>o.t)o=q}
  if(!s){if(FLY.stars.length<FLY_STARS){s={};FLY.stars.push(s)}else s=o}
  s.on=1;s.x=x;s.y=y;s.t=0;s.a=((Math.imul(Math.round(x*8),73856093)^Math.imul(Math.round(y*8),19349663))>>>0)%628/100;FLY.starN=(FLY.starN|0)+1}

/* ---------- drawing ---------- */
/* the ghost's body: its sprite (the kill frame's pose) at 70% saturation, kept in one shared page and reused by every ghost with the same
   sprite. 70% saturation = 70% of the colour + 30% of its grey. The grey comes from the canvas 'saturation' blend with a grey fill (a scratch
   canvas), laid over the sprite inside its own shape: no pixels are read back, which stalled the graphics card in the middle of a kill
   spree (getImageData, 3 to 60 ms per ghost). The fill is INK's grey, so the soft outline pixels keep their colour */
const FLY_PG=1024,FLY_SC=512,FLY_GREY='#1a1a1a';let flyP=null,flyT=null,flyX=0,flyY=0,flyH=0,flyGen=1;const flyM=new Map();
function flyCell(s){let o=flyM.get(s);if(o)return o;const w=Math.ceil(s.w),h=Math.ceil(s.h);if(w>FLY_SC||h>FLY_SC)return null;
  if(!flyP){const mk=n=>{const c=document.createElement('canvas');c.width=c.height=n;return c.getContext('2d')};flyP=mk(FLY_PG);flyT=mk(FLY_SC)}
  if(flyX+w+2>FLY_PG){flyX=0;flyY+=flyH;flyH=0}
  if(flyY+h+2>FLY_PG){flyP.clearRect(0,0,FLY_PG,FLY_PG);flyM.clear();flyX=flyY=flyH=0;flyGen++}
  const x=flyX+1,y=flyY+1,t=flyT,c=flyP;flyX+=w+2;flyH=Math.max(flyH,h+2);
  t.globalCompositeOperation='source-over';t.clearRect(0,0,w,h);t.drawImage(s.c,s.x,s.y,s.w,s.h,0,0,s.w,s.h);t.globalCompositeOperation='saturation';t.fillStyle=FLY_GREY;t.fillRect(0,0,w,h);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;c.drawImage(s.c,s.x,s.y,s.w,s.h,x,y,s.w,s.h);
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.globalCompositeOperation='source-atop';c.globalAlpha=.3;c.drawImage(flyT.canvas,0,0,w,h,x,y,w,h);c.restore();
  o={x,y};flyM.set(s,o);return o}
function flyBake(g){const e=g.e,C=CR[g.type];pose(e,C);const r=g.r;let af=0,s;
  if(C.a){af=((Math.round(PA/A16)%16)+16)%16;s=spr(g.type,C,r,af+16*PF,PV,0)}else s=spr(g.type,C,r,PF,PV,0);
  g.bk=1;g.qa=af*A16;if(!s||!(s.w>0&&s.h>0))return;const o=flyCell(s);
  if(o){g.cv=flyP.canvas;g.cx0=o.x;g.cy0=o.y}else{g.cv=s.c;g.cx0=s.x;g.cy0=s.y}/* a toy larger than the page keeps its full colour */
  g.gen=flyGen;g.sw=s.w;g.sh=s.h;g.ox=s.ox;g.oy=s.oy;g.aw=s.aw;g.ah=s.ah;g.bk=2}
function flyGhostDraw(g){const e=g.e,C=CR[g.type];if(!e||!C)return;if(!g.bk||g.bk===2&&g.gen!==flyGen)flyBake(g);if(g.bk!==2)return;
  pose(e,C);const r=g.r,x=BK*g.x+BX,y=BK*(g.y-PZ)+BY,look=hero?Math.atan2(hero.y-g.y,hero.x-g.x):0;
  if(!(typeof shB==='function'&&shB(C,PV)))shadowAt(cx,BK*(g.x+.1*r)+BX,BK*(g.y+.62*r)+BY,BK*r*.95,BK*r*.45,.3);/* one shadow: most kinds bake theirs into the sprite */
  if(PA){const c=Math.cos(PA)*BK,sn=Math.sin(PA)*BK;cx.setTransform(c*PX,sn*PX,-sn*PY,c*PY,x,y)}else cx.setTransform(BK*PX,0,0,BK*PY,x,y);
  if(C.a){cx.rotate(-g.qa);cx.drawImage(g.cv,g.cx0,g.cy0,g.sw,g.sh,g.ox,g.oy,g.aw,g.ah);cx.rotate(g.qa)}
  else{if(C.u)C.u(e,r,false);cx.drawImage(g.cv,g.cx0,g.cy0,g.sw,g.sh,g.ox,g.oy,g.aw,g.ah)}
  if(C.l)C.l(e,look,r,false)}
function flyDrawG(){if(FLY.dn||!FLY.gh.length||!flyOn()||!FLY.wm)return;FLY.dn=1;const m0=cx.getTransform(),ga=cx.globalAlpha;cx.save();
  try{cx.setTransform(FLY.wm);baseT();
    for(const g of FLY.gh){cx.globalAlpha=1;cx.save();try{flyGhostDraw(g)}catch(x){g.bk=3}cx.restore()}
  }
  finally{cx.restore();cx.setTransform(m0);cx.globalAlpha=ga;baseT0(m0)}}
/* BK, BX, BY back to the world transform the comet pass started with */
function baseT0(m){if(FLY.wm){const w=FLY.wm;BK=w.a;BX=w.e;BY=w.f}}
FSH.on('drawHero',()=>flyDrawG());
/* the released pieces (drawParticles' look) and the contact stars */
function flyDrawP(rdt){const lf=lowFx();
  if(FLY.fp.length){for(const p of FLY.fp){const a=clamp(p.life/p.max,0,1);cx.globalAlpha=a;
    if(p.k===0){cx.strokeStyle=p.col;cx.lineWidth=p.sz;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(p.x-p.vx*.03,p.y-p.vy*.03);cx.stroke()}
    else if(p.k===2){const ol=p.sz>=2.2;let g=ol?1+1.3/p.sz:1,c=Math.cos(p.rot)*p.sz,d=Math.sin(p.rot)*p.sz;
      if(ol){cx.beginPath();cx.moveTo(p.x+c*g,p.y+d*g);cx.lineTo(p.x-d*.6*g,p.y+c*.6*g);cx.lineTo(p.x-c*.7*g,p.y-d*.7*g);cx.closePath();cx.fillStyle=INK;cx.fill()}
      cx.beginPath();cx.moveTo(p.x+c,p.y+d);cx.lineTo(p.x-d*.6,p.y+c*.6);cx.lineTo(p.x-c*.7,p.y-d*.7);cx.closePath();cx.fillStyle=p.col;cx.fill()}
    else{if(!lf&&p.sz>=2.2){cx.fillStyle=INK;cx.fillRect(p.x-p.sz/2-.8,p.y-p.sz/2-.8,p.sz+1.6,p.sz+1.6)}cx.fillStyle=p.col;cx.fillRect(p.x-p.sz/2,p.y-p.sz/2,p.sz,p.sz)}}
    cx.globalAlpha=1}
  if(!FLY.stars.length)return;const on=flyOn(),soft=!G.set.flash,dt=rdt>0?Math.min(rdt,.05):1/60;
  for(const s of FLY.stars){if(!s.on)continue;if(!on){s.on=0;continue}const u=s.t/FLY_ST;s.t+=dt;if(u>=1){s.on=0;continue}
    const k=u<.3?.75+.25*u/.3:1-.45*(u-.3)/.7,ro=6.2*k,ri=2.5*k,n=lf?4:5;
    cx.globalAlpha=1;cx.beginPath();starP(cx,s.x,s.y,n,ro,ri,s.a);cx.lineJoin='round';
    if(!lf){cx.strokeStyle=INK;cx.lineWidth=2.4;cx.stroke()}cx.fillStyle=soft?'#fff1d6':'#ffffff';cx.fill()}
  cx.globalAlpha=1}
/* the ghosts: over the comet trail and flame, under the comet ball (the hero's 'drawHero', between its flame and its ball);
   when the hero is not drawn, right after the comets */
{const iC=WORLD_LAYERS.findIndex(l=>l[0]==='comets');
  WORLD_LAYERS.splice(iC<0?WORLD_LAYERS.length:iC,0,['flyWM',()=>{FLY.dn=0;if(FLY.gh.length)FLY.wm=cx.getTransform()}]);
  const iC2=WORLD_LAYERS.findIndex(l=>l[0]==='comets');WORLD_LAYERS.splice(iC2+1,0,['flyGhost',flyDrawG]);
  const iP=WORLD_LAYERS.findIndex(l=>l[0]==='particles');WORLD_LAYERS.splice(iP<0?WORLD_LAYERS.length:iP+1,0,['flyFx',flyDrawP])}
