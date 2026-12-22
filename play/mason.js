'use strict';
/* Flickstorm 2.0q "Bricklayer" (PLAN-2.0 7e P1 (d), the second "gap" family; flag mason; enemy id mason).
   A toy crane cart (a lime cart with a load of bricks, a cream cab and one jointed yellow crane arm with a hook; faceless: the
   swinging arm is its one moving part and its tell) that rolls to a damaged fort and lifts its blocks back in.
   When: from wave 8 (EN.mason.w0), on normal waves that have a fort (wreck.js FORT), at most one a wave. The first eligible
   wave of a run is sure (until one has come, R.mbF); later eligible waves get one about half the time. It arrives once that
   fort has lost MB_LOST (3) blocks, while the wave budget is still being spent.
   rnd(): the decision draws NONE. It waits for the wave's first spawned enemy and hashes the wave number with that enemy's
   e.seed (a value the game already drew) through mulberry; the spawn spot is worked out from the fort and the comet (no
   draw). Only mkEnemy (its usual cd / seed / dir) and the cart's own effects after it is on the field (dust, chunks) draw
   rnd(), so with the flag off, in the Daily Rift and before it spawns the game draws exactly the numbers master draws.
   No rnd() in drawing (gT, enemy fields).
   Cost: none. It comes ON TOP of the wave budget (cycle 72 review: never easier, so it takes no enemy's place) and pays no xp
   or gold; skipped when the budget is already spent or E is at the spawner cap (55 + wave).
   Behaviour (game.js updEnemy, case 'mason', asks the 'steer' hook for its heading): it rolls to the fort and parks beside the
   empty slot it will fill next; every MB_CYC (1.5) s its arm swings out, a block glides from the hook into an empty slot of
   the fort's ORIGINAL layout (brick and slab slots keep their kind; tower, ice, basalt and pane slots come back as plain
   bricks), pops up into place with a small dust ring and a light 'clack', and the arm swings back. At most MB_MAX (8) blocks
   a wave. A slot is filled only when the comet, an enemy and every standing block are clear of it. Rebuilt blocks are plain
   wreck.js blocks (b.rb = 1): they cost the comet speed again and pay no chain; they count for the fort (FORT.alive) but
   not for a flight's WRECK / DEMOLITION stamps (wreck.js brkCount). A fort that is down (FORT.done: every block broken,
   LEVELED! or not) gives it nothing to build: it then trundles after the comet at its slow pace, a plain slow enemy.
   Frozen or stunned, it neither moves nor builds. It never shoots; touching a slow comet hurts as any enemy does.
   Break it (normal damage rules; 30 hp at wave 1, between a Gunner's 14 and an Anvil's 46, scaled by wave like every kind):
   its arm folds and it bursts into chunks in its own colour (they never BONK). Normal small XP and gold.
   Never: the Daily Rift (v2r), Boss Rush, Daily Rift practice, boss waves, surprise waves (v.sp), the Victory Lap (v.lap),
   the Hunt event, Flood waves (flWave), waves 1-7, waves without a fort.
   First meeting: the usual first-seen toast (EN row: name, d, intro). How to play: one line once it has been met; the codex
   lists it from EN (lw: 1 = "from wave 8" while unmet); Curtain Call has its rule line (curtain.js CCR.mason).
   Hooks: arena (the fort's original slots), waveStart, update (decision and spawn), steer (game.js: steering and building),
   killFx (the fold and the chunks), drawAirFx (the gliding block, the fold), howPages, newRun, reset, runEnd, leave.
   Gated by v2r('mason') (?test pages see it only with &v2 or &mason). Saved: only G.seen.mason (and R.mbF in the run). */

/* the EN row exists only while the flag is on (?test pages without it keep master's table, codex and trophy); no wt: the
   normal pool and the elites never pick it */
