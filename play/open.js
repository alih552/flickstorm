'use strict';
/* Flickstorm 2.0 P9 "bosses that ask for the attack": the Open Moment (flag open; PLAN-2.0 7e, wUPugc51udc idea 1).
   Every live boss is CLOSED: a comet hit on it deals OP_SHUT (x0.8), with a dull clink and a grey number. A short window
   OPENS (comet hits x OP_OPEN 1.5, a white pop and a big white number) after the boss's own move:
     The Carrier (queen)  as it launches its Motes (its main cooldown e.cd restarts),
     Prism Warden (prism) once its laser volley has fired (OP_PRISM s after the volley starts: warn 1.15 + fire .32),
     Eclipse (eclipse)    as it lands from a teleport,
     The Vortex (maw)     while it PULLs (e.inh > 0): the old x1.5 on PULL stays and is its open window (no extra factor);
   or after a bank shot of 2+ banks by the hero comet (that hit is already open), or when a falling tower lands on it.
   A move window lasts OP_K (22%) of the boss's move cooldown at its current speed, clamped to OP_MIN..OP_MAX s; a bank or
   tower window lasts as long as the boss's last move window. A white ring shrinks from r+40 to r+6 over the window and
   OPEN! shows once per window. The bank trigger locks for OP_LOCK s after a window ends.
   Only comet hits (the hero and its ghost comets, through cometHit) are scaled: Supers, STORM blasts, zaps, vents, towers,
   shards and the rest hit bosses as before. Off in Boss Rush and the Daily Rift (and its practice) and with v2off=open.
   rnd(): the window logic draws none (it reads the boss's own timers in the 'update' hook and uses no particles). The
   damage change makes boss fights shorter or longer, so the random stream differs from the first boss hit on. */
const OP_SHUT=.8,OP_OPEN=1.5,OP_K=.22,OP_MIN=.5,OP_MAX=.9,OP_LOCK=2.5,OP_PRISM=1.47,OP_R0=40,OP_R1=6;
const OP_CD={queen:4.2,prism:6,eclipse:6,maw:7.5};
/* counters for checks (openchk): windows opened by source, OPEN! labels, open and closed hits */
const OP={n:0,src:{},lbl:0,ho:0,hc:0,hq:0,hx:0,hy:0};
function opOn(){return typeof v2r==='function'&&v2r('open')&&!!R&&!R.rush&&!R.daily&&!R.prac&&rMode()!=='rush'}
/* how long a window of boss e lasts: 22% of a move cooldown cd at the boss's current cooldown speed */
function opLen(e,cd){return clamp(OP_K*(cd||OP_CD[e.bid]||6)/((e.desp?1.3:1)*(e.cdk||1)),OP_MIN,OP_MAX)}
function opOpen(e,src,len){
  if(!e||e.dead)return;
  const L=len||e.opW||opLen(e,0);
  OP.src[src]=(OP.src[src]|0)+1;
  if(e.opT>0){if(L>e.opT){e.opT=L;e.opL=Math.max(e.opL,L);if(src==='pull')e.opS=src}return}/* already open: a longer trigger stretches it, no second OPEN! */
  e.opT=e.opL=L;e.opS=src;OP.n++;
  OP.lbl++;txt(e.x,opLblY(e),'OPEN!','#ffffff',21,.85);/* the Warden's back hit is a small blue OPEN! on that toy; this one is big and white, above a boss */
  sfx('spark',{vol:.55,pitch:1.25});haptic(10)
}
/* where OPEN! goes: above the boss, or below it when the top would sit under the HUD boss bar (y < 70) or the boss has a
   live speech bubble (voice.js draws it above the boss) */
function opLblY(e){const up=e.y-e.r-30;return up<70||typeof VC!=='undefined'&&VC.bub&&VC.bub.some(b=>b.e===e)?Math.min(AH-20,e.y+e.r+30):up}
/* comet hit factor (game.js cometHit, boss hits only): open x1.5 (1 while The Vortex PULLs, which already deals x1.5), closed x0.8 */
function opMul(c,e){
  if(!opOn()||!e||!e.boss||c&&c.supM)return 1;/* Super mirror comets (Jinx) hit as before */
  if(c===hero&&!c.ghost&&c.bounces>=2&&!(e.opT>0)&&wT>=(e.opLk||0))opOpen(e,'bank');
  const pull=e.bid==='maw'&&e.inh>(e.inhX||0),open=e.opT>0||pull;
  OP.hx=e.x;OP.hy=e.y-e.r;OP.hq=open?2:1;
  if(open){
    OP.ho++;
    RING.push({x:e.x,y:e.y,r0:e.r+4,r1:e.r+50,t:0,life:.3,col:'#ffffff',w:6});
    sfx('shockwave',{vol:.6,pitch:1.3});
    hitstop=Math.max(hitstop,.045);
    shake(3);
    haptic(18);
    return pull?1:OP_OPEN
  }
  OP.hc++;
  if(gT-(e.opCk||-9)>.12){e.opCk=gT;sfx('shield',{vol:.3,pitch:.6});/* a dull clink and a small grey tick where it struck */
    const k=e.r/((e.r+c.r)||1);RING.push({x:e.x+(c.x-e.x)*k,y:e.y+(c.y-e.y)*k,r0:4,r1:19,t:0,life:.22,col:'#9a92b0',w:3})}
  return OP_SHUT
}
/* seconds until a live boss is next open (0 = open now; Infinity = none): read by the ebot window-holding policy
   (flickstorm-steam/tools/bot/open.js, only with &openbot); the game itself never calls it */
