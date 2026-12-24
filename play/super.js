'use strict';
/* Flickstorm 2.0 SUPERS + RELEASE (lane S, PLAN-2.0 section 4; contract: flickstorm-growth/big/FOUNDATION-A.md).
   A full STORM meter shows the hero's own Super. A tap runs: super-freeze (world time 0, a ribbon with the move's name) ->
   the Super (6 s at most of invulnerable time, Titan's aim included; 9 s with Thunder Heart) -> the RELEASE: every kill in
   the Super added a spark to a ring round the arena, the sparks fly into the comet and go off as one shockwave named by
   their count (GUST .. MAELSTROM).
   Rules every handler here keeps:
   - guarded: run hooks start with v2r('super') (off in the Daily Rift and Boss Rush, which keep classic STORM), UI hooks
     with v2('super'); with the feature off nothing here changes a 1.2.60 run (ebot PAIR on V2OFF stays identical);
   - live Super state (nodes, echoes, sparks, enemy references) lives in SU, a module object cleared on 'reset', never in R;
     R holds plain numbers only: R.sup (1 while a Super runs, zeroed by snapshot), R.supN (Supers this run), R.rlB (best
     RELEASE this run);
   - simulation draws use rnd() only where 1.2.60 STORM did (the trail burst); drawing never calls rnd(): it uses gT and
     fixed hashes; every effect has a lowFx() path; text goes through gtext/stext/fitText.
   Registers: super, hold, flow, aimSlow, timeK, update, kill, cleared, reset, arena, drawFloorFx, drawOverFx, drawTop,
   drawScreen, heroRows, recRows, howPages. Owns in game.js: the body of activateStorm (through the 'super' claim), the
   R.stormT branch of update() (supStep) and the STORM button label in stormUI (supLabel). */

/* ---------- the seven Supers (PLAN-2.0 4). t: seconds of Super (invulnerable), mul: comet damage while it runs
   (classic STORM is 1.5), free: flicks cost no charge. ebot gate tuning (LANE-S.md): Rico 6 -> 5 s (duration first, the
   plan's cut order: at 6 s it lost fewer hearts on boss waves). Nova (6 s) and Volt (+30%) keep the plan's numbers: cut to
   5 s / +15% the bot reached 7-9 fewer waves and ebot's median clear time still read lower, because a run that ends earlier
   has earlier, faster waves; on the same waves both arms cleared they kill no faster (tools/supclr.cjs) ---------- */
Object.assign(SUPERS,{
  nova: {n:'STARFALL',    d:'Every bounce calls down a star.',                  ic:'supNova', t:6,mul:1.5,free:1,pit:1},
  ember:{n:'WILDFIRE RUN',d:'Write the arena in fire, then set it all off.',    ic:'supEmber',t:6,mul:1.3,free:1,pit:.9},
  volt: {n:'ARC NET',     d:'Every enemy you touch joins a lightning web.',     ic:'supVolt', t:5,mul:1.3,free:1,pit:1.12},
  titan:{n:'METEOR DROP', d:'Slam down on a spot you choose.',                  ic:'supTitan',t:6,mul:1.5,free:1,pit:.75},
  rico: {n:'BUMPER BOOM', d:'Flippers and bumpers rise from the floor.',        ic:'supRico', t:5,mul:1.3,free:0,pit:1.06},
  sage: {n:'TIME FOLD',   d:'The world slows down. Your hits echo when it ends.',ic:'supSage',t:5,mul:1,  free:1,pit:.84},
  jinx: {n:'MIRROR MAZE', d:'Three mirror comets copy every flick.',            ic:'supJinx', t:6,mul:1.3,free:1,pit:1.2},
});
/* RELEASE names by spark count (PLAN-2.0 4); under 6 sparks there is no name, only a small ring */
const RELN=[{at:60,n:'MAELSTROM'},{at:45,n:'HURRICANE'},{at:30,n:'TEMPEST'},{at:20,n:'GALE'},{at:12,n:'SQUALL'},{at:6,n:'GUST'}];
const relKey=n=>{for(const r of RELN)if(n>=r.at)return r.n;return''};
const relR=n=>Math.min(300,90+3*n);
const relK=n=>Math.min(2,.6+.02*n);
/* timings: freeze Full / Quick, a tap skips to the last SUP_SKIP s; Titan's aim; the release tail (hush + fly) runs inside the
   invulnerable time, so the Super's own effect stops SUP_END s before R.stormT reaches 0 */
const SUP_FULL=.6,SUP_QUICK=.25,SUP_SKIP=.15,SUP_AIM=1.5,SUP_AIMK=.12,SUP_SLAM=.32,SUP_HUSH=.25,SUP_FLY=.3,SUP_END=SUP_HUSH+SUP_FLY;
const SUP_RING=150,SUP_SPK=60;
/* hero-specific numbers */
const NOVA_R=60,NOVA_GAP=.25,NOVA_FALL=.4,EMB_STEP=28,EMB_MAX=40,EMB_R=34,EMB_K=.8,VOLT_MAX=12,VOLT_K=.6,VOLT_PULSE=.5,
  TITAN_R=150,TITAN_K=5,RICO_FX=[120,280],RICO_ZONE=30,RICO_CD=.4,RICO_K=.5,SAGE_WK=.35,SAGE_ST=.25,JINX_K=.6;
/* Second Supers (drop b, sup2.js holds the rows and the hero-sheet choice): the swapped rule of each, read through SU.alt */
const NOVA_BEAM=.4,EMB_R2=68,TITAN_R2=110,RICO_FX2=[24,176,224,376],SAGE_WK2=.5,SAGE_ST2=.35,JINX_K2=1;
const RICO_BUMPS=[[110,190],[290,190],[200,292],[110,404],[290,404],[200,510]];

function supFresh(){return{ph:'',t:0,L:0,h:'',row:null,n:0,cnt:0,ft:0,b:0,full:0,
  stars:[],lastStar:-9,fires:[],fN:0,fdist:0,flare:0,flOn:0,flN:0,nodes:[],arcs:[],pulse:0,pulseT:-9,
  tx:200,ty:350,drag:null,auto:0,sx:0,sy:0,crack:null,
  flips:[{a:0,cd:0,sw:0},{a:0,cd:0,sw:0},{a:0,cd:0,sw:0},{a:0,cd:0,sw:0}],bumps:[],spd:0,riseT:0,
  echo:new Map(),eT:-9,mir:[null,null,null],
  alt:0,c2:0,beams:[],lastLand:null,q:0,
  pops:[],fly:null,rel:null,rdy:0,lastStorm:-1,hint:0,kills:0,keep:0}}
let SU=supFresh();
/* Super state that must survive a wave but not a run (the crater decal stays for its wave) */
const supRow=()=>R&&v2r('super')?supPick(R.hero)||null:null;
/* drop b: the run's Super. R.sA (1 = the hero's Second Super, set at the run's start from G.sup2 by sup2.js) picks the row
   SUPERS[hero+'2']; off (flag sup2 off, Daily Rift, Boss Rush, no row) it is the first Super. supUI: the hero sheet's choice */
function supPick(h){return R&&R.hero===h&&R.sA===1&&v2r('sup2')&&SUPERS[h+'2']||SUPERS[h]}
function supUI(h){return v2('sup2')&&typeof sup2Sel==='function'&&sup2Sel(h)&&SUPERS[h+'2']||SUPERS[h]}

/* ---------- sounds (FXA.def through sfxDef; the recorder's stub accepts them) ---------- */
sfxDef('supSting',[.3,1,0,0],(t,q,K)=>{const P=q.P,g=q.g;
  K.noise(t,.05*g,.1,.32,'bandpass',700,6500,1.1,1);
  K.sawSweep(t+.07,[220*P,277*P,330*P],.028*g,.01,.55,500,4200,.12,900,5);
  K.tone(t+.07,'sine',110*P,.13*g,.004,.42,55*P,.38);
  K.bell(t+.09,880*P,.04*g,.45);K.bell(t+.15,1319*P,.032*g,.55);K.shard(t+.2,2637*P,.014*g,.4)});
sfxDef('supBoom',[.2,1,0,0],(t,q,K)=>{const g=q.g,s=Math.max(.2,Math.min(1,q.sz||.5));
  K.tone(t,'sine',92,.26*g,.003,.55+.45*s,30,.5);K.noise(t,.13*g,.003,.45+.5*s,'lowpass',2600,180,.8,.8);
  K.choir(t+.02,[262,330,392,523],.016*g*(.6+s),.04,.25+.3*s,.7);K.shard(t+.04,2093,.018*g,.5);K.shard(t+.09,3136,.012*g*s,.4)});
sfxDef('supLadder',[.2,1,0,0],(t,q,K)=>{const sc=[523,587,659,784,880,1047,1175,1319,1568,1760,2093,2349],n=Math.max(3,Math.min(12,Math.round(3+(q.sz||0)*9)));
  for(let i=0;i<n;i++)K.bell(t+i*(.27/n),sc[i]*q.P,(.022+.002*i)*q.g,.16)});
sfxDef('supStar',[.04,0,.1,0],(t,q,K)=>{const P=q.P,g=q.g;K.tone(t,'sine',180*P,.12*g,.002,.16,60*P,.14);K.noise(t,.05*g,.002,.12,'bandpass',1800*P,500,1,1);K.shard(t+.01,2349*P,.014*g,.22)});
sfxDef('supSlam',[.3,1,0,0],(t,q,K)=>{const g=q.g;K.tone(t,'sine',70,.32*g,.002,.7,26,.6);K.noise(t,.18*g,.002,.6,'lowpass',3200,150,.9,.7);
  K.tone(t,'square',55,.06*g,.002,.25,35,.2,0,700);K.noise(t+.02,.05*g,.002,.3,'highpass',3500,0,.7,1.3)});
sfxDef('supFlip',[.06,0,.1,0],(t,q,K)=>{const P=q.P,g=q.g;K.tone(t,'square',330*P,.03*g,.001,.05,660*P,.04,0,2400);K.noise(t,.06*g,.001,.06,'bandpass',2400,900,1.4,1.2);K.bell(t+.01,988*P,.03*g,.15)});
sfxDef('supArc',[.08,0,.1,0],(t,q,K)=>{const g=q.g,P=q.P;K.steps(t,'sawtooth',[880*P,1320*P,700*P,1600*P,990*P,1450*P],.018,.028*g,.13,0,3600);K.noise(t,.03*g,.001,.1,'highpass',5000,0,.7,1.4)});

