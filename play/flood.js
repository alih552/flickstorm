'use strict';
/* Flickstorm 2.0q "The Flood" (lane QA, PLAN-2.0 7e P8: a run ends in a show).
   The wave before each later boss (w%10===9 from wave 19: 19, 29, 39, 49 ...) does not clear when its normal budget is out:
   a short finale stream of the crowd's one-hit small kinds pours in from the arena edges, then the wave clears as usual and the
   boss wave follows (Twin Finale at Heat 10 wave 30 and The Maw at wave 40 unchanged).
   Timeline: the budget is spent -> the banner "THE FLOOD" (1.1 s lead, the rising 'flood' rumble, a light flash and shake) ->
   FL_DUR s of stream (6 s at wave 19, +1 s per later boss, at most 8 s) -> the wave clears once the stream is over AND the arena
   is empty -> a "FLOOD HELD · n" label on the clear.
   Stream (a tide pouring in): a pulse every .6 s easing to .25 s; each pulse is a row of 3 -> 8 (+1 at wave 29, +2 from 39)
   mite/runner along ONE edge band, entering as a ripple; the front's edge turns every 1.7 s (top, right, bottom, left), never
   the edge the comet is nearest to, and any spot within 170 u of the comet is skipped (mkEnemy's spawn delay applies). Flood
   cap: E.length < 70 + wave (the spawner's is 55 + wave). About 75 at wave 19, 100+ at 29, 120+ at 39.
   Rules (the owner's "harder, never easier"): flood enemies are marked e.flood=1, e.xp=0, e.gold=0 and their kill pays NO XP,
   gold, STORM, chain, hearts, stars, cores, chests, Midas gold, Sparks (e.spk0) or lifetime kills/crits (game.js claims 'killFx' before the 'kill' emit,
   so super.js never counts them itself; one exception, by design: the tide feeds your Super a little, so firing it into the Flood
   is a choice and not a trap: while a Super counts kills (SU.cnt), every second flood kill counts as one Super kill; the Midas crit drop and G.tot.crits skip e.flood). They hurt like any enemy. Score only: each flood kill
   counts twice in the run score (R.kills +1 = 6 points, plus R.wsc +FL_SC = 6 more; G.tot.kills is not counted). No reward by chance.
   Never: the Daily Rift (v2r), Boss Rush, Daily Rift practice, waves 1-18, boss waves, surprise waves (v.sp: they are their own
   show with their own clear rules; a surprise on a 9-wave keeps 1.2.60 behaviour), the Victory Lap (never a 9-wave anyway).
   rnd(): nothing here draws rnd() before the stream starts (the start test reads state only), so with the flag off or before
   the Flood the game draws the same numbers as master; the stream draws rnd() (the row's spots and kinds, mkEnemy) only while it runs; the Spark pick draws none. No
   rnd() in drawing (gT only).
   Look: the table light dims to dusk (a flat violet wash on the floor at up to 40%, under the toys), a red edge glow pulses (the shared 1-HP
   vignette canvas, no new cache), the HUD wave label and bar turn red and the bar drains as the Flood clock, and a small red
   "THE FLOOD" tag with its time bar sits at the top of the arena once the banner has gone. lowFx(): the flat wash and the tag
   only (no pulse, no vignette). Hooks: waveHold (game.js updSpawner, the clear test; fsPredict asks it with no arguments),
   killFx (game.js killEnemy), waveBar (ui.js updHUD), update, cleared, drawFloorFx, drawTop, drawScreen, newRun, reset,
   runEnd, leave, waveStart. Gated by v2r('flood') (?test pages see it only with &v2 or &flood). Nothing is saved. */

const FLD={w:0,on:0,t:0,dur:0,next:0,gi:0,n:0,k:0,lit:0,box:null,cls:0,held:0,side:-1,sideT:0};
const FL_LEAD=1.1,FL_SC=6,FL_SIDE=1.7,FL_MIN=170;
const flWave=w=>w>=19&&w%10===9;
/* every test reads state only: no rnd(), no side effects */
function flOk(v){return !!v&&!!R&&!v.boss&&!v.sp&&!v.lap&&flWave(v.w)&&typeof v2r==='function'&&v2r('flood')&&!R.rush&&!R.daily&&!R.prac&&rMode()!=='rush'&&!climbRun()/* the Climb has its own rising flood (cycle 85) */}
const flLive=()=>FLD.on===1&&!!WV&&FLD.w===WV.w;
/* 0..1 through the stream (the lead counts as 0) */
const flProg=()=>clamp((FLD.t-FL_LEAD)/(FLD.dur||1),0,1);
const flBonus=w=>Math.min(2,Math.floor((w-19)/10));/* +1 at wave 29, +2 from 39 */
/* the edge the comet is nearest to: 0 top, 1 right, 2 bottom, 3 left */
function flNear(){const d=[hero.y,AW-hero.x,AH-hero.y,hero.x];let k=0;for(let i=1;i<4;i++)if(d[i]<d[k])k=i;return k}
/* the next front: the edge after the current one (top, right, bottom, left), never the one the comet is nearest to */
function flNextSide(){const nr=flNear();let s=FLD.side<0?(nr+2)%4:(FLD.side+1)%4;if(s===nr)s=(s+1)%4;return s}

