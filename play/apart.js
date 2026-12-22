'use strict';
/* Flickstorm "Comet Comes Apart" (PLAN-2.0 7e P9, the next Curtain Call step; flag apart). Drawing and sound only.
   On the run-ending hit (gameOver with R.hp <= 0, reached through 'runEnd'), the hero comet:
   1. HOLD (0.12 s): drawn where it broke, squashed along the line of the blow (scale .76 along it, 1/.76 across, about its
      centre, nudged 1.5 u away from the hitter) and white (the flash ball cell); with the Soft flash setting its own colour
      lightened 40% instead. Its build parts (quirkb.js) stay on it, unflashed.
   2. BREAK: its visible build parts (the quirkb.js parts drawn on the hero comet: cog plate, planet ring, nose, fins, gems,
      studs, spikes, beads; at most 16, largest first) and 6 shell pieces of the ball fly in a 140 degree cone away from the
      hitter, hop once and once more, and settle within 0.9 s (each piece 0.54-0.9 s, touching down one after another), 18-86 u
      out (inside Curtain Call's warm lamp pool, which is centred on the break). Every piece keeps its own angle inside the cone;
      its spot must be free: in the arena, within 116 CSS px of the break, and (with the curtain) off the curtain's toy box (104
      px at the arena's centre column, drawn over the arena, with its heap) and the "KNOCKED OUT BY" title band. A blocked spot
      moves nearer along the same angle, else farther, else the angle turns within the cone (5 degree steps); only when the
      whole cone is blocked does the piece go to the cone's edge (at most 70 degrees off the axis).
      A cream crack ring and five short white dashes mark the break. Positions, spin and timing come from a hash of
      the run (G.tot.ends, wave, kills, run time, the Daily Rift key), the hero and the hit direction (whole degrees): no rnd().
      The hit direction: the position the run-ending hit came from (hurt()'s own x, y, recorded by a wrapper outside
      curtain.js's, the same read-only way: kept only for a hit that landed, run-only in AP, never on R or in a save); unknown
      or on top of the comet: straight up.
   3. The frozen look of old: the comet's own death bits (hurt()'s and gameOver()'s burst and shatter particles, still at the
      comet's centre when 'runEnd' runs) go at once, and so does gameOver()'s red ring; the red death flash turns warm white.
      The pieces fly on their own clock (the drawn frames' real time, rdt) while the world is stopped.
   Sound: at the break a body thump (sine 120 -> 45 Hz, 0.3 s) and a plastic crack (band noise around 1.6 kHz, 45 ms); one
   dull falling tick per landing piece (the first landing of each piece, at least 20 ms apart, at most 8); the gameOver sting
   is held back and starts 0.25 s after the break on the break's own clock (the frame that reaches it), with a timer 1 s later as a
   fallback when no frames are drawn; never while the page is hidden (it waits for the next frame); dropped if the run is gone.
   Timing: with the Curtain Call (CC.over set by curtain.js's runEnd) the break plays at full length inside the curtain's
   2.2 s; with no curtain (a death to a living boss, the Daily Rift, flag curtain off) it plays 0.56x as long (hold 0.067 s, all
   settled by 0.57 s), inside the old 650 ms gap, so the run-over panel opens over pieces at rest. Nothing waits for it: no
   frame, timer, claim or state of the game changes (the curtain's CC_MS, CC_ARM and 'overHold' are untouched).
   lowFx: 6 pieces (the 2 largest build parts, the rest shell), flat one-tone, no spin, no dashes.
   Rules: v2('apart') (?test pages see it only with &v2 or &apart; the Daily Rift too: drawing only). No rnd(), rr() or
   Math.random; no allocation per frame (pieces and their paint options are built once at the break); once every piece is at
   rest they are baked once into one small canvas sized to their bounds (rebaked only if the scale changes) and stamped. Hooks: runEnd, newRun,
   reset, leave, drawOverFx (bus); wraps hurt() (the hitter's position) and sfx() (the held sting). Nothing is saved. */

