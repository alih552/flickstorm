'use strict';
/* Flickstorm 2.0b "Roads", cycle 84 lane W: the land Bumper Works (land index 4, home slot 1; PLAN-2.0 section 6 "Bumper Works").
   It plays only where landOf(w) is 4 (a won profile's route, flag lands); everywhere else nothing here runs, so other lands and
   the identity route stay per-seed identical. No rnd(), rr(), pick() or Math.random in this file: choices use a mulberry hash.
   The rules, as the player reads them (all of them on boss waves too: the Flipper Engine fights on this floor):
   - Flippers: two WK_FL u toy bars at the bottom corners (pivots WK_PIV), resting WK_REST down toward the centre. A SLOW hero
     comet within WK_NEAR u of a bar fires that flipper: batted up at WK_BAT x the blaze threshold (still slow, still hurtable),
     aimed +-15 deg by the contact point around up-and-in, no charge spent, WK_CD s cooldown per flipper. Not while aiming.
   - The drain: a gap in the bottom wall (x WK_GX0..WK_GX1). In the fight a SLOW hero crossing the bottom edge there drains:
     hurt(hitN()) and back at the centre at rest with WK_INV s invulnerability, DRAINED. A FAST hero bounces off it as off a
     wall but with no bank effects (no onWall). Ghost comets never drain (the normal wall). game.js 'cWall' claim.
   - Enemies drain too: a non-boss, non-elite enemy KNOCKED (by the player, as POCKETS reads it) into the gap dies at once with
     no chain and no pay (the 'killFx' claim: no XP, gold, STORM, drops, Super sparks); an elite takes 35% of its max health
     and is thrown back up. Bosses, standing kinds (mass >= 50), ethereal, spawning and Flood enemies are exempt.
   - Sinking bumpers: the land's bumpers (at least WK_NB; fixed hashed spots added when the table has fewer) sink WK_SINK u/s;
     at y WK_BOT one pops back to the top at a hashed spot: a WK_TEL s red ring telegraph there, then a 0.2 s rise; a slow
     comet under it takes hitN().
   - Rail lanes: three lanes in the top band (x WK_LX); a FAST pass marks one; all three: +10 STORM and ALL LANES, then they
     reset; at most once a wave.
   Look: the drain is an INK mouth with a lit rim cut into the bottom wall, the flippers yellow toy bars on a chrome base, the
   lanes three small chrome gates whose chevrons fill yellow when marked. lowFx: no pulse. */

const WK_PIV=[[48,640],[352,640]],WK_FL=70,WK_REST=25*Math.PI/180,WK_UP=-30*Math.PI/180,WK_NEAR=55,WK_CD=1.6,WK_BAT=.95,WK_SPR=15*Math.PI/180;
const WK_GX0=135,WK_GX1=265,WK_INV=.8,WK_KV=45,WK_EL=.35;
const WK_SINK=10,WK_BOT=560,WK_TOP=170,WK_TEL=.6,WK_NB=3;
const WK_LX=[120,200,280],WK_LY=58,WK_LW=22,WK_STORM=10;
const WK_YEL='#ffc21a',WK_CHR='#e2e8f8',WK_CHD='#8e9ab8';
const WB={fl:[{cd:0,a:0},{cd:0,a:0}],lane:[0,0,0],laneW:-1,laneT:0,h:0,n:0,drain:0,bat:0,pops:0,stamp:null};
/* the land plays now (the wave being fought, or the inter phase after it) */
const wkOn=()=>!!R&&!!WV&&R.route!=null&&landOf(R.wave)===4;
const wkFight=()=>state==='play'&&WV&&WV.phase==='fight';
/* a mulberry step on the run's wave and a counter (no rnd()) */
function wkHash(k){const m=mulberry(((R.wave|0)*0x9e3779b1^(k|0)*0x85ebca6b^0x5bd1e995)>>>0);m();return m()}
/* the flipper's bar end points at its current angle */
function wkBar(i){const p=WK_PIV[i],s=i?-1:1,a=WK_REST+WB.fl[i].a*(WK_UP-WK_REST),an=i?Math.PI-a:a;
  return[p[0],p[1],p[0]+Math.cos(an)*WK_FL,p[1]+Math.sin(an)*WK_FL,s]}