/* ---------- starting a Super (the 'super' claim: activateStorm's first line) ---------- */
function supDur(h){const row=supPick(h);let d=row?row.t:6;if(lv('thunder'))d*=1.5;if(lv('quickfuse'))d*=.75;return Math.min(lv('thunder')?9:6,d)}
function supIntroLen(){const s=G.set.supI||'auto';return s==='off'?0:s==='quick'?SUP_QUICK:s==='full'?SUP_FULL:(R.supN|0)<=1?SUP_FULL:SUP_QUICK}
function activateSuper(){
  const h=R.hero,row=supPick(h);
  R.storm=0;
  R.stormT=R.stormMax=supDur(h);
  hero.charges=S.charges;
  R.sup=1;
  R.supN=(R.supN|0)+1;
  const keep=SU.crack;SU=supFresh();SU.crack=keep;
  SU.h=h;SU.row=row;SU.alt=row.of?1:0;SU.ph='frz';SU.L=supIntroLen();SU.full=SU.L>=SUP_FULL;SU.t=0;SU.cnt=1;SU.ft=hero.ft;SU.b=hero.bounces;SU.lastStorm=0;
  /* a drag held when the Super starts is let go: the freeze and the aim take the pointer */
  if(aim){aim=null;mus('setSlowmo',false)}
  hero.dmgMul=row.mul/1.5;
  sfx('supSting',{pitch:row.pit,vol:.9});
  haptic(60);
  mus('setSlowmo',true);
  mus('setIntensity',1);
  stormUI();
  if(!G.hints.storm){G.hints.storm=1;save()}
  if(SU.L<=0)supRunStart();
}
/* the freeze is over: the move starts */
function supRunStart(){
  mus('setSlowmo',false);
  SU.t=0;
  if(SU.h==='titan'){SU.ph='aim';SU.auto=0;supAutoTarget();SU.tx=SU.ax;SU.ty=SU.ay;
    if(!G.hints.supAim){G.hints.supAim=1;SU.hint=1;save()}return}
  SU.ph='run';supBegin()}
function supBegin(){
  const h=SU.h;SU.ft=hero.ft;SU.b=hero.bounces;SU.fdist=hero.dist;
  if(h==='nova'){/* STARFALL keeps STORM's opening blast (the only Super that does) */
    sfx('waveStart');flash('255,236,150',.3);shake(10);
    RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:220,t:0,life:.5,col:'#5feaff',w:8});
    for(const e of E){if(e.dead||e.spawnT>0)continue;if(Math.hypot(e.x-hero.x,e.y-hero.y)<220){dmgEnemy(e,S.power*2,false,null,'storm');
      if(!e.dead&&!e.boss){const a=Math.atan2(e.y-hero.y,e.x-hero.x);e.kx+=Math.cos(a)*420/e.mass;e.ky+=Math.sin(a)*420/e.mass}}}}
  else{shake(5);RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:hero.r+70,t:0,life:.35,col:supPal().mid,w:6})}
  if(h==='sage'){WK=SU.alt?SAGE_WK2:SAGE_WK;SU.eT=gT}
  if(h==='rico')ricoRise();
}
const supPal=()=>HPAL[SU.h]||HPAL.nova;

/* ---------- Titan: aim, slam, crater ---------- */
const titR=()=>SU.alt?TITAN_R2:TITAN_R;
function supAutoTarget(){/* the densest 150 u cluster (110 u for AFTERQUAKE): the live enemy with the most others within the slam */
  let bx=hero.x,by=hero.y,bn=-1;const L=E.filter(e=>!e.dead&&e.spawnT<=0),TR=titR();
  for(const a of L){let n=0;for(const b of L){const dx=a.x-b.x,dy=a.y-b.y;if(dx*dx+dy*dy<TR*TR)n+=b.boss?3:1}if(n>bn){bn=n;bx=a.x;by=a.y}}
  /* at least half the ring inside the arena: a cluster on a wall is still inside the 150 u slam */
  SU.ax=clamp(bx,TITAN_R*.5,AW-TITAN_R*.5);SU.ay=clamp(by,TITAN_R*.5,AH-TITAN_R*.5)}
function supAimGo(){if(SU.ph!=='aim')return;SU.ph='slam';SU.t=0;SU.sx=hero.x;SU.sy=hero.y;SU.drag=null;hero.gone=true;hero.vx=hero.vy=0;sfx('flick',{size:1,pitch:.7})}
function supSlamHit(){
  const x=SU.tx,y=SU.ty,TITAN_R=titR();if(SU.alt)SU.c2++;hero.gone=false;hero.x=x;hero.y=y;hero.vx=hero.vy=0;hero.trail.length=0;hero.bk=0;/* Bank First: the slam's relaunch is a new flight */
  sfx('supSlam',{vol:1});shake(16);haptic(60);hitstop=Math.max(hitstop,.09);flash('255,226,90',.3);
  RING.push({x,y,r0:20,r1:TITAN_R,t:0,life:.45,col:'#ffc21a',w:14},{x,y,r0:10,r1:TITAN_R*.6,t:-.06,life:.3,col:'#ff8ccc',w:8});
  shatter(x,y,'#c9a066',18,420);burst(x,y,'#ffc21a',22,380);
  for(const e of E){if(e.dead||e.spawnT>0)continue;const dx=e.x-x,dy=e.y-y,d=Math.hypot(dx,dy);if(d>=TITAN_R+e.r)continue;
    dmgEnemy(e,S.power*TITAN_K*(e.boss?.5:1),false,null,'storm');
    if(!e.dead&&!e.boss){const k=600/e.mass;e.kx+=dx/(d||1)*k;e.ky+=dy/(d||1)*k}}
  /* blocks (lane W): every block within 150 u breaks and towers topple outward, through W's blkBlast(x,y,r) (its breaker
     runs W's counts: R.blkN, the fort, WRECK / DEMOLITION / LEVELED!; the comet is fast, so the slam's breaks count for its
     flight). Without lane W (this branch alone) BLK only holds the stubs, cleared here */
  hero.blaze=true;
  if(BLK.length){if(typeof blkBlast==='function')blkBlast(x,y,TITAN_R);
    else for(let i=BLK.length-1;i>=0;i--){const b=BLK[i];if(Math.hypot(b.x-x,b.y-y)<TITAN_R){debrisBurst(b.x,b.y,6,null,1);BLK.splice(i,1)}}}
  SU.crack={x,y,s:((x*7+y*13)|0)%997+1,w:WV?WV.w:0,t0:gT};
  ifrGo(x,y);
  /* AFTERQUAKE: the first slam is followed at once by a second one on the densest crowd left (the comet rises again) */
  if(SU.alt&&!SU.q&&!(WV&&WV.phase!=='fight')&&E.some(e=>!e.dead)){/* no second slam on an empty arena (cycle 82 review) */SU.q=1;supAutoTarget();SU.tx=SU.ax;SU.ty=SU.ay;SU.ph='slam';SU.t=0;SU.sx=x;SU.sy=y;hero.gone=true;return}
  SU.ph='run';SU.t=0;SU.ft=hero.ft;
  if(WV&&WV.phase!=='fight'){supEndBegin(1);return}
  /* the slam ends with the comet fast, aimed back up the screen */
  const a=-Math.PI/2+(x<AW/2?.35:-.35);hero.vx=Math.cos(a)*S.vmax*.75;hero.vy=Math.sin(a)*S.vmax*.75;hero.blaze=true;
}

/* ---------- Rico: flippers and bumpers ---------- */
function ricoRise(){SU.riseT=gT;SU.bumps.length=0;
  /* FLIPPER LINE: four flippers, no bumpers */
  if(!SU.alt)for(const p of RICO_BUMPS){const r=15;
    if(OBS.some(o=>Math.hypot(o.x-p[0],o.y-p[1])<o.r+r+26))continue;
    if(BLK.some(b=>Math.hypot(b.x-p[0],b.y-p[1])<(b.r||18)+r+14))continue;
    if(Math.hypot(hero.x-p[0],hero.y-p[1])<hero.r+r+24)continue;
    const b={x:p[0],y:p[1],r,t:0,hit:0,lh:-9,su:1,slh:-9};OBS.push(b);SU.bumps.push(b)}
  sfx('supFlip',{pitch:.8});
}
function ricoSink(){if(!SU.bumps.length)return;for(const b of SU.bumps){RING.push({x:b.x,y:b.y,r0:b.r,r1:b.r+16,t:0,life:.25,col:'#9dff7a',w:3});burst(b.x,b.y,'#9dff7a',6,160)}
  filterInPlace(OBS,o=>!o.su);SU.bumps.length=0}
/* flipper i: pivot on the outer end, tip toward the middle; rest angle tips down, a bat swings it up */
const flipPivot=i=>SU.alt?{x:RICO_FX2[i],y:AH-40}:i?{x:RICO_FX[1]+26,y:AH-40}:{x:RICO_FX[0]-26,y:AH-40};
const flipN=()=>SU.alt?4:2;
const FLIP_L=52,FLIP_REST=.42,FLIP_UP=-.5;
function flipAng(i){const f=SU.flips[i],sw=f.sw>0?Math.sin(Math.min(1,f.sw/.14)*Math.PI):0,a=FLIP_REST+(FLIP_UP-FLIP_REST)*sw;return i&1?Math.PI-a:a}
function ricoTick(dt,rdt){
  for(let i=0;i<flipN();i++){const f=SU.flips[i];if(f.cd>0)f.cd-=dt;if(f.sw>0){f.sw+=rdt;if(f.sw>.28)f.sw=0}
    if(f.cd>0)continue;const P=flipPivot(i),a=flipAng(i),ex=P.x+Math.cos(a)*FLIP_L,ey=P.y+Math.sin(a)*FLIP_L;
    for(const c of COM){if(c.dead||c.y<AH*2/3)continue;if(c.vy<-40&&c.blaze)continue;
      if(segDist(c.x,c.y,P.x,P.y,ex,ey)>RICO_ZONE+c.r)continue;
      const mx=(P.x+ex)/2,ang=-Math.PI/2+clamp((c.x-mx)*.012,-.7,.7)+(i&1?-.12:.12),sp=S.vmax*(1+SU.spd);
      c.vx=Math.cos(ang)*sp;c.vy=Math.sin(ang)*sp;c.blaze=true;
      f.cd=RICO_CD;f.sw=.001;if(SU.alt)SU.c2++;sfx('supFlip',{vol:c.ghost?.5:.9});haptic(15);
      RING.push({x:c.x,y:c.y,r0:c.r,r1:c.r+26,t:0,life:.2,col:'#9dff7a',w:4});sparks(c.x,c.y,'#9dff7a',6,260);break}}
  for(const b of SU.bumps){if(b.lh!==b.slh&&b.lh>0){b.slh=b.lh;
    zap({x:b.x,y:b.y},1,S.power*RICO_K,'storm');SU.spd=Math.min(.4,SU.spd+.04);
    const sp=Math.hypot(hero.vx,hero.vy),cap=S.vmax*(1+SU.spd);if(sp>1&&sp<cap&&Math.hypot(hero.x-b.x,hero.y-b.y)<b.r+hero.r+12){const k=Math.min(cap,sp*1.04)/sp;hero.vx*=k;hero.vy*=k}}}
}