const AP={on:0,t:0,K:1,hold:.12,x:0,y:0,r:13,ang:-Math.PI/2,known:0,cur:0,pc:[],ticks:[],ti:0,snd:0,sting:0,stT:0,
  hx:NaN,hy:NaN,hR:null,R:null,flash:1,cell:null,soft:null,lo:0,drawn:0,kill:0,n:0};
const AP_MAXP=16,AP_SHELL=6,AP_CONE=140*Math.PI/180,AP_FLY=.9,AP_TICKS=8,AP_GOLD=2.39996;
const apOn=()=>typeof v2==='function'&&v2('apart');

/* ---------- the hitter's position: hurt()'s x, y for a hit that landed (run-only) ---------- */
if(typeof hurt==='function'){const h0=hurt;hurt=function(n,x,y,src){if(!R||!apOn())return h0.apply(this,arguments);
  const hn=R.hitN|0,px=AP.hx,py=AP.hy,pr=AP.hR;AP.hx=+x;AP.hy=+y;AP.hR=R;/* set before the hit: a run-ending hit reaches gameOver inside it */
  try{return h0.apply(this,arguments)}finally{if(R&&(R.hitN|0)===hn){AP.hx=px;AP.hy=py;AP.hR=pr}}}}
/* the gameOver sting, held until 0.25 s after the break */
if(typeof sfx==='function'){const s0=sfx;AP.s0=s0;sfx=function(n,o){if(n==='gameOver'&&AP.sting===1){AP.sting=2;AP.go=o;const run=AP.R;
    setTimeout(()=>{if(AP.sting===2&&AP.R===run&&state==='over'&&!document.hidden){AP.sting=3;s0('gameOver',o)}},Math.round((AP.stT+1)*1000));return}
  return s0.apply(this,arguments)}}
/* the sting from the break's clock; a hidden page plays nothing, so it waits */
function apSting(){if(AP.sting===2&&AP.t>=AP.stT&&!document.hidden){AP.sting=3;AP.s0('gameOver',AP.go)}}

