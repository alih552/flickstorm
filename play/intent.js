'use strict';
/* Flickstorm 2.0q "Tables with intent" (PLAN-2.0 7e, "P3, tables with intent (lane QA follow-up)" items g, h and d; flag
   `intent`; research note videos/2026-12-21/Uo9-IcHhq_w ideas 2, 4 and 5). Three parts, each with its own switch:
   g. Pieces land as pieces (drawing and sound only). A generated table (arena.js, ARN) pops in piece by piece, in the order
      the generator placed them: piece k starts at k x IN_PG (90 ms), its posts IN_PP (40 ms) apart along the piece's shape
      (left to right for rows and columns, centre out for arcs, triangles and other shapes). Each post scales in over IN_POP
      (0.24 s) with a small overshoot, a dust ring as it lands (not on lowFx), and each piece plays one soft clack (voice
      pcClack, pitch a step up per piece, a little brighter or duller per land). Every post starts by IN_MAXD (0.18 s):
      a longer schedule (3+ pieces) is squeezed evenly, so each post is grown when it turns solid at 0.3 s. Only the drawing reads b.pd (render.js drawObs / drawShadows):
      collision, the aim preview and every game rule keep reading b.t exactly as before, so the posts are solid from the
      same frame as master (b.t >= .3).
   h. Hazard lamps (drawing only). Each hazard lights the floor around it: lava vents a warm amber pool (radius 1.7 r), ice
      fields a cool pale rim (r .. 1.25 r), portals a pool in their own colour (2.4 r: the first violet, its pair green, as render.js draws them). Never red
      or the telegraph colour (amber hue ~36 deg, far from the STYLE red #ff3d4a and the telegraph #ff4a50). The pools are
      baked once per table into one small offscreen layer (1 px per arena unit, the pools' box only; one radial gradient per
      hazard at bake time) and drawn with one drawImage a frame, at the start of the world pass (over the floor marks, under the
      hazards and everything else). A vent's pool brightens with its own existing warning and eruption (eased, never leading the tell):
      one extra drawImage of a baked pool cell for each vent that is warning or erupting. lowFx: the baked layer only, no
      pulse. The pools are light colours at alpha .36-.40 (a warning vent up to .62), source-over, so they only lighten or warm
      the floor and the darkest-floor rule (moodchk) keeps.
   d. Guard Post (gameplay: it moves a bumper). On a generated fort wave arena.js keeps one bumper (the farthest from the
      fort's centre; or the table had one post). This lane then stands that bumper in front of the fort's tower nearest the
      comet, on the line from the comet's wave-start spot to that tower: at the first point of that line where the post's edge
      is D u clear of every fort block, D = 45, 55, then 70 (with the base comet, r 14, the 45 try always fails the gap rule
      below, so posts stand 55 or 70 u off); each D also tried on lines 12 and 24 u to either side (the post still clips the
      direct flick: comet + post radii ~29 u), then the same for the second nearest tower, then the fort's centre. Every try must keep arena.js's fairness rules: wall margins and spawn bands
      (AR_MX/AR_MY), the first-flick lane (ARN.lane, 3 comet radii plus its radius), an edge gap of 2 comet radii + 20 u to
      every fort block (no sealed pocket), 18 u to every hazard, 30 u to the comet, and no 3-sided pocket made by the post
      with fort blocks and walls. If no try fits, the bumper stays where arena.js put it (today's farthest spot).
      Switch: IN_GUARD (1: on for players; a ?test page can turn it off with &noguard, or on with &guard when held).
   No rnd(), rr(), ri(), pick() or Math.random anywhere: the Guard Post is pure geometry, the drawing uses hashes and the
   game clock, the sound reads no random draws (audio.js voices use their own generator). v2r('intent'): never in the Daily
   Rift (it keeps today's tables anyway); ?test pages need &v2 or &intent; &v2off=intent = master. No player text, nothing
   saved. Hooks: obs, arena, update, newRun (bus); WORLD_LAYERS (render.js); b.pd / b.pq on OBS posts (read by render.js). */

