'use strict';
/* Flickstorm 2.0 Trial kind POCKETS (lane T kinds, PLAN-2.0 7a, flag trials; coded against the TRIALS API in trials.js).
   Four corner pockets (r PK_R) cut into the wall corners; comet knockback x PK_KB on this wave (the framework's kb field).
   Objective: knock 4 + floor(w/8) enemies into pockets (5 at wave 8). The rules, as the player reads them:
   - An enemy falls in when its centre comes within PK_R of a corner point WHILE IT IS FLYING FROM A KNOCK (its knock speed,
     |e.kx,e.ky|, above PK_KV): a hit, a hurt shove, a blast or a split's burst all count. An enemy that only walks there stops
     at the rim (the pocket pushes it back out), so the corners never eat enemies for free.
   - Big kinds (Anvil r 22 and up, the elites' 1.35x bodies) cannot reach a 30 u circle from inside the walls, so for them the
     test radius grows to e.r*1.42+2: they fall in when knocked tight into the corner (touching both walls).
   - A non-elite dies at once (normal XP and drops, no chain: hero.blaze is lowered around killEnemy). An elite takes 35% of
     its max health and bounces out (counts as a step; 1 s before it can count again).
   - Exempt (never fall in, never pushed): bosses (no boss waves anyway), standing kinds that cannot be knocked (Pylon, Foundry:
     mass 99), anything ethereal (a faded Phantom, a Lander in the air: e.eth), spawning enemies, Flood enemies.
   - The hero comet: when SLOW (not blaze) its centre within PK_R of a corner = it falls in: hurt(hitN()) and it reappears at the
     arena centre at rest with PK_INV s of invulnerability (also when the hit was blocked). A fast hero rolls over the holes.
   - Ghost comets (Supers, twins, echoes, splits) bounce off the pocket rim as off a wall.
   Look: INK holes with a PAPER rim, the lit inner wall on the lower right, baked once into one small canvas (per scale) and
   stamped at each corner (the walls drawn after the world hide the outer three quarters). The pocket the comet is aimed at
   (while aiming) or flying toward glows in the kind's teal; a pocketed enemy shrinks into its hole with a plunk (pkPlunk).
   No rnd(), rr(), pick() or Math.random anywhere: set-up uses no randomness at all, looks use gT. lowFx: no glow pulse, no
   rim sparkle. No gradient per frame (the one radial gradient is in the bake). */

const PK_R=30,PK_KB=1.8,PK_KV=45,PK_EL=.35,PK_INV=.8,PK_COL='#22d3c5',PK_SINK=.3;
/* the dip around each pocket: within PK_FUN of the corner a KNOCKED enemy is drawn toward the hole (PK_PULL u/s2 at the rim,
   0 at the edge) and its knock fades more slowly (PK_GLIDE of the game's 6/s decay is given back): knocks near a corner carry */
const PK_FUN=130,PK_PULL=2000,PK_GLIDE=3;
/* only the player's knocks count: a comet hit (e.grace, set by cometHit) or player damage (e.lht, e.lsk not a foe source) within
   PK_KT s; enemies younger than PK_AGE s (newborn Motes, a Foundry's eggs) never fall in; no hero fall in the first PK_SAFE s */