/* ---------- hashes ---------- */
function apH(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
const apR=(seed,i)=>{let h=Math.imul(seed^Math.imul(i+1,0x9e3779b1),0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296};

/* ---------- piece paths (each starts with beginPath, around the piece's own centre) ---------- */
function apShellPath(p){const r=p.br,ri=r*.36,m=p.m,h=p.h,z1=p.z1,z2=p.z2,ox=-p.cx0,oy=-p.cy0;
  return c=>{c.beginPath();c.arc(ox,oy,r,m-h,m+h);
    const rm=(r+ri)/2,a1=m+h+z1,a2=m-h+z2;
    c.lineTo(ox+Math.cos(a1)*rm,oy+Math.sin(a1)*rm);c.lineTo(ox+Math.cos(m+h)*ri,oy+Math.sin(m+h)*ri);
    c.arc(ox,oy,ri,m+h,m-h,true);c.lineTo(ox+Math.cos(a2)*rm,oy+Math.sin(a2)*rm);c.closePath()}}
function apCog(r0,r1,nT){const hw=TAU/nT*.27,ri=Math.max(3,r0-6.5);
  return c=>{c.beginPath();for(let i=0;i<nT;i++){const a=i*TAU/nT+.2;c.lineTo(Math.cos(a-hw*1.9)*r0,Math.sin(a-hw*1.9)*r0);
    c.lineTo(Math.cos(a-hw)*r1,Math.sin(a-hw)*r1);c.lineTo(Math.cos(a+hw)*r1,Math.sin(a+hw)*r1);c.lineTo(Math.cos(a+hw*1.9)*r0,Math.sin(a+hw*1.9)*r0)}
    c.closePath();c.moveTo(ri,0);c.arc(0,0,ri,0,-TAU,true);c.closePath()}}
function apHoop(rx,ry,w){const o=w/2;return c=>{c.beginPath();c.ellipse(0,0,rx+o,ry+o,0,0,TAU);c.moveTo(rx-o,0);c.ellipse(0,0,rx-o,Math.max(1,ry-o),0,0,-TAU,true);c.closePath()}}
const apTri=(x0,hw,x1)=>c=>{c.beginPath();c.moveTo(x0,-hw);c.lineTo(x1,0);c.lineTo(x0,hw);c.closePath()};
const apGem=g=>c=>{c.beginPath();c.moveTo(4.9*g,0);c.lineTo(-1.1*g,3.8*g);c.lineTo(-4.9*g,0);c.lineTo(-1.1*g,-3.8*g);c.closePath()};
const apStud=h=>c=>rrectC(c,-h,-h,2*h,2*h,1.8);
const apNut=s=>c=>{c.beginPath();for(let i=0;i<6;i++){const a=i*TAU/6-Math.PI/2;i?c.lineTo(Math.cos(a)*s,Math.sin(a)*s):c.moveTo(Math.cos(a)*s,Math.sin(a)*s)}c.closePath()};
const apFin=L=>c=>{c.beginPath();c.moveTo(-L*.5,-5);c.lineTo(L*.5,-1.4);c.lineTo(L*.5-1.8,1.8);c.lineTo(-L*.5,4.4);c.closePath()};

/* ---------- the build parts on the hero comet, as loose pieces (qbParts / qbBake / drawHero geometry) ---------- */
function apParts(r){const L=[];if(typeof qbOn!=='function'||!qbOn()||!R.cards||typeof qbParts!=='function')return L;
  const P=qbParts();if(!P||!P.n)return L;const g=P.g,f=hero.face||0;
  const add=(kind,col,s,a,d,rot,path,dark)=>L.push({kind,col,dark:dark||null,s,ox:Math.cos(a)*d,oy:Math.sin(a)*d,a0:rot,path});
  if(P.fuse.length){const nT=Math.min(16,6+2*P.fuse.length),r0=r+5.5,r1=r+11+1.5*Math.min(4,P.fuse.length)/4;add('cog','#a3aec8',r1,0,0,0,apCog(r0,r1,nT))}
  if(P.ring){const w=Math.min(5.4,2.6+.7*P.ring);add('ring','#6fe3c8',r+11,Math.PI/2,1,-.42,apHoop(r+11,(r+11)*.4,w))}
  if(P.nose||P.pierce){const Ln=(6+2.4*Math.min(P.nose+(P.pierce?2:0),6))*g,len=Ln+4;add('nose','#d6d0ff',len*.5+2,f,r-4+len*.38,f,apTri(-len*.38,6.4,len*.62),'#9d92d8')}
  if(P.fin){const n=P.fin>=7?5:P.fin>=3?3:1,len=(7+1.6*Math.min(P.fin,8))*g,sp=[0,.6,-.6,1.1,-1.1],col=heroPal(heroCol()).side;
    for(let i=0;i<n;i++){const a=f+Math.PI+sp[i],Lf=(i?len*.75:len)+3;add('fin',col,Lf*.5+1.5,a,r-3+Lf*.5,a,apFin(Lf))}}
  P.gem.forEach((col,i)=>{const a=-2.1+i*AP_GOLD*1.03;add('gem',col,5*g,a,r+3.6,a,apGem(g))});
  const sl=Math.min(3,P.spk.length*.3);
  P.spk.forEach((col,i)=>{const a=-.8+i*AP_GOLD,x1=(9+sl)*g;add('spk',col,x1*.5+1,a,r-1+x1*.4,a,apTri(-x1*.4-1,4.2*g,x1*.6))});
  P.std.forEach((col,i)=>{const a=2.5+i*AP_GOLD,h=3.3*g;add('std',col,h*1.2,a,r+2.6,a,apStud(h))});
  P.bead.forEach((o,i)=>{const s=Math.min(4.8,3.4+.45*Math.min(o.L,3)),a=gT*1.3+i*AP_GOLD;add('bead',o.c,s,a,r+17,0,apNut(s))});
  L.forEach((p,i)=>p.i=i);L.sort((a,b)=>b.s-a.s||a.i-b.i);return L}

/* a free spot along angle a from (x0,y0): the distance d, else nearer, else farther (then a little hashed extra); -1: none */
function apSpot(x0,y0,a,d,s,free,lim,h){const c=Math.cos(a),sn=Math.sin(a);if(free(x0+c*d,y0+sn*d,s))return d;
  for(let q=d-4;q>=10;q-=4)if(free(x0+c*q,y0+sn*q,s))return q;
  for(let q=d+4;q<=lim+24;q+=4)if(free(x0+c*q,y0+sn*q,s)){const e=q+h*14;return free(x0+c*e,y0+sn*e,s)?e:q}
  return -1}
/* ---------- the break ---------- */
/* the Curtain Call's stage in world units (curtain.js ccLay: the toy, 104 px, at the arena's centre column; its heap under it) */
function apStage(){if(!AP.cur||typeof ccLay!=='function')return null;try{const L=ccLay(),k=Math.max(.3,SC);
  return{cx:(L.tx-OX)/k,x0:(L.tx-62-OX)/k,x1:(L.tx+62-OX)/k,y0:(L.ty-60-OY)/k,y1:(L.ty+76-OY)/k,t0:(L.ty-108-OY)/k,t1:(L.ty-64-OY)/k}}catch(e){return null}}
function apClear(){AP.on=0;AP.bk=0;AP.pc.length=0;AP.ticks.length=0;AP.sting=0;AP.R=null}
function apStart(){
  const x=hero.x,y=hero.y,r=hero.r,col=heroCol(),P=heroPal(col),lo=lowFx(),soft=!G.set.flash;
  AP.R=R;AP.x=x;AP.y=y;AP.r=r;AP.lo=lo;AP.t=0;AP.ti=0;AP.snd=0;AP.n++;
  /* the hit direction: away from where the hit came from; straight up when unknown */
  const known=AP.hR===R&&isFinite(AP.hx)&&isFinite(AP.hy)&&Math.hypot(x-AP.hx,y-AP.hy)>1.5;
  AP.known=known?1:0;AP.ang=known?Math.atan2(y-AP.hy,x-AP.hx):-Math.PI/2;
  AP.cur=typeof CC==='object'&&CC&&CC.over?1:0;AP.K=AP.cur?1:.56;AP.hold=.12*AP.K;
  const deg=Math.round(AP.ang*180/Math.PI),seed=apH([G.tot&&G.tot.ends|0,R.wave|0,R.kills|0,Math.round((R.time||0)*60),R.daily||'',R.hero||'',deg].join('|'));
  AP.seed=seed;
  /* the white hold: the flash ball cell; Soft: the comet's own colours lightened 40% */
  const ti=R.hero==='titan',lw=ti?3.2:2.8,rr0=ti?19:14;
  AP.cell=soft?{ball:toneH(P.ball,.4),side:toneH(P.side,.4),deep:toneH(P.deep,.4),lw,r:rr0}:{ball:P.ball,side:P.side,deep:P.deep,lw,r:rr0,fl:true};
  AP.soft=soft;AP.flash=soft?0:1;
  /* the pieces: build parts (largest first, at most 16) and the 6 shell pieces; lowFx: 6 in all */
  let parts=apParts(r);const np=lo?Math.min(2,parts.length):Math.min(AP_MAXP,parts.length);parts=parts.slice(0,np);
  const ns=lo?6-np:AP_SHELL,shell=[],h=Math.PI/ns;
  for(let j=0;j<ns;j++){const m=AP.ang+Math.PI/ns+j*TAU/ns,br=r*1.1,rc=br*.7,lit=Math.cos(m+2.36)>-.2,p={kind:'shell',col:lit?P.ball:P.mid,dark:lit?P.mid:P.side,s:br*.62,br,m,h,
      z1:(apR(seed,90+j)-.5)*.5,z2:0,cx0:Math.cos(m)*rc,cy0:Math.sin(m)*rc};shell.push(p)}
  for(let j=0;j<ns;j++){const p=shell[j];p.z2=shell[(j+ns-1)%ns].z1;p.ox=p.cx0;p.oy=p.cy0;p.a0=0;p.path=apShellPath(p)}
  const L=parts.concat(shell),n=L.length,smax=L.reduce((m,p)=>Math.max(m,p.s),1);
  /* landing spots: a stratified 140 degree cone (a hashed order, so neighbours in the list do not fly side by side); every
     piece keeps an angle inside the cone and finds a free spot (apSpot) */
  const ord=L.map((p,i)=>[apR(seed,200+i),i]).sort((a,b)=>a[0]-b[0]);
  const dmax=Math.min(86,98/Math.max(.3,SC)),m0=12,stg=apStage(),tr=[],lim=116/Math.max(.3,SC),half=AP_CONE/2;
  const free=(px,py,s)=>px>=m0&&px<=AW-m0&&py>=m0&&py<=AH-m0&&Math.hypot(px-x,py-y)<=lim&&
    !(stg&&(px>stg.x0-s*.6&&px<stg.x1+s*.6&&py>stg.y0-s*.6&&py<stg.y1+s*.6||py>stg.t0-s*.5&&py<stg.t1+s*.5));
  /* flight times by a second hashed rank, so the pieces touch down one after another (each its own tick) */
  L.map((p,i)=>[apR(seed,800+i),i]).sort((a,b)=>a[0]-b[0]).forEach((o,k)=>tr[o[1]]=k);
  ord.forEach((o,k)=>{const p=L[o[1]],h1=apR(seed,300+o[1]),h2=apR(seed,400+o[1]),h3=apR(seed,500+o[1]),h4=apR(seed,600+o[1]),big=p.s/smax;
    const x0=x+p.ox,y0=y+p.oy,d=(18+(dmax-18)*(.25+.75*h2))*(1-.3*big);
    let a=AP.ang+clamp(((k+.5)/n-.5)*AP_CONE+(h1-.5)*.18,-half,half),q=apSpot(x0,y0,a,d,p.s,free,lim,h2);
    for(let j=1;q<0&&j<=28;j++){const da=(j+1>>1)*5*Math.PI/180*(j&1?1:-1)*(h1<.5?1:-1),b=a+da;if(Math.abs(b-AP.ang)>half+1e-9)continue;q=apSpot(x0,y0,b,d,p.s,free,lim,h2);if(q>=0){a=b;p.tu=1}}
    if(q<0){a=AP.ang+(h1<.5?-half:half);q=Math.min(d,lim*.9);p.pu=1}/* the whole cone is blocked: its edge */
    p.x0=x0;p.y0=y0;p.x1=clamp(x0+Math.cos(a)*q,m0,AW-m0);p.y1=clamp(y0+Math.sin(a)*q,m0,AH-m0);
    p.T=(.6+.4*Math.min(1,(tr[o[1]]+.6*h3)/n))*AP_FLY*AP.K;p.Z=(12+18*h4)*(1-.45*big);
    p.w=lo?0:(h1-.5)*2*(big>.6?2.4:5.5);p.big=big;p.land=AP.hold+p.T*.5;
    p.o=lo?null:{col:p.col,dark:p.dark||toneS(p.col,'b'),side:toneS(p.col,'s'),lw:p.kind==='shell'?1.8:1.4,k:.9,drop:1,rot:0,fl:false}});
  AP.pc.length=0;for(const p of L)AP.pc.push(p);
  /* one tick per landing piece, at least 20 ms apart, at most 8 */
  const lands=L.slice().sort((a,b)=>a.land-b.land);AP.ticks.length=0;let last=-1;
  for(const p of lands){if(AP.ticks.length>=AP_TICKS)break;if(p.land-last<.02)continue;AP.ticks.push({t:p.land,p});last=p.land}
  AP.on=1;AP.stT=AP.hold+.25;AP.sting=1;
  /* the frozen look of old: the comet's own death bits (still at its centre) and the red ring go; the red flash turns warm */
  let k=0;for(const q of PT)if(q.x===x&&q.y===y&&q.life>0){q.life=0;k++}AP.kill=k;
  for(let i=RING.length-1;i>=0;i--){const q=RING[i];if(q.x===x&&q.y===y&&q.col==='#ff4d6d'&&q.t===0)RING.splice(i,1)}
  if(flashC==='255,61,74')flashC='255,240,214'}
FSH.on('runEnd',()=>{apClear();if(!apOn()||!R||R.hp>0||!hero||!hero.gone||state!=='over')return;apStart()});
for(const nm of ['newRun','reset','leave'])FSH.on(nm,()=>{apClear();AP.hx=AP.hy=NaN;AP.hR=null});

/* ---------- drawing (world space, after the comets) ---------- */
const apE3=u=>u<=0?0:u>=1?1:1-(1-u)*(1-u)*(1-u);
function apZ(u,Z){return u<=0||u>=.8?0:u<.5?Z*Math.sin(Math.PI*u/.5):Z*.2*Math.sin(Math.PI*(u-.5)/.3)}
function apPiece(c,p,x,y,rot,white){
  if(p.o){p.o.rot=rot;p.o.fl=white;c.save();c.translate(x,y);toyFlat(c,p.path,p.o);c.restore()}
  else{c.save();c.translate(x,y);c.rotate(rot);p.path(c);c.fillStyle=p.col;c.fill();c.lineJoin='round';c.strokeStyle=INK;c.lineWidth=1.4;c.stroke();c.restore()}}
const apShadow=(c,p,gx,gy,z)=>{const s=Math.max(3,p.s),f=1-z/(3*p.Z+30);shadowAt(c,gx+.1*s,gy+.55*s,s*f,s*.42*f,.34)};
/* every piece at rest: bake shadows and pieces once into one canvas sized to their bounds (k device px per world unit) */
function apBake(k){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of AP.pc){const e=p.s*1.7+6;x0=Math.min(x0,p.x1-e);y0=Math.min(y0,p.y1-e);x1=Math.max(x1,p.x1+e);y1=Math.max(y1,p.y1+e)}
  const w=Math.ceil((x1-x0)*k)+2,h=Math.ceil((y1-y0)*k)+2;if(!(w>2&&h>2&&w*h<4e6))return;
  const cv=AP.bcv||(AP.bcv=document.createElement('canvas'));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  const c=cv.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);c.setTransform(k,0,0,k,-x0*k,-y0*k);c.lineJoin='round';c.setLineDash([]);c.globalAlpha=1;
  for(const p of AP.pc)apShadow(c,p,p.x1,p.y1,0);
  for(const p of AP.pc)apPiece(c,p,p.x1,p.y1,p.a0+p.w,false);
  AP.bk=1;AP.bx=x0;AP.by=y0;AP.bw=w/k;AP.bh=h/k;AP.bkS=SC;AP.bkD=DPR;AP.bakes=(AP.bakes|0)+1}
