'use strict';
/* Flickstorm "Boss phases change the music" (BACKLOG 21 Dec 2026 item 5; flag bmus). Sound only: the hooks that tell the
   music engine (audio.js FXA.music.setSection / setBreath) where a boss fight is. The engine does the rest on the next beat.
     A phase tell starts (bossTell's 1 s e.wu, or boss2.js's OVERDRIVE tell b2odTell): setBreath(true), so arp, lead and bass
       release and the tell's warning sound is the clearest thing in the mix (kick and pad keep playing).
     The tell ends: 'bossPhase' 'rage' -> setSection(1, ENRAGED), 'desp' -> setSection(2, DESPERATION) (both fire when the
       tell ends in updBoss), b2odGo -> setSection(3, OVERDRIVE); each with setBreath(false). Boss Rush has no OVERDRIVE, so it
       stops at 2 (and 3 is never sent there). The figure is the boss's own (its id); Twin Finale plays the higher section of
       the two bosses (the figure of the boss that reached it). A tell cut short (its boss falls first) ends the breath.
     A boss wave starts at section 0 ('waveStart' sends it: Boss Rush goes from boss to boss with no mode change). The engine
       resets only on a real mode change, so the resume after a pause (resumePlay's setMode('boss')) keeps the section; the
       pause menu itself lets a held breath go, and the next frame of play takes it again if the tell still runs.
   2.0 bosses with their own BMOVE call bmSec(e, n) and bmBreath(on) from their own phase code when they gain one (not the
   engine directly, so Twin Finale and the flag rules hold for them too).
   Rules: v2('bmus') (sound, so also in the Daily Rift); with v2off=bmus or on a 1.2.60 ?test page nothing here calls the
   engine and the music is master's. No game state, timing, rnd(), rr() or Math.random: the wrappers call the originals
   first and only read e.wu / e.wuO afterwards. Checked by flickstorm-steam/tools/phasemus.cjs. */
const BMU={sec:0,br:0,n:0},BMS=new WeakMap();/* BMS: the section each boss reached (kept off the boss, so saves and state are untouched) */
function bmOn(){return typeof v2==='function'&&v2('bmus')}
function bmCall(fn,a,b){try{const m=window.FXA&&FXA.music;if(m&&typeof m[fn]==='function')m[fn](a,b)}catch(er){}}
function bmBreath(on){on=on?1:0;if(on&&!bmOn())return;BMU.br=on;bmCall('setBreath',!!on)}
/* a boss phase tell is running on a living boss (bossTell's e.wu, the OVERDRIVE tell's e.wuO) */
function bmTell(){for(const e of E)if(e.boss&&!e.dead&&(e.wu>0||e.wuO))return true;return false}
/* boss e reached section n: the fight's section is the highest any of its bosses reached (one boss, or both of a Twin Finale) */
function bmSec(e,n){
  if(!bmOn()||!e)return;
  if(n>=3&&(R&&R.rush||rMode()==='rush'))return;
  BMS.set(e,Math.max(BMS.get(e)|0,n));
  let top=e;
  if(WV&&WV.twin)for(const b of WV.twin)if(b&&(BMS.get(b)|0)>(BMS.get(top)|0))top=b;
  BMU.sec=BMS.get(top)|0;BMU.n++;
  bmCall('setSection',BMU.sec,top.bid||'');
  if(BMU.br&&!bmTell())bmBreath(0)/* Twin Finale: the other boss's tell keeps the breath */
}
if(typeof bossTell==='function'){const T0=bossTell;bossTell=function(e,k){const w=e&&e.wu>0;const r=T0.apply(this,arguments);if(bmOn()&&e&&!w&&e.wu>0)bmBreath(1);return r}}
if(typeof b2odTell==='function'){const O0=b2odTell;b2odTell=function(e){const r=O0.apply(this,arguments);if(bmOn()&&e&&e.wuO)bmBreath(1);return r}}
if(typeof b2odGo==='function'){const G0=b2odGo;b2odGo=function(e){const r=G0.apply(this,arguments);if(e&&e.od)bmSec(e,3);return r}}
FSH.on('bossPhase',(e,k)=>{if(k==='rage')bmSec(e,1);else if(k==='desp')bmSec(e,2)});
/* a breath whose tell never ended (its boss fell during it, or the wave ended) lets go */
FSH.on('update',()=>{if(!BMU.br||bmTell())return;bmBreath(0)});
/* back from the pause menu in the middle of a tell: the breath again */
FSH.on('update',()=>{if(!BMU.br&&BMU.held&&bmOn()&&state==='play'&&bmTell())bmBreath(1);BMU.held=0});
FSH.on('waveStart',()=>{BMU.sec=0;BMU.held=0;if(BMU.br)bmBreath(0);if(bmOn()&&WV&&WV.boss)bmCall('setSection',0,'')});
FSH.on('newRun',()=>{BMU.sec=0;BMU.n=0;if(BMU.br)bmBreath(0)});
FSH.on('reset',()=>{BMU.sec=0;BMU.held=0;if(BMU.br)bmBreath(0)});
/* the pause menu (ui.js loads after this file, so openMenu is wrapped once every script has run): no breath under it */
function bmWrapMenu(){if(typeof openMenu!=='function'||openMenu.bm)return;const M0=openMenu;openMenu=function(){const r=M0.apply(this,arguments);if(state==='pause'&&BMU.br){bmBreath(0);BMU.held=1}return r};openMenu.bm=1}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bmWrapMenu);else bmWrapMenu();
