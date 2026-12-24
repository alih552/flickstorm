'use strict';
/* Flickstorm 2.0 WRECKAGE (lane W, PLAN-2.0 section 3; contract FOUNDATION-A.md section 6): toy-block forts you smash,
   topple and slide, from wave 1.
   A block entry in BLK (core.js; cleared in resetArena):
     {k,x,y,w,h,r,a,hp,crack,od,vx,vy,z,t,f}  plus lane W's own fields (pk palette key, fid fort id, lh hit times, ...)
     k     kind: 'brick' | 'slab' | 'tower' | 'ice' | 'basalt' | 'pane' (BLKK rows)
     x,y   centre (arena units); w,h footprint (towers: r); a angle (rad, panes 0/45/90/135 deg)
     hp    hits left; crack 0..2 baked crack state; od 1 = OVERDRIVE block (lane B: orbs and lasers pass, no chain, no stamp)
     vx,vy slide velocity (ice); z unused for standing blocks; t age (s, pop-in); f flags (1 = ice that has slid)
   Rules kept here:
   - blocks pay no chain: a break never touches R.chain, XP, gold or STORM; kills BY chunks, towers and sliding ice are normal
     enemy kills (dmgEnemy);
   - the speed cost is the balance lever: c0 at S.vmax up to c1 near blaze speed (blkCost);
   - every random draw happens in game logic at break or build time (rnd); drawing uses only gT, b fields and baked cells;
   - every hook handler is a no-op while BLK, the debris and the fort are empty, and the fort builder runs only while
     v2r('wreck'), so 1.2.60 pages, the Daily Rift and Boss Rush are untouched.
   Exports for other lanes: blkAdd, debrisBurst, blkBreak, blkBlast, blkCost, BLKPAL, BLKK, FORTS (format below). */

/* ---------- tables ---------- */
/* block kinds: footprint (w x h, towers r), hits to break with the comet, speed cost c0 (at S.vmax) .. c1 (near blaze speed),
   chunks on breaking, orbs to break it, size class (STYLE 3.1) */
const BLKK={
  brick:{w:26,h:26,hp:1,c0:.10,c1:.16,ch:5,orb:1,lw:2.4,d:6},
  slab:{w:52,h:24,hp:2,c0:.12,c1:.19,ch:8,orb:1,lw:2.4,d:6},
  tower:{r:15,hp:1,c0:.14,c1:.24,ch:6,orb:3,lw:3.4,d:7},
  ice:{w:30,h:30,hp:2,c0:.09,c1:.14,ch:6,orb:1,lw:2.4,d:6},
  basalt:{w:28,h:28,hp:1,c0:.12,c1:.19,ch:4,orb:2,lw:2.4,d:6},
  pane:{w:44,h:12,hp:1,c0:.08,c1:.12,ch:3,orb:1,lw:2,d:4}};
/* balance (PLAN-2.0 10, max profile read easier at first: fewer hearts lost, mostly to dark orbs): the plan's tuning order
   was applied, speed costs +4 points each and slabs crack under 1 orb, and dark orbs fly through blocks (they cannot be
   smashed, so they ignore cover too) */
/* land colours (STYLE 2.2): top face and side band. Never red, never pure white. Lane P adds a row for Bumper Works (4);
   'od' is lane B's OVERDRIVE steel (a hazard, never cover) */
const BLKPAL={
  0:{key:'0',top:'#ffbe78',side:'#d06a3a',dust:'#ffe0b0'},
  1:{key:'1',top:'#f4fbff',side:'#8cc4ec',dust:'#f4fbff'},
  2:{key:'2',top:'#7d5a52',side:'#4a2e2a',ttop:'#b08a7c',seam:'#ffb347',dust:'#ffb347'},
  3:{key:'3',top:'#d3cdea',side:'#7d75b5',dust:'#c9a7ff'},
  ice:{key:'ice',top:'#dcf8ff',side:'#6fb4dc',rim:'#9fe8ff',dust:'#dcf8ff'},
  pane:{key:'pane',top:'#f4f2ff',side:'#8f86c9',mid:'#d4cdf4',dark:'#a99fe0',dust:'#e6e0ff'},
  od:{key:'od',top:'#9aa0bc',side:'#4a4e66',dust:'#c8cce0'},
  def:{key:'def',top:'#ffbe78',side:'#d06a3a',dust:'#ffe0b0'}};
const palKey=(k,land)=>k==='ice'?'ice':k==='pane'?'pane':BLKPAL[land]?String(land):'def';
/* forts: hand-made set pieces, 4 per land (Bumper Works' come from lane P in the same format). b rows are [kind, x, y, angle deg];
   arena units, every block inside y 140-560. el: built round the wave's first elite (needs an elite wave; c = its centre);
   fixed: never mirrored. The placer may mirror a fort left/right and shift it to fit around the comet, hazards and bumpers. */
const FORTS={
  firstWall:{land:0,fixed:1,b:[['brick',100,385],['brick',127,385],['brick',154,385],['brick',181,385],['brick',208,385],['brick',235,385],['tower',156,343]]},
  gatehouse:{land:0,b:[['brick',67.5,320],['slab',107,320],['slab',159,320],['slab',241,320],['slab',293,320],['brick',332.5,320],['tower',170,285],['tower',236,248],['brick',120,286],['brick',280,286]]},
  ringFort:{land:0,el:1,c:[200,255],b:[0,1,2,3,4,5,6,7,8,9].map(i=>['brick',Math.round((200+Math.cos(i*Math.PI/5)*48)*10)/10,Math.round((255+Math.sin(i*Math.PI/5)*48)*10)/10]).concat([['tower',112,330],['tower',290,296]])},
  dominoes:{land:0,b:[['tower',95,290],['tower',155,290],['tower',215,290],['tower',275,290],['brick',125,334],['brick',185,334],['brick',245,334],['brick',305,334],['slab',335,290]]},
  iceRink:{land:1,b:[['tower',86,300],['ice',122.5,300],['ice',153.5,300],['ice',184.5,300],['ice',215.5,300],['ice',246.5,300],['ice',277.5,300],['tower',314,300]]},
  snowbank:{land:1,b:[['slab',96,330],['slab',150,330],['slab',204,330],['slab',258,330],['brick',306,330],['brick',123,305],['brick',177,305],['brick',231,305],['brick',285,305],['ice',150,262],['ice',270,228]]},
  iceSquare:{land:1,b:[['ice',156,236],['ice',200,236],['ice',244,236],['ice',156,280],['tower',200,280],['ice',244,280],['ice',156,324],['ice',200,324],['ice',244,324]]},
  frostKeep:{land:1,el:1,c:[200,262],b:[['slab',200,214],['slab',200,310],['brick',152,236],['brick',152,262],['brick',152,288],['brick',248,236],['brick',248,262],['brick',248,288],['tower',118,330],['tower',286,296],['ice',200,356]]},
  emberKiln:{land:2,b:[['tower',200,280],['basalt',200,234],['basalt',240,257],['basalt',240,303],['basalt',200,326],['basalt',160,303],['basalt',160,257],['brick',112,350],['brick',288,322]]},
  basaltWall:{land:2,b:[['brick',97,330],['brick',124,330],['basalt',151,330],['brick',178,330],['brick',205,330],['basalt',232,330],['brick',259,330],['brick',286,330],['tower',138,290],['tower',254,256],['basalt',192,290]]},
  forgeRows:{land:2,b:[['slab',110,250],['basalt',160,250],['slab',210,250],['basalt',260,250],['slab',310,250],['brick',90,330],['basalt',135,330],['brick',180,330],['tower',225,330],['brick',270,330],['basalt',315,330]]},
  twinKilns:{land:2,el:1,c:[200,250],b:[['tower',120,310],['basalt',120,268],['basalt',84,328],['basalt',156,328],['tower',280,262],['basalt',280,220],['basalt',244,280],['basalt',316,280],['slab',200,200],['brick',168,250],['slab',214,300]]},
  glassMaze:{land:3,b:[['pane',160,240,45],['pane',240,240,135],['pane',160,320,135],['pane',240,320,45],['tower',200,280],['brick',110,280],['brick',290,250]]},
  paneFan:{land:3,b:[['pane',90,300,90],['pane',140,286,135],['pane',200,276,0],['pane',260,286,45],['pane',310,270,90],['brick',150,334],['brick',200,334],['brick',250,334],['tower',200,236]]},
  lavenderKeep:{land:3,el:1,c:[200,270],b:[['slab',174,218],['slab',226,218],['slab',174,322],['slab',226,322],['brick',140,244],['brick',140,296],['brick',260,244],['brick',260,296],['pane',200,182,0],['tower',110,350],['tower',300,316]]},
  prismGate:{land:3,b:[['slab',78,316],['brick',117,316],['tower',150,304],['pane',190,318,90],['pane',230,300,135],['brick',262,326],['slab',314,326],['tower',290,268],['pane',214,248,45]]}};