if(typeof v2==='function'&&v2('mason'))EN.mason={name:'Bricklayer',r:15,intro:1,hp:30,spd:40,cost:4.5,xp:0,gold:0,col:'#9ccf2f',w0:8,ai:'mason',dmg:1,mass:3,lw:1,d:'Rebuilds broken forts. Break it first, or knock the fort flat.'};
const MB_W=8,MB_LOST=3,MB_MAX=8,MB_CYC=1.5,MB_OUT=.5,MB_PUT=.95,MB_REACH=56,MB_STUCK=6;
const MB_PLAIN={brick:'brick',slab:'slab'};/* towers come back as bricks (cycle 72 review: a rebuilt tower could topple again for free crush kills) */
const MB={w:0,go:0,done:0,slots:[],fid:0,log:[],fx:[]};
/* every test reads state only: no rnd(), no side effects */
function mbOk(v){return !!v&&!!R&&v.w>=MB_W&&!v.boss&&!v.sp&&!v.lap&&v.ev!=='hunt'&&!(typeof flWave==='function'&&flWave(v.w))&&typeof v2r==='function'&&v2r('mason')&&!!EN.mason&&!R.rush&&!R.daily&&!R.prac&&rMode()!=='rush'}
const mbFort=v=>typeof FORT!=='undefined'&&FORT&&v&&FORT.w===v.w&&FORT.id===MB.fid?FORT:null;
/* the decision: a hash of the wave and the first spawned enemy's seed (already drawn by mkEnemy), through mulberry */
function mbDecide(v,seed){
  MB.w=v.w;MB.go=0;MB.done=0;
  if(!mbOk(v)||!mbFort(v))return;
  const m=mulberry(Math.imul(v.w|0,0x85EBCA6B)^Math.floor(seed*1e7)^0x27D4EB2F);m();m();
  const go=m();
  MB.go=!R.mbF||go<.5?1:0}
/* the spawn spot: the arena edge point nearest the fort that keeps 170 u from the comet (no draw) */
function mbSpot(F){const m=26,c=[[clamp(F.cx,m,AW-m),m],[clamp(F.cx,m,AW-m),AH-m],[m,clamp(F.cy,m,AH-m)],[AW-m,clamp(F.cy,m,AH-m)]];
  c.sort((a,b)=>Math.hypot(a[0]-F.cx,a[1]-F.cy)-Math.hypot(b[0]-F.cx,b[1]-F.cy));
  for(const p of c)if(!hero||Math.hypot(p[0]-hero.x,p[1]-hero.y)>=170)return{x:p[0],y:p[1]};
  c.sort((a,b)=>Math.hypot(b[0]-hero.x,b[1]-hero.y)-Math.hypot(a[0]-hero.x,a[1]-hero.y));return{x:c[0][0],y:c[0][1]}}
function mbSpawn(v){
  const F=mbFort(v),cost=enCost('mason',v.w);
  if(!F||E.length+1>55+v.w||v.spent>=v.budget){MB.log.push({w:v.w,skip:1,spent:v.spent,budget:v.budget});return null}
  const p=mbSpot(F),e=mkEnemy('mason',p.x,p.y,false,.1);
  e.mb={n:0,s:null,t:0,ang:e.face+Math.PI,bend:1,car:null};
  /* warm the sprite atlas now, while it sits in its spawn portal: the slot kinds it will place and its own chunks (a first bake mid-fight hitches) */
  if(typeof blkWarm==='function'){const seen={};for(const s of MB.slots){const k=s.k+'|'+s.pk;if(!seen[k]){seen[k]=1;blkWarm({k:s.k,pk:s.pk})}}blkWarm({k:'brick',pk:'mason'})}
  R.mbF=1;/* kept in R, so a Continue keeps it. On top of the wave budget (cycle 72): nothing is taken from v.spent */
  MB.log.push({w:v.w,cost,lost:F.n-F.alive,x:p.x,y:p.y});
  sfx('spawn',{vol:.6});
  return e}
/* the wave's own enemies are the ones not on the field when it started */
FSH.on('waveStart',w=>{for(const e of E)e.mb0=1;if(MB.w&&MB.w!==w){MB.w=0;MB.go=0}});
/* the fort's original layout, read right after wreck.js has built it (its 'arena' handler is registered first) */
FSH.on('arena',()=>{MB.slots.length=0;MB.fid=0;MB.fx.length=0;MB.w=0;MB.go=0;MB.done=0;
  if(typeof FORT==='undefined'||!FORT||typeof v2r!=='function'||!v2r('mason'))return;
  const land=Math.max(0,R.biome|0);MB.fid=FORT.id;
  for(const b of BLK)if(b.fid===FORT.id&&!b.od){const k=MB_PLAIN[b.k]||'brick';MB.slots.push({k,x:b.x,y:b.y,pk:k===b.k?b.pk:palKey(k,land),cur:b})}
  MB.rad=0;for(const q of MB.slots)MB.rad=Math.max(MB.rad,Math.hypot(q.x-FORT.cx,q.y-FORT.cy)+mbRad(q.k))});
