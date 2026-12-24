'use strict';
/* Flickstorm: run state, simulation, collisions and effects. Drawing lives in render.js. */
let state='boot'; // boot | home | play | cards | pause | over
let R=null,S=null,WV=null,hero=null;
const COM=[],E=[],BUL=[],LAS=[],PK=[],PT=[],TX=[],FIRE=[],SHD=[],RING=[],BOLT=[],HOLE=[],OBS=[],HAZ=[];
/* marked ground: a Hopper's landing ring (k 0) or a Mortar shell on its way (k 1) */
const MRK=[];
/* tells, in seconds: how long an enemy shows what it is about to do before it can hurt. Game and drawing both read this table, so a
   restyle cannot change how early a warning shows. spit, totem, heal, lob: the last part of the kind's attack timer (cd); aim: the
   Lancer's aim line; hatch: a Nest's swell; crouch + air: a Hopper's landing mark; wake: a Lurker's shake; shell: a Mortar shell's flight.
   bombNear, thornNear: how close the comet must be (arena units) for a Bomber or a Thorn to show its nearness warning */
const TELL={spit:.45,totem:.6,heal:.4,aim:.65,hatch:.7,crouch:.45,air:.75,wake:.3,lob:.5,shell:1.05,bombNear:90,thornNear:95};
const hasPend=()=>R&&(R.pendLv>0||R.pendChest>0||R.pendMys>0||R.pendBoon||R.pendShop||R.pendRelic||R.pendBarg);
/* Bargain (1.2.19): a flawless normal wave from wave 6 may call a bargain: two relics, take one for 1 max heart and +2 Pressure
   (BARG_PR, when Pressure is on), or walk away. At most once every 8 waves and twice a run; never on boss waves, Victory Lap, surprise waves, the Daily Rift or Boss Rush,
   and only while you have 4+ max hearts (you keep at least 3). R.bargW = wave of the last offer, R.bargN = bargains taken */
const BARG_W0=6,BARG_GAP=8,BARG_MAX=2,BARG_PR=2;
const bargPool=()=>Object.keys(CARDS).filter(id=>CARDS[id].k==='r'&&!R.cards[id]&&!(R.banned&&R.banned[id]));
const bargOk=v=>!!(R&&v&&!climbRun()&&!R.hitWave&&!v.boss&&!v.lap&&!v.sp&&!v.tr&&!R.rush&&!R.daily&&v.w>=BARG_W0&&(!R.bargW||v.w>=R.bargW+BARG_GAP)&&(R.bargN|0)<BARG_MAX&&S.maxHp>=4&&R.hp>0&&bargPool().length>=2);
const CALL={10:[N_('NICE!'),'#7ff6ff'],20:[N_('RAMPAGE!'),'#ffd25a'],35:[N_('UNSTOPPABLE!'),'#ff8a3c'],50:[N_('GODLIKE!'),'#ff5d8f'],75:[N_('SAVAGE!'),'#c58bff'],100:[N_('STORMBORN!'),'#ffffff'],150:[N_('BEYOND!'),'#9dff7a']};
let callout=null;
/* chain milestones: 5 (no words, just the hit) and every callout count; the hit grows with each step: a short hit-stop (35-85 ms),
   a ring and spark burst on the comet, a counter pop, a little shake and a pitch that steps up. Callout counts also flash the
   screen, at most 3 times a second; nothing is drawn over the comet itself (rings are outlines, the burst flies outward) */
const CHMS=[5,10,20,35,50,75,100,150];
let msFlashT=-9,kcZ=null,lastKX=200,lastKY=350;const KCAM=.5;
/* 1.2.53 Final Strike: look FS_LOOK s of game time ahead, ease the world to FS_K over FS_IN s of real time, hold at most FS_MAX s; the killcam after a strike lasts KCFS s */
const FS_LOOK=.12,FS_K=.28,FS_MAX=.42,FS_IN=.06,KCFS=.25;let fsT=0,fsA=0,fsE=null,fsW=-1,fsHitW=-1,kcFS=0,fsN=0;
/* 1.2.55 a missed strike: time eases back over FS_OUT s of real time (it no longer snaps) with a soft two-note "aww"; fsR counts the release down, fsMN counts misses */
const FS_OUT=.15;let fsR=0,fsMN=0;
/* 1.2.59 Impact frame: a landed Final Strike flashes a comic impact panel inside the arena, one PAPER frame with INK rays, then one
   INK frame with PAPER rays, each at least IFR_H s of real time and one drawn frame; ifrP 1 paper, 2 ink, 0 off; ifrN counts them */
const IFR_H=.016;let ifrP=0,ifrT=0,ifrF=0,ifrX=0,ifrY=0,ifrA=0,ifrN=0;
function ifrGo(x,y){ifrP=1;ifrT=0;ifrF=0;ifrX=x;ifrY=y;const dx=x-hero.x,dy=y-hero.y;ifrA=dx*dx+dy*dy>1?Math.atan2(dy,dx):Math.atan2(hero.vy||-1,hero.vx||0);ifrN++;haptic(18)}
function chainHit(n){const lv=CHMS.indexOf(n);if(lv<0||!hero)return;const co=CALL[n],col=co?co[1]:'#bfe9ff',rc=col==='#ffffff'?'#bfe9ff':col;
  hitstop=Math.max(hitstop,Math.min(.085,.035+.008*lv));chainPulse=Math.max(chainPulse,1.4+.12*Math.min(lv,5));
  RING.push({x:hero.x,y:hero.y,r0:hero.r+4,r1:hero.r+56+lv*16,t:0,life:.34+.03*lv,col:rc,w:4+lv*.6});if(lv>=2)RING.push({x:hero.x,y:hero.y,r0:hero.r+4,r1:hero.r+34+lv*10,t:-.07,life:.3,col:'#ffffff',w:3});
  sparks(hero.x,hero.y,rc,8+lv*3,240+lv*30);shake(Math.min(7,2+lv*.8));haptic(16+lv*7);
  /* the step: a whole tone higher at each milestone */
  sfx('chainStep',{vol:.7,pitch:Math.pow(2,Math.min(lv,9)*2/12)});
  if(co){callout={t:0,txt:co[0],col:co[1],lv};sfx(n>=50?'reward':'levelup',{vol:.5,pitch:1+Math.min(lv,6)*.05});const now=R?R.rp||0:0;if(now-msFlashT>.34){msFlashT=now;flash('255,255,255',.1+.02*Math.min(lv,5))}}}
let aim=null,ts=1,hitstop=0,killcam=0,shakeA=0,flashA=0,flashC='255,255,255',banner=null,gT=0,lastT=0,cid=0,chainPop=null,chainPulse=0,lastChain=0,xpCombo=0,xpComboT=0,homeBiome=0,TSPD=1,updatePending=false;
const lv=id=>R&&R.cards[id]?R.cards[id].n:0;
/* Daily Rift twists: a run can stack two (R.dmod and R.dmod2). An omen that reuses a twist (depth.js OMENS) turns it on too */
const dm=id=>!!R&&(R.dmod===id||R.dmod2===id||R.omen===id);
/* hot opening: levels 1-6 come faster (level 5 by about wave 3); from level 7 each level asks a little more (up to +50% at level 26), so a
   whole run levels about as much as before */
const xpFor=L=>Math.round((6+L*5+L*L*.55)*(L<7?.65+.06*(L-1):Math.min(1.5,1+.025*(L-6))));
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d};
const d2=(a,b)=>{const dx=a.x-b.x,dy=a.y-b.y;return dx*dx+dy*dy};
function filterInPlace(a,f){let j=0;for(let i=0;i<a.length;i++){const x=a[i];if(f(x))a[j++]=x}a.length=j}
function segDist(px,py,ax,ay,bx,by){const vx=bx-ax,vy=by-ay,L=vx*vx+vy*vy||1;let t=((px-ax)*vx+(py-ay)*vy)/L;t=clamp(t,0,1);return Math.hypot(px-(ax+vx*t),py-(ay+vy*t))}
const STORMC=['#ff5d8f','#ff8a3c','#ffe95c','#9dff7a','#5ce1ff','#7f8cff','#c58bff','#ff6ec7'];
const skinOf=()=>{const k=G.skin;return k&&G.skins&&G.skins[k]&&SKINS[k]&&SKINS[k].col?SKINS[k]:null};
/* smooth (smooth.js): STORM and Supers keep the hero's or skin's colour; the rainbow skin drifts at 1 colour per second */
const heroCol=()=>{const sm=v2('smooth');if(R&&R.stormT>0&&!sm)return STORMC[Math.floor(gT*14)%8];const sk=skinOf();if(sk)return sk.col==='rainbow'?(sm?smCol(gT):STORMC[Math.floor(gT*3)%8]):sk.col;return(HEROES[R&&R.hero]||HEROES.nova).col};

/* ---------- stats ---------- */
/* the Workshop as the run sees it: none in a Stock run (flag stock, stock.js) */
const WS0=Object.freeze({});
const wsR=()=>R&&R.stock&&v2('stock')?WS0:G.ws;
function computeStats(){
  const w=wsR(),h=HEROES[R.hero]||HEROES.nova;
  const s={power:10,vmax:1050,drag:1.3,rest:.88,crit:.05,critx:2,charges:3,regen:1/1.35,focus:1.8,focusRegen:.4,maxHp:5,magnet:62,luck:0,gold:1,xp:1,r:14,rerolls:0,fireMul:1,enemyHp:1,enemySpd:1,blazeFrac:.25,inv:1.25,killCharge:.16,bankMul:1};
  s.power*=1+.08*(w.pow||0);s.maxHp+=w.hull||0;s.charges+=w.cap||0;s.regen*=1+.1*(w.dyn||0);s.focus*=1+.2*(w.lens||0);s.luck+=5*(w.luck||0);s.magnet*=1+.15*(w.mag||0);s.gold*=1+.1*(w.greed||0);s.rerolls+=w.reroll||0;
  if(h.f)h.f(s);
  if(dm('glass'))s.maxHp=2;
  if(om('events'))s.xp*=1.1;if(om('heirloom'))s.maxHp-=1;
  for(const id in R.cards){const c=CARDS[id];if(c&&c.f)c.f(s,R.cards[id])}
  if(WV&&WV.ev==='lucky'&&WV.phase==='fight')s.luck+=40;
  if(R.rush){s.maxHp+=3;if(WV)s.enemyHp*=WV.w>=40?.1:WV.w>=30?.2:WV.w>=20?.3:.65}
  s.maxHp-=(R.bloodHp||0)+(R.bargN|0);
  s.enemyHp*=1+HEAT_STEP.hp*R.heat;s.enemySpd*=1+HEAT_STEP.spd*R.heat;s.gold*=1+HEAT_STEP.gold*R.heat;
  if(dm('glass'))s.power*=1.8;if(dm('speed')){s.enemySpd*=1.25;s.gold*=1.5}if(dm('luck')){s.luck+=50;s.enemyHp*=1.4}if(dm('pinball'))s.bankMul*=1.4;if(dm('lava'))s.gold*=1.3;
  s.crit+=s.luck*.002;
  s.maxHp=Math.max(1,Math.round(s.maxHp));s.charges=clamp(Math.round(s.charges),1,8);s.crit=Math.min(.85,s.crit);
  s.ricochet=.12*lv('ricochet');s.momentum=.02*lv('momentum');
  S=s;
  if(hero){hero.r=s.r;hero.charges=Math.min(hero.charges,s.charges);hero.focus=Math.min(hero.focus,s.focus)}
  if(R.hp>s.maxHp)R.hp=s.maxHp;
}
/* Last Light (1.2.40): the card goes when the boss it was taken for falls (bossDeath, after a Twin Finale's second boss). No rnd() draws. */
function lightOut(){if(!R.cards.light)return;delete R.cards.light;R.order=R.order.filter(x=>x!=='light');txt(hero.x,hero.y-62,T('LAST LIGHT OUT'),'#ffe95c',15,1.4)}
/* Afterburner (1.2.38): each wave clear burns 10 points off its damage bonus; at 0 the card is gone and can be offered again. No rnd() draws. */
/* Flash Fuel (1.2.43): each wave clear burns one of its 4 waves; at 0 the card is gone (extra charges go with it) and can be offered again. No rnd() draws. */
function fuelTick(){const c=R.cards.fuel;if(!c)return;c.w=Math.max(0,(c.w==null?4:c.w)-1);
  if(c.w<=0){delete R.cards.fuel;R.order=R.order.filter(x=>x!=='fuel');txt(hero.x,hero.y-80,T('FLASH FUEL OUT'),'#5fd8ff',15,1.4)}
  else txt(hero.x,hero.y-80,c.w===1?T('FLASH FUEL: LAST WAVE'):T('FLASH FUEL: {0} WAVES',c.w),'#5fd8ff',14,1.2);
  computeStats()}
function burnTick(){const c=R.cards.burn;if(!c)return;c.b=Math.max(0,(c.b==null?60:c.b)-10);
  if(c.b<=0){delete R.cards.burn;R.order=R.order.filter(x=>x!=='burn');txt(hero.x,hero.y-62,T('AFTERBURNER OUT'),'#ff8a3c',15,1.4)}
  else txt(hero.x,hero.y-62,T('AFTERBURNER +{0}%',c.b),'#ff8a3c',14,1.2);
  computeStats()}
function addCard(id,tier){
  const c=CARDS[id];if(!c)return;
  const cur=R.cards[id]||(R.cards[id]={n:0,m:0,t:0});
  cur.n++;cur.m+=TM[Math.max(0,tier|0)];cur.t=Math.max(cur.t,tier||0);
  R.order.push(id);
  computeStats();
  if(id==='hull')R.hp=Math.min(S.maxHp,R.hp+1);
  if(id==='patch')R.hp=Math.min(S.maxHp,R.hp+(thinM()?1:2));
  if(id==='cap'||id==='pact')hero&&(hero.charges=Math.min(S.charges,hero.charges+(id==='pact'?2:1)));
  if(id==='aegis'&&cur.n===1)R.aegis=true;
  if(id==='burn')cur.b=60;
  if(id==='fuel'){cur.w=4;hero&&(hero.charges=Math.min(S.charges,hero.charges+2))}
  if(id==='titanh')R.hp=S.maxHp;
  if(c.k==='f')G.tot.fusions=(G.tot.fusions||0)+1;if(c.k==='r')G.tot.relics=(G.tot.relics||0)+1;
  fuseCheck();
  FSH.emit('cardTaken',id,cur.n);/* 2.0q: lanes see every card added or levelled (QB writes it over the comet) */
}

/* ---------- run lifecycle ---------- */
/* a Boss Rush or Quick Start run that has not started its first wave keeps its burst draft when saved */
const preRun=()=>R.rush?R.wave===0:!!R.quick&&R.wave===10;
function snapshot(){
  const o=JSON.parse(JSON.stringify(R));
  o.chain=0;
  o.pendT=0;
  o.pendShop=0;
  o.stormT=0;
  if('sup' in o)o.sup=0;/* 2.0: live Super state never goes into a save */
  if(!preRun()){
    o.pendLv=0;
    o.pendChest=0
  }
  return o
}
const nextW=()=>R.rush?R.wave+10:R.wave+1;
/* opt (normal runs only): {omen:id, quick:true} from the start screen (showOmens in depth.js) */
/* hlead (2.0): the music's lead is the hero's own instrument (audio.js FXA.music.setHero, setSuper). Sound only, so v2 (the
   Daily Rift too); off (v2off=hlead, a 1.2.60 ?test page) nothing calls the engine and the lead is the land's, as before.
   A run (new or Continue) plays R.hero; home plays G.hero; the Heroes sheet previews the card you tap (ui.js hlSheet). */
function hlHero(id,pv){if(!v2('hlead'))return;try{const m=window.FXA&&FXA.music;if(m&&typeof m.setHero==='function'){m.setHero(id,!!pv);if(typeof m.setSuper==='function')m.setSuper(false)}}catch(e){}}
function hlSup(on){if(!v2('hlead'))return;try{const m=window.FXA&&FXA.music;if(m&&typeof m.setSuper==='function'&&m.superOn!==!!on)m.setSuper(!!on)}catch(e){}}
function newRun(heroId,snap,daily,rush,opt){
  if(daily)heroId=daily.hero;
  heroId=HEROES[heroId]?heroId:'nova';
  const cm=!snap&&!daily&&!rush&&opt&&/climb$/.test(opt.mode||'')?opt.mode:'';/* lane C: a Climb (startClimb in climb.js); opt.mode wins over a queued omen / Quick Start */
  R={hero:heroId,heat:daily||rush?0:G.heat|0,rush:rush?1:0,wave:0,level:1,xp:0,xpNext:xpFor(1),cards:{},order:[],hp:5,gold:0,kills:0,chain:0,bestChain:0,crits:0,bounces:0,chests:0,bosses:0,time:0,rerolls:0,banishes:2,banned:{},pendLv:0,pendChest:0,pendMys:0,pendT:0,hitWave:false,nohit:0,revived:false,siphonK:0,kc:0,holeK:0,aegisT:0,aegis:false,won:false,endless:false,dmgDealt:0,biome:-1,twinSide:1,storm:0,stormT:0,daily:daily?daily.key:null,dmod:daily?daily.mod:null,dmod2:daily&&daily.mod2||null,prac:daily&&(daily.tbp||G.dtry===daily.key)?1:0,omen:null,quick:0};
  if(!snap&&!daily&&!rush){
    const o=cm?{}:OMENQ.omen||OMENQ.quick?OMENQ:opt||{};
    if(cm)R.mode=cm;
    if(o.omen&&OMEN[o.omen])R.omen=o.omen;
    if(o.quick)R.quick=1;
    /* stock (stock.js): the Workshop sits this run out */
    if(!cm&&v2('stock')&&G.stock&&quickOpen()&&!o.mode)R.stock=1
  }
  if(daily&&!snap&&!R.prac)G.dtry=daily.key;
  if(snap){
    Object.assign(R,JSON.parse(JSON.stringify(snap)));
    R.biome=-1;
    R.stormT=0;
    delete R.gzT;delete R.pcT;if(R.core)delete R.core.dn;/* times on the page's own clock, which starts again at 0 */
    /* a run saved before 1.2.2 may already hold a ready pair */
    fuseCheck()
  }
  hero=null;
  HAZ.length=0;
  computeStats();
  if(!snap){
    R.hp=S.maxHp;
    R.rerolls=S.rerolls;
    G.runs++;
    G.tot.runs++;
    const h=HEROES[heroId];
    (h.start||[]).forEach(id=>{if(id==='mystery')R.pendMys++;else if(id==='randrelic'){
      addCard(pick(Object.keys(CARDS).filter(k=>CARDS[k].k==='r')),3);
      G.tot.relics=Math.max(0,(G.tot.relics||0)-1)
    }else addCard(id,0)});
    for(let i=0;i<(wsR().start||0);i++){
      const o=rollCard(15,true);
      addCard(o.id,o.t)
    }
    if(daily)daily.cards.forEach(id=>addCard(id,1));
    computeStats();
    R.hp=S.maxHp;
    R.pr=rush||!PR_ON?0:Math.min(5,Math.floor((G.best|0)/6));
    R.prMax=R.pr;
    if(G.tot.runs>1&&!daily)R.pendBoon=1;
    /* the run's opening (waves 1-10) and, until the player has met one, the wave of the first surprise */
    if(!daily&&!rush){
      ensureSurp();
      R.ov=(G.tot.ends|0)>0||G.best>0?ri(0,OPENS.length-1):0;
      if(!G.sx.n)R.spG=ri(6,9)
    }
    if(rush){
      R.level=8;
      R.xpNext=xpFor(8);
      R.pendLv=7;
      R.pendRelic=1;
      R.pendChest=1;
      R.rerolls+=2
    }
    if(R.omen){
      ensureOmen();
      G.om.n[R.omen]=(G.om.n[R.omen]|0)+1;
      if(om('heirloom'))R.pendRelic=1
    }
    /* Quick Start: the first region is skipped. The burst draft stands in for it, sized to what the balance bot has on reaching wave 11
       (level 13 on average, chests, the wave-10 relic, door and merchant rewards): level 14 with its 13 picks, 3 chests and a relic, then a door to wave 11 */
    if(R.quick){
      R.wave=10;
      R.biome=0;
      R.level=14;
      R.xpNext=xpFor(14);
      R.pendLv=13;
      R.pendRelic=(R.pendRelic|0)+1;
      R.pendChest=3
    }
    /* 2.0 qspr: the Quick Start begins at the Pressure a run of this player would carry into wave 11 (qsPr above) */
    if(v2('qspr')&&R.quick&&PR_ON){
      const p=qsPr();
      if(p>(R.pr|0)){R.qsp=p;R.pr=p;R.prMax=Math.max(R.prMax|0,R.pr)}
    }
    /* Heat 7 Tight Draft */
    if(hr(7)){
      R.banishes=0;
      R.rerolls=Math.max(0,R.rerolls-(wsR().reroll||0))
    }
  }
  if(typeof lnNewRun==='function')lnNewRun(snap);/* lands.js: the run's route (no rnd()); a Continue keeps R.route */
  resetArena();
  FSH.emit('newRun',opt,snap);
  hlHero(R.hero);
  state='play';
  showHUD(true);
  if(snap&&R.wave>0&&!R.door&&needDoor(R.wave+1)&&R.spW!==R.wave+1&&R.lapW!==R.wave+1){
    R.biome=landOf(R.wave);
    bgDirty=true;
    mus('setBiome',R.biome);
    mus('setMode','shop');
    WV={w:R.wave,boss:false,t:0,next:0,spent:0,budget:0,dur:0,eliteAt:[],eliteDone:[],golden:false,goldenDone:true,phase:'inter',clearT:0,interT:1,bossDead:false,boss0:null};
    updHUD(true);
    return
  }
  if(preRun()){
    if(R.quick){
      bgDirty=true;
      mus('setBiome',0)
    }
    WV={w:R.wave,boss:false,t:0,next:0,spent:0,budget:0,dur:0,eliteAt:[],eliteDone:[],golden:false,goldenDone:true,phase:'inter',clearT:0,interT:0,bossDead:false,boss0:null};
    G.run=snapshot();
    save();
    updHUD(true);
    return
  }
  G.run=climbRun()?null:snapshot();/* lane C: a Climb is not saved for resume (cycle 85) */
  save();
  startWave(nextW());
}
function resetArena(){
  for(const a of [COM,E,BUL,LAS,PK,PT,TX,FIRE,SHD,RING,BOLT,HOLE,OBS,HAZ,MRK])a.length=0;
  hero=mkComet(AW/2,AH*.72,false);
  hero.charges=S.charges;
  hero.chargeT=0;
  hero.focus=S.focus;
  hero.inv=0;
  hero.emptyT=0;
  FUSEFX.length=0;
  CASQ.length=0;
  casD=0;
  casN=0;
  ocCell=null;
  lsCell=null;
  lsOpen=null;
  splCell=null;
  aim=null;
  ts=1;
  hitstop=0;
  killcam=0;
  shakeA=0;
  flashA=0;
  banner=null;
  chainPop=null;
  callout=null;
  lastChain=0;
  msFlashT=-9;
  kcZ=null;
  stillNow=false;
  fsT=0;
  fsA=0;
  fsE=null;
  fsW=-1;
  fsHitW=-1;
  kcFS=0;
  fsR=0;
  ifrP=0;
  BLK.length=0;
  zoomReq=null;
  collapsing=0;
  WK=1;
  FSH.emit('reset');
}
/* 2.0 feature ghosts (Supers, TRIPLE COMET, Twin Flip): at most FG_MAX alive, apart from the 6 of Splitter/split/echo; null when full */
function mkFGhost(x,y){let n=0;for(const c of COM)if(c.fg&&!c.dead)n++;if(n>=FG_MAX)return null;const g=mkComet(x,y,true);g.fg=1;return g}
function mkComet(x,y,ghost){
  const c={id:++cid,x,y,vx:0,vy:0,r:ghost?S.r*.75:S.r,ghost,blaze:false,bounces:0,trail:[],life:3,dist:0,lastFire:0,face:-Math.PI/2,dmgMul:1,dead:false};
  COM.push(c);
  return c
}

/* Pressure (1.2.6): every wave cleared without losing a heart raises it by 1 (up to 20); each heart lost lowers it by 2,
   so every player settles near their own edge (hit on about one wave in three).
   Each level: 8% more enemies packed into a slightly shorter wave, 3% faster, attacking 6% more often, the tougher kinds
   and elites 5% sturdier (the small crowd kinds still pop in one hit), one extra elite (no chest) per 4 levels from
   wave 3, and more score. Veterans start a little up (1 per 6 waves of their best, at most 5). Never in Boss Rush. XP per enemy is
   divided by the crowd growth, so a bigger crowd does not level the run faster; gold grows 3% per level. */
/* the test tools' single-feature checks see no Pressure: ?test pages unless the address also has &pr (the balance bot, prchk), and any page with &nopr */
const PR_MAX=20,PR_ON=!/[?&]nopr\b/.test(location.search)&&(!TEST||/[?&]pr\b/.test(location.search));let prA=1;
const prLv=()=>R&&!R.rush&&PR_ON?Math.min(PR_MAX,R.pr|0):0;
function prSet(){prA=1+.06*prLv()}
/* 1.2.7: from Pressure 12, Heat 4's Thin Mending is in force (healing halved), so a maxed build that heals faster than it is hit
   still meets its edge. It lifts again when Pressure falls below 12. Card, door and merchant texts follow it.
   Heart drops per kill are divided by the Pressure crowd growth (as XP is), so a bigger crowd does not drop more hearts */
const PR_THIN=12,thinM=()=>hr(4)||prLv()>=PR_THIN;
const PR_FRONT=15;
/* 1.2.11 Storm Eye: from Pressure 18 (never on boss waves, never in Boss Rush) dark orbs bend toward the hero for their first
   1.4 s, turning at most 1.2 rad/s, so a hero who turns hard across their path still slips them. Flying fast was a safe
   autopilot at the top of Pressure; this reaches a fast hero (dark orbs hurt at any speed). b.sk = steering time left */
const PR_EYE=18,EYE_T=1.4,EYE_TURN=1.2,eyeOn=()=>prLv()>=PR_EYE&&!!WV&&!WV.boss;
/* 1.2.13 Storm Sweep: at Pressure 20 (never on boss waves, never in Boss Rush) a Seer's beam, once it fires, stays lit
   SWEEP_ACT s and turns toward the hero at most SWEEP_TURN rad/s from where it was aimed. A hero who keeps flying ahead of it
   outruns it; one who rests or doubles back into it is caught. l.sw marks a sweeping beam */
const PR_SWEEP=20,SWEEP_ACT=.9,SWEEP_TURN=.8,sweepOn=()=>prLv()>=PR_SWEEP&&!!WV&&!WV.boss;
/* 1.2.9 Storm Tempo: from Pressure 8 the fight is not broken up. Level-up, chest and mystery picks wait until the wave is cleared
   (the LV label counts the held level-ups), and the pause after a clear and before the first group of the next wave are shorter */
/* 1.2.49 Calm first waves: in a player's very first run, picks from waves 1-FIRST_HOLD_W also wait for the clear (the first
   seconds stay pure flicking; outside players met a card screen mid-flick about 9 s in and left or tapped Skip) */
const FIRST_HOLD_W=3,firstHold=()=>(G.runs|0)<=1&&!R.daily&&!R.rush&&R.wave<=FIRST_HOLD_W;
const PR_TEMPO=8,tempo=()=>prLv()>=PR_TEMPO,tempoHold=()=>(tempo()||firstHold())&&!!WV&&WV.phase==='fight'||!!FSH.claim('hold');
/* 2.0 qspr (cycle 76): Quick Start keeps the Pressure. Quick Start skips waves 1-10, where a clean run gains up to +1 Pressure a
   wave, so a veteran met wave 11 at Pressure 5 at most. With the flag a Quick Start begins at QS_PR or the player's Highest
   Pressure record (G.rec.pr, from before this run) less 2, whichever is lower, and never below the normal start (nobody starts above their own record less 2; a
   record of 7 or less with a best wave of 30+ starts at 5, as before). QS_PR: measured, then lowered on purpose.
   Measured: the median R.pr at the start of wave 11 of normal runs that reach it (ebot prog, V2=1, 48 seeds on master 2.0.11:
   46 reach wave 11, median 15; run file flickstorm-growth/loop/notes/cycle76/bal/qspr-p11-normal48.json, read by its copy of
   ebot.cjs qspr-p11-ebot.cjs there), clamped to 6-12 = 12. Chosen: 10, under that median, because a start of 12 made the top
   builds snowball: Pressure brings floor(P/4) extra elites a wave (3 at 12, 2 at 10; 7x XP, 10x gold) and Flight Tally / STORM
   pay per kill, so Quick Start runs reached the cap more often (96 seeds, QUICK=1 RECPR=20: 12 at the cap vs 8 off, 11 in a null
   control). At 10: 7 at the cap, average wave -2.6 and hearts per wave +0.46 against the off arm (bal/qspr-cmp.cjs). */
const QS_PR=10;
function qsPr(){const b=Math.min(5,Math.floor((G.best|0)/6));return v2('qspr')&&PR_ON?Math.max(b,Math.min(QS_PR,((G.rec&&G.rec.pr)|0)-2)):b}
/* the mode sheet's second Quick Start line when the start is raised (openModes in hangar.js, showOmens in depth.js) */
const qsPrLine=()=>{const p=qsPr();return p>Math.min(5,Math.floor((G.best|0)/6))?`<small class="qsp">${ico('up')} ${T('Starts at Pressure {0}',p)}</small>`:''};
/* the rule toasts the raised start crossed, once each per profile (the G.hints keys waveCleared uses), 1.4 s into wave 11, 6 s apart.
   Each key is set only when its toast shows, and the toast is urgent: wave-11 tips would otherwise hold it past the queue's 5 s */