const FIRST_FORT='firstWall';
/* drop a: wave 1 always (the First Wall in a player's first 3 runs), waves 2-9 at 70%, waves 11+ at 50% */
const W_P1=.7,W_P2=.5,W_FIRSTN=3;
/* chunks: launch speed, cone, lift, gravity, floor bounce, slide friction; BONK; caps */
const CH_V0=140,CH_V1=260,CH_CONE=50*Math.PI/180,CH_VZ0=160,CH_VZ1=320,CH_G=900,CH_REST=.35,CH_FR=4,CH_BZ=8,CH_BONK=.2,CH_U=10;
const DEB_MOV=64,DEB_RST=48,DEB_MOVL=24,DEB_RSTL=24,DEB_LIE=2.5;/* rubble lies 2.5 s, then fades (it must never read as a pickup) */
/* towers: fall time, capsule (110 x 28 from the base), damage, knockback */
const TP_T=.35,TP_LIE=.3,TP_LEN=110,TP_W=28,TP_DMG=3,TP_KB=500;
/* ice: slide speed share, friction 1/s, hit damage */
const ICE_K=.6,ICE_FR=1.6,ICE_DMG=1.5;
const PANE_SH=6,PANE_DMG=.25;
/* LEVELED!: slow motion and score; the named stamps' score (kept in R.wsc for the run score, see LANE-W.md) */
const LV_SLOW=.4,SC_BONK=5,SC_TOP=20,SC_CURL=60,SC_WRECK=50,SC_DEMO=150,SC_LV=400;

/* ---------- module state (cleared on 'reset') ---------- */
const DEB=[],FALL=[];          // flying / resting chunks; toppling and lying towers
let FORT=null;                  // the wave's fort: {n, alive, flB, spd0, done, cx, cy, el, elDone, w}
let FL={n:0,wreck:0,demo:0};    // the hero's current flight: blocks broken while it is fast
let wTag=0,rubT=[],bonkT=-9;
let enCause=0;                  // 1 while an enemy's orb or laser (or what it set off: a falling tower, a sliding ice block) breaks blocks
let blkUid=0;

/* ---------- small maths ---------- */
/* speed share a block takes from a comet moving at sp (PLAN-2.0 3: c0 at full speed .. c1 near blaze) */
function blkCost(k,sp){const K0=BLKK[k]||BLKK.brick,vm=S.vmax,th=vm*S.blazeFrac,f=vm>th?clamp((vm-sp)/(vm-th),0,1):1;return K0.c0+(K0.c1-K0.c0)*f}
const bRad=b=>b.k==='tower'?b.r:Math.hypot(b.w,b.h)/2;
/* the point of block b closest to (x,y): {px,py,d,nx,ny}; inside the block d is negative and n points out of the nearest face */
function blkNear(b,x,y){
  if(b.k==='tower'){const dx=x-b.x,dy=y-b.y,q=Math.hypot(dx,dy)||.01,nx=dx/q,ny=dy/q;return{px:b.x+nx*b.r,py:b.y+ny*b.r,d:q-b.r,nx,ny}}
  const co=Math.cos(b.a||0),si=Math.sin(b.a||0),dx=x-b.x,dy=y-b.y,lx=dx*co+dy*si,ly=-dx*si+dy*co,hw=b.w/2,hh=b.h/2;
  let qx=clamp(lx,-hw,hw),qy=clamp(ly,-hh,hh),nx,ny,d;
  if(qx===lx&&qy===ly){/* inside: out through the nearest face */
    const ex=hw-Math.abs(lx),ey=hh-Math.abs(ly);
    if(ex<ey){qx=lx<0?-hw:hw;nx=lx<0?-1:1;ny=0;d=-ex}else{qy=ly<0?-hh:hh;nx=0;ny=ly<0?-1:1;d=-ey}}
  else{const ox=lx-qx,oy=ly-qy,q=Math.hypot(ox,oy)||.01;nx=ox/q;ny=oy/q;d=q}
  return{px:b.x+qx*co-qy*si,py:b.y+qx*si+qy*co,d,nx:nx*co-ny*si,ny:nx*si+ny*co}}
/* distance along a ray (x,y)+(dx,dy)t to block b, or -1 */
function blkRay(b,x,y,dx,dy){
  if(b.k==='tower'){const ox=x-b.x,oy=y-b.y,p=ox*dx+oy*dy,c=ox*ox+oy*oy-b.r*b.r,D=p*p-c;if(D<0)return -1;const t=-p-Math.sqrt(D);return t>=0?t:c<0?0:-1}
  const co=Math.cos(b.a||0),si=Math.sin(b.a||0),ox=x-b.x,oy=y-b.y,lx=ox*co+oy*si,ly=-ox*si+oy*co,ux=dx*co+dy*si,uy=-dx*si+dy*co,hw=b.w/2,hh=b.h/2;
  let t0=-1e9,t1=1e9;
  for(const [o,u,h] of [[lx,ux,hw],[ly,uy,hh]]){if(Math.abs(u)<1e-9){if(o<-h||o>h)return -1;continue}let a=(-h-o)/u,c=(h-o)/u;if(a>c){const s=a;a=c;c=s}t0=Math.max(t0,a);t1=Math.min(t1,c);if(t0>t1)return -1}
  return t1<0?-1:Math.max(0,t0)}
const segD=(px,py,ax,ay,bx,by)=>segDist(px,py,ax,ay,bx,by);

/* ---------- the blocks interface (FOUNDATION-A 6) ---------- */
/* add a block; o = {od, a (deg for panes), hp, pk, fid, ...} overrides. Returns the entry */
function blkAdd(k,x,y,o){const K0=BLKK[k]||BLKK.brick;
  const b={k,x,y,w:K0.w||26,h:K0.h||26,r:K0.r||15,a:0,hp:K0.hp,crack:0,od:0,vx:0,vy:0,z:0,t:0,f:0,pk:'def',fid:0,oh:0,lh:{},uid:++blkUid,wob:0,dl:0,ai:0,hitE:null,ck:0};
  if(o)Object.assign(b,o);
  if(!(o&&o.pk!=null))b.pk=o&&o.od?'od':typeof R==='object'&&R?palKey(k,Math.max(0,R.biome|0)):palKey(k,0);
  if(k==='pane'){const ad=((Math.round(((o&&o.deg)||0)/45)%4)+4)%4;b.ai=ad;b.a=ad*Math.PI/4}
  BLK.push(b);return b}
/* a burst of n chunks at x,y in palette pal (a BLKPAL row or key) at a size scale; ux,uy (optional) the hit direction, sp the
   comet speed share (0..1). Game logic only: every rnd() of a chunk is drawn here, never in drawing. Returns the count made */
function debrisBurst(x,y,n,pal,scale,ux,uy,sp){
  const pk=typeof pal==='string'?pal:pal&&pal.key||'def',lo=lowFx(),capM=lo?DEB_MOVL:DEB_MOV,dir=ux!=null&&(ux||uy);
  const base=dir?Math.atan2(uy,ux):0,k=sp==null?1:clamp(.7+.5*sp,.6,1.2);let made=0;
  for(let i=0;i<n;i++){
    let mv=0;for(const d of DEB)if(!d.rest)mv++;
    if(mv>=capM){const j=DEB.findIndex(d=>!d.rest);if(j>=0)DEB.splice(j,1)}
    const a=dir?base+rr(-CH_CONE,CH_CONE):rnd()*TAU,v=rr(CH_V0,CH_V1)*k;
    DEB.push({x:x+rr(-6,6),y:y+rr(-6,6),z:rr(2,8),vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:rr(CH_VZ0,CH_VZ1)*(.8+.2*k),f:ri(0,15),vf:rr(-18,18),s:ri(0,3),pk,sc:(scale||1)*rr(.85,1.12),b:0,rest:0,fd:0,hit:null,t:0,rt:0});
    made++}
  return made}

/* ---------- breaking ---------- */
const flying=()=>!!(hero&&hero.blaze&&WV&&R);
/* damage from the wreckage (a falling tower, a sliding ice block, a chunk). It is a normal enemy kill (XP, gold, STORM), but
   the comet did not make it, so it never steps the comet's chain or its focus charges (balance: PLAN-2.0 10 read the max
   profile easier while wreck kills fed the chain; blocks pay no chain, and now neither does what they knock down) */
/* h.wbz keeps the comet's real speed state for explode() (game.js): the kill's own hostile blast (Chain Reaction, a Volatile elite) runs inside this call
   and must not take a fast comet for a slow one */
function wDmg(e,amt,src){if(!hero)return dmgEnemy(e,amt,false,null,src);const h=hero,bz=h.blaze,w0=h.wbz;h.wbz=bz||w0;h.blaze=false;try{return dmgEnemy(e,amt,false,null,src)}finally{h.blaze=bz;h.wbz=w0}}
/* the stamps' points count only when the run score reads R.wsc (ui.js runScore, the integrator's line); until then no '+N' is
   shown, so the player is never shown points that do not count */