FSH.on('update',()=>{
  const v=WV;if(!v||v.phase!=='fight'||state!=='play')return;
  if(MB.w!==v.w){
    if(v.w<MB_W||v.boss||v.sp||v.lap||!mbFort(v))return;/* reads state only */
    let e0=null;for(const e of E)if(!e.mb0&&!e.boss&&!e.flood&&e.type!=='golden'&&e.type!=='mason'){e0=e;break}
    if(!e0)return;
    mbDecide(v,e0.seed)}
  if(!MB.go||MB.done)return;
  const F=mbFort(v);if(!F||F.done)return;
  if(F.n-F.alive<MB_LOST)return;
  MB.done=1;mbSpawn(v)});

/* ---------- the cart (game logic: no rnd() until a block lands) ---------- */
const mbRad=k=>k==='tower'?15:k==='slab'?29:18.4;
/* slot s is empty and clear: its block is gone, no standing block, enemy or the comet is on it */
function mbFree(s,me){
  if(s.cur&&!s.cur.dead&&!s.cur.fall&&BLK.includes(s.cur))return false;
  const sr=mbRad(s.k);
  for(const b of BLK){if(b.dead||b.fall)continue;if(Math.hypot(b.x-s.x,b.y-s.y)<(bRad(b)+sr)*.62)return false}
  if(hero&&Math.hypot(hero.x-s.x,hero.y-s.y)<hero.r+sr+12)return false;
  for(const e of E){if(e.dead||e.spawnT>0)continue;if(Math.hypot(e.x-s.x,e.y-s.y)<e.r+sr*.85)return false}
  return true}
function mbPick(e){let best=null,bd=1e9;for(const s of MB.slots){if((s.skip||0)>wT||!mbFree(s,e))continue;const d=Math.hypot(s.x-e.x,s.y-e.y);if(d<bd){bd=d;best=s}}return best}
/* where to park for slot s: a clear spot just outside it (no standing block under the cart, inside the arena), the one nearest
   the cart, a little in favour of the fort's outside */
function mbPark(e,s,F){const q=mbRad(s.k)+e.r+6;let best=null,bs=1e9;
  for(let i=0;i<12;i++){const a=i*TAU/12,x=s.x+Math.cos(a)*q,y=s.y+Math.sin(a)*q;if(x<e.r+4||x>AW-e.r-4||y<e.r+4||y>AH-e.r-4)continue;
    let ok=true;for(const b of BLK){if(b.dead||b.fall)continue;if(blkNear(b,x,y).d<e.r+2){ok=false;break}}if(!ok)continue;
    const sc=Math.hypot(x-e.x,y-e.y)-.5*Math.hypot(x-F.cx,y-F.cy);if(sc<bs){bs=sc;best={x,y}}}
  if(best)return best;
  let dx=s.x-F.cx,dy=s.y-F.cy,L=Math.hypot(dx,dy);if(L<8){dx=e.x-s.x;dy=e.y-s.y;L=Math.hypot(dx,dy)||1}
  return{x:clamp(s.x+dx/L*q,e.r+4,AW-e.r-4),y:clamp(s.y+dy/L*q,e.r+4,AH-e.r-4)}}
