'use strict';
/* Flickstorm depth update: Heat rules, hero mastery marks, titles, run badges, records, Daily Rift history.
   Loaded after desk.js and before ui.js. Data tables and helpers only; game.js and ui.js call into them at a few marked places.
   Text: names and descriptions are stored in English (they are the keys of the language tables) and translated where they are shown. */

/* ---------- Heat: ten named rules. Heat N plays every rule from 1 to N ---------- */
const HEAT_RULES=[null,
  {n:'Elite Guard',     d:'An extra elite joins every wave from wave 3. It drops no chest'},
  {n:'Early Arrivals',  d:'New enemy kinds show up 3 waves earlier'},
  {n:'Dark Tide',       d:'Dark orbs start at wave 8 instead of 16'},
  {n:'Thin Mending',    d:'Hearts drop half as often. Siphon needs twice the kills and Rejuvenate twice the waves. Patch Kit and springs heal 1 heart'},
  {n:'Wild Rift',       d:'From wave 6, any region hazard can appear in any wave'},
  {n:'Twin Affixes',    d:'Elites carry two affixes from wave 8 instead of 18'},
  {n:'Tight Draft',     d:'Banishes and your Workshop rerolls are switched off'},
  {n:'Hard Hits',       d:'From wave 21, anything that hits you while you are slow costs 2 hearts'},
  {n:'Desperate Bosses',d:'Bosses turn desperate at half health instead of a quarter'},
  {n:'Twin Finale',     d:'Wave 30 brings Eclipse and The Carrier together, each at 75% health'},
];
/* what every Heat level adds on top of its rule (Heat 0 multiplies everything by 1) */
const HEAT_STEP={hp:.25,spd:.03,bud:.1,gold:.2};
/* is Heat rule n in force for the current run (Daily Rift and Boss Rush always play at Heat 0) */
const hr=n=>!!R&&(R.heat|0)>=n;
const heatStepTxt=()=>T('Each level also adds +{0}% enemy health (half that for bosses), +{1}% enemy speed, +{2}% enemies, +{3}% gold and +25% score.',Math.round(HEAT_STEP.hp*100),Math.round(HEAT_STEP.spd*100),Math.round(HEAT_STEP.bud*100),Math.round(HEAT_STEP.gold*100));
/* card and door texts follow Thin Mending */
{const pd=CARDS.patch.d,sd=DOOR_REW.spring.d;CARDS.patch.d=()=>thinM()?T('Heal 1 heart (Thin Mending)'):pd();DOOR_REW.spring.d=()=>thinM()?T('Heal 1 heart (Thin Mending)'):sd()}

/* ---------- hero mastery: a mark for winning on Heat 3, 6 and 10 with each hero ---------- */
const MARK_LV=[3,6,10];
const MARK_TITLE={nova:N_('Steady Hand'),ember:N_('Firestarter'),volt:N_('Live Wire'),titan:N_('Heavyweight'),rico:N_('Bank Shot'),sage:N_('Relic Keeper'),jinx:N_('Lucky Devil')};
/* Heat 6 mark: a comet skin in the existing skin system (comet colour + spark colour, from the game's palette) */
const MARK_SKIN={nova:[N_('Pearl'),'#f4ecdc','#39cfc0'],ember:[N_('Flare'),'#f0524b','#ffcf3f'],volt:[N_('Arc'),'#58a6ff','#ffcf3f'],titan:[N_('Royal'),'#b388ff','#f0524b'],rico:[N_('Bumper'),'#93dc4f','#58a6ff'],sage:[N_('Halo'),'#ffcf3f','#f4ecdc'],jinx:[N_('Hex'),'#39cfc0','#b388ff']};
for(const h in MARK_SKIN){const s=MARK_SKIN[h];SKINS['m_'+h]={n:s[0],col:s[1],pt:s[2],mark:h}}
function markRw(h,L){return L===3?T('Title: {0}',MARK_TITLE[h]?T(MARK_TITLE[h]):''):L===6?T('Comet skin: {0}',MARK_SKIN[h]?T(MARK_SKIN[h][0]):''):T('Storm crown on {0}',HEROES[h]?HEROES[h].name:'')}
function grantMark(h,L){G.mk[h+L]=1;if(L===3){G.titles['m_'+h]=1;if(!G.title)G.title='m_'+h}else if(L===6)G.skins['m_'+h]=1}
const skinHow=k=>{const s=SKINS[k];return s&&s.how?s.how():s&&s.mark?T('Win on Heat 6 with {0} to unlock this skin',HEROES[s.mark].name):T('Earn the matching trophy to unlock this skin')};

/* ---------- titles: shown under the hero name and on the share line ---------- */
const TITLES={};
for(const h in MARK_TITLE)TITLES['m_'+h]={n:MARK_TITLE[h],how:'Win on Heat 3 with '+HEROES[h].name,hero:h};
/* how to earn a title, in the player's language */
const titleHow=k=>{const t=TITLES[k];return t.hero?T('Win on Heat 3 with {0}',HEROES[t.hero].name):T(t.how)};
Object.assign(TITLES,{
  deep40:{n:'Abyss Diver', how:N_('Reach wave 40 in endless')},
  deep50:{n:'Void Walker', how:N_('Reach wave 50 in endless')},
  deep60:{n:'Unfathomable',how:N_('Reach wave 60 in endless')},
  heat6: {n:'Heatseeker',  how:N_('Unlock Heat 6')},
  heat10:{n:'Stormbreaker',how:N_('Win on Heat 10')},
  seven: {n:'Seven Stars', how:N_('Earn a Heat 3 mark with all seven heroes')},
  rift7: {n:'Rift Regular',how:N_('Play 7 counted Daily Rifts')},
  mis50: {n:'Taskmaster',  how:N_('Complete 50 missions')},
  bdg6:  {n:'Decorated',   how:N_('Earn 6 different badges')},
  pr10:  {n:'Cool Head',   how:N_('Reach Pressure 10')},
  pr15:  {n:'Stormchaser', how:N_('Reach Pressure 15')},
  cas10: {n:'Chain Reactor',how:N_('Set off a cascade of 10 blasts')},
});
/* the chosen title, translated: it is shown on the title screen and in the share text */
const titleName=()=>G.title&&TITLES[G.title]&&G.titles&&G.titles[G.title]?T(TITLES[G.title].n):'';