let wscQ=-1;
function wscOn(){if(wscQ>=0)return wscQ===1;if(typeof runScore!=='function'||!R)return false;const w0=R.wsc;let a=0,b=0;try{R.wsc=0;a=runScore();R.wsc=1e6;b=runScore()}catch(e){a=b=0}R.wsc=w0;wscQ=b>a?1:0;return wscQ===1}
const ptsSub=n=>wscOn()?'+'+n:null;
function stamp(x,y,s,col,size,pts,sub){
  if(!R)return;R.wsc=(R.wsc|0)+pts;if(sub&&!wscOn())sub=null;txt(x,y,s,col,size,.95);if(sub&&TX.length<70)TX.push({x,y:y+size*.95,s:sub,col:'#fff6c0',size:11,t:0,life:.8,vy:-40});
  RING.push({x,y:y+size*.6,r0:6,r1:30+size,t:0,life:.26,col,w:3})}
/* the block is gone: chunks, counters, flight stamps, LEVELED!. ux,uy: the direction it was hit from (for the chunks), sp the
   hitter's speed share; why: 'hit' | 'orb' | 'laser' | 'fall' | 'ice' | 'blast' | 'clear' */
function blkGone(b,ux,uy,sp,why){
  if(b.dead)return;b.dead=1;
  const P=BLKPAL[b.pk]||BLKPAL.def,K0=BLKK[b.k]||BLKK.brick,sz=b.k==='slab'?1.15:b.k==='pane'?.8:1;
  const nD=debrisBurst(b.x,b.y,why==='clear'?2:K0.ch,P,sz,ux,uy,sp);
  if(b.rb)for(let i=DEB.length-nD;i<DEB.length;i++)if(DEB[i])DEB[i].nb=1;/* a block a Bricklayer put back: its chunks never BONK (no free kills) */
  if(why==='clear')return;
  sfx('brick',{pitch:b.k==='slab'?.8:b.k==='pane'?1.5:b.k==='ice'?1.25:1,vol:.8});
  if(!lowFx())burst(b.x,b.y,P.dust||'#ffffff',4,150);
  if(b.k==='basalt'){addFire(b.x,b.y,true);RING.push({x:b.x,y:b.y,r0:8,r1:40,t:0,life:.3,col:'#ffb347',w:5});sfx('vent',{vol:.35})}
  if(b.k==='pane'){const o=Math.atan2(uy||-1,ux||0);for(let i=0;i<PANE_SH;i++){const a=o+(i-(PANE_SH-1)/2)*.5;SHD.push({x:b.x,y:b.y,vx:Math.cos(a)*520,vy:Math.sin(a)*520,life:.45,dmg:S.power*PANE_DMG,hits:0,hit:new Set()})}sfx('shard',{vol:.45})}
  brkCount(b,why);if(!b.od)shake(b.k==='slab'?2.4:1.6)}
/* a non-OVERDRIVE block is gone (broken or toppled): run and lifetime counts, the fort, the flight's WRECK / DEMOLITION and
   LEVELED! (only breaks made while the hero comet is fast count for the flight) */
function brkCount(b,why){
  if(b.od||!R)return;if(!b.rb){R.blkN=(R.blkN|0)+1;G.tot.blk=(G.tot.blk|0)+1}
  /* only breaks the comet made (directly, or by what it set falling or sliding, or a Super's blast) count for its flight: never
     an enemy's orb or laser, even while the comet happens to be fast */
  const fly=flying()&&!enCause&&why!=='orb'&&why!=='laser';
  const fb=FORT&&b.fid===FORT.id;
  if(fb){FORT.alive--;if(fly)FORT.flB++}
  if(fly){if(!b.rb)FL.n++;/* a block a Bricklayer put back (mason.js, b.rb) counts for the fort, not for the flight's stamps */
    if(FL.n>=10&&!FL.demo){FL.demo=1;stamp(hero.x,hero.y-48,T('DEMOLITION'),'#ff8a3c',19,SC_DEMO,ptsSub(SC_DEMO));sfx('bigkill',{size:.7});haptic(30)}
    else if(FL.n>=5&&!FL.wreck){FL.wreck=1;stamp(hero.x,hero.y-44,T('WRECK'),'#ffd030',17,SC_WRECK,ptsSub(SC_WRECK));sfx('tally',{pitch:1.2,vol:.6});haptic(20)}
    if(fb&&FORT.alive<=0&&!FORT.done&&FORT.flB>=FORT.n)leveled()}
  if(fb&&FORT.alive<=0)FORT.done=1}
/* LEVELED!: every block of the fort broke in one flight. Speed back to what it was at the first block (never above), 0.4 s at
   x0.3 (the killcam), the banner, the clear banner's tag. Feel and score only */
function leveled(){const F=FORT;F.done=1;F.lv=1;R.lvlN=(R.lvlN|0)+1;G.tot.lvl=(G.tot.lvl|0)+1;R.wsc=(R.wsc|0)+SC_LV;
  const sp=Math.hypot(hero.vx,hero.vy);if(F.spd0>0&&sp>1&&sp<F.spd0){hero.vx*=F.spd0/sp;hero.vy*=F.spd0/sp}
  killcam=Math.max(killcam,LV_SLOW);if(!kcZ)kcZ={x:F.cx,y:F.cy};
  banner={t:0,life:1.8,txt:T('LEVELED!'),sub:ptsSub(SC_LV),col:'#ffd030'};
  flash('255,208,48',.16);shake(6);haptic(45);sfx('leveled');
  RING.push({x:F.cx,y:F.cy,r0:20,r1:170,t:0,life:.5,col:'#ffd030',w:8},{x:F.cx,y:F.cy,r0:10,r1:110,t:0,life:.4,col:'#fff6c0',w:4});
  burst(F.cx,F.cy,'#ffd030',16,320)}
/* one hit on block b from direction (ux,uy) (unit) by something at speed share sp. Returns 'break' | 'crack' | 'push' | 'topple' */
function blkHit(b,ux,uy,sp,why,spd){
  b.wob=.16;
  if(b.k==='tower'){topple(b,ux,uy,why);return'topple'}
  if(b.k==='ice'){if(!(b.f&1)&&why!=='orb'&&why!=='laser'){slideIce(b,ux,uy,spd||300);return'push'}blkGone(b,ux,uy,sp,why);return'break'}
  b.hp--;if(b.hp>0){b.crack=Math.min(2,b.crack+1);sfx('brick',{pitch:.7,vol:.55});sparks(b.x,b.y,(BLKPAL[b.pk]||BLKPAL.def).dust||'#ffffff',4,150);return'crack'}
  blkGone(b,ux,uy,sp,why);return'break'}
/* break block b outright (lane S Titan's crater, lane B): towers topple along (ux,uy), ice shatters */
function blkBreak(b,ux,uy){if(!b||b.dead)return;if(b.k==='tower'){topple(b,ux||0,uy||-1,'blast');return}blkGone(b,ux||0,uy||-1,1,'blast')}
/* break every block within r of (x,y), towers falling outward. Returns the count */
function blkBlast(x,y,r){let n=0;for(const b of BLK){if(b.dead||b.fall)continue;const q=blkNear(b,x,y);if(q.d<r){const dx=b.x-x,dy=b.y-y,L=Math.hypot(dx,dy)||1;blkBreak(b,dx/L,dy/L);n++}}blkSweep();return n}
function blkSweep(){filterInPlace(BLK,b=>!b.dead&&!b.fall)}

/* ---------- towers ---------- */
/* tower b falls along (ux,uy): 0.35 s, then a 110 x 28 capsule from its base crushes what is under it (3 x power, bosses 1x,
   500/mass knockback), topples the towers it lands on (one TOPPLE chain), breaks bricks and slabs, sets ice sliding; it lies
   for a moment and breaks into 6 chunks */
function topple(b,ux,uy,why,chain){
  if(b.dead||b.fall)return;const L=Math.hypot(ux,uy)||1;ux/=L;uy/=L;if(!ux&&!uy)uy=-1;
  b.fall=1;b.dead=1;
  const ch=chain||{kills:0,live:0,n:0,x:b.x,y:b.y,en:enCause||why==='orb'||why==='laser'?1:0};ch.live++;ch.n++;
  FALL.push({x:b.x,y:b.y,ux,uy,a:Math.atan2(uy,ux),t:0,pk:b.pk,od:b.od,ch,hit:0});
  sfx('topple',{pitch:.9+.1*Math.min(3,ch.n),vol:.8});shake(2);
  brkCount(b,why)}