function qsPrToasts(){
  const p=R.pr|0,q=[];
  if(p>=PR_TEMPO&&!G.hints.prtempo)q.push(['prtempo',ico('up')+' '+T('<b>Pressure {0}</b>: Storm Tempo. Level-up picks wait until the wave is clear, and the next wave comes sooner.',PR_TEMPO),5200]);
  if(!hr(4)&&p>=PR_THIN&&!G.hints.prthin)q.push(['prthin',ico('heart')+' '+T('<b>Pressure {0}</b>: Thin Mending. Healing is halved while your Pressure stays at {0} or more.',PR_THIN),5200]);
  if(p>=PR_FRONT&&!G.hints.prfront)q.push(['prfront',ico('warn')+' '+T('<b>Pressure {0}</b>: Storm Front. Every few seconds a marked stone falls where you are. Keep moving: it smashes enemies too.',PR_FRONT),5600]);
  q.forEach(([k,m,ms],i)=>setTimeout(()=>{if(G.hints[k]||!R||state==='over'||state==='home')return;G.hints[k]=1;toast(m,ms,true)},1400+i*6000))
}
function startWave(w){
  R.wave=w;
  R.hitWave=false;
  R.hitN=0;
  prSet();
  const door=R.door;
  R.door=null;
  spkCd=1.5;
  ocCell=null;
  lsCell=null;
  lsOpen=null;
  splCell=null;
  const boss=w%10===0,hk=1+HEAT_STEP.bud*R.heat;
  /* lane T: a Trial wave (trials.js; rolled in rollSurp as R.spW/R.spK='tr_<id>'): the normal wave plus an objective */
  const trK=!boss&&!door&&R.spW===w&&R.spK&&TRIAL[R.spK]&&typeof trBegin==='function'&&v2r('trials')?R.spK:null;
  R.pw=0;
  WV={w,boss,t:0,next:tempo()?.35:.7,spent:0,budget:boss?0:Math.round((12+w*5+w*w*.15)*hk*(w>=10?1.1:1)),dur:12+Math.min(w,26)*.5,eliteAt:[],eliteDone:[],golden:false,goldenAt:.5,goldenDone:false,phase:'fight',clearT:0,interT:0,bossDead:false,boss0:null};
  /* waves 1-5 are the warm-up: the first group comes at once and the crowd is a little bigger (the spawner sends it in fewer, fuller groups) */
  if(w<=5){
    WV.next=.35;
    WV.budget=Math.round(WV.budget*1.15)
  }
  if(!boss){
    const ne=(w%5===0?1+Math.floor(w/20):0)+(w>8&&rnd()<.08+w*.003?1:0);
    for(let i=0;i<ne;i++){
      WV.eliteAt.push(rr(.2,.75));
      WV.eliteDone.push(false)
    }
    /* Heat 1 Elite Guard: one more elite, without a chest */
    if(hr(1)&&w>=3){
      WV.eliteAt.push(rr(.2,.75));
      WV.eliteDone.push(false);
      WV.guard=WV.eliteAt.length-1
    }
    WV.golden=w>1&&rnd()<.13+S.luck*.004;
    WV.goldenAt=rr(.25,.7);
    if(dm('elites')&&w>=3){
      WV.eliteAt.push(rr(.2,.8));
      WV.eliteDone.push(false);
      if(om('elites'))WV.guard2=WV.eliteAt.length-1
    }
    const forceEv=dm('swarm')?'swarm':dm('events')&&w>=2?pick(Object.keys(EVT).filter(k=>k!=='blast'&&k!=='echo'&&!(w<5&&(k==='giant'||k==='royal'))&&!(w<7&&k==='hunt'))):null;
    if(door){
      WV.ev=door.ev||null;
      WV.rew=door.rew||null;
      WV.rew2=door.rew2||null;
      WV.dk=door.k||null;
      WV.dare=door.dare?1:0
    }
    else if(forceEv||w>=3&&w%5!==0&&rnd()<.32)WV.ev=forceEv||pick(Object.keys(EVT).filter(k=>k!=='blast'&&k!=='echo'&&!(w<5&&(k==='giant'||k==='royal'))));
    if(trK)WV.ev=null;/* a Trial has no random event (the draw above still happens) */
    if(door&&(door.k==='risk'||door.k==='myst'&&om('doors')))WV.budget=Math.round(WV.budget*1.2);
    if(WV.ev==='swarm')WV.budget=Math.round(WV.budget*1.6);
    if(WV.ev==='giant'){
      WV.eliteAt.push(rr(.3,.6));
      WV.eliteDone.push(false)
    }
    if(WV.ev==='gold')WV.golden=true;
    if(WV.ev==='royal')for(let i=0;i<2;i++){
      WV.eliteAt.push(rr(.15,.85));
      WV.eliteDone.push(false)
    }
  }
  /* a surprise wave (rolled when the last wave was cleared) replaces the door, the event and the elites */
  const sp=!boss&&!door&&R.spW===w&&SURP[R.spK]?R.spK:null;
  if(R.spW===w){
    R.spW=0;
    R.spK=null
  }
  if(sp)surpBegin(sp,w);
  /* Victory Lap: the wave after a boss is a big crowd (about 150-190) of one-hit small kinds, no elites and no event (never in the Daily Rift, Boss Rush or a Quick Start's first wave) */
  const lap=!boss&&!sp&&R.lapW===w;
  if(R.lapW===w)R.lapW=0;
  if(lap){
    WV.lap=1;
    WV.ev=null;
    WV.eliteAt=[];
    WV.eliteDone=[];
    WV.guard=WV.guard2=-1;
    WV.budget=Math.round(Math.min(WV.budget*1.3,130));
    WV.next=.4
  }
  if(trK)trBegin(trK);/* WV.tr and the kind's begin(WV); WV.sp stays null, so the elites, Pressure and every !WV.sp system stay */
  {
    const P=prLv();
    WV.pr=P;
    if(P&&!boss&&!lap&&!sp){
      WV.budget=Math.round(WV.budget*(1+.08*P));
      WV.dur*=Math.max(.6,1-.025*P);
      if(w>=3)for(let i=0;i<Math.floor(P/4);i++){
        WV.eliteAt.push(rr(.2,.8));
        WV.eliteDone.push(false);
        (WV.prE||(WV.prE=[])).push(WV.eliteAt.length-1)
      }
    }
  }
  if(typeof lnEnsure==='function')lnEnsure(w);/* lands.js: a route slot nobody picked (no gate screen) takes the first offer, before the arena and hazards are built for it */
  computeStats();
  buildObs(w,boss);
  buildHaz(w,boss);
  if(sp)surpArena(sp,w);
  const b=landOf(w),newRegion=b!==R.biome&&R.biome>=0&&!boss;
  if(b!==R.biome){
    R.biome=b;
    bgDirty=true;
    mus('setBiome',b)
  }
  FSH.emit('arena',w,boss,sp);
  if(WV.tr)trArena();/* the kind's arena(WV), after buildObs, arena.js, intent.js and the forts */
  if(boss){
    const bb=BOSSES[bossIdx(w)];
    if(!(G.seen||{})['boss_'+bb.id])setTimeout(()=>toast(ico('skull')+' <b>'+esc(T(bb.name))+'</b>: '+esc(T(bb.d)),4200),1600);
    spawnBoss(w)
  }
  const bi=boss?BOSSES[bossIdx(w)]:null;
  const ev=WV.ev&&EVT[WV.ev];
  banner={t:0,txt:boss?T(bi.name).toUpperCase():ev?T(ev.n):T('WAVE {0}',w),sub:boss?(hr(10)&&w===30?T('TWIN FINALE · WAVE 30'):T('BOSS · WAVE {0}',w)):ev?T('WAVE {0}',w)+' · '+T(ev.d):(w%5===0?T('ELITE WAVE · CHESTS INSIDE'):(R.prac?T('DAILY RIFT PRACTICE'):R.heat?'HEAT '+R.heat:'')),col:boss?'#ff5d8f':ev?ev.col:(w%5===0?'#ffd25a':'#7ff6ff')};
  if(newRegion){
    const RH={ice:T('ice fields let you glide'),vent:T('lava vents erupt on anything slow'),portal:T('portals teleport your comet')},hk=HAZ[0]&&HAZ[0].k;
    banner={t:0,txt:T(BIOMES[b].name).toUpperCase(),sub:T('WAVE {0}',w)+(WV.ev?' · '+T(EVT[WV.ev].n):hk?' · '+RH[hk]:''),col:BIOMES[b].acc}
  }
  if(w===1&&R.ov&&OPENS[R.ov]&&!ev)banner.sub=T(OPENS[R.ov].n)+(R.heat?' · HEAT '+R.heat:'');
  if(boss&&!R.rush){
    const bb=bpBest(WV);
    R.bpPast=0;
    if(bb>0){
      banner.sub2=T('Your best on this boss: {0}%',bb);/* 1.2.56: the same best as a small bar under the line, with the phase notches of the run-over bar */
      banner.bpb=bb;
      banner.bpn=WV.twin?[]:phNotches(WV.boss0).map(n=>n[0])
    }
  }
  if(sp)banner=surpBanner(sp,w);
  if(WV.tr)banner=trBanner(w,newRegion?b:-1);
  if(lap){
    const RH={ice:T('ice fields let you glide'),vent:T('lava vents erupt on anything slow'),portal:T('portals teleport your comet')},hz=HAZ[0]&&HAZ[0].k;
    banner={t:0,life:3.4,tag:(newRegion?T(BIOMES[b].name).toUpperCase()+' · ':'')+T('WAVE {0}',w),txt:T('VICTORY LAP'),sub:T('A crowd of weak enemies. Mow them down!'),sub2:newRegion&&hz?RH[hz]:'',col:'#9dff7a'};
    flash('157,255,122',.14);
    shake(4);
    haptic(40);
    RING.push({x:AW/2,y:AH*.36,r0:20,r1:AW*.62,t:0,life:.6,col:'#9dff7a',w:8})
  }
  /* 2.0 qspr: a raised Quick Start names its Pressure on the wave-11 banner and shows the rule toasts the start crossed */
  if(w===11&&R.quick&&R.qsp){
    const s=T('PRESSURE {0}',R.pr|0);
    if(!banner.sub)banner.sub=s;else if(!banner.sub2)banner.sub2=s;else banner.sub+=' · '+s;
    qsPrToasts()
  }
  recWave(w);
  paceStart(w);
  mus('setMode',boss?'boss':'battle');
  sfx(boss?'bossIntro':sp?'sp_'+sp:'waveStart');
  if(lv('stormc')&&R.storm<50&&R.stormT<=0)R.storm=50;
  FSH.emit('waveStart',w);
  updHUD(true);
  stormUI();
}
/* record chase (1.2.4): the wave that ties your best wave says so in its banner; starting the next one is a NEW RECORD moment
   with a STORM top-up, once per run. Never in Boss Rush, and only once a best of wave 5 exists. Draws no rnd(), so waves and the
   Daily Rift play out the same */
function recWave(w){const b=G.best|0;if(!R||R.rush||climbRun()||b<5||!banner)return;
  if(w===b){banner.rec=T('YOUR BEST: WAVE {0}',b);return}
  if(w!==b+1||R.recD)return;R.recD=1;banner.rec=T('NEW RECORD');banner.recHot=1;banner.life=Math.max(banner.life||2.3,3);
  flash('255,208,48',.16);shake(4);haptic(50);RING.push({x:AW/2,y:AH*.36,r0:24,r1:AW*.62,t:0,life:.6,col:'#ffd25a',w:8});RING.push({x:AW/2,y:AH*.36,r0:10,r1:AW*.42,t:0,life:.45,col:'#fff3c4',w:4});
  sfx('legend',{vol:.8});gainStorm(30)}
function buildObs(w,boss){
  OBS.length=0;
  let L=null;
  if(boss){
    const k=bossIdx(w);
    L=k===0?LAYOUTS[6]:k===2?[[86,210,15],[314,210,15],[86,520,15],[314,520,15]]:k===3?LAYOUTS[7]:om('pinball')?LAYOUTS[1]:null
  }
  else if(R.hero==='rico'||dm('pinball')||lv('bumpking')||w>=3&&rnd()<.85)L=pick(LAYOUTS);
  if(!L)return;
  const j=boss?0:9;
  for(const p of L)OBS.push({x:p[0]+rr(-j,j),y:p[1]+rr(-j,j),r:p[2],t:0,hit:0,lh:-9});
  if((R.hero==='rico'||dm('pinball')||lv('bumpking'))&&(!boss||om('pinball')))for(let k=0,n=0;k<40&&n<2;k++){
    const x=rr(70,AW-70),y=rr(150,AH-150),r=rr(13,17);
    if(OBS.every(o=>Math.hypot(o.x-x,o.y-y)>o.r+r+60)&&(!hero||Math.hypot(hero.x-x,hero.y-y)>r+hero.r+30)){
      OBS.push({x,y,r,t:0,hit:0,lh:-9});
      n++
    }
  }
  FSH.emit('obs',w,boss,L);/* 2.0q arena: a normal wave's table is generated from today's draws (arena.js, no rnd()) */
}
function buildHaz(w,boss){
  HAZ.length=0;if(boss)return;let bi=w>=11?landOf(w):-1;if(w>40)bi=ri(1,3);else if(hr(5)&&w>=6)bi=ri(1,3);if(w>=2){if(dm('warp'))bi=3;else if(dm('lava'))bi=2}if(bi<1)return;
  /* lands (route on): the land's own hazard scales by its offset from home, count x clamp(1+0.2d,1,1.4) (an early land keeps its
     home count: cycle 83 balance), at least 1 (identity: no change) */
  const hzf=R.route&&w<=40&&w>=11&&bi===landOf(w)?clamp(1+.2*(slotOf(w)-bi),1,1.4):0,hzn=n=>hzf?Math.max(1,Math.round(n*hzf)):n;
  const b4=R.route&&landOf(w)===4;/* cycle 84 Bumper Works: no hazard in the drain lane */
  const place=(r,minD)=>{for(let k=0;k<60;k++){const x=rr(r+20,AW-r-20),y=rr(r+90,AH-r-90);if(OBS.every(o=>Math.hypot(o.x-x,o.y-y)>o.r+r+18)&&HAZ.every(o=>Math.hypot(o.x-x,o.y-y)>o.r+r+minD)&&(!hero||Math.hypot(hero.x-x,hero.y-y)>r+hero.r+24)&&!(b4&&y+r>540&&x+r>110&&x-r<290))return{x,y}}return null};
  if(bi===1){const n=hzn(rnd()<.5?1:2);for(let i=0;i<n;i++){const r=rr(55,78),p=place(r,20);if(p)HAZ.push({k:'ice',x:p.x,y:p.y,r,t:0,hit:0,seed:rnd()*99})}}
  else if(bi===2){const n=hzn(ri(2,3));for(let i=0;i<n;i++){const p=place(42,40);if(p)HAZ.push({k:'vent',x:p.x,y:p.y,r:42,t:0,hit:0,ph:0,c:rr(1.5,4)})}}
  else if(bi===3){for(let k=0;k<30;k++){const a=place(20,0),b=place(20,0);if(a&&b&&Math.hypot(a.x-b.x,a.y-b.y)>260){const A={k:'portal',x:a.x,y:a.y,r:20,t:0,hit:0},B={k:'portal',x:b.x,y:b.y,r:20,t:0,hit:0};A.link=B;B.link=A;HAZ.push(A,B);break}}}
  const k0=HAZ[0]&&HAZ[0].k;if(k0&&!G.hints['hz_'+k0]){G.hints['hz_'+k0]=1;setTimeout(()=>toast(k0==='ice'?ico('frost')+' '+T('<b>Ice fields</b>: you glide farther and enemies slow down'):k0==='vent'?ico('heat')+' '+T('<b>Lava vents</b> erupt. Lure enemies in. They burn you only when you are slow'):ico('hole')+' '+T('<b>Portals</b>: fly into one, come out of the other'),3600),1200)}
}
const inIce=o=>{for(const h of HAZ)if(h.k==='ice'&&(o.x-h.x)**2+(o.y-h.y)**2<h.r*h.r)return true;return false};
function updHaz(dt){
  const fight=WV&&WV.phase==='fight';
  for(const h of HAZ){h.t+=dt;if(h.hit>0)h.hit-=dt;if(h.k!=='vent')continue;
    if(!fight&&h.ph===1){h.ph=0;h.c=rr(3.5,5.5)}
    if(fight||h.ph)h.c-=dt;
    if(h.ph===0&&h.c<=0){h.ph=1;h.c=1;sfx('ventWarn',{vol:.6})}
    else if(h.ph===1&&h.c<=0){h.ph=2;h.c=.55;erupt(h)}
    else if(h.ph===2&&h.c<=0){h.ph=0;h.c=rr(3.5,5.5)}
    if(h.ph===2&&rnd()<dt*50&&PT.length<PTMAX){const a=rnd()*TAU,q=rnd()*h.r*.7;PT.push({x:h.x+Math.cos(a)*q,y:h.y+Math.sin(a)*q,vx:rr(-30,30),vy:rr(-160,-60),life:.5,max:.5,col:pick(['#ff7a2a','#ffb347','#ff4d2a']),sz:rr(2,4),k:1,drag:1.5})}}
}
function erupt(h){sfx('vent');shake(4);RING.push({x:h.x,y:h.y,r0:8,r1:h.r*1.15,t:0,life:.35,col:'#ff7a2a',w:6});
  for(const e of E){if(e.dead||e.spawnT>0)continue;if(Math.hypot(e.x-h.x,e.y-h.y)<h.r+e.r*.5){dmgEnemy(e,(e.boss?S.power*2:S.power*3+e.maxHp*.08)*(lv('lavaborn')?3:1),false,null,'vent');if(!e.dead&&!e.boss){e.burn=Math.max(e.burn,2);e.burnDps=Math.max(e.burnDps,S.power*.5)}}}
  if(WV&&WV.phase==='fight'&&!hero.blaze&&!lv('lavaborn')&&Math.hypot(hero.x-h.x,hero.y-h.y)<h.r+hero.r*.3)hurt(hitN(),h.x,h.y,'vent')}
function portals(c){if((c.ptT||0)>gT)return;const sp=Math.hypot(c.vx,c.vy);if(sp<60)return;
  for(const p of HAZ){if(p.k!=='portal'||p.t<.4)continue;if((c.x-p.x)**2+(c.y-p.y)**2<p.r*p.r){const o=p.link,ux=c.vx/sp,uy=c.vy/sp;
    c.x=clamp(o.x+ux*(o.r+c.r+2),c.r,AW-c.r);c.y=clamp(o.y+uy*(o.r+c.r+2),c.r,AH-c.r);c.ptT=gT+.25;c.trail.length=0;o.hit=p.hit=.3;if(!c.ghost&&lv('warpcore')){gainCharge();spawnShards(c.x,c.y,5)}
    sfx('portal',{vol:c.ghost?.4:.8});RING.push({x:p.x,y:p.y,r0:p.r,r1:p.r+22,t:0,life:.25,col:'#c58bff',w:3},{x:o.x,y:o.y,r0:o.r,r1:o.r+22,t:0,life:.25,col:'#9dff7a',w:3});return}}}
function updObs(dt){for(const b of OBS){b.t+=dt;if(b.hit>0)b.hit-=dt}}
function obsPush(e){for(const b of OBS){
  if(b.t<.3)continue;
  const dx=e.x-b.x,dy=e.y-b.y,rs=e.r+b.r;
  if(dx*dx+dy*dy<rs*rs){
    const dd=Math.sqrt(dx*dx+dy*dy)||.01;
    e.x=b.x+dx/dd*rs;
    e.y=b.y+dy/dd*rs
  }
}if(BLK.length)blkPush(e)}
function bumpers(c){
  for(const b of OBS){if(b.t<.3)continue;const dx=c.x-b.x,dy=c.y-b.y,rs=c.r+b.r;if(dx*dx+dy*dy>=rs*rs)continue;
    const dd=Math.sqrt(dx*dx+dy*dy)||.01,nx=dx/dd,ny=dy/dd,vn=c.vx*nx+c.vy*ny;c.x=b.x+nx*(rs+.5);c.y=b.y+ny*(rs+.5);
    if(vn>=0)continue;FSH.emit('contact',c,nx,ny,vn);c.vx-=2*vn*nx;c.vy-=2*vn*ny;
    const sp=Math.hypot(c.vx,c.vy);if(sp<40)continue;
    const cap=c.blaze?S.vmax*1.05:S.vmax*S.blazeFrac*.95,ns=Math.min(Math.max(sp*1.12,200),Math.max(cap,sp));c.vx*=ns/sp;c.vy*=ns/sp;
    if(gT-b.lh>.08){b.lh=gT;b.hit=.3;onBump(c,b)}}
}
function onBump(c,b){
  sfx('bumper',{pitch:.95+Math.min(c.bounces,8)*.05,vol:c.ghost?.4:.8});sparks(c.x,c.y,'#ffffff',5,240);
  RING.push({x:b.x,y:b.y,r0:b.r,r1:b.r+18,t:0,life:.25,col:BIOMES[Math.max(0,R.biome)].acc,w:3});
  if(!c.blaze)return;c.bounces++;
  if(c.ghost)return;R.bounces++;G.tot.bounces++;R.fB=(R.fB|0)+1;shake(2.5);FSH.emit('heft','bump',c,2.5);bounceFx(c);
  if(WV&&WV.sp==='bumps'&&WV.phase==='fight'){R.chain++;if(R.chain>R.bestChain)R.bestChain=R.chain;chainHit(R.chain);gainStorm(.6);if(TX.length<70)TX.push({x:b.x,y:b.y-b.r-8,s:'+1',col:'#9dff7a',size:13,t:0,life:.5,vy:-50})}
  if(lv('bumpking'))explode(b.x,b.y,58,S.power*.9,'bump',false);
  if(lv('pinball')){if(hero.charges<S.charges){hero.chargeT+=.5;if(hero.chargeT>=1){hero.chargeT-=1;hero.charges++;sfx('charge',{vol:.4})}}zap({x:b.x,y:b.y},2,S.power*.6,'pinball')}
}
function bounceFx(c){
  const dl=lv('detonate');if(dl)explode(c.x,c.y,(45+10*dl)*(lv('inferno')?1.25:1),S.power*(.5+.25*dl),'det',false);
  if(lv('perpetuum')&&rnd()<.3)gainCharge();
  if(lv('prism'))spawnShards(c.x,c.y,2);
}
function spawnPool(w){const a=[],hunt=WV&&WV.ev==='hunt',op=w<=10&&R&&R.ov?OPENS[R.ov]:null;for(const id in EN){const d=EN[id];if(hunt&&(id==='dasher'||id==='seer'&&w>=12)){a.push({id,wt:id==='seer'?2:3});continue}if(!d.wt||w<Math.min(d.w0,op&&op.w0[id]||99)-(hr(2)?3:0))continue;a.push({id,wt:(op&&op.wt[id]||1)*d.wt*(id==='mite'?Math.max(.35,1.25-w*.03):1)*((id==='spitter'||id==='totem'||id==='orbiter'||id==='seer')?1+Math.max(0,w-12)*.05:1)*(WV&&WV.ev==='giant'?(id==='brute'||id==='splitter'?4:id==='mite'||id==='runner'?.3:1):1)})}return a}
function edgePoint(minD){
  for(let k=0;k<14;k++){const side=ri(0,3),m=26;let x,y;
    if(side===0){x=rr(m,AW-m);y=m}else if(side===1){x=AW-m;y=rr(m,AH-m)}else if(side===2){x=rr(m,AW-m);y=AH-m}else{x=m;y=rr(m,AH-m)}
    if(!hero||Math.hypot(x-hero.x,y-hero.y)>=minD)return{x,y}}
  return{x:hero.x<AW/2?AW-40:40,y:hero.y<AH/2?AH-40:40};
}
/* the run loop update (hot opening, Flight Tally, surprise rewards) makes a run stronger; enemies from wave 3 on are a little tougher (the full step by wave 7)
   to keep a whole run about as hard as before (bot-checked: ebot average wave within 15% of build 74) */
const LOOP_HP=.45,loopHp=w=>w<3?1:1+LOOP_HP*Math.min(1,(w-2)/5);
function mkEnemy(t,x,y,el,delay){
  const d=EN[t],w=WV?WV.w:1,hm=(FOD[t]&&!el?fodHp(w):hpMul(w))*loopHp(w)*S.enemyHp*(el?5:1);
  const e={type:t,x,y,vx:0,vy:0,kx:0,ky:0,r:d.r*(el?1.35:1),hp:d.hp*hm,maxHp:d.hp*hm,spd:d.spd*(.84+Math.min(w,40)*.012)*S.enemySpd*(el?.85:1),mass:d.mass*(el?2.2:1),ai:d.ai,col:d.col,dmg:d.dmg,xp:d.xp*(el?7:1),gold:d.gold*(el?10:1),elite:!!el,boss:false,
    t:0,cd:rr(.8,2.4),flash:0,spawnT:.75+(delay||0),stun:0,slowT:0,frz:0,burn:0,burnDps:0,burnTick:0,psn:0,psnS:0,psnTick:0,seed:rnd()*99,face:0,dir:rnd()<.5?-1:1,st:0,stT:0,da:0,lh:{},moonCD:0,dead:false,life:0};
  e.face=Math.atan2((hero?hero.y:AH/2)-y,(hero?hero.x:AW/2)-x);
  {const P=WV&&WV.pr||0;if(P&&!WV.boss){e.spd*=1+.03*P;e.xp/=1+.08*P;e.gold*=(1+.03*P)/(1+.08*P);if(el||!FOD[t]){e.hp*=1+.05*P;e.maxHp*=1+.05*P}}}
  if(WV&&WV.lap&&FOD[t]&&!el){e.hp*=.5;e.maxHp*=.5;e.xp*=.6;e.gold*=.6}/* Victory Lap: one-hit crowds */
  const ev=WV&&WV.ev;if(ev==='swarm'){e.hp*=.6;e.maxHp*=.6;e.xp*=.8}else if(ev==='frenzy'){e.spd*=1.35;e.xp*=1.6;e.gold*=1.6}else if(ev==='giant'&&t!=='golden'){e.r*=1.35;e.hp*=2.2;e.maxHp*=2.2;e.mass*=1.6;e.xp*=2;e.gold*=2}else if(ev==='gold')e.gold*=2;
  if(G.seen&&!G.seen[t]){G.seen[t]=1;if(d.intro)toast('<b style="color:'+d.col+'">'+esc(T(d.name))+'</b>: '+esc(T(d.d)),4200)}
  E.push(e);return e;
}
/* a crawler is a chain of segments, each one an enemy of its own: ld = the segment ahead (none: this is a head), fl = the one behind */
const crawlLen=w=>6+(w>=16?1:0)+(w>=26?1:0);
const enCost=(id,w)=>id==='crawler'?crawlLen(w)*1.1:EN[id].cost;
let chainId=0;
function mkCrawler(x,y,len,dir,now){const a=[],ch=++chainId;
  for(let i=len-1;i>=0;i--){const e=mkEnemy('crawler',x,y,false,i*.09);e.ci=i;e.ch=ch;e.bc=1.1;e.face=e.ha=dir;e.x=clamp(x-Math.cos(dir)*i*e.r*1.5,e.r,AW-e.r);e.y=clamp(y-Math.sin(dir)*i*e.r*1.5,e.r,AH-e.r);if(now)e.spawnT=0;a[i]=e}
  for(let i=0;i<len;i++){a[i].ld=a[i-1]||null;a[i].fl=a[i+1]||null}
  return a}
/* xm: XP and gold for each one (fodder in bigger crowds is worth less each) */
function spawnGroup(t,n,fm,xm){const out=[];if(t==='crawler'){for(let i=0;i<n;i++){const p=edgePoint(190);out.push(...mkCrawler(p.x,p.y,crawlLen(WV?WV.w:1),Math.atan2(hero.y-p.y,hero.x-p.x)))}}
  else{const pts=formation(fm||'pack',n,t);for(let i=0;i<pts.length;i++){const q=pts[i];out.push(mkEnemy(t,q.x,q.y,false,q.d))}}
  if(xm&&xm!==1)for(const e of out){e.xp*=xm;e.gold*=xm}sfx('spawn',{vol:.5});return out}
/* where a group appears. pack: one cluster at an edge. pincer: two clusters on opposite sides. arc: spread along the edge
   farthest from the comet. ring: around the comet, never closer than 150 (small kinds only). Every spot opens a portal first */
