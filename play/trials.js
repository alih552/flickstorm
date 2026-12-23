'use strict';
/* Flickstorm 2.0 "Trials" framework (lane T, PLAN-2.0 7a, flag trials). This file is the shared framework only: the roll, the
   wave set-up, the per-frame calls, the draw layers, the HUD counter with its "Last stretch" countdown, the stamps and sounds,
   the prize and the saved totals. The Trial kinds (POCKETS, GATES, GOALS) register rows in TRIAL and code against the API below.

   ======================================== TRIALS API (the contract for kinds) ========================================
   A Trial is a NORMAL wave plus one objective: the wave keeps its budget, Pressure scaling, golden enemy and the elites its
   normal roll gave. WV.sp stays null (every `!WV.sp` system treats it as a normal wave); the random door event is dropped
   (WV.ev=null); no door leads into it (R.spW), no squad and no Bargain on it. The live state is WV.tr:
     WV.tr = {k:'tr_<id>', n:0, need:N, done:0, fail:0, t:0, left:null}
       k     the kind's TRIAL key      n     objective steps so far (trStep)      need  steps to meet it (row.need(w))
       done  1 once n>=need (MET)      fail  1 once trFail ran (MISSED)          t     fight seconds of world time (wdt)
       left  the countdown the kind reports through trLeft (seconds or null)
   Register a kind (from any lane file; classic script, global TRIAL from core.js), keep these exact field names:
     TRIAL['tr_<id>']={
       id:'<id>',                        e.g. 'pockets' (the key is 'tr_'+id)
       n, d, tip, how,                   each N_(text): the name (POCKETS), the one-line rule (intro banner), the first-time
                                         toast text, the How to play line; pt/es/id/ru entries in the T lang block
       col:'#hex',                       the kind's colour (banner, stamps, step pops)
       prize:'chest'|'lvl'|'card',       paid through grantRew at the clear, only when done ('card' also sets R.pendBoon=3)
       need:w=>N,                        steps to meet it on wave w
       kb,                               optional: the comet knockback multiplier on this wave (POCKETS 1.8; default 1)
       begin(v),                         in startWave after the wave's own rolls, BEFORE Pressure scaling and buildObs (v=WV)
       arena(v),                         once, after buildObs, buildHaz, arena.js, intent.js and the forts (FSH 'arena')
       update(dt,wdt,v),                 every frame while v.phase==='fight' and state==='play' (dt game step, wdt world
                                         step: use wdt for game timers, TIME FOLD slows it); call trStep/trFail/trLeft here
       draw(ctx,v),                      world layer 'trials': under pickups and enemies, over obstacles and lasers
       drawTop(ctx,v),                   optional, world layer 'trialsTop': over enemies and comets
       hud(v)=>string,                   the WHOLE counter text, translated by the kind (T with {0}/{1}), e.g. POCKETS 4/7 or
                                         GATE 3/6; plain text (escaped); the framework adds ' · 21 s' from trLeft
       reset(),                          clear your module state (resetArena, newRun, leave, a non-Trial wave start, and
                                         right before your begin)
       edgeE(e),                         optional: an enemy touching a wall (after its clamp in updEnemy), every frame
       edgeC(c)                          optional: a comet past a wall (in updComet, before the bounce); return truthy to
                                         take over that bounce (the wall code is skipped for that sub-step)
     }
   Draw calls get WV also during the clear and between waves (WV.tr stays until the next wave starts); check v.phase.
   Framework functions (globals):
     trStep(x,y)   one objective step: n++, a pop at x,y and the step note (Trial chorus: the land's pentatonic, climbing);
                   at n>=need: done=1, the "<NAME> MET!" stamp and the resolving chord. Returns false when ignored (no Trial,
                   not fighting, already done or failed).
     trFail(why)   marks fail=1 once (e.g. 'time'), the "<NAME> MISSED" stamp and the soft down-bend. Ignored after done.
                   A Trial neither done nor failed when the wave clears counts as MISSED (no stamp, the clear says so).
     trLeft(sec)   report the countdown each frame (seconds, or null for none). The HUD shows it; from 5.0 s it is the Last
                   stretch (one decimal, grows 1.0 -> 1.25x, danger-red outline, a tick each whole second a semitone higher,
                   light haptic at 3, 2, 1). Honest seconds: fail yourself at 0 with trFail('time').
     trR()         this Trial's own random numbers 0..1 (mulberry, seeded per Trial wave from run values). NEVER use rnd(),
                   rr(), pick() or Math.random in a kind: the roll and the set-up must leave the game's stream untouched.
     trOn()        true while a Trial wave is fighting.        trRow()  the running kind's row (or null).
   Rules a kind keeps: no rnd() anywhere (trR() or gT/hashes for looks); hurt with hurt(hitN(),...); every effect has a
   lowFx() path; at most 8 gradients a frame; player text through T or N_ with pt/es/id/ru entries in the T lang block.
   Test pages (?test, with &v2 or &trials): &trial=<id> forces kind <id> on the first eligible wave >= &trw=<n> (default 4),
   ignoring the chance, G.tot.ends and the gap; &notr=a,b holds kinds. &trial=test registers the tiny test kind below.
   ======================================================================================================================

   Roll (trRoll, from rollSurp after the surprise roll fails or is not allowed): wave w is a Trial when v2r('trials'), a normal
   run (rMode() 'normal': not the Daily Rift or its practice, not Boss Rush, not the Climb), G.tot.ends>=1, w>=4, w%5!==0 (so
   never a boss wave), not the Victory Lap (R.lapW), not a surprise, not a Flood wave (flood.js flWave), at most TR_MAX a run,
   more than TR_GAP waves after the run's last Trial, chance TR_P. No rnd(): mulberry seeded from a hash of run values, so the
   run leaves master's random stream only at its first Trial wave. With no kind registered for players nothing ever rolls.
   Kind: among registered, not held kinds; the first Trial a player ever meets is pockets when registered (else the first
   registered), later ones by the same hash, avoiding the run's last kind when another exists. TR_HOLD holds kinds for players.
   Run-only (saved and resumed with R): R.trN Trials this run, R.trW wave of the last one, R.trLast its key. Saved: G.tot.trN
   (met), G.tot.trT (tried: counted at the clear or when the run ends during one), G.seen['tr_'+id] (the one-time toast).
   A run resumed between waves replays the Trial wave from its start (R.spW is in the save; the prize is paid only at its
   clear); a kind that is no longer registered drops cleanly to a normal wave with no door.
   Hooks: update, reset, newRun, leave, waveStart, runEnd, howPages, recRows (bus); WORLD_LAYERS (render.js); game.js calls
   trRoll, trBegin, trArena, trBanner, trClear and the trEE/trEC claims (core.js); ui.js updHUD calls trHud. */