function towerLand(f){
  const ax=f.x,ay=f.y,bx=f.x+f.ux*(TP_LEN-TP_W),by=f.y+f.uy*(TP_LEN-TP_W),rad=TP_W/2,mx=(ax+bx)/2,my=(ay+by)/2;
  f.hit=1;const P=BLKPAL[f.pk]||BLKPAL.def;
  sfx('blkThud',{vol:.9});shake(5);haptic(25);
  RING.push({x:mx,y:my,r0:24,r1:78,t:0,life:.32,col:P.dust||'#ffe0b0',w:6});
  if(!lowFx())for(let i=0;i<3;i++){const q=i/2;burst(lerp(ax,bx,q),lerp(ay,by,q),P.dust||'#ffffff',4,170)}
  const en0=enCause;enCause=f.ch.en|0;
  if(!f.od)for(const e of E){if(e.dead||e.spawnT>0)continue;const q=segD(e.x,e.y,ax,ay,bx,by);if(q>=rad+e.r)continue;
    const k=wDmg(e,S.power*(e.boss?1:TP_DMG),'topple');
    if(k){f.ch.kills++}
    else if(!e.boss){/* thrown out sideways from the column and along its fall */
      const t=clamp(((e.x-ax)*f.ux+(e.y-ay)*f.uy)/(TP_LEN-TP_W),0,1),px=lerp(ax,bx,t),py=lerp(ay,by,t);let nx=e.x-px,ny=e.y-py;const L=Math.hypot(nx,ny);
      if(L>.5){nx/=L;ny/=L}else{nx=-f.uy;ny=f.ux}
      e.kx+=(nx*.8+f.ux*.6)*TP_KB/e.mass;e.ky+=(ny*.8+f.uy*.6)*TP_KB/e.mass;e.stun=Math.max(e.stun,.4)}}
  for(const b of BLK){if(b.dead||b.fall)continue;const n=nearSeg(b,ax,ay,bx,by);if(n>rad)continue;
    if(b.k==='tower')topple(b,f.ux,f.uy,'fall',f.ch);else blkHit(b,f.ux,f.uy,.8,'fall',320)}
  enCause=en0;blkSweep()}
/* distance from block b to the segment a-b (by its footprint) */
function nearSeg(b,ax,ay,bx,by){let best=1e9;for(let i=0;i<=6;i++){const t=i/6,x=lerp(ax,bx,t),y=lerp(ay,by,t),q=blkNear(b,x,y);if(q.d<best)best=q.d}return best}
function towerEnd(f){
  const ax=f.x,ay=f.y,bx=f.x+f.ux*(TP_LEN-TP_W),by=f.y+f.uy*(TP_LEN-TP_W),P=BLKPAL[f.pk]||BLKPAL.def;
  for(let i=0;i<6;i++){const q=(i+.5)/6;debrisBurst(lerp(ax,bx,q),lerp(ay,by,q),1,P,1.05,f.ux,f.uy,.4)}
  sfx('rubble',{vol:.6});const c=f.ch;c.live--;
  if(c.live<=0&&c.kills>=2&&!f.od&&!c.en){stamp((ax+bx)/2,(ay+by)/2-26,T('TOPPLE x{0}',c.kills),'#ff9e0a',16+Math.min(4,c.kills),SC_TOP*c.kills,ptsSub(SC_TOP*c.kills));haptic(25)}}

/* ---------- ice ---------- */
function slideIce(b,ux,uy,spd){b.f|=1;b.en=enCause?1:0;const v=Math.max(120,spd*ICE_K);b.vx=ux*v;b.vy=uy*v;b.hitE=new Set();b.ck=0;sfx('iceSlide',{vol:.7})}
function iceStep(b,dt){const en0=enCause;enCause=b.en|0;try{iceStep0(b,dt)}finally{enCause=en0}}
function iceStep0(b,dt){
  const g=Math.exp(-ICE_FR*dt);b.vx*=g;b.vy*=g;const sp=Math.hypot(b.vx,b.vy);if(sp<14){b.vx=b.vy=0;curlEnd(b);return}
  b.x+=b.vx*dt;b.y+=b.vy*dt;const ux=b.vx/sp,uy=b.vy/sp,hw=b.w/2;
  if(b.x<hw||b.x>AW-hw||b.y<hw||b.y>AH-hw){b.x=clamp(b.x,hw,AW-hw);b.y=clamp(b.y,hw,AH-hw);curlEnd(b);blkGone(b,-ux,-uy,.6,'ice');return}
  if(rnd()<dt*18&&PT.length<PTMAX)PT.push({x:b.x-ux*hw,y:b.y-uy*hw,vx:-ux*40+rr(-30,30),vy:-uy*40+rr(-30,30),life:.35,max:.35,col:'#dcf8ff',sz:rr(1.5,3),k:1,drag:3});
  for(const e of E){if(e.dead||e.spawnT>0||b.hitE.has(e))continue;const q=blkNear(b,e.x,e.y);if(q.d>=e.r)continue;b.hitE.add(e);
    const k=wDmg(e,S.power*(e.boss?ICE_DMG*.5:ICE_DMG),'curl');if(k&&++b.ck===3)curlStamp(b);else if(!e.boss){e.kx+=ux*420/e.mass;e.ky+=uy*420/e.mass;e.stun=Math.max(e.stun,.3)}
    sfx('bonk',{pitch:.8,vol:.5})}
  for(const o of BLK){if(o===b||o.dead||o.fall)continue;const q=blkNear(o,b.x+ux*hw,b.y+uy*hw);if(q.d>2)continue;
    /* Newton's cradle: the mover shatters and passes its speed on */
    curlEnd(b);blkGone(b,ux,uy,.6,'ice');
    if(o.k==='ice'&&!(o.f&1))slideIce(o,ux,uy,sp/ICE_K);else blkHit(o,ux,uy,.6,'ice',sp);return}}
/* CURLING: the third kill of one sliding block, once per block */
function curlStamp(b){if(b.cd||b.en)return;b.cd=1;stamp(b.x,b.y-30,T('CURLING'),'#9fe8ff',17,SC_CURL,ptsSub(SC_CURL));haptic(25)}
function curlEnd(b){b.ck=0}

/* ---------- comet, enemies, orbs, lasers (called from game.js while BLK has entries) ---------- */
const firstRun=()=>!!R&&(G.tot.runs|0)<=1&&!R.daily&&!R.rush;
/* comet c against the blocks: a fast comet (or, in a player's first run, any comet against bricks and towers) breaks, cracks,
   topples or sets sliding and pays the speed cost; a slow one reflects (restitution .85). Blocks pay no chain */
function blocks(c){
  let gone=false;
  for(let i=0;i<BLK.length;i++){const b=BLK[i];if(b.dead||b.fall)continue;
    const R0=bRad(b);if(Math.abs(c.x-b.x)>R0+c.r||Math.abs(c.y-b.y)>R0+c.r)continue;
    const q=blkNear(b,c.x,c.y);if(q.d>=c.r)continue;
    const nx=q.nx,ny=q.ny,vn=c.vx*nx+c.vy*ny,sp=Math.hypot(c.vx,c.vy);
    const out=()=>{c.x=q.px+nx*(c.r+.5);c.y=q.py+ny*(c.r+.5)};
    if(gT-(b.lh[c.id]||-9)<.07||vn>=0){out();continue}/* just hit it, moving away or resting against it (a sliding ice block): only separate */
    b.lh[c.id]=gT;
    const fast=c.blaze||(firstRun()&&(b.k==='brick'||b.k==='tower'));
    if(!fast){out();if(vn<0){c.vx-=2*vn*nx;c.vy-=2*vn*ny}c.vx*=.85;c.vy*=.85;if(sp>40){sfx('brick',{pitch:1.6,vol:.3});b.wob=.1}continue}
    const ux=sp>1?c.vx/sp:-nx,uy=sp>1?c.vy/sp:-ny,cost=blkCost(b.k,sp),keep=1-cost;
    if(!c.ghost&&FORT&&b.fid===FORT.id&&hero.blaze&&!(FORT.spd0>0))FORT.spd0=sp;
    const res=blkHit(b,ux,uy,clamp(sp/S.vmax,0,1.2),'hit',sp);
    if(!c.ghost){const hm=res==='break'||res==='topple'?14:8;haptic(FSH.claim('heftHap',c,hm)||hm);FSH.emit('heft','blk',c,0)}/* hero weight (heft.js) */
    if(res==='break'||res==='topple'){c.vx*=keep;c.vy*=keep;gone=true;if(!c.ghost)hitstop=Math.max(hitstop,res==='topple'?.03:.012)}
    else{out();if(vn<0){c.vx-=2*vn*nx;c.vy-=2*vn*ny}c.vx*=keep;c.vy*=keep}}
  if(gone)blkSweep()}
/* push enemy e out of the blocks */
function blkPush(e){for(const b of BLK){if(b.dead||b.fall)continue;const R0=bRad(b);if(Math.abs(e.x-b.x)>R0+e.r||Math.abs(e.y-b.y)>R0+e.r)continue;
  const q=blkNear(b,e.x,e.y);if(q.d<e.r){e.x=q.px+q.nx*(e.r+.1);e.y=q.py+q.ny*(e.r+.1)}}}
