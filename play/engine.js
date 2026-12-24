'use strict';
/* Flickstorm 2.0.18 lane E (cycle 84): The Flipper Engine, the Bumper Works boss (BOSSES[4], id 'engine', home slot 1, hp 480;
   PLAN-2.0 section 6 "The Flipper Engine"). An off-centre toy machine, never a face: one big gear (r 34, 9 teeth) at (110,100),
   a rail gantry along y 60 from x 60 to 340 with a carriage, a shutter box (64 x 48) at (290,115) holding the core (r 26: the
   boss's hit circle, drawn as a square power cell with a bolt, never a round eye), two side shutters that slide apart, and
   3 target blocks (24 x 14) at y 190, x 120/180/240. The boss itself never moves (spd 0); only its carriage runs the rail.
   Phases are data (game.js phasesFor 'phases' hook): [34 PUCKS, 67 TRIPLE COMET] (66% and 33% health). Its own BMOVE runs
   before the generic tells, so it never gets ENRAGED, DESPERATION, OVERDRIVE (boss2 B2OLD) or bossBreak's orb ring.
     Phase 1 TARGETS: the shutters are shut and every hit on the core deals ENG_SHUT (10%). Knock all 3 targets down with fast
       hits (a target is solid; a fast comet or ghost knocks it flat) and the shutters open for ENG_OPEN (8 s) at full damage,
       then they shut and the targets pop back up one by one. The carriage follows the comet along the rail and drops a lane
       of ENG_LN (4) orbs straight down every ENG_LANE s (1.2; x0.87 from Heat 6; the slot rate e.slk off its home slot), the
       2nd and 4th always dark (balance), after a 0.6 s wind-up with a dashed lane line.
     Phase 2 PUCKS: from the 66% tell, toy pucks (20 u rounded squares, yellow and blue with an INK rim) slide out of the box
       with no drag for ENG_PK_T (6 s) each, at most ENG_PK_N (4) at once; a slow comet they touch takes hitN() ('puck'); a fast
       comet (or a ghost) smashes one: a pop and a sound, no chain, no kill, no pay. The targets keep working.
     Phase 3 TRIPLE COMET: from the 33% tell, "TRIPLE COMET!" with a full ring and a three-note rising chord. Until the fight
       ends every flick fires 3 comets in a 20 deg spread: the hero at 100% and two feature ghosts (mkFGhost, FG_MAX cap, apart
       from Splitter/Echo's 6) at 60% for 1.2 s. The shutters stay open, but a spinning guard ring (r 70, one 40 deg gap,
       50 deg/s) shields the core; the ring bounces comets with bank credit (c.bounces + 1).
   Tells: 1 s (e.wu, so the game's tell ring, blink and bmus breath read it), its own sound BT_SND.engine 'bt_engine'.
   Open Moment (open.js): the shutter window IS the Engine's open state, so open.js's x0.8 / x1.5 never applies to it.
   Breath (breath.js): skipped; the orb lanes have their own 0.6 s wind-up (the dashed lane line and the carriage flashing).
   Sim randomness: rnd() only for the puck launch angles (and the game's own burst/sparks); drawing never calls rnd().
   ENG holds counters for flickstorm-steam/tools/enginechk.cjs. Nothing is saved but G.seen keys the game already writes. */

const ENG_X=290,ENG_Y=115,ENG_GX=110,ENG_GY=100,ENG_GR=34,ENG_RY=60,ENG_RX0=60,ENG_RX1=340,ENG_TY=190,ENG_TX=[120,180,240],ENG_TW=24,ENG_TH=14;
/* balance (cycle 84 ebot, 64 prog seeds, wave 20 vs Prism Warden): the PLAN's 2.6 s lane of 3 plain orbs read far easier (1.40 vs
   3.43 hearts lost, 20% vs 68% deaths; 1.8 s lanes still 3.03 vs 3.43 and 53% vs 68%; 1.5 s 3.13 vs 3.43 and 63% vs 68%; 1.35 s 3.33 vs 3.43 and 65% vs 68%), so a lane is 4 orbs every 1.2 s with the 2nd and 4th dark (dark orbs hurt even a fast comet
   and cannot be smashed: steer around the column), and pucks come every 1.1 s at 205 u/s (PLAN: "make it harder") */