const IN_PG=.09,IN_PP=.04,IN_POP=.24,IN_MAXD=.18,IN_GD=[45,55,70],IN_GO=[0,12,-12,24,-24];
/* (d) Guard Post for players: 1 = on, 0 = held (code kept; a ?test page can still try it with &guard) */
const IN_GUARD=1;
const IN={P:[],land:0,ring:1,c:null,box:null,h0:null,n:0,x0:0,vc:null,vr:0,lit:new WeakMap(),off:0};
const inOn=()=>typeof v2r==='function'&&v2r('intent');
const inGuardOn=()=>inOn()&&(TEST&&/[?&]guard\b/.test(location.search)||!!IN_GUARD&&!(TEST&&/[?&]noguard\b/.test(location.search)));

/* ---------- g. pieces land as pieces ---------- */
/* the size of each placed piece, from arena.js's library (ARN.ids is in placement order, OBS holds the posts in that order) */
function inSizes(ids){const out=[];for(const id of ids){const p=AR_P.find(q=>q.id===id);out.push(p?p.b.length:1)}return out}
/* the post order inside one piece: a straight piece (row, column, diagonal) left to right (then top down), any other shape
   centre out (nearest the piece's centre first, then left to right) */
function inOrder(P){if(P.length<2)return P.slice();
  const a=P[0],b=P[P.length-1],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
  let line=true;for(const q of P)if(Math.abs((q.x-a.x)*dy-(q.y-a.y)*dx)/L>2){line=false;break}
  const s=P.slice();
  if(line)s.sort((p,q)=>p.x-q.x||p.y-q.y);
  else{let cx0=0,cy0=0;for(const q of P){cx0+=q.x;cy0+=q.y}cx0/=P.length;cy0/=P.length;
    s.sort((p,q)=>(Math.hypot(p.x-cx0,p.y-cy0)-Math.hypot(q.x-cx0,q.y-cy0))||p.x-q.x)}
  return s}
/* tag the generated posts with their piece (arena.js's 'obs' handler ran first: arGenW === w only on a generated table) */
FSH.on('obs',w=>{IN.P.length=0;
  if(!inOn()||arGenW!==w||!ARN||ARN.w!==w)return;
  const sz=inSizes(ARN.ids);let i=0;
  for(let k=0;k<sz.length;k++)for(let j=0;j<sz[k]&&i<OBS.length;j++,i++)OBS[i].pq=k});
/* after the fort and arena.js's trim (and the Guard Post below): the pop schedule. b.pd = the post's draw delay (s) */
function inSchedule(w){IN.P.length=0;
  const tagged=OBS.filter(b=>b.pq!=null);if(!tagged.length||!inOn())return;
  IN.land=Math.max(0,R.biome|0)%4;
  const by=new Map();for(const b of tagged){let a=by.get(b.pq);if(!a)by.set(b.pq,a=[]);a.push(b)}
  const ks=[...by.keys()].sort((a,b)=>a-b);let mx=0;
  ks.forEach((k,rank)=>{const P=inOrder(by.get(k));P.forEach((b,j)=>{b.pd=rank*IN_PG+j*IN_PP;mx=Math.max(mx,b.pd)});IN.P.push({b:P[0],rank,n:P.length,done:0})});
  /* every post starts by IN_MAXD (0.18 s), so it is well grown (>= its full radius from s = .5) when it turns solid at b.t .3:
     a longer schedule (3+ pieces) is squeezed evenly, keeping the order and the ratio of the 90/40 ms steps */
  if(mx>IN_MAXD){const f=IN_MAXD/mx;for(const b of tagged)b.pd*=f}
  IN.ring=!lowFx()}
/* one clack per piece as its first post lands (game clock b.t, so hit-stop and slow motion hold it as they hold the pop) */
FSH.on('update',()=>{if(!IN.P.length)return;let left=0;
  for(const p of IN.P){if(p.done)continue;if(OBS.indexOf(p.b)<0){p.done=1;continue}
    if(p.b.t>=p.b.pd){p.done=1;sfx('pcClack',{vol:.55,pitch:Math.pow(2,[0,2,4,7,9][Math.min(4,p.rank)]/12)*[1,1.12,.9,1.06][IN.land],size:IN.land/3})}else left++}
  if(!left)IN.P.length=0});