const PK_KT=1,PK_AGE=.6,PK_SAFE=1,PK_FOE={shell:1,vent:1};
const pkMine=e=>(e.grace!=null?e.grace:-9)>wT-PK_KT+.5||(e.lht!=null?e.lht:-9)>wT-PK_KT&&!PK_FOE[e.lsk];
const PKC=[[0,0],[AW,0],[0,AH],[AW,AH]];
const PKS={bake:null,bk:0,sink:[],glow:-1,n:0};
/* the test radius for an enemy (see the header) */
const pkRad=e=>Math.max(PK_R,e.r*1.42+2);
/* the nearest corner to x,y: its index in PKS.n (no allocation), the distance returned */
function pkNear(x,y){let bd=1e9,bi=0;for(let i=0;i<4;i++){const d=Math.hypot(x-PKC[i][0],y-PKC[i][1]);if(d<bd){bd=d;bi=i}}PKS.n=bi;return bd}
function pkBake(k,lo){
  const s=lo?PK_R+8:PK_FUN+4,W=Math.ceil(s*2*k),c=document.createElement('canvas');c.width=c.height=W;
  const g=c.getContext('2d');g.setTransform(k,0,0,k,W/2,W/2);
  /* paper rim: the lit side up-left, a darker side down-right, an ink outline */
  /* the dip: two faint rings on the floor (not on lowFx: a small bake) */
  if(!lo){g.lineWidth=2;g.strokeStyle='rgba(28,20,51,.16)';g.setLineDash([7,6]);g.beginPath();g.arc(0,0,PK_FUN,0,TAU);g.stroke();g.setLineDash([]);
  g.lineWidth=5;g.strokeStyle='rgba(28,20,51,.10)';g.beginPath();g.arc(0,0,PK_R+18,0,TAU);g.stroke()}
  g.beginPath();g.arc(0,0,PK_R+5,0,TAU);g.fillStyle=PAPER;g.fill();
  g.beginPath();g.arc(0,0,PK_R+5,-.3,Math.PI*.8);g.arc(0,0,PK_R,Math.PI*.8,-.3,true);g.closePath();g.fillStyle='#e6d8bc';g.fill();
  g.beginPath();g.arc(0,0,PK_R+5,0,TAU);g.lineWidth=2.2;g.strokeStyle=INK;g.stroke();
  /* the hole: a lit inner wall at the lower right, deep ink toward the upper left */
  g.save();g.beginPath();g.arc(0,0,PK_R,0,TAU);g.clip();
  g.fillStyle='#4a3d78';g.fillRect(-s,-s,s*2,s*2);
  const gr=g.createRadialGradient(-5,-5,2,-5,-5,PK_R);gr.addColorStop(0,'#0b0716');gr.addColorStop(.75,INK);gr.addColorStop(1,'#2a2050');
  g.beginPath();g.arc(-5,-5,PK_R-1.5,0,TAU);g.fillStyle=gr;g.fill();
  g.restore();
  g.beginPath();g.arc(0,0,PK_R,0,TAU);g.lineWidth=1.6;g.strokeStyle=INK;g.stroke();
  /* a highlight on the rim, top-left (the toy kit's light) */
  g.beginPath();g.arc(0,0,PK_R+2.6,3.5,4.55);g.lineWidth=1.6;g.lineCap='round';g.strokeStyle='rgba(255,255,255,.9)';g.stroke();
  return c}
function pkDraw(c,v){
  const lo=lowFx(),k=(Math.round(SC*DPR*2)/2||1)*(lo?-1:1);
  if(!PKS.bake||PKS.bk!==k){PKS.bake=pkBake(Math.abs(k),lo);PKS.bk=k}
  const s=lo?PK_R+8:PK_FUN+4,B=PKS.bake;
  for(let i=0;i<4;i++)c.drawImage(B,PKC[i][0]-s,PKC[i][1]-s,s*2,s*2);
  const fight=v.phase==='fight'&&!v.tr.done&&!v.tr.fail;
  /* the glow: the pocket the flick points at (while aiming) or the comet flies toward */
  if(fight&&PKS.glow>=0){
    const p=PKC[PKS.glow],a=lowFx()?.6:.45+.25*Math.sin(gT*7);
    c.save();c.globalAlpha=a;c.beginPath();c.arc(p[0],p[1],PK_R+9,0,TAU);c.lineWidth=4;c.strokeStyle=PK_COL;c.stroke();c.restore()}
  /* the pocketed enemies, shrinking into their holes */
  for(let i=0;i<PKS.sink.length;i++){const q=PKS.sink[i],u=Math.min(1,q.t/PK_SINK),r=q.r*(1-u)*(1-.25*u);if(r<.5)continue;
    const x=q.x+(q.px-q.x)*u*u,y=q.y+(q.py-q.y)*u*u;
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=q.col;c.fill();c.lineWidth=Math.max(1,2*(1-u));c.strokeStyle=INK;c.stroke()}
}
/* an enemy drops into pocket i */
function pkSink(e,i){
  const p=PKC[i],q=PKS.sink.length<10?{}:PKS.sink.shift();
  q.x=e.x;q.y=e.y;q.r=e.r;q.col=e.col||'#9b5cff';q.px=p[0]+(p[0]?-8:8);q.py=p[1]+(p[1]?-8:8);q.t=0;PKS.sink.push(q);
  sfx('pkPlunk',{pitch:clamp(14/Math.max(6,e.r),.6,1.4),vol:.8})}