const ENG_SHUT=.1,ENG_OPEN=8,ENG_LANE=1.2,ENG_LN=4,ENG_LWU=.6,ENG_CSP=150,ENG_PK_N=4,ENG_PK_T=6,ENG_PK_CD=1.1,ENG_PK_S=20,ENG_PK_V=205;
const ENG_RR=70,ENG_GAP=40*Math.PI/180,ENG_SPIN=50*Math.PI/180,ENG_SPR=10*Math.PI/180,ENG_GH=.6,ENG_GHT=1.2,ENG_COL='#3d8bff';
const ENG={e:null,tgN:0,opN:0,pkN:0,pkMax:0,smN:0,pkHurt:0,triN:0,ghN:0,lanes:0,ringB:0,tells:[],shutH:0,openH:0};
const engHeat=()=>typeof hr==='function'&&hr(6)?.87:1;
function engS(e){if(e.en)return e.en;
  return e.en={ph:1,nx:0,open:0,sh:0,cx:ENG_RX0,lt:ENG_LANE*engHeat(),lx:ENG_RX0,wu:0,ga:0,ra:-Math.PI/2,pk:[],pkT:.8,pop:0,
    tg:ENG_TX.map(x=>({x,y:ENG_TY,up:1,t:0,h:1}))}}
function engLive(){for(const e of E)if(e.bid==='engine'&&!e.dead&&e.spawnT<=0)return e;return null}
/* the damage factor on the core: shut 10%, open (the 8 s window, or TRIPLE COMET) 100% */
function engK(e){const S=engS(e);return S.ph>=3||S.open>0?1:ENG_SHUT}

/* ---------- sounds (FXA.def; the recorder's stub accepts them) ---------- */
sfxDef('bt_engine',[1,1,0,0],(t,q,K)=>{const P=q.P,g=q.g;/* the tell: a ratchet winds up over a motor hum */
  K.tone(t,'sawtooth',62*P,.06*g,.05,.9,124*P,.9,0,700);
  for(let i=0;i<7;i++){const ti=t+i*.11;K.tone(ti,'square',(300+i*40)*P,.02*g,.002,.05,(200+i*30)*P,.04,0,2200);K.noise(ti,.045*g,.001,.03,'bandpass',2400*P,1600*P,1.4,1)}
  K.tone(t+.82,'sine',96*P,.15*g,.003,.2,46*P,.18)});
sfxDef('eng3',[.9,1,0,0],(t,q,K)=>{const P=q.P,g=q.g,f=[392,494,587];/* TRIPLE COMET: a three-note rising chord (soft triangles, no bell) */
  for(let i=0;i<3;i++){K.tone(t+i*.1,'triangle',f[i]*P,.07*g,.006,.6-i*.1,f[i]*P,.5,0,3000);K.tone(t+i*.1,'sine',f[i]*2*P,.025*g,.006,.4,f[i]*2*P,.3)}
  K.tone(t,'sine',98*P,.12*g,.004,.4,60*P,.3)});
sfxDef('engtg',[.08,1,.04,3],(t,q,K)=>{const P=q.P,g=q.g,o=K.rpan();/* a target block knocked flat */
  K.tone(t,'triangle',520*P,.06*g,.001,.07,260*P,.05,o);K.noise(t,.08*g,.0005,.04,'bandpass',2000*P,900*P,1.3,1,o);K.tone(t,'sine',150*P,.08*g,.002,.08,80*P,.06,o)});
sfxDef('engopen',[.5,1,0,1],(t,q,K)=>{const P=q.P,g=q.g;/* the shutters slide apart, then catch */
  K.noise(t,.07*g,.04,.3,'bandpass',700*P,2200*P,2,1);K.tone(t+.32,'sine',140*P,.13*g,.003,.16,70*P,.14);K.tone(t+.32,'triangle',660*P,.035*g,.002,.12,660*P,.1)});
sfxDef('engshut',[.4,1,0,1],(t,q,K)=>{const P=q.P,g=q.g;/* the shutters close */
  K.noise(t,.06*g,.03,.22,'bandpass',1800*P,600*P,2,1);K.tone(t+.24,'sine',110*P,.14*g,.003,.16,55*P,.14)});
sfxDef('englane',[.12,1,.05,3],(t,q,K)=>{const P=q.P,g=q.g;/* the carriage drops an orb lane */
  K.tone(t,'square',220*P,.03*g,.002,.06,110*P,.05,0,1600);K.noise(t,.06*g,.001,.06,'lowpass',1800*P,400,.8,1)});
sfxDef('engpuck',[.1,1,.05,3],(t,q,K)=>{const P=q.P,g=q.g,o=K.rpan();/* a puck smashed */
  K.tone(t,'sine',300*P,.1*g,.002,.1,90*P,.08,o);K.noise(t,.1*g,.001,.07,'bandpass',1600*P,600*P,1,1,o)});
if(typeof BT_SND==='object')BT_SND.engine='bt_engine';