function formation(fm,n,t){const out=[],small=t==='mite'||t==='runner';
  const packAt=(p,m,k0)=>{const sp=10+m*4;for(let i=0;i<m;i++){const a=rnd()*TAU,dd=rnd()*sp;out.push({x:clamp(p.x+Math.cos(a)*dd,20,AW-20),y:clamp(p.y+Math.sin(a)*dd,20,AH-20),d:(k0+i)*.05})}};
  if(fm==='pincer'&&n>=2){const p=edgePoint(170),q={x:AW-p.x,y:AH-p.y},h=Math.ceil(n/2);packAt(p,h,0);packAt(Math.hypot(q.x-hero.x,q.y-hero.y)>=150?q:p,n-h,h)}
  else if(fm==='arc'&&n>=3){const top=hero.y>AH/2,y=top?30:AH-30;for(let i=0;i<n;i++){const x=n===1?AW/2:lerp(46,AW-46,i/(n-1));out.push({x,y:Math.hypot(x-hero.x,y-hero.y)<150?(top?AH-30:30):y,d:i*.06})}}
  else if(fm==='ring'&&n>=5&&small){const o=rnd()*TAU;for(let i=0;i<n;i++){const a=o+i*TAU/n,x=clamp(hero.x+Math.cos(a)*240,24,AW-24),y=clamp(hero.y+Math.sin(a)*240,24,AH-24);if(Math.hypot(x-hero.x,y-hero.y)>=150)out.push({x,y,d:i*.04})}if(out.length<n)packAt(edgePoint(170),n-out.length,out.length)}
  else packAt(edgePoint(170),n,0);
  return out}
/* lands (PLAN-2.0 6): the four main bosses make the cycle; slotOf(w) = 0-based slot of wave w (endless wraps mod 4); landOf(w) =
   the land playing wave w (identity: today's rule; route: R.route[slot], an unpicked slot -1 reads as its identity land);
   bossIdx(w) = BOSSES index for boss wave w; landHas(haz[,w]) = the land of wave w has that hazard. R.route null = identity (2.0.16) */
const MAIN_BOSSES=4,SLOT_HP=[380,480,640,780],LAND_HAZ=['','ice','vent','portal','pin'];
function slotOf(w){return Math.floor(((w|0)-1)/10)%4}
function landOf(w){const s=Math.floor(((w|0)-1)/10)%4;if(!R||!R.route)return s;const l=R.route[s];return l>=0?l:s}
function bossIdx(w){if(!R||!R.route)return (w/10-1)%MAIN_BOSSES;return landBoss(landOf(w))}
/* cycle 84 (lane W): land 4 Bumper Works fights The Flipper Engine (BOSSES row id 'engine', lane E) when that row exists, else
   Prism Warden (the same home slot 1); bossHome(k) = the home slot of BOSSES[k] (the Engine's is 1) */
function landBoss(l){if(l===4){const i=BOSSES.findIndex(b=>b.id==='engine');return i>=0?i:1}return l%MAIN_BOSSES}
function bossHome(k){return BOSSES[k]&&BOSSES[k].id==='engine'?1:k}
function landHas(haz,w){return LAND_HAZ[landOf(w==null?R.wave:w)]===haz}
function spawnBoss(w,kk,hf,x){
  /* Heat 10 Twin Finale: wave 30 brings Eclipse and The Carrier together, each with less health */
  if(kk==null&&hr(10)&&w===30&&!R.endless){
    spawnBoss(w,R.route?landBoss(R.route[0]):0,.75,AW*.3);/* lands: the slot-0 boss and the slot-2 boss of this route */
    const t=WV.boss0;
    spawnBoss(w,R.route?landBoss(R.route[2]):2,.75,AW*.7);
    WV.twin=[t,WV.boss0];
    return
  }
  const k=kk!=null?kk:bossIdx(w),b=BOSSES[k],cyc=Math.floor((w/10-1)/MAIN_BOSSES);
  const kh=bossHome(k),sl=R.route&&!R.rush?(landBoss(R.route[slotOf(w)])===k?slotOf(w):kh):-1,sd=sl<0?0:sl-kh;/* lands: the slot this boss fills, d = slot - home */
  const hm=hpMul(w)*loopHp(w)*S.enemyHp*(1+cyc*.5)*(hf||1)*(1+HEAT_STEP.hp*.5*R.heat)/(1+HEAT_STEP.hp*R.heat)*(R.cards.light?1.25:1);/* bosses take half the Heat health step */
  const e=mkEnemy('mite',x!=null?x:AW/2,AH*.28,false,0);
  const first=!(G.seen&&G.seen['boss_'+b.id]);/* 2.0: a first meeting, read before the boss is marked seen */
  if(G.seen)G.seen['boss_'+b.id]=1;
  Object.assign(e,{type:'boss',bid:b.id,name:b.name,r:b.r,hp:(sl<0||sd<0?b.hp:SLOT_HP[Math.min(sl,3)])*hm,maxHp:(sl<0||sd<0?b.hp:SLOT_HP[Math.min(sl,3)])*hm,spd:b.spd,mass:30,ai:'boss',col:b.col,dmg:1,xp:40+w*2,gold:30+w*3,boss:true,spawnT:1.4,cd:2.5,cd2:4,cd3:6,tx:AW/2,ty:AH*.3,spin:0,tp:0,spiral:0,sT:0,sa:0});
  if(R.cards.light)txt(e.x,e.y+e.r+30,T('LAST LIGHT: BOSS +25%'),'#ffe95c',15,2.2);
  if(b.id==='prism')e.crys=[0,1,2].map(i=>({a:i*TAU/3,lh:0}));
  e.phS=sd?Math.max(1,sd):0;/* off its home slot (lands): DESPERATION at 40%, OVERDRIVE at 25% */
  if(sd)e.slk=1/Math.pow(.85,Math.abs(sd));/* lands: cooldowns x0.85^|d| off home (slk = the countdown rate). Cycle 83 balance: a boss
     EARLIER than home keeps its home health (never SLOT_HP below it) and moves faster like a later one, not 1.15^-d slower
     (ebot read the plan's softer early bosses easier than the band, see notes/cycle83/route) */
  e.ph=phOf(e);
  WV.boss0=e;
  FSH.emit('bossSpawn',e,w,first);
}
function addAffix(e,w){const ks=shuffle(Object.keys(AFX).filter(k=>!(k==='brood'&&e.type==='splitter')&&!(k==='volatile'&&e.type==='bomber')&&!(k==='spiked'&&(w<20||e.type==='thorn'))&&!(k==='blink'&&e.type==='hopper')));e.afx=ks.slice(0,w>=(hr(6)?8:18)?2:1);
  if(e.afx.includes('swift'))e.spd*=1.45;if(e.afx.includes('shield'))e.shield=1;if(e.afx.includes('blink'))e.bkT=rr(2.5,4)}
const hasA=(e,k)=>e.afx&&e.afx.includes(k);
function updSpawner(dt){
  const v=WV;
  if(v.phase!=='fight')return;
  v.t+=dt;
  if(!v.boss){
    if(v.sp==='flow'){if(v.spent<v.budget&&v.t>=v.next&&E.length<60)spawnFlow(v)}
    else if(v.spent<v.budget&&v.t>=v.next&&E.length<55+v.w){
      const early=v.w<=5,groups=Math.max(2,v.dur/(v.lap?1.3:early?5.2:v.w<12?2.4:1.8)),ty=v.lap?wpick([{id:'mite',wt:3},{id:'runner',wt:2}],x=>x.wt):wpick(spawnPool(v.w),x=>x.wt),def=EN[ty.id];
      const fc=FOD[ty.id]?fodCost(v.w):1,cost=enCost(ty.id,v.w)*fc;
      let n=clamp(Math.round(v.budget/groups*rr(.7,1.5)/cost),1,Math.round((def.mx||(ty.id==='mite'||ty.id==='runner'?14:5))/fc));
      n=Math.max(1,Math.min(n,Math.ceil((v.budget-v.spent)/cost)));
      spawnGroup(ty.id,n,v.lap?pick(['ring','pincer','arc','pack']):v.w<=10?pick((OPENS[R.ov|0]||OPENS[0]).fm):'pack',fc);
      v.spent+=n*cost;
      v.next=v.t+(early?rr(.55,1.1)*(v.t<3?.7:1):rr(1,2)*(v.t<3?.6:1));
    }
    for(let i=0;i<v.eliteAt.length;i++)if(!v.eliteDone[i]&&v.spent>=v.budget*v.eliteAt[i]){
      v.eliteDone[i]=true;
      const pool=spawnPool(v.w).filter(x=>x.id!=='mite'&&x.id!=='runner'&&x.id!=='totem'&&x.id!=='leech'&&x.id!=='crawler'&&x.id!=='nest');
      const t=wpick(pool.length?pool:spawnPool(v.w),x=>x.wt);
      const p=edgePoint(200);
      const e=mkEnemy(t.id,p.x,p.y,true,.3);
      if(v.guard===i||v.prE&&v.prE.includes(i))e.guard=1;
      if(v.guard2===i){
        e.guard=1;
        e.xp=0;
        e.gold=0
      }/* the Royal Court omen's extra elite drops nothing */
      addAffix(e,v.w);
      txt(clamp(p.x,60,AW-60),clamp(p.y,40,AH-40),'ELITE','#ffd25a',16,1.2)
    }
    if(v.golden&&!v.goldenDone&&v.spent>=v.budget*v.goldenAt){
      v.goldenDone=true;
      const p=edgePoint(220);
      const g=mkEnemy('golden',p.x,p.y,false,0);
      g.spawnT=.4;
      sfx('golden');
      toast(ico('gold')+' '+T('A <b>Bounty</b> appeared. Catch it!'),1800,true)
    }
  }
  if(v.boss&&!R.rush&&!R.bpPast&&R.hp>0){
    const bb=bpBest(v);
    if(bb>0&&bossPct(v)>bb){
      R.bpPast=1;
      const e=v.boss0;
      txt(e?e.x:AW/2,(e?e.y-e.r:AH*.3)-34,'PAST YOUR BEST','#fff3c4',16,1.4);
      if(e)RING.push({x:e.x,y:e.y,r0:e.r,r1:e.r*2.2,t:0,life:.5,col:'#fff3c4',w:5});
      sfx('legend',{vol:.45});
      haptic(25)
    }
  }
  /* a fusion that has waited a whole wave for an elite drops its core by itself */
  if(!R.core&&R.fuseW&&v.w>R.fuseW&&(v.boss?v.t>8:v.spent>=v.budget*.35)){
    const a=rnd()*TAU,d=rr(.18,.3)*Math.min(AW,AH);
    coreDrop(clamp(AW/2+Math.cos(a)*d,50,AW-50),clamp(AH*.42+Math.sin(a)*d,80,AH-120))
  }
  let alive=false;
  for(const e of E)if(!e.dead&&e.type!=='golden'){
    alive=true;
    break
  }
  if(FSH.claim('waveHold',v,dt))return;/* 2.0q: The Flood streams in and holds the clear (flood.js) */
  if((v.boss?v.bossDead:v.spent>=v.budget)&&!alive)waveCleared();
}
/* 1.2.53 Final Strike: when the comet is about to land the killing blow on the last enemy of a normal wave, the world eases
   to slow motion just before contact, the music muffles and the view leans in; the killcam after it is shorter (KCFS), so a
   clear takes about as long as before. Once a wave; a miss lets time go. Feel only: no rnd(), nothing in the run changes */
function strikeDmg(c,e,sp){/* cometHit's damage for a non-boss enemy before a crit, with no side effects */
  let d=S.power*(.55+.45*Math.min(1,sp/S.vmax));
  if(R.stormT>0)d*=1.5;
  d*=1+Math.min(c.bounces,8)*S.ricochet;
  if(c.bounces>0)d*=S.bankMul;
  if(bankF())d*=c.bk?BKF_HI:BKF_LO;/* 2.0 P5 Bank First omen (flag bankf): x.5 before a rail bank this flight, x1.1 after */
  d*=1+Math.min(R.chain,60)*S.momentum;
  d*=c.dmgMul;
  if(!c.ghost&&hero.ovr)d*=1.5;
  if(e.slowT>0)d*=1+.1*lv('frost');
  if(e.frz>0)d*=1.5;
  if(e.wardT>wT)d*=.35;
  return d
}
function fsPredict(){
  const v=WV;if(!v||v.boss||v.phase!=='fight'||v.spent<v.budget||!hero||!hero.blaze||!R||R.hp<=0)return null;
  if(FSH.claim('waveHold'))return null;/* 2.0q: not the last enemy while The Flood still streams in */
  let e=null;for(const o of E){if(o.dead||o.type==='golden')continue;if(e)return null;e=o}
  if(!e||e.boss||e.eth||e.shield>0||e.spawnT>0)return null;
  const px=e.x-hero.x,py=e.y-hero.y,vx=hero.vx,vy=hero.vy,a=vx*vx+vy*vy,rs=e.r+hero.r,pp=px*px+py*py,pv=px*vx+py*vy;
  if(a<1||pp<=rs*rs||pv<=0)return null;
  const disc=pv*pv-a*(pp-rs*rs);if(disc<0)return null;
  const t=(pv-Math.sqrt(disc))/a;if(t<=0||t>FS_LOOK)return null;
  if(e.type==='warden'&&Math.abs(angDiff(Math.atan2(hero.y+vy*t-e.y,hero.x+vx*t-e.x),e.face))<1.05)return null;
  return strikeDmg(hero,e,Math.sqrt(a))>=e.hp?e:null}
function fsEnd(){if(fsE&&fsE.dead&&WV)fsHitW=WV.w;fsT=0;fsA=0;fsE=null;if(!aim)mus('setSlowmo',false);if(killcam<=0)kcZ=null}
function fsGone(e){/* the comet can no longer reach e on a straight line: it stopped, turned away, or the line passes wide (25% slack) */
  const px=e.x-hero.x,py=e.y-hero.y,vx=hero.vx,vy=hero.vy,a=vx*vx+vy*vy,rs=(e.r+hero.r)*1.25,pp=px*px+py*py,pv=px*vx+py*vy;
  if(pp<=rs*rs)return false;if(a<1||pv<=0)return true;return pv*pv-a*(pp-rs*rs)<0}
function fsMiss(){fsT=0;fsE=null;fsR=FS_OUT;fsMN++;if(!aim)mus('setSlowmo',false);sfx('aww',{vol:.5})}
function finalStrike(rdt){/* the time factor for this frame (1 = no strike) */
  if(fsT>0){fsT-=rdt;if(aim||!fsE||fsE.dead||!WV||WV.phase!=='fight'){fsEnd();return 1}
    if(fsT<=0||fsGone(fsE))fsMiss();else{fsA=Math.min(1,fsA+rdt/FS_IN);return 1-(1-FS_K)*fsA}}
  if(fsR>0){fsR-=rdt;fsA=Math.max(0,fsA-rdt/FS_OUT);/* a miss eases back; a new aim, a killcam or the end of the fight lets go at once */
    if(fsR<=0||fsA<=0||aim||killcam>0||!WV||WV.phase!=='fight'){fsR=0;fsA=0;if(killcam<=0)kcZ=null;return 1}
    return 1-(1-FS_K)*fsA}
  if(aim||!WV||fsW===WV.w)return 1;
  const e=fsPredict();if(!e)return 1;
  fsW=WV.w;fsE=e;fsT=FS_MAX;fsA=0;kcZ={x:e.x,y:e.y};mus('setSlowmo',true);sfx('inhale',{vol:.35,pitch:1.6});haptic(12);return 1}
const RS_MAX=120,RS_SHOW=50;
function waveCleared(){
  const v=WV;
  v.phase='clear';
  v.clearT=0;
  /* wave killcam: half a second of slow motion with a slight zoom on the last kill and a rising sound; the clear sting lands after it. A tap skips it */
  if(!v.boss&&R.hp>0&&!climbRun()){/* lane C: a Climb floor ends at the hatch, no killcam */
    const fs=fsHitW===v.w||(fsT>0&&fsE&&fsE.dead);
    fsHitW=-1;
    kcFS=fs?1:0;
    if(fs){
      fsN++;
      ifrGo(lastKX,lastKY)
    }
    killcam=Math.max(killcam,fs?KCFS:KCAM);
    kcZ={x:lastKX,y:lastKY};
    sfx('riser',{vol:.8});
    v.clrS=1
  }
  for(const p of PK)p.pull=true;
  for(const b of BUL)sparks(b.x,b.y,b.dark?'#c58bff':'#ffb3c0',3,120);
  BUL.length=0;
  LAS.length=0;
  MRK.length=0;
  for(const e of E)if(e.type==='golden'&&!e.dead)escapeE(e);
  const bonus=Math.round((4+v.w*1.5)*S.gold);
  R.gold+=bonus;
  G.tot.gold+=bonus;
  let prS='';
  if(!R.rush&&PR_ON){
    const p0=R.pr|0;
    R.pr=!R.hitWave?Math.min(PR_MAX,p0+1):Math.max(0,p0-2*(R.hitN|0));
    R.prMax=Math.max(R.prMax|0,R.pr);
    R.prSum=(R.prSum|0)+p0;
    if(R.pr>p0)prS=' · '+(R.pr>=PR_MAX?T('PRESSURE MAX'):T('PRESSURE {0}',R.pr));else if(R.pr<p0)prS=' · '+T('PRESSURE EASED TO {0}',R.pr);
    if(!hr(4)&&R.pr>=PR_THIN&&p0<PR_THIN){
      prS+=' · '+T('Thin Mending').toLocaleUpperCase();
      if(!G.hints.prthin){
        G.hints.prthin=1;
        setTimeout(()=>toast(ico('heart')+' '+T('<b>Pressure {0}</b>: Thin Mending. Healing is halved while your Pressure stays at {0} or more.',PR_THIN),5200),1400)
      }
    }
    if(R.pr>=PR_TEMPO&&p0<PR_TEMPO){
      prS+=' · '+T('Storm Tempo').toLocaleUpperCase();
      if(!G.hints.prtempo){
        G.hints.prtempo=1;
        setTimeout(()=>toast(ico('up')+' '+T('<b>Pressure {0}</b>: Storm Tempo. Level-up picks wait until the wave is clear, and the next wave comes sooner.',PR_TEMPO),5200),1400)
      }
    }
    if(R.pr>=PR_FRONT&&p0<PR_FRONT){
      prS+=' · '+T('Storm Front').toLocaleUpperCase();
      if(!G.hints.prfront){
        G.hints.prfront=1;
        setTimeout(()=>toast(ico('warn')+' '+T('<b>Pressure {0}</b>: Storm Front. Every few seconds a marked stone falls where you are. Keep moving: it smashes enemies too.',PR_FRONT),5600),1400)
      }
    }
    if(R.pr>=PR_EYE&&p0<PR_EYE){
      prS+=' · '+T('Storm Eye').toLocaleUpperCase();
      if(!G.hints.preye){
        G.hints.preye=1;
        setTimeout(()=>toast(ico('darkorb')+' '+T('<b>Pressure {0}</b>: Storm Eye. Dark orbs bend toward you for a moment after they are fired. Turn hard across their path to slip them.',PR_EYE),5600),1400)
      }
    }
    if(R.pr>=PR_SWEEP&&p0<PR_SWEEP){
      prS+=' · '+T('Storm Sweep').toLocaleUpperCase();
      if(!G.hints.prsweep){
        G.hints.prsweep=1;
        setTimeout(()=>toast(ico('warn')+' '+T('<b>Pressure {0}</b>: Storm Sweep. A Seer\'s beam stays lit for a moment and turns after you. Keep flying ahead of it.',PR_SWEEP),5600),1400)
      }
    }
    if(R.pr>p0)prS=FSH.claim('prBand',p0,R.pr,prS)||prS;/* 2.0q voice: the band's name when a clear enters a new Pressure band and unlocks no rule (voice.js) */
    if(R.pr>p0&&!G.hints.press){
      G.hints.press=1;
      setTimeout(()=>toast(ico('up')+' '+T('<b>Pressure</b> rises after every wave you clear without losing a heart: more enemies, faster, more score. Losing hearts eases it.'),5200),1400)
    }
  }
  if(bargOk(v)){
    R.bargW=v.w;
    R.pendBarg=1
  }
  /* Run Strip (1.2.52): one mark per cleared wave: c clean, h one heart lost, H two or more, B a boss down; the run-over screen and the share text draw it */
  R.ws=((R.ws||'')+(v.boss?'B':!R.hitWave?'c':(R.hitN|0)>=2?'H':'h')).slice(-RS_MAX);
  if(!R.hitWave){
    R.nohit++;
    mbest('nohit',R.nohit);
    if(R.nohit>(R.nohitB|0))R.nohitB=R.nohit;
    if(v.boss)R.bossClean=(R.bossClean|0)+1
  }else R.nohit=0;
  if(R.contract&&R.contract.w===v.w){
    const k=R.contract;
    R.contract=null;
    if(!R.hitWave){
      const g=k.bet*3;
      R.gold+=g;
      G.tot.gold+=g;
      txt(hero.x,hero.y-40,T('CONTRACT PAID +{0}',fmt(g)),'#ffd25a',18,1.6);
      sfx('reward')
    }
  }
  if(v.dk==='risk'||v.dk==='myst'){
    G.tot.risky=(G.tot.risky||0)+1;
    R.riskT=(R.riskT|0)+1
  }
  const ml=lv('mend');
  if(ml){
    R.mendK=(R.mendK||0)+1;
    if(R.mendK>=[0,4,3,2][ml]*(thinM()?2:1)){
      R.mendK=0;
      if(R.hp<S.maxHp){
        R.hp++;
        txt(hero.x,hero.y-30,'REJUVENATE +1 HP','#ff7aa0',15,1);
        sfx('heal');
        updHUD(true)
      }
    }
  }
  burnTick();
  fuelTick();
  const rw=[v.rew,v.rew2].filter(Boolean).map(id=>grantRew(id,v.w)).filter(Boolean);
  if(v.dare&&rw.length){
    rw.unshift(T('DARING'));
    R.dareN=(R.dareN|0)+1;
    txt(hero.x,hero.y-46,T('DARING PAID'),'#ffd25a',19,1.7);
    setTimeout(()=>sfx('reward'),350)
  }
  if(v.sp&&SURP[v.sp].rw){
    const g=grantRew(SURP[v.sp].rw,v.w);
    if(SURP[v.sp].rw==='card')R.pendBoon=3;
    if(g)rw.push(g)
  }
  if(v.tr){/* lane T: the prize only when met (grantRew), else MISSED; never a door on a Trial wave */
    const g=trClear(v);
    if(g)rw.push(g)
  }
  FSH.emit('cleared',v);
  banner={t:0,txt:v.boss?T('BOSS DOWN'):T('WAVE CLEAR'),sub:T('+{0} GOLD',bonus)+(rw.length?' · '+rw.join(' · '):'')+(!R.hitWave?' · '+T('FLAWLESS'):'')+prS,col:v.boss?'#ffd25a':'#9dff7a'};
  paceClear(v);
  if(!v.clrS)sfx('waveClear');
  mus('setMode','shop');
  computeStats();
  stormUI();
  if(!R.rush&&!climbRun())mbest('wave',v.w);
  /* hot opening: every normal run gets a chest by wave 2, and that chest always lands at least a pair (3 cards) */
  if(v.w===2&&!R.daily&&!R.rush&&!R.ch2&&!climbRun()){
    R.ch2=1;
    R.chest3=1;
    drop('chest',clamp(lastKX,40,AW-40),clamp(lastKY,60,AH-60),1);
    sfx('chest')
  }
  R.lapW=v.boss&&!R.rush&&!R.daily&&!climbRun()?v.w+1:0;
  if(!climbRun())rollSurp(v.w+1);
}
function grantRew(id,w){
  switch(id){
    case 'purse':case 'hoard':{const g=Math.round((id==='purse'?12+w*2.5:35+w*6)*S.gold*(1+.15*(wsR().path||0)));R.gold+=g;G.tot.gold+=g;return T('+{0} GOLD',g)}
    case 'spring':{const n=thinM()?1:2;R.hp=Math.min(S.maxHp,R.hp+n);updHUD(true);return TN('+{n} HP',n)}
    case 'fate':R.rerolls+=2;return T('+2 rerolls');
    case 'insight':gainXp(R.xpNext*.5);return T('+XP');
    case 'chest':R.pendChest++;R.chests++;G.tot.chests++;return T('+chest');
    case 'card':R.pendBoon=2;return T('+card');
    case 'mystery':R.pendMys++;return T('+mystery');
    case 'storm':R.storm=100;stormUI();return T('STORM ready');
    case 'lvl':gainXp(Math.max(.01,R.xpNext-R.xp+.01));return T('+1 level');
  }return ''}
const needDoor=n=>!(R&&(R.rush||climbRun()))&&n>=((G.tot.ends|0)>0||G.best>0?2:3)&&n%5!==0;
function waveFlow(rdt){
  if(FSH.claim('flow',rdt))return;
  const v=WV;
  if(v.phase==='clear'){
    v.clearT+=rdt;
    if(v.clrS&&(killcam<=0||v.clearT>KCAM)){
      v.clrS=0;
      sfx('waveClear')
    }
    if(v.clearT>(tempo()?.85:v.w<=5?1:1.35)&&!PK.some(p=>p.t==='chest')){
      v.phase='inter';
      v.interT=0;
    if(v.w%5===0)R.pendShop=1;
    if(R.rushDone&&!R.wonShown){
        R.wonShown=true;
        showRushWin();
        return
      }
    if(R.won&&!R.endless&&!R.wonShown){
        R.wonShown=true;
        showVictory();
        return
      }
    }
  }
  else if(v.phase==='inter'){
    if(hasPend())return;
    v.interT+=rdt;
    if(v.interT>(tempo()?.25:.5)){
      if(!R.door&&needDoor(R.wave+1)&&R.spW!==R.wave+1&&R.lapW!==R.wave+1){
        showPaths();
        return
      }
      G.run=snapshot();
      save();
      if(updatePending&&!(typeof TBX==='object'&&TBX.on)){/* a practice run is not saved: the update waits for the title (toybox.js) */
        location.reload();
        return
      }
      startWave(nextW());
    }
  }
}

/* ---------- surprise waves ----------
   A wave from 6 on (not a boss or elite wave) can be a surprise: it is rolled when the wave before it is cleared, and it replaces that
   wave's door. Chance 3% plus 1.2% for each eligible wave since the last surprise, kept across runs (bad-luck protection), and
   certain after 14 dry waves; never two in a row. A player who has never met one gets one in waves 6-9 (R.spG). The kind is one not
   met yet if there is one, and never the same kind twice running. Never in the Daily Rift or Boss Rush.
   G.sx: {dry, n: surprises met, k: {id: times met}, last: id} */
const SP_IDS=Object.keys(SURP),SP_DRY=14;
let stillNow=false;
/* Still Wave: once every enemy of the wave is out, the last one left thaws and moves even while you are fast, so a lone
   Warden frozen in a corner with its shield toward you can never stall the wave (1.2.10) */
function stillThaw(){let last=null,n=0;for(const e of E)if(!e.dead&&EN[e.type]){if(++n>1)return;last=e}
  if(!last||last.thaw)return;last.thaw=1;RING.push({x:last.x,y:last.y,r0:last.r,r1:last.r*2.6,t:0,life:.35,col:'#9fd8ff',w:4});sparks(last.x,last.y,'#e6fbff',8,200);txt(last.x,last.y-last.r-10,'THAWED','#9fd8ff',13,.8);sfx('fade',{vol:.5})}
/* Last Warden wavers (1.2.20): once a normal wave is fully out (budget spent, every elite in), a shielded Warden left as the wave's
   only enemy is worn out: its shield turns at LW_TURN of its speed (e.lone; it stays so for the rest of the wave), and a regenerating elite stops healing. The end of a
   wave can no longer become a long circling standoff; a quick flank lands the back hit. Never on boss waves. */
const LW_TURN=.4;
function loneWarden(){const v=WV;if(v.boss||v.spent<v.budget||(v.eliteDone&&v.eliteDone.some(d=>!d)))return;let last=null,n=0;for(const e of E)if(!e.dead&&EN[e.type]){if(++n>1)return;last=e}
  if(!last||last.lone||last.type!=='warden'||last.boss)return;last.lone=1;RING.push({x:last.x,y:last.y,r0:last.r,r1:last.r*2.4,t:0,life:.35,col:'#ffc46b',w:4});sparks(last.x+Math.cos(last.face)*last.r*1.2,last.y+Math.sin(last.face)*last.r*1.2,'#ffd9a0',8,200);txt(last.x,last.y-last.r-10,'WAVERING','#ffc46b',13,.8);sfx('shield',{vol:.4,pitch:.7});
  if(!G.hints.lw){G.hints.lw=1;toast(ico('shield')+' '+T('The last <b>Warden</b> of a wave is worn out: its shield turns slowly. Fly around it and hit it from behind.'),4200);save()}}
function ensureSurp(){if(!G.sx||typeof G.sx!=='object'||Array.isArray(G.sx))G.sx={};const x=G.sx;x.dry=Math.max(0,Math.floor(+x.dry||0));x.n=Math.max(0,Math.floor(+x.n||0));if(!x.k||typeof x.k!=='object'||Array.isArray(x.k))x.k={};if(typeof x.last!=='string')x.last=''}
const spOk=w=>!!R&&!R.daily&&!R.rush&&!climbRun()&&w>=6&&w%5!==0;
const surpChance=dry=>dry>=SP_DRY?1:.03+.012*dry;
function rollSurp(w){
  ensureSurp();
  R.spW=0;
  R.spK=null;
  if(!spOk(w)||R.spLast===w-1||R.lapW===w)return typeof trRoll==='function'?trRoll(w):null;/* lane T: no surprise, maybe a Trial */
  const x=G.sx;
  const hit=!x.n&&R.spG?w>=R.spG:rnd()<surpChance(x.dry);
  if(!hit){
    x.dry++;
    return typeof trRoll==='function'?trRoll(w):null
  }
  const un=SP_IDS.filter(k=>!x.k[k]&&k!==x.last),k=pick(un.length?un:SP_IDS.filter(k=>k!==x.last));
  R.spW=w;
  R.spK=k;
  return k
}
/* the wave's rules, before the arena is built */
function surpBegin(k,w){const v=WV,x=G.sx;v.sp=k;v.ev=null;v.rew=v.rew2=v.dk=null;v.eliteAt=[];v.eliteDone=[];v.guard=-1;v.golden=false;
  ensureSurp();x.n++;x.k[k]=(x.k[k]|0)+1;x.last=k;x.dry=0;R.spLast=w;R.spN=(R.spN|0)+1;
  if(k==='shower'){v.budget=Math.round(v.budget*.85);v.shT=1.6}
  else if(k==='still')v.budget=Math.round(v.budget*1.2);
  else if(k==='flow'){v.budget=Math.round(v.budget*1.3);v.fd=rnd()<.5?1:-1;v.next=.6}
  else if(k==='vault'){v.budget=v.spent=EN.totem.cost*3}}