/* ---------- per-flick: Rico pays charges, Jinx's mirrors copy the flick ---------- */
function supFlick(){
  if(!SU.row.free&&hero.charges>0){hero.charges--;hero.chargeT=0}
  if(SU.h==='jinx'){const P=[[AW-hero.x,hero.y,-1,1],[hero.x,AH-hero.y,1,-1],[AW-hero.x,AH-hero.y,-1,-1]];
    /* DOUBLE TAKE: only the both-ways mirror, at full damage */
    for(let i=SU.alt?2:0;i<3;i++){let g=SU.mir[i];if(!g||g.dead){g=mkFGhost(P[i][0],P[i][1]);SU.mir[i]=g;if(!g)continue}
      g.x=P[i][0];g.y=P[i][1];g.vx=hero.vx*P[i][2];g.vy=hero.vy*P[i][3];g.blaze=true;g.life=3;g.bounces=0;g.bk=0;g.trail.length=0;
      g.dmgMul=(SU.alt?JINX_K2:JINX_K)*SU.row.mul/1.5;g.tint=SU.alt?'#ff8ccc':'#c58bff';g.supM=1;if(SU.alt)SU.c2++}
    RING.push({x:AW/2,y:AH/2,r0:6,r1:40,t:0,life:.2,col:'#c58bff',w:3})}
}

/* ---------- the clock: called from update()'s R.stormT branch; returns 2 while the comet is held (aim, slam), 1 otherwise ---------- */
function supStep(dt,rdt){
  if(!SU.ph||!v2r('super'))return 0;
  const ph=SU.ph;
  if(ph==='frz'){SU.t+=rdt;if(SU.t>=SU.L)supRunStart();return 2}
  if(ph==='aim'){SU.t+=rdt;R.stormT=Math.max(SUP_END+.05,R.stormT-rdt);hero.vx=hero.vy=0;
    if(!SU.drag&&gT-SU.auto>.25){SU.auto=gT;supAutoTarget();SU.tx+=(SU.ax-SU.tx)*.6;SU.ty+=(SU.ay-SU.ty)*.6}
    if(SU.t>=SUP_AIM){if(!SU.drag){SU.tx=SU.ax;SU.ty=SU.ay}supAimGo()}
    return 2}
  if(ph==='slam'){SU.t+=rdt;R.stormT=Math.max(SUP_END+.05,R.stormT-rdt);const p=Math.min(1,SU.t/SUP_SLAM);
    hero.x=lerp(SU.sx,SU.tx,p);hero.y=lerp(SU.sy,SU.ty,p);hero.vx=hero.vy=0;
    if(p>=1)supSlamHit();return 2}
  if(ph==='run'){
    R.stormT-=dt;
    if(hero.ft!==SU.ft){SU.ft=hero.ft;supFlick()}
    supTick(dt,rdt);
    if(R.stormT<=SUP_END)supEndBegin();else if(WV&&WV.phase!=='fight')supEndBegin(1);
    return 1}
  if(ph==='end'){SU.t+=rdt;R.stormT=Math.max(0,R.stormT-rdt);
    if(SU.flOn)emberFlare(rdt);
    if(SU.t>=SUP_HUSH&&!SU.fly){SU.fly={t:0,x:hero.x,y:hero.y};sfx('supLadder',{size:Math.min(1,SU.n/SUP_SPK),pitch:SU.row.pit})}
    if(SU.fly)SU.fly.t+=rdt;
    if(SU.t>=SUP_END||R.stormT<=0)supBoom();
    return 1}
  if(ph==='tail'){/* the Super's unspent seconds after a wave it cleared: invulnerable, free flicks, the comet kept fast (classic
     STORM's carry into the next wave); no effect, no sparks */
    R.stormT-=dt;if(R.stormT<=0){R.stormT=0;SU.ph='';hero.dmgMul=1;sfx('focusOut');mus('setIntensity',.6);stormUI()}
    return 1}
  return 0}
/* the Super's own effect, every step of the run phase (dt = comet time; the world runs at dt*WK) */
function supTick(dt,rdt){
  const h=SU.h,wdt=dt*WK;
  if(h==='nova'){
    for(const s of SU.stars){s.t+=wdt;if(s.t>=NOVA_FALL&&!s.done){s.done=1;novaLand(s)}}
    filterInPlace(SU.stars,s=>s.t<NOVA_FALL+.35);if(SU.beams.length)filterInPlace(SU.beams,b=>gT-b.t<.45)}
  else if(h==='ember'){
    if(SU.alt){/* FIRE RING: patches on bounces only (supPost) */}
    else if(hero.blaze&&SU.fN<EMB_MAX&&!SU.flOn&&hero.dist-SU.fdist>=EMB_STEP){SU.fdist=hero.dist;SU.fN++;addFire(hero.x,hero.y,false);const f=FIRE[FIRE.length-1];
      f.life=Math.max(f.life,R.stormT+.6);f.sup=1;SU.fires.push({x:f.x,y:f.y,f})}
    else if(!hero.blaze)SU.fdist=hero.dist;
    if(!SU.flOn&&R.stormT<=SUP_END+.32&&SU.fires.length){SU.flOn=1;SU.flare=0;SU.flN=SU.fires.length}
    if(SU.flOn)emberFlare(rdt)}
  else if(h==='volt'){
    for(const n of SU.nodes){if(n.e&&!n.e.dead){n.x=n.e.x;n.y=n.e.y}else n.e=null}
    SU.pulse+=wdt;if(SU.pulse>=VOLT_PULSE){SU.pulse-=VOLT_PULSE;if(SU.arcs.length){SU.pulseT=gT;sfx('supArc',{vol:.5,pitch:.8});supPulse()}}}
  else if(h==='rico')ricoTick(dt,rdt);
  else if(h==='sage'){
    for(const o of SU.echo.values())if(o.e&&!o.e.dead){o.x=o.e.x;o.y=o.e.y}}
}
/* after the comets moved this step (the 'update' hook): what they hit and bounced off. An enemy hit this step has e.lh[comet id]
   === wT; one the hit killed is still in E (dead) until update() filters it, so it counts too */
function supPost(){
  const h=SU.h;
  if(h==='ember'&&SU.alt){/* FIRE RING: a patch twice the size on every bounce, none on the way */
    if(hero.bounces<SU.b)SU.b=0;
    if(hero.bounces>SU.b){SU.b=hero.bounces;if(SU.fN<EMB_MAX&&!SU.flOn){SU.fN++;SU.c2++;addFire(hero.x,hero.y,true);const f=FIRE[FIRE.length-1];
      f.life=Math.max(f.life,R.stormT+.6);f.sup=1;SU.fires.push({x:f.x,y:f.y,f,big:1})}}}
  else if(h==='nova'){
    if(hero.bounces<SU.b)SU.b=0;
    if(hero.bounces>SU.b){SU.b=hero.bounces;if(gT-SU.lastStar>=NOVA_GAP){SU.lastStar=gT;SU.stars.push({x:hero.x,y:hero.y,t:0})}}}
  else if(h==='volt'){
    for(const e of E){if(e.spawnT>0||SU.nodes.length>=VOLT_MAX||!e.lh)continue;if(e.lh[hero.id]===wT&&!SU.nodes.some(n=>n.e===e||n.src===e)){
      const k=SU.nodes.length,n=SU.alt?voltPin(e,k):{e,x:e.x,y:e.y,t:gT};SU.nodes.push(n);
      if(SU.alt){SU.c2++;dmgEnemy(e,S.power*VOLT_K*(e.boss?.5:1),false,null,'storm')}
      for(let j=Math.max(0,k-3);j<k;j++){SU.arcs.push([j,k]);supArcHit(SU.nodes[j],n)}
      if(k)sfx('supArc',{vol:.7,pitch:1+k*.03});SU.pulseT=gT}}}
  else if(h==='sage'){
    for(const e of E){if(e.spawnT>0||!e.lh)continue;if(e.lh[hero.id]===wT&&SU.echo.size<80){
      const d=strikeDmg(hero,e,S.vmax)*(SU.alt?SAGE_ST2:SAGE_ST),o=SU.echo.get(e);if(SU.alt)SU.c2++;if(o){o.d+=d;o.x=e.x;o.y=e.y}else SU.echo.set(e,{e,x:e.x,y:e.y,d})}}}
  /* ghost comets made during a Super hit at its multiplier, not STORM's 1.5 (mirrors set their own) */
  for(const c of COM)if(c.ghost&&!c.sM){c.sM=1;if(!c.supM)c.dmgMul*=SU.row.mul/1.5}
}
function novaLand(s){const r=NOVA_R;
  /* STAR CHAIN: each star links to the one before with a beam (0.4 x power to everything on the line, once per beam) */
  const pv=SU.lastLand;if(SU.alt){SU.lastLand={x:s.x,y:s.y};if(pv){SU.c2++;SU.beams.push({ax:pv.x,ay:pv.y,bx:s.x,by:s.y,t:gT});
    for(const e of E){if(e.dead||e.spawnT>0)continue;if(segDist(e.x,e.y,pv.x,pv.y,s.x,s.y)<e.r+8)dmgEnemy(e,S.power*NOVA_BEAM*(e.boss?.5:1),false,null,'storm')}}}RING.push({x:s.x,y:s.y,r0:8,r1:r,t:0,life:.3,col:'#ffd030',w:6});sparks(s.x,s.y,'#fff27a',8,260);
  sfx('supStar',{vol:.8,pitch:.9+((s.x*3+s.y)|0)%5*.05});shake(2.5);
  for(const e of E){if(e.dead||e.spawnT>0)continue;if(Math.hypot(e.x-s.x,e.y-s.y)<r+e.r)dmgEnemy(e,S.power*(e.boss?.5:1),false,null,'storm')}}