/* the pop: a scale-in with a small overshoot (back-out), 0..1 over IN_POP from the post's own delay */
function inPop(b){const s=clamp((b.t-b.pd)/IN_POP,0,1);if(s>=1)return 1;const u=s-1;return 1+2.4*u*u*u+1.4*u*u}
/* dust rings as posts land (floorFx: after the posts): a soft ring in the floor's shade colour and its dust colour */
FSH.on('drawFloorFx',()=>{if(!IN.ring||!OBS.length||!inOn())return;
  let on=false;const f=FLOOR[Math.max(0,R.biome|0)%FLOOR.length];
  for(const b of OBS){if(b.pd==null)continue;const u=(b.t-b.pd-IN_POP*.45)/.3;if(u<0||u>=1)continue;
    if(!on){on=true;cx.save();cx.setLineDash([])}
    const r=b.r*(1.02+.85*u),a=(1-u)*(1-u);
    cx.globalAlpha=a*.4;cx.strokeStyle='rgb('+f.sh+')';cx.lineWidth=3.2*(1-u)+.8;disc(b.x,b.y+2,r);cx.stroke();
    cx.globalAlpha=a*.75;cx.strokeStyle=f.dust;cx.lineWidth=1.6*(1-u)+.4;disc(b.x,b.y+1,r+1.5);cx.stroke()}
  if(on){cx.restore();cx.globalAlpha=1}});

/* ---------- h. hazard lamps ---------- */
/* kind -> [colour 'r,g,b', pool radius x r, peak alpha at rest, inner (0 = a pool from the centre; > 0 a rim from inner x r)] */
const IN_LAMP={vent:['255,170,64',1.7,.4,0],ice:['226,250,255',1.25,.4,.82],portal:['178,122,255',2.4,.36,0],portal2:['120,230,110',2.4,.36,0]};
const IN_VB=.22;/* a warning vent's extra alpha (rest .40 -> .62 at the eruption) */
function inPool(c,h,x,y,sc){/* each portal in its own colour (render.js: the first portal violet, its pair green) */
  const L=IN_LAMP[h.k==='portal'&&h!==HAZ.find(o=>o.k==='portal')?'portal2':h.k];if(!L)return;const R0=h.r*L[1]*sc,ri=h.r*L[3]*sc;
  const g=c.createRadialGradient(x,y,ri,x,y,R0);
  if(L[3]>0){/* a rim: clear inside, brightest just outside the edge, fading out */
    const e=(h.r*sc-ri)/(R0-ri);g.addColorStop(0,'rgba('+L[0]+',0)');g.addColorStop(Math.max(.01,e*.7),'rgba('+L[0]+','+(L[2]*.55)+')');g.addColorStop(Math.min(.99,e+.05),'rgba('+L[0]+','+L[2]+')');g.addColorStop(1,'rgba('+L[0]+',0)')}
  else{g.addColorStop(0,'rgba('+L[0]+','+L[2]+')');g.addColorStop(.55,'rgba('+L[0]+','+(L[2]*.7)+')');g.addColorStop(1,'rgba('+L[0]+',0)')}
  c.fillStyle=g;c.beginPath();c.arc(x,y,R0,0,TAU);c.fill()}
/* bake every pool of this table into the layer: the pools' box only, 1 px per arena unit */
function inBake(){IN.h0=HAZ[0]||null;IN.n=HAZ.length;IN.x0=HAZ[0]?HAZ[0].x:0;IN.box=null;
  let B=null;for(const h of HAZ){const L=IN_LAMP[h.k];if(!L)continue;const e=h.r*L[1]+1;
    if(!B)B=[h.x-e,h.y-e,h.x+e,h.y+e];else{B[0]=Math.min(B[0],h.x-e);B[1]=Math.min(B[1],h.y-e);B[2]=Math.max(B[2],h.x+e);B[3]=Math.max(B[3],h.y+e)}}
  if(!B)return;
  const x0=Math.max(0,Math.floor(B[0])),y0=Math.max(0,Math.floor(B[1])),x1=Math.min(AW,Math.ceil(B[2])),y1=Math.min(AH,Math.ceil(B[3]));if(x1<=x0||y1<=y0)return;
  IN.c=IN.c||document.createElement('canvas');IN.c.width=x1-x0;IN.c.height=y1-y0;
  const c=IN.c.getContext('2d');if(!c)throw 0;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,IN.c.width,IN.c.height);
  for(const h of HAZ)inPool(c,h,h.x-x0,h.y-y0,1);
  IN.box=[x0,y0,x1-x0,y1-y0]}