/* the wave's arena, after the usual bumpers and hazards */
function surpArena(k,w){
  if(k==='bumps'){OBS.length=0;for(const y of [190,330,470])for(const x0 of [92,200,308]){const x=x0+rr(-12,12),yy=y+rr(-12,12);if(!hero||Math.hypot(hero.x-x,hero.y-yy)>hero.r+15+40)OBS.push({x,y:yy,r:15,t:0,hit:0,lh:-9})}}
  else if(k==='vault'){OBS.length=0;const C={x:AW/2,y:AH*.44};let a0=rnd()*TAU;
    for(let tr=0;tr<12;tr++){let near=false;for(let i=0;i<3;i++){const a=a0+i*TAU/3;if(Math.hypot(C.x+Math.cos(a)*120-hero.x,C.y+Math.sin(a)*150-hero.y)<110)near=true}if(!near)break;a0+=TAU/12}
    for(let i=0;i<3;i++){const a=a0+i*TAU/3,e=mkEnemy('totem',C.x+Math.cos(a)*120,C.y+Math.sin(a)*150,false,.15+i*.25);e.vault=1;e.hp=e.maxHp=e.maxHp*1.3;e.cd=rr(2.4,3.2)+i*.5;e.xp*=2;
      PK.push({t:'chest',x:clamp(C.x+Math.cos(a)*172,34,AW-34),y:clamp(C.y+Math.sin(a)*222,70,AH-70),vx:0,vy:0,v:1,age:0,pull:false,dead:false,lock:e})}}}
function surpBanner(k,w){const s=SURP[k],rw=s.rw?DOOR_REW[s.rw]:null;
  {const n=parseInt(s.col.slice(1),16);flash((n>>16&255)+','+(n>>8&255)+','+(n&255),.16)}shake(5);haptic(40);
  RING.push({x:AW/2,y:AH*.36,r0:20,r1:AW*.62,t:0,life:.6,col:s.col,w:8});
  return{t:0,life:3.4,tag:T('SURPRISE WAVE')+' · '+T('WAVE {0}',w),txt:T(s.n),sub:T(s.d),sub2:rw?T('Reward: {0}',T(rw.n)):T('Reward: 3 chests'),col:s.col}}
/* per frame while a surprise wave is on */
function updSurp(dt){const v=WV;if(v.phase!=='fight')return;
  if(v.sp==='shower'){v.shT-=dt;if(v.shT<=0){v.shT=rr(.75,1.25)*(v.w<12?1.15:1);const n=1+(rnd()<.35?1:0);
    for(let i=0;i<n;i++){const live=E.filter(e=>!e.dead&&e.spawnT<=0&&!e.boss),tg=live.length&&rnd()<.55?pick(live):null;
      const x=clamp(tg?tg.x+rr(-26,26):rr(50,AW-50),40,AW-40),y=clamp(tg?tg.y+rr(-26,26):rr(90,AH-90),50,AH-50);
      MRK.push({k:2,x,y,r:48,t:-i*.25,life:1.2,sx:x+rr(-90,90),sy:-50})}}}}
/* Storm Front: from Pressure 15 (never on boss waves, never in Boss Rush) a marked stone falls where you are every few seconds.
   Be gone or be fast when it lands; it smashes enemies too. Faster as Pressure climbs (4.6 s at 15, 2.6 s at 20). */
function updFront(dt){const v=WV;if(v.frT==null)v.frT=2.5;v.frT-=dt;if(v.frT>0)return;
  v.frT=Math.max(2.6,4.6-.4*(prLv()-PR_FRONT))*rr(.9,1.1);
  const x=clamp(hero.x+rr(-16,16),40,AW-40),y=clamp(hero.y+rr(-16,16),50,AH-50);
  MRK.push({k:2,x,y,r:44,t:0,life:1.3,sx:x+rr(-90,90),sy:-50,fr:1});R.frN=(R.frN|0)+1;sfx('ventWarn',{vol:.45})}
function stoneBurst(m){
  RING.push({x:m.x,y:m.y,r0:6,r1:m.r*1.15,t:0,life:.32,col:'#ffcf3f',w:7});burst(m.x,m.y,'#ffe7a8',14,320);shatter(m.x,m.y,'#c9b48c',6,260);
  for(let i=0;i<E.length;i++){const e=E[i];if(e.dead||e.spawnT>0)continue;const q=Math.hypot(e.x-m.x,e.y-m.y);if(q<m.r+e.r*.5){dmgEnemy(e,e.boss?S.power*1.5:S.power*2.2+e.maxHp*.35,false,null,'stone');if(!e.boss&&!e.dead){const k=220/e.mass;e.kx+=(e.x-m.x)/(q||1)*k;e.ky+=(e.y-m.y)/(q||1)*k}}}
  if(WV&&WV.phase==='fight'&&!hero.blaze&&Math.hypot(hero.x-m.x,hero.y-m.y)<m.r*.85+hero.r*.3)hurt(1,m.x,m.y,m.fr?'front':'stone');
  sfx('explode',{size:.7,vol:.6});shake(3.5)}
/* The Current: trains of small kinds come out of one side and drift across; whatever reaches the far side is gone */
function spawnFlow(v){const n=ri(4,7),t=v.w>=5&&rnd()<.2?'bomber':rnd()<.35?'runner':'mite',cost=enCost(t,v.w),m=Math.max(1,Math.min(n,Math.ceil((v.budget-v.spent)/cost)));
  const x=v.fd>0?26:AW-26;let y=rr(110,AH-150);for(let k=0;k<6&&Math.abs(y-hero.y)<50;k++)y=rr(110,AH-150);
  for(let i=0;i<m;i++){const e=mkEnemy(t,x,y,false,i*.28);e.flow=v.fd}
  v.spent+=m*cost;v.next=v.t+rr(.7,1.3);sfx('spawn',{vol:.45,pitch:1.2})}

/* ---------- input ---------- */
function aimVec(a){let dx=a.sx-a.x,dy=a.sy-a.y;if(G.set.aim==='push'){dx=-dx;dy=-dy}const L=Math.hypot(dx,dy);if(L<14)return null;return{dx:dx/L,dy:dy/L,pow:clamp((L-8)/PULL,.15,1)}}
cv.addEventListener('pointerdown',e=>{unlockAudio();if(state!=='play'||aim)return;if(killcam>0&&WV&&WV.phase!=='fight'){killcam=0;kcZ=null}aim={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY};
  if(hero.focus>.05){sfx('focusIn',{vol:.45});mus('setSlowmo',true)}try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(aim&&e.pointerId===aim.id){aim.x=e.clientX;aim.y=e.clientY}});
function endAim(e,cancel){if(!aim||e.pointerId!==aim.id)return;const a=aim;aim=null;mus('setSlowmo',false);if(cancel||state!=='play')return;const v=aimVec(a);if(v)flick(v.dx,v.dy,v.pow)}
cv.addEventListener('pointerup',e=>endAim(e,false));
/* Taut slingshot (1.2.32): the moment the pull reaches full power it clicks with a light buzz (once per aim; it re-arms below 90%).
   A full-power release then launches harder: a deep boom, a ring and a small kick. Feel only: speed, damage and rnd() are untouched. */
let tautN=0,fullN=0;
function pullTaut(){const v=aimVec(aim);if(v&&v.pow>=1&&hero.charges>=1){if(!aim.taut){aim.taut=1;tautN++;sfx('pullMax',{vol:.8});haptic(10)}}else if(aim.taut&&(!v||v.pow<.9))aim.taut=0}
function fullRelease(dx,dy){fullN++;sfx('fullPull',{vol:.9});
  RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:hero.r+46,t:0,life:.26,col:heroCol(),w:4});RING.push({x:hero.x-dx*12,y:hero.y-dy*12,r0:hero.r*.5,r1:hero.r+20,t:0,life:.16,col:'#ffffff',w:2});
  shake(2.2)}
cv.addEventListener('pointercancel',e=>endAim(e,true));

function flick(dx,dy,pow){
  if(state!=='play'||!hero)return false;
  if(hero.charges<1){
    const wait=(1-hero.chargeT)/Math.max(.01,S.regen);
    if(wait<.35){
      hero.buf={dx,dy,pow,t:gT+.35};
      return false
    }
    sfx('empty');
    hero.emptyT=.5;
    txt(hero.x,hero.y-28,'NO CHARGE','#ff6b8a',12,.7);
    return false
  }
  hero.buf=null;
  const fb=R.stormT<=0&&hero.charges>=S.charges&&lv('fblast')>0,fbX=hero.x,fbY=hero.y;
  if(R.stormT<=0)hero.charges--;
  const was=hero.blaze,sp=S.vmax*(.38+.62*pow);
  {
    const s0=Math.hypot(hero.vx,hero.vy),th=S.vmax*S.blazeFrac;
    if(was&&R.stormT<=0&&s0<th*1.45&&R.chain>=1){
      R.perfects=(R.perfects||0)+1;
      G.tot.perfects=(G.tot.perfects||0)+1;
      R.pw=(R.pw|0)+1;
      if(R.pw>(R.perfW|0))R.perfW=R.pw;
      hero.chargeT+=.2;
      if(hero.chargeT>=1){
        hero.chargeT-=1;
        hero.charges=Math.min(S.charges,hero.charges+1)
      }
      gainStorm(3);
      txt(hero.x,hero.y-30,'PERFECT!','#ffffff',15,.6);
      RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:hero.r+34,t:0,life:.22,col:'#ffffff',w:3});
      sfx('parry',{pitch:1.5,vol:.6});
      haptic(30)
    }
  }
  {
    const s0=Math.hypot(hero.vx,hero.vy);
    hero.revF=was&&s0>30&&(hero.vx*dx+hero.vy*dy)/s0<NS_REV?1:0;
    hero.ft=gT;
    hero.dh=hero.dist;
    hero.wallT=-9;
    hero.ns={}
  }/* Named Shots: a fresh set of stamps for every flick */
  hero.vx=dx*sp;
  hero.vy=dy*sp;
  hero.bounces=0;hero.bk=0;
  hero.blaze=true;
  hero.fGain=0;
  hero.ovr=pow>=.9&&lv('overchg')>0;
  hero.lx=hero.x;
  hero.ly=hero.y;
  hero.boomed=false;
  if(!was){
    R.chain=0;
    R.kc=0;
    R.holeK=0;
    R.fB=0;
    R.fR=0;
    R.fS=0
  }else R.fR=(R.fR|0)+1;
  const tl=lv('twin');
  if(tl){
    const n=(tl>=2?2:1)+(lv('constel')?1:0);
    let offs;
    if(n===1){
      R.twinSide=-R.twinSide;
      offs=[R.twinSide]
    }else offs=n===2?[-1,1]:[-1,1,2];
    const base=Math.atan2(dy,dx);
    const live=COM.filter(c=>c.ghost&&!c.fg&&!c.dead).length;
    for(const o of offs.slice(0,Math.max(0,6-live))){
      const a=base+o*.24;
      const g=mkComet(hero.x,hero.y,true);
      g.vx=Math.cos(a)*sp;
      g.vy=Math.sin(a)*sp;
      g.blaze=true;
      g.dmgMul=[0,.6,.8,1][tl]
    }
  }
  if(hero.splN>0){
    hero.splN--;
    const base=Math.atan2(dy,dx),live=COM.filter(c=>c.ghost&&!c.fg&&!c.dead).length;
    for(const o of [-1,1].slice(0,Math.max(0,6-live))){
      const a=base+o*SPL_A;
      const g=mkComet(hero.x,hero.y,true);
      g.vx=Math.cos(a)*sp;
      g.vy=Math.sin(a)*sp;
      g.blaze=true;
      g.dmgMul=SPL_DMG;
      g.spl=1
    }
    RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:hero.r+28,t:0,life:.2,col:SPL_COL,w:3});
    if(!hero.splN)txt(hero.x,hero.y-30,'SPLIT OVER','#d6fff8',11,.7)
  }
  if(lv('echo')&&COM.filter(c=>c.ghost&&!c.fg&&!c.dead).length<6){
    const g=mkComet(hero.x,hero.y,true);
    g.vx=-dx*sp;
    g.vy=-dy*sp;
    g.blaze=true;
    g.dmgMul=.7
  }
  sfx('flick',{size:pow});
  {const hm=pow>=1?30:pow>.6?24:12;haptic(FSH.claim('heftHap',hero,hm)||hm)}
  FSH.emit('heft','fly',hero,0);
  if(pow>=1)fullRelease(dx,dy);
  if(fb)fullBlast(fbX,fbY);
  burst(hero.x,hero.y,heroCol(),8,160);
  if(!G.hints.flick){
    G.hints.flick=1;
    save()
  }
  return true;
}

/* ---------- comets ---------- */
function updComet(c,dt){
  if(c.cq>0)c.cq=Math.max(0,c.cq-dt/.11);/* the contact squash (drawing only, squash.js) */
  const sp0=Math.hypot(c.vx,c.vy),n=clamp(Math.ceil(sp0*dt/5),1,16),h=dt/n;
  for(let i=0;i<n;i++){
    c.x+=c.vx*h;
    c.y+=c.vy*h;
    if(c.blaze)c.dist+=sp0*h;
    let wall=0;
    const trO=c.x<c.r||c.x>AW-c.r||c.y<c.r||c.y>AH-c.r,trT=trO&&(trEC&&trEC(c)||FSH.claim('cWall',c));/* lane T: a Trial may take over this bounce; 'cWall': a land (works.js drain) */
    if(trT){}
    else if(c.x<c.r){
      c.x=c.r;
      c.vx=Math.abs(c.vx);
      wall=1
    }else if(c.x>AW-c.r){
      c.x=AW-c.r;
      c.vx=-Math.abs(c.vx);
      wall=2
    }
    if(trT){}
    else if(c.y<c.r){
      c.y=c.r;
      c.vy=Math.abs(c.vy);
      wall=3
    }else if(c.y>AH-c.r){
      c.y=AH-c.r;
      c.vy=-Math.abs(c.vy);
      wall=4
    }
    if(wall)onWall(c,wall);
    if(OBS.length)bumpers(c);
    if(BLK.length)blocks(c);
    if(HAZ.length)portals(c);
    collide(c);
    if(R.core&&!c.ghost)coreHit(c);
    if(ocCell&&!c.ghost)ocTouch(c);
    if(lsCell&&!c.ghost)lsTouch(c);
    if(splCell&&!c.ghost)splTouch(c);
  }
  const f=Math.exp(-S.drag*dt*(HAZ.length&&inIce(c)?.3:1));
  c.vx*=f;
  c.vy*=f;
  let sp=Math.hypot(c.vx,c.vy);
  if(sp<90){
    const g=Math.exp(-2.5*dt);
    c.vx*=g;
    c.vy*=g;
    sp*=g
  }
  if(sp<6&&!(c.pullT>gT)){
    c.vx=c.vy=0;
    sp=0
  }
  const was=c.blaze;
  c.blaze=sp>S.vmax*S.blazeFrac;
  if(sp>30)c.face=Math.atan2(c.vy,c.vx);
  if(c.ghost){
    c.life-=dt;
    if(c.life<=0)c.blaze=false
  }
  if(was&&!c.blaze){if(!c.ghost&&tryBoom(c))c.blaze=true;else onLand(c)}
  if(c.blaze&&!c.ghost&&lv('fire')&&c.dist-c.lastFire>16){
    c.lastFire=c.dist;
    addFire(c.x,c.y,false)
  }
  if(c.blaze&&!c.ghost&&rnd()<dt*30){
    const sk=skinOf();
    if(sk&&sk.pt&&PT.length<PTMAX)PT.push({x:c.x+rr(-c.r,c.r)*.6,y:c.y+rr(-c.r,c.r)*.6,vx:-c.vx*.08+rr(-30,30),vy:-c.vy*.08+rr(-30,30),life:.45,max:.45,col:sk.col==='rainbow'?pick(STORMC):sk.pt,sz:rr(1.5,3),k:1,drag:3})
  }
  c.trail.push(c.x,c.y);
  if(c.trail.length>(c.blaze?36:16))c.trail.splice(0,c.trail.length>(c.blaze?36:16)+2?4:2);
}
const WHIT=[];
function onWall(c,side){
  FSH.emit('contact',c,side===1?1:side===2?-1:0,side===3?1:side===4?-1:0,-Math.abs(side<3?c.vx:c.vy));
  c.vx*=S.rest;c.vy*=S.rest;
  if(!c.blaze)return;
  c.bounces++;c.bk=1;/* Bank First: this flight has banked off a rail */
  if(!c.ghost){
    c.wallT=gT;R.bounces++;G.tot.bounces++;R.fB=(R.fB|0)+1;if(WHIT.length<12)WHIT.push({side,p:side<3?c.y:c.x,t:0,col:heroCol()});
    sfx('bounce',{pitch:.9+Math.min(c.bounces,8)*.07,vol:.7});shake(2);FSH.emit('heft','wall',c,2);/* hero weight (heft.js): feel only */
    bounceFx(c);
  }
  sparks(c.x,c.y,c.ghost?'#a0c8ff':heroCol(),6,220);
}
function bounceOff(c,ex,ey,nx,ny,rr2,keep){
  const vn=c.vx*nx+c.vy*ny;if(vn<0){FSH.emit('contact',c,nx,ny,vn);c.vx-=2*vn*nx;c.vy-=2*vn*ny}
  c.vx*=keep;c.vy*=keep;c.x=ex+nx*(c.r+rr2+.5);c.y=ey+ny*(c.r+rr2+.5);
}
function collide(c){
  for(let i=0;i<E.length;i++){
    const e=E[i];
  if(e.dead||e.spawnT>0||e.eth)continue;
    if(e.crys)collideCrys(c,e);
    const dx=c.x-e.x,dy=c.y-e.y,rs=c.r+e.r;
    if(dx>rs||dx<-rs||dy>rs||dy<-rs||dx*dx+dy*dy>=rs*rs)continue;
    const dd=Math.sqrt(dx*dx+dy*dy)||.01,nx=dx/dd,ny=dy/dd;
    if(c.blaze){
      if(wT-(e.lh[c.id]||-9)<.1)continue;
      e.lh[c.id]=wT;
    cometHit(c,e,nx,ny);
    }else if(!c.ghost){
      const push=(rs-dd)*.5;
    c.x+=nx*push;
    c.y+=ny*push;
    if(!e.boss){
      e.x-=nx*push;
      e.y-=ny*push
    }
      if(e.type==='leech'&&e.stun<=0&&e.frz<=0&&hero.inv<=0&&R.stormT<=0){
      if(hero.charges>0){
        hero.charges--;
        hero.chargeT=0;
        hero.emptyT=.5;
        txt(hero.x,hero.y-28,'CHARGE DRAINED','#ff3fa4',13,.8);
        sfx('drain');
        haptic(25)
      }
      burst(e.x,e.y,e.col,10,200);
      killEnemy(e,null,'self');
      continue
    }
      if(e.dmg>0&&e.stun<=0&&e.frz<=0&&hero.inv<=0&&wT>(e.grace||0)){
        if(e.type==='bomber')killEnemy(e,null,'self');
        else hurt(e.boss?2:1,e.x,e.y,'touch:'+e.type);
      }
    }
  }
}
function collideCrys(c,e){
  const R0=e.r+34;
  for(const k of e.crys){const a=e.spin+k.a,x=e.x+Math.cos(a)*R0,y=e.y+Math.sin(a)*R0,dx=c.x-x,dy=c.y-y,rs=c.r+15;
    if(dx*dx+dy*dy<rs*rs){const dd=Math.hypot(dx,dy)||1,nx=dx/dd,ny=dy/dd;bounceOff(c,x,y,nx,ny,15,.92);
      if(c.blaze&&gT-k.lh>.1){k.lh=gT;sfx('shield',{vol:.5});sparks(x+nx*15,y+ny*15,'#bff9ff',6,240)}}}
}
function cometHit(c,e,nx,ny){
  const sp=Math.hypot(c.vx,c.vy),uh=c.dist-(c.dh||0);
  c.dh=c.dist;
  if(e.type==='warden'){
    const ia=Math.atan2(c.y-e.y,c.x-e.x);
    if(Math.abs(angDiff(ia,e.face))<1.05){
      bounceOff(c,e.x,e.y,nx,ny,e.r,.85);
      sfx('shield',{vol:.6});
      sparks(e.x+Math.cos(e.face)*e.r,e.y+Math.sin(e.face)*e.r,'#cfe0ff',8,260);
      txt(e.x,e.y-e.r-6,'BLOCK','#cfe0ff',11,.5);
      e.kx-=nx*120/e.mass;
      e.ky-=ny*120/e.mass;
      return
    }
    if((e.stun>0||e.frz>0||(stillNow&&!e.thaw))&&Math.abs(angDiff(ia,e.face))>1.9)txt(e.x,e.y-e.r-6,'OPEN!','#9fd8ff',12,.55)
  }
  let d=S.power*(.55+.45*Math.min(1,sp/S.vmax));
  if(R.stormT>0)d*=1.5;
  if(e.boss){
    gainStorm(.5);
    if(c.bounces>0){
      d*=1+.2*Math.min(c.bounces,5);
      if(c.bounces>=2&&!c.ghost)txt(e.x,e.y-e.r-18,'BANK SHOT!','#ffd25a',14,.7)
    }
  }
  d*=1+Math.min(c.bounces,8)*S.ricochet;
  if(c.bounces>0)d*=S.bankMul;
  if(bankF())d*=c.bk?BKF_HI:BKF_LO;/* 2.0 P5 Bank First omen (flag bankf): x.5 before a rail bank this flight, x1.1 after */
  d*=1+Math.min(R.chain,60)*S.momentum;
  d*=c.dmgMul;
  if(!c.ghost&&hero.ovr)d*=1.5;
  if(e.boss&&e.inh>(e.inhX||0))d*=1.5;/* breath: the last e.inhX s of a longer PULL do not count x1.5 (the old 2.5/3 s window) */
  if(e.boss&&v2r('open')&&typeof opMul==='function')d*=opMul(c,e);/* 2.0 P9 Open Moment (open.js): closed x0.8, open x1.5 */
  if(e.slowT>0)d*=1+.1*lv('frost');
  if(e.frz>0)d*=1.5;
  const spk=e.spk&&hero.blaze&&!R.fS;
  let crit=rnd()<S.crit;
  if(spk)crit=true;
  if(crit){
    d*=S.critx;
    R.crits++;
    if(!e.flood)G.tot.crits++/* 2.0q: Flood crits do not feed lifetime stats (meta missions) */
  }
  if(!c.bk&&!c.ghost)bkfHint(c,e);
  const killed=dmgEnemy(e,d,crit,c,c.ghost?'ghost':'hit');
  e.grace=wT+.5;
  if(spk)sparkHit(e);
  if(killed&&c===hero)namedShot(c,e,uh);
  if((e.type==='thorn'||hasA(e,'spiked'))&&!killed&&!c.ghost){hurt(1,e.x,e.y,e.type==='thorn'?'thorn':'spiked')}
  if(!killed){
    const pl=lv('phase'),pf=pl&&lv('pierce')?PIERCE_ADD:0;
    if(pl&&!e.boss&&rnd()<.2*pl+pf){
      c.vx*=.95;
      c.vy*=.95;
      sparks(e.x,e.y,'#d9c8ff',5,200);
      if(pf)pierceHit(c,e)
    }
    else bounceOff(c,e.x,e.y,nx,ny,e.r,e.boss?.8:.74);
    if(!e.boss){
      const k=320/e.mass*trKB;/* lane T: a Trial's knockback (row.kb), 1 otherwise */
      e.kx-=nx*k;
      e.ky-=ny*k
    }
    const so={vol:.75,pitch:.85+rnd()*.3};
    FSH.emit('mat',e,so);
    sfx('hit',so);
    hitstop=Math.max(hitstop,e.boss?.02:.016);
  }else{
    c.vx*=.965;
    c.vy*=.965
  }
  onHitFx(c,e,d,crit,killed);
  if(crit)sfx('crit',{vol:.6});
  shake(killed?(e.r>14?4:1.5):2.5);
  FSH.emit('heft',killed?'kill':'hit',c,killed?(e.r>14?4:1.5):2.5);
}
function onHitFx(c,e,d,crit,killed){
  const al=lv('arc');
  if(al){const st=lv('storm');zap(e,1+Math.floor(al/2)+(st?3:0),d*(.3+.08*al)*(st?1+Math.min(R.chain,50)*.02:1))}
  if(!killed&&!e.dead){
    if(lv('frost'))e.slowT=2;
    if(lv('venom')){e.psn=3;e.psnS=Math.min(3,(e.psnS||0)+1)}
  }
}
function tryBoom(c){const bl=lv('boom');if(!bl||c.boomed||c.lx==null||state!=='play')return false;const dx=c.lx-c.x,dy=c.ly-c.y,d=Math.hypot(dx,dy);if(d<50)return false;
  c.boomed=true;hero.ovr=false;const sl=lv('slingshot'),sp=S.vmax*(sl?1.3:[0,.6,.8,1][bl]);c.vx=dx/d*sp;c.vy=dy/d*sp;c.bounces=0;c.bk=0;
  sfx('flick',{size:.6,pitch:1.3});RING.push({x:c.x,y:c.y,r0:c.r,r1:c.r+30,t:0,life:.25,col:'#9dff7a',w:3});txt(c.x,c.y-24,'SNAP','#9dff7a',13,.5);if(sl)gainCharge();return true}
function onLand(c){
  if(c.ghost){c.dead=true;burst(c.x,c.y,'#a0c8ff',6,120);return}
  hero.ovr=false;
  if(lv('gravity')){RING.push({x:c.x,y:c.y,r0:150,r1:c.r,t:0,life:.3,col:'#c9a7ff',w:4});for(const e of E){if(e.dead||e.spawnT>0||e.boss)continue;const q=Math.hypot(e.x-c.x,e.y-c.y);if(q<150&&q>1){e.kx-=(e.x-c.x)/q*260/e.mass;e.ky-=(e.y-c.y)/q*260/e.mass;e.stun=Math.max(e.stun,1)}}}
  for(const e of E){if(e.dead||e.spawnT>0||e.boss)continue;const q=Math.hypot(e.x-c.x,e.y-c.y);if(q<c.r+e.r+42){const a=Math.atan2(e.y-c.y,e.x-c.x);e.kx+=Math.cos(a)*200/e.mass;e.ky+=Math.sin(a)*200/e.mass}}
  RING.push({x:c.x,y:c.y,r0:c.r,r1:c.r+40,t:0,life:.25,col:'#ffffff',w:2});
  FSH.emit('heft','land',c,0);
  if(lv('shock'))shockAt(c.x,c.y,c.r);
  endChain();
}
/* the Impact Wave: a ring of 60+12*level px that deals (60+20*level)% damage, stuns, pushes back (Glacier freezes). Used on landing and by Full Blast */
function shockAt(x,y,r0,col){const sl=lv('shock');if(!sl)return 0;const r=60+12*sl,gl=lv('glacier');let n=0;RING.push({x,y,r0,r1:r,t:0,life:.35,col:col||(gl?'#bff4ff':'#ffd8a0'),w:7});sfx('shockwave',{vol:.6});
    for(const e of E){if(e.dead||e.spawnT>0)continue;if(Math.hypot(e.x-x,e.y-y)<r+e.r){n++;dmgEnemy(e,S.power*(.6+.2*sl),false,null,'shock');if(!e.dead){e.stun=Math.max(e.stun,.6);if(gl&&!e.boss)e.frz=2;if(!e.boss){const a=Math.atan2(e.y-y,e.x-x);e.kx+=Math.cos(a)*240/e.mass;e.ky+=Math.sin(a)*240/e.mass}}}}
  return n}
/* Full Blast (1.2.58): Capacitor + Impact Wave. A flick made while every charge is full (not during STORM) fires the Impact Wave
   at the launch point, with a gold ring and FULL BLAST. No rnd() of its own; it gives a reason to wait for a full set before a big flick */