/* enemy orb b against the blocks: a brick or a slab breaks on 1 orb, a tower takes 3 (it falls the way the orb flew); the orb
   dies. Dark orbs and OVERDRIVE blocks pass through */
function blkOrb(o){if(o.dark)return false;for(const b of BLK){if(b.dead||b.fall||b.od)continue;const R0=bRad(b)+o.r;if(Math.abs(o.x-b.x)>R0||Math.abs(o.y-b.y)>R0)continue;
  const q=blkNear(b,o.x,o.y);if(q.d>=o.r)continue;
  o.life=0;sparks(o.x,o.y,o.dark?'#c58bff':'#ffd0e0',4,140);b.oh++;b.wob=.12;
  const need=(BLKK[b.k]||BLKK.brick).orb,sp=Math.hypot(o.vx,o.vy)||1;
  if(b.oh>=need){enCause=1;if(b.k==='tower')topple(b,o.vx/sp,o.vy/sp,'orb');else blkGone(b,o.vx/sp,o.vy/sp,.5,'orb');enCause=0;blkSweep()}
  else{b.crack=Math.min(2,Math.max(b.crack,Math.ceil(2*b.oh/need)));sfx('brick',{pitch:.75,vol:.35})}
  return true}
  return false}
/* laser l against the blocks: it stops at the first block (l.len shortened from its own length l.len0) and cracks it every
   0.5 s it touches it. OVERDRIVE blocks let lasers through */
function blkClip(l){if(l.len0==null)l.len0=l.len;const dx=Math.cos(l.a),dy=Math.sin(l.a);let best=l.len0,hb=null;
  for(const b of BLK){if(b.dead||b.fall||b.od)continue;const t=blkRay(b,l.x,l.y,dx,dy);if(t>=0&&t<best){best=t;hb=b}}
  l.len=best;
  if(hb&&l.fired){if(hb.lz==null||gT-hb.lz>1)hb.lz=gT;else if(gT-hb.lz>=.5){hb.lz=gT;sparks(l.x+dx*best,l.y+dy*best,'#ffd0e0',5,160);enCause=1;blkHit(hb,dx,dy,.5,'laser',0);enCause=0;blkSweep()}}}

/* ---------- building a fort (hook 'arena') ---------- */
function fortOk(w,boss,sp){if(boss||sp||!WV||WV.lap||WV.sp||WV.boss)return false;if(w===1)return true;return rnd()<(w<10?W_P1:W_P2)}
function fortPick(w){const land=Math.max(0,R.biome|0)%4;
  if(w===1&&(G.tot.runs|0)<=W_FIRSTN)return[FIRST_FORT];
  const el=WV.eliteAt&&WV.eliteAt.length>0;
  const ids=Object.keys(FORTS).filter(id=>FORTS[id].land===land&&(!FORTS[id].el||el)&&!(id===FIRST_FORT&&w===1));
  return shuffle(ids)}
/* place fort id: try mirror and shifts, keep the placement that drops the fewest blocks (a block too near a hazard, a pulled
   pickup or within 60 u of a bumper is dropped); the live comet is pushed out of the footprint, never built over */
function buildFort(id,w){
  const F=FORTS[id];if(!F)return null;const land=Math.max(0,R.biome|0);
  const m0=F.fixed?0:rnd()<.5?1:0,DY=[0,-30,30,-60,60,-90,90,-120,120,-150,150,-180,180],DX=[0,-40,40,-80,80];
  let best=null;
  for(let mi=0;mi<(F.fixed?1:2);mi++){const m=mi?1-m0:m0;
    for(const dy of DY)for(const dx of DX){
      const rows=[];let drop=0,heroHit=0,bad=0;
      for(const r of F.b){const k=r[0],K0=BLKK[k];let x=(m?AW-r[1]:r[1])+dx,y=r[2]+dy;let deg=r[3]||0;if(m&&k==='pane')deg=180-deg;
        const br=K0.r||Math.hypot(K0.w,K0.h)/2;
        if(y<140||y>560||x<br+4||x>AW-br-4){bad=1;break}
        let ok=true;
        for(const o of OBS)if(Math.hypot(o.x-x,o.y-y)<o.r+br+60){ok=false;break}
        if(ok)for(const h of HAZ)if(Math.hypot(h.x-x,h.y-y)<h.r+br+6){ok=false;break}
        if(ok)for(const p of PK)if(Math.hypot(p.x-x,p.y-y)<br+12){ok=false;break}
        if(!ok){drop++;continue}
        if(hero&&Math.hypot(hero.x-x,hero.y-y)<hero.r+br+30)heroHit++;
        rows.push([k,x,y,deg])}
      if(bad)continue;
      let cx0=null;if(F.c){cx0=[(m?AW-F.c[0]:F.c[0])+dx,F.c[1]+dy];if(hero&&Math.hypot(hero.x-cx0[0],hero.y-cx0[1])<70)heroHit+=2}
      const sc=drop*10+heroHit+Math.abs(dy)/300+Math.abs(dx)/400;
      if(!best||sc<best.sc)best={sc,rows,drop,m,dx,dy,cx0};
      if(sc<.01)break}
    if(best&&best.sc<.01)break}
  if(!best||best.rows.length<4||best.drop>best.rows.length/2)return null;
  const fid=(FORT?FORT.id:0)+1;let sx=0,sy=0;
  best.rows.forEach((r,i)=>{blkAdd(r[0],r[1],r[2],{deg:r[3],pk:palKey(r[0],land),fid,dl:.025*i});sx+=r[1];sy+=r[2]});
  BLK.sort((a,b)=>a.y-b.y);
  const n=best.rows.length;
  FORT={id:fid,fort:id,n,alive:n,flB:0,spd0:0,done:0,lv:0,cx:best.cx0?best.cx0[0]:sx/n,cy:best.cx0?best.cx0[1]:sy/n,el:!!best.cx0,elDone:0,w};
  if(hero)heroClear();
  /* the First Wall: its tower stands on the hinted flick's line (from the comet up and a little left); the wave's first group
     opens just past it, on that line, so the first flick's tower lands on them (spawn position only: no extra enemy) */
  if(id===FIRST_FORT&&hero){const t=BLK.find(b=>b.fid===fid&&b.k==='tower');if(t){const dx=t.x-hero.x,dy=t.y-hero.y,L=Math.hypot(dx,dy)||1;FORT.g1={x:t.x,y:t.y,ux:dx/L,uy:dy/L}}}
  return FORT}
/* the live comet sits in (or within 30 u of) a block: move it to the nearest clear spot (between waves, so this is safe) */
function heroClear(){const need=b=>{const q=blkNear(b,hero.x,hero.y);return q.d<hero.r+30};if(!BLK.some(b=>!b.dead&&need(b)))return;
  const x0=hero.x,y0=hero.y;
  for(let r=20;r<=320;r+=12)for(let i=0;i<24;i++){const a=i*TAU/24,x=clamp(x0+Math.cos(a)*r,hero.r+4,AW-hero.r-4),y=clamp(y0+Math.sin(a)*r,hero.r+4,AH-hero.r-4);
    let ok=true;for(const b of BLK){if(b.dead)continue;const q=blkNear(b,x,y);if(q.d<hero.r+30){ok=false;break}}
    if(ok){hero.x=x;hero.y=y;hero.vx=hero.vy=0;hero.trail.length=0;RING.push({x,y,r0:hero.r,r1:hero.r+20,t:0,life:.25,col:'#ffffff',w:3});return}}}

/* ---------- hooks ---------- */
FSH.on('reset',()=>{DEB.length=0;FALL.length=0;FORT=null;FL={n:0,wreck:0,demo:0};wTag=0;rubT=[]});
FSH.on('arena',(w,boss,sp)=>{
  /* the last wave's leftovers crumble and the old rubble fades, whatever the flag (lane B's blocks are its own) */
  if(BLK.length){for(const b of BLK)if(!b.od&&!b.fall){b.dead=1;const n=debrisBurst(b.x,b.y,2,BLKPAL[b.pk]||BLKPAL.def,.9);for(let i=DEB.length-n;i<DEB.length;i++){DEB[i].rt=DEB_LIE-.4;DEB[i].nb=1}}filterInPlace(BLK,b=>!b.dead)}
  for(const d of DEB)if(d.rest&&!d.fd)d.fd=.3;
  FORT=null;FL={n:0,wreck:0,demo:0};wTag=0;
  if(!v2r('wreck')||!R||!fortOk(w,boss,sp))return;
  /* the picked fort first; if it does not fit round this wave's bumpers and hazards, the land's next one */
  const ids=fortPick(w);for(const id of ids)if(buildFort(id,w))return;
  /* forts and bumpers share a wave only when every block keeps 60 u from every bumper: when no fort fits round this wave's
     random bumper layout, the fort takes the wave instead (Rico's, the Pinball twist's and Bumper King's bumpers always stay) */
  if(OBS.length&&!(R.hero==='rico'||dm('pinball')||lv('bumpking'))){const keep=OBS.slice();OBS.length=0;for(const id of ids)if(buildFort(id,w))return;OBS.push(...keep)}});