/* the distance from x,y to bar i and the contact point along it (0 pivot .. 1 tip) */
function wkSeg(i,x,y){const b=wkBar(i),dx=b[2]-b[0],dy=b[3]-b[1],l2=dx*dx+dy*dy,t=clamp(((x-b[0])*dx+(y-b[1])*dy)/l2,0,1);
  return[Math.hypot(x-(b[0]+dx*t),y-(b[1]+dy*t)),t]}
function wkBat(i,t){
  const f=WB.fl[i],s=i?-1:1,sp=S.vmax*S.blazeFrac*WK_BAT;
  /* up-and-in: straight up leaning 12 deg toward the centre; the contact point turns it +-15 deg (the tip sends it more inward) */
  const a=-Math.PI/2+s*(12*Math.PI/180+(t-.5)*2*WK_SPR);
  hero.vx=Math.cos(a)*sp;hero.vy=Math.sin(a)*sp;hero.blaze=false;
  f.cd=WK_CD;f.k=.14;WB.bat++;
  const b=wkBar(i);
  sfx('bounce',{pitch:.75,vol:.75});haptic(14);shake(1.5);
  sparks(hero.x,hero.y,WK_YEL,6,200);
  RING.push({x:b[0]+(b[2]-b[0])*t,y:b[1]+(b[3]-b[1])*t,r0:6,r1:26,t:0,life:.22,col:WK_YEL,w:3})}
/* game.js updComet: a comet past a wall; truthy = this land took the bounce */
FSH.on('cWall',c=>{
  if(!(c.y>AH-c.r)||c.x<WK_GX0||c.x>WK_GX1||!wkOn())return 0;
  if(c.ghost)return 0;/* ghosts never drain: the normal wall */
  if(c!==hero)return 0;
  if(c.blaze||!wkFight()){
    if(!c.blaze)return 0;/* the inter phase: the gap is a wall */
    /* fast: a bounce off the gap, no bank credit (no onWall: no bounce count, no Bank First, no bounceFx) */
    c.y=AH-c.r;c.vy=-Math.abs(c.vy);c.vx*=S.rest;c.vy*=S.rest;
    FSH.emit('contact',c,0,-1,-Math.abs(c.vy));
    sparks(c.x,AH-2,'#454d6c',4,160);return 1}
  /* slow, in the fight: it drains */
  WB.drain++;
  const x0=c.x;
  sfx('pkPlunk',{pitch:.5,vol:1});
  RING.push({x:x0,y:AH-4,r0:10,r1:60,t:0,life:.35,col:'#ff3d4a',w:5});
  hurt(hitN(),x0,AH-6,'drain');
  hero.x=AW/2;hero.y=AH/2;hero.vx=hero.vy=0;hero.inv=Math.max(hero.inv,WK_INV);hero.trail.length=0;
  RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:hero.r+40,t:0,life:.4,col:WK_YEL,w:4});
  WB.stamp={x:clamp(x0,90,AW-90),y:AH-70,t:0};
  txt(clamp(x0,90,AW-90),AH-86,'DRAINED','#ff5d6a',22,1.1);
  return 1});
/* an enemy at the drain (each frame): knocked by the player into the gap */
const wkMine=e=>(e.grace!=null?e.grace:-9)>wT-.5||(e.lht!=null?e.lht:-9)>wT-1&&!({shell:1,vent:1})[e.lsk];
function wkEnemy(e){
  if(e.dead||e.boss||e.eth||e.spawnT>0||e.flood||e.mass>=50)return;
  if(e.y<AH-e.r-1.5||e.x<WK_GX0||e.x>WK_GX1||e.wkT>wT||e.t!=null&&e.t<.6)return;
  if(Math.hypot(e.kx||0,e.ky||0)<WK_KV||!wkMine(e))return;
  RING.push({x:e.x,y:AH-4,r0:e.r*.6,r1:e.r+30,t:0,life:.3,col:'#ff3d4a',w:4});
  sfx('pkPlunk',{pitch:clamp(14/Math.max(6,e.r),.6,1.4),vol:.8});
  if(!e.elite){
    e.wkD=1;const hb=hero.blaze;hero.blaze=false;/* no chain */
    killEnemy(e,null,'drain');hero.blaze=hb;
    txt(e.x,AH-60,'DRAINED','#ff5d6a',14,.8);return}
  /* an elite: 35% of its max health, thrown back up */
  e.wkT=wT+1;e.y=AH-e.r-26;e.ky=-Math.abs(840/Math.max(1,e.mass));e.kx*=.4;
  dmgEnemy(e,e.maxHp*WK_EL,false,null,'drain')}
