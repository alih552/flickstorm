'use strict';
/* Flickstorm 2.0q "Every run looks different" (lane QA, PLAN-2.0 7e P3 + its "P3, generated arenas (a)" addition).
   A normal wave's bumper table is generated instead of being one of the 10 fixed LAYOUTS (content.js):
   1. The first-flick lane first: a corridor from the comet's spot at wave start toward the upper middle of the arena
      (AW/2, AH*.36; toward AW/2, AH*.6 when the comet already sits near that point). No bumper comes within AR_LANE (3 comet
      radii, so the corridor is 3 comet diameters wide) plus its own radius of that segment.
   2. Then 2-4 slots from the land's library of handmade pieces (AR_P: {land, fp:'S'|'M'|'L', b:[[dx,dy,r],...]}), each placed
      at a seeded anchor and mirrored left/right and/or flipped up/down. Every land has its own character: Night Shallows
      likes open arcs and lone posts, Frozen Rift long straight rows and columns, Ember Wastes tight triangles, funnels and
      clumps, Void Garden zigzags, stepping stones and gates.
   3. Fairness, enforced on every placement (a piece that breaks a rule is tried elsewhere, then dropped): the lane stays
      clear; bumpers keep AR_MX u from the side walls and AR_MY u from the top and bottom (the enemies' entry bands and
      spawn space stay free, and the comet always fits between a bumper and a wall); the gap between two bumpers is wider than
      the comet plus a 20 u margin (no sealed pockets); no safe spot: no point where the comet fits is hemmed in on 3+ sides
      (bumpers, walls) within 2.5 comet radii (+3 u) with no opening wider than half a turn (+7 degrees: the generator is
   stricter than arenachk's own check).
   Balance (the owner: never easier): the table's bumper budget is the size of the LAYOUTS pick it replaces (mean
   3.1; the one-post pick stays one post, so 2-4 slots whenever the budget is 2+; a dropped piece only lowers it), every
   piece radius is 14-19 (mean about 15.1 against LAYOUTS' 15.8).
   Waves with no bumpers today (waves 1-2, the 15% roll) stay empty.
   Unchanged (today's layouts): boss waves, surprise waves (surpArena may replace them anyway), the Victory Lap, and the
   bumper cases (Rico, the Pinball twist/omen, Bumper King): their player picked bumpers on purpose, so they keep today's
   tables and two extra posts. Forts (wreck.js 'arena') and hazards (buildHaz) place after this as before.
   Forts: today a fort rarely fits round a fixed layout, so wreck.js clears the bumpers and the fort takes the wave; a
   generated table leaves the fort room, so on a wave whose table was generated and that got a fort (FORT.w===w) this lane's
   own 'arena' handler (after wreck.js's: arena.js loads later) keeps at most one bumper, the one farthest from the fort's
   centre (first in OBS order on a tie). Over many waves the bumper count after the full wave start stays at or below today's.
   rnd(): none here. game.js buildObs draws exactly what it draws today (rnd()<.85, pick(LAYOUTS), the rr jitters) and then
   emits 'obs'; the table is built from a mulberry() stream seeded by a hash of the pick and its jitters and the wave, so
   buildObs's draws are unchanged. Later draws in the wave start (hazard placement retries, which fort fits) depend on the
   bumper geometry and can differ from flag off, so seeded runs diverge from there. Gated by v2r('arena') (never
   in the Daily Rift; ?test pages need &v2 or &arena; &v2off=arena = today; &noargen keeps the land look with today's
   tables). No player text, nothing drawn, nothing saved.
   Balance (cycle 70, ebot V2=1, CAP 41, paired seeds against that null control; notes/cycle70): prog seeds 1-64 average wave
   23.53 -> 22.30, cap runs 16 -> 14, hearts lost per wave 0.468 -> 0.531, PAIR gate PASS; pooled 128 seeds (1-128) prog
   24.20 -> 23.57 and max 38.84 -> 37.75, both pooled gates PASS (tools/pairpool.cjs). One 64-seed block alone (prog 65-128)
   read easier on hearts per wave and peak Pressure while seeds 1-64 read harder on the same metrics: the split stream is
   that noisy, so judge pooled blocks. Closest metric: hearts lost per boss wave, 0.9 se lower over all 256 runs (boss waves
   keep today's tables; per boss it is mixed: wave 20 and 10 lower, 30 and 40 higher). */

