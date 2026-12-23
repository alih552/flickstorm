'use strict';
/* Flickstorm 2.0q "Squads" (lane QE, PLAN-2.0 7e P1, flag squads).
   From wave 12, at most one squad per wave: 2-4 existing enemy kinds arrive together from one edge spot, placed so their
   behaviours make ONE readable problem, under a deadpan name (SQD below: id, name, answer line, colour, members, formation).
   Earliest wave of a squad = the latest first wave (EN w0) of its members, and never before 12.
   Choice: the first eligible wave of a run that can field one gets a squad for sure (so players meet one); later eligible
   waves get one about half the time. The pick is among squads whose members are all unlocked at that wave, one not yet met on
   this profile first (G.seen['sq_'+id]), never the same as the run's previous squad. The spawn point is a per-wave share of
   the spent budget (35% to 55%).
   rnd(): the decision draws NONE. It waits for the wave's first spawned enemy and hashes the wave number with that enemy's
   e.seed (a value the game already drew) through mulberry. Only the squad's own spawn (edgePoint, mkEnemy) draws rnd(), from
   wave 12 on, so before wave 12 and with the flag off the game draws exactly the numbers master draws. No rnd() in drawing.
   Cost: paid from the normal wave budget (each member's enCost, x fodCost for FOD kinds, is added to v.spent), so a wave's total
   is the same; skipped when it would push E past the spawner cap (55 + wave) or past the budget left.
   Members are plain mkEnemy enemies (Pressure, events and the first-seen kind toast apply as usual; never elites) marked
   e.sqd = the squad's instance id (e.sq is taken: the hit squash).
   Look: a name stamp in the squad colour at the spawn spot, a RING burst and the 'spawn' sound a little louder; for about
   1.6 s after they land a thin line links the members (dashed and drifting with gT; solid on lowFx). The first meeting on
   this profile shows a 2 s toast with the name and the answer. When the last member dies: "SQUAD BROKEN", a small ring and
   score only (R.wsc + SQ_SC; no XP, gold, STORM, hearts or any power).
   Never: the Daily Rift (v2r), Boss Rush, Daily Rift practice, boss waves, surprise waves (v.sp), the Victory Lap (v.lap),
   waves 1-11. The Flood's stream never brings one (the squad spawns while the normal budget is being spent).
   Hooks: waveStart (marks the enemies already on the field), update (decision and spawn), kill (SQUAD BROKEN), drawFloorFx
   (link lines), drawOverFx (name stamp), howPages (How to play line "Squads x/N"), newRun, reset, runEnd, leave.
   Gated by v2r('squads') (?test pages see it only with &v2 or &squads). Saved: only G.seen['sq_'+id]. */