/* game.js killEnemy: a drained enemy pays nothing (no chain, XP, gold, STORM, drops, no 'kill' handlers) */
FSH.on('killFx',e=>{if(!e||!e.wkD||e.boss)return 0;
  pop(e.x,e.y,e.r);lastKX=e.x;lastKY=e.y;R.kills++;/* the run score only */
  burst(e.x,AH-8,e.col||'#9b5cff',6,220);return 1});
/* the land's bumpers: at least WK_NB, fixed hashed spots clear of the drain lane, blocks and the hero */
function wkSpot(k,r){
  for(let j=0;j<24;j++){const u=wkHash(k*31+j),v=wkHash(k*31+j+900),x=60+u*(AW-120),y=(WV&&WV.boss?250:WK_TOP)+v*(WK_BOT-WK_TOP-140);/* review S4: below the Engine on boss waves */
    if(OBS.every(o=>Math.hypot(o.x-x,o.y-y)>o.r+r+46)&&BLK.every(b=>Math.hypot(b.x-x,b.y-y)>(b.r||Math.hypot(b.w||0,b.h||0)/2)+r+14)&&HAZ.every(h=>Math.hypot(h.x-x,h.y-y)>(h.r||0)+r+10)&&
      (!hero||Math.hypot(hero.x-x,hero.y-y)>r+hero.r+30))return{x,y}}
  return null}
FSH.on('arena',w=>{
  WB.fl[0].cd=WB.fl[1].cd=0;WB.fl[0].a=WB.fl[1].a=0;WB.lane=[0,0,0];WB.n=0;WB.stamp=null;
  if(!R||!R.route||landOf(w)!==4)return;
  /* the bottom band stays clear for the flippers and the drain */
  const lane=(x,y,r)=>y+r>540&&x+r>110&&x-r<290||y+r>600&&(x-r<130||x+r>270);
  for(let j=OBS.length-1;j>=0;j--){const o=OBS[j];if(lane(o.x,o.y,o.r||16))OBS.splice(j,1)}
  for(let j=BLK.length-1;j>=0;j--){const b=BLK[j];if(lane(b.x,b.y,b.r||Math.hypot(b.w||0,b.h||0)/2))BLK.splice(j,1)}
  for(let k=0;OBS.length<WK_NB&&k<WK_NB*2;k++){const p=wkSpot(k,15);if(p)OBS.push({x:p.x,y:p.y,r:15,t:0,hit:0,lh:-9,wk:1})}
  if(hero&&hero.y>AH-90&&hero.x>110&&hero.x<290){hero.y=AH-90}
  if(!(G.seen||{}).land_4||!G.hints.land_4){if(G.seen)G.seen.land_4=1;if(!G.hints.land_4){G.hints.land_4=1;
    setTimeout(()=>toast(ico('flipper')+' '+T('<b>Bumper Works</b>: the flippers bat a slow comet back up. A slow comet that falls into the drain between them gets hurt.'),4200),1300)}}
});
/* the land banner: its rule line in place of the hazard line */
FSH.on('waveStart',w=>{if(!R||!R.route||landOf(w)!==4||!banner||WV&&WV.boss)return;
  const nm=T(BIOMES[4].name).toUpperCase();if(banner.txt===nm&&!WV.ev)banner.sub=T('WAVE {0}',w)+' · '+T('flippers bat you back up, mind the drain')});
