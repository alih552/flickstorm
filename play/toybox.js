'use strict';
/* Flickstorm "Toy Box Week" (BACKLOG G5 and G8; flags toybox and toyprac). What we told Apple (nomination #3) is the contract:
   15 to 28 January 2027 the Daily Rift draws its twists from a themed set, and finishing any run earns a new comet colour; after
   the week the colour stays earnable through a trophy, so nobody is locked out.
   When: the device's LOCAL calendar date (the same date that names the Daily Rift, ui.js dayKey), 15..28 January 2027 inclusive.
     tbPhase(): 'before' | 'on' | 'after', read fresh every time, so a session left open past midnight moves on by itself.
     The game is offline, so the clock is trusted: a clock set wrong shows that date's week. Nothing is ever taken back.
   The twists: TB_SET, five of the nine existing twists (no new rules): bumpers, a spilled box, a glass marble, wound-up toys, trick
     tunnels. Royal Court is not in it: the balance bot gets much further with it (wave 39 against 28 for the whole pool). TB_DEAL deals two of them to each of the 14 days: written
     out, so the same date gives the same Rift on every device and in every later version. The hero and the two starting
     cards are what dailySpec() draws for that date anyway. A Rift already started keeps its twists (R.dmod, R.dmod2).
   The colour: SKINS.toybox, Peppermint (a pastel mint with pink sparks; pink was tried and
     dropped: on Ember it read as skin). Granted once by the end of any run (won, lost or ended from the pause menu; every mode)
     that ends inside the week or was started inside it (R.tbw is saved with the run, so a run begun late on 28 January
     counts when it ends). Looks only. After the week the trophy 'toybox' (Out of the Box: reach wave 11 in the Daily Rift, read
     from the existing record G.rbest) pays the same colour; it is listed from 29 January on.
   Shown: the title's goal line names the week and its last day while the colour or today's counted Rift is still open (then the
     normal next goal is back), the mode sheet's Daily Rift row, the Rift's start dialog, and one row on the run-over screen
     when the colour is earned (a tap wears it). No countdown, no streak, no reminder of its own, no word about missing it.
   Practice the week (flag toyprac; only before 15 January): a button under the Daily Rift row plays the week's twists as a run
     that leaves no trace: G is copied when it starts, save() is held while it runs, and the copy comes back when it ends (the
     device settings and the statistics ids stay live). So no colour, record, trophy, Rift result,
     streak, mission step, gold or codex entry, and a saved run is still there afterwards. Like a Climb it is never saved itself.
   No rnd()/rr()/Math.random in this file. No tel() of its own. */

const TB_Y=2027,TB_M=0,TB_D0=15,TB_D1=28;
const TB_SET=['pinball','swarm','glass','speed','warp'];
/* 15, 16, 17 ... 28 January: every pair of the set comes up, none twice within four days, no twist three days running */
const TB_DEAL=[['pinball','glass'],['swarm','speed'],['warp','pinball'],['glass','speed'],['swarm','warp'],['pinball','speed'],['glass','warp'],
  ['swarm','pinball'],['speed','warp'],['pinball','glass'],['swarm','glass'],['warp','pinball'],['glass','speed'],['speed','warp']];
const tbOn=()=>v2('toybox');
/* before / on / after for a local date (default: now) */
function tbPhase(d){d=d||new Date();const v=(d.getFullYear()*12+d.getMonth())*32+d.getDate(),m=(TB_Y*12+TB_M)*32;return v<m+TB_D0?'before':v>m+TB_D1?'after':'on'}
const tbWeek=()=>tbOn()&&tbPhase()==='on';
/* dailySpec() (ui.js) passes every spec through here: inside the week the two twists come from the deal */
function tbSpec(s){if(!tbOn())return s;const k=s.key.split('-'),d=new Date(+k[0],k[1]-1,+k[2],12);if(tbPhase(d)!=='on')return s;const p=TB_DEAL[d.getDate()-TB_D0];if(p){s.mod=p[0];s.mod2=p[1];s.tbw=1}return s}