/* ---------- new trophies: they pay titles, never gold ---------- */
ACH.push(
  {id:'deep40',n:'Into the Void',   d:'Reach wave 40 in endless',        c:g=>((g.rec&&g.rec.end)|0)>=40,rw:{title:'deep40'}},
  {id:'deep50',n:'Deep Storm',      d:'Reach wave 50 in endless',        c:g=>((g.rec&&g.rec.end)|0)>=50,rw:{title:'deep50'}},
  {id:'deep60',n:'Bottomless',      d:'Reach wave 60 in endless',        c:g=>((g.rec&&g.rec.end)|0)>=60,rw:{title:'deep60'}},
  {id:'heat6', n:'Heatseeker',      d:'Unlock Heat 6',                   c:g=>g.heatMax>=6,rw:{title:'heat6'}},
  {id:'heat10',n:'Eye of the Storm',d:'Win on Heat 10',                  c:g=>maxWon(g)>=10,rw:{title:'heat10'}},
  {id:'seven', n:'Seven Stars',     d:'Earn a Heat 3 mark with all seven heroes',c:g=>Object.keys(MARK_TITLE).every(h=>g.mk&&g.mk[h+'3']),rw:{title:'seven'}},
  {id:'rift7', n:'Rift Regular',    d:'Play 7 counted Daily Rifts',      c:g=>((g.rift&&g.rift.n)|0)>=7,rw:{title:'rift7'}},
  {id:'mis50', n:'Taskmaster',      d:'Complete 50 missions',            c:g=>(g.mdone|0)>=50,rw:{title:'mis50'}},
  {id:'bdg6',  n:'Decorated',       d:'Earn 6 different badges',         c:g=>Object.keys(g.bdg||{}).length>=6,rw:{title:'bdg6'}},
);
/* 1.2.12: Pressure trophies. They read the record (G.rec.pr, kept at the end of each run), so a save that already
   climbed gets them on the next check; the top one pays a comet skin in the storm's colours */
SKINS.supercell={n:'Supercell',col:'#7a8cff',pt:'#ffcf3f'};
const PR_TRO=[[10,'pr10'],[15,'pr15'],[20,'pr20']],prRec=g=>(g.rec&&g.rec.pr)|0;
ACH.push(
  {id:'pr10',  n:'Under Pressure',  d:'Reach Pressure 10',               c:g=>prRec(g)>=10,rw:{title:'pr10'}},
  {id:'pr15',  n:'Front Runner',    d:'Reach Pressure 15',               c:g=>prRec(g)>=15,rw:{title:'pr15'}},
  {id:'pr20',  n:'Top of the Storm',d:'Reach Pressure 20',               c:g=>prRec(g)>=20,rw:{skin:'supercell'}},
);
/* 1.2.25: the biggest Chain Reaction cascade is a record (G.rec.cas, kept at the end of each run) with a title trophy at 10 blasts */
const casRec=g=>(g.rec&&g.rec.cas)|0;
ACH.push({id:'cas10',n:'Chain Reactor',d:'Set off a cascade of 10 blasts',c:g=>casRec(g)>=10,rw:{title:'cas10'}});
/* trophy progress for the goal list: [now, target] */
const ACHP={first:g=>[g.tot.ends|0,1],chain25:g=>[g.bestChain,25],boss1:g=>[g.tot.bosses|0,1],risk:g=>[g.tot.risky|0,10],fusion:g=>[g.tot.fusions|0,1],w20:g=>[g.best,20],bounce:g=>[g.tot.bounces|0,2500],chests:g=>[g.tot.chests|0,25],
  chain60:g=>[g.bestChain,60],relics:g=>[g.tot.relics|0,5],lv25:g=>[g.bestLevel|0,25],kills:g=>[g.tot.kills|0,5000],roster:g=>[Object.keys(HEROES).filter(h=>g.heroes[h]).length,Object.keys(HEROES).length],
  codex:g=>[Object.keys(EN).filter(k=>g.seen&&g.seen[k]).length,Object.keys(EN).length],rush:g=>[g.bestRush|0,4],heat3:g=>[g.heatMax,3],
  deep40:g=>g.wins?[Math.max(30,(g.rec.end|0))-30,10]:[0,1],deep50:g=>(g.rec.end|0)>=40?[(g.rec.end|0)-30,20]:[0,1],deep60:g=>(g.rec.end|0)>=50?[(g.rec.end|0)-30,30]:[0,1],
  heat6:g=>[g.heatMax,6],heat10:g=>[Math.max(0,maxWon(g)),10],seven:g=>[Object.keys(MARK_TITLE).filter(h=>g.mk[h+'3']).length,7],rift7:g=>[(g.rift&&g.rift.n)|0,7],mis50:g=>[g.mdone|0,50],bdg6:g=>[Object.keys(g.bdg||{}).length,6],
  pr10:g=>[prRec(g),10],pr15:g=>[prRec(g),15],pr20:g=>[prRec(g),20],cas10:g=>[casRec(g),10]};
/* 2.0.0 (drop a, Ia): Wrecker (LEVELED! on 10 forts) and Maelstrom (a MAELSTROM RELEASE). They pay titles and are listed only
   while their feature ships (V2 ship table), so a build with a lane switched off shows no trophy nobody can earn */
const relRec=g=>{const r=(g.rec&&g.rec.rel)||{};let m=0;for(const k in r)m=Math.max(m,r[k]|0);return m};
if(V2.wreck){TITLES.lvl10={n:'Wrecker',how:N_('Get LEVELED! on 10 forts')};ACH.push({id:'lvl10',n:'Wrecker',d:'Get LEVELED! on 10 forts',c:g=>((g.tot&&g.tot.lvl)|0)>=10,rw:{title:'lvl10'}});ACHP.lvl10=g=>[(g.tot.lvl|0),10]}
if(V2.super){TITLES.mael={n:'Maelstrom',how:N_('Set off a MAELSTROM RELEASE')};ACH.push({id:'mael',n:'Maelstrom',d:'Set off a MAELSTROM RELEASE',c:g=>relRec(g)>=60,rw:{title:'mael'}});ACHP.mael=g=>[relRec(g),60]}

/* ---------- end-of-run badges: what was unusual about this run (at most three, the rarer first) ---------- */
const BLITZ_S=14*60;
const BADGES=[
  {id:'blitz',    n:'Blitz',      i:'timer',   d:'Win in under 14 minutes of play'},
  {id:'gambler',  n:'Cursed Champion',    i:'flip',    d:'Win holding a curse you picked'},
  {id:'lean',     n:'Lean Build', i:'card',    d:'Win holding 8 or fewer abilities'},
  {id:'ghost',    n:'Ghost',      i:'shield',  d:'Clear 10 waves in a row without getting hit'},
  {id:'untouched',n:'Untouched',  i:'skull',   d:'Beat a boss without getting hit'},
  {id:'calm',     n:'Calm Path',  i:'calm',    d:'Win without taking a dangerous or ??? door'},
  {id:'pure',     n:'Purist',     i:'circle',  d:'Win without a fusion'},
  {id:'precise',  n:'Precision',  i:'target',  d:'Land 5 PERFECT re-flicks in one wave'},
  {id:'chain100', n:'Storm Chain',i:'momentum',d:'Make a 100 chain'},
];
function badgeTest(id,won){const ab=Object.keys(R.cards).filter(k=>CARDS[k]&&CARDS[k].k==='a').length;
  switch(id){case 'blitz':return won&&!R.quick&&(R.rp||0)>0&&R.rp<BLITZ_S;case 'gambler':return won&&!!R.cursePick;case 'lean':return won&&ab<=8;case 'ghost':return(R.nohitB|0)>=10;case 'untouched':return(R.bossClean|0)>0;
    case 'calm':return won&&!(R.riskT|0);case 'pure':return won&&!Object.keys(R.cards).some(k=>CARDS[k]&&CARDS[k].k==='f');case 'precise':return(R.perfW|0)>=5;case 'chain100':return R.bestChain>=100}return false}