function flStart(v){
  Object.assign(FLD,{w:v.w,on:1,t:0,dur:6+flBonus(v.w),next:FL_LEAD,gi:0,n:0,k:0,held:0,side:-1,sideT:0});
  banner={t:0,life:3,tag:T('WAVE {0}',v.w),txt:T('THE FLOOD'),sub:T('Hold the line. The boss is coming.'),col:'#ff5d8f'};
  flash('255,61,74',.14);
  shake(6);
  haptic(45);
  RING.push({x:AW/2,y:AH*.36,r0:20,r1:AW*.62,t:0,life:.6,col:'#ff5d8f',w:8});
  sfx('flood')
}
/* one pulse of the tide: a row of n along one edge band, entering as a ripple (mkEnemy's spawn delay + i*.035); a spot within
   FL_MIN of the comet is skipped (fairness), so a row near the comet comes in thinner */
function flPulse(n){
  const s=FLD.side,out=[],horiz=s===0||s===2;
  const span=horiz?AW-56:Math.min(AH-180,n*46),c0=horiz?AW/2:clamp(AH/2+(rnd()-.5)*(AH-180-span),90+span/2,AH-90-span/2);
  for(let i=0;i<n;i++){
    const u=n===1?.5:i/(n-1),a=(horiz?28:c0-span/2)+u*span+(rnd()-.5)*14,b=22+rnd()*26;
    const x=horiz?clamp(a,24,AW-24):s===1?AW-b:b,y=horiz?(s===0?b:AH-b):clamp(a,24,AH-24);
    if(Math.hypot(x-hero.x,y-hero.y)<FL_MIN)continue;
    const e=mkEnemy(rnd()<.6?'mite':'runner',x,y,false,.1+i*.035);
    e.flood=1;e.xp=0;e.gold=0;e.spk0=1;/* spk0: never picked as a Spark */
    out.push(e)}
  if(out.length)sfx('spawn',{vol:.55});
  return out}