/* the straight way from (x0,y0) to (x1,y1) runs into a standing block (8 samples, the cart's radius) */
function mbBlocked(x0,y0,x1,y1,r){for(let i=1;i<=8;i++){const t=i/8,x=lerp(x0,x1,t),y=lerp(y0,y1,t);for(const b of BLK){if(b.dead||b.fall)continue;if(Math.abs(b.x-x)>bRad(b)+r||Math.abs(b.y-y)>bRad(b)+r)continue;if(blkNear(b,x,y).d<r-1)return true}}return false}
/* the heading toward park spot p: straight when clear, else round the fort on a circle just outside it, the short way */
function mbRoute(e,p,F){if(!mbBlocked(e.x,e.y,p.x,p.y,e.r))return[p.x-e.x,p.y-e.y];
  const rf=(MB.rad||90)+e.r+10,a0=Math.atan2(e.y-F.cy,e.x-F.cx),da=angDiff(Math.atan2(p.y-F.cy,p.x-F.cx),a0),a=a0+Math.sign(da)*Math.min(Math.abs(da),.8);
  return[clamp(F.cx+Math.cos(a)*rf,e.r+4,AW-e.r-4)-e.x,clamp(F.cy+Math.sin(a)*rf,e.r+4,AH-e.r-4)-e.y]}
const mbEase=p=>p<=0?0:p>=1?1:p*p*(3-2*p);
/* the hook tip in world units for arm angle a and bend b (0 straight .. 1 folded) */
function mbTip(e,a,b){const r=e.r,px=e.x+Math.cos(e.face)*(-.05*r),py=e.y+Math.sin(e.face)*(-.05*r),L1=1.45*r,L2=.8*r,a2=a+b*2.6;
  return{x:px+Math.cos(a)*L1+Math.cos(a2)*L2,y:py+Math.sin(a)*L1+Math.sin(a2)*L2}}
/* the arm eases toward angle ta and bend tb (smooth, frame-rate safe) */
function mbArm(m,ta,tb,dt,k){const q=1-Math.exp(-(k||9)*dt);m.ang+=angDiff(ta,m.ang)*q;m.bend+=(tb-m.bend)*q}
function mbPlace(e,s,F){
  const b=blkAdd(s.k,s.x,s.y,{pk:s.pk,fid:F.id,rb:1});s.cur=b;F.alive++;
  BLK.sort((a,c)=>a.y-c.y);
  e.mb.n++;MB.n=(MB.n|0)+1;
  const P=BLKPAL[s.pk]||BLKPAL.def;
  RING.push({x:s.x,y:s.y+6,r0:8,r1:mbRad(s.k)+16,t:0,life:.3,col:P.dust||'#ffe0b0',w:3});
  if(!lowFx())burst(s.x,s.y+8,P.dust||'#ffffff',4,90);
  sfx('clack',{pitch:s.k==='slab'?.85:s.k==='tower'?.92:1,vol:.7});
  MB.log.push({w:WV?WV.w:0,put:s.k,x:s.x,y:s.y,t:wT})}
/* returns {x, y, k}: the heading and speed factor for updEnemy */
function mbAI(e,dt,sm){
  const m=e.mb||(e.mb={n:0,s:null,t:0,ang:e.face+Math.PI,bend:1,car:null}),rest=e.face+Math.PI,F=mbFort(WV);
  const dx=hero.x-e.x,dy=hero.y-e.y,dd=Math.hypot(dx,dy)||1;
  if(sm<=0){m.car=null;return[0,0,0]}
  const can=F&&!F.done&&m.n<MB_MAX&&WV.phase==='fight';
  if(!can){/* nothing to build: a plain slow enemy */
    m.s=null;m.t=0;m.car=null;mbArm(m,rest,1,dt,6);
    return[dx/dd+Math.cos(e.t*.8+e.seed)*.35,dy/dd+Math.sin(e.t*.7+e.seed)*.35,.8]}
  if(m.s&&m.t<=0&&!mbFree(m.s,e))m.s=null;/* between lifts only: a lift in progress is checked again when it lands */
  if(!m.s){m.s=mbPick(e);m.t=0;m.go=0}
  if(!m.s){m.car=null;mbArm(m,rest,1,dt,6);/* every slot full or blocked: step off a slot it stands on, else wait at the fort */
    for(const q of MB.slots){if(q.cur&&!q.cur.dead&&!q.cur.fall&&BLK.includes(q.cur))continue;const ox=e.x-q.x,oy=e.y-q.y,od=Math.hypot(ox,oy)||1;if(od<e.r+mbRad(q.k)*.85+3)return[ox/od,oy/od,.7]}
    const fx=F.cx-e.x,fy=F.cy-e.y,fd=Math.hypot(fx,fy)||1;return fd>90?[fx/fd,fy/fd,.7]:[0,0,0]}
  const s=m.s,sx=s.x-e.x,sy=s.y-e.y,sd=Math.hypot(sx,sy)||1;
  if(m.t<=0&&sd>mbRad(s.k)+MB_REACH+Math.min(40,Math.max(0,(m.go||0)-2)*15)){/* roll there and park beside it (boxed in by blocks, it reaches further as it tries) */
    m.car=null;mbArm(m,rest,1,dt,6);m.go=(m.go||0)+dt;
    if(m.go>MB_STUCK){s.skip=wT+4;m.s=null;return[0,0,0]}/* boxed in: try another slot, this one again in 4 s */
    const p=mbPark(e,s,F),pd=Math.hypot(p.x-e.x,p.y-e.y);if(pd<4)return[0,0,0];
    const h=mbRoute(e,p,F),hd=Math.hypot(h[0],h[1])||1;return[h[0]/hd,h[1]/hd,Math.min(1,pd/30)]}
  /* parked: one lift every MB_CYC s */
  m.t+=dt*sm;const ta=Math.atan2(sy,sx);
  if(m.t<MB_OUT){mbArm(m,ta,.25,dt,10);m.car={s,p:0,k:s.k,pk:s.pk}}
  else if(m.t<MB_PUT){mbArm(m,ta,.25,dt,12);const tip=mbTip(e,m.ang,m.bend);m.car={s,p:mbEase((m.t-MB_OUT)/(MB_PUT-MB_OUT)),k:s.k,pk:s.pk,hx:tip.x,hy:tip.y}}
  else{if(m.car){m.car=null;if(mbFree(s,e))mbPlace(e,s,F);else m.s=null}mbArm(m,rest,1,dt,5)}
  if(m.t>=MB_CYC){m.t=0;m.s=null}
  return[0,0,0]}