const AR_MX=58,AR_MY=165,AR_GAP=20;
/* the pieces: dx,dy from the anchor, r. fp: S one post, M two, L three or four */
const AR_P=[
  /* 0 Night Shallows: open arcs and lone posts */
  {id:'n_post',land:0,fp:'S',b:[[0,0,17]]},
  {id:'n_big',land:0,fp:'S',b:[[0,0,19]]},
  {id:'n_buoy',land:0,fp:'S',b:[[0,0,14]]},
  {id:'n_pair',land:0,fp:'M',b:[[-50,0,15],[50,0,15]]},
  {id:'n_tilt',land:0,fp:'M',b:[[-42,-24,15],[42,24,15]]},
  {id:'n_mast',land:0,fp:'M',b:[[0,0,16],[0,-88,14]]},
  {id:'n_arc',land:0,fp:'L',b:[[-80,20,15],[0,-10,15],[80,20,15]]},
  {id:'n_bowl',land:0,fp:'L',b:[[-75,-15,14],[0,15,16],[75,-15,14]]},
  {id:'n_moon',land:0,fp:'L',b:[[-75,15,15],[-25,-60,15],[60,-70,15]]},
  {id:'n_wave',land:0,fp:'L',b:[[-120,30,14],[-45,-5,14],[45,-5,14],[120,30,14]]},
  /* 1 Frozen Rift: long straight rows and columns */
  {id:'f_post',land:1,fp:'S',b:[[0,0,16]]},
  {id:'f_chip',land:1,fp:'S',b:[[0,0,14]]},
  {id:'f_row2',land:1,fp:'M',b:[[-45,0,15],[45,0,15]]},
  {id:'f_col2',land:1,fp:'M',b:[[0,-50,15],[0,50,15]]},
  {id:'f_diag2',land:1,fp:'M',b:[[-40,-40,15],[40,40,15]]},
  {id:'f_row3',land:1,fp:'L',b:[[-90,0,14],[0,0,14],[90,0,14]]},
  {id:'f_col3',land:1,fp:'L',b:[[0,-90,14],[0,0,14],[0,90,14]]},
  {id:'f_diag3',land:1,fp:'L',b:[[-70,-60,15],[0,0,15],[70,60,15]]},
  {id:'f_elbow',land:1,fp:'L',b:[[-80,0,14],[0,0,14],[0,-80,14]]},
  {id:'f_row4',land:1,fp:'L',b:[[-123,0,14],[-41,0,14],[41,0,14],[123,0,14]]},
  /* 2 Ember Wastes: tight triangles, funnels and clumps */
  {id:'e_rock',land:2,fp:'S',b:[[0,0,17]]},
  {id:'e_cinder',land:2,fp:'S',b:[[0,0,15]]},
  {id:'e_clump',land:2,fp:'M',b:[[-42,0,16],[42,0,16]]},
  {id:'e_boulder',land:2,fp:'M',b:[[0,0,18],[66,-50,14]]},
  {id:'e_tri',land:2,fp:'L',b:[[0,-55,15],[-48,28,15],[48,28,15]]},
  {id:'e_tri2',land:2,fp:'L',b:[[0,-52,14],[-46,26,14],[46,26,14]]},
  {id:'e_hook',land:2,fp:'L',b:[[-55,35,15],[0,-30,15],[80,-20,14]]},
  {id:'e_funnel',land:2,fp:'L',b:[[-95,-45,15],[-42,15,14],[42,15,14],[95,-45,15]]},
  {id:'e_diamond',land:2,fp:'L',b:[[0,-60,14],[-50,0,14],[50,0,14],[0,60,14]]},
  /* 3 Void Garden: zigzags, stepping stones and gates */
  {id:'v_seed',land:3,fp:'S',b:[[0,0,16]]},
  {id:'v_bud',land:3,fp:'S',b:[[0,0,14]]},
  {id:'v_gate',land:3,fp:'M',b:[[-48,0,15],[48,0,15]]},
  {id:'v_steps2',land:3,fp:'M',b:[[-35,-45,15],[35,45,15]]},
  {id:'v_zig3',land:3,fp:'L',b:[[-70,25,15],[0,-25,15],[70,25,15]]},
  {id:'v_chev',land:3,fp:'L',b:[[-60,30,14],[0,-25,16],[60,30,14]]},
  {id:'v_steps3',land:3,fp:'L',b:[[-80,-50,14],[0,0,15],[80,50,14]]},
  {id:'v_zig4',land:3,fp:'L',b:[[-105,20,14],[-35,-30,14],[35,20,14],[105,-30,14]]},
  {id:'v_gates',land:3,fp:'L',b:[[-50,-45,14],[50,-45,14],[-50,45,14],[50,45,14]]},
];
/* the last generated table (tests and the lane's own record): w, land, piece ids, lane segment, budget */
let ARN=null,arGenW=0;
const arLand=w=>landOf(w);/* lands: the land playing wave w (identity: Math.floor((w-1)/10)%4) */
/* cycle 84, Bumper Works (land 4): it borrows Night Shallows' pieces (AR_LIB), and its flippers (pivots (48,640), (352,640)) and
   drain gap need the bottom band clear: no bumper reaches below AR_DRAIN there (AR_MY already keeps every table above
   AH-165 = 535; this is the land's own guard). Only land 4 changes; other lands draw the same mulberry stream as before */