function apHoldDraw(t){const x=AP.x,y=AP.y,r=AP.r,ca=Math.cos(AP.ang),sa=Math.sin(AP.ang),k=apE3(t/(.04*AP.K)),a=.24*k,s1=1-a,s2=1/s1;AP.sqA=a;AP.ph=0;AP.mv=AP.pc.length;
  shadowAt(cx,x+.1*r,y+.62*r,1.15*r,.55*r,.38);
  for(const p of AP.pc)if(p.kind!=='shell')apPiece(cx,p,x+p.ox,y+p.oy,p.a0,false);
  cx.save();cx.translate(x+ca*1.5*k,y+sa*1.5*k);cx.transform(s1*ca*ca+s2*sa*sa,(s1-s2)*ca*sa,(s1-s2)*ca*sa,s1*sa*sa+s2*ca*ca,0,0);
  tStamp(ballCell(AP.cell),0,0,r/TREF);cx.restore()}
FSH.on('drawOverFx',rdt=>{if(!AP.on)return;
  if(!apOn()||state!=='over'||AP.R!==R){apClear();return}
  apSting();
  const t=AP.t,H=AP.hold,ga=cx.globalAlpha;cx.save();cx.setLineDash([]);cx.globalAlpha=1;cx.lineJoin='round';cx.lineCap='butt';try{
  if(t<H)apHoldDraw(t);
  else{const tb=t-H,lo=AP.lo;
    if(!AP.snd){AP.snd=1;sfx('apThump',{vol:.9});sfx('apCrack',{vol:.85,pan:clamp((AP.x-AW/2)/(AW/2),-1,1)*.5})}
    /* the crack: a cream ring that thins out, and (not lowFx) five short white dashes in the cone */
    const q=tb/(.17*AP.K);if(q<1){const rad=AP.r*(1+1.3*apE3(q)),w=4*(1-q)+.5;disc(AP.x,AP.y,rad);cx.lineWidth=w+2.4;cx.strokeStyle=INK;cx.stroke();cx.lineWidth=w;cx.strokeStyle='#fff1d6';cx.stroke();
      if(!lo){cx.lineCap='round';for(let i=0;i<5;i++){const a=AP.ang+(i/4-.5)*AP_CONE*.8,d0=AP.r*1.3+4+20*apE3(q),d1=d0+8*(1-q)+2,c=Math.cos(a),s=Math.sin(a);
        cx.beginPath();cx.moveTo(AP.x+c*d0,AP.y+s*d0);cx.lineTo(AP.x+c*d1,AP.y+s*d1);cx.lineWidth=5.2;cx.strokeStyle=INK;cx.stroke();cx.lineWidth=2.6;cx.strokeStyle='#ffffff';cx.stroke()}}}
    /* at rest: the baked cell; else shadows first (all), then the pieces: build parts under the shell */
    if(AP.bk&&(AP.bkS!==SC||AP.bkD!==DPR))AP.bk=0;
    if(AP.bk){cx.drawImage(AP.bcv,0,0,AP.bcv.width,AP.bcv.height,AP.bx,AP.by,AP.bw,AP.bh);AP.ph=1;AP.mv=0;AP.sqA=0;AP.stamped=(AP.stamped|0)+1}
    else{
    for(const p of AP.pc){const u=tb/p.T,e=apE3(u);apShadow(cx,p,p.x0+(p.x1-p.x0)*e,p.y0+(p.y1-p.y0)*e,apZ(u,p.Z))}
    const white=AP.flash&&tb<.05*AP.K;let mv=0;
    for(const p of AP.pc){const u=tb/p.T;if(u<1)mv++;const e=apE3(u),gx=p.x0+(p.x1-p.x0)*e,gy=p.y0+(p.y1-p.y0)*e,z=apZ(u,p.Z),rot=p.a0+p.w*(1-Math.pow(1-Math.min(1,u),2));
      apPiece(cx,p,gx,gy-z,rot,!!white)}
    if(!mv&&q>=1){const m=cx.getTransform();apBake(Math.hypot(m.a,m.b))}
    AP.ph=1;AP.mv=mv;AP.sqA=0}
    /* the ticks: a dull falling tick as each listed piece first touches down */
    while(AP.ti<AP.ticks.length&&t>=AP.ticks[AP.ti].t){const o=AP.ticks[AP.ti++],p=o.p;sfx('apTick',{vol:.55+.35*p.big,pitch:1.2-.35*p.big,pan:clamp((p.x1-AW/2)/(AW/2),-1,1)*.6})}}
  }finally{cx.restore();cx.globalAlpha=ga}
  AP.drawn++;AP.t+=rdt>0?Math.min(rdt,.05):1/60});