/* ---------- Daily Rift: lists frozen by id, so every version and platform builds the same Rift from the same date ---------- */
const RIFT_H=['nova','ember','volt','titan','rico','sage','jinx'];
const RIFT_M=['events','elites','glass','speed','luck','swarm','pinball','warp','lava'];
const RIFT_C=['ricochet','momentum','arc','fire','shards','moons','shock','frost','venom','twin','detonate','reaper','aegis','siphon','phase','kcharge','star','hole','mend','boom','magnetar'];
const RIFT_BAD={'warp,lava':1,'lava,warp':1,'swarm,events':1,'events,swarm':1};
const riftMods=d=>[d.mod,d.mod2].filter(Boolean).map(id=>DMODS.find(x=>x.id===id)).filter(Boolean);
const riftName=d=>riftMods(d).map(m=>T(m.n)).join(' + ');
const RIFT_DAYS=30;

/* ---------- save data ---------- */
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/* wins (wb) and best wave (bw) per hero, one slot per Heat 0..10 */
function heatArr(k,h){const m=G[k];return m[h]||(m[h]=[0,0,0,0,0,0,0,0,0,0,0])}
function maxWon(g){let m=-1;const wb=g&&g.wb||{};for(const h in wb){const a=wb[h];if(Array.isArray(a))for(let i=0;i<a.length;i++)if(a[i]>0&&i>m)m=i}return m}
function bestAt(H,h){let b=0;for(const k of h?[h]:Object.keys(G.bw))b=Math.max(b,(G.bw[k]||[])[H]|0);return b}
function ensureDepth(){
  for(const k of ['wb','bw','rec','mk','titles','bdg'])if(!isObj(G[k]))G[k]={};
  if(!Array.isArray(G.rh))G.rh=[];
  if(G.hist!==undefined)G.hist=Array.isArray(G.hist)?G.hist.filter(isObj):[];
  for(const k of ['heat','heatMax'])G[k]=clamp(Math.floor(+G[k]||0),0,10);
  for(const k of ['wb','bw'])for(const h in G[k]){
    const a=G[k][h];
    if(!HEROES[h]||!Array.isArray(a)){
      delete G[k][h];
      continue
    }
    for(let i=0;i<11;i++)a[i]=Math.max(0,Math.floor(+a[i]||0));
    a.length=11
  }
  const r=G.rec;
  if(!isObj(r.endBy))r.endBy={};
  if(!isObj(r.bp))r.bp={};
  for(const k in r.bp)if(typeof r.bp[k]!=='number'||!(r.bp[k]>=0&&r.bp[k]<=99))delete r.bp[k];
  if(!isObj(r.rush))r.rush={};
  if(!isObj(r.rel))r.rel={};/* 2.0: biggest RELEASE per hero (lane S) */
  if(r.fast!==undefined&&!(isObj(r.fast)&&r.fast.t>0))delete r.fast;
  if(typeof r.hw0!=='number')r.hw0=-1;
  if(typeof r.pr!=='number'||!(r.pr>=0))r.pr=0;
  if(typeof r.cas!=='number'||!(r.cas>=0))r.cas=0;
  paceFix(r);
  if(typeof stockFix==='function')stockFix();
  G.rh=G.rh.filter(x=>isObj(x)&&typeof x.k==='string'&&/^\d{4}-\d{1,2}-\d{1,2}$/.test(x.k)).slice(-RIFT_DAYS);
  if(G.rbest!==undefined&&!(isObj(G.rbest)&&typeof G.rbest.k==='string'))delete G.rbest;
  if(typeof G.dtry!=='string')G.dtry='';
  if(typeof G.title!=='string'||!TITLES[G.title]||!G.titles[G.title])G.title='';
  ensureOmen();
  /* surprise waves (game.js): their bad-luck counter */
  if(typeof ensureSurp==='function')ensureSurp();
}
/* first load after the update: fill the new records from what the save already knows. Nothing is taken away. */
function depthMigrate(raw){
  ensureDepth();
  if(raw&&(raw.sv|0)>=2)return;
  /* the 12 most recent runs give best wave per hero and Heat; a run that went past wave 30 was a win */
  for(const r of (G.hist||[])){if(!r||!HEROES[r.h]||r.r||r.d)continue;const H=clamp(r.heat|0,0,10),w=r.w|0;const b=heatArr('bw',r.h);if(w>b[H])b[H]=w;
    if(w>30){heatArr('wb',r.h)[H]++;for(const L of MARK_LV)if(H>=L&&!G.mk[r.h+L])grantMark(r.h,L)}}
  /* endless depth from the best wave per hero (normal runs) */
  const bb=G.bestBy||{};let deep=0;for(const h in bb)if(HEROES[h]&&(bb[h]|0)>30){G.rec.endBy[h]=Math.max(G.rec.endBy[h]|0,bb[h]|0);deep=Math.max(deep,bb[h]|0)}
  if(!deep&&(G.best|0)>30&&!Object.keys(bb).length)deep=G.best|0;
  if(deep>(G.rec.end|0))G.rec.end=deep;
  /* wins from before the update: the hero is not known, so they are shown as one "earlier" row in the mastery grid */
  G.rec.hw0=G.heatMax>=2?Math.min(10,G.heatMax-1):(G.wins|0)>0?0:-1;
  /* the Daily Rift result already counted (its date gives back the hero and twist) */
  const rf=G.rift||{},db=G.dailyBest||{};
  if(rf.last&&db[rf.last]&&typeof dayGap==='function'&&dayGap(rf.last)<RIFT_DAYS&&!G.rh.some(x=>x.k===rf.last)){const p=String(rf.last).split('-').map(Number),sp=dailySpec(new Date(p[0],p[1]-1,p[2],12));G.rh.push({k:rf.last,w:db[rf.last]|0,h:sp.hero,m:[sp.mod]});if(!G.rbest||(db[rf.last]|0)>(G.rbest.w|0))G.rbest={k:rf.last,w:db[rf.last]|0,h:sp.hero}}
  if(typeof dayKey==='function'&&rf.last===dayKey())G.dtry=rf.last;
  if((G.tot.bosses|0)>=1)G.hints.rushU=1;
  G.sv=2;
}

/* ---------- hooks called by the game ---------- */
/* showVictory, once per run: record the win, the fastest win and any marks it earns */
function depthWin(){ensureDepth();if(R.daily||R.rush)return;
  const h=R.hero,H=clamp(R.heat|0,0,10);heatArr('wb',h)[H]++;
  const b=heatArr('bw',h);if(30>b[H])b[H]=30;
  const t=Math.round(R.rp||0);if(t>0&&!R.quick&&(!G.rec.fast||t<G.rec.fast.t)){G.rec.fast={t,h,heat:H};R.newFast=1}
  /* an omen's best win: the highest Heat it was won on */
  if(R.omen&&OMEN[R.omen]){const w=G.om.won,o=w[R.omen];if(o==null||H>o){w[R.omen]=H;R.omNew=1}}
  for(const L of MARK_LV)if(H>=L&&!G.mk[h+L]){grantMark(h,L);(R.mkNew=R.mkNew||[]).push(L);tel('mark',{hero:h,heat:L})}}