/* ---------- phases as data: [34 PUCKS, 67 TRIPLE COMET], nothing else (registered after boss2's OVERDRIVE row) ---------- */
FSH.on('phases',(l,b)=>{if(!b||b.id!=='engine')return;l.length=0;l.push({at:34,k:'pucks',n:'PUCKS'},{at:67,k:'triple',n:'TRIPLE COMET'})});

FSH.on('bossSpawn',(e,w)=>{if(e.bid!=='engine')return;ENG.e=e;for(const c of COM)c.enX=c.enY=null;/* review N1 */
  if(typeof rmCyc==='function'&&typeof rmOn==='function'&&rmOn()&&rmCyc(w)>=1)e.slk=(e.slk||1)*1.25;/* review S5: no REMATCH rule of its own yet, so a returning Engine (endless) runs its lanes and pucks 25% faster */
  e.x=ENG_X;e.y=ENG_Y;e.tx=ENG_X;e.ty=ENG_Y;e.spd=0;e.en=null;engS(e)});

/* ---------- the boss's own update (game.js updBoss dispatch) ---------- */
BMOVE.engine=function(e,dt,sm){
  const S=engS(e),k=dt*(sm||1)*(e.slk||1);
  e.x=ENG_X;e.y=ENG_Y;e.vx=e.vy=e.kx=e.ky=0;e.face=-Math.PI/2;
  S.ga+=dt*(S.ph>=3?1.6:S.ph>=2?1.1:.7);
  /* tells: 1 s each at 66% and 33% (e.wu, read by the game's tell ring, blink and bmus) */
  if(e.wu>0){e.wu-=dt;if(e.wu<=0){e.wu=0;engPhase(e,S.nx)}}
  else if(S.ph<2&&e.hp<e.maxHp*phHp(e,'pucks'))engTell(e,2);
  else if(S.ph<3&&S.ph>=2&&e.hp<e.maxHp*phHp(e,'triple'))engTell(e,3);
  /* the shutter window */
  if(S.open>0){S.open-=dt;if(S.open<=0){S.open=0;if(S.ph<3){sfx('engshut',{vol:.7});S.pop=.01}}}
  if(S.pop>0&&S.ph<3){S.pop+=dt;for(let i=0;i<3;i++){const g=S.tg[i];if(!g.up&&S.pop>=.15+i*.18){g.up=1;g.t=0;sfx('b2clack',{vol:.7,pitch:.9+i*.12});RING.push({x:g.x,y:g.y,r0:6,r1:26,t:0,life:.25,col:'#ffd25a',w:3})}}
    if(S.tg.every(g=>g.up))S.pop=0}
  for(const g of S.tg){g.t+=dt;g.h+=((g.up&&S.ph<3?1:0)-g.h)*Math.min(1,dt*14)}
  const want=S.ph>=3||S.open>0?1:0;S.sh+=(want-S.sh)*Math.min(1,dt*7);
  /* the carriage: follows the comet along the rail, stops for the 0.6 s wind-up, then drops a lane of 3 orbs */
  S.lt-=k;
  if(S.lt>ENG_LWU){const tx=clamp(hero?hero.x:AW/2,ENG_RX0+16,ENG_RX1-16),d=tx-S.cx,st=ENG_CSP*dt;S.cx+=Math.abs(d)<st?d:Math.sign(d)*st;S.lx=S.cx;S.wu=0}
  else S.wu=1-Math.max(0,S.lt)/ENG_LWU;
  if(S.lt<=0){S.lt+=ENG_LANE*engHeat();S.wu=0;ENG.lanes++;sfx('englane',{vol:.75});
    for(let i=0;i<ENG_LN;i++){const n=BUL.length;shoot(S.lx,ENG_RY+16,Math.PI/2,175-i*25,7);const b=BUL[n];if(b&&i%2&&!b.dark){b.dark=true;b.vy*=.9;if(typeof eyeOn==='function'&&eyeOn())b.sk=EYE_T}}
    RING.push({x:S.lx,y:ENG_RY+12,r0:6,r1:24,t:0,life:.2,col:'#ffc21a',w:3})}
  /* pucks */
  if(S.ph>=2){S.pkT-=k;if(S.pkT<=0){S.pkT=ENG_PK_CD;if(S.pk.length<ENG_PK_N)engPuck(e,S)}}
  for(let i=S.pk.length-1;i>=0;i--){const p=S.pk[i];p.t-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.va*dt;
    const h=ENG_PK_S/2;if(p.x<h){p.x=h;p.vx=Math.abs(p.vx)}else if(p.x>AW-h){p.x=AW-h;p.vx=-Math.abs(p.vx)}
    if(p.y<h){p.y=h;p.vy=Math.abs(p.vy)}else if(p.y>AH-h){p.y=AH-h;p.vy=-Math.abs(p.vy)}
    {const dx=p.x-ENG_GX,dy=p.y-ENG_GY,d=Math.hypot(dx,dy)||1;if(d<ENG_GR+h){const nx=dx/d,ny=dy/d,vn=p.vx*nx+p.vy*ny;p.x=ENG_GX+nx*(ENG_GR+h);p.y=ENG_GY+ny*(ENG_GR+h);if(vn<0){p.vx-=2*vn*nx;p.vy-=2*vn*ny}}}
    if(p.t<=0){S.pk.splice(i,1);RING.push({x:p.x,y:p.y,r0:4,r1:16,t:0,life:.2,col:'#efe9ff',w:2})}}
  if(S.ph>=3)S.ra+=ENG_SPIN*dt;
  engSolve(e,S)};