let fbN=0;
function fullBlast(x,y){fbN++;R.fbN=(R.fbN|0)+1;const n=shockAt(x,y,hero.r,FB_COL);RING.push({x,y,r0:hero.r,r1:hero.r+24,t:0,life:.22,col:'#ffffff',w:3});txt(x,y-44,T('FULL BLAST'),FB_COL,15,.9);sfx('charge',{vol:.5,pitch:.7});shake(3);haptic(20);return n}
const FB_COL='#ffe066';
/* 2.0 P5 Bank First (flag bankf, an omen; depth.js OMENS): every comet hit (the hero comet and its ghost comets, each with its own
   banks, Jinx's mirrors included; bosses too, times Open Moment) deals x.5 until that comet has banked off a rail (onWall) this
   flight and x1.1 after; bumpers and pierces do not count. A new flight (bk=0): the flick, a Boomerang return, Titan's slam
   relaunch, a reused Jinx mirror (super.js). Once banked, the hero comet's outline is BKF_W u in the hero colour (render.js
   drawComets, bkfW). The first unbanked hero hit ever stamps BANK IT! above the toy hit (G.hints.bankIt). The Arc ability's on-hit
   zaps are a share of the hit's damage d (onHitFx), so they carry the same x.5 / x1.1, as they already carry Pinball's bankMul;
   STORM, the Supers' own damage, towers, explosions, other zaps and every other kind of damage are unchanged. No rnd() */
const BKF_LO=.5,BKF_HI=1.1,BKF_W=3.5;
const bankF=()=>om('bankf')&&!!OMEN.bankf;
const bkfW=c=>c===hero&&c.bk&&c.blaze&&bankF()?BKF_W:0;
function bkfHint(c,e){if(!bankF()||(G.hints&&G.hints.bankIt)||!R||state!=='play')return;G.hints.bankIt=1;save();const col=heroCol();
  txt(e.x,e.y-e.r-30,'BANK IT!',col,16,1.1);/* above the toy hit, a line over BANK SHOT! (r+18) */RING.push({x:c.x,y:c.y,r0:c.r,r1:c.r+26,t:0,life:.26,col,w:3});sfx('bounce',{pitch:1.3,vol:.6});haptic(12)}
/* Named Shots (1.2.34): a kill by the hero comet earns a stamp when it is made in style: OFF THE WALL (within NS_WALL s of a wall
   bounce), LONG SHOT (NS_LONG px or more flown without touching an enemy), POINT BLANK (within NS_PB s of the release) or REVERSAL
   (a re-flick that turns more than 150 degrees, then kills). One kind at most once per flick, one stamp per kill; each has its own
   sound. Feel only for now: no STORM, XP or gold (a +2 STORM version raised the prog bot 14% over 32 runs, cycle 35, while
   the owner finds the game too easy). No rnd() draws, so waves play out the same */
const NS_WALL=.3,NS_LONG=460,NS_PB=.15,NS_REV=-.866;let nsN=0;const NSC={wall:0,long:0,blank:0,rev:0};
const NSHOT={rev:['REVERSAL','#c9a7ff','parry',.9],blank:['POINT BLANK','#ff8a5c','crit',1.35],wall:['OFF THE WALL','#7fe0ff','bounce',1.6],long:['LONG SHOT','#ffd25a','spark',.8]};
function namedShot(c,e,uh){if(!R||state!=='play')return null;const ns=c.ns||(c.ns={});let k=null;
  if(c.revF&&!ns.rev)k='rev';else if(gT-(c.ft==null?-9:c.ft)<NS_PB&&!ns.blank)k='blank';else if(gT-(c.wallT==null?-9:c.wallT)<NS_WALL&&!ns.wall)k='wall';else if(uh>=NS_LONG&&!ns.long)k='long';
  if(!k)return null;ns[k]=1;nsN++;NSC[k]++;R.nsN=(R.nsN|0)+1;const q=NSHOT[k];
  txt(e.x,e.y-e.r-22,q[0],q[1],15,.9);RING.push({x:e.x,y:e.y,r0:e.r,r1:e.r+28,t:0,life:.24,col:q[1],w:3});
  sfx(q[2],{pitch:q[3],vol:.6});sfx('tally',{pitch:1.5,vol:.5});haptic(15);return k}
function endChain(){
  const n=R.chain;
  if(n>=5){const bonus=Math.floor(Math.pow(n,1.3)*.18*S.gold);R.gold+=bonus;G.tot.gold+=bonus}
  if(n>=3||(R.fS&&n>=1))flightTally(n,R.fB|0,R.fR|0,R.fS);
  if(n>G.bestChain)G.bestChain=n;
  mbest('chain',n);
  R.chain=0;R.kc=0;R.holeK=0;R.fS=0;
}
/* Flight Tally: when a flight of 3+ kills ends, its total counts up in steps (kills, then x banks, then x re-flicks), each step a
   note higher, and lands on the total. It pays XP and STORM charge at once; the count is only a picture (0.8 s, drawn under the
   chain counter, never in the way of the next flick) */
const TSTEP=.15;
function flightTally(n,b,r,sp){const bm=1+.15*Math.min(b,8),rm=1+.2*Math.min(r,5),tot=Math.round(n*bm*rm*(sp?2:1)),xp=Math.max(1,Math.round(tot*.12*S.xp));
  const steps=[{v:n,l:T('KILLS')}];if(b)steps.push({v:n*bm,l:T('BANKS ×{0}',bm.toFixed(2).replace(/0$/,''))});if(r)steps.push({v:n*bm*rm,l:T('RE-FLICKS ×{0}',rm.toFixed(1))});if(sp)steps.push({v:tot,l:T('SPARK ×2'),spk:1});
  chainPop={t:0,n,tot,xp,steps,si:-1,done:false,spk:sp?1:0,life:Math.max(.8,steps.length*TSTEP+(sp?.65:.35))};
  gainXp(xp);gainStorm(tot*.1)}
function updTally(rdt){const c=chainPop;if(!c)return;c.t+=rdt;const i=Math.min(c.steps.length-1,Math.floor(c.t/TSTEP));
  if(i>c.si&&!c.done){c.si=i;sfx('tally',{pitch:Math.pow(2,i*3/12),vol:.7});if(c.steps[i].spk){sfx('spark',{vol:.55,pitch:1.26});shake(3)}}
  if(!c.done&&c.t>=c.steps.length*TSTEP){c.done=true;sfx('tallyEnd',{size:Math.min(1,c.tot/40),pitch:Math.pow(2,c.steps.length*3/12)});shake(Math.min(6,1+c.tot/12));if(c.tot>=25)haptic(25)}
  if(c.t>c.life)chainPop=null}
/* Spark Target (1.2.3): from wave 3, one enemy at a time carries the Spark (four gold pointers and a gold star over it). Hit it
   with a fast comet and the whole flight is sparked: that hit is a sure crit, +STORM, and the Flight Tally doubles, kills made
   before the hit included (Peglin's crit peg). One Spark per flight. It moves to another enemy after each use, when its carrier
   dies, or after 12 s. Never on a boss. Picked without rnd(), so the wave and the Daily Rift play out the same */
/* Overclock Cell (1.2.14): once per wave from wave 4 (never boss waves, Victory Lap, surprise waves, the Daily Rift or Boss Rush), when
   about a third of the wave is out, a cell drops at the spot farthest from the comet. A fast comet that flies through it refills every
   charge and recharges 3x faster for OC_T s. It fades after OC_LIFE s or when the wave clears. Kept outside R (not saved); dropping it draws no
   rnd(), so waves play out the same */
const OC_W=4,OC_T=6,OC_LIFE=9,OC_R=15,OC_COL='#c8ff3c';let ocCell=null;
const ocOk=()=>!!R&&!!WV&&!R.daily&&!R.rush&&!WV.boss&&!WV.lap&&!WV.sp&&WV.w>=OC_W;
function updOc(dt){if(hero.ocT>0){hero.ocT-=dt;if(hero.ocT<=0){hero.ocT=0;sfx('focusOut',{vol:.3});txt(hero.x,hero.y-28,'OVERCLOCK OVER','#e8ffc0',11,.7)}}
  const v=WV;if(ocCell){ocCell.t+=dt;if(ocCell.t>OC_LIFE||v.phase!=='fight'){ocCell=null}return}
  if(v.ocDone||v.phase!=='fight'||!ocOk()||v.spent<v.budget*.3)return;
  v.ocDone=1;const P=[[.22,.26],[.78,.26],[.5,.4],[.22,.56],[.78,.56]];let bx=AW/2,by=AH*.4,bd=-1;
  for(const q of P){const x=clamp(q[0]*AW,50,AW-50),y=clamp(q[1]*AH,80,AH-120),d=(x-hero.x)**2+(y-hero.y)**2;if(d>bd){bd=d;bx=x;by=y}}
  ocCell={x:bx,y:by,t:0,dn:-9};RING.push({x:bx,y:by,r0:6,r1:50,t:0,life:.4,col:OC_COL,w:4});RING.push({x:bx,y:by,r0:40,r1:8,t:-.1,life:.3,col:'#ffffff',w:2});sfx('tick',{vol:.45,pitch:1.3});
  if(!G.hints.oc){G.hints.oc=1;toast(ico('bolt')+' '+T('Fly through the <b>Overclock Cell</b> at speed: every charge refills and recharges 3x faster for {0} s.',OC_T),4200);save()}}
function ocTouch(c){const k=ocCell;if(k.t<.3)return;const dx=c.x-k.x,dy=c.y-k.y,rs=c.r+OC_R;if(dx*dx+dy*dy>=rs*rs)return;
  if(!c.blaze){if(gT-k.dn>.8){k.dn=gT;txt(k.x,k.y-28,'TOO SLOW','#cfe0ff',13,.8)}return}
  ocCell=null;hero.ocT=OC_T;hero.charges=S.charges;hero.chargeT=0;R.ocN=(R.ocN|0)+1;
  hitstop=Math.max(hitstop,.07);shake(6);haptic(40);sfx('charge',{vol:.8});sfx('spark',{vol:.6});gainStorm(3);
  RING.push({x:k.x,y:k.y,r0:OC_R,r1:OC_R+60,t:0,life:.4,col:OC_COL,w:5});RING.push({x:k.x,y:k.y,r0:OC_R*.5,r1:OC_R+30,t:-.08,life:.35,col:'#ffffff',w:3});
  sparks(k.x,k.y,OC_COL,18,360);burst(k.x,k.y,OC_COL,12,260);txt(k.x,k.y-OC_R-30,'OVERCLOCK!',OC_COL,17,.9);updHUD(true)}
/* Lodestone (1.2.16): once per wave from wave 6, in the same waves as the Overclock Cell (never boss waves, Victory Lap, surprise waves,
   the Daily Rift or Boss Rush), when about 60% of the wave is out, a lodestone drops at the spot farthest from the comet (never on an
   untaken Overclock Cell). Since 1.2.18 only in even waves: odd waves from 7 drop a Splitter instead. A fast comet that flies through it opens it for LS_T s: every enemy within LS_RAD except bosses is dragged
   toward it (heavy ones less), so the wave piles up for one flick through the pile. It fades after LS_LIFE s or at the clear. Kept
   outside R (not saved); dropping it draws no rnd(), so waves play out the same */
const LS_W=6,LS_T=3.5,LS_LIFE=9,LS_R=15,LS_RAD=210,LS_PULL=1500,LS_COL='#c9a7ff';let lsCell=null,lsOpen=null;
const lsOk=()=>ocOk()&&WV.w>=LS_W&&WV.w%2===0;
function updLs(dt){const v=WV;
  if(lsOpen){const o=lsOpen;o.t+=dt;if(o.t>=LS_T||!v||v.phase!=='fight')lsOpen=null;
    else for(const e of E){if(e.dead||e.spawnT>0||e.boss)continue;const dx=o.x-e.x,dy=o.y-e.y,q=Math.hypot(dx,dy);if(q<LS_RAD&&q>16){const f=LS_PULL*dt*(.45+.55*(1-q/LS_RAD))/e.mass;e.kx+=dx/q*f;e.ky+=dy/q*f}}}
  if(lsCell){lsCell.t+=dt;if(lsCell.t>LS_LIFE||v.phase!=='fight')lsCell=null;return}
  if(v.lsDone||v.phase!=='fight'||!lsOk()||v.spent<v.budget*.6)return;
  v.lsDone=1;const P=[[.22,.26],[.78,.26],[.5,.4],[.22,.56],[.78,.56]];let bx=AW/2,by=AH*.4,bd=-1;
  for(const q of P){const x=clamp(q[0]*AW,50,AW-50),y=clamp(q[1]*AH,80,AH-120);if(ocCell&&Math.hypot(x-ocCell.x,y-ocCell.y)<60)continue;const d=(x-hero.x)**2+(y-hero.y)**2;if(d>bd){bd=d;bx=x;by=y}}
  lsCell={x:bx,y:by,t:0,dn:-9};RING.push({x:bx,y:by,r0:6,r1:50,t:0,life:.4,col:LS_COL,w:4});RING.push({x:bx,y:by,r0:40,r1:8,t:-.1,life:.3,col:'#ffffff',w:2});sfx('tick',{vol:.45,pitch:.8});
  if(!G.hints.ls){G.hints.ls=1;toast(ico('magnet')+' '+T('Fly through the <b>Lodestone</b> at speed: for {0} s it drags nearby enemies into a pile. Then flick through the pile.',LS_T),4200);save()}}
function lsTouch(c){const k=lsCell;if(k.t<.3)return;const dx=c.x-k.x,dy=c.y-k.y,rs=c.r+LS_R;if(dx*dx+dy*dy>=rs*rs)return;
  if(!c.blaze){if(gT-k.dn>.8){k.dn=gT;txt(k.x,k.y-28,'TOO SLOW','#cfe0ff',13,.8)}return}
  lsCell=null;lsOpen={x:k.x,y:k.y,t:0};R.lsN=(R.lsN|0)+1;
  hitstop=Math.max(hitstop,.06);shake(5);haptic(35);sfx('inhale',{vol:.7});sfx('spark',{vol:.5});gainStorm(2);
  RING.push({x:k.x,y:k.y,r0:LS_RAD,r1:LS_R,t:0,life:.45,col:LS_COL,w:4});RING.push({x:k.x,y:k.y,r0:LS_R*.5,r1:LS_R+40,t:-.05,life:.3,col:'#ffffff',w:3});
  sparks(k.x,k.y,LS_COL,16,320);txt(k.x,k.y-LS_R-30,'LODESTONE!',LS_COL,17,.9)}
/* Splitter (1.2.18): in the waves that skip the Lodestone (odd waves from 7, same rules as the Overclock Cell: never boss waves, Victory
   Lap, surprise waves, the Daily Rift or Boss Rush), when about 45% of the wave is out a Splitter prism drops at the spot farthest from
   the comet (never on a waiting Overclock Cell). A fast comet that flies through it splits its next SPL_N flicks: each also fires two
   ghost comets fanned out at SPL_A rad (SPL_DMG damage, the usual cap of 6 ghosts). It fades after SPL_LIFE s or at the clear. Kept
   outside R (hero.splN lives on the comet, not saved); dropping it draws no rnd(), so waves play out the same */
const SPL_W=7,SPL_N=3,SPL_A=.26,SPL_DMG=.6,SPL_LIFE=9,SPL_R=15,SPL_COL='#5fe3d0';let splCell=null;
const splOk=()=>ocOk()&&WV.w>=SPL_W&&WV.w%2===1;
function updSpl(dt){const v=WV;
  if(splCell){splCell.t+=dt;if(splCell.t>SPL_LIFE||v.phase!=='fight')splCell=null;return}
  if(v.splDone||v.phase!=='fight'||!splOk()||v.spent<v.budget*.45)return;
  v.splDone=1;const P=[[.22,.26],[.78,.26],[.5,.4],[.22,.56],[.78,.56]];let bx=AW/2,by=AH*.4,bd=-1;
  for(const q of P){const x=clamp(q[0]*AW,50,AW-50),y=clamp(q[1]*AH,80,AH-120);if(ocCell&&Math.hypot(x-ocCell.x,y-ocCell.y)<60)continue;const d=(x-hero.x)**2+(y-hero.y)**2;if(d>bd){bd=d;bx=x;by=y}}
  splCell={x:bx,y:by,t:0,dn:-9};RING.push({x:bx,y:by,r0:6,r1:50,t:0,life:.4,col:SPL_COL,w:4});RING.push({x:bx,y:by,r0:40,r1:8,t:-.1,life:.3,col:'#ffffff',w:2});sfx('tick',{vol:.45,pitch:1.2});
  if(!G.hints.spl){G.hints.spl=1;toast(ico('twin')+' '+T('Fly through the <b>Splitter</b> at speed: your next {0} flicks each fire two extra comets.',SPL_N),4200);save()}}
function splTouch(c){const k=splCell;if(k.t<.3)return;const dx=c.x-k.x,dy=c.y-k.y,rs=c.r+SPL_R;if(dx*dx+dy*dy>=rs*rs)return;
  if(!c.blaze){if(gT-k.dn>.8){k.dn=gT;txt(k.x,k.y-28,'TOO SLOW','#cfe0ff',13,.8)}return}
  splCell=null;hero.splN=SPL_N;R.splN=(R.splN|0)+1;
  hitstop=Math.max(hitstop,.06);shake(5);haptic(35);sfx('spark',{vol:.7,pitch:1.3});sfx('charge',{vol:.5,pitch:1.4});gainStorm(2);
  RING.push({x:k.x,y:k.y,r0:SPL_R,r1:SPL_R+60,t:0,life:.4,col:SPL_COL,w:5});RING.push({x:k.x,y:k.y,r0:SPL_R*.5,r1:SPL_R+30,t:-.08,life:.35,col:'#ffffff',w:3});
  sparks(k.x,k.y,SPL_COL,16,340);burst(k.x,k.y,SPL_COL,10,240);txt(k.x,k.y-SPL_R-30,'SPLITTER!',SPL_COL,17,.9);updHUD(true)}
let spkCd=1.5;
function updSpark(dt){
  if(!WV||WV.phase!=='fight'||R.wave<3)return;
  for(const e of E)if(e.spk&&!e.dead){e.spkT=(e.spkT||0)+dt;if(e.spkT>12&&!hero.blaze){e.spk=0;spkCd=.4}return}
  if(hero.blaze&&R.fS)return;
  if((spkCd-=dt)>0)return;
  const cand=[];for(const e of E)if(!e.dead&&e.spawnT<=0&&!e.boss&&!e.eth&&!e.spk0&&e.x>30&&e.x<AW-30&&e.y>70&&e.y<AH-90&&Math.hypot(e.x-hero.x,e.y-hero.y)>110)cand.push(e);
  if(!cand.length)return;
  R.spkN=(R.spkN|0)+1;const e=cand[(R.spkN*7+R.wave)%cand.length];e.spk=1;e.spk0=1;e.spkT=0;spkCd=.6;
  RING.push({x:e.x,y:e.y,r0:e.r+26,r1:e.r+6,t:0,life:.3,col:'#ffcf3f',w:3});sfx('tick',{vol:.4,pitch:1.6});
  if(!G.hints.spark){G.hints.spark=1;toast(ico('star')+' '+T('Hit the gold <b>Spark</b> during a flick to double that flick\'s tally'),3600);save()}}
function sparkHit(e){e.spk=0;R.fS=1;R.sparks=(R.sparks|0)+1;spkCd=1.2;
  hitstop=Math.max(hitstop,.06);shake(5);haptic(30);sfx('spark',{vol:.8});gainStorm(4);
  RING.push({x:e.x,y:e.y,r0:e.r,r1:e.r+56,t:0,life:.35,col:'#ffcf3f',w:5});sparks(e.x,e.y,'#ffcf3f',16,320);
  txt(e.x,e.y-e.r-38,'SPARK!','#ffcf3f',17,.8)}
function gainStorm(v){
  if(!R||R.stormT>0||R.storm>=100)return;
  R.storm=Math.min(100,R.storm+v*(WV&&WV.ev==='static'?3:1)*(lv('thunder')?1.6:1));
  if(R.storm>=100){
    if(supRow()){supReadyCue();stormUI();return}/* 2.0 lane S: a hero's Super is ready: its name over the comet; super.js gives the one first-time toast */
    sfx('legend',{vol:.7});
    txt(hero.x,hero.y-30,'STORM READY','#ffe95c',15,1.2);
    if(!G.hints.storm)toast(ico('bolt')+' '+(COARSE?T('<b>STORM ready!</b> Tap the STORM button'):T('<b>STORM ready!</b> Press Space or click STORM')),3000)
  }
  stormUI()
}
function activateStorm(){
  if(v2r('super')&&FSH.claim('super'))return;
  if(!R||state!=='play'||!WV||WV.phase!=='fight'||R.storm<100||R.stormT>0)return;
  R.storm=0;
  R.stormT=R.stormMax=lv('thunder')?9:6;
  hero.charges=S.charges;
  sfx('reward');
  sfx('waveStart');
  flash('255,236,150',.35);
  shake(10);
  haptic(60);
  banner={t:0,txt:'STORM!',sub:T('Free flicks · unstoppable · +50% damage'),col:'#ffe95c'};
  RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:220,t:0,life:.5,col:'#ffe95c',w:8});
  for(const e of E){
    if(e.dead||e.spawnT>0)continue;
    if(Math.hypot(e.x-hero.x,e.y-hero.y)<220){
      dmgEnemy(e,S.power*2,false,null,'storm');
      if(!e.dead&&!e.boss){
        const a=Math.atan2(e.y-hero.y,e.x-hero.x);
        e.kx+=Math.cos(a)*420/e.mass;
        e.ky+=Math.sin(a)*420/e.mass
      }
    }
  }
  mus('setIntensity',1);
  stormUI();
  if(!G.hints.storm){
    G.hints.storm=1;
    save()
  }
}
let stormKey='';
function stormUI(){
  const b=$('stormBtn'),bar=$('stormBar');
  if(!b||!R)return;
  const fight=!!(WV&&WV.phase==='fight'),k=(fight?'f':'i')+(R.stormT>0?'A'+Math.ceil(R.stormT):R.storm>=100?'R':'F'+Math.floor(R.storm/2))+(v2r('super')?R.hero:'');
  if(k===stormKey)return;
  stormKey=k;
  supLabel(b);/* 2.0 lane S: the button names the hero's Super (STORM in the Daily Rift, Boss Rush and 1.2.60 pages) */
  bar.firstChild.style.width=(R.stormT>0?R.stormT/(R.stormMax||6)*100:R.storm).toFixed(1)+'%';
  bar.classList.toggle('full',R.storm>=100||R.stormT>0);
  b.hidden=!(R.storm>=100&&R.stormT<=0&&state==='play'&&fight);
  b.classList.toggle('left',G.set.storm==='L')
}
function gainCharge(){if(hero.charges<S.charges){hero.charges++;hero.chargeT=0;sfx('charge',{vol:.5});txt(hero.x,hero.y-24,'+CHARGE','#ffe95c',11,.6)}}

/* ---------- damage ---------- */
function dmgEnemy(e,amt,crit,c,src){
  if(e.dead)return true;
  if(e.eth)return false;
  if(e.shield>0&&amt>0){
    e.shield=0;
    e.flash=1;
    RING.push({x:e.x,y:e.y,r0:e.r+4,r1:e.r+30,t:0,life:.3,col:'#8fd8ff',w:4});
    sfx('shieldBreak');
    txt(e.x,e.y-e.r-14,'SHIELD BROKEN','#8fd8ff',12,.7);
    return false
  }
  if(e.wardT>wT&&amt>0){
    amt*=.35;
    if(gT-(e.wfx||0)>.3){
      e.wfx=gT;
      sparks(e.x,e.y,'#b9c8ff',3,150);
      if(c)txt(e.x,e.y-e.r-6,'WARDED','#b9c8ff',10,.45)
    }
  }
  const eff=Math.min(amt,Math.max(0,e.hp)),sk=src||'hit';
  R.dmgDealt+=eff;
  const db=R.dmgBy||(R.dmgBy={});
  db[sk]=(db[sk]||0)+eff;
  {
    const iw=lv('icewalk');
    if(iw&&HAZ.length&&inIce(e)){
      amt*=1+.3*iw;
      e.slowT=Math.max(e.slowT,1)
    }
  }
  e.hp-=amt;
  e.flash=1;
  e.lht=wT;e.lsk=sk;/* e.lsk: the last damage's source (lane T kinds: POCKETS counts only the player's knocks) */
  if(amt>=S.power*.3){e.sq=1;e.sqn=v2('squash');e.sqa=c&&c.x!=null?Math.atan2(e.y-c.y,e.x-c.x):sqB?Math.atan2(e.y-sqB.y,e.x-sqB.x):null}/* e.sqa: the hit squash's line (drawing only, squash.js) */
  if(crit&&!e.boss&&!e.flood&&lv('midas')&&rnd()<.4)drop('gold',e.x,e.y,Math.max(1,(1+WV.w*.1)*S.gold*.5));
  if(G.set.nums&&amt>=.5)num(e.x,e.y-e.r,amt,crit);
  if(e.hp>0&&!e.boss){
    const rl=lv('reaper');
    if(rl&&c&&e.hp<e.maxHp*(.1+.05*rl)){
      e.hp=0;
      txt(e.x,e.y-e.r-12,'REAP','#c9a7ff',12,.6)
    }
    else if(lv('plague')&&e.psn>0&&e.hp<e.maxHp*.3)e.hp=0
  }
  if(e.hp<=0){
    killEnemy(e,c,src);
    return true
  }
  return false;
}
/* Echoes (1.2.28): the faint copy that rises where an enemy fell */
function spawnEcho(e){const m=mkEnemy('mite',e.x,e.y,false,0);m.echo=1;m.spawnT=.45;m.r=Math.max(9,Math.min(14,e.r*.7));m.hp=m.maxHp=Math.max(1,e.maxHp*.35);m.xp=e.xp*.3;m.gold=0;m.col='#8fe3ff';m.spd*=.9;R.echoN=(R.echoN|0)+1;sfx('echoRise',{vol:.7,pitch:.9+.25*(R.echoN*.618%1)});
  RING.push({x:e.x,y:e.y,r0:4,r1:m.r*2.2,t:0,life:.45,col:'#8fe3ff',w:2});if(R.echoN===1&&!G.hints.echo){G.hints.echo=1;txt(e.x,e.y-20,'ECHO','#8fe3ff',13,.9)}return m}