/* a vent's pool cell (baked once): the warm pool at full IN_VB strength, stamped over the layer while that vent warns */
function inVentCell(r){if(IN.vc&&IN.vr===r)return IN.vc;const e=Math.ceil(r*IN_LAMP.vent[1])+1,c=document.createElement('canvas');c.width=c.height=2*e;
  const q=c.getContext('2d');const L=IN_LAMP.vent,g=q.createRadialGradient(e,e,0,e,e,r*L[1]);
  g.addColorStop(0,'rgba('+L[0]+',1)');g.addColorStop(.55,'rgba('+L[0]+',.7)');g.addColorStop(1,'rgba('+L[0]+',0)');q.fillStyle=g;q.fillRect(0,0,2*e,2*e);
  IN.vc=c;IN.vr=r;return c}
function inLamps(rdt){try{inLamps0(rdt)}catch(e){cx.globalAlpha=1;IN.off=1;IN.c=null;IN.box=null}}
function inLamps0(rdt){
  if(IN.off||!HAZ.length||!inOn())return;
  if(IN.h0!==HAZ[0]||IN.n!==HAZ.length||IN.x0!==HAZ[0].x)inBake();
  const B=IN.box;if(!B)return;
  const fade=Math.min(1,HAZ[0].t/.5);if(fade<=0)return;
  cx.globalAlpha=fade;cx.drawImage(IN.c,B[0],B[1],B[2],B[3]);
  if(!lowFx()){const k=1-Math.exp(-(rdt||0)*7);
    for(const h of HAZ){if(h.k!=='vent')continue;
      /* follows the vent's own phases: up while it warns (ph 1) and erupts (ph 2), back down after */
      const tg=h.ph===2?1:h.ph===1?.75:0;let v=IN.lit.get(h)||0;v+=(tg-v)*k;if(v<.004&&!tg)v=0;IN.lit.set(h,v);
      if(v<=0)continue;const c=inVentCell(h.r),e=c.width/2;cx.globalAlpha=fade*v*IN_VB;cx.drawImage(c,h.x-e,h.y-e)}}
  cx.globalAlpha=1}
/* first in the world pass, right after marks.js's floor marks (marks stay the first layer: markschk) */
{const i=WORLD_LAYERS.findIndex(l=>l[0]==='marks');WORLD_LAYERS.splice(i+1,0,['lamps',inLamps])}

/* ---------- d. Guard Post ---------- */
/* the nearest point of every fort block, and the gap from a post (x,y,r) to the nearest one */
function inBlkGap(blocks,x,y,r){let m=1e9;for(const k of blocks){const d=blkNear(k,x,y).d-r;if(d<m)m=d}return m}
/* a 3-sided pocket made by the post with fort blocks and walls (only spots the post itself hems in count) */
function inPocket(x0,y0,r,cr,blocks){const near=cr*2.5+3;
  for(let y=Math.max(cr,Math.floor((y0-r-near)/6)*6);y<=Math.min(AH-cr,y0+r+near);y+=6)for(let x=Math.max(cr,Math.floor((x0-r-near)/6)*6);x<=Math.min(AW-cr,x0+r+near);x+=6){
    const dp=Math.hypot(x-x0,y-y0)-r;if(dp<cr||dp>near)continue;
    const A=[Math.atan2(y0-y,x0-x)];let inb=false;
    for(const k of blocks){const q=blkNear(k,x,y);if(q.d<cr){inb=true;break}if(q.d<=near)A.push(Math.atan2(q.py-y,q.px-x))}
    if(inb)continue;
    if(x<=near)A.push(Math.PI);if(AW-x<=near)A.push(0);if(y<=near)A.push(-Math.PI/2);if(AH-y<=near)A.push(Math.PI/2);
    if(A.length<3)continue;
    A.sort((a,b)=>a-b);let g=A[0]+TAU-A[A.length-1];for(let i=1;i<A.length;i++)g=Math.max(g,A[i]-A[i-1]);
    if(g<Math.PI+.12)return true}
  return false}