FSH.on('cleared',v=>{if(FORT&&FORT.lv&&v&&FORT.w===v.w)wTag=1});
FSH.on('update',(wdt,rdt,dt)=>{
  if(!BLK.length&&!DEB.length&&!FALL.length&&!FORT&&!wTag)return;
  if(hero&&!hero.blaze&&(FL.n||FORT&&FORT.flB)){FL={n:0,wreck:0,demo:0};if(FORT){FORT.flB=0;FORT.spd0=0}}
  let gone=false;
  for(const b of BLK){b.t+=wdt;if(b.wob>0)b.wob=Math.max(0,b.wob-dt);if(b.k==='ice'&&(b.vx||b.vy)&&!b.dead){iceStep(b,wdt);if(b.dead)gone=true}}
  if(gone)blkSweep();
  for(const f of FALL){f.t+=wdt;if(!f.hit&&f.t>=TP_T)towerLand(f);if(f.hit&&f.t>=TP_T+TP_LIE&&!f.end){f.end=1;towerEnd(f)}}
  if(FALL.length)filterInPlace(FALL,f=>!f.end);
  if(DEB.length)debStep(wdt);
  /* lasers in their warning see the block too (the line stops at it), and get their length back when the block is gone */
  for(const l of LAS){if(BLK.length){if(!l.fired)blkClip(l)}else if(l.len0!=null)l.len=l.len0}
  if(FORT&&FORT.g1&&WV)firstGroup();
  /* Ring forts: the wave's first elite is built inside */
  if(FORT&&FORT.el&&!FORT.elDone){for(const e of E)if(e.elite&&!e.boss&&!e.dead&&e.spawnT>0){FORT.elDone=1;if(FORT.alive>=FORT.n*.6){e.x=FORT.cx;e.y=FORT.cy}break}}
  if(wTag&&banner&&WV&&WV.phase==='clear'){if(!banner.tag)banner.tag=T('LEVELED!');wTag=0}});

/* the First Wall's wave: the first group to open (enemies still in their portal) is moved onto the hinted line, 40-120 u past
   the tower, two abreast, so it walks down the line into the wall and the toppled tower's 110 u capsule. Once per wave, and
   only while the whole wall stands. No random number is drawn */
function firstGroup(){const g=FORT.g1;let n=0;for(const e of E)if(!e.dead&&e.spawnT>0&&!e.boss&&!e.elite&&e.type!=='golden'&&e.type!=='crawler')n++;if(!n)return;
  FORT.g1=null;if(FORT.alive<FORT.n||WV.w!==1)return;
  let i=0;for(const e of E){if(e.dead||!(e.spawnT>0)||e.boss||e.elite||e.type==='golden')continue;
    if(e.type==='crawler')continue;
    const row=i>>1,side=(i&1)?1:-1,t=40+row*16+(i&1)*8,o=side*(10+(row%2)*4);i++;
    e.x=clamp(g.x+g.ux*t-g.uy*o,e.r+4,AW-e.r-4);e.y=clamp(g.y+g.uy*t+g.ux*o,e.r+4,AH-e.r-4)}}

/* ---------- chunks ---------- */
function debStep(dt){
  const lo=lowFx(),capR=lo?DEB_RSTL:DEB_RST;let nr=0;
  for(const d of DEB){d.t+=dt;
    if(d.fd>0){d.fd-=dt;if(d.fd<=0)d.gone=1;continue}
    if(d.rest){nr++;d.rt+=dt;if(d.rt>DEB_LIE)d.fd=.3;continue}
    d.x+=d.vx*dt;d.y+=d.vy*dt;d.f+=d.vf*dt;
    if(d.x<4){d.x=4;d.vx=Math.abs(d.vx)*.5}else if(d.x>AW-4){d.x=AW-4;d.vx=-Math.abs(d.vx)*.5}
    if(d.y<4){d.y=4;d.vy=Math.abs(d.vy)*.5}else if(d.y>AH-4){d.y=AH-4;d.vy=-Math.abs(d.vy)*.5}
    if(d.z>0||d.vz>0){d.vz-=CH_G*dt;d.z+=d.vz*dt;
      if(d.z<=0){d.z=0;if(!d.b){d.b=1;d.vz=-d.vz*CH_REST;d.vf*=.5;rubble()}else{d.vz=0}}}
    else{const g=Math.exp(-CH_FR*dt);d.vx*=g;d.vy*=g;d.vf*=g;if(d.vx*d.vx+d.vy*d.vy<64){d.rest=1;d.vx=d.vy=0;nr++}}
    if(d.z>CH_BZ&&E.length&&!d.nb){/* a leftover crumbling at a new wave is cleanup: it never BONKs */const rr2=4*d.sc;for(const e of E){if(e.dead||e.spawnT>0)continue;const dx=e.x-d.x,dy=e.y-d.y,rs=e.r+rr2;if(dx>rs||dx<-rs||dy>rs||dy<-rs||dx*dx+dy*dy>=rs*rs)continue;
      if(d.hit&&d.hit.includes(e))continue;(d.hit||(d.hit=[])).push(e);d.vx*=.4;d.vy*=.4;
      const k=wDmg(e,S.power*CH_BONK,'bonk');
      if(k){stamp(e.x,e.y-e.r-14,T('BONK'),'#ffc21a',13,SC_BONK)}
      if(gT-bonkT>.06){bonkT=gT;sfx('bonk',{pitch:.9+.2*((d.f|0)%5)/4,vol:.55})}
      break}}}
  if(nr>capR){let over=nr-capR;for(const d of DEB){if(over<=0)break;if(d.rest&&!d.fd){d.fd=.3;over--}}}
  filterInPlace(DEB,d=>!d.gone)}
/* chunk patter: at most 6 voices in any 0.4 s */
function rubble(){const t=gT;rubT=rubT.filter(x=>t-x<.4);if(rubT.length>=6)return;rubT.push(t);sfx('rubble',{pitch:.85+.3*(rubT.length/6),vol:.45})}

/* ---------- drawing (no randomness: only block fields, chunk fields and gT) ---------- */
const CHS=[[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]],[[-.62,-.3],[.62,-.3],[.62,.3],[-.62,.3]],[[-.56,.42],[.56,.42],[-.06,-.56]],[[-.66,-.14],[.66,-.22],[.56,.2],[-.6,.17]]];
/* a chunk shape s at angle frame f (16 frames, the light baked per frame so it never turns) */
function chunkCell(pk,s,f){const lo=lowFx();return tSpr('wkc|'+pk+'|'+s+'|'+f+(lo?'l':''),20,22,c=>{const P=BLKPAL[pk]||BLKPAL.def,a=f*TAU/16,pts=CHS[s];
  toyBody(c,q=>polyAt(q,0,0,CH_U,a,pts),{r:CH_U*.62,col:P.top,side:P.side,lw:1.5,d:2.2,rim:false,ha:.6,fl:false,y:1.1})})}
/* per-frame lookups without building a key string: chunk cells per palette (and lowFx) in a 64-slot array, rebuilt after an
   atlas flush (TGEN) or a scale change */
const CHC=new Map();let CHQ=0;
function chunkC(pk,s,f){const q=SPZ||SC*DPR,lo=lowFx();if(q!==CHQ){CHQ=q;CHC.clear()}const m=lo?1:0;let a=CHC.get(pk);if(!a){a=[[],[]];CHC.set(pk,a)}
  const A=a[m],i=s*16+f;let c=A[i];if(!c||c.g!==TGEN)c=A[i]=chunkCell(pk,s,f);return c}
/* the cell of a standing block, kept on the block until its crack state, lowFx, the atlas (TGEN) or the scale changes */
function blkCellC(b){const q=SPZ||SC*DPR,lo=lowFx()?1:0,c=b.cel;if(c&&c.g===TGEN&&b.celC===b.crack&&b.celL===lo&&b.celQ===q)return c;
  b.celC=b.crack;b.celL=lo;b.celQ=q;return b.cel=blkCell(b)}