FSH.on('update',(wdt,rdt)=>{
  if(!wkOn()||!hero)return;
  const d=wdt>0?wdt:0;
  for(let i=0;i<2;i++){const f=WB.fl[i];if(f.cd>0)f.cd=Math.max(0,f.cd-d);if(f.k>0){f.k=Math.max(0,f.k-d);f.a=1}else f.a=Math.max(0,f.a-d/.16)}
  if(WB.stamp){WB.stamp.t+=d;if(WB.stamp.t>1.1)WB.stamp=null}
  if(WB.laneT>0)WB.laneT=Math.max(0,WB.laneT-d);
  if(state!=='play')return;
  const fight=wkFight();
  /* flippers: a slow hero near a bar, not while aiming */
  if(fight&&!hero.blaze&&!(aim&&aim.sx!=null)&&hero.y>540){for(let i=0;i<2;i++){if(WB.fl[i].cd>0)continue;const q=wkSeg(i,hero.x,hero.y);if(q[0]<WK_NEAR){wkBat(i,q[1]);break}}}
  /* enemies at the drain */
  if(fight)for(let i=0;i<E.length;i++)wkEnemy(E[i]);
  /* sinking bumpers */
  if(fight)for(let j=0;j<OBS.length;j++){const b=OBS[j];if(b.wkR>0){b.wkR-=d;if(b.wkR<=0){b.wkR=0;wkRise(b)}continue}if(b.t<.3)continue;
    b.y+=WK_SINK*d;if(b.y>=WK_BOT)wkPop(b)}
  /* rail lanes: a fast pass through a lane in the top band marks it */
  if(fight&&!(typeof engLive==='function'&&engLive())&&hero.blaze&&WB.laneW!==R.wave&&hero.y<WK_LY+30){/* review S3: the gantry covers the lanes in the Engine fight */for(let i=0;i<3;i++)if(!WB.lane[i]&&Math.abs(hero.x-WK_LX[i])<WK_LW){WB.lane[i]=1;
      sfx('pickup',{pitch:1+i*.12,vol:.5});RING.push({x:WK_LX[i],y:WK_LY,r0:6,r1:28,t:0,life:.25,col:WK_YEL,w:3});
      if(WB.lane[0]&&WB.lane[1]&&WB.lane[2]){WB.laneW=R.wave;WB.laneT=1.2;WB.lane=[0,0,0];gainStorm(WK_STORM);
        txt(AW/2,WK_LY+40,'ALL LANES',WK_YEL,20,1.2);txt(AW/2,WK_LY+64,'+'+WK_STORM,'#ffe95c',15,1.1);
        sfx('legend',{vol:.55});haptic(25);flash('255,194,26',.08)}}}
});
/* a bumper at the bottom pops back to the top: a red ring telegraph at its new spot, then it rises */
function wkPop(b){
  const top=WV&&WV.boss?250:WK_TOP;/* review S4 */
  WB.pops++;let x=AW/2,y=top;
  for(let j=0;j<16;j++){const u=wkHash(WB.pops*17+j+5000),xx=60+u*(AW-120),yy=top+wkHash(WB.pops*17+j+7000)*60;
    if(OBS.every(o=>o===b||Math.hypot(o.x-xx,o.y-yy)>o.r+b.r+40)){x=xx;y=yy;break}}
  b.x=x;b.y=y;b.t=-WK_TEL;b.wkR=WK_TEL;b.hit=0;
  sfx('ventWarn',{vol:.35})}
function wkRise(b){
  b.t=0;RING.push({x:b.x,y:b.y,r0:b.r*.4,r1:b.r+24,t:0,life:.25,col:'#ff3d4a',w:4});sfx('bumper',{pitch:1.2,vol:.5});
  if(!hero.blaze&&Math.hypot(hero.x-b.x,hero.y-b.y)<b.r+hero.r){hurt(hitN(),b.x,b.y,'bumper');
    const a=Math.atan2(hero.y-b.y,hero.x-b.x)||-Math.PI/2;hero.x=clamp(b.x+Math.cos(a)*(b.r+hero.r+2),hero.r,AW-hero.r);hero.y=clamp(b.y+Math.sin(a)*(b.r+hero.r+2),hero.r,AH-hero.r)}}
FSH.on('reset',()=>{WB.lane=[0,0,0];WB.laneW=-1;WB.laneT=0;WB.stamp=null;WB.drain=WB.bat=WB.pops=0});
FSH.on('newRun',()=>{WB.laneW=-1;WB.drain=WB.bat=WB.pops=0});