function engTell(e,n){const S=engS(e);S.nx=n;e.wu=BT_T;R.btN=(R.btN|0)+1;ENG.tells.push(n===2?'pucks':'triple');
  sfx(BT_SND.engine||'bt_queen',{vol:.95,pitch:n===3?.86:1});shake(3);haptic(25);
  RING.push({x:e.x,y:e.y,r0:e.r+170,r1:e.r+6,t:0,life:BT_T,col:n===3?'#ffc21a':'#3d8bff',w:7},{x:e.x,y:e.y,r0:e.r+110,r1:e.r+6,t:-.3,life:BT_T-.3,col:'#ffffff',w:4});
  txt(e.x,e.y+6,'!','#ffc21a',30,BT_T);
  if(typeof bmBreath==='function')bmBreath(1);
  if(typeof cChip==='function'&&typeof cOn==='function'&&cOn())cChip(e,n===2?'PUCKS':'TRIPLE COMET',.8);
  if(typeof vSay==='function'&&typeof vOn==='function'&&vOn())vSay(e,n===2?'pucks':'triple')}
function engPhase(e,n){const S=engS(e);if(n<=S.ph)return;S.ph=n;
  if(typeof bmBreath==='function')bmBreath(0);if(typeof bmSec==='function')bmSec(e,n-1);
  FSH.emit('bossPhase',e,n===2?'pucks':'triple');
  if(typeof cQueue==='function'&&typeof cOn==='function'&&cOn())cQueue(e,n===2?'pucks':'triple');
  if(n===2){sfx('bossIntro',{vol:.55,pitch:1.1});flash('61,139,255',.2);shake(6);txt(AW/2,ENG_TY+62,'PUCKS','#ffc21a',22,1.3);S.pkT=.3}
  else{ENG.triN++;S.open=0;S.pop=0;sfx('eng3',{vol:.9});flash('255,210,90',.3);shake(10);haptic(40);hitstop=Math.max(hitstop,.08);
    RING.push({x:e.x,y:e.y,r0:e.r,r1:AW*1.2,t:0,life:.7,col:'#ffc21a',w:10},{x:e.x,y:e.y,r0:e.r,r1:AW*.9,t:-.1,life:.6,col:'#ffffff',w:5});
    txt(AW/2,AH*.42,'TRIPLE COMET!','#ffd25a',30,1.6)}}
function engPuck(e,S){const a=Math.PI/2+(rnd()-.5)*2.4,n=ENG.pkN++;
  S.pk.push({x:ENG_X+Math.cos(a)*30,y:ENG_Y+30,vx:Math.cos(a)*ENG_PK_V,vy:Math.abs(Math.sin(a))*ENG_PK_V,t:ENG_PK_T,a:0,va:(n%2?1:-1)*1.4,c:n%2,lh:-9});
  ENG.pkMax=Math.max(ENG.pkMax,S.pk.length);sfx('b2clack',{vol:.6,pitch:.7});RING.push({x:ENG_X,y:ENG_Y+30,r0:8,r1:30,t:0,life:.22,col:'#ffc21a',w:3})}