/* STORM CAGE: a node pins to the wall nearest its enemy, every other one to the opposite wall through it, so the arcs cross the
   arena; a pinned arc hits what is on its line (as a pulse does) */
function voltPin(e,k){const d=[e.x,AW-e.x,e.y,AH-e.y];let w=0;for(let i=1;i<4;i++)if(d[i]<d[w])w=i;if(k&1)w^=1;const m=8;
  return{e:null,src:e,pin:1,x:w===0?m:w===1?AW-m:clamp(e.x,m,AW-m),y:w===2?m:w===3?AH-m:clamp(e.y,m,AH-m),t:gT}}
function supArcHit(a,b){if(a.pin||b.pin){for(const e of E){if(e.dead||e.spawnT>0)continue;if(segDist(e.x,e.y,a.x,a.y,b.x,b.y)<e.r+6)dmgEnemy(e,S.power*VOLT_K*(e.boss?.5:1),false,null,'storm')}
    BOLT.push({ax:a.x,ay:a.y,bx:b.x,by:b.y,t:0,life:.18});return}
  const L=[a,b];for(const n of L)if(n.e&&!n.e.dead)dmgEnemy(n.e,S.power*VOLT_K,false,null,'storm');
  BOLT.push({ax:a.x,ay:a.y,bx:b.x,by:b.y,t:0,life:.18})}
function supPulse(){/* every live arc pulses: its two ends and anything touching the line take 0.6 x power, once each */
  const hit=new Set();for(const [i,j] of SU.arcs){const a=SU.nodes[i],b=SU.nodes[j];
    for(const e of E){if(e.dead||e.spawnT>0||hit.has(e))continue;if(segDist(e.x,e.y,a.x,a.y,b.x,b.y)<e.r+6){hit.add(e)}}}
  for(const e of hit)dmgEnemy(e,S.power*VOLT_K*(e.boss?.5:1),false,null,'storm')}
function emberFlare(rdt){/* every patch goes off in the order it was written, 0.3 s (real time) from first to last */
  const n=SU.flN,step=.3/Math.max(1,n);SU.flare+=rdt;
  while(SU.fires.length&&SU.flare>=0){const f=SU.fires.shift();SU.flare-=step;const i=n-SU.fires.length;
    const ER=f.big?EMB_R2:EMB_R;RING.push({x:f.x,y:f.y,r0:6,r1:ER,t:0,life:.28,col:'#ff8a1e',w:f.big?7:5});burst(f.x,f.y,'#ffb84a',lowFx()?3:6,220);
    if(i%4===1)sfx('explode',{size:.4,vol:.45,pitch:1+i*.01});
    if(f.f)f.f.t=Math.max(f.f.t,f.f.life-.2);
    for(const e of E){if(e.dead||e.spawnT>0)continue;if(Math.hypot(e.x-f.x,e.y-f.y)<ER+e.r)dmgEnemy(e,S.power*EMB_K*(e.boss?.5:1),false,null,'storm')}}
  if(!SU.fires.length)SU.flOn=0}
/* the effect ends: Ember's last flares, Sage's echoes land, Rico's table sinks; then the hush and the RELEASE. carry: the wave
   was cleared mid-Super, so the invulnerable seconds left after the release are kept (SU.keep; the 'tail' phase after supBoom)
   instead of thrown away */
function supEndBegin(carry){
  if(SU.ph==='end')return;
  SU.keep=carry?Math.max(0,R.stormT-SUP_END):0;
  if(SU.h==='ember'&&SU.fires.length&&!SU.flOn){SU.flOn=1;SU.flare=0;SU.flN=SU.fires.length}
  if(SU.h==='sage'){WK=1;sageLand()}
  if(SU.h==='rico')ricoSink();
  SU.ph='end';SU.t=0;R.stormT=Math.min(R.stormT,SUP_END);
  mus('setSlowmo',true)}
function sageLand(){if(!SU.echo.size)return;let k=0;
  for(const o of SU.echo.values()){const d=Math.max(1,o.d);k++;
    RING.push({x:o.x,y:o.y,r0:4,r1:26,t:0,life:.3,col:'#ffc21a',w:4});if(G.set.nums!==0)num(o.x,o.y-10,d,false);
    if(o.e&&!o.e.dead)dmgEnemy(o.e,d,false,null,'storm');
    else for(const e of E){if(e.dead||e.spawnT>0)continue;if(Math.hypot(e.x-o.x,e.y-o.y)<26+e.r){dmgEnemy(e,d*(e.boss?.5:1),false,null,'storm');break}}}
  sfx('supStar',{vol:1,pitch:.6});shake(4+Math.min(8,k*.3));SU.echo.clear()}
/* the RELEASE (PLAN-2.0 4): radius min(300, 90+3n), damage power x min(2, .6+.02n), bosses at 50% */
function supBoom(){
  const n=SU.n,x=hero.x,y=hero.y,r=relR(n),k=relK(SU.kills),key=relKey(n),pal=supPal(),h=SU.h;
  SU.ph='';SU.cnt=0;SU.fly=null;R.stormT=0;R.sup=0;WK=1;hero.dmgMul=1;hero.gone=false;
  mus('setSlowmo',false);mus('setIntensity',.6);
  RING.push({x,y,r0:hero.r,r1:r,t:0,life:.5,col:pal.deep,w:16},{x,y,r0:hero.r,r1:r*.7,t:-.05,life:.4,col:pal.mid,w:9});
  if(!lowFx())RING.push({x,y,r0:hero.r,r1:r*1.06,t:-.1,life:.45,col:'#fff27a',w:4});
  burst(x,y,pal.mid,Math.min(40,10+n),360);
  sfx('supBoom',{size:Math.min(1,n/SUP_SPK),vol:1});
  shake(6+Math.min(10,n/6));haptic(n>=30?60:30);hitstop=Math.max(hitstop,.05);
  if(n>=6)flash('255,236,150',n>=30?.35:.18);
  for(const e of E){if(e.dead||e.spawnT>0)continue;const dx=e.x-x,dy=e.y-y,d=Math.hypot(dx,dy);if(d>=r+e.r)continue;
    dmgEnemy(e,S.power*k*(e.boss?.5:1),false,null,'storm');if(!e.dead&&!e.boss){const q=360/e.mass;e.kx+=dx/(d||1)*q;e.ky+=dy/(d||1)*q}}
  if(n>=30)ifrGo(x,y);
  /* Aftershock: a ring of fire patches every 40 u (8 to 24 of them; card-arm gate: at every 26 u it read easier on hearts over 128
     paired seeds) */
  if(lv('aftershock')){const rr2=r*.6,m=Math.max(8,Math.min(24,Math.round(TAU*rr2/40)));for(let i=0;i<m;i++){const a=i*TAU/m,fx=x+Math.cos(a)*rr2,fy=y+Math.sin(a)*rr2;
    if(fx<0||fy<0||fx>AW||fy>AH)continue;addFire(fx,fy,false);const f=FIRE[FIRE.length-1];f.life=2;f.t=0}}
  let best=0;
  if(!R.daily&&!R.rush&&G.rec){const rc=G.rec.rel||(G.rec.rel={}),old=rc[h]|0;if(n>old){rc[h]=n;best=old>=6&&key?1:0}}
  R.rlB=Math.max(R.rlB|0,n);
  SU.rel={key,n,t:0,best,h,x,y};
  ricoSink();
  for(const g of SU.mir)if(g&&!g.dead)g.life=Math.min(g.life,.4);
  /* a wave cleared mid-Super: the seconds left stay (invulnerable, free flicks, the Super's damage) */
  if(SU.keep>.05){SU.ph='tail';R.stormT=SU.keep;hero.dmgMul=SU.row.mul/1.5;mus('setIntensity',1)}
  SU.keep=0;
  stormUI();
}

/* ---------- hooks ---------- */
FSH.on('super',()=>{
  if(!v2r('super')||!R||!SUPERS[R.hero])return 0;
  if(SU.ph){if(SU.ph==='frz')SU.t=Math.max(SU.t,SU.L-SUP_SKIP);else if(SU.ph==='aim')supAimGo();return 1}
  if(state!=='play'||!WV||WV.phase!=='fight'||R.storm<100||R.stormT>0)return 0;
  activateSuper();return 1});
/* the tail (seconds carried past a cleared wave) holds nothing: the between-waves flow and the card screens run as with STORM */
const supLive=()=>!!SU.ph&&SU.ph!=='tail'&&v2r('super');
FSH.on('hold',()=>supLive()?1:0);
FSH.on('flow',()=>supLive()?1:0);
FSH.on('aimSlow',()=>supLive()&&SU.ph!=='run'?1:0);
FSH.on('timeK',()=>{const p=SU.ph;if(!p||p==='tail')return 1;if(p==='frz')return 0;if(p==='aim')return SUP_AIMK;if(p==='slam')return .35;if(p==='end')return SU.t<SUP_HUSH?.3:.45;return 1});
/* a kill in a Super: a spark (2 with Spark Collector, for the name and radius); the damage counts kills only (cap 2.0 at 70) */
FSH.on('kill',(e,src,c)=>{if(!SU.cnt||!v2r('super'))return;const k=lv('sparkcol')?2:1;for(let i=0;i<k;i++){if(SU.pops.length<SUP_SPK)SU.pops.push(gT)}SU.n+=k;SU.kills++});
FSH.on('cleared',()=>{if(!v2r('super'))return;if(SU.ph==='run')supEndBegin(1);else if(SU.ph==='aim')supAimGo()});
FSH.on('reset',()=>{SU=supFresh()});
/* Quick Fuse tops up only what the meter gained since the last step: a new run (or a resumed one) and a new wave (the STORM
   card's jump to 50 comes before 'waveStart') start counting from the meter as it is */