/* ---------- drawing ---------- */
function wkDrawDrain(c){
  const x0=WK_GX0,x1=WK_GX1,y=AH,h=26;
  c.save();
  /* the mouth: a deep INK hole cut into the bottom of the floor, a chrome lip with an INK rim, the lit inner wall at the back */
  c.beginPath();c.moveTo(x0-6,y+8);c.lineTo(x0-6,y-h+8);c.arcTo(x0-6,y-h-4,x0+8,y-h-4,12);c.lineTo(x1-8,y-h-4);c.arcTo(x1+6,y-h-4,x1+6,y-h+8,12);c.lineTo(x1+6,y+8);c.closePath();
  c.fillStyle=WK_CHR;c.fill();c.lineWidth=2.4;c.strokeStyle=INK;c.stroke();
  c.beginPath();c.moveTo(x0,y+8);c.lineTo(x0,y-h+10);c.arcTo(x0,y-h+2,x0+8,y-h+2,8);c.lineTo(x1-8,y-h+2);c.arcTo(x1,y-h+2,x1,y-h+10,8);c.lineTo(x1,y+8);c.closePath();
  c.fillStyle='#0b0716';c.fill();c.lineWidth=2;c.strokeStyle=INK;c.stroke();
  c.fillStyle='#3a2f66';c.fillRect(x0+6,y-h+6,x1-x0-12,5);
  /* red warning chevrons on the floor above the mouth, pointing down into it */
  c.globalAlpha=.7;c.fillStyle='#ff3d4a';for(let i=0;i<4;i++){const cx0=x0+14+i*22+4;c.beginPath();c.moveTo(cx0,y-h-20);c.lineTo(cx0+9,y-h-12);c.lineTo(cx0+18,y-h-20);c.lineTo(cx0+18,y-h-15);c.lineTo(cx0+9,y-h-7);c.lineTo(cx0,y-h-15);c.closePath();c.fill()}
  c.globalAlpha=1;c.restore()}
function wkDrawFlip(c,i){
  const b=wkBar(i),p=WK_PIV[i],f=WB.fl[i],an=Math.atan2(b[3]-b[1],b[2]-b[0]),rdy=f.cd<=0;
  /* the fixed base: a chrome disc with a lit yellow ring when the flipper is ready */
  c.save();c.translate(p[0],p[1]);
  toyFlat(c,x=>{x.beginPath();x.moveTo(-7,-10);x.lineTo(WK_FL,-5);x.arc(WK_FL,0,5,-Math.PI/2,Math.PI/2);x.lineTo(-7,10);x.arc(0,0,11,Math.PI*.6,Math.PI*1.4);x.closePath()},
    {col:WK_YEL,dark:'#c98a0a',lw:2.2,rot:an,drop:3,side:'#8c5a08'});
  c.beginPath();c.arc(0,0,9,0,TAU);c.fillStyle=WK_CHR;c.fill();c.lineWidth=2;c.strokeStyle=INK;c.stroke();
  c.beginPath();c.arc(0,0,4.5,0,TAU);c.fillStyle=rdy?WK_YEL:WK_CHD;c.fill();
  c.restore()}
function wkDrawLanes(c){
  for(let i=0;i<3;i++){const x=WK_LX[i],m=WB.lane[i]||WB.laneT>0;
    c.save();c.translate(x,WK_LY);
    /* two chrome posts and a chevron between them */
    for(const s of[-1,1]){c.beginPath();c.arc(s*WK_LW,0,5,0,TAU);c.fillStyle=WK_CHR;c.fill();c.lineWidth=1.8;c.strokeStyle=INK;c.stroke()}
    c.beginPath();c.moveTo(-9,6);c.lineTo(0,-5);c.lineTo(9,6);c.lineTo(9,10);c.lineTo(0,-1);c.lineTo(-9,10);c.closePath();
    c.fillStyle=m?WK_YEL:'rgba(28,20,51,.28)';c.fill();if(m){c.lineWidth=1.5;c.strokeStyle=INK;c.stroke()}
    c.restore()}}
function wkDrawTel(c){
  for(const b of OBS){if(!(b.wkR>0))continue;const u=1-b.wkR/WK_TEL,a=lowFx()?.8:.55+.35*Math.sin(gT*18);
    c.save();c.globalAlpha=a;c.beginPath();c.arc(b.x,b.y,b.r+6+u*4,0,TAU);c.lineWidth=4;c.strokeStyle='#ff3d4a';c.stroke();
    c.globalAlpha=.25;c.fillStyle='#ff3d4a';c.fill();c.restore()}}
FSH.on('drawFloorFx',()=>{if(!wkOn())return;const c=cx;wkDrawDrain(c);if(!(typeof engLive==='function'&&engLive()))wkDrawLanes(c);wkDrawTel(c);wkDrawFlip(c,0);wkDrawFlip(c,1)});
/* How to play: one line, once the player has a win (the land only comes on a route) */
FSH.on('howPages',(hp,hw)=>{if(!v2('lands')||(G.wins|0)<1)return;
  hp.push(hw('flipper',T('<b>Bumper Works:</b> two flippers bat a slow comet back up; a slow comet that falls into the drain between them gets hurt, and enemies knocked in are gone. Bumpers sink and pop back up at the top. Fly fast through all three top lanes for STORM.')))});