/* ---------- contacts: targets, the gear, the guard ring and the pucks, swept along each comet's step this frame ---------- */
function engBounce(c,nx,ny,keep){const vn=c.vx*nx+c.vy*ny;if(vn<0){c.vx-=2*vn*nx;c.vy-=2*vn*ny;c.vx*=keep;c.vy*=keep;return true}return false}
function engSolve(e,S){
  for(const c of COM){if(c.dead){c.enX=null;continue}
    const x0=c.enX==null?c.x:c.enX,y0=c.enY==null?c.y:c.enY,L=Math.hypot(c.x-x0,c.y-y0),n=Math.max(1,Math.min(12,Math.ceil(L/7)));
    for(let s=1;s<=n;s++){const px=x0+(c.x-x0)*s/n,py=y0+(c.y-y0)*s/n;if(engHit(c,px,py,S))break}
    c.enX=c.x;c.enY=c.y}
  /* pucks against comets */
  for(let i=S.pk.length-1;i>=0;i--){const p=S.pk[i];
    for(const c of COM){if(c.dead)continue;const dx=c.x-p.x,dy=c.y-p.y,rr=c.r+ENG_PK_S*.55;if(dx*dx+dy*dy>=rr*rr)continue;
      if(c.blaze){S.pk.splice(i,1);ENG.smN++;burst(p.x,p.y,p.c?'#3d8bff':'#ffc21a',10,240);pop(p.x,p.y,12);sfx('engpuck',{vol:.8});shake(2);haptic(12);break}
      if(c===hero&&!c.ghost&&hero.inv<=0&&R.stormT<=0&&state==='play'){ENG.pkHurt++;hurt(hitN(),p.x,p.y,'puck');const d=Math.hypot(dx,dy)||1;p.vx=-dx/d*ENG_PK_V;p.vy=-dy/d*ENG_PK_V;break}}}}
function engHit(c,px,py,S){
  /* the gear: solid, a bank */
  {const dx=px-ENG_GX,dy=py-ENG_GY,d=Math.hypot(dx,dy)||1,rs=ENG_GR+c.r;if(d<rs){const nx=dx/d,ny=dy/d;c.x=ENG_GX+nx*(rs+.5);c.y=ENG_GY+ny*(rs+.5);
    if(engBounce(c,nx,ny,.92)&&c.blaze){c.bounces++;sfx('bounce',{pitch:.8,vol:.5});sparks(ENG_GX+nx*ENG_GR,ENG_GY+ny*ENG_GR,'#ffd25a',5,200)}return true}}
  /* the targets (while up): solid; a fast comet knocks one flat */
  if(S.ph<3)for(const g of S.tg){if(!g.up)continue;const hx=ENG_TW/2,hy=ENG_TH/2,qx=clamp(px,g.x-hx,g.x+hx),qy=clamp(py,g.y-hy,g.y+hy),dx=px-qx,dy=py-qy,d2=dx*dx+dy*dy;
    if(d2>=c.r*c.r)continue;
    let nx,ny;if(d2>1e-6){const d=Math.sqrt(d2);nx=dx/d;ny=dy/d}else{const ox=px-g.x,oy=py-g.y;if(Math.abs(ox)/hx>Math.abs(oy)/hy){nx=Math.sign(ox)||1;ny=0}else{nx=0;ny=Math.sign(oy)||1}}
    c.x=qx+nx*(c.r+.5);c.y=qy+ny*(c.r+.5);if(d2<=1e-6){c.x=px+nx*(c.r+hx);c.y=py+ny*(c.r+hy)}
    engBounce(c,nx,ny,.9);
    if(c.blaze&&S.open<=0&&!(S.pop>0)){g.up=0;g.t=0;ENG.tgN++;sfx('engtg',{vol:.85,pitch:1+S.tg.filter(q=>!q.up).length*.12});burst(g.x,g.y,'#ff3d4a',8,220);shake(3);haptic(15);
      txt(g.x,g.y-18,S.tg.filter(q=>!q.up).length+'/3','#ffd25a',14,.6);
      if(S.tg.every(q=>!q.up))engOpen(S)}
    else if(c.blaze)sfx('shield',{vol:.35,pitch:.8});
    return true}
  /* the guard ring (TRIPLE COMET): r 70 around the core, one 40 deg gap turning at 50 deg/s */
  if(S.ph>=3){const dx=px-ENG_X,dy=py-ENG_Y,d=Math.hypot(dx,dy)||1,w=5+c.r;
    if(Math.abs(d-ENG_RR)<w&&Math.abs(angDiff(Math.atan2(dy,dx),S.ra))>ENG_GAP/2&&!(d<ENG_RR&&c.vx*dx+c.vy*dy>0)){const s=d>ENG_RR?1:-1,nx=dx/d*s,ny=dy/d*s;
      c.x=ENG_X+dx/d*(ENG_RR+s*(w+.5));c.y=ENG_Y+dy/d*(ENG_RR+s*(w+.5));
      if(engBounce(c,nx,ny,.95)){c.bounces++;ENG.ringB++;sfx('bounce',{pitch:1.1+Math.min(c.bounces,8)*.05,vol:.55});sparks(ENG_X+dx/d*ENG_RR,ENG_Y+dy/d*ENG_RR,'#ffd25a',5,220)}
      return true}}
  return false}