const BCRK=[[[-.62,-.55],[-.28,-.18],[-.42,.04],[-.04,.3],[-.14,.62]],[[.6,.5],[.3,.16],[.44,-.06],[.12,-.24],[.22,-.6]]];
/* the top-face outline of a block kind in its own units (pane turned by ai*45 deg) */
function blkPath(k,ai){const K0=BLKK[k],w=K0.w,h=K0.h;
  if(k==='tower')return c=>{/* an octagonal stone keep top (flat faces up, down, left and right): a tower seen from above, its
      masonry courses drawn on the top. No disc, no ring, no notches (at XL ink they fill and read as a tuft), nothing centred
      (STYLE rule 6) */
    const a=14.6,h=a*Math.tan(Math.PI/8);c.beginPath();
    for(let j=0;j<8;j++){const r=(j+.5)*Math.PI/4,x=Math.cos(r)*Math.hypot(a,h),y=Math.sin(r)*Math.hypot(a,h);if(!j)c.moveTo(x,y);else c.lineTo(x,y)}
    c.closePath()};
  if(k==='ice')return c=>{const x=w/2,y=h/2,q=7;c.beginPath();c.moveTo(-x+q,-y);c.lineTo(x-q,-y);c.lineTo(x,-y+q);c.lineTo(x,y-q);c.lineTo(x-q,y);c.lineTo(-x+q,y);c.lineTo(-x,y-q);c.lineTo(-x,-y+q);c.closePath()};
  if(k==='basalt')return c=>polyAt(c,0,0,14,0,[[-.7,-.86],[.42,-.98],[1,-.36],[.88,.62],[.3,1],[-.66,.9],[-1,.18],[-.98,-.48]]);
  if(k==='pane'){const a=(ai|0)*Math.PI/4;return c=>polyAt(c,0,0,1,a,[[-22,0],[-17,-6],[17,-6],[22,0],[17,6],[-17,6]])}
  return c=>rrectC(c,-w/2,-h/2,w,h,4.5)}
/* a standing block, baked per kind, palette, crack state and pane angle; the top face sits exactly on the block's centre */
/* the contact shadow under a standing block (STYLE 3.5), baked into its cell because blocks never bob: centre and radii */
function blkShad(k){const K0=BLKK[k]||BLKK.brick,R0=k==='tower'?16:Math.max(K0.w,K0.h)/2;
  return k==='tower'?[.1*R0,R0*.55+K0.d*.6,17,8]:k==='pane'?[.1*R0,3+K0.d*.6,18,9]:[.1*R0,K0.h*.5+K0.d*.6,K0.w*.6,K0.h*.36+2]}
const landOfPk=pk=>pk==='ice'?1:pk==='pane'?3:/^[0-9]$/.test(pk)?+pk:Math.max(0,(typeof R==='object'&&R&&R.biome)|0);
function blkCell(b){const k=b.k,K0=BLKK[k]||BLKK.brick,pk=b.pk,cr=b.crack|0,ai=b.ai|0,lo=lowFx(),d=K0.d,lw=K0.lw,sd=blkShad(k),bi=landOfPk(pk)%FLOOR.length;
  const W0=Math.max((k==='tower'?32:k==='pane'?46:K0.w)+2*lw,2*(Math.abs(sd[0])+sd[2]))+6,H0=2*Math.max((k==='tower'?16:k==='pane'?23:K0.h/2)+d+lw,sd[1]+sd[3])+6;
  return tSpr('wkb|'+k+'|'+pk+'|'+cr+'|'+ai+'|'+bi+(lo?'l':''),W0,H0,c=>{const P=BLKPAL[pk]||BLKPAL.def,path=blkPath(k,ai),r=k==='tower'?15:k==='pane'?14:Math.max(K0.w,K0.h)/2;
    {const sh=FLOOR[bi].sh;c.save();c.translate(sd[0],sd[1]);c.scale(1,sd[3]/sd[2]);const g=c.createRadialGradient(0,0,0,0,0,sd[2]);
      g.addColorStop(0,'rgba('+sh+',.34)');g.addColorStop(.6,'rgba('+sh+',.26)');g.addColorStop(1,'rgba('+sh+',0)');c.fillStyle=g;c.beginPath();c.arc(0,0,sd[2],0,TAU);c.fill();c.restore()}
    const top=k==='tower'&&P.ttop||P.top;
    toyBody(c,path,{r,col:top,side:P.side,lw,d,rim:!lo,ha:.7,fl:false,y:d/2,k:k==='pane'?1.2:null});
    c.save();path(c);c.clip();c.lineCap=c.lineJoin='round';
    const hi=toneH(top,.5),lo2=toneS(top,'b');
    if(k==='tower'){/* the masonry courses (a brick bond, as bricks and slabs have), then one off-centre highlight stroke along the lit
      (top-left) faces: never a ring, never a centred mark */
      c.beginPath();c.moveTo(-15,-2.5);c.lineTo(15,-2.5);c.moveTo(-15,5.5);c.lineTo(15,5.5);c.moveTo(-4,-15);c.lineTo(-4,-2.5);c.moveTo(6,-2.5);c.lineTo(6,5.5);c.moveTo(-1,5.5);c.lineTo(-1,15);
      c.strokeStyle=lo2;c.lineWidth=1.6;c.stroke();
      c.beginPath();c.moveTo(-10.4,-5.5);c.lineTo(-10.4,-4.2);c.lineTo(-4.2,-10.4);c.lineTo(-1.5,-10.4);c.strokeStyle=hi;c.lineWidth=1.6;c.stroke()}
    else if(k==='ice'){const x=K0.w/2-4,y=K0.h/2-4,q=5;c.beginPath();c.moveTo(-x+q,-y);c.lineTo(x-q,-y);c.lineTo(x,-y+q);c.lineTo(x,y-q);c.lineTo(x-q,y);c.lineTo(-x+q,y);c.lineTo(-x,y-q);c.lineTo(-x,-y+q);c.closePath();c.strokeStyle=P.rim;c.lineWidth=2;c.stroke()}
    else if(k==='basalt'){c.beginPath();c.moveTo(-9,-6);c.lineTo(-3,-1);c.lineTo(-6,4);c.lineTo(1,9);c.moveTo(-3,-1);c.lineTo(5,-4);c.lineTo(9,2);c.strokeStyle=TC.ink;c.lineWidth=3.4;c.stroke();c.strokeStyle=P.seam||'#ffb347';c.lineWidth=1.7;c.stroke()}
    else if(k==='pane'){const a=ai*Math.PI/4,co=Math.cos(a),si=Math.sin(a),tone=n=>[P.dark,P.mid,P.top][facetTone(n)];
      for(const sd of[-1,1]){c.beginPath();const pts=[[-22,0],[-17,6*sd],[17,6*sd],[22,0]];pts.forEach((p,i)=>{const x=p[0]*co-p[1]*si,y=p[0]*si+p[1]*co;if(i)c.lineTo(x,y);else c.moveTo(x,y)});c.closePath();c.fillStyle=tone(a+sd*Math.PI/2);c.fill()}
      c.beginPath();c.moveTo(-22*co,-22*si);c.lineTo(22*co,22*si);c.strokeStyle=TC.ink;c.lineWidth=1.3;c.stroke();path(c);c.lineWidth=2*K0.lw;c.stroke()}
    else{/* a brick bond on the top (shape first: a brick never reads as a Mote) and the bevel's lit edge */
      const x=K0.w/2-5,y=K0.h/2-5,hw=K0.w/2,hh=K0.h/2;c.beginPath();c.moveTo(-hw,0);c.lineTo(hw,0);
      if(k==='slab'){for(const q of[-.5,0,.5]){c.moveTo(q*hw-hw*.25,-hh);c.lineTo(q*hw-hw*.25,0);c.moveTo(q*hw+hw*.25,0);c.lineTo(q*hw+hw*.25,hh)}}
      else{c.moveTo(-3,-hh);c.lineTo(-3,0);c.moveTo(5,0);c.lineTo(5,hh)}
      c.strokeStyle=lo2;c.lineWidth=1.6;c.stroke();
      c.beginPath();c.moveTo(-x,y);c.lineTo(-x,-y);c.lineTo(x,-y);c.strokeStyle=hi;c.lineWidth=1.5;c.stroke()}
    if(cr>0){const sx=k==='tower'?14:k==='pane'?10:K0.w/2,sy=k==='tower'?14:k==='pane'?5:K0.h/2;c.beginPath();for(let j=0;j<cr;j++){BCRK[j].forEach((p,i)=>{const x=p[0]*sx,y=p[1]*sy;if(i)c.lineTo(x,y);else c.moveTo(x,y)})}
      c.strokeStyle=TC.ink;c.lineWidth=1.6;c.stroke()}
    c.restore()})}
const easeBack=p=>{const s=1.7;p-=1;return 1+p*p*((s+1)*p+s)};
/* prewarm: the first time a block is drawn, its crack states and its palette's 64 chunk frames are baked in the same frame
   as the block itself. Baked lazily at the smash they cost one atlas upload there (measured 60-70 ms on the first First
   Wall smash at 3x); baked here they share the fort's own upload, during the wave banner */
const WARM=new Set();
function blkWarm(b){b.wm=1;const lo=lowFx()?'l':'';
  for(let cr=1;cr<=2;cr++)blkCell({k:b.k,pk:b.pk,crack:cr,ai:b.ai});
  const key=b.pk+lo+'|'+TGEN;if(WARM.has(key))return;WARM.add(key);
  for(let s=0;s<CHS.length;s++)for(let f=0;f<16;f++)chunkC(b.pk,s,f)}