FSH.on('steer',(e,dt,sm)=>{if(e.type!=='mason')return 0;const a=mbAI(e,dt,sm);return{x:a[0],y:a[1],k:a[2]}});
/* broken: the arm folds and the cart bursts into chunks in its own colour (they never BONK). Its kill pays nothing but run score
   (cycle 72 review: it comes on top of the wave budget, and an extra kill that paid chain, charges, STORM, Super sparks, drops
   or lifetime kills read easier on ebot), so it claims killFx the way flood.js does: no 'kill' emit, nothing after it */
FSH.on('killFx',(e,src)=>{if(!e||e.type!=='mason'||e.boss)return 0;
  pop(e.x,e.y,e.r);lastKX=e.x;lastKY=e.y;if(src!=='self')R.kills++;{const so={vol:.75};FSH.emit('mat',e,so);sfx('kill',so)}
  const m=e.mb||{ang:e.face+Math.PI,bend:1};
  MB.fx.push({x:e.x,y:e.y,face:e.face,ang:m.ang,bend:m.bend,r:e.r,t:0});if(MB.fx.length>3)MB.fx.shift();
  if(typeof debrisBurst==='function'){const n=debrisBurst(e.x,e.y,lowFx()?4:7,'mason',.9);for(let i=DEB.length-n;i<DEB.length;i++)if(DEB[i])DEB[i].nb=1}
  RING.push({x:e.x,y:e.y,r0:e.r*.6,r1:e.r*2.6,t:0,life:.35,col:'#9ccf2f',w:4});return 1});
FSH.on('update',(wdt)=>{if(MB.fx.length){for(const f of MB.fx)f.t+=Math.max(0,wdt);filterInPlace(MB.fx,f=>f.t<.32)}});
const mbClear=()=>{MB.w=0;MB.go=0;MB.done=0;MB.fx.length=0};
FSH.on('newRun',()=>{mbClear();MB.log.length=0;MB.n=0});
FSH.on('reset',mbClear);
FSH.on('runEnd',mbClear);
FSH.on('leave',mbClear);
/* the chunk palette: the cart's own lime (wreck.js debrisBurst reads BLKPAL by key) */
if(typeof BLKPAL==='object')BLKPAL.mason={key:'mason',top:'#b4e04a',side:'#5d8a14',dust:'#e4f7b0'};
/* a light wooden clack: a short high knock and a soft thump (no word for a cabinet, a bell or a hall) */
sfxDef('clack',[.06,0,.1,3],(t,q,K)=>{const P=q.P,g=q.g,o=q.out||K.rpan();
  K.tone(t,'square',980*P,.03*g,.001,.025,620*P,.025,o,3200);
  K.tone(t,'triangle',420*P,.07*g,.002,.07,230*P,.06,o);
  K.noise(t,.05*g,.0005,.03,'bandpass',2400*P,1200*P,2,1,o)});