function engOpen(S){S.open=ENG_OPEN;S.pop=0;ENG.opN++;sfx('engopen',{vol:.9});shake(5);haptic(30);flash('255,255,255',.12);
  txt(ENG_X,ENG_TY+50,'OPEN!','#ffffff',22,1);RING.push({x:ENG_X,y:ENG_Y,r0:20,r1:90,t:0,life:.4,col:'#ffffff',w:6})}

/* ---------- damage: the shutters (wraps dmgEnemy; every source on the core) and Open Moment off for the Engine ---------- */
if(typeof dmgEnemy==='function'){const d0=dmgEnemy;dmgEnemy=function(e,amt,crit,c,src){
  if(e&&e.bid==='engine'&&amt>0&&!e.dead){const f=engK(e);if(f<1){amt*=f;ENG.shutH++;if(gT-(e.enCk||-9)>.14){e.enCk=gT;sfx('shield',{vol:.32,pitch:.6});
      RING.push({x:e.x,y:e.y+20,r0:4,r1:18,t:0,life:.22,col:'#9a92b0',w:3});if(c&&c===hero)txt(e.x,e.y+e.r+26,'SHUT','#c9c2d8',12,.5)}}else ENG.openH++}
  return d0.call(this,e,amt,crit,c,src)}}
if(typeof opMul==='function'){const o0=opMul;opMul=function(c,e){if(e&&e.bid==='engine')return 1;return o0.apply(this,arguments)}}

/* ---------- TRIPLE COMET: every flick fires two 60% feature ghosts at +-10 deg for 1.2 s ---------- */
FSH.on('heft',(k,c)=>{if(k!=='fly'||c!==hero||state!=='play')return;const e=engLive();if(!e||engS(e).ph<3)return;
  const a=Math.atan2(hero.vy,hero.vx),sp=Math.hypot(hero.vx,hero.vy);if(sp<1)return;
  for(const o of [-1,1]){const g=mkFGhost(hero.x,hero.y);if(!g)continue;g.vx=Math.cos(a+o*ENG_SPR)*sp;g.vy=Math.sin(a+o*ENG_SPR)*sp;g.blaze=true;g.dmgMul=ENG_GH;g.life=ENG_GHT;g.tint=ENG_COL;g.eng3=1;ENG.ghN++}});

/* ---------- the run-over rule line: voice.js reads VC.over.ph; the Engine's phases are its own ---------- */
FSH.on('runEnd',()=>{if(typeof VC!=='object'||!VC.over||VC.over.bid!=='engine')return;const e=E.find(q=>q.bid==='engine'&&!q.dead);if(!e)return;const S=engS(e);
  VC.over.ph=S.ph>=3||S.nx===3&&e.wu>0?'triple':S.ph>=2||S.nx===2&&e.wu>0?'pucks':'base'});
FSH.on('reset',()=>{ENG.e=null});

/* ---------- words: voice (epithet, lines, rules), the Calls, Collapse parts ---------- */
if(typeof VO==='object')VO.engine={ep:N_('Some Assembly Required'),
  s:{in:N_('Shift starts now. Clock in.'),pucks:N_('Quality control. Incoming.'),triple:N_('Overtime! Triple output!'),win:N_('Product returned. Defective.'),down:N_('Line… shutting… down.')},
  r:{base:N_('Its shutters are shut, so hits on the core barely hurt. Knock down all 3 targets with fast hits to open it for 8 seconds, and dodge the orb lanes its carriage drops.'),
    pucks:N_('Sliding pucks hurt a slow comet. Smash them while you are fast, and keep knocking down the targets to open the core.'),
    triple:N_('Every flick fires three comets, but a turning ring guards the core. Aim through the gap, or bank off the ring.')},
  dup:{base:['bullet'],pucks:['puck'],triple:['bullet']}};
if(typeof CALLS==='object')CALLS.engine={base:N_('HIT THE TARGETS!'),pucks:N_('SMASH THE PUCKS!'),triple:'FIND THE GAP!'};
N_('TARGETS');N_('PUCKS');N_('TRIPLE COMET');N_('TRIPLE COMET!');N_('SHUT');