function drawBlocks(){
  if(!BLK.length&&!DEB.length)return;
  for(const b of BLK)if(!b.wm&&!b.dead)blkWarm(b);
  cx.save();cx.setLineDash([]);
  /* resting rubble lies on the floor, under the blocks and the enemies */
  for(const d of DEB){if(!d.rest&&!(d.z<=0&&d.b))continue;const a=d.fd>0?d.fd/.3:1;if(a<=0)continue;cx.globalAlpha=a;tStamp(chunkC(d.pk,d.s,((d.f|0)%16+16)%16),d.x,d.y,d.sc)}
  cx.globalAlpha=1;
  for(const b of BLK){if(b.dead||b.fall)continue;const K0=BLKK[b.k]||BLKK.brick,p=clamp((b.t-b.dl)/.26,0,1);if(p<=0)continue;
    const s=easeBack(p)*(1+.9*(b.wob||0));
    tStamp(blkCellC(b),b.x,b.y,s)}
  cx.restore();cx.globalAlpha=1}
/* toppling and lying towers (live two-tone, STYLE 3.3: the column turns, its light does not) */
/* a capsule along +x: end centres 0 and Ls, radius W/2 (the base sits on the tower's own centre) */
function capPath(Ls,W){const r=W/2;return c=>{c.beginPath();c.moveTo(0,-r);c.lineTo(Ls,-r);c.arc(Ls,0,r,-Math.PI/2,Math.PI/2);c.lineTo(0,r);c.arc(0,0,r,Math.PI/2,Math.PI*1.5);c.closePath()}}
function drawFall(){
  cx.save();cx.setLineDash([]);
  for(const f of FALL){const P=BLKPAL[f.pk]||BLKPAL.def,p=clamp(f.t/TP_T,0,1),e=p*p,sq=f.hit?clamp(1-(f.t-TP_T)/.14,0,1):0;
    const Ls=(TP_LEN-TP_W)*e*(1-.05*sq),W=TP_W*(1+.14*sq),r=W/2,co=Math.cos(f.a),si=Math.sin(f.a);
    cx.globalAlpha=f.hit&&f.t>TP_T+TP_LIE-.08?clamp((TP_T+TP_LIE-f.t)/.08,0,1):1;
    const mx=f.x+co*Ls/2,my=f.y+si*Ls/2;
    shadowAt(cx,mx+2,my+r*.6+3,(Ls/2+r)*(.55+.45*Math.abs(co))+r*.4*Math.abs(si),r*.7+(Ls/2)*.35*Math.abs(si),.32);
    cx.translate(f.x,f.y);
    toyFlat(cx,capPath(Ls,W),{col:P.top,side:P.side,lw:3,drop:f.hit?4:7-3*e,rot:f.a,fl:false});
    /* mortar bands across the column (no marks at its end: three ticks there read as toes) */
    if(Ls>8){cx.beginPath();for(let i=1;i<=3;i++){const t=Ls*i/4;cx.moveTo(t*co+r*.78*si,t*si-r*.78*co);cx.lineTo(t*co-r*.78*si,t*si+r*.78*co)}
      cx.strokeStyle=toneS(P.top,'b');cx.lineWidth=1.6;cx.lineCap='round';cx.stroke()}
    cx.translate(-f.x,-f.y)}
  cx.restore();cx.globalAlpha=1}
/* flying chunks: a shadow that shrinks as the chunk rises, the chunk lifted by z */
function drawDebris(){
  if(FALL.length)drawFall();
  if(!DEB.length)return;cx.save();
  /* one batched path for every flying chunk's shadow (64 blob stamps cost about 2 ms at 3x) */
  {const bi=Math.max(0,(R&&R.biome)|0)%FLOOR.length;cx.beginPath();let any=0;
    for(const d of DEB){if(d.rest||(d.z<=0&&d.b))continue;const k=Math.max(.3,1-d.z/120),rx=5*d.sc*k,ry=2.3*d.sc*k;cx.moveTo(d.x+rx,d.y+2);cx.ellipse(d.x,d.y+2,rx,ry,0,0,TAU);any=1}
    if(any){cx.fillStyle='rgba('+FLOOR[bi].sh+',.22)';cx.fill()}}
  for(const d of DEB){if(d.rest||(d.z<=0&&d.b))continue;tStamp(chunkC(d.pk,d.s,((d.f|0)%16+16)%16),d.x,d.y-d.z,d.sc)}
  cx.restore();cx.globalAlpha=1}
FSH.on('drawFloorFx',()=>{if(BLK.length||DEB.length)drawBlocks()});
FSH.on('drawAirFx',()=>{if(DEB.length||FALL.length)drawDebris()});

/* ---------- Records and How to play ---------- */
FSH.on('recRows',xr=>{if(!v2('wreck'))return;const kv=(k,v)=>`<div class="rrow"><span>${k}</span><b>${v}</b></div>`;
  xr.push(`<div class="sect">${T('Wreckage')}</div>`+kv(T('Blocks broken'),fmt(G.tot.blk|0))+kv(T('Forts leveled'),fmt(G.tot.lvl|0)))});
FSH.on('howPages',(hp,hw)=>{if(!v2('wreck'))return;
  hp.push(hw('shock',T('<b>Forts</b> of toy blocks stand in many waves. Smash through them while you are fast: every block takes a little of your speed, so hit them hard or go around.')));
  hp.push(hw('down',T('Hit a <b>tower</b> and it falls the way you hit it, crushing what it lands on. Flying chunks <b>BONK</b> enemies. Ice blocks slide, basalt bursts into flame, crystal panes burst into shards.')));
  hp.push(hw('trophy',T('Blocks stop enemy orbs and lasers for a moment, but dark orbs fly straight through. Break a whole fort in one flight for <b>LEVELED!</b>: your speed comes back.')))});

/* ---------- sounds (FXA.def through sfxDef; no word for a cabinet, a bell or a hall in any name) ---------- */
sfxDef('brick',[.03,0,.1,2],(t,q,K)=>{const P=q.P,g=q.g,o=q.out||K.rpan();
  K.tone(t,'square',640*P,.045*g,.001,.035,400*P,.035,o,2600);
  K.tone(t,'triangle',310*P,.09*g,.002,.09,170*P,.08,o);
  K.noise(t,.1*g,.0005,.04,'bandpass',1700*P,800*P,1.6,1,o);
  K.noise(t+.01,.03*g,.0005,.02,'highpass',4200,0,.7,1.2,o)});
sfxDef('topple',[.1,1,.05,1],(t,q,K)=>{const P=q.P,g=q.g,o=q.out||K.rpan();
  K.tone(t,'sawtooth',150*P,.025*g,.04,.26,105*P,.26,o,900);
  K.noise(t+.04,.05*g,.12,.2,'bandpass',900*P,2400*P,1.2,1,o)});
sfxDef('blkThud',[.08,1,.1,0],(t,q,K)=>{const P=q.P,g=q.g;
  K.tone(t,'sine',110*P,.2*g,.003,.3,40*P,.26);
  K.noise(t,.15*g,.002,.22,'lowpass',1600*P,200*P,.8,.8);
  K.tone(t,'triangle',220*P,.05*g,.002,.1,90*P,.09)});
sfxDef('iceSlide',[.12,1,.1,3],(t,q,K)=>{const P=q.P,g=q.g,o=q.out||K.rpan();
  K.noise(t,.07*g,.02,.42,'bandpass',2600*P,1100*P,2.2,1,o);
  K.noise(t,.025*g,.01,.3,'highpass',6000,0,.7,1.3,o)});
sfxDef('rubble',[.05,0,.2,6],(t,q,K)=>{const P=q.P,g=q.g,o=q.out||K.rpan();
  for(let i=0;i<3;i++){const dt=i*.028+K.R()*.012;K.noise(t+dt,.05*g,.0005,.022,'bandpass',(1300+K.R()*900)*P,0,2,1,o);K.tone(t+dt,'triangle',(380+K.R()*160)*P,.025*g,.001,.03,0,0,o)}});
sfxDef('bonk',[.04,0,.12,4],(t,q,K)=>{const P=q.P,g=q.g,o=q.out||K.rpan();
  K.tone(t,'sine',560*P,.1*g,.002,.11,250*P,.1,o);
  K.tone(t,'square',280*P,.025*g,.001,.04,140*P,.04,o,1800)});
sfxDef('leveled',[.5,1,0,1],(t,q,K)=>{const g=q.g,f=[523,659,784,1047];
  for(let i=0;i<4;i++)K.tone(t+i*.06,'triangle',f[i],.06*g,.004,.18,0,0,K.rpan());
  K.tone(t+.24,'sine',1568,.03*g,.004,.4,0,0);K.shard(t+.26,3136,.01*g,.25);
  K.tone(t,'sine',120,.16*g,.003,.3,50,.25)});