/* text lines for the victory screen */
function depthWinLines(hm0){const out=[],H=R.heat|0;
  if(G.heatMax>hm0){out.push(T('<b style="color:var(--org)">Heat {0} unlocked</b>: {1}. {2}.',G.heatMax,esc(T(HEAT_RULES[G.heatMax].n)),esc(T(HEAT_RULES[G.heatMax].d))));tel('heat_unlock',{heat:G.heatMax})}
  else if(!R.daily&&H>=10)out.push(T('<b style="color:var(--org)">Heat 10 conquered.</b> There is no higher Heat.'));
  else if(!R.daily&&G.heatMax<10&&H<G.heatMax)out.push(T('Win on Heat {0} to unlock Heat {1}.',G.heatMax,G.heatMax+1));
  for(const L of R.mkNew||[])out.push(T('<b style="color:var(--yel)">Mark earned: {0} on Heat {1}</b> · {2}',esc(HEROES[R.hero].name),L,esc(markRw(R.hero,L))));
  if(R.newFast)out.push(T('New record: fastest win, {0}',mmss(G.rec.fast.t)));
  if(R.omen&&OMEN[R.omen])out.push(T('<b style="color:var(--vio)">Omen won: {0}</b> on Heat {1}',esc(T(OMEN[R.omen].n)),H));
  return out.join('<br>')}