/* ---------- the colour and its trophy ---------- */
const TB_COL='#7ff0c4',TB_NAME=N_('Peppermint');
if(tbOn())SKINS.toybox={n:TB_NAME,col:TB_COL,pt:'#ff8fc4',how:()=>tbPhase()==='after'?T('Earn the matching trophy to unlock this skin'):T('Finish any run in Toy Box Week, 15-28 January. After that, a trophy gives it too.')};
const tbHas=()=>!!(G.skins&&G.skins.toybox);
const TB_TRO={id:'toybox',n:N_('Out of the Box'),d:N_('Reach wave 11 in the Daily Rift'),c:g=>((g.rbest&&g.rbest.w)|0)>=11,rw:{skin:'toybox'}};
/* listed from 29 January (or once it is earned), so nobody meets a trophy that does not answer yet */
function tbTro(){if(!tbOn()||ACH.includes(TB_TRO)||!(tbPhase()==='after'||G.ach.toybox))return;ACH.push(TB_TRO);ACHP.toybox=g=>[(g.rbest&&g.rbest.w)|0,11]}
/* the end of a run: rows is the run-over list (depthRunEnd), empty and unread for a Climb, which gets a toast */
FSH.on('newRun',(o,snap)=>{if(!snap&&R&&!TBX.on&&tbWeek())R.tbw=1});
FSH.on('runEnd',rows=>{if(!tbOn()||!R||TBX.on||!(R.tbw||tbPhase()==='on')||tbHas())return;G.skins.toybox=1;
  const t=T('Toy Box Week: new comet colour, {0}','<b>'+esc(T(TB_NAME))+'</b>');
  if(climbRun())toast(ico('star')+' '+t,3600);else rows.push('<div class="mdone tbgot"><i style="background:'+TB_COL+'"></i><span>'+t+'</span><button class="btn" id="tbWear">'+T('Wear it')+'</button></div>')});
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('#tbWear');if(!b||b.disabled||!tbHas()||(typeof ovReady==='function'&&!ovReady()))return;
  G.skin='toybox';save();sfx('pick');b.disabled=true;b.innerHTML=ico('check')});

/* ---------- where the week is named ---------- */
const TB_LAST=()=>T('until 28 January'),TB_SPAN=()=>T('15-28 January');
/* the title's goal line during the week ('' = show the normal next goal) */
function tbLine(){if(!tbWeek())return'';const c=!tbHas(),r=G.dtry!==dailySpec().key;if(!c&&!r)return'';
  return'<button class="goal tbl" id="tbL" data-k="tbw"><b>'+T('Toy Box Week')+'</b> <i>'+TB_LAST()+'</i><br>'+(c?T('Finish any run for a new comet colour'):T('Today\'s Daily Rift is ready'))+'</button>'}
/* the Daily Rift row of the mode sheet: a line during the week, the practice button before it */
function tbRow(){if(!tbOn())return'';const p=tbPhase();
  if(p==='on')return'<div class="tbn"><b>'+T('Toy Box Week')+' · '+TB_LAST()+'</b><span>'+T('Two toy box twists every day.')+(tbHas()?'':' '+T('Finish any run for a new comet colour'))+'</span></div>';
  if(p==='before'&&v2('toyprac'))return'<div class="tbn"><b>'+T('Toy Box Week')+' · '+TB_SPAN()+'</b><span>'+T('Two toy box twists every day.')+'</span><button class="btn" id="tbPrac">'+T('Practice the week')+'</button></div>';
  return''}
function tbBind(){const b=$('tbPrac');if(b)b.onclick=()=>{sfx('ui');tbAsk()}}
/* one line in the Rift's start dialog */
const tbDlg=()=>tbWeek()?'<b>'+T('Toy Box Week')+'</b> · '+TB_LAST()+'<br>':'';