/* every rule for a post at (x,y): '' or the broken rule */
function inGuardFair(x,y,r,cr,lane,blocks){
  if(x-r<AR_MX||x+r>AW-AR_MX||y-r<AR_MY||y+r>AH-AR_MY)return 'margin';
  if(lane&&arSegD(x,y,lane)<r+cr*3)return 'lane';
  if(inBlkGap(blocks,x,y,r)<cr*2+AR_GAP)return 'gap';
  for(const h of HAZ)if(Math.hypot(h.x-x,h.y-y)-h.r-r<18)return 'haz';
  if(hero&&Math.hypot(hero.x-x,hero.y-y)<hero.r+r+30)return 'comet';
  if(inPocket(x,y,r,cr,blocks))return 'pocket';
  return ''}
/* where the guard post would stand for this fort and comet (pure; tests call it too): {x,y,D,tx,ty,tower} or null */
function inGuardSpot(r,cr,hx,hy,lane,blocks,fcx,fcy){
  /* the targets: the nearest tower, then the second nearest, then the fort's centre */
  const tw=blocks.filter(k=>k.k==='tower').map(k=>({x:k.x,y:k.y,d:(k.x-hx)**2+(k.y-hy)**2})).sort((a,b)=>a.d-b.d).slice(0,2);
  const TS=tw.concat([{x:fcx,y:fcy,c:1}]);
  for(let ti=0;ti<TS.length;ti++){const tx=TS[ti].x,ty=TS[ti].y,dx=hx-tx,dy=hy-ty,L=Math.hypot(dx,dy);if(L<1)continue;
    const ux=dx/L,uy=dy/L,nx=-uy,ny=ux;
    for(const D of IN_GD)for(const o of IN_GO){
      /* the first point along the (offset) line whose edge gap to the fort reaches D, refined to within .02 u */
      const gp=q=>inBlkGap(blocks,tx+ux*q+nx*o,ty+uy*q+ny*o,r);
      let s=-1;for(let q=0;q<=L;q+=1){if(gp(q)>=D){s=q;break}}
      if(s<0)continue;
      if(s>0){let lo=s-1,hi=s;for(let i=0;i<8;i++){const m=(lo+hi)/2;if(gp(m)>=D)hi=m;else lo=m}s=hi}
      const x=tx+ux*s+nx*o,y=ty+uy*s+ny*o;
      if(!inGuardFair(x,y,r,cr,lane,blocks))return{x,y,D,o,s,tx,ty,ti,tower:!TS[ti].c}}}
  return null}
/* a generated fort wave: arena.js kept one post (ARN.kept), or the table had one post to begin with */
function inGuard(w){if(!inGuardOn()||!ARN||ARN.w!==w||OBS.length!==1||typeof FORT==='undefined'||!FORT||FORT.w!==w||!hero)return;
  const b=OBS[0],blocks=BLK.filter(k=>!k.dead&&k.fid===FORT.id);if(!blocks.length)return;
  const g=inGuardSpot(b.r,hero.r,hero.x,hero.y,ARN.lane,blocks,FORT.cx,FORT.cy);
  ARN.guard=g?{x:g.x,y:g.y,D:g.D,o:g.o,ti:g.ti,tx:g.tx,ty:g.ty,tower:g.tower,x0:b.x,y0:b.y}:0;
  if(g){b.x=g.x;b.y=g.y}}
/* after wreck.js's fort and arena.js's trim (both registered earlier, so they ran first) */
FSH.on('arena',w=>{inGuard(w);inSchedule(w)});
FSH.on('newRun',()=>{IN.P.length=0;IN.h0=null;IN.box=null});