function killEnemy(e,c,src){
  if(e.dead)return;
  e.dead=true;
  if(FSH.claim('killFx',e,src,c))return;/* 2.0q: a Flood enemy's kill pays score only (flood.js) */
  FSH.emit('kill',e,src,c);
  const self=src==='self';
  if(e.boss){
    bossDeath(e);
    return
  }
  if(!FSH.claim('killPose',e,c))pop(e.x,e.y,e.r);
  lastKX=e.x;
  lastKY=e.y;
  if(!self){
    R.kills++;
    G.tot.kills++;
    if(hero.blaze){
      R.chain++;
      if(R.chain>R.bestChain)R.bestChain=R.chain;
      chainHit(R.chain);
      if(hero.charges<S.charges&&(hero.fGain||0)<.8){
        const g2=Math.min(S.killCharge,.8-(hero.fGain||0));
        hero.fGain=(hero.fGain||0)+g2;
        hero.chargeT+=g2;
        if(hero.chargeT>=1){
          hero.chargeT-=1;
          hero.charges++;
          sfx('charge',{vol:.35})
        }
      }
      const kl=lv('kcharge');
      if(kl){
        R.kc++;
        if(R.kc>=[0,7,5,3][kl]){
          R.kc=0;
          gainCharge()
        }
      }
      const hl=lv('hole');
      if(hl){
        R.holeK++;
        if(R.holeK>=(lv('horizon')?3:[0,10,7,5][hl])){
          R.holeK=0;
          HOLE.push({x:e.x,y:e.y,t:0,life:1.6,r:110,dps:S.power*(.8+.2*hl),tick:0})
        }
      }
    }
    const mult=1+Math.min(R.chain,100)*.03;
    gainStorm(1.1+Math.min(R.chain,30)*.05+(e.elite?10:0));
    if(R.cards.light)gainStorm(2);
    dropXp(e.x,e.y,e.xp*S.xp*(1+Math.min(R.chain,60)*.015));
    let g=e.gold*S.gold*(1+Math.min(R.chain,100)*.02)*.5;
    if(g>=1){
      const n=Math.min(8,Math.ceil(g/3));
      for(let i=0;i<n;i++)drop('gold',e.x,e.y,g/n)
    }else if(rnd()<g)drop('gold',e.x,e.y,1);
    if(R.hp<S.maxHp&&rnd()<(.006+S.luck*.0003)*(thinM()?.5:1)/(1+.08*prLv()))drop('heart',e.x,e.y,1);
    const sl=lv('star');
    if(sl&&rnd()<.01*sl*(1+Math.min(S.luck,60)*.008)*(lv('sstar')?STAR_X:1))drop('star',e.x,e.y,1);
    if(e.elite&&!e.guard){
      drop('chest',e.x,e.y,1);
      sfx('chest')
    }
    if(e.elite&&!(WV&&WV.guard2>=0&&e.guard&&!e.xp))coreDrop(e.x,e.y);
    const si=lv('siphon');
    if(si){
      R.siphonK++;
      if(R.siphonK>=[0,45,35,25][si]*(thinM()?2:1)){
        R.siphonK=0;
        if(R.hp<S.maxHp){
          R.hp++;
          sfx('heal');
          txt(hero.x,hero.y-26,'+1 HP','#ff7aa0',14,.8);
          updHUD(true)
        }
      }
    }
    if(lv('backlash')&&lv('aegis')&&!R.aegis)R.aegisT+=1;/* Backlash: every kill brings the bubble back 1 s sooner */
    if(c){
      const n=lv('shards');
      if(n&&(!c.ghost||lv('constel')))spawnShards(e.x,e.y,c.ghost?2:n+1)
    }
    if(e.type==='golden'){
      txt(e.x,e.y-16,'CAUGHT!','#ffd25a',18,1.1);
      sfx('reward',{vol:.7});
      burst(e.x,e.y,'#ffd700',30,380)
    }
  }
  if(e.type==='bomber')explode(e.x,e.y,72,S.power*2.2+e.maxHp*.6,'bomb',self);
  if(e.type==='bastion'){
    RING.push({x:e.x,y:e.y,r0:e.dr||78,r1:(e.dr||78)+26,t:0,life:.35,col:e.col,w:5});
    txt(e.x,e.y-e.r-14,'DOME DOWN','#b9c8ff',13,.8);
    for(const o of E)if(o.wardT>wT)o.wardT=0
  }
  if(hasA(e,'volatile'))explode(e.x,e.y,95,S.power*2+e.maxHp*.2,'bomb',true);
  else if(WV&&WV.ev==='blast'&&e.type!=='bomber'&&e.type!=='golden'){
    R.blastN=(R.blastN|0)+1;
    explode(e.x,e.y,BLAST_R,S.power*.9+e.maxHp*.2,'blast',true)
  }
  if(WV&&WV.ev==='echo'&&!e.echo&&!e.guard&&e.type!=='golden'&&e.type!=='bomber'&&!(e.type==='mite'&&e.xp<=.5)&&!(e.type==='crawler'&&e.ld)&&E.filter(o=>o.echo&&!o.dead).length<ECHO_MAX)spawnEcho(e);
  if(hasA(e,'brood'))for(let i=0;i<4;i++){
    const a2=i*TAU/4+rnd();
    const m=mkEnemy('mite',e.x+Math.cos(a2)*10,e.y+Math.sin(a2)*10,false,0);
    m.spawnT=0;
    m.kx=Math.cos(a2)*240;
    m.ky=Math.sin(a2)*240;
    m.xp=.5;
    m.gold=.08
  }
  if(e.elite&&!self&&lv('bloodm')&&R.hp<S.maxHp){
    R.hp++;
    txt(hero.x,hero.y-26,'+1 HP','#ff7aa0',14,.8);
    updHUD(true)
  }
  if(e.type==='splitter'){for(let i=0;i<3;i++){
    const a=i*TAU/3+rnd();
    const m=mkEnemy('mite',e.x+Math.cos(a)*8,e.y+Math.sin(a)*8,false,0);
    m.spawnT=0;
    m.kx=Math.cos(a)*220;
    m.ky=Math.sin(a)*220;
    m.xp=.5;
    m.gold=.08;
    m.hp=m.maxHp=m.maxHp*.7
  }}
  if(lv('plague')&&e.psn>0)for(const o of E)if(!o.dead&&o!==e&&Math.hypot(o.x-e.x,o.y-e.y)<80){
    o.psn=3;
    o.psnS=Math.min(3,(o.psnS||0)+1)
  }
  burst(e.x,e.y,e.col,e.r>14?14:7,e.r>14?340:250);
  shatter(e.x,e.y,e.col,e.r>14?10:5,e.r>14?300:220);
  if(e.r>14||e.elite){
    RING.push({x:e.x,y:e.y,r0:e.r*.5,r1:e.r*2.6,t:0,life:.35,col:e.col,w:5});
    const so={size:e.elite?1:.6};
    FSH.emit('mat',e,so);
    sfx('bigkill',so);
    hitstop=Math.max(hitstop,e.elite?.07:.035);
    shake(e.elite?9:4)
  }
  else{
    const so={combo:R.chain,vol:.75};
    FSH.emit('mat',e,so);
    sfx('kill',so)
  }
}
function bossDeath(e){
  /* Twin Finale: the first of two bosses falls; the fight goes on against the other */
  if(WV.twin){
    const o=WV.twin.find(b=>b!==e&&!b.dead);
    if(o){
      R.bosses++;
      G.tot.bosses++;
      WV.boss0=o;
      if(!FSH.claim('bossFx',e,1)){/* 2.0: lane B's Collapse replaces the FX half (1 = the first of a Twin Finale) */
      killcam=.6;
      hitstop=.1;
      shake(16);
      flash('255,255,255',.4);
      sfx('bossDie');
      burst(e.x,e.y,e.col,40,420);
    for(let i=0;i<3;i++)RING.push({x:e.x,y:e.y,r0:e.r*.4,r1:e.r*(2+i*1.2),t:-i*.12,life:.6,col:i%2?'#ffffff':e.col,w:7});
      }
    const g=e.gold*S.gold;
      for(let i=0;i<10;i++)drop('gold',e.x,e.y,g/10);
      dropXp(e.x,e.y,e.xp*S.xp);
      txt(e.x,e.y-e.r-10,'ONE DOWN','#ffd25a',20,1.3);
      mbest('boss',1);
      return
    }
  }
  R.bosses++;
  G.tot.bosses++;
  WV.bossDead=true;
  lightOut();
  const fx=!FSH.claim('bossFx',e,0);/* 2.0: lane B's Collapse replaces the FX half; the rules half below is untouched */
  if(fx){
  killcam=1.3;
  hitstop=.16;
  shake(26);
  flash('255,255,255',.75);
  sfx('bossDie');
  haptic(70);
  burst(e.x,e.y,e.col,60,520);
  burst(e.x,e.y,'#ffffff',30,380);
  for(let i=0;i<4;i++)RING.push({x:e.x,y:e.y,r0:e.r*.4,r1:e.r*(2+i*1.2),t:-i*.12,life:.6,col:i%2?'#ffffff':e.col,w:8});
  }
  const g=e.gold*S.gold;
  for(let i=0;i<14;i++)drop('gold',e.x,e.y,g/14);
  dropXp(e.x,e.y,e.xp*S.xp);
  if(!(R.rush&&R.wave>=40))drop('chest',e.x,e.y,1);
  if(!R.rushDone&&!(R.rush&&R.wave>=40))coreDrop(e.x,e.y+40);
  for(const o of E)if(!o.dead&&!o.boss){
    o.dead=true;
    if(fx)burst(o.x,o.y,o.col,8,200);
    dropXp(o.x,o.y,o.xp*S.xp*.5)
  }
  BUL.length=0;
  LAS.length=0;
  MRK.length=0;
  if(!R.rush&&!climbRun()&&R.wave>=30&&!R.endless&&!R.won)R.won=true;
  if(R.rush){if(R.wave>=40)R.rushDone=true;else R.pendLv+=2}
  if(om('heirloom')&&!R.heirB)R.heirB=1;/* Heirloom: the first boss gives no relic */
  else if(!R.rushDone&&Object.keys(CARDS).some(id=>CARDS[id].k==='r'&&!R.cards[id]))R.pendRelic=1;
  if(lv('bloodm')){
    R.hp=Math.min(S.maxHp,R.hp+3);
    updHUD(true)
  }
  mbest('boss',1);
}
let sqB=null;/* explode's centre while its damage loop runs (squash.js draws the hit squash along it) */
function explode(x,y,r,dmg,src,hostile){
  const bl=src==='blast',top=bl&&!casD;let quiet=bl&&gT-blastFx<.06,cd=0;if(bl&&!quiet)blastFx=gT;
  /* Chain Reaction cascade (1.2.24): the blasts of one cascade all go off in the same tick (each kill calls explode again);
     their rings and sounds are staggered 55 ms apart so the chain reads and sounds like a chain. Damage, reach and timing stay the same. */
  if(bl){if(top){casN=0;casX=x;casY=y;casQuiet=quiet}casN++;cd=Math.min(casN-1,CAS_MAXQ)*CAS_STEP;if(!top){quiet=true;if(!casQuiet&&casN<=CAS_MAXQ+1)CASQ.push({t:cd,p:1+Math.min(casN-1,CAS_MAXQ)*.06})}}
  RING.push({x,y,r0:4,r1:r,t:-cd,life:.32,col:src==='bomb'?'#ffd23c':bl?'#ffa53c':'#ff9a3c',w:bl?4+Math.min(casN-1,8)*.35:6});
  burst(x,y,'#ffb347',bl?7:12,bl?240:300);
  if(bl)casD++;
  const sb0=sqB;sqB={x,y};/* the blast centre, for the hit squash's line (drawing only) */
  try{for(let i=0;i<E.length;i++){const e=E[i];if(e.dead||e.spawnT>0)continue;const dd=Math.hypot(e.x-x,e.y-y);if(dd<r+e.r){dmgEnemy(e,dmg*(e.boss?.5:1),false,null,src);if(!e.boss&&!e.dead){const k=200/e.mass;e.kx+=(e.x-x)/(dd||1)*k;e.ky+=(e.y-y)/(dd||1)*k}}}}finally{sqB=sb0;if(bl)casD--}
  if(top&&casN>=3)casEnd(casN);
  if(hostile&&!hero.blaze&&!hero.wbz&&Math.hypot(hero.x-x,hero.y-y)<r*.85+hero.r)hurt(1,x,y,bl?'blast':'bomb');
  if(src==='det'&&lv('inferno'))addFire(x,y,true);
  if(!quiet){sfx('explode',{size:Math.min(1,r/90),vol:bl?.55:.75});shake(bl?2.5:r/14)}
}
let blastFx=-9,casD=0,casN=0,casX=0,casY=0,casQuiet=false;
const CASQ=[],CAS_STEP=.055,CAS_MAXQ=10;
/* the end of a cascade of 3 or more blasts: CASCADE xN where it started; 6+ also gets a short hit-stop, flash and shake */
function casEnd(n){R.casMax=Math.max(R.casMax|0,n);const big=n>=6;
  /* its own line, centred just under the chain callout's line (NICE!, ON FIRE...), so the two never overlap; placed after txt() because txt nudges labels up past fresh damage numbers */const cy=((R.chain>=3&&hero&&hero.blaze)||chainPop?AH*.29:AH*.22)+(WV&&WV.boss0&&!WV.boss0.dead?16:0);
  txt(AW/2,cy+46,T('CASCADE ×{0}',n),big?'#ffcf3f':'#ffa53c',15+Math.min(n,12)*.6,1.1+Math.min(n,12)*.04);{const o=TX[TX.length-1];o.x=AW/2;o.y=cy+46;o.vy=-10}
  if(big){hitstop=Math.max(hitstop,.06);flash('255,138,30',.1);shake(4+Math.min(n,12)*.5);haptic(30)}
  /* 1.2.25: beating the saved cascade record (3+) mid-run says NEW BEST under the count, once a run; the record itself is kept at the end of the run */
  const rc=(G.rec&&G.rec.cas)|0;if(!R.rush&&!R.casRec&&rc>=3&&n>rc){R.casRec=1;txt(AW/2,cy+68,T('NEW BEST'),'#fff3c4',13,1.4);{const o=TX[TX.length-1];o.x=AW/2;o.y=cy+68;o.vy=-10}sfx('legend',{vol:.5})}}
function casTick(dt){for(const q of CASQ){q.t-=dt;if(q.t<=0)sfx('explode',{size:.5,vol:.42,pitch:q.p})}filterInPlace(CASQ,q=>q.t>0)}
function zap(from,n,dmg,src){
  const seen=new Set([from]);let cur=from;
  for(let k=0;k<n;k++){let best=null,bd=130*130;for(const e of E){if(e.dead||e.spawnT>0||e.eth||seen.has(e))continue;const q=d2(e,cur);if(q<bd){bd=q;best=e}}
    if(!best)break;seen.add(best);BOLT.push({ax:cur.x,ay:cur.y,bx:best.x,by:best.y,t:0,life:.16});
    const bx=best;dmgEnemy(bx,dmg,false,null,src||'arc');cur=bx}
  if(seen.size>1)sfx('zap',{vol:.45});
}
const HURTLOG={};
const hitN=()=>!WV?1:R&&R.rush?(WV.w>=40?2:1):WV.w>=40?3:WV.w>=25?2:1;
/* Piercer fusion (Phase Core + Ricochet, 1.2.48): Phase Core pierces PIERCE_ADD more often, and each pierce counts as a bounce
   for Ricochet (c.bounces, capped at 8 in the damage sum as before). A lavender ring and a bounce note one step up the ladder;
   PIERCE at most every 0.25 s. No rnd() draws beyond the pierce roll Phase Core already makes. */
const PIERCE_ADD=.2;
function pierceHit(c,e){c.bounces++;R.pcN=(R.pcN|0)+1;RING.push({x:e.x,y:e.y,r0:e.r*.6,r1:e.r+18,t:0,life:.22,col:'#d9c8ff',w:3});
  sfx('bounce',{pitch:.9+Math.min(c.bounces,8)*.07,vol:c.ghost?.3:.5});
  if(!c.ghost&&gT-(R.pcT==null?-9:R.pcT)>=.25){R.pcT=gT;txt(e.x,e.y-e.r-10,'PIERCE','#d9c8ff',12,.55)}}
/* Backlash fusion (Aegis + Siphon): the breaking bubble bursts around the hero */
function backlashBurst(){const r=130,x=hero.x,y=hero.y;RING.push({x,y,r0:hero.r,r1:r,t:0,life:.45,col:'#ffc96b',w:8});RING.push({x,y,r0:hero.r,r1:r*.6,t:0,life:.3,col:'#fff1cf',w:4});sparks(x,y,'#ffc96b',14,260);sfx('shockwave',{vol:.75});shake(7);txt(x,y-46,'BACKLASH','#ffc96b',15,.9);R.blN=(R.blN|0)+1;
  for(const e of E){if(e.dead||e.spawnT>0)continue;if(Math.hypot(e.x-x,e.y-y)<r+e.r){dmgEnemy(e,S.power*2.5,false,null,'backlash');if(!e.dead){e.stun=Math.max(e.stun,e.boss?.4:1.2);if(!e.boss){const a=Math.atan2(e.y-y,e.x-x);e.kx+=Math.cos(a)*300/e.mass;e.ky+=Math.sin(a)*300/e.mass}}}}}
function hurt(n,x,y,src){
  if(state!=='play'||hero.inv>0||R.stormT>0)return;
  if(R.aegis){
    R.aegis=false;
    R.aegisT=0;
    hero.inv=.7;
    sfx('shield');
    RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:70,t:0,life:.4,col:'#7ff6ff',w:5});
    txt(hero.x,hero.y-28,'BLOCKED','#7ff6ff',14,.8);
    if(lv('backlash'))backlashBurst();
    updHUD(true);
    return
  }
  if(hr(8)&&WV&&WV.w>=21&&!hero.blaze&&n<2)n=2;/* Heat 8 Hard Hits: hits while slow cost 2 hearts from wave 21 */
  R.hp-=n;
  R.hitWave=true;
  R.hitN=(R.hitN|0)+n;
  if(R.contract&&R.contract.w===R.wave){
    R.contract=null;
    if(G.run)G.run.contract=null;
    txt(hero.x,hero.y-46,'CONTRACT LOST','#ff6b8a',14,1.2)
  }
  hero.inv=S.inv;
  HURTLOG[src||'?']=(HURTLOG[src||'?']||0)+n;
  R.lastHit=src||'?';
  const a=Math.atan2(hero.y-y,hero.x-x);
  hero.vx+=Math.cos(a)*230;
  hero.vy+=Math.sin(a)*230;
  flash('255,61,74',.42);
  shake(12);
  hitstop=.09;
  sfx('hurt');
  haptic(40);
  for(const e of E){
    if(e.dead||e.boss)continue;
    const q=Math.hypot(e.x-hero.x,e.y-hero.y);
    if(q<110){
      const b=Math.atan2(e.y-hero.y,e.x-hero.x);
      e.kx+=Math.cos(b)*380/e.mass;
      e.ky+=Math.sin(b)*380/e.mass;
      e.stun=Math.max(e.stun,.35)
    }
  }
  burst(hero.x,hero.y,'#ff4d6d',16,260);
  if(R.hp<=0&&(G.tot.ends|0)===0&&R.wave<=2&&!R.daily&&!R.rush&&!R.saved1){
    R.saved1=1;
    R.hp=1;
    hero.inv=2.5;
    txt(hero.x,hero.y-34,'CLOSE CALL','#ffffff',18,1.4);
    RING.push({x:hero.x,y:hero.y,r0:10,r1:140,t:0,life:.5,col:'#ffffff',w:6});
    toast(T('You are only hurt while <b>slow</b>. Flick again before you stop.'),3600,true)
  }
  if(R.hp<=0&&lv('phoenix')&&R.phx!==R.wave){
    R.phx=R.wave;
    R.hp=1;
    hero.inv=2;
    sfx('heal');
    txt(hero.x,hero.y-34,'LAST EMBER','#ffb347',20,1.3);
    RING.push({x:hero.x,y:hero.y,r0:10,r1:150,t:0,life:.5,col:'#ffb347',w:8});
    flash('255,162,26',.3)
  }
  if(R.hp<=0){
    if(wsR().revive&&!R.revived){
    R.revived=true;
    R.hp=Math.min(2,S.maxHp);
    hero.inv=2.2;
    sfx('heal');
    txt(hero.x,hero.y-34,'SECOND WIND','#9dff7a',20,1.4);
      RING.push({x:hero.x,y:hero.y,r0:10,r1:190,t:0,life:.5,col:'#9dff7a',w:9});
      for(const e of E)if(!e.dead&&Math.hypot(e.x-hero.x,e.y-hero.y)<190){
      dmgEnemy(e,S.power*4,false,null,'revive');
      if(!e.dead&&!e.boss){
        const b=Math.atan2(e.y-hero.y,e.x-hero.x);
        e.kx+=Math.cos(b)*500;
        e.ky+=Math.sin(b)*500
      }
    }
      BUL.length=0
  }
    else{
    R.hp=0;
    updHUD(true);
    gameOver();
    return
  }
  }
  updHUD(true);
}
function escapeE(e){e.dead=true;burst(e.x,e.y,'#ffd700',14,200);txt(e.x,e.y-14,'escaped…','#c8b070',11,.9)}

/* ---------- enemies ---------- */
function updEnemy(e,dt){
  if(e.spawnT>0){
    e.spawnT-=dt;
    return
  }
  e.t+=dt;
  e.life+=dt;
  if(e.flash>0)e.flash-=dt*7;
  if(e.sq>0){if(e.sqn)e.sqn=0;else e.sq=Math.max(0,e.sq-dt*(v2('squash')?4.5:7))}/* sqn: the contact frame shows the full squash */
  if(e.stun>0)e.stun-=dt;
  if(e.frz>0)e.frz-=dt;
  if(e.slowT>0)e.slowT-=dt;
  if(e.moonCD>0)e.moonCD-=dt;
  if(e.burn>0){
    e.burn-=dt;
    e.burnTick-=dt;
    if(e.burnTick<=0){
      e.burnTick=.25;
      dmgEnemy(e,e.burnDps*.25,false,null,'fire');
      if(rnd()<.6)PT.push({x:e.x+rr(-e.r,e.r)*.6,y:e.y,vx:rr(-20,20),vy:rr(-90,-40),life:.4,max:.4,col:'#ff9a3c',sz:3,k:1,drag:1})
    }
  }else e.burnDps=0;
  if(e.psn>0){
    e.psn-=dt;
    e.psnTick-=dt;
    if(e.psnTick<=0){
      e.psnTick=.33;
      dmgEnemy(e,e.psnS*S.power*.2*Math.max(1,lv('venom'))*.33,false,null,'psn')
    }
  }else e.psnS=0;
  if(e.dead)return;
  if(e.afx){
    if(hasA(e,'regen')&&!e.lone&&wT-(e.lht||0)>1.5&&e.hp<e.maxHp){
      e.hp=Math.min(e.maxHp,e.hp+e.maxHp*.06*dt);
      if(rnd()<dt*4)PT.push({x:e.x+rr(-e.r,e.r),y:e.y,vx:0,vy:-40,life:.4,max:.4,col:'#7dff8a',sz:2.5,k:1,drag:1})
    }
    if(e.bkT!=null&&e.stun<=0&&e.frz<=0){if(e.bkW>0){
      e.bkW-=dt;
      if(e.bkW<=0){
        burst(e.x,e.y,'#c58bff',12,220);
        e.x=e.bx;
        e.y=e.by;
        e.vx=e.vy=0;
        RING.push({x:e.x,y:e.y,r0:4,r1:e.r*2.4,t:0,life:.3,col:'#c58bff',w:4});
        sfx('blink',{vol:.6})
      }
    }
      else{
      e.bkT-=dt;
      if(e.bkT<=0){
        e.bkT=rr(3.5,5);
        const a2=rnd()*TAU,q=rr(110,170);
        e.bx=clamp(hero.x+Math.cos(a2)*q,30,AW-30);
        e.by=clamp(hero.y+Math.sin(a2)*q,30,AH-30);
        e.bkW=.75
      }
    }}
  }
  if(e.type==='phantom'){
    e.pt=(e.pt==null?rr(.5,2):e.pt)-dt;
    if(e.pt<=0){
      e.eth=!e.eth;
      e.pt=e.eth?1.3:2.3;
      sfx('fade',{vol:.4});
      if(!e.eth)sparks(e.x,e.y,'#cfe0ff',6,160)
    }
  }
  const sN=stillNow&&!e.thaw,frozen=e.stun>0||e.frz>0||sN,sm=(e.slowT>0?.6:1)*(frozen?0:1);
  if(e.flow){
    const k=Math.min(1,dt*5);
    if(!frozen){
      const sp=e.spd*.75+50;
      e.vx+=(e.flow*sp-e.vx)*k;
      e.vy+=(Math.sin(e.t*2+e.seed)*30-e.vy)*k
    }else{
      e.vx*=1-k;
      e.vy*=1-k
    }
    e.face=Math.atan2(e.vy,e.vx);
    e.x+=(e.vx+e.kx)*dt;
    e.y+=(e.vy+e.ky)*dt;
    const kd=Math.exp(-6*dt);
    e.kx*=kd;
    e.ky*=kd;
    if(OBS.length||BLK.length)obsPush(e);
    if(e.t>1&&(e.flow>0?e.x>AW-e.r-2:e.x<e.r+2)){
      e.dead=true;
      sparks(e.x,e.y,e.col,6,160);
      WV.esc=(WV.esc|0)+1;
      return
    }
    e.x=clamp(e.x,e.r,AW-e.r);
    e.y=clamp(e.y,e.r,AH-e.r);
    return
  }
  const dx=hero.x-e.x,dy=hero.y-e.y,dd=Math.hypot(dx,dy)||1,ux=dx/dd,uy=dy/dd;
  let tx=0,ty=0,spd=e.spd*sm*(HAZ.length&&inIce(e)?.65:1);
  switch(e.ai){
    case 'chase':
    tx=ux;
    ty=uy;
    break;
    case 'zig':{
    const s=Math.sin(e.t*7+e.seed)*.9;
    tx=ux-uy*s;
    ty=uy+ux*s;
    break
  }
    case 'kite':{
    const want=e.type==='shaman'?230:200,k=dd>want+25?1:dd<want-25?-1:0;
    tx=ux*k-uy*.55*e.dir;
    ty=uy*k+ux*.55*e.dir;
    if(rnd()<dt*.3)e.dir*=-1;
    if(e.chg>0){
      e.chg-=dt;
      spd=0
    }
      e.cd-=dt*sm*prA;
      if(e.type==='spitter'&&e.cd<=0&&dd<430){
      e.cd=rr(2.3,3.1);
      const lead=.25;
      shoot(e.x,e.y,Math.atan2(hero.y+hero.vy*lead*.2-e.y,hero.x+hero.vx*lead*.2-e.x),150,6);
      e.lsT=e.t;
      sfx('shot',{vol:.35})
    }
      if(e.type==='shaman'&&e.cd<=0){
      e.cd=rr(3,4);
      healPulse(e)
    }
      if(e.type==='seer'&&e.cd<=0&&dd<520){
      e.cd=rr(4,5.2);
      const sw=sweepOn();
      LAS.push({x:e.x,y:e.y,a:Math.atan2(dy,dx),len:900,warn:1.1,act:sw?SWEEP_ACT:.28,t:0,w:10,fired:false,src:e,sw});
      e.chg=1.45;
      sfx('laserCharge',{vol:.45})
    }
      break
  }
    case 'dash':{
      if(e.st===0){
      tx=ux;
      ty=uy;
      e.cd-=dt*sm*prA;
      if(e.cd<=0&&dd<340){
        e.st=1;
        e.stT=TELL.aim;
        e.da=Math.atan2(dy,dx)
      }
    }
      else if(e.st===1){
      spd=0;
      e.stT-=dt*sm;
      if(e.stT<=0){
        e.st=2;
        e.stT=.42;
        sfx('shot',{pitch:.6,vol:.4})
      }
    }
      else{
      spd=560*sm;
      tx=Math.cos(e.da);
      ty=Math.sin(e.da);
      e.stT-=dt;
      if(e.stT<=0){
        e.st=0;
        e.cd=rr(2,3)
      }
    }
      break
  }
    case 'orbit':{
    e.oa=(e.oa==null?Math.atan2(e.y-hero.y,e.x-hero.x):e.oa)+dt*1.05*e.dir*sm;
    const ox=hero.x+Math.cos(e.oa)*155-e.x,oy=hero.y+Math.sin(e.oa)*155-e.y,ol=Math.hypot(ox,oy)||1;
    tx=ox/ol;
    ty=oy/ol;
    spd=e.spd*sm*Math.min(1.6,.5+ol/90);
      e.cd-=dt*sm*prA;
    if(e.cd<=0&&dd<420){
      e.cd=rr(3.2,4.2);
      e.bn=3;
      e.bT=.3
    }
      if(e.bn>0&&sm>0){
      e.bT-=dt;
      if(e.bT<=0){
        e.bT=.16;
        e.bn--;
        shoot(e.x,e.y,Math.atan2(dy,dx)+rr(-.12,.12),165,6);
        sfx('shot',{vol:.3})
      }
    }
    break
  }
    case 'drift':
    tx=ux+Math.cos(e.t*.7+e.seed)*.6;
    ty=uy+Math.sin(e.t*.9+e.seed)*.6;
    break;
    case 'still':
    e.cd-=dt*sm*prA;
    if(e.cd<=0){
      e.cd=rr(3.4,4.2)*(e.vault?1.3:1);
      const n=(e.vault?6:8)+(WV.w>25?4:0),o=rnd()*TAU;
      for(let i=0;i<n;i++)shoot(e.x,e.y,o+i*TAU/n,105,6);
      sfx('shot',{vol:.45})
    }
    break;
    case 'flee':
    tx=-ux+Math.cos(e.t*2+e.seed)*.8;
    ty=-uy+Math.sin(e.t*2.3+e.seed)*.8;
    if(e.x<40||e.x>AW-40){tx+=e.x<40?1:-1}
    if(e.y<40||e.y>AH-40){ty+=e.y<40?1:-1}
    if(e.life>9){
      escapeE(e);
      return
    }
    break;
    case 'boss':
    updBoss(e,dt,sm);
    return;
    /* Crawler: the head steers at the comet with a limited turn; every other segment is pulled along behind the one ahead */
    case 'snake':{
      if(e.ld&&e.ld.dead){
      e.ld=null;
      e.ch=++chainId;
      e.ha=e.face;
      e.stun=Math.max(e.stun,.4)
    }
      if(e.fl&&e.fl.dead)e.fl=null;
      if(e.ld){
      const L=e.ld,fx=L.x-e.x,fy=L.y-e.y,fd=Math.hypot(fx,fy)||1,st=Math.min(fd-(e.r+L.r)*.78,spd*3.2*dt);
      e.ch=L.ch;
        if(st>0){
        e.x+=fx/fd*st;
        e.y+=fy/fd*st
      }
      if(fd>1&&!frozen)e.face=Math.atan2(fy,fx);
        e.vx=e.vy=0;
      e.x+=e.kx*dt;
      e.y+=e.ky*dt;
      const kd=Math.exp(-6*dt);
      e.kx*=kd;
      e.ky*=kd;
      if(OBS.length||BLK.length)obsPush(e);
      e.x=clamp(e.x,e.r,AW-e.r);
      e.y=clamp(e.y,e.r,AH-e.r);
      if(trEE&&(e.x<=e.r||e.x>=AW-e.r||e.y<=e.r||e.y>=AH-e.r))trEE(e);
      return
    }
      const want=Math.atan2(dy,dx)+Math.sin(e.t*2.6+e.seed)*.55;
    e.ha=(e.ha==null?want:e.ha)+clamp(angDiff(want,e.ha),-2.4*dt,2.4*dt)*(frozen?0:1);
    tx=Math.cos(e.ha);
    ty=Math.sin(e.ha);
    break
  }
    /* Nest: swells for TELL.hatch (.7 s), then releases a mite; at most 3 of its mites alive, and a limited supply (eggs) */
    case 'nest':{
    if(e.eggs==null){
      e.eggs=7+Math.floor(WV.w/10);
      e.cd=rr(2,2.8)
    }
    e.cd-=dt*sm*prA;
      if(!e.go&&e.cd<TELL.hatch){
      let n=0;
      for(const o of E)if(o.nest===e&&!o.dead)n++;
      if(n<3&&e.eggs>0&&E.length<70+WV.w)e.go=1;else e.cd=1.4
    }
      if(e.go&&e.cd<=0){
      e.go=0;
      e.cd=rr(3.2,3.8);
      e.eggs--;
      e.lsT=e.t;
      const a=rnd()*TAU,m=mkEnemy('mite',e.x+Math.cos(a)*e.r*.7,e.y+Math.sin(a)*e.r*.7,false,0);
      m.spawnT=0;
      m.kx=Math.cos(a)*210;
      m.ky=Math.sin(a)*210;
      m.xp=.5;
      m.gold=.08;
      m.hp=m.maxHp=m.maxHp*.7;
      m.nest=e;
      m.bc=0;
      sparks(e.x,e.y-e.r*.5,'#fff3dc',5,150);
      sfx('spawn',{vol:.3,pitch:1.5})
    }
      break
  }
    /* Hopper: sits (can be hit), crouches TELL.crouch (.45 s) while its landing ring shows, then is in the air for TELL.air (.75 s; cannot be hit, cannot hurt).
       The ring is 38 wide for a normal hopper, wider for an elite or a giant, never more than 58 */
    case 'hop':{
    const q=spd/60;
    spd=0;
      if(e.st===0){
      e.cd-=dt*q*prA;
      if(e.cd<=0&&q>0){
        const a=Math.atan2(dy,dx)+rr(-.22,.22),L=Math.min(dd+rr(-8,22),175);
        e.lx=clamp(e.x+Math.cos(a)*L,24,AW-24);
        e.ly=clamp(e.y+Math.sin(a)*L,24,AH-24);
        e.st=1;
        e.stT=TELL.crouch;
        MRK.push({k:0,x:e.lx,y:e.ly,r:Math.min(58,38*e.r/EN.hopper.r),t:0,life:TELL.crouch+TELL.air,src:e})
      }
    }
      else if(e.st===1){
      e.stT-=dt*sm;
      if(e.stT<=0){
        e.st=2;
        e.stT=TELL.air;
        e.sx=e.x;
        e.sy=e.y;
        e.eth=e.air=true;
        sfx('shot',{pitch:.5,vol:.3})
      }
    }
      else{
      e.stT-=dt;
      const p=clamp(1-e.stT/TELL.air,0,1);
      e.x=lerp(e.sx,e.lx,p);
      e.y=lerp(e.sy,e.ly,p);
      e.vx=e.vy=e.kx=e.ky=0;
        if(e.stT<=0){
        e.st=0;
        e.eth=e.air=false;
        e.cd=rr(1.1,1.7);
        e.lsT=e.t;
        const mr=Math.min(58,38*e.r/EN.hopper.r);
        RING.push({x:e.x,y:e.y,r0:e.r,r1:mr,t:0,life:.28,col:e.col,w:5});
        sparks(e.x,e.y+e.r*.6,'#d9fff8',6,200);
        sfx('bounce',{pitch:.55,vol:.6});
        shake(2.5);
          if(WV.phase==='fight'&&!hero.blaze&&Math.hypot(hero.x-e.x,hero.y-e.y)<mr+hero.r*.3)hurt(1,e.x,e.y,'stomp')
      }
        return
    }
      break
  }
    /* Lurker: inert while the comet is fast; awake when it is slow or being aimed, and after TELL.wake (.3 s) of shaking it sprints */
    case 'lurk':{
    if(!hero.blaze||aim)e.wk=(e.wk||0)+dt*(frozen?0:1);else{
      e.wk=0;
      const f=Math.exp(-14*dt);
      e.vx*=f;
      e.vy*=f
    }
      if(e.wk>TELL.wake){
      tx=ux;
      ty=uy
    }else spd=0;
    break
  }
    /* Bastion: walks with the pack; every other enemy inside its dome takes 35% damage until it dies */
    case 'escort':{
    const DR=e.dr||(e.dr=78*(e.elite?1.2:1));
    e.cd-=dt;
    if(e.gx===undefined)e.cd=0;
    let n=0,gx=0,gy=0;
      for(const o of E){
      if(o===e||o.dead||o.spawnT>0||o.boss||o.type==='bastion')continue;
      const q=d2(o,e);
      if(q<DR*DR)o.wardT=wT+.12;
      if(e.cd<=0&&o.type!=='golden'){
        gx+=o.x;
        gy+=o.y;
        n++
      }
    }
      if(e.cd<=0){
      e.cd=.3;
      e.gx=n?gx/n:null;
      e.gy=n?gy/n:0
    }
      if(e.gx!=null){
      const mx=e.gx-e.x,my=e.gy-e.y,ml=Math.hypot(mx,my);
      if(ml>20){
        tx=mx/ml;
        ty=my/ml
      }else spd=0
    }else{
      tx=ux;
      ty=uy
    }
      break
  }
    /* Mortar: keeps its distance; winds up for TELL.lob (.5 s), then a shell flies TELL.shell (1.05 s) to a marked circle. From wave 26 a second
       shell follows, aimed where a moving comet is heading */
    case 'mortar':{
    const want=250,k=dd>want+30?1:dd<want-30?-1:0;
    tx=ux*k-uy*.4*e.dir;
    ty=uy*k+ux*.4*e.dir;
    if(rnd()<dt*.25)e.dir*=-1;
      e.cd-=dt*sm*prA;
    if(e.cd<=0&&dd<540){
      e.cd=rr(3.6,4.4);
      e.lsT=e.t;
      MRK.push({k:1,x:clamp(hero.x+rr(-16,16),30,AW-30),y:clamp(hero.y+rr(-16,16),30,AH-30),r:44,t:0,life:TELL.shell,sx:e.x,sy:e.y-e.r});
      sfx('shot',{pitch:.45,vol:.45});
        if(WV.w>=26){
        const hs=Math.hypot(hero.vx,hero.vy),a=hs>60?Math.atan2(hero.vy,hero.vx):rnd()*TAU,L=hs>60?Math.min(150,hs*.35):rr(70,100);
        MRK.push({k:1,x:clamp(hero.x+Math.cos(a)*L,30,AW-30),y:clamp(hero.y+Math.sin(a)*L,30,AH-30),r:44,t:-.25,life:TELL.shell,sx:e.x,sy:e.y-e.r})
      }
    }
      break
  }
    /* 2.0.8 Bricklayer: its heading and speed factor come from mason.js (the fort slot it fills next, or the comet) */
    case 'mason':{
    const s=FSH.claim('steer',e,dt,sm);
    if(s){
      tx=s.x;
      ty=s.y;
      spd*=s.k
    }
      break
  }
  }
  if(OBS.length&&spd>0)for(const b of OBS){
    const ox=e.x-b.x,oy=e.y-b.y,q=Math.hypot(ox,oy)||1,m=b.r+e.r+26;
    if(q<m){
      const nx=ox/q,ny=oy/q;
      if(tx*nx+ty*ny<0){
        const p=(m-q)/26,sg=(ty*nx-tx*ny)>0?1:-1;
        tx+=nx*p*1.2-ny*sg*p*1.4;
        ty+=ny*p*1.2+nx*sg*p*1.4
      }
    }
  }
  if(sN){
    e.vx=e.vy=0;
    spd=0
  }
  /* Frozen means frozen (1.2.15): a frozen, stunned or Still-Wave-held Warden cannot turn its shield (sm is 0); a slowed one turns at 60% */
  if(e.type==='warden'){
    const tm=sm*(e.lone?LW_TURN:1);
    e.face+=clamp(angDiff(Math.atan2(dy,dx),e.face),-2.2*dt*tm,2.2*dt*tm);
    if(frozen&&!sN&&!G.hints.wfrz&&WV.phase==='fight'){
      G.hints.wfrz=1;
      toast(ico('frost')+' '+T('A frozen or stunned <b>Warden</b> cannot turn its shield. Fly around and hit it from behind.'),4200);
      save()
    }
  }
  else if(e.ai==='dash'&&e.st>0)e.face=e.da;
  else if(Math.abs(e.vx)+Math.abs(e.vy)>5)e.face=Math.atan2(e.vy,e.vx);
  const tl=Math.hypot(tx,ty)||1,k=Math.min(1,dt*(e.ai==='dash'&&e.st===2?20:5));
  e.vx+=(tx/tl*spd-e.vx)*k;
  e.vy+=(ty/tl*spd-e.vy)*k;
  e.x+=(e.vx+e.kx)*dt;
  e.y+=(e.vy+e.ky)*dt;
  const kd=Math.exp(-6*dt);
  e.kx*=kd;
  e.ky*=kd;
  if(OBS.length||BLK.length)obsPush(e);
  e.x=clamp(e.x,e.r,AW-e.r);
  e.y=clamp(e.y,e.r,AH-e.r);
  if(trEE&&(e.x<=e.r||e.x>=AW-e.r||e.y<=e.r||e.y>=AH-e.r))trEE(e);/* lane T: an enemy touching a wall */
  if(HAZ.length&&om('warp'))portalE(e);
}
/* Warp Rift omen: an enemy that walks into a portal comes out of the other one (not bosses or linked Convoy segments) */
function portalE(e){
  if(e.boss||e.ld||e.fl||(e.ptT||0)>wT)return;
  for(const p of HAZ){
    if(p.k!=='portal'||p.t<.4)continue;
    if((e.x-p.x)**2+(e.y-p.y)**2<p.r*p.r){
      const o=p.link,a=Math.hypot(e.vx,e.vy)>5?Math.atan2(e.vy,e.vx):rnd()*TAU;
    e.x=clamp(o.x+Math.cos(a)*(o.r+e.r+2),e.r,AW-e.r);
      e.y=clamp(o.y+Math.sin(a)*(o.r+e.r+2),e.r,AH-e.r);
      e.ptT=wT+1.5;
      o.hit=p.hit=.3;
    RING.push({x:o.x,y:o.y,r0:o.r,r1:o.r+18,t:0,life:.22,col:'#c58bff',w:3});
      sfx('portal',{vol:.35});
      return
    }
  }
}
function healPulse(e){RING.push({x:e.x,y:e.y,r0:e.r,r1:150,t:0,life:.5,col:'#7cffd9',w:4});let any=false;
  for(const o of E)if(!o.dead&&o!==e&&o.spawnT<=0&&Math.hypot(o.x-e.x,o.y-e.y)<150&&o.hp<o.maxHp){o.hp=Math.min(o.maxHp,o.hp+o.maxHp*(o.boss?.04:.25));any=true;txt(o.x,o.y-o.r-4,'+','#7cffd9',14,.5);BOLT.push({ax:e.x,ay:e.y,bx:o.x,by:o.y,t:0,life:.32,heal:1})}
  if(any)sfx('heal',{vol:.25,pitch:.8})}