/* where the step pop shows: a little inside the corner so the n/need text is on the field */
const pkPopX=i=>PKC[i][0]?AW-72:72,pkPopY=i=>PKC[i][1]?AH-84:96;
function pkEnemy(e,dt){
  if(e.dead||e.boss||e.eth||e.spawnT>0||e.flood||e.mass>=50)return;
  const d=pkNear(e.x,e.y),R0=pkRad(e);if(d>=PK_FUN)return;
  const i=PKS.n,p=PKC[i],kv=Math.hypot(e.kx,e.ky);
  const nx=(e.x-p[0])/(d||1),ny=(e.y-p[1])/(d||1);
  if(d>=R0){/* in the dip: a knocked enemy slides on toward the hole */
    if(kv>=PK_KV&&!(e.pkT>wT)&&e.t>=PK_AGE&&pkMine(e)){const a=PK_PULL*(1-d/PK_FUN)*dt,gl=Math.exp(PK_GLIDE*dt);e.kx=e.kx*gl-nx*a;e.ky=e.ky*gl-ny*a}
    return}
  if(kv<PK_KV||e.pkT>wT||e.t<PK_AGE||!pkMine(e)){/* walking (or an elite just thrown out): the rim pushes it back out */
    e.x=clamp(p[0]+nx*R0,e.r,AW-e.r);e.y=clamp(p[1]+ny*R0,e.r,AH-e.r);return}
  if(!e.elite){
    pkSink(e,i);
    const hb=hero.blaze,w0=hero.wbz,n0=E.length;hero.wbz=hb||w0;hero.blaze=false;/* no chain for a pocket kill (killEnemy chains only while the hero is fast) */
    try{killEnemy(e,null,'pocket')}finally{hero.blaze=hb;hero.wbz=w0}
    for(let j=n0;j<E.length;j++)E[j].pkT=wT+.6;/* a Splitter's Motes burst out of the hole: they do not fall straight back in */
    trStep(pkPopX(i),pkPopY(i));
    return}
  /* an elite: 35% of its max health, thrown back out along the corner's diagonal */
  e.pkT=wT+1;
  const ox=p[0]?-1:1,oy=p[1]?-1:1,ol=Math.SQRT1_2;
  e.x=clamp(p[0]+ox*ol*(R0+4),e.r,AW-e.r);e.y=clamp(p[1]+oy*ol*(R0+4),e.r,AH-e.r);
  e.kx=ox*ol*420/Math.max(1,e.mass)*2;e.ky=oy*ol*420/Math.max(1,e.mass)*2;
  RING.push({x:p[0],y:p[1],r0:PK_R*.6,r1:PK_R+26,t:0,life:.3,col:PK_COL,w:4});
  sfx('pkPlunk',{pitch:.7,vol:.9});
  dmgEnemy(e,e.maxHp*PK_EL,false,null,'pocket');
  trStep(pkPopX(i),pkPopY(i))}