FSH.on('newRun',()=>{if(R)SU.lastStorm=R.storm});
FSH.on('waveStart',()=>{if(R)SU.lastStorm=R.storm});
FSH.on('arena',()=>{if(SU.crack&&WV&&SU.crack.w!==WV.w)SU.crack=null});
FSH.on('update',(wdt,rdt,dt)=>{
  if(!v2r('super')||!R)return;
  if(SU.ph==='run')supPost();
  if(SU.rel){SU.rel.t+=rdt;if(SU.rel.t>1.6)SU.rel=null}
  /* Quick Fuse: the meter fills 15% faster (every gain since the last step is topped up); when the top-up is what fills it,
     the ready cue gainStorm would have given plays here */
  if(R.stormT<=0&&R.storm<100&&SU.lastStorm>=0&&lv('quickfuse')&&R.storm>SU.lastStorm){R.storm=Math.min(100,SU.lastStorm+(R.storm-SU.lastStorm)*1.15);
    if(R.storm>=100)supReadyCue();stormUI()}
  SU.lastStorm=R.storm;
  /* the first time a hero's Super is ready, say its name (gainStorm skips the STORM toast while a Super stands in for it) */
  const row=supRow();
  if(row&&R.storm>=100&&R.stormT<=0){if(!SU.rdy){SU.rdy=1;const k='sup_'+R.hero;if(!G.hints[k]){G.hints[k]=1;save();
    toast(ico(row.ic)+' '+(COARSE?T('<b>{0} ready!</b> Tap the button',esc(T(row.n))):T('<b>{0} ready!</b> Press Space or click the button',esc(T(row.n)))),3400)}}}else SU.rdy=0;
});
/* the meter is full: the sound and the floating label (gainStorm's cue, naming the Super) */
function supReadyCue(){const row=supRow();sfx('legend',{vol:.7});txt(hero.x,hero.y-30,row?T('{0} READY',T(row.n)):'STORM READY','#ffe95c',15,1.2)}

/* ---------- input: the freeze takes taps (skip), Titan's aim takes the drag (move the ring) and the release (slam) ---------- */
const supTake=()=>state==='play'&&!!SU.ph&&SU.ph!=='run'&&SU.ph!=='end'&&SU.ph!=='tail'&&v2r('super');
addEventListener('pointerdown',e=>{if(e.target!==cv||!supTake())return;e.stopImmediatePropagation();e.preventDefault();
  if(SU.ph==='frz')SU.t=Math.max(SU.t,SU.L-SUP_SKIP);
  else if(SU.ph==='aim'&&!SU.drag)SU.drag={id:e.pointerId,x0:e.clientX,y0:e.clientY,tx:SU.tx,ty:SU.ty,mv:0}},true);
addEventListener('pointermove',e=>{const d=SU.drag;if(!d||e.pointerId!==d.id||SU.ph!=='aim')return;e.stopImmediatePropagation();
  const k=1.6/Math.max(.2,SC);SU.tx=clamp(d.tx+(e.clientX-d.x0)*k,30,AW-30);SU.ty=clamp(d.ty+(e.clientY-d.y0)*k,30,AH-30);
  if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)>8)d.mv=1},true);
const supUp=e=>{const d=SU.drag;if(!d||e.pointerId!==d.id)return;e.stopImmediatePropagation();SU.drag=null;if(SU.ph==='aim')supAimGo()};
addEventListener('pointerup',supUp,true);addEventListener('pointercancel',supUp,true);
addEventListener('keydown',e=>{if(e.repeat||(e.key!==' '&&e.key!=='Enter')||!supTake())return;e.stopImmediatePropagation();e.preventDefault();
  if(SU.ph==='frz')SU.t=Math.max(SU.t,SU.L-SUP_SKIP);else if(SU.ph==='aim')supAimGo()},true);

/* ---------- the STORM button (stormUI calls this): the Super's icon and name instead of STORM ---------- */
function supLabel(b){const row=supRow(),want=row?T(row.n):'STORM',sm=b.querySelector('small');
  if(sm&&sm.textContent===want&&b.classList.contains('sup')===!!row)return;
  if(!row&&!b.classList.contains('sup'))return;
  b.innerHTML=ico(row?row.ic:'bolt')+'<small>'+esc(want)+'</small>'+(WIDE?'<kbd>'+T('Space')+'</kbd>':'');
  b.classList.toggle('sup',!!row);
  /* the label box is 46 px (the hexagon's yellow face is 45 px between its straight sides; the label sits on them). Long names
     (Russian ЗВЕЗДОПАД, Portuguese LABIRINTO DE ESPELHOS) shrink to fit, measured on a canvas in the label's font (the button
     may be hidden, so there is no layout to read) */
  const s2=b.querySelector('small');if(row&&s2&&!WIDE){const m=supMeasure(),ws=String(want).toUpperCase().split(/\s+|(?<=-)/),
      W=46,lines=fs=>{m.font='400 '+fs+'px '+FD;const sp=m.measureText(' ').width,wd=x=>m.measureText(x).width+.5;let n=1,cur=0,big=0,pv='';
        for(const x of ws){const w=wd(x);big=Math.max(big,w);const add=cur?cur+(/-$/.test(pv)?0:sp)+w:w;if(cur&&add>W){n++;cur=w}else cur=add;pv=x}return big>W?9:n};
    /* two lines at most, no word wider than the box: step the size down from 8.5 px until it fits (6.5 px at the least) */
    let fs=8.5;while(fs>6.5&&lines(fs)>2)fs-=.125;s2.style.fontSize=fs<8.5?fs.toFixed(2)+'px':''}}
let SUPM=null;const supMeasure=()=>SUPM||(SUPM=document.createElement('canvas').getContext('2d'));
{const st=document.createElement('style');
  st.textContent='body:not(.wide) #stormBtn.sup small{font-size:8.5px;line-height:1.02;max-width:46px;white-space:normal;text-align:center;letter-spacing:0}'
    +'#stormBtn.sup .ico{font-size:21px}body:not(.wide) #stormBtn.sup{padding:0 0 7px}body:not(.wide) #stormBtn.sup:active{padding:2px 0 5px}'
    +'.hcard .supl{margin-top:4px;font-size:12px;line-height:1.3;color:#eaf3ff}.hcard .supl .ico{width:14px;height:14px;vertical-align:-2px;fill:#ffd030;stroke:var(--ink,#1c1433);stroke-width:18;paint-order:stroke fill}'
    +'.hcard .supl b{display:block;font-family:var(--fd);font-weight:400;letter-spacing:.02em;color:#fff27a}.hcard .supl em{display:block;font-style:normal;color:#9fd8ff}';
  document.head.appendChild(st)}

/* ---------- hero sheet, Records, How to play ---------- */
FSH.on('heroRows',(id,hx,own)=>{if(!v2('super'))return;const s=supUI(id);if(!s)return;const rb=G.rec&&G.rec.rel?G.rec.rel[id]|0:0;
  hx.push('<div class="supl"><b>'+ico(s.ic)+' '+esc(T('Super: {0}',T(s.n)))+'</b>'+esc(T(s.d))+(rb?' <em>'+esc(T('Biggest Release'))+': '+rb+(relKey(rb)?' · '+esc(T(relKey(rb))):'')+'</em>':'')+'</div>')});
FSH.on('recRows',xr=>{if(!v2('super'))return;const rc=(G.rec&&G.rec.rel)||{};
  xr.push('<div class="sect">'+esc(T('Biggest Release'))+'</div>'+Object.keys(HEROES).map(h=>{const n=rc[h]|0,s=supUI(h);
    return'<div class="rrow'+(G.heroes[h]?'':' off')+'"><span>'+esc(HEROES[h].name)+(s?' · '+esc(T(s.n)):'')+'</span><b>'+(n?n+(relKey(n)?' · '+esc(T(relKey(n))):''):'-')+'</b></div>'}).join(''))});
FSH.on('howPages',(hp,hw)=>{if(!v2('super'))return;
  hp.push(hw('supNova',T('<b>Supers:</b> when the STORM meter is full, the button shows your hero\'s own Super. Tap it: time stops for a moment, then the move runs.')));
  hp.push(hw('sparkcol',T('Every kill during a Super adds a spark. When it ends, the sparks fly back for the <b>RELEASE</b>, a shockwave that grows with them: GUST, SQUALL, GALE, TEMPEST, HURRICANE, MAELSTROM.')));
  hp.push(hw('comet',T('Every hero has a different Super. The Heroes screen tells you what each one does.')))});

/* ---------- drawing (arena units unless said; no rnd(): gT and fixed hashes only) ---------- */
const sh01=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v)};
let SUPHAT=null,SUPHATQ=0;
function supHatch(){const q=SPZ||SC*DPR;if(SUPHAT&&SUPHATQ===q)return SUPHAT;
  const T6=Math.max(2,Math.round(6*q)),c=document.createElement('canvas');c.width=c.height=T6;const x=c.getContext('2d');
  x.strokeStyle='#ffc21a';x.lineWidth=2.2*T6/6;x.lineCap='butt';x.beginPath();for(const s of[0,T6,2*T6]){x.moveTo(s+T6,-T6);x.lineTo(-T6,s+T6)}x.stroke();
  SUPHAT=cx.createPattern(c,'repeat');SUPHATQ=q;if(SUPHAT&&SUPHAT.setTransform&&typeof DOMMatrix!=='undefined')SUPHAT.setTransform(new DOMMatrix().scale(6/T6));return SUPHAT}
/* a spark star (6 u, INK outline, the hero's mid colour) baked once per hero */
function supStarCell(h){const P=HPAL[h]||HPAL.nova;return tSpr('supStar'+h,17,17,c=>{starPath(c,0,0,6,2.7,0);c.strokeStyle='#1c1433';c.lineWidth=2.6;c.stroke();c.fillStyle=P.mid;c.fill()})}
function starPath(c,x,y,ro,ri,rot,keep){if(!keep)c.beginPath();for(let i=0;i<10;i++){const r=i%2?ri:ro,a=(rot||0)+i*Math.PI/5-Math.PI/2;if(i)c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);else c.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}c.closePath()}
/* floor: Titan's crater and aim ring, Nova's landing marks, Rico's flippers */
FSH.on('drawFloorFx',()=>{
  if(!R||!v2r('super'))return;
  const k=SU.crack;if(k){supCrack(k)}
  if(!SU.h)return;
  if(SU.ph==='aim')supAimRing();
  if(SU.ph==='slam'){const p=Math.min(1,SU.t/SUP_SLAM);shadowAt(cx,SU.tx,SU.ty+6,(1.15+.8*p)*hero.r,(.55+.4*p)*hero.r,.2+.3*p)}
  if(SU.h==='nova')for(const s of SU.stars){if(s.done)continue;const p=Math.min(1,s.t/NOVA_FALL);cx.setLineDash([]);
    cx.beginPath();cx.arc(s.x,s.y,10+12*(1-p),0,TAU);inkStroke(cx,2.4,'#ffd030',.5+.5*p)}
  if(SU.h==='rico'&&(SU.ph==='run'||SU.ph==='end'))drawFlippers();
});
/* the crater: a scuffed floor patch (light, ragged, never a dark disc) and a few uneven ground cracks with branches (no rings,
   so no web). Built once per crater as two Path2D (k.pf, k.pc) from its seed; each frame only strokes them */