const TR_P=.12,TR_MAX=2,TR_GAP=4,TR_W0=4,TR_LS=5;
/* kinds held for players (the integrator's switch), by id: e.g. ['goals'] */
const TR_HOLD=[];
/* test parameters, read only on ?test pages */
const TRQ=(()=>{const o={k:null,w:TR_W0,hold:[],step:2,left:0,prize:null};if(!TEST)return o;const q=location.search,g=n=>{const m=q.match(new RegExp('[?&]'+n+'=([a-z0-9,.]*)'));return m?m[1]:null};
  o.k=g('trial')||null;o.w=Math.max(1,+g('trw')||TR_W0);o.hold=(g('notr')||'').split(',').filter(Boolean);o.step=+g('trstep')||2;o.left=+g('trt')||0;o.prize=g('trprize');return o})();
const TR={rng:null,ls:null};
const trHeld=id=>TR_HOLD.indexOf(id)>=0||TRQ.hold.indexOf(id)>=0;
/* the kinds a player can meet, in registration order (the test kind never) */
function trPool(){const o=[];for(const k in TRIAL){const r=TRIAL[k];if(!r||k==='tr_test'||k.slice(0,3)!=='tr_'||trHeld(r.id))continue;o.push(k)}return o}
const trOn=()=>!!(WV&&WV.tr&&WV.phase==='fight');
const trRow=()=>WV&&WV.tr&&TRIAL[WV.tr.k]||null;
const trR=()=>(TR.rng||(TR.rng=mulberry(trHash(WV?WV.w:0,7))))();
/* a hash of run values (no rnd()): the roll's and the set-up's seed */
function trHash(w,salt){let h=(0x9e3779b9^Math.imul(salt|0,0x27d4eb2d))|0;
  for(const x of [w,R.kills,R.gold,R.level,R.bounces,R.crits,G.tot.ends,Math.floor((R.xp||0)*16)]){h=Math.imul(h^(x|0),0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16}
  return h>>>0}
const trFlood=w=>typeof flWave==='function'?flWave(w):w>=19&&w%10===9;
/* has this player met any Trial (the test kind does not count) */
function trMetAny(){const s=G.seen||{};for(const k in s)if(k.slice(0,3)==='tr_'&&k!=='tr_test'&&s[k])return true;return false}
/* every eligibility rule; reads state only. force: a test page's &trial (skips G.tot.ends and the gap) */
function trOk(w,force){
  if(!R||!v2r('trials')||rMode()!=='normal'||R.daily||R.rush||R.prac)return false;
  if(w<TR_W0||w%5===0||R.lapW===w||R.spW===w||trFlood(w))return false;
  if((R.trN|0)>=TR_MAX)return false;
  if(!force&&((G.tot.ends|0)<1||(R.trW|0)>0&&w-R.trW<=TR_GAP))return false;
  return true}
/* rollSurp calls this when wave w gets no surprise: sets R.spW=w, R.spK='tr_<id>' and returns the key, or null */
function trRoll(w){
  const f=TRQ.k&&!(R.trN|0)&&w>=TRQ.w&&TRIAL['tr_'+TRQ.k]?'tr_'+TRQ.k:null;
  const pool=f?null:trPool();
  if(!f&&!pool.length)return null;/* nothing registered for players: no Trial, no hash */
  if(!trOk(w,!!f))return null;
  let k=f;
  if(!k){
    const rg=mulberry(trHash(w,1));
    if(rg()>=TR_P)return null;
    if(!trMetAny())k=pool.indexOf('tr_pockets')>=0?'tr_pockets':pool[0];
    else{const c=pool.length>1?pool.filter(x=>x!==R.trLast):pool;k=c[Math.floor(rg()*c.length)]}
  }
  R.spW=w;
  R.spK=k;
  return k}
/* startWave: the wave's own rolls are done (elites, golden), the event is dropped; Pressure and buildObs come after */
function trBegin(k){
  const v=WV,row=TRIAL[k];if(!row)return;
  trReset();
  TR.rng=mulberry(trHash(v.w,2));
  v.ev=null;
  v.tr={k,n:0,need:Math.max(1,row.need(v.w)|0),done:0,fail:0,t:0,left:null};
  R.trN=(R.trN|0)+1;R.trW=v.w;R.trLast=k;
  if(!G.seen)G.seen={};
  if(!G.seen[k]){G.seen[k]=1;if(row.tip)setTimeout(()=>toast(ico('target')+' <b>'+esc(T(row.n))+'</b>: '+esc(T(row.tip)),4200),1600)}
  if(row.begin)row.begin(v)}
/* startWave, after the arena is built: the kind's arena and its wall claims */
function trArena(){
  const v=WV,row=trRow();if(!row)return;
  if(row.arena)row.arena(v);
  trEE=row.edgeE?e=>row.edgeE(e):null;
  trEC=row.edgeC?c=>row.edgeC(c):null;
  trKB=row.kb>0?+row.kb:1}/* kind lanes: the optional row field kb, the comet knockback multiplier on this wave */
/* the wave intro banner: the Trial's name, its rule and its prize (like a surprise wave's) */
function trBanner(w,bi){
  const row=trRow(),rw=DOOR_REW[row.prize],c=row.col||'#7ff6ff',n=parseInt(c.slice(1),16);
  flash((n>>16&255)+','+(n>>8&255)+','+(n&255),.14);shake(4);haptic(40);
  RING.push({x:AW/2,y:AH*.36,r0:20,r1:AW*.62,t:0,life:.6,col:c,w:8});
  return{t:0,life:3.4,tag:(bi>=0&&BIOMES[bi]?T(BIOMES[bi].name).toUpperCase()+' · ':'')+T('TRIAL')+' · '+T('WAVE {0}',w),txt:T(row.n),sub:T(row.d),sub2:rw?T('Reward: {0}',T(rw.n)):'',col:c}}
/* a big stamp under the chain counter (the callout slot) */
function trStamp(s,col){callout={t:0,txt:s,col,lv:3}}
function trStep(x,y){
  const v=WV,t=v&&v.tr;if(!t||t.done||t.fail||v.phase!=='fight')return false;
  const row=TRIAL[t.k],c=row&&row.col||'#7ff6ff';
  t.n++;
  RING.push({x,y,r0:6,r1:40,t:0,life:.32,col:c,w:4});
  if(!lowFx())RING.push({x,y,r0:4,r1:22,t:0,life:.22,col:'#ffffff',w:2});
  txt(x,y-28,t.n+'/'+t.need,c,17,.9);
  sfx('trStep',{combo:t.n-1});
  haptic(14);
  if(t.n>=t.need){
    t.done=1;
    trStamp(T('{0} MET!',T(row.n)),c);
    sfx('trMet');
    haptic(35)
  }
  return true}
function trFail(why){
  const v=WV,t=v&&v.tr;if(!t||t.done||t.fail)return false;
  t.fail=1;t.why=why||'';
  trStamp(T('{0} MISSED',T(TRIAL[t.k].n)),'#a8b2c8');
  sfx('trMiss');
  return true}
function trLeft(sec){const t=WV&&WV.tr;if(t)t.left=sec==null||!isFinite(sec)?null:Math.max(0,+sec)}
/* game.js's clear: counts it, pays the prize when met and returns the clear-banner part ("POCKETS MET · +chest" / "... MISSED") */
function trClear(v){
  const t=v.tr,row=TRIAL[t.k];
  trEE=trEC=null;trKB=1;
  if(!row||t.cnt)return '';
  t.cnt=1;
  G.tot.trT=(G.tot.trT|0)+1;
  const nm=T(row.n);
  if(t.done&&!t.fail){
    G.tot.trN=(G.tot.trN|0)+1;
    const g=grantRew(row.prize,v.w);
    if(row.prize==='card')R.pendBoon=3;
    return T('{0} MET · {1}',nm,g)
  }
  t.fail=1;
  return T('{0} MISSED',nm)}
/* the decimal the player reads */
const trDec=x=>{const s=x.toFixed(1);return LANG==='en'?s:s.replace('.',',')};
/* the HUD label part (ui.js updHUD): the kind's counter and the countdown; from TR_LS s the Last stretch */
function trHud(v){
  const t=v.tr,row=TRIAL[t.k];if(!row)return '';
  let h=esc(row.hud?row.hud(v):T(row.n)+' '+t.n+'/'+t.need);
  const L=t.left;
  if(L!=null&&!t.done&&!t.fail){
    if(L>TR_LS)h+=' · '+esc(T('{0} s',Math.ceil(L)));
    else{const k=1-L/TR_LS;h+=' · <span class="trls" style="display:inline-block;transform-origin:0 60%;transform:scale('+(1+.25*k).toFixed(3)+');color:#fff;text-shadow:1px 0 #ff3d4a,-1px 0 #ff3d4a,0 1px #ff3d4a,0 -1px #ff3d4a,1px 1px #ff3d4a,-1px -1px #ff3d4a">'+esc(T('{0} s',trDec(L)))+'</span>'}
  }
  return h}
/* the Last stretch tick: one each whole second from 5 down to 1, a semitone higher each time; a light haptic at 3, 2, 1 */
function trTick(t){
  const L=t.left;
  if(L==null||t.done||t.fail){TR.ls=null;return}
  const s=Math.ceil(L);
  if(TR.ls!=null&&s<TR.ls&&s>=1&&s<=TR_LS){sfx('tick',{pitch:Math.pow(2,(TR_LS-s)/12),vol:.85});if(s<=3)haptic(10)}
  TR.ls=s}
function trReset(){
  trEE=trEC=null;trKB=1;TR.rng=null;TR.ls=null;
  for(const k in TRIAL){const r=TRIAL[k];if(r&&r.reset)r.reset()}}

FSH.on('update',(wdt,rdt,dt)=>{
  const v=WV;if(!v||!v.tr||v.phase!=='fight'||state!=='play')return;
  const row=TRIAL[v.tr.k];if(!row)return;
  v.tr.t+=wdt;
  if(row.update)row.update(dt,wdt,v);
  trTick(v.tr)});
FSH.on('reset',trReset);
FSH.on('newRun',trReset);
FSH.on('leave',trReset);
FSH.on('waveStart',()=>{if(!WV||!WV.tr)trReset()});
/* a run that ends during a Trial still counts it as tried */
FSH.on('runEnd',()=>{const v=WV;if(v&&v.tr&&!v.tr.cnt){v.tr.cnt=1;G.tot.trT=(G.tot.trT|0)+1}});
FSH.on('howPages',(hp,hw)=>{if(!v2('trials'))return;const ks=trPool();if(!ks.length)return;
  let h='<b>'+esc(T('Trials'))+'</b><br>'+esc(T('From your second run, a wave may be a Trial: the normal wave plus a goal. Meet it for a prize. A miss pays nothing.'));
  for(const k of ks){const r=TRIAL[k];h+='<br><b style="color:'+r.col+'">'+esc(T(r.n))+'</b>: '+esc(T(r.how))}
  hp.push(hw('target',h))});
FSH.on('recRows',xr=>{if(!v2('trials')||!(G.tot.trT|0))return;
  xr.push(`<div class="sect">${esc(T('Trials'))}</div><div class="rrow"><span>${esc(T('Trials met'))}</span><b>${fmt(G.tot.trN|0)} / ${fmt(G.tot.trT|0)}</b></div>`)});
/* draw layers: 'trials' under the pickups and enemies, 'trialsTop' over the comets (after the lanes' drawOverFx) */
{const ix=n=>WORLD_LAYERS.findIndex(l=>l[0]===n);
  const iV=ix('pickups');WORLD_LAYERS.splice(iV<0?WORLD_LAYERS.length:iV,0,['trials',()=>{const v=WV,r=v&&v.tr&&TRIAL[v.tr.k];if(r&&r.draw)r.draw(cx,v)}]);
  const iO=ix('overFx');WORLD_LAYERS.splice(iO<0?WORLD_LAYERS.length:iO+1,0,['trialsTop',()=>{const v=WV,r=v&&v.tr&&TRIAL[v.tr.k];if(r&&r.drawTop)r.drawTop(cx,v)}])}

/* the test kind (?test&trial=test only; never for players, never in the pool): need 3, a step at the comet every &trstep s
   (default 2) of fight time; &trt=<s> adds a countdown that fails it at 0; &trprize=lvl|card changes the prize */
if(TEST&&TRQ.k==='test'){
  const TN='TEST',TT={t:0};
  TRIAL.tr_test={id:'test',n:TN,d:TN,tip:TN,how:TN,col:'#7ff6ff',prize:TRQ.prize||'chest',need:()=>3,
    begin(){TT.t=0},arena(){},
    update(dt,wdt,v){
      if(v.tr.done||v.tr.fail)return;
      if(TRQ.left){trLeft(TRQ.left-v.tr.t);if(v.tr.t>=TRQ.left){trFail('time');return}}
      TT.t+=wdt;
      while(TT.t>=TRQ.step&&!v.tr.done){TT.t-=TRQ.step;trStep(hero.x,hero.y)}},
    draw(){},hud(v){return TN+' '+v.tr.n+'/'+v.tr.need},reset(){TT.t=0}}
}