const SQD=[
  {id:'hosp',n:'FIELD HOSPITAL',a:'Bank off a wall to reach the Mender.',col:'#2ee6b0',m:['shaman','warden','warden']},
  {id:'line',n:'ASSEMBLY LINE',a:'Break the Foundry before the Motes pile up.',col:'#ffa64a',m:['nest','brute','brute']},
  {id:'trap',n:'SPEED TRAP',a:'Stay fast. A Sentry rushes a slow comet.',col:'#7fd8c8',m:['hopper','lurker','lurker']},
  {id:'dome',n:'DOME BATTERY',a:'Break the Bastion first, then the Mortars.',col:'#8fa6e0',m:['bastion','mortar','mortar']},
  {id:'demo',n:'DEMOLITION CREW',a:'Pop a Bomber next to the Anvil.',col:'#ff9a3c',m:['brute','bomber','bomber','bomber']},
  {id:'xfire',n:'CROSSFIRE',a:'Dodge the laser line, then cut across.',col:'#ff8ad8',m:['seer','spitter','spitter']}
];
const SQ_W=12,SQ_SC=40,SQ_LINK=1.6,SQ_STAMP=2.2;
const SQ={w:0,pick:'',at:0,done:0,first:0,last:'',uid:0,act:[],log:[]};
const sqDef=id=>SQD.find(s=>s.id===id)||null;
const sqW0=s=>Math.max(SQ_W,...s.m.map(k=>EN[k]?EN[k].w0:99));
const sqCost=(s,w)=>s.m.reduce((a,k)=>a+enCost(k,w)*(FOD[k]?fodCost(w):1),0);
/* every test reads state only: no rnd(), no side effects */
function sqOk(v){return !!v&&!!R&&v.w>=SQ_W&&!v.boss&&!v.sp&&!v.tr&&!v.lap&&v.ev!=='hunt'&&typeof v2r==='function'&&v2r('squads')&&!R.rush&&!R.daily&&!R.prac&&rMode()!=='rush'}
/* the decision: a hash of the wave and the first spawned enemy's seed (already drawn by mkEnemy), through mulberry */
function sqDecide(v,seed){
  SQ.w=v.w;SQ.pick='';SQ.done=0;SQ.at=0;
  if(!sqOk(v))return;
  const m=mulberry(Math.imul(v.w|0,0x9E3779B1)^Math.floor(seed*1e7)^0x5bd1e995);m();
  const go=m(),i=m(),at=m();
  if(R.sqF&&go>=.5)return;
  const pool=SQD.filter(s=>sqW0(s)<=v.w&&s.id!==R.sqL);
  if(!pool.length)return;
  const fresh=pool.filter(s=>!(G.seen&&G.seen['sq_'+s.id])),P=fresh.length?fresh:pool;
  SQ.pick=P[Math.min(P.length-1,Math.floor(i*P.length))].id;
  SQ.at=.35+at*.2
}
/* the formation: spot p is the back, u points from it toward the comet, n across */
function sqPlace(s,p){
  const dx=hero.x-p.x,dy=hero.y-p.y,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,nx=-uy,ny=ux;
  const at=(f,c)=>({x:clamp(p.x+ux*f+nx*c,24,AW-24),y:clamp(p.y+uy*f+ny*c,24,AH-24)});
  switch(s.id){
    case 'hosp':return [at(26,0),at(72,-28),at(72,28)];/* the Mender at the back, two Wardens between it and the comet */
    case 'line':return [at(26,0),at(80,-36),at(80,36)];/* the Foundry behind two Anvils */
    case 'trap':return [at(40,0),at(20,-78),at(20,78)];/* the Lander in the middle, Sentries wide on both sides */
    case 'dome':return [at(46,0),at(30,-34),at(30,34)];/* both Mortars well inside the Bastion's dome (78) */
    case 'demo':return [at(50,0),at(96,0),at(32,-44),at(32,44)];/* the Anvil ringed by three Bombers */
    case 'xfire':return [at(28,0),at(54,-92),at(54,92)];/* the Seer flanked by two Gunners */
  }
  return s.m.map((k,i)=>at(30,(i-(s.m.length-1)/2)*40))
}
function sqSpawn(v,s){
  const cost=sqCost(s,v.w);
  if(E.length+s.m.length>55+v.w||v.budget-v.spent<cost){SQ.log.push({w:v.w,id:s.id,skip:1});return null}
  const p=edgePoint(290),pts=sqPlace(s,p),uid=++SQ.uid,mem=[],newKind=s.m.some(k=>G.seen&&!G.seen[k]);
  for(let i=0;i<s.m.length;i++){const e=mkEnemy(s.m[i],pts[i].x,pts[i].y,false,.08+i*.07);e.sqd=uid;mem.push(e)}
  v.spent+=cost;
  let cx0=0,cy0=0;for(const e of mem){cx0+=e.x;cy0+=e.y}cx0/=mem.length;cy0/=mem.length;
  const a={uid,id:s.id,col:s.col,mem,t:0,x:cx0,y:cy0,broken:0};
  SQ.act.push(a);if(SQ.act.length>4)SQ.act.shift();
  R.sqF=1;R.sqL=s.id;/* kept in R, so a Continue keeps them */
  SQ.log.push({w:v.w,id:s.id,uid,cost,at:SQ.at});
  RING.push({x:cx0,y:cy0,r0:12,r1:96,t:0,life:.55,col:s.col,w:5});
  sfx('spawn',{vol:.95});
  haptic(18);
  if(G.seen&&!G.seen['sq_'+s.id]&&!newKind){/* a member's own first-meeting toast comes first: the squad is introduced at its next meeting */G.seen['sq_'+s.id]=1;toast(ico('constel')+' <b style="color:'+s.col+'">'+esc(T(s.n))+'</b>: '+esc(T(s.a)),2000,true);try{save()}catch(e){}}
  return a
}
/* the wave's own enemies are the ones not on the field when it started */
FSH.on('waveStart',w=>{for(const e of E)e.sq0=1;if(SQ.w&&SQ.w!==w){SQ.w=0;SQ.pick=''}});
FSH.on('update',(wdt)=>{
  const v=WV;if(!v||v.phase!=='fight'||state!=='play')return;
  for(const a of SQ.act)a.t+=wdt>0?wdt:0;
  if(SQ.w!==v.w){
    if(v.w<SQ_W||v.boss||v.sp||v.tr||v.lap)return;/* reads state only */
    let e0=null;for(const e of E)if(!e.sq0&&!e.boss&&!e.sqd&&!e.flood&&e.type!=='golden'){e0=e;break}
    if(!e0)return;
    sqDecide(v,e0.seed)}
  if(!SQ.pick||SQ.done||v.spent<v.budget*SQ.at)return;
  SQ.done=1;
  const s=sqDef(SQ.pick);if(s)sqSpawn(v,s)
});
FSH.on('kill',(e,src)=>{
  if(!e||!e.sqd)return;
  const a=SQ.act.find(o=>o.uid===e.sqd);if(!a||a.broken||a.mem.some(o=>!o.dead))return;
  a.broken=1;
  if(src==='self')return;/* a Bomber that blew up on you broke nothing */
  R.wsc=(R.wsc|0)+SQ_SC;/* score only */
  txt(e.x,e.y-e.r-22,T('SQUAD BROKEN'),a.col,17,1.5);
  RING.push({x:e.x,y:e.y,r0:8,r1:70,t:0,life:.45,col:a.col,w:4});
  sfx('legend',{vol:.35})
});
const sqClear=()=>{SQ.w=0;SQ.pick='';SQ.done=0;SQ.act.length=0};
FSH.on('newRun',()=>{sqClear();SQ.log.length=0});
FSH.on('reset',sqClear);
FSH.on('runEnd',sqClear);
FSH.on('leave',sqClear);