function supCrackPaths(k){const rn=mulberry(k.s),pf=new Path2D(),pc=new Path2D();
  for(let i=0;i<9;i++){const q=i*TAU/9,r=22+rn()*16;if(i)pf.lineTo(k.x+Math.cos(q)*r,k.y+Math.sin(q)*r);else pf.moveTo(k.x+Math.cos(q)*r,k.y+Math.sin(q)*r)}pf.closePath();
  const n=6+((k.s>>2)&1),a0=rn()*TAU;
  for(let i=0;i<n;i++){let ang=a0+i*TAU/n+(rn()-.5)*.8,r=14+rn()*8,x=k.x+Math.cos(ang)*r,y=k.y+Math.sin(ang)*r;pc.moveTo(x,y);
    const L=45+rn()*(i%2?60:110),m=3+(rn()*3|0);let bx=0,by=0,ba=0;
    for(let j=0;j<m;j++){ang+=(rn()-.5)*.9;r+=L/m;x=k.x+Math.cos(ang)*r;y=k.y+Math.sin(ang)*r;pc.lineTo(x,y);if(j===1){bx=x;by=y;ba=ang}}
    if(rn()<.7){const sd=rn()<.5?-1:1,bl=18+rn()*26;pc.moveTo(bx,by);pc.lineTo(bx+Math.cos(ba+sd*.7)*bl*.55,by+Math.sin(ba+sd*.7)*bl*.55);pc.lineTo(bx+Math.cos(ba+sd*.5)*bl,by+Math.sin(ba+sd*.5)*bl)}}
  k.pf=pf;k.pc=pc}
function supCrack(k){if(!k.pc)supCrackPaths(k);const age=gT-k.t0,a=age<.15?age/.15:1;cx.save();cx.lineCap=cx.lineJoin='round';cx.setLineDash([]);
  cx.globalAlpha=.3*a;cx.fillStyle='#fff6dc';cx.fill(k.pf);
  cx.strokeStyle='#1c1433';cx.lineWidth=3;cx.globalAlpha=.5*a;cx.stroke(k.pc);cx.strokeStyle='#fff6dc';cx.lineWidth=1.2;cx.globalAlpha=.55*a;cx.translate(-1.2,-1.2);cx.stroke(k.pc);cx.restore()}
function supAimRing(){const x=SU.tx,y=SU.ty,r=titR(),p=Math.min(1,SU.t/SUP_AIM),pat=supHatch();cx.save();cx.setLineDash([]);
  /* clipped to the arena: a ring on a wall shows its inside half, not a stroke over the frame */
  cx.beginPath();cx.rect(0,0,AW,AH);cx.clip();
  /* the flight line from the comet to the spot: a dashed arc, so the drop reads before it happens */
  {const mx=(hero.x+x)/2,my=Math.min(hero.y,y)-60-Math.hypot(x-hero.x,y-hero.y)*.15;cx.beginPath();cx.moveTo(hero.x,hero.y);cx.quadraticCurveTo(mx,my,x,y);
    cx.setLineDash([10,8]);cx.lineDashOffset=-gT*40;inkStroke(cx,4.4,'#fff27a');cx.setLineDash([])}
  cx.globalAlpha=.6;cx.fillStyle=pat||'rgba(255,194,26,.3)';cx.beginPath();cx.arc(x,y,r,0,TAU);cx.fill();
  cx.globalAlpha=1;cx.beginPath();cx.arc(x,y,r,0,TAU);inkStroke(cx,5,'#ffc21a');
  /* the time left: a fat arc that empties clockwise */
  cx.beginPath();cx.arc(x,y,r+9,-Math.PI/2,-Math.PI/2+TAU*(1-p));inkStroke(cx,4,'#fff27a');
  cx.beginPath();cx.arc(x,y,r-7,0,TAU);cx.setLineDash([7,6]);cx.lineDashOffset=-gT*30;cx.strokeStyle='rgba(255,255,255,.8)';cx.lineWidth=1.4;cx.stroke();cx.setLineDash([]);
  /* a cross at the centre (4 bars, no ring in a ring) */
  cx.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2+.785;cx.moveTo(x+Math.cos(a)*10,y+Math.sin(a)*10);cx.lineTo(x+Math.cos(a)*26,y+Math.sin(a)*26)}inkStroke(cx,4.4,'#fff27a');
  cx.restore()}
function drawFlippers(){const up=Math.min(1,(gT-SU.riseT)/.2),lf=lowFx();
  for(let i=0;i<flipN();i++){const P=flipPivot(i),a=flipAng(i),y=P.y+(1-up)*40;cx.save();cx.translate(P.x,y);
    const bar=c=>{c.beginPath();c.arc(0,0,9,Math.PI/2,Math.PI*1.5);c.lineTo(FLIP_L,-5);c.arc(FLIP_L,0,5,-Math.PI/2,Math.PI/2);c.closePath()};
    toyFlat(cx,bar,{col:'#9dff7a',dark:'#3a9a2a',side:'#256b1a',lw:2.2,k:1.4,drop:lf?0:4,rot:a,fl:false});
    cx.beginPath();cx.arc(0,0,4,0,TAU);cx.fillStyle='#efe9ff';cx.fill();cx.strokeStyle='#1c1433';cx.lineWidth=1.4;cx.stroke();cx.restore()}}
/* over the comets: falling stars, the arc web, Sage's dial, Titan's meteor, the spark ring and the sparks flying home */
FSH.on('drawOverFx',rdt=>{
  if(!R||!v2r('super'))return;
  if(!SU.h||(!SU.ph&&!SU.fly)||SU.ph==='tail')return;
  const lf=lowFx(),pal=supPal();cx.save();cx.setLineDash([]);cx.lineJoin=cx.lineCap='round';
  if(SU.h==='nova')for(const s of SU.stars){if(s.done)continue;const p=Math.min(1,s.t/NOVA_FALL),z=220*(1-p)*(1-p),x=s.x+z*.35,y=s.y-z,ro=11;
    if(!lf){cx.beginPath();cx.moveTo(x+18,y-50);cx.lineTo(x,y);inkStroke(cx,5,'rgba(255,240,170,.85)',.8)}
    starPath(cx,x,y,ro+2,ro*.45+2,gT*3);cx.fillStyle='#1c1433';cx.fill();starPath(cx,x,y,ro,ro*.45,gT*3);cx.fillStyle='#ffd030';cx.fill();
    starPath(cx,x-1.2,y-1.4,ro*.6,ro*.27,gT*3);cx.fillStyle='#fff6b8';cx.fill()}
  if(SU.h==='nova'&&SU.beams.length){/* STAR CHAIN beams: a gold bar from star to star, fading out */
    for(const b of SU.beams){const a=Math.max(0,1-(gT-b.t)/.45);cx.beginPath();cx.moveTo(b.ax,b.ay);cx.lineTo(b.bx,b.by);inkStroke(cx,3+5*a,a>.6?'#fffbe0':'#ffd030',a)}}
  if(SU.h==='volt'&&SU.arcs.length){const pl=Math.max(0,1-(gT-SU.pulseT)/.18),q=Math.floor(gT*24);cx.beginPath();
    for(const [i,j] of SU.arcs){const a=SU.nodes[i],b=SU.nodes[j],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;cx.moveTo(a.x,a.y);
      for(let s=1;s<5;s++){const f=s/5,o=(sh01(i*7+j*13+s,q)-.5)*(lf?8:14);cx.lineTo(a.x+dx*f+nx*o,a.y+dy*f+ny*o)}cx.lineTo(b.x,b.y)}
    inkStroke(cx,2.2+2.2*pl,pl>.2?'#ffffff':'#fff27a');
    for(const n of SU.nodes){cx.beginPath();cx.moveTo(n.x,n.y-7);cx.lineTo(n.x+5,n.y);cx.lineTo(n.x,n.y+7);cx.lineTo(n.x-5,n.y);cx.closePath();cx.fillStyle='#ffe95c';cx.fill();cx.strokeStyle='#1c1433';cx.lineWidth=1.6;cx.stroke()}}
  if(SU.h==='sage'&&SU.ph==='run'){cx.fillStyle='rgba(255,214,120,.09)';cx.fillRect(0,0,AW,AH);/* a dial of 12 ticks round the comet: the lit ones are the time left (no hands: no face) */
    const lit=Math.ceil(12*Math.max(0,R.stormT-SUP_END)/Math.max(.1,R.stormMax-SUP_END)),r0=hero.r+16;
    for(let pass=0;pass<2;pass++){cx.beginPath();for(let i=0;i<12;i++){if(pass===0?i>=lit:i<lit)continue;const a=-Math.PI/2+i*TAU/12,L=i%3?6:10;cx.moveTo(hero.x+Math.cos(a)*r0,hero.y+Math.sin(a)*r0);cx.lineTo(hero.x+Math.cos(a)*(r0+L),hero.y+Math.sin(a)*(r0+L))}
      inkStroke(cx,pass?3:2.2,pass?'#ffc21a':'rgba(255,240,176,.45)')}
    if(!lf)for(const o of SU.echo.values()){cx.beginPath();cx.arc(o.x,o.y-(o.e&&o.e.r||10)-8,3+Math.min(4,o.d/S.power*4),0,TAU);cx.fillStyle='#fff0b0';cx.fill();cx.strokeStyle='#1c1433';cx.lineWidth=1.3;cx.stroke()}}
  if(SU.ph==='slam'){const p=Math.min(1,SU.t/SUP_SLAM),lift=Math.sin(p*Math.PI)*70,s=1+1.2*Math.sin(Math.min(1,p*1.6)*Math.PI/2)*(p<.85?1:(1-p)/.15),r=hero.r*s,x=hero.x,y=hero.y-lift;
    const P=HPAL.titan;if(!lf){cx.beginPath();cx.moveTo(x,y);cx.lineTo(SU.sx+(x-SU.sx)*.4,SU.sy-lift*.3+(y-SU.sy)*.4);inkStroke(cx,r*.9,P.mid,.5)}
    tStamp(ballCell({ball:P.ball,side:P.side,deep:P.deep,band:2.5,lw:3.2,r:19}),x,y,r/TREF)}
  /* the spark ring: one path of comic stars round the arena centre, in the hero's mid colour */
  const n=Math.min(SUP_SPK,SU.pops.length);
  /* each star is one baked cell (a 60-star path cost about 3 ms a frame @3x to rasterise; 60 stamps cost almost nothing) */
  const sc=n?supStarCell(SU.h):null;
  if(n&&!SU.fly){const rot=gT*.25;for(let i=0;i<n;i++){const a=rot+i*TAU/SUP_SPK,pp=Math.min(1,(gT-SU.pops[i])/.18),k=pp<1?.4+.9*pp:1;
      tStamp(sc,AW/2+Math.cos(a)*SUP_RING,AH/2+Math.sin(a)*SUP_RING,k)}}
  if(SU.fly&&n){const f=SU.fly,rot=gT*.25;for(let i=0;i<n;i++){const a=rot+i*TAU/SUP_SPK,sx=AW/2+Math.cos(a)*SUP_RING,sy=AH/2+Math.sin(a)*SUP_RING,
      p=clamp((f.t-i*(.08/SUP_SPK))/(SUP_FLY*.85),0,1),e=p*p*(3-2*p),x=lerp(sx,hero.x,e),y=lerp(sy,hero.y,e)-Math.sin(e*Math.PI)*30;
      if(p>=1)continue;tStamp(sc,x,y,1)}}
  cx.restore()});