const AR_LIB=l=>l===4?0:l,AR_DRAIN=540;
/* On for players (cycle 70). Held in cycle 67 (32 paired seeds read +14.6%), but cycle 68 showed that reading was mostly the
   split random stream; against a null control that splits the stream at the same wave (master + one rnd() at each wave >= 3),
   seeds 1-64 passed the one-sided gate (average wave 23.53 -> 22.30, cap runs 16 -> 14); a second block (seeds 65-128) failed it
   on hearts per wave by just over 1 se (noise from the split stream), and 256 pooled runs (prog + max) pass (notes/cycle70). A ?test page turns the tables off with &noargen
   (the land look stays) or with &v2off=arena (both off); &argen is accepted and changes nothing */
const AR_GEN=!(TEST&&/[?&]noargen\b/.test(location.search));
const arOn=()=>AR_GEN&&typeof v2r==='function'&&v2r('arena');
/* today's cases that keep LAYOUTS: boss, surprise, Victory Lap, Rico / Pinball / Bumper King */
const arKeep=boss=>boss||!WV||WV.boss||!!WV.sp||!!WV.lap||!R||R.hero==='rico'||dm('pinball')||lv('bumpking');
/* the lane: from the comet toward the upper middle (or the lower middle when the comet is already up there) */
function arLane(hx,hy){let tx=AW/2,ty=AH*.36;if(Math.hypot(hx-tx,hy-ty)<170)ty=AH*.6;return[hx,hy,tx,ty]}
function arSegD(px,py,L){const dx=L[2]-L[0],dy=L[3]-L[1],q=dx*dx+dy*dy||1,t=clamp(((px-L[0])*dx+(py-L[1])*dy)/q,0,1);return Math.hypot(px-L[0]-dx*t,py-L[1]-dy*t)}
/* every fairness rule on the whole table B ([{x,y,r}]); cr = comet radius, L = lane. Returns '' or the broken rule */
function arFair(B,cr,L,land){
  for(const b of B){
    if(b.x-b.r<AR_MX||b.x+b.r>AW-AR_MX||b.y-b.r<AR_MY||b.y+b.r>AH-AR_MY)return 'margin';
    if(land===4&&b.y+b.r>AR_DRAIN)return 'drain';
    if(arSegD(b.x,b.y,L)<b.r+cr*3)return 'lane'}
  for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],c=B[j];if(Math.hypot(a.x-c.x,a.y-c.y)-a.r-c.r<cr*2+AR_GAP)return 'gap'}
  return arPocket(B,cr)?'pocket':''}
/* a safe spot: a point where the comet fits, with 2+ bumpers (and walls) within 2.5 comet radii of its edge whose directions
   leave no opening of half a turn */
function arPocket(B,cr){const near=cr*2.5+3;if(B.length<2)return false;
  let bx0=1e9,bx1=-1e9,by0=1e9,by1=-1e9;for(const b of B){bx0=Math.min(bx0,b.x-b.r-near);bx1=Math.max(bx1,b.x+b.r+near);by0=Math.min(by0,b.y-b.r-near);by1=Math.max(by1,b.y+b.r+near)}
  for(let y=Math.max(cr,Math.floor(by0/6)*6);y<=Math.min(AH-cr,by1);y+=6)for(let x=Math.max(cr,Math.floor(bx0/6)*6);x<=Math.min(AW-cr,bx1);x+=6){
    const A=[];let nb=0,inb=false;
    for(const b of B){const d=Math.hypot(x-b.x,y-b.y)-b.r;if(d<cr){inb=true;break}if(d<=near){A.push(Math.atan2(b.y-y,b.x-x));nb++}}
    if(inb||nb<2)continue;
    if(x<=near)A.push(Math.PI);if(AW-x<=near)A.push(0);if(y<=near)A.push(-Math.PI/2);if(AH-y<=near)A.push(Math.PI/2);
    if(A.length<3)continue;
    A.sort((a,b)=>a-b);let g=A[0]+TAU-A[A.length-1];for(let i=1;i<A.length;i++)g=Math.max(g,A[i]-A[i-1]);
    if(g<Math.PI+.12)return true}
  return false}