if(typeof b2parts==='function'){const p0=b2parts;b2parts=function(e){if(e.bid!=='engine')return p0(e);
  const P=[],M=mulberry(((e.x*7+e.y*13)|0)+(R.wave|0)*101+(B2.seq++)),S=engS(e),G2={col:'#ffc21a',dark:'#c97f0a',side:'#7a4a08'},
    BL={col:'#3d8bff',dark:'#1f5fd0',side:'#123a80'},RD={col:'#ff3d4a',dark:'#c42a3a',side:'#7a1424'},GR={col:'#9aa6c8',dark:'#6f7aa0',side:'#3e4666'};
  const sq=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
  for(let i=0;i<5;i++){const a=i*TAU/5+S.ga;b2part(P,e,M,b2wedge(ENG_GR*.3,ENG_GR,TAU/10-.06),G2,ENG_GX-ENG_X+Math.cos(a)*ENG_GR*.5,ENG_GY-ENG_Y+Math.sin(a)*ENG_GR*.5,a)}
  for(let i=0;i<4;i++)b2part(P,e,M,sq(66,12),GR,ENG_RX0+35+i*70-ENG_X,ENG_RY-ENG_Y,0);
  b2part(P,e,M,sq(30,46),BL,-18,0,0);b2part(P,e,M,sq(30,46),BL,18,0,0);
  for(const g of S.tg)b2part(P,e,M,sq(ENG_TW,ENG_TH),RD,g.x-ENG_X,g.y-ENG_Y,0);
  return P}}

/* ---------- drawing: BOSSDRAW.engine (cx is at the core, e.x/e.y), the lanes and pucks in the world passes ---------- */
const ENG_GEAR=()=>tSpr('engGear',2*ENG_GR+16,2*ENG_GR+16,c=>{const n=9,ro=ENG_GR,ri=ENG_GR-8;
  toyFlat(c,q=>{q.beginPath();for(let i=0;i<n*4;i++){const a=i*TAU/(n*4)-TAU/(n*8),r=i%4<2?ro:ri;i?q.lineTo(Math.cos(a)*r,Math.sin(a)*r):q.moveTo(Math.cos(a)*r,Math.sin(a)*r)}q.closePath()},{col:'#ffc21a',dark:'#c97f0a',lw:2.4,drop:4,side:'#7a4a08',fl:false});
  toyFlat(c,q=>{rrectC(q,-11,-11,22,22,5)},{col:'#3d8bff',dark:'#1f5fd0',lw:2.2,fl:false});
  c.fillStyle=TC.ink;c.fillRect(-3,-3,6,6)});
function drawEngine(e,look,r,fl){
  const S=engS(e),ox=-ENG_X,oy=-ENG_Y,ip=e.spawnT>0&&e.ib?e.ib.p:1;
  const ent=e.spawnT>0&&e.ib,car=ent?lerp(ENG_RX0+16,ENG_RX1-16,b2cl(ip/.55)):S.cx,ga=ent?Math.PI/2*b2cl((ip-.1)/.5):S.ga;
  cx.save();cx.lineJoin='round';
  /* the gantry rail and its two end blocks */
  toyFlat(cx,q=>{rrectC(q,ENG_RX0+ox,ENG_RY-6+oy,ENG_RX1-ENG_RX0,12,4)},{col:'#9aa6c8',dark:'#6f7aa0',lw:2.2,drop:3,side:'#3e4666',fl});
  toyFlat(cx,q=>{q.beginPath();q.rect(ENG_RX0-10+ox,ENG_RY-11+oy,14,22);q.rect(ENG_RX1-4+ox,ENG_RY-11+oy,14,22)},{col:'#3d8bff',dark:'#1f5fd0',lw:2.2,drop:3,side:'#123a80',fl});
  /* the carriage: blinks gold through its lane wind-up */
  const wu=S.wu>0&&Math.sin(gT*30)>0;
  toyFlat(cx,q=>{rrectC(q,car-16+ox,ENG_RY-10+oy,32,20,5);q.rect(car-5+ox,ENG_RY+10+oy,10,7)},{col:wu?'#fff27a':'#ffc21a',dark:'#c97f0a',lw:2.2,drop:3,side:'#7a4a08',fl});
  /* the gear (one baked cell, turned) */
  cx.save();cx.translate(ENG_GX+ox,ENG_GY+oy);cx.rotate(ga);if(fl)cx.globalAlpha*=.75;tStamp(ENG_GEAR(),0,0);cx.restore();
  /* the targets: raised red blocks, or flat slots */
  for(const g of S.tg){const hh=ent?b2cl((ip-.55-ENG_TX.indexOf(g.x)*.12)/.12):g.h,x=g.x+ox,y=g.y+oy;
    cx.fillStyle=INK;cx.fillRect(x-ENG_TW/2-1,y+ENG_TH/2-2,ENG_TW+2,4);
    if(hh>.05)toyFlat(cx,q=>{rrectC(q,x-ENG_TW/2,y+ENG_TH/2-ENG_TH*hh,ENG_TW,ENG_TH*hh,3)},{col:'#ff3d4a',dark:'#c42a3a',lw:2,drop:2*hh,side:'#7a1424',fl})}
  /* the shutter box: frame, the core cell (a square with a bolt), two shutters sliding apart sideways */
  toyFlat(cx,q=>{rrectC(q,-32,-24,64,48,6)},{col:'#1f5fd0',dark:'#123a80',lw:2.6,drop:4,side:'#0c2458',fl});
  toyFlat(cx,q=>{rrectC(q,-19,-17,38,34,6)},{col:S.ph>=3?'#ffd25a':'#7ff6ff',dark:S.ph>=3?'#c97f0a':'#2fb8d0',lw:2,fl});
  if(!fl){polyAt(cx,0,0,13,0,BOLTP);cx.fillStyle=INK;cx.fill()}
  const so=S.sh*27;
  if(so<29){toyFlat(cx,q=>{q.beginPath();q.rect(-29-so,-21,29,42);q.rect(so,-21,29,42)},{col:'#ffc21a',dark:'#c97f0a',lw:2.2,fl});
    cx.strokeStyle=INK;cx.lineWidth=1.6;cx.beginPath();for(const xx of [-22-so,-11-so,11+so,22+so]){cx.moveTo(xx,-16);cx.lineTo(xx,16)}cx.stroke()}
  /* the open window: a bar under the box that runs down over the 8 s */
  if(S.open>0&&S.ph<3){const w=60*S.open/ENG_OPEN;cx.fillStyle=INK;cx.fillRect(-31,28,62,7);cx.fillStyle='#ffffff';cx.fillRect(-30,29,w,5)}
  /* the guard ring (TRIPLE COMET): one path of studs-and-band minus the gap */
  if(S.ph>=3){const a0=S.ra+ENG_GAP/2,a1=S.ra+TAU-ENG_GAP/2;cx.beginPath();cx.arc(0,0,ENG_RR,a0,a1);
    cx.lineCap='round';cx.strokeStyle=INK;cx.lineWidth=13;cx.stroke();cx.strokeStyle=fl?'#ffffff':'#ffc21a';cx.lineWidth=8;cx.stroke();
    cx.setLineDash([3,11]);cx.strokeStyle=fl?'#ffffff':'#c97f0a';cx.lineWidth=8;cx.stroke();cx.setLineDash([])}
  cx.restore()}