/* above the arena (not zoomed): the spark count, Titan's aim hint, the RELEASE name */
FSH.on('drawTop',rdt=>{
  if(!R||!v2r('super'))return;
  cx.save();cx.textAlign='center';cx.textBaseline='middle';cx.setLineDash([]);
  if(SU.ph&&SU.ph!=='frz'&&SU.ph!=='tail'&&SU.n>0&&!SU.fly){const y=AH/2+SUP_RING+22,pal=supPal(),key=relKey(SU.n),s=String(SU.n)+(key?'  '+T(key):'');cx.font='400 15px '+FT;
    const w=cx.measureText(s).width,x0=AW/2-w/2+10;starPath(cx,x0-14,y,9,4,0);cx.fillStyle=pal.mid;cx.fill();cx.strokeStyle='#1c1433';cx.lineWidth=2.2;cx.stroke();
    cx.textAlign='left';gtext(s,x0,y+1,key?'#fff27a':'#ffffff',4,1.6);cx.textAlign='center'}
  if(SU.ph==='aim'&&SU.hint){cx.font='400 15px '+FT;const y=clamp(SU.ty-TITAN_R-18,26,AH-30);
    fitText(cx,T('Drag to move it. Let go to slam'),AW/2,y,AW-40,15,FT,{col:'#fff27a',b:4,oy:1.4})}
  const q=SU.rel;if(q&&q.key){const t=q.t,pop=t<.12?1.5-.5*t/.12:1,fade=t>1.3?Math.max(0,1-(t-1.3)/.3):1,pal=HPAL[q.h]||HPAL.nova,y=AH*.57;/* under the chain callout (AH*.22-.29) and the WAVE CLEAR banner (AH*.36) */
    cx.globalAlpha=fade;cx.translate(AW/2,y);cx.scale(pop,pop);if(q.n>=60&&t<.6)cx.rotate(Math.sin(t*40)*.026*(1-t/.6));else cx.rotate(-.03);
    cx.font='400 44px '+FT;const m=fitText(cx,T(q.key),0,0,AW-70,44,FT,{draw:false}),tw=Math.min(AW-24,cx.measureText(m.lines[0]).width*m.px/44+56),th=m.lines.length>1?92:62;
    const g=tGrad('supPlate'+q.h,c=>{const G2=c.createLinearGradient(0,-31,0,31);G2.addColorStop(0,toneH(pal.mid,.25));G2.addColorStop(.5,pal.deep);G2.addColorStop(1,toneS(pal.deep,'b'));return G2});
    cx.beginPath();const hw=tw/2,hh=th/2,nt=14;cx.moveTo(-hw,-hh);cx.lineTo(hw,-hh);cx.lineTo(hw-nt,0);cx.lineTo(hw,hh);cx.lineTo(-hw,hh);cx.lineTo(-hw+nt,0);cx.closePath();
    cx.save();cx.translate(0,5);cx.fillStyle='#1c1433';cx.fill();cx.restore();cx.fillStyle=th>62?pal.deep:g;cx.fill();cx.strokeStyle='#1c1433';cx.lineWidth=3;cx.stroke();
    fitText(cx,T(q.key),0,-2,AW-70,44,FT,{col:'#ffffff',b:8,oy:3});
    cx.font='400 14px '+FT;gtext(T('RELEASE')+' ×'+q.n,0,hh+16,'#fff27a',4,1.4);
    if(q.best){cx.font='400 13px '+FT;gtext(T('NEW BEST'),0,hh+34,'#ffd030',4,1.2)}}
  cx.restore()});
/* screen space (CSS px): the super-freeze. INK dim, a ribbon at -12 deg sweeping in from the left in 120 ms with the hero ball
   and the Super's name; 12 tapered speed lines behind. Screen flashes Soft: dim .3, no speed lines. */
const REF2=64;
function supBallCell(h){const P=HPAL[h]||HPAL.nova,lw=2.8*REF2/14,band=2.5*REF2/14,e=2*(REF2+lw/2+2);
  return tSpr('supBall'+h,e,e,c=>toyBall(c,REF2,{ball:P.ball,side:P.side,deep:P.deep,lw,band}))}
FSH.on('drawScreen',rdt=>{
  if(SU.ph!=='frz'||!R||!SU.row||SU.L<=0)return;
  const t=SU.t,L=SU.L,soft=!G.set.flash,lf=lowFx(),inE=Math.min(1,t/.12),e=1-Math.pow(1-inE,3),out=Math.max(0,(t-(L-.1))/.1),pal=supPal(),
    z=Math.min(1.25,Math.max(.8,Math.min(W,560)/402)),bh=128*z,cy=H*.42;
  cx.save();cx.globalAlpha=(soft?.3:.55)*(1-out);cx.fillStyle='#1c1433';cx.fillRect(0,0,W,H);cx.globalAlpha=1;
  cx.translate(W/2+(e-1)*W*1.2+out*W*1.2,cy);cx.rotate(-12*Math.PI/180);
  const bw=Math.hypot(W,H)*1.4;
  /* speed lines behind the band */
  if(!soft&&!lf){const span=W*1.6;cx.beginPath();for(let i=0;i<12;i++){const y=(i<6?-1:1)*(bh*.62+sh01(i,3)*bh*1.1),len=110+sh01(i,5)*200,sp=1100+sh01(i,7)*900,x=((sh01(i,9)*span-t*sp)%span+span)%span-span/2,w=5+sh01(i,11)*7;
      cx.moveTo(x,y-w/2);cx.lineTo(x+len,y);cx.lineTo(x,y+w/2);cx.closePath()}
    cx.lineJoin='round';cx.strokeStyle='#1c1433';cx.lineWidth=3;cx.globalAlpha=.7;cx.stroke();cx.fillStyle=pal.mid;cx.globalAlpha=.95;cx.fill();cx.globalAlpha=1}
  /* the band: INK edges 4 px, the hero's flame-deep colour, a lighter stripe along the top */
  cx.fillStyle='#1c1433';cx.fillRect(-bw/2,-bh/2-4,bw,bh+8+6);
  cx.fillStyle=pal.deep;cx.fillRect(-bw/2,-bh/2,bw,bh);
  cx.fillStyle=pal.mid;cx.globalAlpha=.55;cx.fillRect(-bw/2,-bh/2,bw,bh*.22);cx.globalAlpha=1;
  cx.fillStyle=toneS(pal.deep,'b');cx.fillRect(-bw/2,bh/2-bh*.14,bw,bh*.14);
  /* ball + name, centred as a group */
  cx.textAlign='left';cx.textBaseline='middle';
  /* the ball + text group stays inside the arena's width (on 360-375 px phones the arena is 24 px in from each side), the ball
     giving up a little size first so the name keeps its room */
  const lim=Math.min(W-40,AW*SC-24,520),name=T(SU.row.n),br=Math.min(56*z,lim*.15),maxT=lim-2*br-16,m=fitText(cx,name,0,0,maxT,40*z,FT,{draw:false});
  /* name (one or two lines) and, on a Full intro, the one-line description under it, laid out first so the ball + text group
     is centred on its widest line (a description wider than the name must not run off the screen) */
  const sub=SU.full?T(SU.row.d):'';let np=40*z,sp=14*z,mm=m,sm=null,nameH=0,subH=0,gap=sub?6*z:0;
  for(let pass=0;pass<2;pass++){mm=pass?fitText(cx,name,0,0,maxT,np,FT,{draw:false}):m;sm=sub?fitText(cx,sub,0,0,maxT,sp,FT,{draw:false}):null;
    nameH=mm.lines.length*mm.lh;subH=sm?sm.lines.length*sm.lh:0;const tot=nameH+gap+subH,room=bh-18;if(tot<=room)break;np*=room/tot;sp=Math.max(11*z,sp*room/tot)}
  let tw=0;cx.font='400 '+mm.px+'px '+FT;for(const l of mm.lines)tw=Math.max(tw,cx.measureText(l).width);
  if(sm){cx.font='400 '+sm.px+'px '+FT;for(const l of sm.lines)tw=Math.max(tw,cx.measureText(l).width)}
  tw=Math.min(tw,maxT);const gw=2*br+16+tw,x0=-gw/2,tx=x0+2*br+16;
  /* the ball is lit from the top-left in screen space: undo the band's tilt for it (light never rotates) */
  cx.save();cx.translate(x0+br,0);cx.rotate(12*Math.PI/180);tStamp(supBallCell(SU.h),0,0,br/REF2);cx.restore();
  const top=-(nameH+gap+subH)/2;
  cx.textAlign='left';fitText(cx,name,tx,top+nameH/2,maxT,np,FT,{col:'#ffffff',b:8*z*np/(40*z),oy:3*z});
  if(sub){cx.textAlign='left';fitText(cx,sub,tx,top+nameH+gap+subH/2,maxT,sp,FT,{col:pal.core,b:3.6*z,oy:1})}
  cx.restore()});

/* ---------- the title preview (lane H calls it): pure drawing, no R, E or hero reads; ctx is H's canvas, box {x,y,w,h} in its
   units, t seconds (loops every 1.6 s). Draws a tiny scripted scene of the hero's Super, and its name unless box.label===false ---------- */