/* ---------- How to play ---------- */
FSH.on('howPages',(hp,hw)=>{if(!v2('squads'))return;
  const met=SQD.filter(s=>G.seen&&G.seen['sq_'+s.id]);
  let h='<b>'+esc(T('Squads {0}/{1}',met.length,SQD.length))+'</b><br>'+esc(T('From wave 12, a few enemies may arrive as one team with one answer.'));
  for(const s of met)h+='<br><b style="color:'+s.col+'">'+esc(T(s.n))+'</b>: '+esc(T(s.a));
  hp.push(hw('constel',h))});

/* ---------- the look ---------- */
/* the link: a thin line through the members (in member order, back to front), under the toys; gT only */
FSH.on('drawFloorFx',()=>{if(!SQ.act.length||state!=='play')return;
  const lf=lowFx();
  for(const a of SQ.act){
    if(a.t>SQ_LINK+.9)continue;
    const L=a.mem.filter(e=>!e.dead);if(L.length<2)continue;
    const al=Math.min(1,a.t/.25)*Math.min(1,(SQ_LINK+.9-a.t)/.4);if(al<=0)continue;
    cx.save();cx.globalAlpha=al*.85;cx.strokeStyle=a.col;cx.lineWidth=2.4;cx.lineJoin='round';cx.lineCap='round';
    if(!lf){cx.setLineDash([7,6]);cx.lineDashOffset=-gT*28}
    cx.beginPath();cx.moveTo(L[0].x,L[0].y);for(let i=1;i<L.length;i++)cx.lineTo(L[i].x,L[i].y);if(L.length>2)cx.closePath();cx.stroke();
    cx.setLineDash([]);cx.lineWidth=1.6;
    for(const e of L){cx.beginPath();cx.arc(e.x,e.y,e.r+5,0,TAU);cx.stroke()}
    cx.restore()}});
/* the name stamp at the spawn spot, above the toys */
FSH.on('drawOverFx',()=>{if(!SQ.act.length||state!=='play')return;
  const lf=lowFx();
  for(const a of SQ.act){
    if(a.t>SQ_STAMP||a.broken)continue;
    const s=sqDef(a.id);if(!s)continue;
    const k=Math.min(1,a.t/.18),al=Math.min(1,(SQ_STAMP-a.t)/.4),sc=lf?1:1+.25*(1-k);
    const x=clamp(a.x,110,AW-110),y=clamp(a.y+(a.y<AH/2?62:-62),60,AH-70);
    cx.save();cx.globalAlpha=al;cx.textAlign='center';cx.textBaseline='middle';cx.setLineDash([]);
    cx.translate(x,y);cx.scale(sc,sc);
    fitText(cx,T(s.n),0,0,210,19,FT,{col:s.col,b:3.4,oy:lf?0:1.4});
    cx.restore()}});