/* ---------- How to play ---------- */
FSH.on('howPages',(hp,hw)=>{if(!v2('mason')||!EN.mason||!(G.seen&&G.seen.mason))return;
  hp.push(hw('wrench','<b style="color:'+EN.mason.col+'">'+esc(T('Bricklayer'))+'</b>: '+esc(T('From wave 8 a little cart with a lifting arm may roll up to a broken fort and put its blocks back, one every second and a half. Break it first, or knock the whole fort flat: a fort that is down gives it nothing to build.'))))});

/* ---------- the look (no rnd(): gT and enemy fields only) ---------- */
const MB_COL={hi:'#e4f7a6',base:'#6f9c1c',side:'#4a6e10'},MB_ARM={col:'#ffcc33',dark:'#d99a12',side:'#9a6a08'};
/* the cart, baked at 16 headings (light baked per heading): four tread blocks, the chassis, a load of bricks at the back, a
   cream cab at the front. Nothing round side by side and no dots on the cab (no face) */
function drawMason(r,f,v,c){const a=(f&15)*A16,co=Math.cos(a),si=Math.sin(a),P=(x,y)=>[x*co-y*si,x*si+y*co],d=4,R=q=>q.map(p=>P(p[0]*r,p[1]*r));
  const box=(x0,y0,x1,y1)=>R([[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);
  for(const s of SG)for(const u of[-1,1]){rpolyA(g,box(u*.62-.26,s*.86-.17,u*.62+.26,s*.86+.17).map(p=>[p[0],p[1]+d/2]),.07*r);fillInk(g,'#3a3f55',1.6)}
  toyBody(g,q=>rpolyA(q,box(-1,-.74,1,.74),.24*r),{r,col:c,hi:MB_COL.hi,base:MB_COL.base,side:MB_COL.side,lw:2,d,spec:false,gloss:true});
  onTop(d,()=>{/* the brick load: a dark bed with two bricks; the cab block */
    rpolyA(g,box(-.9,-.56,-.28,.56),.1*r);fillInk(g,'#4a6e10',1.4);
    for(const y of[-.27,.27]){rpolyA(g,box(-.84,y-.21,-.36,y+.21),.06*r);fillInk(g,'#ff9a5a',1.3)}
    g.save();g.translate(0,-1.5);rpolyA(g,box(.34,-.58,.9,.58).map(p=>[p[0],p[1]+1.5]),.14*r);fillInk(g,MB_COL.side,1.6);rpolyA(g,box(.34,-.58,.9,.58),.14*r);fillInk(g,'#fff1c9',1.6);
    const s0=P(.5*r,-.4*r),s1=P(.5*r,.4*r);g.beginPath();g.moveTo(s0[0],s0[1]);g.lineTo(s1[0],s1[1]);g.strokeStyle=K('#e0c68c');g.lineWidth=1.6;g.lineCap='round';g.stroke();g.restore()})}
/* the arm in context c, frame unrotated (translate and scale only), pivot (px,py): a boom, a jib at bend b, the hub over the
   boom's root, the hook on a short cable; car (optional) the block it carries at the hook (k, pk) */
function mbArmDraw(c,r,px,py,a,b,fl,car){const L1=1.45*r,L2=.8*r,a2=a+b*2.6,ex=px+Math.cos(a)*L1,ey=py+Math.sin(a)*L1,hx=ex+Math.cos(a2)*L2,hy=ey+Math.sin(a2)*L2,lift=5;
  c.save();c.translate(px,py-lift);
  toyFlat(c,q=>rrectC(q,-.18*r,-.19*r,L1+.36*r,.38*r,.17*r),{col:MB_ARM.col,dark:MB_ARM.dark,side:MB_ARM.side,lw:2,drop:3,rot:a,fl});
  c.translate(ex-px,ey-py);
  toyFlat(c,q=>rrectC(q,-.14*r,-.15*r,L2+.28*r,.3*r,.14*r),{col:MB_ARM.col,dark:MB_ARM.dark,side:MB_ARM.side,lw:1.8,drop:2,rot:a2,fl});
  c.beginPath();c.arc(0,0,.16*r,0,TAU);c.fillStyle=fl?'#ffffff':'#3a3f55';c.fill();c.strokeStyle=TC.ink;c.lineWidth=1.4;c.stroke();
  c.translate(hx-ex,hy-ey);
  c.beginPath();c.moveTo(0,0);c.lineTo(0,lift+1);c.strokeStyle=TC.ink;c.lineWidth=1.6;c.lineCap='round';c.stroke();
  if(car&&!fl){const cl=blkCell({k:car.k,pk:car.pk,crack:0,ai:0}),s=car.k==='slab'?.42:.5;c.save();c.translate(0,lift+4);c.scale(s,s);
    c.drawImage(cl.c,cl.x,cl.y,cl.w,cl.h,cl.ox||-cl.aw/2,cl.oy||-cl.ah/2,cl.aw,cl.ah);c.restore()}
  rrectC(c,-.17*r,lift-.05*r,.34*r,.3*r,.07*r);c.fillStyle=fl?'#ffffff':'#5a6280';c.fill();c.strokeStyle=TC.ink;c.lineWidth=1.4;c.stroke();
  c.restore();
  c.save();c.translate(px,py-lift);c.beginPath();c.arc(0,0,.3*r,0,TAU);c.fillStyle=fl?'#ffffff':'#5a6280';c.fill();c.strokeStyle=TC.ink;c.lineWidth=1.8;c.stroke();
  if(!fl){c.beginPath();c.arc(-.07*r,-.08*r,.15*r,3.3,4.7);c.strokeStyle='#b8c0d8';c.lineWidth=1.3;c.stroke()}c.restore()}
function poseMason(e,look){PA=e.face}
/* live: the arm (the frame is turned by PA here, so turn back and place the pivot by the heading) */
function liveMason(e,look,r,fl){const m=e.mb||{ang:e.face+Math.PI,bend:1};cx.save();cx.rotate(-PA);
  mbArmDraw(cx,r,Math.cos(PA)*(-.05*r),Math.sin(PA)*(-.05*r),m.ang,m.bend,fl,m.car&&m.car.p===0&&m.t<MB_OUT?m.car:null);cx.restore()}
if(typeof CR==='object')CR.mason={x:2.2,n:16,a:16,cs:[1.2,.55],dp:4,p:poseMason,d:drawMason,l:liveMason,
  ui:(r,a)=>{const f=15*A16;mbArmDraw(g,r,Math.cos(f)*(-.05*r),Math.sin(f)*(-.05*r),a,.35,false,null)},ia:-2.4,ir:2.2};
/* the gliding block (from the hook to its slot, lifted on an arc, its shadow on the floor) and the fold of a broken cart */
FSH.on('drawAirFx',()=>{if(state!=='play'&&state!=='pause')return;
  for(const e of E){if(e.type!=='mason'||e.dead||!e.mb||!e.mb.car||!(e.mb.car.p>0))continue;const c=e.mb.car,s=c.s,p=c.p,x=lerp(c.hx,s.x,p),y=lerp(c.hy+9,s.y,p),z=Math.sin(Math.PI*p)*22*(1-p*.4),sc=.5+.42*p;
    shadowAt(cx,x+1,y+8,9+5*p,4+2*p,.3);
    const cl=blkCell({k:c.k,pk:c.pk,crack:0,ai:0});tStamp(cl,x,y-z,sc)}
  for(const f of MB.fx){const p=clamp(f.t/.32,0,1),k=1-p*p;if(k<=0)continue;cx.save();cx.globalAlpha=k;cx.translate(f.x,f.y);cx.scale(.6+.4*k,.6+.4*k);
    mbArmDraw(cx,f.r,Math.cos(f.face)*(-.05*f.r),Math.sin(f.face)*(-.05*f.r),f.ang+angDiff(f.face+Math.PI,f.ang)*p,f.bend+(1-f.bend)*p,false,null);cx.restore()}
  cx.globalAlpha=1});