if(typeof BOSSDRAW==='object')BOSSDRAW.engine=drawEngine;

/* the orb lane's wind-up line and the pucks (floor pass: under comets and orbs) */
FSH.on('drawFloorFx',()=>{const e=ENG.e;if(!e||e.dead||!e.en)return;const S=e.en;
  if(S.wu>0){cx.save();cx.setLineDash([8,10]);cx.lineDashOffset=-gT*60;cx.globalAlpha=.35+.45*S.wu;cx.beginPath();cx.moveTo(S.lx,ENG_RY+20);cx.lineTo(S.lx,AH-10);
    cx.strokeStyle=INK;cx.lineWidth=6;cx.stroke();cx.strokeStyle='#ffc21a';cx.lineWidth=3;cx.stroke();cx.restore()}
  for(const p of S.pk){const h=ENG_PK_S/2,a=p.t<.4?p.t/.4:1;cx.save();cx.globalAlpha=a;cx.translate(p.x,p.y);
    if(!lowFx())shadowAt(cx,1,h*.7,h*1.1,h*.5,.35);
    toyFlat(cx,q=>{rrectC(q,-h,-h,ENG_PK_S,ENG_PK_S,5)},{col:p.c?'#3d8bff':'#ffc21a',dark:p.c?'#1f5fd0':'#c97f0a',side:p.c?'#123a80':'#7a4a08',drop:3,lw:2.4,rot:p.a,fl:false});
    cx.restore()}});

/* ---------- the entrance: the carriage runs the rail end to end, the gear turns a quarter, the targets pop up one by one ---------- */
if(typeof INTRO==='object')INTRO.engine={
  draw(e,p){b2bossAt(e,e.x,e.y,1,b2cl(p/.08))},
  snd(e,tt,ib){const D=ib.dur;if(b2at(ib,0,0))sfx('b2door',{vol:.7,pitch:1.2});if(b2at(ib,1,.1*D))sfx('bt_engine',{vol:.5,pitch:1.3});
    for(let i=0;i<3;i++)if(b2at(ib,2+i,(.55+i*.12)*D))sfx('b2clack',{vol:.8,pitch:.9+i*.12})}};

/* How to play: one line (the boss sheet) */
FSH.on('howPages',(hp,hw)=>{if(!(G.seen&&G.seen.boss_engine))return;
  hp.push(hw('boom','<b style="color:'+ENG_COL+'">'+esc(T('The Flipper Engine'))+'</b><br>'+esc(T('Knock down its 3 targets with fast hits to open the shutters for 8 seconds. Then it sends pucks, and at the end every flick fires three comets.'))))});