function pkComet(c){
  if(c.dead)return;
  const d=pkNear(c.x,c.y);if(d>=PK_R)return;
  const i=PKS.n,p=PKC[i],nx=(c.x-p[0])/(d||1),ny=(c.y-p[1])/(d||1);
  if(c.ghost){/* ghosts bounce off the rim as off a wall */
    const vn=c.vx*nx+c.vy*ny;if(vn<0){c.vx-=2*vn*nx;c.vy-=2*vn*ny;c.vx*=S.rest;c.vy*=S.rest}
    c.x=clamp(p[0]+nx*(PK_R+.5),c.r,AW-c.r);c.y=clamp(p[1]+ny*(PK_R+.5),c.r,AH-c.r);return}
  if(c!==hero||c.blaze||state!=='play'||!WV.tr||WV.tr.t<PK_SAFE)return;
  /* the hero, slow, rolls in: hitN() hearts, then back at the centre */
  PKS.fall=(PKS.fall|0)+1;
  sfx('pkPlunk',{pitch:.55,vol:1});
  RING.push({x:p[0],y:p[1],r0:PK_R*.5,r1:PK_R+34,t:0,life:.35,col:PK_COL,w:5});
  hurt(hitN(),p[0],p[1],'pocket');
  hero.x=AW/2;hero.y=AH/2;hero.vx=hero.vy=0;hero.inv=Math.max(hero.inv,PK_INV);/* hurt's longer invulnerability stays */hero.trail.length=0;
  RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:hero.r+40,t:0,life:.4,col:PK_COL,w:4})}
/* the wave starts with the hero out of every pocket: moved along the corner's diagonal toward the centre */
function pkOut(){
  if(!hero)return;const d=pkNear(hero.x,hero.y),m=PK_R+hero.r+24;if(d>=m)return;
  const p=PKC[PKS.n],ox=p[0]?-1:1,oy=p[1]?-1:1;hero.x=p[0]+ox*m*Math.SQRT1_2;hero.y=p[1]+oy*m*Math.SQRT1_2;hero.vx=hero.vy=0}
/* the pocket the comet points at: the flick while aiming, else its flight while fast; -1 for none */
function pkAimed(){
  let dx=0,dy=0;
  if(aim&&aim.sx!=null){dx=aim.sx-aim.x;dy=aim.sy-aim.y}else if(hero.blaze){dx=hero.vx;dy=hero.vy}
  const l=Math.hypot(dx,dy);if(l<8)return -1;dx/=l;dy/=l;
  let bi=-1,bc=.94;
  for(let i=0;i<4;i++){const ex=PKC[i][0]-hero.x,ey=PKC[i][1]-hero.y,el=Math.hypot(ex,ey)||1,cs=(ex*dx+ey*dy)/el;if(cs>bc){bc=cs;bi=i}}
  return bi}

TRIAL.tr_pockets={id:'pockets',
  n:N_('POCKETS'),
  d:N_('Knock enemies into the corner pockets'),
  tip:N_('Knock enemies into the corner holes, but never stop in one yourself.'),
  how:N_('Knock enemies into the four corner pockets: they drop in at once, an elite bounces out hurt. A slow comet that rolls into one gets hurt and comes back in the middle.'),
  col:PK_COL,prize:'chest',kb:PK_KB,
  need:w=>4+Math.floor(w/8),/* cycle 80: was 6+w/6; only player knocks count, so the bot met 7.8% */
  begin(){PKS.sink.length=0;PKS.glow=-1;PKS.fall=0;pkOut()},
  /* the pockets stay open: bumpers and fort blocks that would sit in a pocket are taken out (no randomness) */
  arena(){
    pkOut();
    for(let j=OBS.length-1;j>=0;j--){const o=OBS[j];if(pkNear(o.x,o.y)<PK_R+(o.r||16)+28)OBS.splice(j,1)}
    for(let j=BLK.length-1;j>=0;j--){const b=BLK[j];if(pkNear(b.x,b.y)<PK_R+(b.r||Math.hypot(b.w||0,b.h||0)/2)+24)BLK.splice(j,1)}},
  update(dt,wdt,v){
    for(let i=PKS.sink.length-1;i>=0;i--){const q=PKS.sink[i];q.t+=wdt;if(q.t>=PK_SINK)PKS.sink.splice(i,1)}
    PKS.glow=pkAimed();
    for(let i=0;i<E.length;i++)pkEnemy(E[i],wdt);
    for(let i=0;i<COM.length;i++)pkComet(COM[i])},
  draw(c,v){if(v&&v.tr)pkDraw(c,v)},
  hud(v){return T('POCKETS {0}/{1}',v.tr.n,v.tr.need)},
  reset(){PKS.sink.length=0;PKS.glow=-1;PKS.fall=0}};