/* the stream: rnd() only from here (the row's spots, the kinds, mkEnemy) */
function flTick(v,dt){
  FLD.t+=dt;
  if(FLD.t>=FL_LEAD+FLD.dur){FLD.on=2;return}
  if(FLD.t<FLD.next||E.length>=70+v.w)return;
  if(FLD.side<0||FLD.t>=FLD.sideT){FLD.side=flNextSide();FLD.sideT=FLD.t+FL_SIDE}
  const p=flProg(),n=Math.min(70+v.w-E.length,3+Math.floor(p*5.99)+flBonus(v.w));
  const out=flPulse(n);
  FLD.n+=out.length;FLD.gi++;
  FLD.next=FLD.t+lerp(.6,.25,p)
}
/* game.js updSpawner, after the alive test: 1 holds the clear while the stream runs. fsPredict asks with no wave: no side effects */
FSH.on('waveHold',(v,dt)=>{
  if(!v)return flLive()?1:0;
  if(v.boss)return 0;
  if(FLD.w!==v.w){if(v.spent<v.budget||!flOk(v))return 0;flStart(v)}
  if(FLD.on!==1)return 0;
  if(dt>0)flTick(v,dt);
  return FLD.on===1?1:0
});
/* game.js killEnemy, before the 'kill' emit: a flood enemy's kill is the pop, the count and the score, nothing else */
FSH.on('killFx',(e,src)=>{
  if(!e||!e.flood||e.boss)return 0;
  pop(e.x,e.y,e.r);
  lastKX=e.x;
  lastKY=e.y;
  if(src!=='self'){R.kills++;R.wsc=(R.wsc|0)+FL_SC;FLD.k++}/* R.kills for the run score only: no lifetime kills (meta missions) */
  /* the tide feeds your Super a little, so firing it into the Flood is a choice and not a trap: every second flood kill counts as
     one Super kill, exactly as super.js's 'kill' handler adds it (sparkcol x2, its sparks); deterministic (FLD.k even), no rnd() */
  if(src!=='self'&&FLD.k%2===0&&typeof SU==='object'&&SU.cnt&&v2r('super')){const k=lv('sparkcol')?2:1;for(let i=0;i<k;i++){if(SU.pops.length<SUP_SPK)SU.pops.push(gT)}SU.n+=k;SU.kills++}
  burst(e.x,e.y,e.col,7,250);
  shatter(e.x,e.y,e.col,5,220);
  sfx('kill',{combo:Math.min(FLD.k,40),vol:.75});
  return 1
});
/* ui.js updHUD: the wave bar drains as the Flood clock (a value > 0 replaces the bar's fill) */
FSH.on('waveBar',()=>flLive()?Math.max(.001,1-flProg()):0);
FSH.on('update',(wdt,rdt)=>{
  const on=flLive()||FLD.on===2&&!!WV&&FLD.w===WV.w&&WV.phase==='fight',d=rdt>0?rdt:0;
  FLD.lit+=((on?1:0)-FLD.lit)*Math.min(1,d*(on?2.2:1.5));
  if(FLD.lit<.002&&!on)FLD.lit=0;
  const live=flLive()?1:0;
  if(live!==FLD.cls){FLD.cls=live;const b=FLD.box||(FLD.box=document.getElementById('wavebox'));if(b)b.classList.toggle('flood',!!live)}
});
FSH.on('cleared',v=>{
  if(!v||FLD.w!==v.w||!FLD.on)return;
  FLD.on=0;FLD.held=FLD.k;
  /* below the WAVE CLEAR banner's lines (it sits at AH*.36), drifting up only a little */
  if(TX.length>70)TX.shift();
  TX.push({x:AW/2,y:AH*.64,s:T('FLOOD HELD · {0}',FLD.k),col:'#ffd25a',size:19,t:0,life:1.9,vy:-10});
  RING.push({x:AW/2,y:AH*.64,r0:10,r1:AW*.5,t:0,life:.5,col:'#ffd25a',w:6});
  shake(3)
});
const flClear=()=>{FLD.w=0;FLD.on=0;FLD.t=0;FLD.lit=0;if(FLD.cls){FLD.cls=0;const b=FLD.box||document.getElementById('wavebox');if(b)b.classList.remove('flood')}};
FSH.on('newRun',flClear);
FSH.on('reset',flClear);
FSH.on('runEnd',flClear);/* game over (depthRunEnd) */
FSH.on('leave',flClear);
FSH.on('waveStart',w=>{if(FLD.w&&FLD.w!==w){FLD.on=0;FLD.w=0}});

/* ---------- the look ---------- */
/* the table light shifts to dusk: a flat violet wash on the floor, under the toys (world space) */
const FL_WASH=[];for(let i=0;i<=32;i++)FL_WASH.push('rgba(46,16,78,'+(.4*i/32).toFixed(3)+')');/* the wash in 33 steps, built once */
FSH.on('drawFloorFx',()=>{if(FLD.lit<=0||state!=='play')return;
  cx.fillStyle=FL_WASH[Math.round(FLD.lit*32)];cx.fillRect(0,0,AW,AH)});
/* the red edge glow (screen space): the shared 1-HP vignette canvas, pulsing; none on lowFx */
FSH.on('drawScreen',()=>{if(FLD.lit<=0||state!=='play'||lowFx())return;
  vig('255,61,74',.35,.75,FLD.lit*(.22+.09*Math.sin(gT*5)))});
/* the Flood tag: a small red label and its time bar at the top of the arena, once the banner has gone */
FSH.on('drawTop',()=>{if(!flLive()||state!=='play'||FLD.t<2.7)return;
  const a=Math.min(1,(FLD.t-2.7)/.3),y=22,bw=118,lf=lowFx();
  cx.save();cx.globalAlpha=a;cx.textAlign='center';cx.textBaseline='middle';cx.setLineDash([]);
  fitText(cx,T('THE FLOOD'),AW/2,y,170,15,FT,{col:'#ff5a64',b:3,oy:lf?0:1.2});
  const bx=AW/2-bw/2,by=y+12,f=1-flProg();
  cx.fillStyle=INK;rrectC(cx,bx-2,by-2,bw+4,9,4.5);cx.fill();
  cx.fillStyle='#ff3d4a';if(f>0){rrectC(cx,bx,by,Math.max(5,bw*f),5,2.5);cx.fill()}
  cx.restore()});
/* the HUD wave label and bar turn red while the stream runs (#wavebox.flood; updHUD never touches #wavebox's class) */
(()=>{try{const s=document.createElement('style');s.textContent='#wavebox.flood #waveT{color:#ff5a64}#wavebox.flood #waveBar i{background:#ff3d4a}';document.head.appendChild(s)}catch(e){}})();