function opNext(){if(!opOn()||!WV||!WV.boss)return Infinity;let m=Infinity;
  for(const e of E){if(!e.boss||e.dead||e.spawnT>0)continue;if(e.opT>0||e.bid==='maw'&&e.inh>(e.inhX||0))return 0;
    const k=(e.desp?1.3:1)*(e.cdk||1),c=Math.max(0,e.cd)/k,t=e.bid==='prism'?(e.opPd>0?e.opPd:c+OP_PRISM):e.bid==='eclipse'?(e.tp>0?e.tp:c+.8):c;if(t<m)m=t}
  return m}
/* the boss's own moves, read from its timers after updBoss ran this frame (no rnd(), no edits to updBoss) */
FSH.on('update',wdt=>{
  OP.hq=0;
  if(!WV||!WV.boss||!opOn())return;
  for(const e of E){
    if(!e.boss||e.dead||e.spawnT>0)continue;
    if(e.opPc==null){e.opPc=e.cd;e.opPtp=e.tp||0;e.opPi=e.inh||0}
    const b=e.bid;
    if(b==='queen'){if(e.cd>e.opPc+.5){e.opW=opLen(e,e.cd);opOpen(e,'move',e.opW)}}
    else if(b==='prism'){if(e.cd>e.opPc+.5){e.opW=opLen(e,e.cd);e.opPd=OP_PRISM}
      if(e.opPd>0){e.opPd-=wdt;if(e.opPd<=0){e.opPd=0;opOpen(e,'move',e.opW)}}}
    else if(b==='eclipse'){if(e.opPtp>0&&!(e.tp>0)){e.opW=opLen(e,e.cd);opOpen(e,'move',e.opW)}}
    else if(b==='maw'){if(e.inh>0&&!(e.opPi>0)){e.opW=opLen(e,e.cd);opOpen(e,'pull',e.inh-(e.inhX||0))}
      if(e.opS==='pull'&&e.opT>0)e.opT=(e.inh>(e.inhX||0)?e.inh-(e.inhX||0):0)+wdt}/* breath: a PULL's last e.inhX s are not open *//* a PULL window lasts exactly as long as the PULL */
    if(e.opT>0){e.opT-=wdt;if(e.opT<=0){e.opT=0;e.opS='';e.opLk=wT+OP_LOCK}}
    e.opPc=e.cd;e.opPtp=e.tp||0;e.opPi=e.inh||0
  }
});
/* a falling tower that lands on a boss opens it (wreck.js towerLand -> wDmg(e, amt, 'topple')) */
if(typeof wDmg==='function'){const w0=wDmg;wDmg=function(e,amt,src){const r=w0.apply(this,arguments);if(src==='topple'&&e&&e.boss&&!e.dead&&opOn())opOpen(e,'tower');return r}}
/* the hit number: open hits get a big white number, closed hits a grey one (the x0.8 already makes it smaller) */
if(typeof num==='function'){const n0=num;num=function(x,y,v,crit){n0.apply(this,arguments);const k=OP.hq;if(!k||x!==OP.hx||y!==OP.hy)return;OP.hq=0;
  for(let i=TX.length-1,j=0;i>=0&&j<10;i--,j++){const q=TX[i];if(!q.n||q.t>=.14||Math.abs(q.x-x)>=20||Math.abs(q.y-y)>=20)continue;
    if(k===2){q.op=1;q.size=Math.max(q.size,20);if(!q.c)q.col='#ffffff';q.life=Math.max(q.life,.8)}else if(!q.c&&!q.op)q.col='#c9c2d8';break}}}
/* the ring: white, shrinking from r+40 to r+6 as the window runs out, over an INK edge so it reads on every floor and
   over the boss art (lowFx: the white stroke only) */
function opRad(e){return e.r+OP_R0+(OP_R1-OP_R0)*clamp(1-e.opT/e.opL,0,1)}
/* drawn first in the air pass (before voice.js's bubbles), so a bubble always sits over the ring */
(FSH.h.drawAirFx||(FSH.h.drawAirFx=[])).unshift(()=>{
  if(!WV||!WV.boss||!opOn())return;
  const lo=lowFx();
  for(const e of E){
    if(!e.boss||e.dead||e.spawnT>0||!(e.opT>0)||!(e.opL>0))continue;
    const r=opRad(e),a=e.opT<.12?e.opT/.12:1;
    cx.save();cx.setLineDash([]);cx.globalAlpha=a;
    if(!lo){cx.strokeStyle='#1c1433';cx.globalAlpha=a*.6;cx.lineWidth=7;cx.beginPath();cx.arc(e.x,e.y,r,0,TAU);cx.stroke();cx.globalAlpha=a}
    cx.strokeStyle='#ffffff';cx.lineWidth=lo?3:3.6;cx.beginPath();cx.arc(e.x,e.y,r,0,TAU);cx.stroke();
    cx.restore()
  }
});
FSH.on('reset',()=>{OP.hq=0});
/* How to play: one line */
FSH.on('howPages',(hp,hw)=>{if(!v2('open'))return;
  hp.push(hw('critx','<b>'+esc(T('OPEN!'))+'</b> '+esc(T('Bosses are tough most of the time. Right after a boss moves, after a bank shot off 2 bounces, or when a tower falls on it, a white ring shrinks around it: hit it then for big damage.'))))});