const mmss=s=>{s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function riftRecord(){const k=R.daily;G.dtry=k;let e=G.rh.find(x=>x.k===k);
  if(!e){e={k,w:0,h:R.hero,m:[R.dmod,R.dmod2].filter(Boolean)};G.rh.push(e)}
  e.w=Math.max(e.w|0,R.wave);e.b=(R.badges||[]).length;if(R.won)e.v=1;
  G.rh=G.rh.filter(x=>typeof dayGap!=='function'||dayGap(x.k)<RIFT_DAYS).slice(-RIFT_DAYS);
  if(!G.rbest||e.w>(G.rbest.w|0)){G.rbest={k,w:e.w,h:R.hero};R.newRiftBest=1}}
/* 1.2.37 Split Pace: every wave clear from wave 5 shows your score against your reference run at the same wave (the
   best-scoring normal run since 1.2.37; the first one finished becomes it). One to three waves before your best wave it counts
   the waves left; the wave your last normal run fell on says so at its start, and clearing it stamps AVENGED once. Normal runs
   only (no Daily Rift, no Boss Rush). Feel only: no rewards, no rnd() draws.
   G.rec.spl: {s: score at the clear of wave 1, 2, ...; f: that run's final score; fw: the wave the last run fell on, 0 if none} */
const PACE_MAX=80;
function paceFix(r){const o=r.spl;if(!isObj(o)||!Array.isArray(o.s)){r.spl={s:[],f:0,fw:0};return}
  o.s=Array.from(o.s.slice(0,PACE_MAX),x=>Math.max(0,Math.floor(+x||0)));o.f=Math.max(0,Math.floor(+o.f||0));o.fw=Math.max(0,Math.floor(+o.fw||0))}
const paceOk=()=>!!R&&!R.daily&&!R.rush&&!climbRun();
function paceRec(){if(!isObj(G.rec))G.rec={};if(!isObj(G.rec.spl)||!Array.isArray(G.rec.spl.s))G.rec.spl={s:[],f:0,fw:0};return G.rec.spl}
/* startWave, after the banner is set */
function paceStart(w){if(!paceOk()||!banner)return;const fw=paceRec().fw;if(fw>=3&&w===fw&&!R.splAv&&!banner.sub2)banner.sub2=T('Your last run ended here')}
/* waveCleared, after the clear banner is set */
function paceClear(v){if(!paceOk())return;const w=v.w,sc=runScore(),S0=paceRec(),parts=[];if(!Array.isArray(R.spl))R.spl=[];if(w<=PACE_MAX)R.spl[w-1]=sc;
  if(w>=5){const b=S0.s[w-1]|0;if(b>0){const d=sc-b;parts.push(T('{0} vs your best run',(d>=0?'+':'-')+fmt(Math.abs(d))))}}
  const n=(G.best|0)-w;if((G.best|0)>=5&&n>=1&&n<=3)parts.push(TN('{n} wave to your best|{n} waves to your best',n));
  if(banner&&parts.length&&!banner.sub2)banner.sub2=parts.join(' · ');
  if(S0.fw>=3&&w===S0.fw&&!R.splAv){R.splAv=1;if(banner){banner.rec=T('AVENGED');banner.recHot=1;banner.life=Math.max(banner.life||2.3,3)}
    RING.push({x:AW/2,y:AH*.36,r0:24,r1:AW*.55,t:0,life:.6,col:'#ffd25a',w:7});haptic(40);setTimeout(()=>sfx('legend',{vol:.6}),380)}}
/* depthRunEnd: a normal run that scores more than the reference becomes it; the wave it fell on (0 for a finished run) is kept */
function paceEnd(){if(!paceOk())return;const S0=paceRec(),f=runScore();
  if(Array.isArray(R.spl)&&R.spl.length&&(f>S0.f||!S0.s.length)){S0.s=Array.from(R.spl.slice(0,PACE_MAX),x=>x|0);S0.f=f}
  S0.fw=R.hp<=0?R.wave|0:0}
/* 1.2.35 Boss record bar: dying on a boss wave keeps how much of the boss's health you took, best per boss wave (G.rec.bp,
   key 'w10', 'w20', ...; the Heat 10 Twin Finale is 'w30t'). The boss intro shows it, passing it mid-fight says so */
const bpKey=v=>v&&v.boss?(typeof lnBpKey==='function'&&lnBpKey(v))||'w'+v.w+(v.twin?'t':''):'';/* lands: off its home slot a boss keys by boss and slot (lnBpKey) */
function bossPct(v){if(!v||!v.boss)return -1;let hp=0,mx=0;for(const e of v.twin||[v.boss0]){if(!e)continue;mx+=e.maxHp;hp+=e.dead?0:Math.max(0,e.hp)}return mx>0?clamp(Math.floor(100*(1-hp/mx)+1e-6),0,99):-1}
function bpBest(v){const r=G.rec&&G.rec.bp,k=bpKey(v);return r&&k&&typeof r[k]==='number'?r[k]:0}
function bossName(v){const bs=(v.twin||[v.boss0]).filter(Boolean);return bs.length?bs.map(e=>T(e.name)).join(' + '):T(BOSSES[bossIdx(v.w)].name)}
/* Boss record bar (1.2.54): under the boss row, the boss that ended the run drawn as its health bar: the part taken this run,
   a gold tick at the best from before this run, notches where it turned ENRAGED (half health) and DESPERATION (a quarter
   left, or half at Heat 9+, where the two meet); the Twin Finale (two bosses on one bar) gets no notches. HTML only. */
function bossBar(v,p,b){
  const n=v.twin?[]:phNotches(v.boss0);/* 2.0: notches from the boss's phase data (e.ph) */
  return `<div class="bbar" data-p="${p}" data-b="${b}"><div class="bbB"><i class="bbF" style="width:${p}%"></i>${n.map(([x,k])=>`<i class="bbN${p>=x?' on':''}" style="left:${x}%"></i>`).join('')}${b>0?`<i class="bbX" style="left:${b}%"></i>`:''}</div>${n.length?`<div class="bbL">${n.map(([x,k])=>`<span class="${k==='ENRAGED'?'bbR':'bbD'}${p>=x?' on':''}" style="left:${x}%">${esc(T(k))}</span>`).join('')}</div>`:''}</div>`
}
/* gameOver, after the run's own records and before trophies: returns the rows to show on the run-over screen */
function depthRunEnd(){
  ensureDepth();
  const rows=[],h=R.hero,normal=!R.daily&&!R.rush,H=clamp(R.heat|0,0,10);
  paceEnd();
  if(normal){
    const b=heatArr('bw',h);
    if(R.wave>b[H]&&!qsNone())b[H]=R.wave
  }
  if(normal&&R.wave>30){
    if(R.wave>(G.rec.end|0)){
      if((G.rec.end|0)>30)rows.push(`<div class="mdone">${ico('globe')} ${T('New record: deepest endless wave, {0}',R.wave)}</div>`);
      G.rec.end=R.wave
    }
    if(R.wave>(G.rec.endBy[h]|0))G.rec.endBy[h]=R.wave
  }
  if(R.rush){
    const rb=G.rec.rush[h]||(G.rec.rush[h]={b:0,t:0});
    rb.b=Math.max(rb.b|0,R.bosses|0)
  }
  /* 1.2.7: the highest Pressure ever reached (any mode but Boss Rush, which has none); a line when an earlier record falls */
  if(!R.rush&&(R.prMax|0)>(G.rec.pr|0)){
    if((G.rec.pr|0)>0)rows.push(`<div class="mdone">${ico('up')} ${T('New record: highest Pressure, {0}',R.prMax|0)}</div>`);
    G.rec.pr=R.prMax|0
  }
  /* 1.2.25: the biggest cascade (3+ blasts); a line when an earlier record falls */
  if(!R.rush&&(R.casMax|0)>=3&&(R.casMax|0)>casRec(G)){
    if(casRec(G)>=3)rows.push(`<div class="mdone">${ico('detonate')} ${T('New record: biggest cascade, {0}',R.casMax|0)}</div>`);
    G.rec.cas=R.casMax|0
  }
  if(!R.rush&&R.hp<=0&&WV&&WV.boss&&!WV.bossDead){
    const p=bossPct(WV),k=bpKey(WV),b=bpBest(WV);
    if(p>=0&&k){
      const nm=esc(bossName(WV));
    if(p>b&&b>0)rows.push(`<div class="mdone">${ico('skull')} ${T('New best on {0}: {1}% of its health',nm,p)}</div>`);
    else rows.push(`<div class="mdone">${ico('skull')} ${T('{0}: {1}% of its health (best {2}%)',nm,p,Math.max(p,b))}</div>`);
    rows.push(bossBar(WV,p,b));
    if(p>b)G.rec.bp[k]=p
    }
  }
  const won=!!(R.won&&!R.rush),got=BADGES.filter(b=>{try{return badgeTest(b.id,won)}catch(e){return false}}).slice(0,3);
  R.badges=got.map(b=>b.id);
  for(const b of got)G.bdg[b.id]=(G.bdg[b.id]|0)+1;
  if(got.length){
    rows.push(`<div class="dbdg">${got.map(b=>`<span>${ico(b.i)} ${esc(T(b.n))}</span>`).join('')}</div>`);
    tel('badge',{ids:R.badges.join(','),mode:R.rush?'rush':R.daily?'daily':'normal'})
  }
  if(R.daily){if(R.prac)tel('rift_practice',{wave:R.wave|0});else{
    riftRecord();
    if(R.newRiftBest&&G.rh.length>1)rows.push(`<div class="mdone">${ico('sun')} ${T('New Daily Rift best: wave {0}',R.wave)}</div>`)
  }}
  for(const L of R.mkNew||[])rows.push(`<div class="mdone hero">${ico('star')} ${T('Mark: {0} on Heat {1} · {2}',esc(HEROES[h].name),L,esc(markRw(h,L)))}</div>`);
  if(!R.rush&&(G.tot.bosses|0)>=1&&!G.hints.rushU){
    G.hints.rushU=1;
    rows.push(`<div class="mdone hero">${ico('skull')} ${T('Boss Rush unlocked: all four bosses back to back. Find it on the title screen.')}</div>`)
  }
  if(!R.rush&&!R.daily&&omenOpen()&&!G.hints.omenU){
    G.hints.omenU=1;
    rows.push(`<div class="mdone hero">${ico('flag')} ${T('Omens unlocked: pick a rule for your next run after PLAY.')}</div>`)
  }
  if(!R.rush&&!R.daily&&quickOpen()&&!G.hints.qsU){
    G.hints.qsU=1;
    rows.push(`<div class="mdone hero">${ico('next')} ${T('Quick Start unlocked: begin at wave 11. Switch it on after PLAY.')}</div>`)
  }
  FSH.emit('runEnd',rows);/* 2.0: lanes add run-over rows (HTML strings) */
  return rows.join('')
}

/* ---------- goals ("Next up" and the title screen line) ---------- */
const wsFull=()=>WS.every(w=>(G.ws[w.id]||0)>=w.max);
function depthGoals(pr){ensureDepth();const hz=HEROES[G.hero]?G.hero:'nova',hn=HEROES[hz].name;
  if((G.wins|0)<1&&G.best>=10)pr.push({k:'win',ic:'crown',t:T('Win the storm: beat wave 30'),s:T('Best wave {0} / 30 · a fourth region lies beyond',Math.min(G.best,30)),p:Math.min(.999,G.best/30)});
  if((G.wins|0)>=1&&G.heatMax>=1&&G.heatMax<10){const H=G.heatMax,b=bestAt(H);pr.push({k:'heat',ic:'heat',t:T('Win on Heat {0} to unlock Heat {1}',H,H+1),s:T('Next rule: {0} · best on Heat {1}: wave {2} / 30',T(HEAT_RULES[H+1].n),H,b),p:Math.min(.999,b/30)})}
  /* the next mark: the chosen hero first, otherwise the owned hero with the lowest mark still open at an unlocked Heat */
  let mh=null,ml=99;for(const h of [hz].concat(Object.keys(HEROES).filter(x=>x!==hz))){if(!G.heroes[h])continue;const L=MARK_LV.find(L=>!G.mk[h+L]);if(L!=null&&L<=G.heatMax&&(h===hz||L<ml)){mh=h;ml=L;if(h===hz)break}}
  if(mh){const b=bestAt(ml,mh);pr.push({k:'mark',ic:'star',t:T('{0}: win on Heat {1} for a mark',HEROES[mh].name,ml),s:markRw(mh,ml)+' · '+T('best on Heat {0}: wave {1} / 30',ml,b),p:Math.min(.999,b/30)})}
  if((G.wins|0)>=1){const e=G.rec.end|0,TW=[40,50,60].find(x=>x>e);if(TW)pr.push({k:'deep',ic:'globe',t:T('Endless: reach wave {0}',TW),s:T('Deepest: wave {0} · pick Keep going after a win',Math.max(e,30)),p:Math.min(.999,Math.max(0,e-30)/(TW-30))})}
  /* 1.2.7: a Pressure goal once a run has reached any Pressure: 10, then 15, then 20 (the top) */
  /* 1.2.12: each step is a trophy, so the goal names its reward (and the nearest-trophy row below skips them) */
  {const p=G.rec.pr|0,TP=[10,15,20].find(x=>x>p);if(p>0&&TP){const a=ACH.find(x=>x.id==='pr'+TP);pr.push({k:'pres',ic:'up',t:T('Reach Pressure {0}',TP),s:T('Highest: {0} · clear waves without losing a heart to climb',p)+(a&&!G.ach[a.id]?' · '+achRw(a):''),p:Math.min(.999,p/TP)})}}
  if((G.tot.bosses|0)>=1){const rb=G.rec.rush[hz]||{};if(!(rb.t>0))pr.push({k:'rush',ic:'skull',t:T('Boss Rush with {0}: beat all 4 bosses',hn),s:T('Best with {0}: {1} / 4',hn,rb.b|0),p:Math.min(.999,(rb.b|0)/4)})}
  let bt=null;for(const a of ACH){if(G.ach[a.id]||!ACHP[a.id]||PR_TRO.some(x=>x[1]===a.id))continue;let v;try{v=ACHP[a.id](G)}catch(e){continue}const p=v[1]?Math.min(.999,Math.max(0,v[0])/v[1]):0;if(p<=0)continue;if(!bt||p>bt.p)bt={k:'tro',ic:'trophy',t:T('Trophy: {0}',T(a.n)),s:T(a.d)+' · '+fmt(Math.min(Math.max(0,v[0]),v[1]))+' / '+fmt(v[1]),p}}
  if(bt)pr.push(bt)}
/* once the Workshop is full, play goals come before gold rows */
function depthOrder(out,pr){pr.sort((a,b)=>b.p-a.p);if(!wsFull())return out.concat(pr);const gold=x=>x.k==='mis'||x.k==='cache'||x.k==='forge'||x.k==='ws';
  /* play goals in a fixed order: the next Heat, the next mark, endless depth, Boss Rush, the nearest trophy */
  const PRI={win:0,heat:1,mark:2,deep:3,pres:3.5,rush:4,tro:5},play=pr.filter(x=>!gold(x)).sort((a,b)=>(PRI[a.k]==null?9:PRI[a.k])-(PRI[b.k]==null?9:PRI[b.k])||b.p-a.p);
  return out.filter(x=>!gold(x)).concat(play,out.filter(gold),pr.filter(gold))}

/* ---------- screens ---------- */
function depthHomeTitle(){const t=titleName(),cr=G.mk&&G.mk[G.hero+'10'];return t||cr?`<div class="htitle">${cr?ico('crown')+' ':''}${esc(t)}</div>`:''}
function heroMarksHtml(id){if(!G.heroes[id])return'';const won=(G.wb&&G.wb[id])||[];let hw=-1;for(let i=0;i<11;i++)if(won[i]>0)hw=i;
  return`<div class="lk dmk">${MARK_LV.map(L=>`<span class="${G.mk[id+L]?'on':''}">${G.mk[id+L]?ico('check'):''}Heat ${L}</span>`).join('')}${hw>=0?`<em>${T('best win: Heat {0}',hw)}</em>`:''}</div>`}
function openHeat(){
  const rows=HEAT_RULES.map((r,i)=>{if(!r)return'';const open=i<=G.heatMax,on=i<=G.heat;return`<div class="hrule${on?' on':''}${open?'':' off'}"><b>${i}</b><div><div class="nm">${esc(T(r.n))}${on?' <i>'+T('in play')+'</i>':''}</div><div class="ds">${open?esc(T(r.d)):esc(T(r.d))+' · <u>'+T('win on Heat {0} to unlock',i-1)+'</u>'}</div></div></div>`}).join('');
  openSheet('Heat rules',`<div class="ovS" style="text-align:left;margin-top:0">${G.heat?T('Each Heat level adds one rule and keeps the ones below: Heat {0} plays rules 1 to {0}.',G.heat):T('Each Heat level adds one rule and keeps the ones below.')} ${heatStepTxt()} ${T('Daily Rift and Boss Rush always play at Heat 0.')}</div>${rows}<div class="ovS" style="text-align:left">${T('Win on your highest Heat to unlock the next. Heroes earn a mark for a win on Heat 3, 6 and 10.')}</div>`)}
function openRecords(){
  ensureDepth();
  const hs=Object.keys(HEROES),rec=G.rec;
  /* mastery grid: one row per hero, one column per Heat */
  let g=`<div class="mgrid"><div class="mg-h l">Heat</div>${[0,1,2,3,4,5,6,7,8,9,10].map(i=>`<div class="mg-h${MARK_LV.includes(i)?' mk':''}">${i}</div>`).join('')}`;
  for(const h of hs){
    const wb=G.wb[h]||[],bw=G.bw[h]||[];
    g+=`<div class="mg-n${G.heroes[h]?'':' off'}"><span class="orb" style="color:${HEROES[h].col}"></span>${esc(HEROES[h].name)}</div>`;
    for(let i=0;i<11;i++){
      const w=wb[i]|0,b=bw[i]|0,mk=MARK_LV.includes(i);
      g+=`<div class="mg-c${w?' won':''}${mk?' mk':''}">${w?(w>1?w:ico('check')):b?`<small>${b}</small>`:''}</div>`
    }
  }
  if(rec.hw0>=0){
    g+=`<div class="mg-n old">${T('Earlier')}</div>`;
    for(let i=0;i<11;i++)g+=`<div class="mg-c${i<=rec.hw0?' old':''}${MARK_LV.includes(i)?' mk':''}">${i<=rec.hw0?ico('check'):''}</div>`
  }
  g+=`</div><div class="ovS mgk">${ico('check')} ${T('won (a number: how many times) · small number: best wave · columns 3, 6 and 10 earn a mark')}${rec.hw0>=0?' · '+T('Earlier: wins from before records were kept, hero unknown'):''}</div>`;
  const marks=`<div class="ovS" style="text-align:left;margin:0 0 6px">${T('Marks: Heat 3 gives a title, Heat 6 a comet skin, Heat 10 a storm crown. {0} of {1} earned.',hs.reduce((n,h)=>n+MARK_LV.filter(L=>G.mk[h+L]).length,0),hs.length*3)}</div>`;
  /* per hero */
  const ht=`<div class="rtab"><div class="rh">${T('Hero')}</div><div class="rh">${T('Best wave')}</div><div class="rh">${T('Deepest')}</div><div class="rh">Boss Rush</div>${hs.map(h=>{
    const rb=rec.rush[h];
    return`<div class="rn${G.heroes[h]?'':' off'}">${esc(HEROES[h].name)}</div><div>${(G.bestBy||{})[h]||'-'}</div><div>${rec.endBy[h]||'-'}</div><div>${rb&&(rb.b||rb.t)?(rb.t?mmss(rb.t):rb.b+'/4'):'-'}</div>`
  }).join('')}</div>`;
  /* records */
  const kv=(k,v)=>`<div class="rrow"><span>${k}</span><b>${v}</b></div>`,fs=rec.fast;
  const rr=kv(T('Best wave'),G.best||'-')+kv(T('Best score'),G.bestScore?fmt(G.bestScore):'-')+kv(T('Wins'),G.wins|0)+kv(T('Fastest win'),fs?`${mmss(fs.t)} · ${esc((HEROES[fs.h]||HEROES.nova).name)} · Heat ${fs.heat}`:'-')+kv(T('Deepest endless wave'),rec.end||'-')+kv(T('Highest Pressure'),rec.pr||'-')+kv(T('Biggest cascade'),rec.cas||'-')+kv(T('Longest chain'),G.bestChain|0)+kv(T('Best level in a run'),G.bestLevel|0)
    +kv('Boss Rush',G.rushWins?TN('{n} clear|{n} clears',G.rushWins)+' · '+T('best {0}',mmss(G.rushTime)):G.bestRush?T('best {0}/4',G.bestRush):'-')+kv(T('Best Daily Cache streak'),(G.daily&&G.daily.best)|0)+kv(T('Time played (real time, since this update)'),T('{0} min',Math.round((G.tot.rt||0)/60)));
  /* daily rift */
  const today=dayKey(),days=[];
  for(let i=RIFT_DAYS-1;i>=0;i--){
    const d=new Date();
    d.setDate(d.getDate()-i);
    days.push(dayKey(d))
  }
  const strip=`<div class="rstrip">${days.map(k=>{
    const e=G.rh.find(x=>x.k===k);
    return`<div class="${e?'on':''}${e&&e.v?' won':''}${k===today?' now':''}">${e?e.w:''}</div>`
  }).join('')}</div>`;
  const xr=[];
  FSH.emit('recRows',xr);/* 2.0: lanes add Records sections (HTML strings, each with its own <div class="sect">), after Records */
  const rb=G.rbest,last=G.rh.slice(-5).reverse();
  const rift=`${kv(T('Best ever'),rb?`${T('wave {0}',rb.w)} · ${esc((HEROES[rb.h]||HEROES.nova).name)} · ${rb.k}`:'-')}${kv(T('Counted Rifts played'),(G.rift&&G.rift.n)|0)}${strip}<div class="ovS mgk">${T('The last {0} days, oldest first. Each square shows the wave your counted run reached.',RIFT_DAYS)}</div>${last.map(e=>`<div class="rrow"><span>${e.k} · ${esc((HEROES[e.h]||HEROES.nova).name)} · ${esc((e.m||[]).map(id=>{
    const m=DMODS.find(x=>x.id===id);
    return m?T(m.n):''
  }).join(' + '))}</span><b>${T('wave {0}',e.w)}</b></div>`).join('')}`;
  /* badges */
  const bd=`<div class="bgrid">${BADGES.map(b=>{
    const n=G.bdg[b.id]|0;
    return`<div class="bdg${n?' on':''}"><span class="ic">${ico(b.i)}</span><b>${esc(T(b.n))}</b><small>${esc(T(b.d))}</small><em>${n?'×'+n:''}</em></div>`
  }).join('')}</div>`;
  /* titles */
  const own=Object.keys(TITLES).filter(k=>G.titles[k]);
  const tt=`<div class="tpick"><button class="tbtn${G.title?'':' on'}" data-t="">${T('No title')}</button>${own.map(k=>`<button class="tbtn${G.title===k?' on':''}" data-t="${k}">${esc(T(TITLES[k].n))}</button>`).join('')}</div>${Object.keys(TITLES).filter(k=>!G.titles[k]).map(k=>`<div class="rrow off"><span>${ico('lock')} ${esc(T(TITLES[k].n))}</span><b>${esc(titleHow(k))}</b></div>`).join('')}`;
  openSheet('Records',`<div class="sect" style="margin-top:0">${T('Mastery')}</div>${g}${marks}<div class="sect">${T('Heroes')}</div>${ht}<div class="sect">${T('Records')}</div>${rr}${xr.join('')}<div class="sect">Daily Rift</div>${rift}<div class="sect">${T('Badges · {0}/{1}',Object.keys(G.bdg).length,BADGES.length)}</div>${bd}${omenRecHtml()}<div class="sect">${T('Title')}</div><div class="ovS" style="text-align:left;margin:0 0 6px">${T('Shown under your hero on the title screen and in what you share.')}</div>${tt}`);
  document.querySelectorAll('#shB .tbtn').forEach(b=>b.onclick=()=>{
    G.title=b.dataset.t;
    save();
    sfx('pick');
    openRecords()
  })
}

/* ---------- Omens: one run rule chosen before wave 1, with a boon, a bane and a score bonus (sc) ----------
   They open with the first boss kill. Daily Rift and Boss Rush never have one. The first six reuse the Daily Rift twists through dm()
   (the Daily Rift lists above stay frozen, so the daily seed is unchanged); the last four are rules of their own, read with om().
   sc follows the balance bot (ebot prog, 48 seeds, average wave against 30.5 with no omen): +5% for omens the bot finds easier
   (Rift Storm 34.3, Royal Court 36.2, Early Fusion 34.3, Open Doors 35.7), +10% for even ones (Pinball 31.8, Lava 30.7,
   Mystery 32.4, Heirloom 31.9), more for hard ones (Warp 27.3: +20%, Glass Comet 24.8: +40%).
   Bank First (flag bankf, cycle 77; 48 prog seeds, V2=1, same build, measured with banked hits x1.2): 20.63 against 24.23 with
   no omen (-15%; median 20 and 20, cap 6/48 and 11/48, hearts lost per wave .481 and .462). The bot never banks on purpose, so
   that is a floor: a player who aims for a near rail pays little and then hits harder, so banked hits were cut to x1.1 (which
   only makes the omen harder than the run measured) and sc is +20% rather than the ladder's ~+30% for the bot's -15%.
   Re-run at x1.1 (same 48 seeds): 22.75 (-6%; median 20, cap 8/48, hearts lost per wave .506), so the two arms differ by about
   one standard error (se ~1.5 each): the omen moves the random sequence. Both arms stay under the no-omen 24.23. The
   integrator set sc to +15% (cycle 77): -6% sits between the ladder's +10% (even) and +20% (about -10%). */
const OMENS=[
  {id:'events', n:'Rift Storm',  i:'storm',   sc:.05,b:N_('+10% XP'),                          x:N_('A rift event every wave from 2')},
  {id:'elites', n:'Royal Court', i:'royal',   sc:.05,b:N_('Chests always give 3 or 5 cards'),x:N_('An extra elite each wave from 3. It drops nothing')},
  {id:'glass',  n:'Glass Comet', i:'glass',   sc:.4, b:N_('+80% damage'),                      x:N_('Only 2 max hearts')},
  {id:'pinball',n:'Pinball Rift',i:'bumper',  sc:.1, b:N_('Extra bumpers, +40% bank shots'),   x:N_('Bumpers in boss fights too')},
  {id:'warp',   n:'Warp Rift',   i:'warpcore',sc:.2, b:N_('Portals every wave, Warp Core offered'),x:N_('Enemies use the portals too')},
  {id:'lava',   n:'Lava Rift',   i:'lavaborn',sc:.1, b:N_('Vents blast enemies, Lavaborn offered'),x:N_('Vents from wave 2 burn you too')},
  {id:'mystery',n:'Mystery Rift',i:'mystery', sc:.1, b:N_('Every level-up offers a Mystery card'),x:N_('Mystery cards curse 1 time in 4')},
  {id:'heirloom',n:'Heirloom',   i:'relic',   sc:.1, b:N_('Choose a relic before wave 1'),     x:N_('−1 max heart. First boss gives no relic')},
  {id:'fusion', n:'Early Fusion',i:'constel', sc:.05,b:N_('Fusions need level 1 abilities'),   x:N_('Abilities stop at level 3')},
  {id:'doors',  n:'Open Doors',  i:'door',    sc:.05,b:N_('A ??? door at every fork'),         x:N_('No calm doors. Every door is dangerous')},
];
/* 2.0 P5 Bank First (flag bankf, cycle 77): the 11th omen, a rule of its own (bankF). With the flag off the list keeps its 10 */
if(v2('bankf'))OMENS.push({id:'bankf',n:'Bank First',i:'ricochet',sc:.15,b:N_('Banked hits +10% damage'),x:N_('Hits before a bank deal half damage')});
const OMEN={};for(const o of OMENS)OMEN[o.id]=o;
/* the current run's omen is id (a rule only omens have; the Daily Rift twists go through dm) */
const om=id=>!!R&&R.omen===id;
const omenSc=()=>R&&R.omen&&OMEN[R.omen]?OMEN[R.omen].sc:0;
const omenOpen=()=>(G.tot.bosses|0)>=1;
/* Quick Start: after the first win, a run can begin at wave 11 with a burst draft (the first region is skipped) */
const quickOpen=()=>(G.wins|0)>=1;
/* save: G.om = {n:{id:times picked}, won:{id:highest Heat won}, last:'id' or '' for no omen}; G.qs = Quick Start switch */
function ensureOmen(){if(!isObj(G.om))G.om={};const o=G.om;for(const k of ['n','won'])if(!isObj(o[k]))o[k]={};
  for(const id in o.n){if(!OMEN[id])delete o.n[id];else o.n[id]=Math.max(0,Math.floor(+o.n[id]||0))}
  for(const id in o.won){const v=Math.floor(+o.won[id]);if(!OMEN[id]||!(v>=0))delete o.won[id];else o.won[id]=Math.min(10,v)}
  if(typeof o.last!=='string'||(o.last&&!OMEN[o.last]))o.last='';G.qs=G.qs?1:0;if(G.stock!==undefined)G.stock=G.stock?1:0}
/* three different omens; the last one picked is always among them, so picking it again is one tap */
function omenOffer(){ensureOmen();const last=G.om.last,rest=shuffle(OMENS.map(o=>o.id).filter(id=>id!==last));return shuffle((last?[last]:[]).concat(rest).slice(0,3))}
const omenTxt=id=>{const o=OMEN[id];return`<b>${esc(T(o.n))}</b> · ${esc(T(o.b))} · <span class="omx">${esc(T(o.x))}</span>`};
const omenScTxt=id=>T('+{0}% score',Math.round(OMEN[id].sc*100));
/* a test run can force an omen or Quick Start with ?test&omen=id&quick=1 (the balance bot uses it) */
const OMENQ=(()=>{if(!TEST)return{};const m=/[?&]omen=([a-z]+)/.exec(location.search);return{omen:m&&OMEN[m[1]]?m[1]:'',quick:/[?&]quick=1/.test(location.search)}})();
/* the start screen after PLAY: CHOOSE AN OMEN, No omen, and the Quick Start switch. go(opt) starts the run */
function showOmens(go,back){ensureOmen();const open=omenOpen(),qOpen=quickOpen(),last=G.om.last,offer=open?omenOffer():[];G.hints.omenU=1;if(qOpen)G.hints.qsU=1;let q=qOpen&&G.qs;
  const card=(id,i)=>{const o=OMEN[id],pre=id===last;return`<button class="card om${pre?' sel':''}" data-i="${i}"${pre?' id="oPre"':''} style="animation-delay:${i*.07}s"><div class="ic">${ico(o.i)}</div><div class="tx"><div class="ra">${omenScTxt(id)}</div><div class="nm">${esc(T(o.n))}</div><div class="ds">${esc(T(o.b))}</div><div class="fh bad">${ico('warn')} ${esc(T(o.x))}</div></div>${pre?`<div class="lv">${T('LAST PICK')}</div>`:''}<kbd class="key">${i+1}</kbd></button>`};
  /* the title screen is hidden behind it, so nothing shows through the cards and buttons */
  const home=$('home'),unhide=()=>{home.style.visibility=''};
  const draw=()=>{home.style.visibility='hidden';openOv(`<div class="ovT">${open?T('CHOOSE AN OMEN'):T('NEW RUN')}</div><div class="ovS">${open?T('A rule for this whole run. Riskier rules score more.'):T('How do you want to start?')}</div>${open?`<div class="cards">${offer.map(card).join('')}</div>`:''}
    ${qOpen?`<button class="qsw${q?' on':''}" id="oQuick" role="switch" aria-checked="${q?'true':'false'}"><span class="ic">${ico('next')}</span><span class="tx"><b>${T('Quick Start')}</b><small>${T('Begin at wave 11 with a burst draft')}</small>${qsPrLine()}</span><i></i></button>`:''}${typeof stockOpen==='function'&&stockOpen()?stockSw('oStock'):''}
    <div class="ovB"><button class="btn ghost" id="oBack">${T('Back')}</button><button class="btn${open&&last?' ghost':' sel'}" id="oNone"${open&&last?'':' data-pre="1"'}>${open?T('No omen'):T('PLAY')}</button></div>`,true);
    document.querySelectorAll('#ovc .card.om').forEach(b=>b.onclick=()=>{if(!ovReady())return;pick(offer[+b.dataset.i])});
    on('oNone',()=>pick(''));on('oBack',()=>{sfx('ui');closeOv();unhide();back()});
    on('oQuick',()=>{q=!q;G.qs=q?1:0;save();sfx('ui');const b=$('oQuick');if(b){b.classList.toggle('on',q);b.setAttribute('aria-checked',q?'true':'false')}});
    if(typeof stockBind==='function')stockBind('oStock')};
  const pick=id=>{G.om.last=id||'';save();sfx(id?'legend':'ui');closeOv();unhide();go({omen:id||'',quick:!!q})};
  ovAt=0;draw();sfx('card')}
/* one line for the pause menu and the run-over screen */
function omenRow(){if(!R||!R.omen||!OMEN[R.omen])return R&&R.quick?`<div class="omr">${ico('next')} <b>${T('Quick Start')}</b></div>`:'';const o=OMEN[R.omen];
  return`<div class="omr"><span class="oi">${ico(o.i)}</span><span>${omenTxt(R.omen)} · ${omenScTxt(R.omen)}${R.quick?' · '+T('Quick Start'):''}</span></div>`}
/* Records: one row per omen, how often it was picked and the highest Heat it was won on */
function omenRecHtml(){ensureOmen();if(!omenOpen())return'';const n=G.om.n,w=G.om.won;
  return`<div class="sect">${T('Omens · {0}/{1} won',OMENS.filter(o=>w[o.id]!=null).length,OMENS.length)}</div>${OMENS.map(o=>`<div class="rrow om"><span>${ico(o.i)} ${esc(T(o.n))}</span><b>${[w[o.id]!=null?T('best win: Heat {0}',w[o.id]):'',n[o.id]?'×'+n[o.id]:''].filter(Boolean).join(' · ')||'-'}</b></div>`).join('')}`}