function superPreview(ctx,hero,t,box){
  const row=SUPERS[hero];if(!ctx||!row||!box)return;const P=HPAL[hero]||HPAL.nova,s=Math.min(box.w,box.h)/120,cxp=box.x+box.w/2,cyp=box.y+box.h/2,p=((t%1.6)+1.6)%1.6/1.6;
  ctx.save();ctx.beginPath();ctx.rect(box.x,box.y,box.w,box.h);ctx.clip();ctx.translate(cxp,cyp);ctx.scale(s,s);ctx.lineJoin=ctx.lineCap='round';ctx.setLineDash([]);
  const ball=(x,y,r)=>{ctx.save();ctx.translate(x,y);toyBall(ctx,r,{ball:P.ball,side:P.side,deep:P.deep,lw:2,band:2});ctx.restore()};
  const ink=(lw,col,a)=>{ctx.globalAlpha=(a==null?1:a)*.6;ctx.strokeStyle='#1c1433';ctx.lineWidth=lw+2.4;ctx.stroke();ctx.globalAlpha=a==null?1:a;ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.stroke();ctx.globalAlpha=1};
  const star=(x,y,r,col)=>{starPath(ctx,x,y,r+1.6,r*.45+1.6,0);ctx.fillStyle='#1c1433';ctx.fill();starPath(ctx,x,y,r,r*.45,0);ctx.fillStyle=col;ctx.fill()};
  if(hero==='nova'){for(let i=0;i<3;i++){const q=(p*1.6+i*.33)%1,x=-34+i*34,y=-50+q*80;star(x+8*(1-q),y,7,'#ffd030');ctx.beginPath();ctx.arc(x,30,6+6*(1-q),0,TAU);ink(1.6,'#ffd030',.7)}ball(0,-6,9)}
  else if(hero==='ember'){/* the fire patches: an INK path 1.6 u larger under the orange one, so every patch has its outline */
    const fp=(rr)=>{ctx.beginPath();for(let i=0;i<9;i++){const x=-48+i*12,y=18+Math.sin(i*.9)*14;if(i/9>p*1.3)break;ctx.moveTo(x+rr,y);ctx.arc(x,y,rr,0,TAU)}};
    fp(8.6);ctx.fillStyle='#1c1433';ctx.fill();fp(7);ctx.fillStyle='#ff8a1e';ctx.fill();fp(3.4);ctx.fillStyle='#ffd36a';ctx.fill();
    if(p>.8){ctx.beginPath();ctx.arc(0,18,(p-.8)*260,0,TAU);ink(4,'#ffb84a',1-(p-.8)*5)}ball(-48+Math.min(8,p*1.3*9)*12,4,9)}
  else if(hero==='volt'){const N=[[-40,-24],[0,-40],[36,-14],[-18,20],[26,30]],k=Math.min(5,1+Math.floor(p*6));ctx.beginPath();
    for(let i=1;i<k;i++)for(let j=Math.max(0,i-3);j<i;j++){ctx.moveTo(N[j][0],N[j][1]);ctx.lineTo((N[j][0]+N[i][0])/2+((i*j)%3-1)*5,(N[j][1]+N[i][1])/2+((i+j)%3-1)*5);ctx.lineTo(N[i][0],N[i][1])}
    ink(2,'#fff27a');for(let i=0;i<k;i++){ctx.beginPath();ctx.moveTo(N[i][0],N[i][1]-6);ctx.lineTo(N[i][0]+4,N[i][1]);ctx.lineTo(N[i][0],N[i][1]+6);ctx.lineTo(N[i][0]-4,N[i][1]);ctx.closePath();ctx.fillStyle='#ffe95c';ctx.fill();ctx.strokeStyle='#1c1433';ctx.lineWidth=1.4;ctx.stroke()}
    ball(N[k-1][0],N[k-1][1]-12,8)}
  else if(hero==='titan'){/* METEOR DROP, as in play: the hatched ring with its 4-bar cross (no fill) while the comet waits off to the
       side, the drop along a dashed arc, then the ring goes, the comet lands squashed on ground cracks and bounces off. The comet
       never sits centred inside the ring (STYLE 6: no ring with a ball in its middle) */
    const tx=6,ty=8,rr=32,sx=-38,sy=-34,LAND=.45,land=p>=LAND,dp=p<.18?0:Math.min(1,(p-.18)/(LAND-.18));/* lands by 0.72 s: lane H shows the first second */
    if(!land){ctx.save();ctx.beginPath();ctx.arc(tx,ty,rr,0,TAU);ctx.clip();ctx.beginPath();for(let i=-6;i<=6;i++){ctx.moveTo(tx+i*8-rr,ty+rr);ctx.lineTo(tx+i*8+rr,ty-rr)}
        ctx.globalAlpha=.8;ctx.strokeStyle='#ffc21a';ctx.lineWidth=2;ctx.stroke();ctx.restore();ctx.globalAlpha=1;
      ctx.beginPath();ctx.arc(tx,ty,rr,0,TAU);ink(3,'#ffc21a');
      ctx.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2+.785;ctx.moveTo(tx+Math.cos(a)*5,ty+Math.sin(a)*5);ctx.lineTo(tx+Math.cos(a)*13,ty+Math.sin(a)*13)}ink(2.6,'#fff27a');
      if(dp<=0){ctx.beginPath();ctx.moveTo(sx,sy);ctx.quadraticCurveTo((sx+tx)/2,Math.min(sy,ty)-34,tx,ty);ctx.setLineDash([5,5]);ctx.lineDashOffset=-p*40;ink(2,'#fff27a');ctx.setLineDash([])}}
    else{/* ground cracks from the landing spot (fixed angles and lengths: random-free) */
      const k=Math.min(1,(p-LAND)/.06);ctx.beginPath();for(let i=0;i<7;i++){const a=i*TAU/7+.4,L=(22+((i*5)%3)*9)*k,b=a+((i%3)-1)*.25;
        ctx.moveTo(tx+Math.cos(a)*7,ty+Math.sin(a)*7);ctx.lineTo(tx+Math.cos(a)*(7+L*.5),ty+Math.sin(a)*(7+L*.5));ctx.lineTo(tx+Math.cos(b)*(7+L),ty+Math.sin(b)*(7+L))}
      ink(1.6,'#fff6dc',.9);
      /* a comic impact burst (spiky, yellow, INK), once the comet has left the spot */
      if(p>LAND+.04&&p<LAND+.22){const q=(p-LAND-.04)/.18;ctx.beginPath();for(let i=0;i<20;i++){const a=i*TAU/20,r=(i%2?14:24+((i*7)%3)*3)*(.7+.5*q);if(i)ctx.lineTo(tx+Math.cos(a)*r,ty+Math.sin(a)*r);else ctx.moveTo(tx+Math.cos(a)*r,ty+Math.sin(a)*r)}ctx.closePath();
        ctx.globalAlpha=1-q;ctx.fillStyle='#ffc21a';ctx.fill();ctx.strokeStyle='#1c1433';ctx.lineWidth=2;ctx.stroke();ctx.globalAlpha=1}}
    /* the comet: waits (a small bob), flies the arc growing (it rises toward the eye), lands squashed, bounces off up and right */
    if(!land){const e=dp*dp*(3-2*dp),x=lerp(sx,tx,e),y=lerp(sy,ty,e)-Math.sin(e*Math.PI)*34+(dp<=0?Math.sin(p*TAU*2)*2:0);ball(x,y,9*(1+.6*Math.sin(e*Math.PI)))}
    else if(p<LAND+.035){ctx.save();ctx.translate(tx,ty+3);ctx.scale(1.45,.6);ball(0,0,9);ctx.restore()}
    else{const q=Math.min(1,(p-LAND-.035)/.16),e=1-(1-q)*(1-q);ball(lerp(tx,44,e),lerp(ty,-38,e)-Math.sin(e*Math.PI)*10,9)}}
  else if(hero==='rico'){const sw=Math.sin(Math.min(1,(p%.5)/.12)*Math.PI);for(const sd of[-1,1]){ctx.save();ctx.translate(sd*46,40);ctx.rotate(sd<0?.4-.8*sw:Math.PI-.4+.8*sw);ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(34,-3);ctx.lineTo(34,3);ctx.lineTo(0,6);ctx.closePath();ctx.fillStyle='#9dff7a';ctx.fill();ctx.strokeStyle='#1c1433';ctx.lineWidth=2;ctx.stroke();ctx.restore()}
    for(const b of[[-26,-26],[24,-14],[0,-44]]){ctx.beginPath();ctx.arc(b[0],b[1],9,0,TAU);ctx.fillStyle='#3d8bff';ctx.fill();ctx.strokeStyle='#1c1433';ctx.lineWidth=2;ctx.stroke()}ball(Math.sin(p*TAU)*30,6-Math.abs(Math.cos(p*TAU))*34,8)}
  else if(hero==='sage'){ctx.beginPath();for(let i=0;i<12;i++){const a=-Math.PI/2+i*TAU/12,L=i%3?6:11;ctx.moveTo(Math.cos(a)*30,Math.sin(a)*30);ctx.lineTo(Math.cos(a)*(30+L),Math.sin(a)*(30+L))}ink(2.6,'#ffc21a');
    for(let i=0;i<5;i++){const a=i*1.3+p*.6,r=48;ctx.globalAlpha=.6;ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r*.6,5,0,TAU);ctx.fillStyle='#ff8ccc';ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle='#1c1433';ctx.lineWidth=1.4;ctx.stroke()}ball(Math.cos(p*TAU)*14,Math.sin(p*TAU)*14,9)}
  else if(hero==='jinx'){const a=p*TAU,x=Math.cos(a)*36,y=Math.sin(a*2)*26;ctx.beginPath();ctx.moveTo(0,-56);ctx.lineTo(0,56);ctx.moveTo(-56,0);ctx.lineTo(56,0);ctx.setLineDash([4,5]);ink(1.4,'#c58bff',.7);ctx.setLineDash([]);
    for(const m of[[-1,1],[1,-1],[-1,-1]]){ctx.save();ctx.globalAlpha=.55;ctx.translate(x*m[0],y*m[1]);toyBall(ctx,7,{ball:'#ecdcff',side:'#6a2bd0',deep:'#8a3cff',lw:1.8,band:1.6});ctx.restore()}ball(x,y,9)}
  ctx.restore();
  if(box.label!==false){ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';fitText(ctx,T(row.n),cxp,box.y+box.h-10*s,box.w-8,16*s,FT,{col:'#ffffff',b:4*s,oy:1.4*s});ctx.restore()}
}