const darkP=()=>{if(!WV)return 0;if(R&&R.rush)return WV.w>=30?.2:0;const s=hr(3)?8:16;return WV.w>=s?Math.min(WV.w>30?.8:.6,.15+(WV.w-s)*.02):0};
function shoot(x,y,a,sp,r){if(BUL.length>220)return;const dark=rnd()<darkP(),b={x,y,vx:Math.cos(a)*sp*(dark?.9:1),vy:Math.sin(a)*sp*(dark?.9:1),r:r||6,life:7,dark};if(dark&&eyeOn())b.sk=EYE_T;BUL.push(b);if(dark&&!G.hints.dark){G.hints.dark=1;toast(ico('darkorb')+' '+T('<b>Dark orbs</b> cannot be smashed and hurt you even while you are fast. Dodge them!'),3800)}}
/* Boss Tells (1.2.17): a phase change (ENRAGED at half health, DESPERATION lower) first gets a 1 s tell: the boss stops and blinks,
   a ring closes in on it and a deep charge sounds; then it fires. ENRAGED also releases a ring of orbs, one aimed at the comet
   (not in Boss Rush). */
const BT_T=1,BT_N=12;
/* each boss winds up in its own voice (1.2.29); DESPERATION plays it lower */
const BT_SND={queen:'bt_queen',prism:'bt_prism',eclipse:'bt_eclipse',maw:'bt_maw'};
/* 2.0 boss phases are data (PLAN-2.0 5): e.ph = [{at, k, n}] computed at spawn; at = % of the bar lost when the phase
   starts, k its id ('rage', 'desp', lanes add more through the 'phases' hook), n its notch label. Every notch (the intro
   banner, bossBar, drawBpBar) reads e.ph. sd = slots later than the boss's home slot (0 in drop a) */
function phasesFor(b,sd,heat){const l=[{at:50,k:'rage',n:'ENRAGED'},{at:heat>=9?50:75,k:'desp',n:'DESPERATION'}];FSH.emit('phases',l,b,sd,heat);return l}
/* the share of health left (0..1) at which phase k starts */
/* e.ph, recomputed if the run's Heat changed since (the 1.2.60 thresholds read Heat live) */
function phOf(e){const h=R?R.heat|0:0;if(!e.ph||e.phH!==h){e.ph=phasesFor(BOSSES.find(x=>x.id===e.bid)||null,e.phS|0,h);e.phH=h}return e.ph}
function phHp(e,k){const l=phOf(e);for(const p of l)if(p.k===k)return 1-p.at/100;return 0}
/* notches [at, label] in bar order; phases that start together share one notch, the later one's label */
function phNotches(e){const l=e?phOf(e):phasesFor(null,0,R?R.heat|0:0),m=new Map();for(const p of l)m.set(p.at,p.n);return [...m.entries()].sort((a,b)=>a[0]-b[0])}
function bossTell(e,k){
  if(k==='rage')e.wuR=1;else e.wuD=1;
  if(e.wu>0)return;
  e.wu=BT_T;
  R.btN=(R.btN|0)+1;
  sfx(BT_SND[e.bid]||'bt_queen',{vol:.95,pitch:k==='desp'?.84:1});
  shake(3);
  haptic(25);
  RING.push({x:e.x,y:e.y,r0:e.r+170,r1:e.r+6,t:0,life:BT_T,col:k==='desp'?'#ff3c3c':'#ff5d8f',w:7},{x:e.x,y:e.y,r0:e.r+110,r1:e.r+6,t:-.3,life:BT_T-.3,col:'#ffffff',w:4});
  txt(e.x,e.y-e.r-18,'!','#ff5d8f',30,BT_T)
}
function bossBreak(e){
  const o=Math.atan2(hero.y-e.y,hero.x-e.x);
  for(let i=0;i<BT_N;i++)shoot(e.x,e.y,o+i*TAU/BT_N,130,7);
  RING.push({x:e.x,y:e.y,r0:e.r,r1:e.r+130,t:0,life:.4,col:'#ff5d8f',w:8});
  burst(e.x,e.y,'#ff9ab8',18,300);
  hitstop=Math.max(hitstop,.06);
  sfx('shot')
}
function updBoss(e,dt,sm){
  if(BMOVE[e.bid])return BMOVE[e.bid](e,dt,sm);/* 2.0: a boss with its own phases skips the generic tells */
  const rage=e.hp<e.maxHp*phHp(e,'rage');
  if(!e.desp&&!e.wuD&&e.hp<e.maxHp*phHp(e,'desp'))bossTell(e,'desp');
  for(const p of phOf(e))if(p.k!=='rage'&&p.k!=='desp'&&!(e.phD&&e.phD[p.k])&&e.hp<e.maxHp*(1-p.at/100)){
    (e.phD||(e.phD={}))[p.k]=1;
    FSH.emit('bossPhase',e,p.k)
  }
  if(!e.rage&&!e.wuR&&rage)bossTell(e,'rage');
  if(e.wu>0){
    e.wu-=dt;
    e.vx*=Math.exp(-8*dt);
    e.vy*=Math.exp(-8*dt);
    if(e.wu>0){
      e.x+=(e.vx+e.kx)*dt;
      e.y+=(e.vy+e.ky)*dt;
      e.kx*=Math.exp(-6*dt);
      e.ky*=Math.exp(-6*dt);
      e.x=clamp(e.x,e.r,AW-e.r);
      e.y=clamp(e.y,e.r,AH-e.r);
      e.face+=dt*.8;
      return
    }
    e.wu=0;
    if(e.wuR){
      e.wuR=0;
      e.rage=true;
      FSH.emit('bossPhase',e,'rage');
      sfx('bossIntro',{vol:.6});
      flash('255,90,168',.25);
      shake(8);
      txt(e.x,e.y-e.r-14,'ENRAGED','#ff5d8f',18,1.2);
      if(!R.rush)bossBreak(e)
    }
  }
  const dk=e.desp?1.3:1;
  e.cd-=dt*sm*dk*(e.cdk||1)*(e.slk||1);/* 2.0 B: OVERDRIVE HANGAR DROP sets e.cdk 1.3 (The Carrier's Mote launches 30% faster); lands: e.slk the slot rate */
  e.cd2-=dt*sm*dk*(e.slk||1);
  e.cd3-=dt*sm*dk*(e.slk||1);
  /* breath (cycle 76): the Carrier's ring angle is drawn as its wind-up starts (still one rnd() per ring), so the bays can light toward it */
  if(e.bid==='queen'&&e.brO==null&&v2('breath')&&e.cd2>0&&e.cd2<=brW()*sm*dk)e.brO=rnd()*TAU;
  if(e.wuD&&!e.wu){
    e.wuD=0;
    e.desp=true;
    FSH.emit('bossPhase',e,'desp');
    sfx('bossIntro',{vol:.8,pitch:.8});
    flash('255,61,74',.35);
    shake(12);
    txt(e.x,e.y-e.r-16,'DESPERATION!','#ff3c3c',20,1.4);
    const th=Math.atan2(hero.y-e.y,hero.x-e.x);
    if(e.bid==='queen'){
      for(let i=0;i<3;i++){
        const p=edgePoint(150);
        mkEnemy('bomber',p.x,p.y,false,0)
      }
      const o=rnd()*TAU;
      for(let i=0;i<20;i++)shoot(e.x,e.y,o+i*TAU/20,120,7)
    }
    else if(e.bid==='prism'){
      for(let i=0;i<6;i++)LAS.push({x:e.x,y:e.y,a:th+.26+i*TAU/6,len:1100,warn:1.2,act:.45,t:0,w:14,fired:false});
      sfx('laserCharge')
    }
    else if(e.bid==='eclipse'){e.spiral=3.5}
    else{
      e.inh=3.5;
      e.inhX=0;
      e.cd=7
    }
  }
  if(Math.hypot(e.tx-e.x,e.ty-e.y)<24||rnd()<dt*.15){
    e.tx=rr(70,AW-70);
    e.ty=rr(90,AH*.58)
  }
  const mx=e.tx-e.x,my=e.ty-e.y,ml=Math.hypot(mx,my)||1,spd=e.spd*(rage?1.35:1)*sm;
  e.vx+=(mx/ml*spd-e.vx)*Math.min(1,dt*2);
  e.vy+=(my/ml*spd-e.vy)*Math.min(1,dt*2);
  const toH=Math.atan2(hero.y-e.y,hero.x-e.x);
  if(e.bid==='queen'){
    if(e.cd<=0){
      e.cd=rage?3.2:4.2;
      const n=rage?5:4;
      for(let i=0;i<n;i++){
        const a=rnd()*TAU;
        const m=mkEnemy(rage&&i%2?'runner':'mite',e.x+Math.cos(a)*e.r,e.y+Math.sin(a)*e.r,false,0);
        m.spawnT=.25;
        m.xp=.6;
        m.gold=.08
      }
      sfx('spawn')
    }
    if(e.cd2<=0){
      e.cd2=rage?3.6:5;
      const br=v2('breath'),n=(rage?16:12)+(br?2:0),o=br&&e.brO!=null?e.brO:rnd()*TAU;/* breath: +2 orbs */
      e.brO=null;
      for(let i=0;i<n;i++)shoot(e.x,e.y,o+i*TAU/n,rage?135:112,7);
      sfx('shot')
    }
    if(rage&&e.cd3<=0){
      e.cd3=7;
      for(let i=0;i<2;i++){
        const p=edgePoint(150);
        mkEnemy('bomber',p.x,p.y,false,0)
      }
    }
  }else if(e.bid==='prism'){
    e.spin+=dt*(rage?1.6:1.1)*sm;
    const nc=rage?4:3;
    if(!e.odc&&e.crys.length!==nc)e.crys=Array.from({length:nc},(_,i)=>({a:i*TAU/nc,lh:0}));/* 2.0 B: REFRACT (e.odc) takes the crystals out of orbit */
    if(e.cd<=0){
      e.cd=rage?4.6:6;
      const n=rage?4:3;
      for(let i=0;i<n;i++)LAS.push({x:e.x,y:e.y,a:toH+i*TAU/n+(n===3?0:.3),len:1100,warn:1.15,act:.32,t:0,w:16,fired:false});
      sfx('laserCharge')
    }
    if(e.cd2<=0){
      e.cd2=rage?6:8;
      for(let i=0;i<2;i++){
        const p=edgePoint(160);
        mkEnemy('dasher',p.x,p.y,false,0)
      }
    }
    if(e.cd3<=0){
      e.cd3=rage?3:4.2;
      for(let i=-2;i<=2;i++)shoot(e.x,e.y,toH+i*.2,v2('breath')?162:150,6);/* breath: +8% */
      sfx('shot',{vol:.4})
    }
  }else if(e.bid==='eclipse'){
    if(e.cd<=0&&e.tp<=0){
      e.tp=.8;
      e.tpx=rr(70,AW-70);
      e.tpy=rr(90,AH*.6);
      sfx('focusIn',{vol:.4,pitch:.7})
    }
    if(e.tp>0){
      e.tp-=dt;
      e.vx*=.85;
      e.vy*=.85;
      if(e.tp<=0){
        burst(e.x,e.y,e.col,20,260);
        e.x=e.tpx;
        e.y=e.tpy;
        e.cd=rage?4.4:6;
        e.spiral=rage?2.6:2;
        RING.push({x:e.x,y:e.y,r0:10,r1:90,t:0,life:.4,col:e.col,w:6})
      }
    }
    if(e.spiral>0){
      e.spiral-=dt;
      e.sT-=dt;
      if(e.sT<=0){
        e.sT=.12;
        e.sa+=.4;
        const arms=rage?3:2;
        for(let i=0;i<arms;i++)shoot(e.x,e.y,e.sa+i*TAU/arms,128,6);
        if(rnd()<.3)sfx('shot',{vol:.25})
      }
    }
    if(e.cd2<=0){
      e.cd2=rage?7:10;
      for(let i=0;i<(rage?3:2);i++){
        const p=edgePoint(130);
        mkEnemy(rage&&i===2?'bomber':'thorn',p.x,p.y,false,0)
      }
    }
  }else{
    if(e.inh>0){
      e.inh-=dt;
      e.vx*=.9;
      e.vy*=.9;
      if(R.stormT<=0){
        hero.pullT=gT+.1;
        const hx=e.x-hero.x,hy=e.y-hero.y,hd=Math.hypot(hx,hy)||1,f=(rage?560:440)*(1-Math.min(1,hd/650)*.5);
        hero.vx+=hx/hd*f*dt;
        hero.vy+=hy/hd*f*dt;
        if(!hero.blaze){
          const sp=Math.hypot(hero.vx,hero.vy),mx2=S.vmax*S.blazeFrac*.9;
          if(sp>mx2){
            hero.vx*=mx2/sp;
            hero.vy*=mx2/sp
          }
        }
      }
      for(const p of PK)if(p.t!=='chest'&&d2(p,e)<300*300){
        p.vx+=(e.x-p.x)*dt*2;
        p.vy+=(e.y-p.y)*dt*2
      }
    }
    else if(e.cd<=0){
      e.cd=rage?5.5:7.5;
      e.inh=(rage?3:2.5)+(v2('breath')?BR_PULL:0);/* breath: PULL +0.3 s (its x1.5 keeps the old length, e.inhX) */
      e.inhX=v2('breath')?BR_PULL:0;
      sfx('inhale');
      txt(e.x,e.y-e.r-14,'PULL','#ff9a8a',15,1)
    }
    if(e.cd2<=0){
      e.cd2=rage?2.6:3.4;
      const n=rage?9:7;
      for(let i=0;i<n;i++)shoot(e.x,e.y,toH+(i-(n-1)/2)*.13,v2('breath')?178.2:165,7);/* breath: +8% */
      sfx('shot')
    }
    if(e.cd3<=0){
      e.cd3=rage?9:12;
      for(let i=0;i<2;i++){
        const p=edgePoint(150);
        mkEnemy(rage&&i?'splitter':'brute',p.x,p.y,false,0)
      }
    }
  }
  e.x+=(e.vx+e.kx)*dt;
  e.y+=(e.vy+e.ky)*dt;
  e.kx*=Math.exp(-6*dt);
  e.ky*=Math.exp(-6*dt);
  if(OBS.length||BLK.length)obsPush(e);
  e.x=clamp(e.x,e.r,AW-e.r);
  e.y=clamp(e.y,e.r,AH-e.r);
  e.face+=dt*.8;
}
/* the crowd's push-apart, every pair: the numbers are copied into flat arrays first (reading them off 200 toys of many shapes 20,000 times a
   frame was the largest single cost of the update). Same pairs, same order, same arithmetic as before: runs play out identically */
let SEPN=0,SEPX,SEPY,SEPR,SEPM;const SEPE=[],SEPC=[];
function separate(){
  const N=E.length;if(N>SEPN){SEPN=Math.max(64,N*2);SEPX=new Float64Array(SEPN);SEPY=new Float64Array(SEPN);SEPR=new Float64Array(SEPN);SEPM=new Float64Array(SEPN)}
  const X=SEPX,Y=SEPY,Q=SEPR,M=SEPM;let n=0;
  for(let i=0;i<N;i++){const e=E[i];if(e.dead||e.spawnT>0||e.air)continue;X[n]=e.x;Y[n]=e.y;Q[n]=e.r;M[n]=e.mass;SEPE[n]=e;SEPC[n]=e.ch||0;n++}
  for(let i=0;i<n;i++){let ax=X[i],ay=Y[i];const ar=Q[i],am=M[i],ch=SEPC[i];
    for(let j=i+1;j<n;j++){
      const dx=X[j]-ax,dy=Y[j]-ay,rs=ar+Q[j];if(dx>rs||dx<-rs||dy>rs||dy<-rs||ch&&ch===SEPC[j])continue;
      const q=dx*dx+dy*dy;if(q>=rs*rs||q===0)continue;const bm=M[j],dd=Math.sqrt(q),o=rs-dd,nx=dx/dd,ny=dy/dd,t=am+bm;
      ax-=nx*o*bm/t;ay-=ny*o*bm/t;X[j]+=nx*o*am/t;Y[j]+=ny*o*am/t}
    X[i]=ax;Y[i]=ay}
  for(let i=0;i<n;i++){const e=SEPE[i];e.x=X[i];e.y=Y[i];SEPE[i]=null}
}

/* ---------- projectiles, hazards, player effects ---------- */
/* Graze (1.2.46): an orb that could hurt the hero (a dark orb, unless Void Eater eats it; a plain orb while the hero is slow)
   flies within GZ px of the hero's edge and leaves without a hit: a small GRAZE stamp, a thin ring on the orb and a light tick.
   Once per orb, at most one stamp per GZ_GAP s. Feel only: no STORM, XP, gold or score (the owner finds the game too easy;
   BACKLOG item 4 says a paid Graze needs a cost and 32 seeds). No rnd() draws, so waves play out the same */
const GZ=16,GZ_GAP=.25;
function graze(b){if(hero.ghost)return;const rs=hero.r+b.r,d=Math.hypot(b.x-hero.x,b.y-hero.y);
  if(d<rs+GZ){if(!b.gz&&hero.inv<=0&&R.stormT<=0&&(b.dark?!(hero.blaze&&lv('voideat')):!hero.blaze))b.gz=1;return}
  if(b.gz!==1||d<rs+GZ+6)return;b.gz=2;if(gT-(R.gzT==null?-9:R.gzT)<GZ_GAP)return;R.gzT=gT;R.gzN=(R.gzN|0)+1;
  txt(hero.x,hero.y-hero.r-20,'GRAZE','#e8fbff',13,.6);RING.push({x:b.x,y:b.y,r0:b.r,r1:b.r+16,t:0,life:.18,col:b.dark?'#c58bff':'#e8fbff',w:2});
  sfx('spark',{pitch:1.6,vol:.35});sfx('whiz',whizOpt(b));haptic(8)}