/* ---------- practice the week ---------- */
/* TBX.on: a practice run is being played; g: the save as it was before it (JSON); n: practice runs started this session */
const TBX={on:0,g:'',n:0,sp:null};
/* which day of the week a practice plays: a different one each time and each day */
function tbPSpec(){const d=new Date(),i=(d.getFullYear()*372+d.getMonth()*31+d.getDate()+TBX.n*5)%TB_DEAL.length,s=dailySpec(new Date(TB_Y,TB_M,TB_D0+i,12));
  return{key:dayKey(d),hero:RIFT_H[(i+TBX.n)%RIFT_H.length],mod:s.mod,mod2:s.mod2,cards:s.cards,tbp:1}}
function tbAsk(){const s=tbPSpec();TBX.sp=s;
  ask(T('Practice the week'),T('<b>{0}</b>, starting with {1} and {2}.',HEROES[s.hero].name,esc(T(CARDS[s.cards[0]].n)),esc(T(CARDS[s.cards[1]].n)))+'<br>'+riftMods(s).map(m=>'<b>'+esc(T(m.n))+'</b>: '+esc(T(m.d))).join('<br>')+'<br><br>'+T('A practice run gives nothing and changes nothing: no gold, records or missions.')+(G.run?' '+T('Your saved run stays.'):''),T('Start'),T('Cancel'),tbStart)}
function tbStart(){if(TBX.on)return;if(!tbOn()||tbPhase()!=='before'){TBX.sp=null;closeSheet(true);showHome();return}/* the week began while this was open */
  const s=TBX.sp||tbPSpec();closeSheet(true);TBX.g=JSON.stringify(G);TBX.on=1;TBX.n++;TBX.sp=null;G.run=null;try{newRun(null,null,s)}catch(e){showHome();throw e}/* showHome gives the save back */}
/* give the save back as it was: only what belongs to the device stays live */
const TB_LIVE=['set','tid','t0','tf','ns','rate'];
function tbBack(){if(!TBX.g)return;const o=JSON.parse(TBX.g);for(const k of TB_LIVE)if(k in G)o[k]=G[k];G=o}
/* gameOver() asks here first: a practice run ends on its own small panel and writes nothing */
function tbOver(){if(!TBX.on)return 0;
  const k=R.kills|0,ch=R.bestChain|0,w=R.wave|0,h=R.hero;
  tbBack();FSH.emit('runEnd',[]);tbBack();/* the lanes' run-end effects (the comet comes apart, the curtain) play; whatever they noted is dropped */
  sfx('gameOver');mus('setMode','menu');
  const go=()=>{if(tbDone())return;/* once more: a lane's hint timer may have written meanwhile */
    openOv('<div class="ovT red">'+T('RUN OVER')+'</div><div class="ovS">'+T('Toy Box Week')+' · '+T('practice')+'<br>'+T('Wave {0}',w)+' · '+(HEROES[h]||HEROES.nova).name+'</div>'
      +'<div class="stats"><div class="stat"><b>'+fmt(k)+'</b><span>'+T('kills')+'</span></div><div class="stat"><b>'+fmt(ch)+'</b><span>'+T('chain')+'</span></div></div>'
      +'<div class="ovS">'+T('A practice run gives nothing and changes nothing: no gold, records or missions.')+'</div>'
      +'<div class="hbtns goB">'+(tbPhase()==='before'?'<button class="btn big" id="tbAgain">'+T('PLAY AGAIN')+'<small>'+T('Practice the week')+'</small></button>':'')+'<button class="btn ghost" id="goHome">'+T('Menu')+'</button></div>');
    on('tbAgain',()=>{sfx('ui');closeOv();state='home';tbStart()});
    on('goHome',()=>{sfx('ui');closeOv();showHome()})};
  if(!FSH.claim('overHold',go))setTimeout(go,650);return 1}
/* any other way out of a practice run (the page went home without a run-over) gives the save back too */
function tbHome(){if(TBX.on)tbDone()}
/* 1 = another tab saved meanwhile: its progress is loaded, nothing is written over it */
function tbDone(){tbBack();TBX.on=0;TBX.g='';if(LOADED&&otherTab(1)){LOADED=false;location.reload();return 1}save();return 0}
/* while a practice run is on, nothing is written (core.js save; the desktop shell's last write asks TBX.on itself) */
{const S0=save;save=function(){if(TBX.on)return;S0()}}