/* the seed: a hash of today's draws (the LAYOUTS pick and its jitters) and the wave; no rnd() */
function arSeed(w,L){let h=(2166136261^Math.imul(w|0,2654435761))>>>0;const mix=v=>{h=Math.imul(h^(v|0),16777619)>>>0};
  mix(LAYOUTS.indexOf(L)+1);mix(L.length);for(const o of OBS){mix(Math.round(o.x*1000));mix(Math.round(o.y*1000))}mix(w*7919);return h}
/* build the table for wave w (L = today's pick) from the comet at (hx,hy) with radius cr; pure: returns {B,ids,lane,budget,drop} */
function arGen(w,L,hx,hy,cr,seed){
  const rng=mulberry(seed),land=arLand(w),lib=AR_P.filter(p=>p.land===AR_LIB(land)),lane=arLane(hx,hy);
  const budget=L.length;let rem=budget,slots=0,drop=0;const B=[],ids=[];
  for(let tries=0;tries<14&&slots<4&&rem>0;tries++){
    const maxN=rem-(slots===0&&budget>=2?1:0);
    const opts=lib.filter(p=>p.b.length<=maxN);if(!opts.length)break;
    /* the land's character: bigger pieces weigh more (n^3) */
    let tot=0;for(const p of opts)tot+=p.b.length**3;let u=rng()*tot,pc=opts[0];for(const p of opts){u-=p.b.length**3;if(u<=0){pc=p;break}}
    let placed=null;
    for(let k=0;k<16&&!placed;k++){
      /* mirrored and/or flipped, anchored anywhere the whole piece keeps the wall margins */
      const mx=rng()<.5?-1:1,my=rng()<.5?-1:1;let x0=-1e9,x1=1e9,y0=-1e9,y1=1e9;
      for(const q of pc.b){const dx=q[0]*mx,dy=q[1]*my;x0=Math.max(x0,AR_MX+q[2]-dx);x1=Math.min(x1,AW-AR_MX-q[2]-dx);y0=Math.max(y0,AR_MY+q[2]-dy);y1=Math.min(y1,AH-AR_MY-q[2]-dy)}
      if(x1<x0||y1<y0)continue;
      const ax=x0+rng()*(x1-x0),ay=y0+rng()*(y1-y0),add=pc.b.map(q=>({x:ax+q[0]*mx,y:ay+q[1]*my,r:q[2]}));
      if(!arFair(B.concat(add),cr,lane,land))placed=add}
    if(!placed){drop++;continue}
    B.push(...placed);ids.push(pc.id);rem-=pc.b.length;slots++}
  return{B,ids,lane,budget,drop,land}}
/* game.js buildObs, after today's draws: replace a normal wave's LAYOUTS table by a generated one */
FSH.on('obs',(w,boss,L)=>{
  if(!arOn()||!L||arKeep(boss))return;
  const cr=hero?hero.r:S.r,hx=hero?hero.x:AW/2,hy=hero?hero.y:AH*.72;
  const g=arGen(w,L,hx,hy,cr,arSeed(w,L));
  OBS.length=0;for(const b of g.B)OBS.push({x:b.x,y:b.y,r:b.r,t:0,hit:0,lh:-9});
  ARN={w,land:g.land,ids:g.ids,lane:g.lane,budget:g.budget,drop:g.drop,n:g.B.length};arGenW=w});
/* after wreck.js's fort (registered earlier, so it ran first): a generated table that shares its wave with a fort keeps at most
   one bumper, the farthest from the fort's centre (deterministic: first in OBS order on a tie) */
FSH.on('arena',w=>{const gw=arGenW;arGenW=0;
  if(gw!==w||typeof FORT==='undefined'||!FORT||FORT.w!==w||OBS.length<2)return;
  let k=0,best=-1;for(let i=0;i<OBS.length;i++){const d=(OBS[i].x-FORT.cx)**2+(OBS[i].y-FORT.cy)**2;if(d>best){best=d;k=i}}
  const keep=OBS[k];OBS.length=0;OBS.push(keep);if(ARN&&ARN.w===w)ARN.kept=1});
FSH.on('newRun',()=>{ARN=null;arGenW=0});