/* Graze whiz (1.2.50): a short airy whoosh layered under the tick, panned to the orb's side of the hero, higher for a faster orb */
function whizOpt(b){const sp=Math.hypot(b.vx||0,b.vy||0);return{pan:clamp((b.x-hero.x)/40,-1,1)*.75,pitch:clamp(.85+sp/1400,.85,1.3),vol:b.dark?.75:.6}}
function updBullets(dt){
  for(const b of BUL){
    if(!stillNow){
      if(b.sk>0){
        b.sk-=dt;
        const sp=Math.hypot(b.vx,b.vy),a=Math.atan2(b.vy,b.vx);
        let d=Math.atan2(hero.y-b.y,hero.x-b.x)-a;
        d-=Math.round(d/TAU)*TAU;
        const na=a+clamp(d,-EYE_TURN*dt,EYE_TURN*dt);
        b.vx=Math.cos(na)*sp;
        b.vy=Math.sin(na)*sp
      }
      b.x+=b.vx*dt;
      b.y+=b.vy*dt;
      b.life-=dt
    }
    if(b.x<-10||b.x>AW+10||b.y<-10||b.y>AH+10)b.life=0;
    if(b.life<=0)continue;
    if(BLK.length&&blkOrb(b))continue;
    if(OBS.length){
      let blk=false;
      for(const o of OBS)if(o.t>.3&&(b.x-o.x)**2+(b.y-o.y)**2<(o.r+b.r)**2){
        blk=true;
        break
      }
      if(blk){
        b.life=0;
        sparks(b.x,b.y,'#ffd0e0',4,140);
        continue
      }
    }
    for(const c of COM){
      const rs=c.r+b.r;
      if(d2(c,b)<rs*rs){
        if(b.dark){if(!c.ghost&&c.blaze&&lv('voideat')){
          b.life=0;
          gainStorm(4);
          sparks(b.x,b.y,'#c58bff',6,180);
          sfx('parry',{vol:.4,pitch:.7})
        }else if(!c.ghost&&hero.inv<=0&&R.stormT<=0){
          b.life=0;
          hurt(hitN(),b.x,b.y,b.sk!=null?'eye':'dark')
        }else continue}else if(c.blaze){
          b.life=0;
          sparks(b.x,b.y,'#ffffff',6,200);
          sfx('parry',{vol:.4})
        }else if(!c.ghost){
          b.life=0;
          hurt(1,b.x,b.y,'bullet')
        }
        break
      }
    }
    if(b.life>0&&state==='play')graze(b);
    if(b.life>0&&moonCount()){
      const n=moonCount(),rad=hero.r+26;
      for(let i=0;i<n;i++){
        const a=gT*3.4+i*TAU/n,mx=hero.x+Math.cos(a)*rad,my=hero.y+Math.sin(a)*rad;
        if((b.x-mx)**2+(b.y-my)**2<(b.r+6)**2){
          b.life=0;
          sparks(b.x,b.y,'#e0e6ff',4,150);
          break
        }
      }
    }
  }
  filterInPlace(BUL,b=>b.life>0);
}
function updLasers(dt){
  for(const l of LAS){
    if(!(stillNow&&l.t<l.warn))l.t+=dt;
    if(l.src&&l.src.dead&&l.t<l.warn){
      l.t=1e9;
      continue
    }
    if(l.t>=l.warn){
      if(!l.fired){
        l.fired=true;
        sfx('laser');
        shake(6)
      }
      if(l.sw&&!stillNow){
        let d=Math.atan2(hero.y-l.y,hero.x-l.x)-l.a;
        d-=Math.round(d/TAU)*TAU;
        l.a+=clamp(d,-SWEEP_TURN*dt,SWEEP_TURN*dt)
      }
      if(BLK.length)blkClip(l);
      if(hero.inv<=0){
        const q=segDist(hero.x,hero.y,l.x,l.y,l.x+Math.cos(l.a)*l.len,l.y+Math.sin(l.a)*l.len);
        if(q<l.w/2+hero.r*.45)hurt(hitN(),l.x+Math.cos(l.a)*40,l.y+Math.sin(l.a)*40,l.sw?'sweep':'laser')
      }
    }
  }
  filterInPlace(LAS,l=>l.t<l.warn+l.act);
}
function addFire(x,y,big){if(FIRE.length>150)FIRE.shift();const fl=Math.max(1,lv('fire')),inf=lv('inferno');FIRE.push({x,y,r:(big?32:15)*(inf?1.4:1),t:0,life:1.2+.2*fl,dps:S.power*(.35+.15*fl)*S.fireMul*(inf?2:1)})}
function updFire(dt){
  for(const f of FIRE)f.t+=dt;filterInPlace(FIRE,f=>f.t<f.life);
  if(!FIRE.length)return;
  for(const e of E){if(e.dead||e.spawnT>0)continue;for(const f of FIRE){const rs=f.r+e.r;if(Math.abs(e.x-f.x)<rs&&Math.abs(e.y-f.y)<rs&&d2(e,f)<rs*rs){e.burn=Math.max(e.burn,.6);e.burnDps=Math.max(e.burnDps,f.dps);break}}}
}
/* Shooting Star (1.2.51): a star pickup fires STAR_SHD splinters in a ring from the hero, with a gold ring and SHOOTING STAR */
const STAR_X=2,STAR_SHD=8;
function starShot(){if(!hero)return;spawnShards(hero.x,hero.y,STAR_SHD);RING.push({x:hero.x,y:hero.y,r0:hero.r+4,r1:hero.r+90,t:0,life:.4,col:'#ffe58a',w:5});txt(hero.x,hero.y-58,T('SHOOTING STAR'),'#ffe58a',15,1.1);sfx('shard',{vol:.5})}
function spawnShards(x,y,n){const o=rnd()*TAU;for(let i=0;i<n;i++){const a=o+i*TAU/n;SHD.push({x,y,vx:Math.cos(a)*560,vy:Math.sin(a)*560,life:.5,dmg:S.power*.45,hits:0,hit:new Set()})}}
function updShards(dt){
  for(const s of SHD){s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;if(s.x<0||s.x>AW||s.y<0||s.y>AH)s.life=0;if(s.life<=0)continue;
    for(const e of E){if(e.dead||e.spawnT>0||e.eth||s.hit.has(e))continue;const rs=e.r+4;if(d2(e,s)<rs*rs){s.hit.add(e);const crit=rnd()<S.crit;dmgEnemy(e,s.dmg*(crit?S.critx:1),crit,null,'shard');if(++s.hits>=2){s.life=0;break}}}}
  filterInPlace(SHD,s=>s.life>0);
}
/* marked ground: a Hopper's ring follows its jump; a Mortar shell bursts when it lands */
function updMarks(dt){
  for(const m of MRK){
    if(m.k===0){const h=m.src;if(h.dead||h.st===0){m.t=m.life;continue}m.t=h.st===1?TELL.crouch-h.stT:TELL.crouch+TELL.air-h.stT}
    else{m.t+=dt;if(m.t>=m.life)(m.k===2?stoneBurst:shellBurst)(m)}}
  filterInPlace(MRK,m=>m.t<m.life);
}
function shellBurst(m){
  RING.push({x:m.x,y:m.y,r0:4,r1:m.r,t:0,life:.3,col:'#ff9a3c',w:6});burst(m.x,m.y,'#ffb347',12,280);
  for(let i=0;i<E.length;i++){const e=E[i];if(e.dead||e.spawnT>0)continue;const q=Math.hypot(e.x-m.x,e.y-m.y);if(q<m.r+e.r*.5){dmgEnemy(e,e.boss?S.power:S.power*1.2+e.maxHp*.15,false,null,'shell');if(!e.boss&&!e.dead){const k=160/e.mass;e.kx+=(e.x-m.x)/(q||1)*k;e.ky+=(e.y-m.y)/(q||1)*k}}}
  if(WV&&WV.phase==='fight'&&!hero.blaze&&Math.hypot(hero.x-m.x,hero.y-m.y)<m.r*.9+hero.r*.3)hurt(1,m.x,m.y,'shell');
  sfx('explode',{size:.5,vol:.6});shake(3);
}
const moonCount=()=>Math.min(10,lv('moons')*(lv('horizon')?2:1));
function updMoons(dt){
  const n=moonCount();if(!n)return;const rad=hero.r+26;
  for(let i=0;i<n;i++){const a=gT*3.4+i*TAU/n,mx=hero.x+Math.cos(a)*rad,my=hero.y+Math.sin(a)*rad;
    for(const e of E){if(e.dead||e.spawnT>0||e.moonCD>0)continue;const rs=7+e.r;if(Math.abs(e.x-mx)<rs&&Math.abs(e.y-my)<rs&&(e.x-mx)**2+(e.y-my)**2<rs*rs){e.moonCD=.3;const crit=rnd()<S.crit;dmgEnemy(e,S.power*.5*(crit?S.critx:1),crit,null,'moon');sparks(mx,my,'#e0e6ff',3,120)}}}
  if(lv('horizon'))for(const p of PK)if(p.t!=='chest'&&!p.pull&&d2(p,hero)<190*190)p.pull=true;
}
function updHoles(dt){
  for(const h of HOLE){h.t+=dt;h.tick-=dt;const hit=h.tick<=0;if(hit)h.tick=.2;
    for(const e of E){if(e.dead||e.spawnT>0)continue;const dx=h.x-e.x,dy=h.y-e.y,q=Math.hypot(dx,dy)||1;if(q<h.r){if(!e.boss){const f=(1-q/h.r)*900/Math.max(1,e.mass*.7);e.kx+=dx/q*f*dt*6;e.ky+=dy/q*f*dt*6}if(hit&&q<44+e.r)dmgEnemy(e,h.dps*.2,false,null,'hole')}}}
  filterInPlace(HOLE,h=>h.t<h.life);
}

/* ---------- Fusion Cores ----------
   Fusions are not card offers. When both abilities of a fusion are high enough (eligible() in ui.js), the next elite or boss
   that dies drops a Fusion Core (R.core, kept in the save). If no elite has come by the next wave, the core drops in by itself
   once a third of that wave has spawned (R.fuseW = the wave the fusion became ready). Only a fast comet smashes it; a slow one
   bounces off. The smash gives the fusion card, with a hit-stop, the two ability icons merging (FUSEFX, drawn in render.js) and a
   mark on the comet for the rest of the run. */
const CORE_R=16,FUSEFX=[];
const FUSC={slingshot:'#8fd3ff',storm:'#ffe066',inferno:'#ff8a4c',constel:'#c9b8ff',horizon:'#b78cff',plague:'#9be870',perpetuum:'#5ff0d0',glacier:'#b8f1ff',backlash:'#ffc96b',pierce:'#d9c8ff',sstar:'#ffe58a',fblast:'#ffe066'};
const fuseCol=id=>FUSC[id]||'#7ff6ff';
function fuseReady(){if(!R)return[];return Object.keys(CARDS).filter(id=>CARDS[id].k==='f'&&!R.cards[id]&&eligible(id))}
function fuseCheck(){if(!R||R.core)return;const r=fuseReady();if(!r.length){R.fuseW=0;return}
  if(!R.fuseW){R.fuseW=Math.max(1,R.wave|0);if(hero&&typeof toast==='function')toast(ico('constel')+' '+T('Fusion ready: <b>{0}</b>. Smash its core with a fast comet when it drops',esc(T(CARDS[r[0]].n))),2600,true)}}
function coreDrop(x,y){if(R.core||!hero)return;const r=fuseReady();if(!r.length){R.fuseW=0;return}
  const id=r.length>1?pick(r):r[0];R.core={id,x:clamp(x,40,AW-40),y:clamp(y,70,AH-90),t:0};R.fuseW=0;
  const col=fuseCol(id);RING.push({x:R.core.x,y:R.core.y,r0:6,r1:54,t:0,life:.45,col,w:5});burst(R.core.x,R.core.y,col,18,300);
  txt(R.core.x,R.core.y-34,'FUSION CORE','#ffffff',15,1.4);sfx('relic',{vol:.7});haptic(20)}
function coreHit(c){const k=R.core;if((k.t||0)<.5)return;
  const dx=c.x-k.x,dy=c.y-k.y,rs=c.r+CORE_R;if(dx*dx+dy*dy>=rs*rs)return;
  const dd=Math.sqrt(dx*dx+dy*dy)||.01,nx=dx/dd,ny=dy/dd;
  if(!c.blaze){bounceOff(c,k.x,k.y,nx,ny,CORE_R,.6);if(gT-(k.dn||-9)>.8){k.dn=gT;txt(k.x,k.y-30,'TOO SLOW','#cfe0ff',13,.8);sfx('shield',{vol:.45});sparks(k.x+nx*CORE_R,k.y+ny*CORE_R,'#cfe0ff',6,200)}return}
  smashCore(c)}
function smashCore(c){const k=R.core,id=k.id,C=CARDS[id],col=fuseCol(id);R.core=null;R.fuseW=0;
  if(!R.cards[id])addCard(id,3);
  hitstop=Math.max(hitstop,.16);shake(12);flash('255,255,255',.3);haptic(60);sfx('relic');sfx('shockwave',{vol:.7});
  burst(k.x,k.y,col,36,440);burst(k.x,k.y,'#ffffff',14,300);shatter(k.x,k.y,col,12,320);
  for(let i=0;i<3;i++)RING.push({x:k.x,y:k.y,r0:CORE_R*.6,r1:CORE_R*(3+i*1.6),t:-i*.1,life:.55,col:i%2?'#ffffff':col,w:6});
  /* one headline only: the label rides with the merge effect, clear of the walls and the HUD (no centre banner) */
  FUSEFX.length=0;FUSEFX.push({x:clamp(k.x,90,AW-90),y:clamp(k.y,120,AH-60),t:0,id,hd:T('FUSION!'),nm:T(C.n)});banner=null;
  gainStorm(8);updHUD(true)}
/* the fusions this run holds, newest last (for the comet's marks) */
let fusK=null,fusN=-1,fusL=[];
function fusList(){if(fusK!==R||fusN!==R.order.length){fusK=R;fusN=R.order.length;fusL=R.order.filter(id=>CARDS[id]&&CARDS[id].k==='f')}return fusL}

/* ---------- pickups ---------- */
function drop(t,x,y,v){
  if(PK.length>240&&(t==='xp'||t==='gold')){let best=null,bd=1e9;for(const p of PK)if(p.t===t){const q=(p.x-x)**2+(p.y-y)**2;if(q<bd){bd=q;best=p}}if(best){best.v+=v;return}}
  const a=rnd()*TAU,s=rr(40,160);PK.push({t,x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,v,age:0,pull:false,dead:false});
}
function dropXp(x,y,v){const n=v<=3?1:Math.min(5,Math.ceil(v/4));for(let i=0;i<n;i++)drop('xp',x,y,v/n)}
function updPickups(dt){
  const vac=WV&&WV.phase!=='fight';
  if(xpComboT>0){xpComboT-=dt;if(xpComboT<=0)xpCombo=0}
  for(const p of PK){p.age+=dt;
    if(p.lock){if(!p.lock.dead)continue;p.lock=null;p.pull=true;p.age=0;sfx('chest');burst(p.x,p.y,'#ffd25a',16,260);RING.push({x:p.x,y:p.y,r0:10,r1:46,t:0,life:.35,col:'#ffd25a',w:5});txt(p.x,p.y-26,'UNLOCKED','#ffd25a',14,.9)}
    const dx=hero.x-p.x,dy=hero.y-p.y,q=Math.hypot(dx,dy)||1;
    if(!p.pull){const m=p.t==='chest'?0:p.t==='heart'?S.magnet*.7:S.magnet;if(q<m||vac)p.pull=true}
    if(p.pull&&p.age>.15){const sp=Math.min(1100,Math.hypot(p.vx,p.vy)+2400*dt);p.vx=lerp(p.vx,dx/q*sp,.25);p.vy=lerp(p.vy,dy/q*sp,.25)}
    else{const f=Math.exp(-3*dt);p.vx*=f;p.vy*=f}
    p.x=clamp(p.x+p.vx*dt,6,AW-6);p.y=clamp(p.y+p.vy*dt,6,AH-6);
    if(q<hero.r+(p.t==='chest'?16:12)){collect(p);p.dead=true}
  }
  filterInPlace(PK,p=>!p.dead);
}
function collect(p){
  switch(p.t){
    case 'xp':xpCombo++;xpComboT=.35;gainXp(p.v);sfx('xp',{combo:xpCombo,vol:.35});break;
    case 'gold':R.gold+=p.v;G.tot.gold+=p.v;sfx('coin',{vol:.4,pitch:1+rnd()*.1});break;
    case 'heart':if(R.hp<S.maxHp){R.hp++;txt(hero.x,hero.y-26,'+1 HP','#ff7aa0',14,.8)}sfx('heal');updHUD(true);break;
    case 'chest':R.pendChest++;R.chests++;G.tot.chests++;sfx('chest');txt(hero.x,hero.y-30,'CHEST!','#ffd25a',18,1);break;
    case 'star':{const g=Math.round((10+WV.w*2)*S.gold);R.gold+=g;G.tot.gold+=g;gainXp(6+WV.w*1.5);txt(hero.x,hero.y-34,T('STAR +{0}',g),'#ffd25a',20,1.4);sfx('reward');burst(hero.x,hero.y,'#ffd700',30,380);flash('255,226,90',.25);if(lv('sstar'))starShot();break}
  }
}
function gainXp(v){
  R.xp+=v;const hold=R.xp>=R.xpNext&&tempoHold();
  while(R.xp>=R.xpNext){R.xp-=R.xpNext;R.level++;R.xpNext=xpFor(R.level);R.pendLv++;sfx('levelup');RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:90,t:0,life:.5,col:'#7ff6ff',w:5});txt(hero.x,hero.y-32,'LEVEL UP!','#7ff6ff',18,1);if(!R.rush){if(R.level>(G.bestLevel||0))G.bestLevel=R.level;mbest('level',R.level)}}
  if(hold)updHUD();
}

/* ---------- fx helpers ---------- */
let PTMAX=650;
function shatter(x,y,col,n,sp){if(PTMAX<650)n=Math.ceil(n/2);for(let i=0;i<n;i++){if(PT.length>PTMAX)PT.shift();const a=rnd()*TAU,s2=sp*rr(.3,1);PT.push({x,y,vx:Math.cos(a)*s2,vy:Math.sin(a)*s2,life:rr(.4,.8),max:.8,col,sz:rr(3,6),k:2,drag:3,rot:rnd()*TAU,vr:rr(-14,14)})}}
function burst(x,y,col,n,sp){if(PTMAX<650)n=Math.ceil(n/2);for(let i=0;i<n;i++){if(PT.length>PTMAX)PT.shift();const a=rnd()*TAU,s=sp*rr(.25,1);PT.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rr(.25,.6),max:.6,col,sz:rr(1.5,3.5),k:i%3?1:0,drag:4})}}
function sparks(x,y,col,n,sp){for(let i=0;i<n;i++){if(PT.length>PTMAX)PT.shift();const a=rnd()*TAU,s=sp*rr(.4,1);PT.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rr(.12,.3),max:.3,col,sz:2,k:0,drag:6})}}
function txt(x,y,s,col,size,life){s=Tq(s);/* floating labels are written in English where they are raised and translated here */if(TX.length>70)TX.shift();{const hw=String(s).length*(size||14)*.33;if(hw*2<AW-16)x=Math.min(Math.max(x,hw+8),AW-hw-8);y=Math.max(y,24);/* a new label that would land on a fresh one moves up a line (at most three times) */const sz=size||14;for(let k=0;k<3;k++){if(!TX.some(o=>o.t<.4&&Math.abs(o.y-y)<(o.size+sz)*.55&&Math.abs(o.x-x)<String(o.s).length*o.size*.33+hw+6))break;y=Math.max(24,y-sz*1.1)}}TX.push({x,y,s,col,size:size||14,t:0,life:life||.8,vy:-50})}
const numS=(v,c)=>(v>=10?fmt(v):v.toFixed(v<1?1:0).replace(/\.0$/,''))+(c?'!':'');
function num(x,y,v,crit){for(let i=TX.length-1,j=0;i>=0&&j<10;i--,j++){const q=TX[i];if(q.n&&q.t<.14&&Math.abs(q.x-x)<20&&Math.abs(q.y-y)<20){q.v+=v;if(crit&&!q.c){q.c=1;q.col='#ffd25a';q.size=16;q.life=.75}q.s=numS(q.v,q.c);return}}
  if(TX.length>55&&!crit)return;TX.push({x:x+rr(-7,7),y,v,c:crit?1:0,s:numS(v,crit),col:crit?'#ffd25a':'#ffffff',size:crit?16:10,t:0,life:crit?.75:.5,vy:-70,n:1})}
function shake(a){shakeA=Math.min(18,shakeA+a*.7)}
function flash(c,a){if(!G.set.flash)a*=.25;flashC=c;flashA=Math.max(flashA,a)}
function updFx(dt){
  for(const p of PT){p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.k===2)p.rot+=p.vr*dt;const f=Math.exp(-p.drag*dt);p.vx*=f;p.vy*=f;p.life-=dt}filterInPlace(PT,p=>p.life>0);
  for(const t of TX){t.t+=dt;t.y+=t.vy*dt;t.vy*=Math.exp(-3*dt)}filterInPlace(TX,t=>t.t<t.life);
  for(const r of RING)r.t+=dt;filterInPlace(RING,r=>r.t<r.life);if(CASQ.length)casTick(dt);
  for(const b of BOLT)b.t+=dt;filterInPlace(BOLT,b=>b.t<b.life);
  if(callout){callout.t+=dt;if(callout.t>1.1)callout=null}
  if(hero.emptyT>0)hero.emptyT-=dt;
}

/* ---------- main update ---------- */
function update(dt,rdt){
  gT+=dt;
  const wdt=dt*WK;/* 2.0: the world's step (TIME FOLD slows it, the comet keeps dt) */
  wT+=wdt;
  R.time+=dt;
  G.tot.time+=dt;
  const recOn=timeK()>0&&!collapsing;/* 2.0: record clocks stand still in a Super freeze and the Collapse */
  if(recOn)R.rp=(R.rp||0)+rdt/TSPD;
  G.tot.rt=(G.tot.rt||0)+rdt/TSPD;
  if(recOn&&R.rush&&WV&&WV.phase==='fight')R.rt=(R.rt||0)+rdt/TSPD;
  if(banner){
    banner.t+=rdt;
    if(banner.t>(banner.life||2.3))banner=null
  }
  if(aim)pullTaut();
  stillNow=!!(WV&&WV.sp==='still'&&WV.phase==='fight'&&hero.blaze&&!aim);
  if(WV&&WV.sp==='still'&&WV.phase==='fight'&&WV.spent>=WV.budget)stillThaw();
  if(WV&&WV.phase==='fight')loneWarden();
  updSpawner(wdt);
  updObs(wdt);
  if(HAZ.length)updHaz(wdt);
  if(WV.sp)updSurp(wdt);
  if(WV.phase==='fight'&&!WV.boss&&prLv()>=PR_FRONT)updFront(wdt);
  if(hero.charges<S.charges){
    hero.chargeT+=dt*S.regen*(hero.ocT>0?3:1);
    if(hero.chargeT>=1){
      hero.chargeT=0;
      hero.charges++;
      sfx('charge',{vol:.3})
    }
  }else hero.chargeT=0;
  if(hero.inv>0)hero.inv-=dt;
  if(hero.buf){if(gT>hero.buf.t)hero.buf=null;else if(hero.charges>=1&&!aim){
    const b=hero.buf;
    hero.buf=null;
    flick(b.dx,b.dy,b.pow)
  }}
  if(R.stormT>0){
    const su=supStep(dt,rdt);/* 2.0 lane S: a hero's Super runs its own clock (freeze, aim, slam, run, release); 0 = classic STORM */
    if(!su)R.stormT-=dt;
    const sp=Math.hypot(hero.vx,hero.vy),mn=S.vmax*S.blazeFrac*1.35;
    if(su<2&&sp>1&&sp<mn){
      hero.vx*=mn/sp;
      hero.vy*=mn/sp
    }
    if(su<2&&rnd()<.5)burst(hero.x,hero.y,heroCol(),1,120);
    if(!su&&R.stormT<=0){
      R.stormT=0;
      sfx('focusOut');
      txt(hero.x,hero.y-30,'STORM OVER','#ffffff',13,.8);
      mus('setIntensity',.6)
    }
    stormUI()
  }
  if(lv('aegis')&&!R.aegis){
    R.aegisT+=dt;
    if(R.aegisT>=25-5*lv('aegis')){
      R.aegis=true;
      R.aegisT=0;
      sfx('shield',{vol:.35});
      updHUD(true)
    }
  }
  for(let i=0;i<COM.length;i++)updComet(COM[i],dt);
  const mg=lv('magnetar');
  if(mg&&hero.blaze){
    const rad=(70+20*mg)*(lv('slingshot')?2:1);
    for(const e of E){
      if(e.dead||e.spawnT>0||e.boss)continue;
      const dx=hero.x-e.x,dy=hero.y-e.y,q=Math.hypot(dx,dy);
      if(q<rad&&q>1){
        const f=900*dt*(1-q/rad)/e.mass;
        e.kx+=dx/q*f;
        e.ky+=dy/q*f
      }
    }
  }
  if(state!=='play')return;
  updMoons(wdt);
  for(let i=0;i<E.length;i++){
    const e=E[i];
    if(!e.dead)updEnemy(e,wdt)
  }
  separate();
  updSpark(wdt);
  updOc(wdt);
  updLs(wdt);
  updSpl(wdt);
  updBullets(wdt);
  updLasers(wdt);
  if(MRK.length)updMarks(wdt);
  updFire(wdt);
  updShards(wdt);
  FSH.emit('update',wdt,rdt,dt);
  hlSup(R.stormT>0);
  updHoles(wdt);
  if(state!=='play')return;
  if(R.core)R.core.t=(R.core.t||0)+dt;
  updPickups(wdt);
  updFx(dt);
  filterInPlace(E,e=>!e.dead);
  filterInPlace(COM,c=>!c.dead);
  updTally(rdt);
  if(R.chain!==lastChain){
    if(R.chain>lastChain)chainPulse=Math.max(chainPulse,1);
    lastChain=R.chain
  }
  chainPulse=Math.max(0,chainPulse-dt*6);
  if(hasPend()&&!R.rushDone&&!tempoHold()){
    R.pendT+=dt;
    if((!hero.blaze&&!(chainPop&&chainPop.t<chainPop.life-.15))||R.pendT>3){
      R.pendT=0;
      aim=null;
      mus('setSlowmo',false);
      openPending();
      return
    }
  }
  waveFlow(rdt);
}

/* ---------- loop ---------- */
let pfAvg=.004,pfSlow=0,workMs=0,frozenT=0;
function applyGfx(){const lo=lowFx();PTMAX=lo?280:650;resize()}
function perfWatch(work){if(G.set.gfx!=='auto'||LOWFX||TSPD>1)return;pfAvg=pfAvg*.95+Math.min(work,.1)*.05;if(pfAvg>.014)pfSlow+=1/60;else pfSlow=Math.max(0,pfSlow-1/120);if(pfSlow>4){LOWFX=true;applyGfx();if(TEST)window.__lowfx=1}}
let dcSlow=0;
/* Last Heart (1.2.36): at 1 heart (of more than 1) the music goes muffled and a soft heartbeat keeps time on beats 1 and 3;
   a heal that lifts you out of it breathes in. Sound only: no rewards, no rnd() draws. Off outside play (pause, cards, run over). */
let lhOn=false,lhT=0,lhK=0;/* lhK 0..1: how far the comet trail has drained (1.2.42), 0.4 s each way */
function lastHeart(rdt){
  const on=state==='play'&&!!R&&!!S&&R.hp===1&&S.maxHp>1;
  if(state==='play'||!R)lhK=on?Math.min(1,lhK+rdt/.4):Math.max(0,lhK-rdt/.4);
  if(on!==lhOn){
    if(!on&&state==='play'&&R&&R.hp>1)sfx('breathIn');
    lhOn=on;lhT=0;mus('setLastHeart',on);
  }
  if(on&&!(G.set.music>0&&window.FXA&&FXA.music&&FXA.music.playing)){lhT-=rdt;if(lhT<=0){lhT=.95;sfx('heartbeat',{vol:.8})}}
}
/* Pressure you can hear (1.2.39): the battle and boss music run one gear (+1% tempo) per Pressure level. A heart lost mid-wave
   drops the gear at once to where the clear will leave your Pressure (2 per heart), so you hear it go and want it back. Sound only. */
let drvN=-1;
function prDrive(){
  const p=R?prLv():0,g=R&&WV&&WV.phase==='fight'?Math.max(0,p-2*(R.hitN|0)):p;
  if(g!==drvN){drvN=g;mus('setDrive',g)}
}
function frame(t){
  requestAnimationFrame(frame);
  const now=t/1000;
  const rdt=Math.min(.05,Math.max(0,now-(lastT||now)));
  lastT=now;
  try{
    lastHeart(rdt);
    prDrive();
    if(state==='play'){
      let target=1;
      if(aim&&hero.focus>0&&!FSH.claim('aimSlow',rdt)){
        target=.12;
        if(!(lv('chrono')&&R.chain>=10))hero.focus=Math.max(0,hero.focus-rdt);
        if(hero.focus<=0){
          sfx('focusOut',{vol:.4});
          mus('setSlowmo',false)
        }
      }
      else if(!aim)hero.focus=Math.min(S.focus,hero.focus+rdt*S.focusRegen);
      ts+=(target-ts)*Math.min(1,rdt*(target<ts?28:9));
      let k=ts*finalStrike(rdt);
      if(hitstop>0){
        hitstop-=rdt;
        k*=.07
      }
      if(killcam>0){
        killcam-=rdt;
        k*=.3;
        if(killcam<=0){
          kcZ=null;
          kcFS=0
        }
      }
      k*=timeK();/* 2.0: Super freeze, Titan's aim, the Collapse */
      if(DCAP>2&&DPR>2&&G.set.gfx==='auto'&&TSPD===1&&!document.hidden){
        dcSlow=rdt>.0205?dcSlow+rdt:Math.max(0,dcSlow-rdt*.5);
        if(dcSlow>3){
          DCAP=2;
          dcSlow=0;
          resize()
        }
      }
      const w0=performance.now();
      for(let i=0;i<TSPD&&state==='play';i++)update(rdt*k,rdt);
      hudTick(rdt);
      workMs=performance.now()-w0;
    }else if(state==='home')homeTick(rdt);
    else if(state==='over'&&hero){
      gT+=rdt*.25;
      wT+=rdt*.25;
      updFx(rdt*.35)
    }
    /* phones stop redrawing a frozen scene to save battery; the desktop build keeps presenting frames so the Steam overlay stays live */
    if(!DESK&&(state==='pause'||state==='cards')){
      if(!frozenT)frozenT=now;
      if(now-frozenT>.6&&!bgDirty)return
    }else frozenT=0;
    const r0=performance.now();
    render(rdt);
    if(state==='play')perfWatch((workMs+performance.now()-r0)/1000);
  }catch(err){
    console.error(err);
    if(TEST)window.__err=(window.__err||'')+err.stack+'\n'
  }
}
