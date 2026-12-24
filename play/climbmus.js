'use strict';
/* Flickstorm 2.0.20 THE TOWER SCORE (cycle 86 lane S, PLAN-2.0 section 7b "Tower score"; brief notes/cycle86/BRIEF-score.md).
   Sound only: the Climb gets its own music build-up, played by audio.js (the TOWER SCORE block, FXA.music.setFloorMin /
   setCounter / setRiser / tsOff). This file only reads the run (R.mode, R.climb {n,m}, G.climb) and tells the music engine;
   no rnd(), no game-state writes, nothing drawn, no tel(). Every Climb kind ('climb', 'dclimb', 'wclimb': climbRun()).
   - the band floor minimum: inside each 10-floor band the floor sets a minimum battle layer intensity: floors 1-2 pad and arp
     (no minimum), 3-5 + drums (0.3), 6-8 + bass (0.5), 9 + lead (0.75); floor 10 is the boss floor (boss music as before, 0).
     The thresholds are audio.js layers(): drums ss(.2,.3), bass ss(.4,.5), lead ss(.65,.75).
   - the counter-line above your best: once the run's height passes the best it started with (the moment climbui.js plays
     the clBest stinger), a quiet high counter-line plays over the battle music for the rest of that climb (the engine starts
     it on the next whole bar, so after the stinger; not over boss music, which has its own figure, nor in Landings' calm
     music). The best: the plain Climb's best for 'climb'; for a Daily / Weekly Climb that tower's best today / this week
     when lane D's G.climb.dh / wh hold it (dcSpec / dcWeekKey, behind typeof), otherwise no counter-line.
   - the flood riser: climbui.js drives the sustained voice through tsRiser(level, hold) every frame.
   setCounter / setRiser are a keepalive: called every frame of play; in pause, cards, run over or after leaving they stop and
   the engine stops the counter and fades the riser in 0.3 s. Leave, the end of a Climb and a normal run switch it all off. */
const TS_FMIN=[0,0,0,.3,.3,.3,.5,.5,.5,.75,0];/* by the floor inside its band, 1..10 */
const TS={run:null,tgt:0,fm:-1,on:0};
const tsMus=()=>{try{return window.FXA&&FXA.music||null}catch(e){return null}};
function tsBandFloor(n){n=Math.floor(+n);if(!(n>=1))n=1;return(n-1)%10+1}
function tsFloorMin(n){return TS_FMIN[tsBandFloor(n)]||0}
/* the height to beat for the counter-line, read once at the start of the run (0 = none) */
function tsBest(kind){try{const c=G.climb;if(!c||typeof c!=='object')return 0;const n=v=>{v=Math.floor(+v);return v>0&&v<=1e7?v:0};
  if(kind==='climb')return n(c.best);
  const rk=R&&R.climb&&typeof R.climb.dk==='string'?R.climb.dk:'',rm=kind==='wclimb'?c.wh:c.dh;if(rk)return rm&&typeof rm==='object'?n(rm[rk]):0;/* the run's own key, as the stinger and the ruler */
  const d=new Date();let key='';
  if(kind==='dclimb'&&c.dh&&typeof c.dh==='object'){if(typeof dcSpec==='function'){const s=dcSpec('dclimb',d);key=s&&(s.key||s.k)||''}if(!key&&typeof c.dk==='string')key=c.dk;return key?n(c.dh[key]):0}
  if(kind==='wclimb'&&c.wh&&typeof c.wh==='object'){if(typeof dcWeekKey==='function')key=dcWeekKey(d)||'';if(!key&&typeof c.wk==='string')key=c.wk;return key?n(c.wh[key]):0}
  }catch(e){}return 0}
function tsTrack(){if(TS.run===R)return;TS.run=R;TS.tgt=tsBest(R.mode);TS.fm=-1;TS.on=1}
function tsAllOff(){const m=tsMus();try{if(m&&m.tsOff)m.tsOff()}catch(e){}TS.fm=-1;TS.on=0}
/* the riser (climbui.js): level 0..0.05 (clRiseLevel), hold = the flood pauses */
function tsRiser(l,h){const m=tsMus();try{if(m&&m.setRiser)m.setRiser(l,h)}catch(e){}}
function tsAbove(){return TS.tgt>0&&clNum(R.climb.m,0,1e7)>TS.tgt}
FSH.on('newRun',()=>{if(clRun()){tsTrack();return}if(TS.on)tsAllOff();TS.run=null});
FSH.on('update',()=>{if(!clRun()||state!=='play')return;tsTrack();const m=tsMus();if(!m||!m.setFloorMin)return;
  const fm=tsFloorMin(R.climb.n);if(fm!==TS.fm){TS.fm=fm;m.setFloorMin(fm)}
  m.setCounter(G.set.music>0&&tsAbove())});/* every frame: the keepalive */
FSH.on('leave',()=>{if(TS.on)tsAllOff();TS.run=null});
FSH.on('climbEnd',()=>{tsAllOff()});
