'use strict';
/* Flickstorm: HUD, menus, card picks, chests, meta progression, missions, boot. */

/* ---------- HUD ---------- */
let hudT=0,hudKey='';
function showHUD(on){if(on)closeSheet(true);$('hud').hidden=$('sideL').hidden=$('sideR').hidden=!on;$('home').hidden=!!on;if(on)updHUD(true);stormKey='';if(!on)$('stormBtn').hidden=true;else stormUI()}
let musT=0;
function hudTick(dt){hudT-=dt;if(hudT<=0){hudT=.1;updHUD(false)}musT-=dt;if(musT<=0&&R&&WV){musT=.25;const fight=WV.phase==='fight';let v=fight?clamp(.3+.45*Math.min(1,E.length/28)+R.chain/40+(WV.boss?.25:0),0,1):.2;if(R.stormT>0)v=1;mus('setIntensity',v)}}
function updHUD(force){
  if(!R||!S)return;
  const hk=R.hp+'/'+S.maxHp+'/'+(R.aegis?1:0);
  if(force||hk!==hudKey){
    hudKey=hk;
    let h='';
    const hn=S.maxHp+(R.aegis?1:0),he=$('hearts');/* one row always: smaller hearts from 7, a counter from 9 */
    if(hn>8)h=`<span class="ht${R.hp>0?'':' e'}">${ico('heart')}</span><span class="hn">${R.hp}<i>/${S.maxHp}</i></span>`;else for(let i=0;i<S.maxHp;i++)h+=`<span class="ht${i<R.hp?'':' e'}">${ico('heart')}</span>`;
    if(R.aegis)h+='<span class="ht sh">'+ico('shield')+'</span>';
    he.classList.toggle('h7',hn>6&&hn<=8);
    he.innerHTML=h
  }
  const wt=$('waveT');
  const boss=WV&&WV.boss;
  const ev=WV&&WV.phase==='fight'?(WV.sp?SURP[WV.sp]:WV.ev?EVT[WV.ev]:null):null;
  const rwI=WV&&WV.phase==='fight'?[WV.rew,WV.rew2].filter(Boolean).map(id=>ico(DOOR_REW[id].i)).join(''):'';
  const pre=(R.contract&&WV&&R.contract.w===R.wave&&WV.phase==='fight'?ico('contract')+' ':'')+(R.rush?ico('skull')+' ':'')+(R.daily?ico('sun')+' ':'')+(R.omen&&OMEN[R.omen]?'<span class="omi">'+ico(OMEN[R.omen].i)+'</span> ':''),base=climbRun()&&typeof climbHud==='function'?climbHud():boss?T('BOSS · W{0}',R.wave):T('WAVE {0}##hud',R.wave),evS=!boss&&ev?' · '+T(ev.n):!boss&&WV&&WV.tr&&WV.phase==='fight'&&typeof trHud==='function'?' · '+trHud(WV):'',rwS=!boss&&rwI?' · '+rwI:'',htS=(!boss&&R.heat?' · '+ico('heat')+R.heat:'')+(!R.rush&&R.pr?' · <span class="prc">'+ico('up')+(R.pr|0)+(R.pr>=PR_THIN&&PR_ON&&!hr(4)?'<span class="prth">'+ico('heart')+'½</span>':'')+'</span>':''),label=pre+base+evS+rwS+htS,stk=R.stock&&typeof stockChip==='function'?stockChip(1):'';
  if(wt.dataset.l!==label+stk){
    wt.dataset.l=label+stk;
    wt.innerHTML=label;
    let fs=WIDE?19:(LANG==='ru'?14:16);
    const mn=WIDE?13:12,over=()=>{
      wt.style.width='max-content';
      const n=wt.getBoundingClientRect().width;
      wt.style.width='';
      return n>wt.getBoundingClientRect().width+.01
    };
    wt.style.fontSize='';
    while(over()&&fs>mn){
      fs-=.5;
      wt.style.fontSize=fs+'px'
    }
    /* lane T (Trials, cycle 80): on a Trial wave the counter (and its countdown) is the objective, so it is the last thing to
       go: the wave number goes first, then the door chips, then Heat/Pressure, then the omen/contract icons; then the font may
       shrink to 10 px; the counter itself is never dropped. Other waves keep the old order (the event, then the rewards). */
    const trS=evS&&!ev&&WV&&WV.tr?evS.slice(3):'';
    if(trS){
      for(const h of [pre+trS+rwS+htS,pre+trS+htS,pre+trS,trS]){if(!over())break;wt.innerHTML=h}
      while(over()&&fs>10){fs-=.5;wt.style.fontSize=fs+'px'}
    }
    if(!trS&&over()&&evS)wt.innerHTML=pre+base+rwS+htS;
    if(!trS&&over()&&rwS)wt.innerHTML=pre+base+htS;
    /* stock (stock.js): the STOCK chip goes in last, on what already fits; icon-only, or left out, so it never cuts the label */
    if(stk&&!over()){const h=wt.innerHTML;wt.innerHTML=stk+h;if(over()){wt.innerHTML=stockChip(2)+h;if(over())wt.innerHTML=h}}
  }
  wt.className=boss?'boss':'';
  let f=0;
  if(WV){
    if(WV.boss){
      const b=WV.boss0;
      f=b?1-clamp(b.hp/b.maxHp,0,1):1
    }else{
      let alive=0;
      for(const e of E)if(!e.dead&&EN[e.type])alive+=e.bc!=null?e.bc:EN[e.type].cost;
      f=WV.budget?clamp((WV.spent-alive)/WV.budget,0,1):1
    }
    if(WV.phase!=='fight')f=1;
    f=FSH.claim('waveBar',f)||f;/* 2.0q: The Flood drains the bar as its clock (flood.js) */
  }
  $('waveBar').firstChild.style.width=(f*100).toFixed(1)+'%';
  const gs=fmt(R.gold),gt=$('goldT');
  if(gt.dataset.v!==gs){
    gt.dataset.v=gs;
    gt.innerHTML=ico('gold')+' '+gs
  }
  $('xpbar').firstChild.style.width=(clamp(R.xp/R.xpNext,0,1)*100).toFixed(1)+'%';
  const held=R.pendLv>0&&tempoHold(),ls=T('LV {0}',R.level)+(held?' +'+R.pendLv:'');
  if($('lvT').textContent!==ls){
    $('lvT').textContent=ls;
    $('lvT').classList.toggle('held',held)
  }
  updSide();
}

/* ---------- overlays ---------- */
let ovAt=0;
let ovFT=0;
function openOv(html,again){hlSup(false);/* hlead: no Super double under the pause menu or a card screen (the next frame of play brings it back) */$('stormBtn').hidden=true;try{callout=null;chainPop=null}catch(e){}stormKey='';const o=$('ov');clearTimeout(ovFT);$('ovF').hidden=true;document.body.classList.add('ovon');o.hidden=false;$('ovc').onclick=null;$('ovc').classList.toggle('noan',!!again);$('ovc').innerHTML=html;o.scrollTop=0;ovAt=performance.now()}
function closeOv(){const o=$('ov'),was=!o.hidden;o.hidden=true;$('ovc').innerHTML='';document.body.classList.remove('ovon');if(was){const f=$('ovF');f.hidden=false;clearTimeout(ovFT);ovFT=setTimeout(()=>{f.hidden=true},160)}}
const ovReady=()=>performance.now()-ovAt>380;
function on(id,fn){const el=$(id);if(el)el.onclick=e=>{if(!ovReady()&&!$('ov').hidden)return;unlockAudio();fn(e)}}

/* ---------- card offers ---------- */
function tierRoll(luck){const w=[60,28*(1+luck*.035),9*(1+luck*.06),2.2*(1+luck*.09)];let t=w[0]+w[1]+w[2]+w[3],v=rnd()*t;for(let i=0;i<4;i++){v-=w[i];if(v<=0)return i}return 0}
function eligible(id){const c=CARDS[id],cur=R.cards[id];
  if(R.banned&&R.banned[id])return false;
  if(c.v2&&!v2r(c.v2))return false;/* 2.0: a lane's card is offered only while its feature is on (PLAN-2.0 9.1) */
  if(c.ok&&!c.ok(id))return false;/* 2.0: a row's own condition (Super cards from wave 6, W2 after the first fort); 1.2.60 rows have none */
  if(R.rush&&(id==='mend'||id==='bumpking'))return false;
  if(id==='light'&&(R.rush||(WV&&WV.boss)))return false;
  if((id==='cap'||id==='pact')&&S.charges>=8)return false;
  if(id==='fuel'&&S.charges>=7)return false;
  if(c.haz&&(!HAZ.some(h=>h.k===c.haz)||!(dm('warp')||dm('lava')||R.wave>=40||R.wave%10<9&&(!R.route||R.wave<=10||landHas(c.haz)))))return false;/* lands: a route offers a region card only in a land with its hazard */
  if(c.k==='h')return R.hp<S.maxHp;
  if(c.k==='m')return true;
  if(c.k==='s')return true;
  if(cur&&c.max&&cur.n>=c.max)return false;
  if(c.k==='a'&&cur&&cur.n>=3&&om('fusion'))return false;/* Early Fusion omen: abilities stop at level 3, fusions need level 1 */
  if(c.k==='f')return c.req.every(r=>lv(r)>=(om('fusion')?1:2));
  if(c.k==='c')return !cur;
  return true}
function rollCard(luck,noCurse,exclude){
  exclude=exclude||new Set();
  const newb=!(G.tot.ends|0)&&!(G.best>0)&&!R.rush&&!R.daily&&R.level<=2;if(newb)noCurse=true;
  /* fusions are never offered: a ready fusion drops a Fusion Core in the arena (coreDrop in game.js) */
  const r=rnd();
  if(!noCurse&&r<.07){const cs=Object.keys(CARDS).filter(id=>CARDS[id].k==='c'&&eligible(id)&&!exclude.has(id));if(cs.length)return{id:pick(cs),t:-1}}
  if(!noCurse&&r>.93&&!exclude.has('mystery'))return{id:'mystery',t:2};
  const t=tierRoll(luck);
  let pool=Object.keys(CARDS).filter(id=>{const c=CARDS[id];if(exclude.has(id)||!eligible(id))return false;return c.k==='s'||c.k==='a'||c.k==='h'});
  if(newb){const ab=pool.filter(id=>CARDS[id].k==='a');if(ab.length)pool=ab}
  const it=wpick(pool,id=>{const c=CARDS[id];if(c.k==='h')return R.hp<=2?3:.8;if(c.k==='s')return 1;if(id==='burn'||id==='fuel')return R.wave%10>=7?1.4:.35;
    const own=lv(id)>0?1.6:1,pair=fusePair(id)?1.5:1;return(c.r===2?(t>=2?1.2:.45):(t>=1?1.1:.75))*own*pair});
  const c=CARDS[it];
  return{id:it,t:c.k==='s'?t:c.k==='h'?0:c.r};
}
/* an ability whose fusion partner is already owned is offered more often, so a first fusion is in reach by about wave 8-10 */
const fusePair=id=>{for(const f in CARDS){const c=CARDS[f];if(c.k==='f'&&!R.cards[f]&&c.req.includes(id)&&c.req.some(r=>r!==id&&lv(r)>0))return true}return false};
function offer(n,luck,safe){const ex=new Set(),out=[];
  for(let i=0;i<n;i++){const o=rollCard(luck==null?S.luck:luck,!!safe,ex);ex.add(o.id);out.push(o)}
  return out}
function cardDesc(o){const c=CARDS[o.id];if(c.k==='s')return c.d(TM[o.t]);if(c.k==='a')return c.d(lv(o.id)+1);return c.d()}
function cardCls(o){const c=CARDS[o.id];if(c.k==='r')return 'rl';if(c.k==='c')return 'cu';if(c.k==='m')return 'my';return c.k==='s'||c.k==='h'?'ks':'ka'}
function rarLabel(o){const c=CARDS[o.id];if(o.id==='burn')return T('Burns out · 6 waves');if(o.id==='light')return T('Burns out · next boss');if(o.id==='fuel')return T('Burns out · 4 waves');if(c.k==='r')return T('Relic · lasts the whole run');if(c.k==='c')return T('Cursed · big upside');if(c.k==='m')return T('??? · Mystery');if(c.k==='f')return T('Fusion');if(c.k==='h')return T('Heal');return c.k==='a'?T('Ability'):T('Boost')}
function lvLabel(o){const c=CARDS[o.id];if(c.k!=='a')return c.k==='s'&&R.cards[o.id]?T('OWNED ×{0}',R.cards[o.id].n):'';const l=lv(o.id);return l?T('LV {0} to {1}',l,l+1):T('NEW')}
function fuseHint(id){if(CARDS[id].k!=="a")return"";const B=R.banned||{};for(const f in CARDS){const c=CARDS[f];if(c.k!=="f"||R.cards[f]||B[f]||!c.req.includes(id))continue;const other=c.req.find(x=>x!==id);if(!lv(other)||(B[other]&&lv(other)<2))continue;return`<div class="fh">${ico('constel')} ${T('Fuses with your {0} into {1}',esc(T(CARDS[other].n)),esc(T(c.n)))}</div>`}return""}
function cardHtml(o,i){const c=CARDS[o.id];return`<button class="card ${cardCls(o)}" data-i="${i}" style="animation-delay:${i*.07}s"><div class="ic">${ico(c.i)}</div><div class="tx"><div class="ra">${rarLabel(o)}</div><div class="nm">${esc(T(c.n))}</div><div class="ds">${esc(cardDesc(o))}</div>${fuseHint(o.id)}</div><div class="lv">${lvLabel(o)}</div><kbd class="key">${i+1}</kbd></button>`}

let curOffer=null;
function openPending(){
  if(R.pendRelic){R.pendRelic=Math.max(0,(R.pendRelic|0)-1);showRelics();return}
  if(R.pendBarg){R.pendBarg=0;showBargain();return}
  if(R.pendBoon){const b=R.pendBoon;R.pendBoon=0;showCards(b);return}
  if(R.pendMys>0){R.pendMys--;state='cards';revealMystery(R.wave<=1&&R.hero==='jinx'&&R.kills===0);return}
  if(R.pendLv>0){showCards();return}
  if(R.pendChest>0){showChest();return}
  if(R.pendShop){R.pendShop=0;showMerchant();return}
  resumePlay();
}
function hpTag(){return R&&S?` <span class="hpt">${ico('heart')} ${Math.max(0,R.hp)}/${S.maxHp}</span>`:''}
function resumePlay(){closeOv();stormKey='';if(hero)hero.buf=null;if(hasPend()&&!tempoHold()){openPending();return}state='play';ts=.15;if(hero)hero.inv=Math.max(hero.inv,.35);mus('setMode',WV&&WV.phase==='fight'?(WV.boss?'boss':'battle'):'shop');updHUD(true);stormUI()}
let curBoon=false;
/* Skip waits (1.2.47): the Skip button arms after SKIP_ARM s (longer in a player's first 3 runs), so a stray thumb mid-flick can't throw away a level-up */
const SKIP_ARM=.9,SKIP_ARM_NEW=1.6;
function skipArm(){return (G.runs|0)<=3?SKIP_ARM_NEW:SKIP_ARM}
function showCards(boon){
  curBoon=boon||false;state='cards';if(boon===1&&!R.boonOffer){R.boonOffer=offer(3,S.luck+35,true).map(o=>CARDS[o.id].k==='s'&&o.t<1?{id:o.id,t:1}:o);if(G.run&&G.run.pendBoon===1){G.run.boonOffer=R.boonOffer;G.run.rerolls=R.rerolls;G.run.banishes=R.banishes;G.run.banned=JSON.parse(JSON.stringify(R.banned||{}));save()}}curOffer=boon===1?R.boonOffer:boon?offer(3,S.luck+35,true).map(o=>CARDS[o.id].k==='s'&&o.t<1?{id:o.id,t:1}:o):offer(3);
  /* Mystery Rift omen: every level-up offer holds one Mystery card */
  if(!boon&&om('mystery')&&!curOffer.some(o=>o.id==='mystery'))curOffer[curOffer.length-1]={id:'mystery',t:2};sfx('card');
  const lvTo=R.level-R.pendLv+1,rd=R.rush&&!boon,qd=!boon&&preRun()&&R.quick;
  openOv(`<div class="ovT">${boon>=2?T('BONUS CARD'):boon?T('OPENING DRAFT'):rd?(R.bosses?T('BOSS REWARD'):T('RUSH DRAFT')):qd?T('QUICK START'):T('LEVEL UP')}</div><div class="ovS">${boon===3?T('Your reward for the surprise wave'):boon===2?T('Your reward for taking the dangerous path'):boon?T('Pick a card to shape this run'):(rd?(R.bosses?T('Pick a card'):T('Build your deck, then fight all four bosses')):T('Level {0} · pick one',lvTo))+(R.pendLv>1?' · '+T('{0} more after this',R.pendLv-1):'')}${hpTag()}</div><div class="cards">${curOffer.map(cardHtml).join('')}</div>
  <div class="ovB"><button class="btn" id="cReroll" ${R.rerolls>0?'':'hidden'}>${ico('reroll')} ${T('Reroll##button')} <kbd>R</kbd><small>${TN('{n} left',R.rerolls)}</small></button><button class="btn ghost" id="cBan" ${(R.banishes|0)>0?'':'hidden'}><span id="cBanL">${ico('banish')} ${T('Banish')}</span> <kbd>B</kbd><small>${TN('{n} left',R.banishes|0)}</small></button><button class="btn ghost" id="cSkip" ${boon?'hidden':''}>${T('Skip')} <kbd>S</kbd><small>${T('+{0} gold',Math.round((8+R.wave*2)*S.gold))}</small></button></div>`);
  const skB=$('cSkip');if(skB&&!boon){skB.style.setProperty('--arm',skipArm()+'s');skB.classList.add('arm')}
  let banMode=false;
  document.querySelectorAll('#ovc .card').forEach(b=>b.onclick=()=>{if(!ovReady())return;const o=curOffer[+b.dataset.i];if(banMode){if(CARDS[o.id].k==='m'){sfx('deny');return}R.banned=R.banned||{};R.banned[o.id]=1;R.banishes=(R.banishes|0)-1;sfx('shieldBreak');toast(ico('banish')+' '+T('<b>{0}</b> banished for this run',esc(T(CARDS[o.id].n))),1600,true);R.boonOffer=null;showCards(curBoon);return}pickCard(o)});
  const ovs0=document.querySelector('#ovc .ovS'),sub0=ovs0?ovs0.textContent:'';
  on('cBan',()=>{if((R.banishes|0)<=0)return;banMode=!banMode;sfx('ui');if(ovs0)ovs0.textContent=banMode?(COARSE?T('Tap a card to banish it for the rest of this run'):T('Click a card to banish it for the rest of this run')):sub0;const bb=$('cBan');if(bb){bb.classList.toggle('red',banMode);$('cBanL').innerHTML=banMode?T('Cancel'):ico('banish')+' '+T('Banish')}document.querySelectorAll('#ovc .card').forEach(c=>{if(!c.classList.contains('my'))c.classList.toggle('banning',banMode)})});
  on('cReroll',()=>{if(R.rerolls<=0)return;R.rerolls--;R.boonOffer=null;sfx('ui');showCards(curBoon)});
  on('cSkip',()=>{if(performance.now()-ovAt<skipArm()*1000)return;const g=Math.round((8+R.wave*2)*S.gold);R.gold+=g;G.tot.gold+=g;R.pendLv--;sfx('coin');resumePlay()});
}
function pickCard(o){
  if(!curBoon)R.pendLv--;curBoon=false;sfx('pick');
  if(o.id==='mystery'){revealMystery(false);return}
  addCard(o.id,o.t);if(CARDS[o.id].k==='c'){flash('255,61,74',.3);R.cursePick=1}
  resumePlay();
}
/* ---------- Rift Paths: choose the next wave ---------- */
const EVI={gold:'greed',swarm:'swarm',frenzy:'frenzy',giant:'giant',static:'bolt',lucky:'luck',royal:'royal',hunt:'hunt',blast:'detonate',echo:'echo'};
let curDoors=null;
function genDoors(n){
  const fe=dm('swarm')?'swarm':null,pos=['gold','lucky','static'],bad=['swarm','frenzy'].concat(n>=3?['royal']:[],n>=5?['giant']:[],n>=7?['hunt']:[],blastOk(n)?['blast']:[],echoOk(n)?['echo']:[]);
  const lo=DOOR_LO.filter(id=>id!=='spring'||R.hp<S.maxHp);
  const A={ev:fe||(dm('events')||rnd()<.35?pick(pos):null),rew:pick(lo),k:'calm'};
  const bEv=fe||pick(bad),B={ev:bEv,rew:bEv==='royal'||om('doors')?null:pick(DOOR_HI),k:'risk'};/* Open Doors omen: the dangerous door pays nothing; the ??? door pays from the whole mix */
  if(dareOk()&&(R.dare|0)>=DARE_N-1){B.dare=1;B.rew2=pick(DOOR_HI.filter(x=>x!==B.rew))}
  const out=om('doors')?[B]:[A,B];
  if(om('doors')||rnd()<.28+Math.min(40,S.luck)*.005+.1*(wsR().path||0)){const all=Object.keys(EVT).filter(k=>!(n<5&&(k==='giant'||k==='royal'))&&!(n<7&&k==='hunt')&&(k!=='blast'||blastOk(n))&&(k!=='echo'||echoOk(n))),rw=pick(DOOR_HI);const od=om('doors');out.push({ev:fe||(od?pick(bad):rnd()<.25&&!dm('events')?null:pick(all)),rew:od?pick(lo.concat(DOOR_HI)):rw,rew2:od?null:rnd()<.35?pick(DOOR_HI.concat(lo).filter(x=>x!==rw)):null,k:'myst'})}
  return shuffle(out)}
function doorHtml(d,i,n){
  if(d.k==='myst')return`<button class="card my door" data-i="${i}" style="animation-delay:${i*.07}s"><div class="ic">${ico('mystery')}</div><div class="tx"><div class="ra">${T('Unknown door · a risk')}</div><div class="nm">???</div><div class="ds">${T('Anything could be behind it. Always a big reward, sometimes two.')}</div></div></button>`;
  const ev=d.ev&&EVT[d.ev],rw=d.rew&&DOOR_REW[d.rew];
  return`<button class="card ${d.k==='risk'?'cu':'r1'} door" data-i="${i}" style="animation-delay:${i*.07}s"><div class="ic" style="color:${ev?ev.col:'#a9c4ff'}">${ico(ev?EVI[d.ev]||'warn':'calm')}</div><div class="tx"><div class="ra">${d.k==='risk'?T('Dangerous path'):T('Calm path')}</div><div class="nm" style="color:${ev?ev.col:'#a9c4ff'}">${ev?T(ev.n):T('QUIET WAVE')}</div><div class="ds">${ev?esc(T(ev.d)):T('A normal wave')}</div>${rw?`<div class="fh">${ico(rw.i)} ${T('Reward: {0} · {1}',T(rw.n),esc(rw.d(n)))}</div>`:`<div class="fh">${T('Reward: just the usual drops')}</div>`}${d.k==='risk'?'<div class="fh bad">'+ico('warn')+' '+T('20% more enemies')+'</div>':''}${dareHtml(d,n)}</div></button>`}
/* Daring line: the dangerous door shows the streak count (or the second reward on the 3rd in a row); the calm door warns it ends the streak */
function dareHtml(d,n){if(!dareOk())return'';const k=R.dare|0;
  if(d.k==='risk'&&d.dare){const r2=DOOR_REW[d.rew2];return r2?`<div class="fh dare">${ico('flag')} ${T('DARING {0}/{1}: second reward, {2} · {3}',DARE_N,DARE_N,T(r2.n),esc(r2.d(n)))}</div>`:''}
  if(d.k==='risk')return`<div class="fh dare dim">${ico('flag')} ${T('Daring {0}/{1}: the 3rd dangerous path in a row pays twice',k+1,DARE_N)}</div>`;
  if(d.k==='calm'&&k>0)return`<div class="fh bad">${ico('flag')} ${T('Ends your Daring streak ({0}/{1})',k,DARE_N)}</div>`;
  return''}
function showPaths(){
  state='cards';aim=null;mus('setSlowmo',false);const n=R.wave+1;curDoors=R.doors||genDoors(n);R.doors=curDoors;G.run=snapshot();save();sfx('card');
  openOv(`<div class="ovT">${T('CHOOSE YOUR PATH')}</div><div class="ovS">${T('Wave {0} · the reward is paid when you clear it',n)}${hpTag()}</div><div class="cards">${curDoors.map((d,i)=>doorHtml(d,i,n)).join('')}</div>`);
  document.querySelectorAll('#ovc .card').forEach(b=>b.onclick=()=>{if(!ovReady())return;pickDoor(curDoors[+b.dataset.i],n)});
}
function pickDoor(d,n){
  const dOk=dareOk();R.doors=null;R.door={ev:d.ev,rew:d.rew,rew2:d.rew2||null,k:d.k,dare:d.dare?1:0};
  if(dOk){const k0=R.dare|0;R.dare=d.k==='calm'||d.dare?0:Math.min(DARE_N-1,k0+(d.k==='risk'?1:0))}
  G.run=snapshot();save();
  if(d.dare){sfx('door');setTimeout(()=>sfx('legend'),200);resumePlay();toast(ico('flag')+' '+T('<b>Daring!</b> Clear this wave for a second reward.'),2400,true);return}
  if(d.k!=='myst'){sfx('door');resumePlay();return}
  const ev=d.ev&&EVT[d.ev],rs=[d.rew,d.rew2].filter(Boolean).map(id=>DOOR_REW[id]);sfx('door');setTimeout(()=>sfx(d.rew2?'reward':'legend'),250);
  openOv(`<div class="ovT ${d.rew2?'gold':''}">${d.rew2?T('DOUBLE REWARD!'):T('THE DOOR OPENS')}</div><div class="ovS">${T('Wave {0}',n)}</div><div class="cards"><button class="card my door" data-i="0"><div class="ic" style="color:${ev?ev.col:'#a9c4ff'}">${ico(ev?EVI[d.ev]||'warn':'calm')}</div><div class="tx"><div class="ra">${T('Behind the door')}</div><div class="nm" style="color:${ev?ev.col:'#a9c4ff'}">${ev?T(ev.n):T('QUIET WAVE')}</div><div class="ds">${ev?esc(T(ev.d)):T('A normal wave')}</div>${rs.map(r=>`<div class="fh">${ico(r.i)} ${T('Reward: {0}',T(r.n))}</div>`).join('')}</div></button></div><div class="ovB"><button class="btn big" id="dGo">${T('GO')}</button></div>`);
  const go=()=>{sfx('ui');resumePlay()};on('dGo',go);const c=document.querySelector('#ovc .card');if(c)c.onclick=()=>{if(ovReady())go()};
}
/* Bargain (1.2.19): two relics for 1 max heart (+2 Pressure when Pressure is on), or walk away (free). The heart is gone for the rest of the run */
function showBargain(){
  const pool=shuffle(bargPool());if(pool.length<2||S.maxHp<4){resumePlay();return}const prC=PR_ON&&!R.rush;
  state='cards';curOffer=pool.slice(0,2).map(id=>({id,t:3}));sfx('legend');haptic(25);
  openOv(`<div class="ovT red">${T('BARGAIN')}</div><div class="ovS">${prC?T('A flawless wave calls a bargain. Take a relic for the rest of the run, but lose 1 max heart and the storm grows. Or walk away.'):T('A flawless wave calls a bargain. Take a relic for the rest of the run, but lose 1 max heart. Or walk away.')}${hpTag()}</div><div class="cards">${curOffer.map(cardHtml).join('')}</div><div class="ovB"><button class="btn ghost" id="bgWalk">${T('Walk away')} <kbd>S</kbd><small>${T('keep your hearts')}</small></button></div>`);
  document.querySelectorAll('#ovc .card .tx').forEach(t=>t.insertAdjacentHTML('beforeend','<div class="fh bad">'+ico('heart')+' '+(prC?T('Costs 1 max heart · Pressure +{0}',BARG_PR):T('Costs 1 max heart'))+'</div>'));
  document.querySelectorAll('#ovc .card').forEach(b=>b.onclick=()=>{if(!ovReady())return;const o=curOffer[+b.dataset.i];R.bargN=(R.bargN|0)+1;if(prC){R.pr=Math.min(PR_MAX,(R.pr|0)+BARG_PR);R.prMax=Math.max(R.prMax|0,R.pr)}addCard(o.id,3);computeStats();sfx('relic');sfx('shieldBreak',{vol:.5});flash('255,61,74',.3);haptic(40);if(hero)txt(hero.x,hero.y-40,T('BARGAIN STRUCK'),'#ff6b8a',17,1.4);updHUD(true);resumePlay()});
  on('bgWalk',()=>{if(!ovReady())return;sfx('ui');resumePlay()});
}
function showRelics(){
  const pool=shuffle(Object.keys(CARDS).filter(id=>CARDS[id].k==='r'&&!R.cards[id]&&!(R.rush&&id==='bumpking')));if(!pool.length){resumePlay();return}
  state='cards';curOffer=pool.slice(0,3+(wsR().relic?1:0)+(R.hero==='sage'?1:0)).map(id=>({id,t:3}));sfx('legend');
  openOv(`<div class="ovT gold">${T('RELIC')}</div><div class="ovS">${R.rush&&!R.bosses?T('Boss Rush: choose a starting relic. It lasts the whole run.'):!R.bosses?T('Choose a starting relic. It lasts the whole run.'):T('The boss dropped a relic. Pick one. It lasts the whole run.')}</div><div class="cards">${curOffer.map(cardHtml).join('')}</div>`);
  document.querySelectorAll('#ovc .card').forEach(b=>b.onclick=()=>{if(!ovReady())return;const o=curOffer[+b.dataset.i];addCard(o.id,3);sfx('relic');flash('255,208,48',.3);resumePlay()});
}

/* ---------- Rift Merchant: spend run gold (or hearts) for power now ---------- */
const DEALS=[
  {id:'mys',  n:'Mystery Box',   i:'mystery', d:'A face-down card, usually a strong one',                 cost:()=>Math.max(20,Math.round(R.gold*.3)),ok:()=>true,          f:()=>{R.pendMys++}},
  {id:'heal', n:'Healing Spring',i:'mend', d:()=>thinM()?T('Restore half your missing hearts (Thin Mending)'):T('Restore all your hearts'),cost:()=>25+R.wave*3,ok:()=>R.hp<S.maxHp,f:()=>{R.hp=thinM()?Math.min(S.maxHp,R.hp+Math.ceil((S.maxHp-R.hp)/2)):S.maxHp;updHUD(true)}},
  {id:'chest',n:'Sealed Chest',  i:'chest', d:'Open a sealed chest: 1, 3 or 5 cards',               cost:()=>Math.max(30,Math.round(R.gold*.4)),ok:()=>true,          f:()=>{R.pendChest++;R.chests++;G.tot.chests++}},
  {id:'blood',n:'Blood Altar',   i:'pact', d:'Give up 1 max heart. Gain a random powerful ability',     cost:()=>0,hp:1,ok:()=>S.maxHp>2&&epicPool().length>0,            f:()=>{R.bloodHp=(R.bloodHp||0)+1;const id=pick(epicPool());addCard(id,2);return CARDS[id].n}},
  {id:'reroll',n:'Fate Tokens',  i:'reroll', d:'+2 card rerolls',                                     cost:()=>15+R.wave*2,ok:()=>true,                                 f:()=>{R.rerolls+=2}},
  {id:'relic',n:'Relic Cache',   i:'vault', d:'Choose a relic for this run',                              cost:()=>Math.max(150,Math.round(R.gold*.6)),ok:()=>R.wave>=15&&Object.keys(CARDS).some(id=>CARDS[id].k==='r'&&!R.cards[id]),f:()=>{R.pendRelic=1}},
  {id:'contract',n:'Flawless Contract',i:'contract',d:'Put up 40% of your gold. Clear the next wave without getting hit and get 3× back', cost:()=>Math.floor(R.gold*.4),ok:()=>R.gold>=40&&!R.contract&&!R.rush,f:()=>{R.contract={bet:Math.floor(R.gold*.4)+0,w:R.wave+1}}},
  {id:'flip', n:'Coin Flip',     i:'flip', d:'Put in half your gold. Win the toss and it doubles. Luck helps.', cost:()=>Math.floor(R.gold/2),ok:()=>R.gold>=20,                  f:null},
];
const epicPool=()=>Object.keys(CARDS).filter(id=>CARDS[id].k==='a'&&CARDS[id].r===2&&eligible(id));
let mDeals=null,mBought=null;
function showMerchant(){
  state='cards';mDeals=shuffle(DEALS.filter(d=>d.ok())).slice(0,3);mBought=new Set();sfx('chest');renderMerchant('');
}
function renderMerchant(msg,again){
  openOv(`<div class="ovT gold">${T('RIFT MERCHANT')}</div><div class="ovS">${T("Spend this run's gold for power now. Unspent gold is kept when the run ends.")}<br><b>${gd(R.gold)}</b> · <span style="color:var(--red)">${ico('heart')}</span> ${R.hp}/${S.maxHp}</div>
  <div class="cards">${mDeals.map((d,i)=>{const c=d.cost(),bought=mBought.has(d.id),can=!bought&&d.ok()&&(d.hp?true:R.gold>=c&&(c>0||d.id==='flip'));return`<button class="card ${d.id==='blood'?'cu':d.id==='flip'?'my':'r1'}${bought?' sold':can?'':' off'}" data-i="${i}"><div class="ic">${ico(d.i)}</div><div class="tx"><div class="nm">${T(d.n)}</div><div class="ds">${typeof d.d==='function'?d.d():T(d.d)}</div></div><span class="pr${bought?' sold':can?'':' no'}">${bought?ico('check')+' '+T('Sold'):d.hp?ico('heart')+' '+T('−1 max'):ico('gold')+' '+fmt(c)}</span></button>`}).join('')}</div>
  <div class="jack" id="mMsg" style="font-size:16px">${msg||''}</div>
  <div class="ovB"><button class="btn big" id="mGo">${T('CONTINUE')}</button></div>`,again);
  document.querySelectorAll('#ovc .card').forEach(b=>b.onclick=()=>{if(!ovReady())return;buyDeal(mDeals[+b.dataset.i])});
  on('mGo',()=>{sfx('ui');resumePlay()});
}
function buyDeal(d){
  if(mBought.has(d.id)||!d.ok()){sfx('deny');return}
  const c=d.cost();
  if(!d.hp&&(R.gold<c||(c<=0&&d.id!=='flip'))){sfx('deny');return}
  if(d.id==='flip'){
    const bet=c;R.gold-=bet;mBought.add(d.id);
    const win=rnd()<.5+Math.min(.15,S.luck*.003);
    openOv(`<div class="ovT gold">${T('COIN FLIP')}</div><div class="ovS">${T('On the coin: {0}',gd(bet))}</div><div class="reels"><div class="reel coin" id="coin">${ico('gold')}</div></div><div class="jack" id="cRes"></div>`);
    let n=0;const iv=setInterval(()=>{n++;const el=$('coin');if(el)el.style.transform='scaleX('+(n%2?.25:1)+')';sfx('tick',{pitch:1+n*.03,vol:.4});
      if(n>=16){clearInterval(iv);if(win){R.gold+=bet*2;sfx('reward');flash('255,226,90',.3)}else sfx('hurt',{vol:.5});
        if(el){el.style.transform='';el.innerHTML=ico('gold');el.classList.add(win?'win':'gone')}const r=$('cRes');if(r)r.textContent=win?T('GOLD DOUBLED +{0}',fmt(bet*2)):T('THE RIFT KEEPS IT');
        setTimeout(()=>{if(state==='cards')renderMerchant(win?T('Doubled!'):T('The rift keeps your gold'))},900)}},70);
    return;
  }
  if(!d.hp)R.gold-=c;
  mBought.add(d.id);
  const got=d.id==='contract'?(R.contract={bet:c,w:R.wave+1},null):d.f();sfx(d.id==='blood'?'legend':'buy');if(d.id==='blood')flash('255,61,74',.3);
  updHUD(true);renderMerchant(got?T('Gained {0}!',esc(T(got))):d.id==='mys'||d.id==='chest'||d.id==='relic'?T('Opens when you continue'):d.id==='contract'?T('Contract signed. Do not get hit next wave!'):'',true);
}
function revealMystery(fromStart){
  state='cards';
  const ex=new Set(['mystery']);let o;
  if(rnd()<(om('mystery')?.25:.12)){const cs=Object.keys(CARDS).filter(id=>CARDS[id].k==='c'&&eligible(id));o=cs.length?{id:pick(cs),t:-1}:rollCard(S.luck+40,true,ex)}
  else{o=rollCard(S.luck+45,true,ex);if(CARDS[o.id].k==='s'&&o.t<1)o.t=1}
  const card=cardHtml(o,0);
  addCard(o.id,o.t);
  openOv(`<div class="ovT ${CARDS[o.id].k==='c'?'red':''}">${CARDS[o.id].k==='c'?T('CURSED!'):T('MYSTERY')}</div><div class="ovS">${fromStart?T('Jinx starts with a mystery card'):T('The mystery card flips over…')}</div><div class="cards">${card}</div><div class="ovB"><button class="btn big" id="myOk">${CARDS[o.id].k==='c'?T('GULP'):T('NICE')}</button></div>`);
  sfx(CARDS[o.id].k==='c'?'hurt':'legend');
  on('myOk',()=>{sfx('ui');resumePlay()});
  const rc=document.querySelector('#ovc .card');if(rc)rc.onclick=()=>{if(!ovReady())return;sfx('ui');resumePlay()};
}

/* ---------- chest: face-down cards flip over one by one (1.2.57; was three spinning icons) ---------- */
function showChest(){
  state='cards';R.pendChest--;
  const L=S.luck,w=[62,30*(1+L*.02),8*(1+L*.04)];let v=rnd()*(w[0]+w[1]+w[2]);let k=v<w[0]?1:v<w[0]+w[1]?3:5;if(k===1&&(lv('clover4')||om('elites')||R.chest3))k=3;R.chest3=0;
  const items=[];const ex=new Set();for(let i=0;i<k;i++){const o=rollCard(L+15,true,ex);ex.add(o.id);if(CARDS[o.id].k==='h'&&R.hp>=S.maxHp)continue;items.push(o)}
  const n=Math.max(1,items.length);
  openOv(`<div class="ovT gold">${T('CHEST')}</div><div class="ovS">${COARSE?T('Free cards: 1, 3 or 5. Tap to reveal sooner.'):T('Free cards: 1, 3 or 5. Click to reveal sooner.')}</div><div class="jack" id="jk"></div><div class="flips">${flipTiles(n)}</div><div class="loot" id="loot"></div><div class="ovB"><button class="btn big" id="chOk" style="visibility:hidden">${T('COLLECT')}</button></div>`);
  sfx('chest');
  /* the count first (0.45 s), then one card every 0.3 s; a tap jumps to the next step. If this chest's screen is gone before the
     end (closed or replaced), the tiles are not touched (the next screen may reuse their ids) but the cards are still given (1.2.58) */
  const lootEl=$('loot'),live=()=>lootEl.isConnected;
  const evAt=flipTimes(n);let t=0,ev=0,done=false,doneAt=0;
  const step=()=>{while(ev<evAt.length&&t>=evAt[ev]){fire(ev);ev++}if(ev>=evAt.length&&!done)finish()};
  function fire(e){if(!live())return;if(e===0){flipCount(k===5?T('FULL CHEST ×5'):k===3?T('BIG CHEST ×3'):'',k,1);return}
    const o=items[e-1];flipUp(e-1,o?CARDS[o.id].i:'gold',o?cardCls(o):'gd')}
  const tick=setInterval(()=>{t+=.06;step()},60);
  function finish(){done=true;doneAt=performance.now();clearInterval(tick);
    const descs=items.map(o=>cardDesc({id:o.id,t:o.t}));items.forEach(o=>addCard(o.id,o.t));
    if(!items.length){const g=Math.round(20*S.gold);R.gold+=g}
    if(!live())return;
    {const h=document.querySelector('#ovc .ovS');if(h)h.textContent=COARSE?T('Tap anywhere to collect'):T('Click anywhere to collect')}
    lootEl.innerHTML=items.map((o,i)=>{const c=CARDS[o.id];return`<div class="mini ${cardCls(o)}" style="animation-delay:${i*.12}s"><div class="ic">${ico(c.i)}</div><div><b>${esc(T(c.n))}</b><div>${esc(descs[i])}</div></div></div>`}).join('')||'<div class="ovS">'+T('Fully stocked: +gold instead')+'</div>';
    $('chOk').style.visibility='visible';ovAt=performance.now()-200;
    on('chOk',()=>{sfx('ui');resumePlay()});
  }
  $('ovc').onclick=e=>{if(e.target.id==='chOk')return;if(done){if(performance.now()-doneAt>900&&!$('ov').hidden){$('ovc').onclick=null;sfx('ui');resumePlay()}return}if(ev<evAt.length)t=Math.max(t,evAt[ev]);step()};
}
/* shared by the chest and the Daily Cache: n face-down toy tiles, the count label, one flip */
function flipTiles(n){let h='';for(let i=0;i<n;i++)h+=`<div class="flip" id="fl${i}">${ico('mystery')}</div>`;return h}
function flipTimes(n){const a=[.45];for(let i=0;i<n;i++)a.push(.8+i*.3);return a}
function flipCount(txt,k,fl){const jk=$('jk');if(!jk)return;jk.textContent=txt;if(k>1){jk.classList.add('pop');if(k===5){sfx('reward');if(fl)flash('255,226,90',.3)}else sfx('levelup')}}
function flipUp(i,ic,cls){const el=$('fl'+i);if(!el)return;el.innerHTML=ico(ic);el.className='flip up '+cls;sfx('pick',{vol:.5,pitch:1+i*.08})}

/* ---------- menu (pause) ---------- */
function buildChips(){const ids=Object.keys(R.cards).filter(id=>CARDS[id].k!=='h');if(!ids.length)return'<div class="ovS">'+T('No cards yet.')+'</div>';
  return`<div class="ovS" style="margin:4px 0 0">${COARSE?T('Your build · tap a card to read it'):T('Your build · click a card to read it')}</div><div class="chips" style="max-height:calc(var(--vh)*34);overflow-y:auto">${ids.map(chipHtml).join('')}</div><div class="chipd" id="chipd"></div>`}
function chipDesc(id){const c=CARDS[id],o=R.cards[id];if(c.k==='s')return T('{0} (total)',c.d(o.m));if(c.k==='a')return c.d(o.n);return c.d()}
function wireChips(){document.querySelectorAll('#ovc .chip').forEach(ch=>ch.onclick=()=>{document.querySelectorAll('#ovc .chip').forEach(x=>x.classList.remove('sel'));ch.classList.add('sel');$('chipd').textContent=T(CARDS[ch.dataset.id].n)+': '+chipDesc(ch.dataset.id);sfx('ui',{vol:.5})})}
function openMenu(){
  if(state!=='play')return;const tbp=typeof TBX==='object'&&TBX.on,cl=tbp||climbRun()&&typeof climbHud==='function';/* a Climb or a Toy Box practice is never saved: no "run is saved" exits, only End run (cycle 85 review) */state='pause';aim=null;mus('setSlowmo',false);sfx('ui');
  const st=`<div class="stats"><div class="stat"><b>${R.kills}</b><span>${T('kills')}</span></div><div class="stat"><b>${R.bestChain}</b><span>${T('best chain')}</span></div></div>`;
  openOv(`<div class="ovT">${T('PAUSED')}</div><div class="ovS">${cl&&!tbp?climbHud():T('Wave {0} · Level {1}',R.wave,R.level)} · ${gd(R.gold)}</div>${omenRow()}
  <div class="hbtns" style="margin:0 auto"><button class="btn big" id="mRes">${T('RESUME')}</button>
  ${cl?'':`<div class="row"><button class="btn" id="mWs">${T('Workshop')}<small>${T('run is saved')}</small></button><button class="btn" id="mHome">${T('Main menu')}<small>${T('run is saved')}</small></button></div>`}
  <div class="row"><button class="btn" id="mSnd">${ico(G.set.sfx?'sndOn':'sndOff')} ${G.set.sfx?T('Sound on'):T('Sound off')}</button><button class="btn" id="mMus">${ico('music')} ${G.set.music>0?T('Music on'):T('Music off')}</button></div>
  <button class="btn red" id="mEnd">${T('End run')}<small>${tbp?T('practice'):T('collect your gold now')}</small></button></div>
  ${st}${buildChips()}${cl?'':`<div class="ovS" style="font-size:12px;margin-top:14px">${T('The run saves at the start of each wave. Resuming later restarts the current wave.')}</div>`}`);
  wireChips();
  on('mRes',()=>{sfx('ui');resumePlay()});
  if(!cl){on('mHome',()=>{sfx('ui');leaveRun();showHome()});
  on('mWs',()=>{sfx('ui');leaveRun();showHome();openWorkshop()})}
  on('mSnd',()=>{G.set.sfx=G.set.sfx?0:1;applyVol();save();state='play';openMenu()});
  on('mMus',()=>{G.set.music=G.set.music>0?0:.7;applyVol();save();state='play';openMenu()});
  on('mEnd',()=>ask(T('End this run?'),tbp?T('A practice run gives nothing and changes nothing: no gold, records or missions.'):T('You keep the gold you collected.'),T('End run'),T('Keep playing'),()=>{closeOv();state='play';/* the last boss is down but its victory screen is still to come (the Collapse, the clear): show it now, or the win, its Heat and its bonus are lost */
    if(R.rushDone&&!R.wonShown){R.wonShown=true;showRushWin()}else if(R.won&&!R.endless&&!R.wonShown){R.wonShown=true;showVictory()}else gameOver()},true));
}
function leaveRun(){closeOv();FSH.emit('leave');if(R&&R.rush&&G.run)G.run.rt=Math.max(G.run.rt||0,R.rt||0);save();state='home';aim=null}
$('menuBtn').onclick=()=>{unlockAudio();openMenu()};$('shX').innerHTML=ico('x');
{const sb=$('stormBtn');let sp=null;const fwd=(type,e)=>{try{cv.dispatchEvent(new PointerEvent(type,{pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,bubbles:true,pointerType:e.pointerType,isPrimary:e.isPrimary}))}catch(x){}};
  sb.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();unlockAudio();sp={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,t:performance.now()};try{sb.setPointerCapture(e.pointerId)}catch(x){}});
  sb.addEventListener('pointermove',e=>{if(!sp||e.pointerId!==sp.id)return;if(!sp.drag&&Math.hypot(e.clientX-sp.x,e.clientY-sp.y)>14){sp.drag=true;fwd('pointerdown',{pointerId:sp.id,clientX:sp.x,clientY:sp.y,pointerType:e.pointerType,isPrimary:e.isPrimary})}if(sp.drag)fwd('pointermove',e)});
  const end=(e,cancel)=>{if(!sp||e.pointerId!==sp.id)return;const s=sp;sp=null;try{sb.releasePointerCapture(e.pointerId)}catch(x){}if(s.drag)fwd(cancel?'pointercancel':'pointerup',e);else if(!cancel)activateStorm()};
  sb.addEventListener('pointerup',e=>end(e,false));sb.addEventListener('pointercancel',e=>end(e,true))}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(state==='play')openMenu();if(R&&R.rush&&G.run)G.run.rt=Math.max(G.run.rt||0,R.rt||0);save();natFlush()}else if(!tabBack())checkUpdate()});addEventListener('focus',tabBack);
{const mq=matchMedia('(orientation:landscape) and (max-height:500px)'),rotP=()=>{if(mq.matches&&state==='play')openMenu()};try{mq.addEventListener('change',rotP)}catch(e){try{mq.addListener(rotP)}catch(e2){}}}
addEventListener('blur',()=>{if(state==='play')openMenu();if(aim&&aim.pad)aim=null});addEventListener('pagehide',()=>{if(state==='play')openMenu();save();natFlush()});

/* ---------- game over / victory ---------- */
const SRCN={hit:N_('Comet'),ghost:N_('Ghost comets'),arc:N_('Arc Coil'),fire:N_('Wildfire'),psn:N_('Toxin'),shard:N_('Splinters'),moon:N_('Moons'),hole:N_('Singularity'),det:N_('Detonator'),bomb:N_('Explosions'),blast:N_('Chain Reaction'),shock:N_('Impact Wave'),storm:N_('STORM blast'),revive:N_('Second Wind'),vent:N_('Lava vents'),pinball:N_('Pinball Wizard'),bump:N_('Bumper King')};
/* final-blow names and tips for the six newer kinds and their attacks */
const KNAME={drain:N_('the drain'),pocket:N_('a corner pocket'),bumper:N_('a rising bumper'),puck:N_('a sliding puck'),stone:N_('a falling stone'),flood:N_('the flood'),blast:N_('a Chain Reaction blast'),front:N_('a Storm Front stone'),eye:N_('a Storm Eye orb'),sweep:N_('a Storm Sweep beam'),stomp:N_('a Lander impact'),shell:N_('a Mortar shell')};
const KTIP={blast:N_('Tip: in a Chain Reaction wave every enemy bursts when it falls. Stay fast until the blasts die down.'),sweep:N_('Tip: at Pressure 20, a Seer\'s beam stays lit and turns after you. Keep flying ahead of it instead of doubling back.'),eye:N_('Tip: from Pressure 18, dark orbs bend toward you for a moment after they are fired. Turn hard across their path to slip them.'),front:N_('Tip: from Pressure 15, a Storm Front drops a marked stone where you are every few seconds. Keep moving, or be fast when it lands.'),stomp:N_('Tip: a Lander marks the ring where it will land. Leave the ring, or be fast when it comes down.'),
  shell:N_('Tip: a Mortar shell bursts on its marked circle after a second. Leave the circle, or be fast when it lands.'),
  'touch:crawler':N_('Tip: every Convoy segment can be smashed. Flick along the line while you are fast.'),
  'touch:lurker':N_('Tip: a Sentry only moves while you are slow or aiming. Smash it while you are fast and it stands still.'),
  'touch:hopper':N_('Tip: a Lander only comes down on the ring it marks. Smash it while it is on the ground.'),
  'touch:bastion':N_('Tip: enemies inside a Bastion dome take far less damage. Break the Bastion first.'),
  'touch:mortar':N_('Tip: Mortars stay back and shell marked circles. Close in on them while you are fast.')};
/* an enemy's picture for the Enemies list */
const enPic=k=>{const u=typeof enIcon==='function'?enIcon(k,36):'';return u?'<img class="eni" src="'+u+'" alt="" width="36" height="36" style="display:block;width:36px;height:36px">':'<span class="orb" style="color:'+EN[k].col+';width:22px;height:22px"></span>'};
function killTip(s){if(!s)return'';if(KTIP[s])return T(KTIP[s]);if(s==='touch:boss')return T('Tip: bosses hit for 2 hearts. Keep flicking so you are never slow next to one.');if(s==='touch:bomber')return T('Tip: a Bomber blast only hurts while you are slow. Keep moving after you pop one.');if(s.startsWith('touch:'))return T('Tip: enemies only hurt you while you are slow. Flick again before you stop.');const k={spiked:N_('Tip: a Spiked elite hurts you if your hit does not kill it. Hit harder, or let abilities finish it.'),thorn:N_('Tip: a Thorn hurts you if your hit does not kill it. Hit it at full power, or let abilities finish it.'),dark:N_('Tip: purple dark orbs hurt even at full speed. Steer around them.'),bullet:N_('Tip: a fast comet smashes enemy orbs. Flick through them instead of waiting.'),laser:N_('Tip: a beam shows a thin warning line first. Flick out of that line.'),bomb:N_('Tip: blasts only hurt while you are slow. Keep moving near Bombers.'),vent:N_('Tip: lava vents glow before they erupt. Never stop on a glowing vent.')}[s];return k?T(k):''}
function killerName(s){if(!s)return'';if(KNAME[s])return T(KNAME[s]);if(s.startsWith('touch:')){const t=s.slice(6);return t==='boss'?(WV&&WV.boss0&&WV.boss0.name?T(WV.boss0.name):T('the boss')):(EN[t]?T(EN[t].name):t)}const k={spiked:N_('a Spiked elite'),dark:N_('a dark orb'),bullet:N_('an enemy orb'),laser:N_('a laser beam'),thorn:N_('Thorn spikes'),bomb:N_('an explosion'),vent:N_('a lava vent')}[s];return k?T(k):''}
function runScore(){return Math.round(((climbRun()?((R.climb&&R.climb.m)|0)*10:R.wave*1000)+R.kills*6+R.bestChain*25+R.level*60+R.bosses*1500+(R.prSum|0)*150+(R.wsc|0))*(1+.25*(R.heat||0))*(1+omenSc()))}
function dmgReport(){const db=R.dmgBy||{};const rows=Object.keys(db).filter(k=>SRCN[k]&&db[k]>0).sort((a,b)=>db[b]-db[a]).slice(0,5);if(rows.length<2)return'';const mx=db[rows[0]],tot=rows.reduce((t,k)=>t+db[k],0)||1;
  return`<div class="dmgr"><div class="sect" style="margin:6px 0 4px">${T('Damage by source')}</div>${rows.map(k=>`<div class="dr"><span>${T(SRCN[k])}</span><i><b style="width:${(db[k]/mx*100).toFixed(1)}%"></b></i><em>${Math.round(db[k]/tot*100)}%</em></div>`).join('')}</div>`}
/* a Quick Start left before its first fight stands on wave 10 without having played it: that is no record */
const qsNone=()=>!!R&&!!R.quick&&R.wave<=10;
function gameOver(){
  if(state==='over')return;
  state='over';
  aim=null;
  mus('setSlowmo',false);
  TQ.length=0;
  $('stormBtn').hidden=true;
  stormKey='';
  if(R.bestChain>G.bestChain)G.bestChain=R.bestChain;
  mbest('chain',R.bestChain);
  if(hero&&R.hp<=0){
    const col=heroCol();
    hero.gone=true;
    burst(hero.x,hero.y,col,40,420);
    burst(hero.x,hero.y,'#ffffff',16,260);
    shatter(hero.x,hero.y,col,18,320);
    RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:150,t:0,life:.8,col:'#ff4d6d',w:8});
    flash('255,61,74',.5);
    shake(16);
    haptic(90)
  }
  if(typeof tbOver==='function'&&tbOver())return;/* toybox.js: a Toy Box Week practice run ends here and leaves no trace */
  let dBonus=0;
  if(R.daily){
    G.dailyBest=G.dailyBest||{};
    for(const k2 in G.dailyBest)if(k2!==R.daily)delete G.dailyBest[k2];
    if(!G.dailyBest[R.daily]&&!R.prac)dBonus=50+R.wave*12;
    if(!R.prac)G.dailyBest[R.daily]=Math.max(G.dailyBest[R.daily]||0,R.wave);
    R.gold+=dBonus;
    if(dBonus){
      const rf=G.rift||{n:0,s:0,last:''},gp=dayGap(rf.last)-dayGap(R.daily);/* counted from the Rift's own day: one finished after midnight belongs to the day it started; a date moved back keeps the streak */
      rf.s=gp===1?(rf.s|0)+1:gp<=0?(rf.s||1):1;
      rf.n=(rf.n|0)+1;
      rf.last=R.daily;
      G.rift=rf;
      tel('rift_day',{n:rf.n,s:rf.s,wave:R.wave})
    }
  }
  if(R.rush){G.bestRush=Math.max(G.bestRush||0,R.bosses)}
  const cl=climbRun();/* lane C: a Climb writes no best wave, best score, best by hero, history or Heat records; it banks CLIMB_GOLD */
  if(cl)FSH.emit('climbEnd',R.climb);
  const earned=Math.floor(R.gold*(cl?CLIMB_GOLD:1))+(cl&&R.climb?R.climb.bon|0:0)/* 2.0.20 lane D: a counted Daily/Weekly Climb's bonus (dclimb.js) */,nb=!R.rush&&!cl&&R.wave>G.best;
  const score=runScore(),nbs=score>(G.bestScore||0)&&!R.daily&&!R.rush&&!cl;
  if(nbs)G.bestScore=score;
  delete G.rushPay;
  G.gold+=earned;
  if(nb)G.best=R.wave;
  G.bestBy=G.bestBy||{};
  if(!R.daily&&!R.rush&&!cl&&!qsNone()&&R.wave>(G.bestBy[R.hero]||0))G.bestBy[R.hero]=R.wave;
  const newHeroes=Object.keys(HEROES).filter(id=>!G.heroes[id]&&HEROES[id].ach(G)&&!G.hints['h_'+id]);
  newHeroes.forEach(id=>G.hints['h_'+id]=1);
  if(R.bestChain>G.bestChain)G.bestChain=R.bestChain;
  G.run=null;
  G.tot.ends=(G.tot.ends||0)+1;
  if(!cl){
    const db=R.dmgBy||{},top=Object.keys(db).filter(k=>SRCN[k]).sort((a,b)=>db[b]-db[a])[0];
    const rel=Object.keys(R.cards).filter(id=>CARDS[id].k==='r'||CARDS[id].k==='f').join(',');
    G.hist=(G.hist||[]).concat([{w:R.wave,h:R.hero,lv:R.level,k:R.kills,ch:R.bestChain,g:Math.floor(R.gold),top:top||'',rel,d:R.daily?1:0,r:R.rush?1:0,heat:R.heat|0,o:R.omen||undefined,q:R.quick?1:undefined,t:Date.now()}]).slice(-12)
  }
  const DX=cl?(FSH.emit('runEnd',[]),''):depthRunEnd();
  const done=checkMissions();
  const achs=checkAch();
  save();
  sfx('gameOver');
  mus('setMode','menu');
  const ups=WS.filter(w=>(G.ws[w.id]||0)<w.max&&wsCost(w,G.ws[w.id]||0)<=G.gold).length;
  const ovGo=()=>{
  const vo=FSH.claim('overRule')||{};/* 2.0q voice: the boss's phase rule and its parting line (voice.js) */
  const cO=/climb$/.test(R.mode||'')&&typeof climbOverHtml==='function'?climbOverHtml({achs,DX,ups}):'';/* 2.0.19 Climb (lane U): its own run-over panel (climbui.js) */
  openOv(cO||`${R.hp>0&&(R.won||R.rushDone)?`<div class="ovT gold">${R.rush?T('RUSH CLEARED'):T('VICTORY')}</div>`:'<div class="ovT red">'+T('RUN OVER')+'</div>'}<div class="ovS">${R.rush?T('Boss Rush · {0}/4 bosses · best {1}/4',R.bosses,G.bestRush||0)+' · ':''}${R.daily?(R.prac?T('Daily Rift practice (not counted)')+' · ':'Daily Rift · '):''}${T('Wave {0}',R.wave)} · ${(HEROES[R.hero]||HEROES.nova).name}${R.heat?' · Heat '+R.heat:''}${R.stock&&typeof stockChip==='function'?stockChip(0):''}${omenRow()}${typeof lgRoadRow==='function'?lgRoadRow():''}${dBonus?`<br><b>${T('{0} daily bonus',gd(dBonus,'+'))}</b>${G.rift&&G.rift.s>1?' · '+T('Rift day {0} in a row',G.rift.s):''}`:''}${R.hp<=0&&killerName(R.lastHit)?`<br><span style="color:#ff9aa0">${ico('skull')} ${T('Final blow: {0}',esc(killerName(R.lastHit)))}</span>${(G.tot.ends|0)<=25&&killTip(R.lastHit)&&!vo.dup?`<br><span style="font-size:12.5px">${killTip(R.lastHit)}</span>`:''}`:''}${vo.h||''}</div>${nb?'<div class="newbest">'+T('NEW BEST WAVE')+'</div>':!R.rush&&(G.best|0)>=5&&G.best-R.wave<=3?'<div class="nearbest">'+(R.wave===G.best?T('Tied your best wave'):T('So close! Your best is wave {0}',G.best))+'</div>':''}
  ${R.rush?"":`<div class="score">${T('SCORE')} <b>${fmt(score)}</b>${nbs?' <i>'+T('NEW HIGH SCORE')+'</i>':G.bestScore&&!R.daily?` <span>${T('best {0}',fmt(G.bestScore))}</span>`:''}</div>`}
  <div class="earn" id="earn">+0</div>
  <div class="stats s4"><div class="stat"><b>${R.kills}</b><span>${T('kills')}</span></div><div class="stat"><b>${R.bestChain}</b><span>${T('chain')}</span></div>${R.prMax?`<div class="stat"><b>${R.prMax}</b><span>${T('peak pressure')}</span>${FSH.claim('prPeak',R.prMax)||''}</div>`:`<div class="stat"><b>${R.level}</b><span>${T('level')}</span></div>`}<div class="stat"><b>${fmt(R.dmgDealt)}</b><span>${T('damage')}</span></div></div>
  ${stripHtml()}${DX}${achs.map(a=>`<div class="mdone tro">${ico('trophy')} ${T('Trophy: {0}',esc(T(a.n)))} · ${achRw(a)}</div>`).join('')}${nextUpHtml(3,!!R.daily)}${(()=>{
      const dr=dmgReport(),ch=Object.keys(R.cards).filter(id=>CARDS[id].k!=="h");
      return dr||ch.length?`<details class="cdx rd"${WIDE?' open':''}><summary class="sect">${T('Run details')}</summary>${dr}${ch.length?`<div class="chips">${ch.map(chipHtml).join("")}</div>`:''}</details>`:''
    })()}
  ${PUB&&(G.tot.ends|0)>=2?'<div class="foot" style="text-align:center;margin-top:10px">'+T('Playing in a browser? {0}: offline, no ads.',getApp('getAppO','over'))+'</div>':''}
  <div class="hbtns goB"><button class="btn big" id="goAgain">${T('PLAY AGAIN')}${R.daily?'<small>Daily Rift</small>':R.rush?'<small>Boss Rush</small>':''}</button>
  <div class="row r3"><button class="btn ${ups?'gold':''}" id="goWs">${T('Workshop')}${ups?`<span class="dot">${ups}</span>`:''}</button>${DESK&&!v2('card916')?'':'<button class="btn ghost" id="goShare">'+T('Share')+'</button>'}<button class="btn ghost" id="goHome">${T('Menu')}</button></div></div>`);
  wireNextUp(true);FSH.emit('overPanel');/* board: the Top 10 chip (board.js) */
    maybeRate(R.hp>0&&(R.won||R.rushDone)?'win':nb&&R.wave>=10?'best':R.bosses>=1&&(G.tot.bosses|0)===R.bosses?'boss':'');
    remSync();
  let v=0;
    const st=performance.now();
    const iv=setInterval(()=>{
      const p=Math.min(1,(performance.now()-st)/900);
      v=Math.round(earned*p);
      const el=$('earn');
      if(el)el.innerHTML='+'+fmt(v)+' '+ico('gold');
      if(p>=1)clearInterval(iv)
    },40);
  on('goAgain',()=>{
      if(updatePending){
        save();
        location.reload();
        return
      }
      sfx('ui');
      closeOv();
      if(climbRun()&&typeof startClimb==='function')startClimb(R.mode);else if(R.rush)newRun(G.hero,null,null,true);else if(R.daily){const d=dailySpec();if(d.key!==R.daily){/* past midnight: a new counted Rift, asked for like on the title */showHome();startDaily()}else newRun(null,null,d)}else startRun()
    });
  on('goWs',()=>{
      sfx('ui');
      closeOv();
      showHome();
      openWorkshop()
    });
  on('goHome',()=>{
      sfx('ui');
      closeOv();
      showHome()
    });
  on('goShare',()=>{if(!(typeof c9Open==='function'&&c9Open()))shareRun()});
  };
  if(!FSH.claim('overHold',ovGo))setTimeout(ovGo,650);/* 2.0q curtain: the Curtain Call holds the run-over screen (2.2 s in all, a tap opens it; curtain.js) */
}
function showRushWin(){
  state='cards';G.rushWins=(G.rushWins||0)+1;const bonus=400;R.gold+=bonus;const tm=Math.round(R.rt||0),nbT=!G.rushTime||tm<G.rushTime;if(nbT)G.rushTime=tm;ensureDepth();{const rb=G.rec.rush[R.hero]||(G.rec.rush[R.hero]={b:0,t:0});rb.b=4;if(tm>0&&(!rb.t||tm<rb.t))rb.t=tm}G.run=null;G.rushPay=Math.floor(R.gold);if(typeof boardRun==='function')boardRun();save();
  const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  sfx('victory');flash('255,240,200',.6);
  openOv(`<div class="ovT gold">${T('RUSH CLEARED')}</div><div class="ovS">${T('All four bosses defeated in a row!')}<br>${T('Fight time')} <b>${mmss(tm)}</b>${nbT?' · <b class="g">'+T('NEW BEST')+'</b>':' · '+T('best {0}',mmss(G.rushTime))}<br>${T('{0} rush bonus',gd(bonus,'+'))}</div><div class="hbtns" style="margin:0 auto"><button class="btn big" id="vCash">${T('COLLECT')}</button></div>`);
  on('vCash',()=>{closeOv();state='play';gameOver()});
}
function showVictory(){
  state='cards';const hm0=G.heatMax;if(!R.winCounted){G.wins++;R.winCounted=1;if(G.run)G.run.winCounted=1;depthWin()}G.heatMax=Math.max(G.heatMax,Math.min(10,R.heat+1));const dwl=depthWinLines(hm0);const bonus=Math.round(300*(1+R.heat*.5));R.gold+=bonus;save();
  sfx('victory');flash('255,240,200',.6);
  openOv(`<div class="ovT gold">${T('STORM CONQUERED')}</div><div class="ovS">${R.heat?T('You beat all 30 waves on Heat {0}!',R.heat):T('You beat all 30 waves!')}<br>${T('{0} victory bonus',gd(bonus,'+'))}${dwl?'<br>'+dwl:''}</div>
  <div class="hbtns" style="margin:0 auto"><button class="btn big" id="vEnd">${T('KEEP GOING')}<small>${T('endless mode')}</small></button><button class="btn gold" id="vCash">${T('Finish run')}</button></div>`);
  on('vEnd',()=>{R.endless=true;sfx('ui');resumePlay()});
  on('vCash',()=>{closeOv();state='play';gameOver()});
}

/* ---------- home ---------- */
function forgeRate(l){return l?Math.round(14*l*Math.pow(1.32,l-1)):0}
function forgeStored(){const l=G.forge.lvl;if(!l)return 0;if(!(G.forge.t<=Date.now()))G.forge.t=Date.now();const h=Math.min(10,(Date.now()-G.forge.t)/36e5);return Math.max(0,Math.floor(forgeRate(l)*h))}
function showHome(){
  if(typeof tbHome==='function')tbHome();
  if(updatePending){
    save();
    location.reload();
    return
  }
  state='home';
  showHUD(false);
  closeSheet(true);
  aim=null;
  TQ.length=0;
  $('home').style.visibility='';
  homeBiome=0;
  bgDirty=true;
  mus('setMode','menu');
  const ga=checkAch();
  renderHome2();
  if(ga.length)toast(ico('trophy')+' '+T('Trophy: {0}','<b>'+esc(T(ga[0].n))+'</b>')+' · '+achRw(ga[0])+(ga.length>1?' '+T('(+{0} more)',ga.length-1):''),3200);
}
function relIcons(ids){return ids.map(id=>CARDS[id]?ico(CARDS[id].i):'').join('')}
/* The title screen: one clear PLAY, the two side modes as tiles, everything else one tap away.
   Top bar: gold, then icons for Daily Cache (only when it is ready), Missions (badge when one is ready) and Settings.
   Profile (Heroes, Records, Trophies) and Upgrades (Workshop, Star Forge) are small hub sheets; How to play is in Settings.
   The play-statistics notice shows on the first launch only; after that it lives in Settings. */
let telNote=0,hubBack=null;
function renderHome2(){
  if(state==='home'&&($('sheet').hidden||$('sheet').dataset.k!=='Heroes')&&!(window.FXA&&FXA.music&&FXA.music.hero===G.hero&&!FXA.music.superOn))hlHero(G.hero);/* hlead: home plays the chosen hero's lead (a rebuild keeps a running arrow preview) */
  if(v2('home'))return homeV2();/* 2.0: the new front door (hangar.js) */
  $('home').className='';
  const h=HEROES[G.hero]||HEROES.nova,run=G.run,fs=forgeStored(),mReady=(G.missions||[]).filter(m=>mProg(m)>=m.n).length;
  const ups=WS.filter(w=>(G.ws[w.id]||0)<w.max&&wsCost(w,G.ws[w.id]||0)<=G.gold).length,meta=(G.tot.ends|0)>0||G.best>0;
  if(telOn()&&!G.hints.stats&&!telNote){
    telNote=1;
    G.hints.stats=1;
    save()
  }
  if(!meta&&G.hints.logv!==UPDLOG[0].v)G.hints.logv=UPDLOG[0].v;
  const ib=(id,ic,lab,dot,cls)=>'<button class="hib'+(cls?' '+cls:'')+'" id="'+id+'" aria-label="'+lab+'" title="'+lab+'">'+ico(ic)+(dot?'<span class="dot">'+dot+'</span>':'')+'</button>';
  const rush=G.tot.bosses>=1?'<button class="btn tile rush" id="bRush">'+ico('skull')+' Boss Rush<small>'+(G.rushTime?T('best time {0}',Math.floor(G.rushTime/60)+':'+String(G.rushTime%60).padStart(2,'0')):G.bestRush?T('best {0}/4',G.bestRush):T('4 bosses in a row'))+'</small></button>':'';
  const rift=!meta?'':(()=>{
    const d=dailySpec(),best=(G.dailyBest||{})[d.key],used=G.dtry===d.key;
    return'<button class="btn tile rift" id="bRift">'+ico('sun')+' Daily Rift<small>'+HEROES[d.hero].name+' · '+(used?(best?T('wave {0}',best):T('counted run: in progress')):T('counted run ready'))+'</small></button>'
  })();
  $('home').innerHTML=`<div class="htop"><div class="cash">${gd(G.gold)}</div><div class="hic">${dailyReady()&&meta?ib('bDaily','gift',T('Daily Cache'),'!','gold'):''}${meta?ib('bMis','target',T('Missions'),mReady||''):''}${ib('bNews','scroll',T('Update log'),newsUnseen()||'')}${ib('bSet','gear',T('Settings'))}</div></div>
  <div class="hL"><div class="logo">FLICK<span>ST<i></i>RM</span></div>${meta?'':`<div class="tag">${T('Fast, you are the weapon. Slow, you are the target.')}</div>`}
  <button class="heroline" id="bHeroes"><span class="orb${G.mk&&G.mk[G.hero+'10']?' crown':''}" style="color:${h.col}"></span>${h.name}${G.best?' · '+T('best wave {0}',G.best):''}</button>${depthHomeTitle()}
  ${meta?goalLine():''}
  ${G.heatMax>0?`<div class="heatrow"><button id="hMinus" aria-label="${T('Lower Heat')}">−</button><button class="hmid" id="hRules">${ico('heat')} HEAT ${G.heat}<span class="hd">${G.heat?esc(T(HEAT_RULES[G.heat].n))+(G.heat>1?' '+TN('+ {n} more',G.heat-1):''):T('normal difficulty')} ${ico('info')}</span></button><button id="hPlus" aria-label="${T('Raise Heat')}">+</button></div>`:''}</div>
  <div class="hR"><div class="hbtns">
    ${run?`<button class="btn big" id="bCont">${T('CONTINUE')}<small>${run.rush?'Boss Rush · ':''}${T('wave {0} · {1} · lv {2}',run.rush?run.wave+10:run.wave+1,HEROES[run.hero].name,run.level)} ${relIcons(Object.keys(run.cards||{}).filter(id=>CARDS[id]&&(CARDS[id].k==='r'||CARDS[id].k==='f')))}</small></button><button class="btn" id="bPlay">${T('New run')}<small>${T('abandons the saved run')}</small></button>`:`<button class="btn big" id="bPlay">${T('PLAY')}</button>`}
    ${rush||rift?`<div class="row modes">${rush}${rift}</div>`:''}
    <div class="row hub"><button class="btn" id="bProf">${ico('trophy')} ${T('Profile')}</button><button class="btn" id="bUpg">${ico('wrench')} ${T('Upgrades')}${ups||(meta&&fs>0)?`<span class="dot">${ups||'!'}</span>`:''}</button>${meta?'':`<button class="btn" id="bHow">${ico('info')} ${T('How to play')}</button>`}</div>
    ${DESK?'<button class="btn ghost" id="bQuit">'+T('Quit to desktop')+'</button>':''}
  </div>
  ${(()=>{try{return !DESK&&!NAT&&/iP(hone|od|ad)/.test(navigator.userAgent)&&navigator.standalone===false&&!G.hints.a2hs?'<div class="a2hs" id="a2hs">'+T('Full screen and offline play: tap <b>Share</b>, then <b>Add to Home Screen</b>. Copy your save code first (Settings). <u>Got it</u>')+'</div>':''}catch(e){return''}})()}${telOn()&&telNote===1?'<div class="a2hs" id="telN">'+T('Flickstorm sends anonymous play statistics (such as waves reached and errors) to help improve the game. No name, no account. You can turn this off in Settings. <u>Got it</u>')+'</div>':''}
  <div class="foot">${NOSAVE?'<span id="noSave">'+T('Progress is not saved in this window. {0} to keep it.','<a id="noSaveA" href="https://alih552.github.io/flickstorm/play/?src=embed" target="_blank" rel="noopener">'+T('Open the game in its own tab')+'</a>')+'</span><br>':''}${DESK||NAT?'<button class="vlink" id="bVer">'+T('Version {0}',VERSION)+'</button>':PUB?((G.tot.runs|0)>=1?T('{0} for your phone: plays offline, no ads.',getApp('getAppH','home'))+'<br>':'')+'<button class="vlink" id="bVer">'+T('Version {0}',VERSION)+'</button>':T('Also playable: {0}','<a href="shatterfall/">Shatterfall</a>')+'<br><button class="vlink" id="bVer">'+T('Build {0}',BUILD)+'</button>'}</div></div>`;
  const hb=(id,fn)=>{
    const el=$(id);
    if(el)el.onclick=()=>{
      unlockAudio();
      sfx('ui');
      fn()
    }
  };
  const fresh=(title,fn)=>{if(G.run)ask(title,T('Your saved run will be lost.'),T('Start'),T('Cancel'),()=>{
    G.run=null;
    fn()
  },true);else fn()};
  hb('bPlay',()=>fresh(T('Start a new run?'),startRun));
  hb('bCont',()=>{newRun(G.run.hero,G.run)});
  hb('bHeroes',openHeroes);
  hb('hRules',openHeat);
  hb('bMis',openMissions);
  hb('bHow',openHow);
  hb('bDaily',openDaily);
  hb('bRift',startDaily);
  hb('bSet',openSettings);
  hb('bNews',openNews);
  hb('bVer',openNews);
  hb('bProf',openProfile);
  hb('bUpg',()=>meta?openUpgrades():openWorkshop());
  hb('bRush',()=>fresh(T('Start a Boss Rush?'),()=>newRun(G.hero,null,null,true)));
  hb('a2hs',()=>{
    G.hints.a2hs=1;
    save();
    renderHome2()
  });
  hb('telN',()=>{
    telNote=2;
    renderHome2()
  });
  wireNextUp(false);
  hb('bQuit',()=>ask(T('Quit Flickstorm?'),T('Your progress is saved.'),T('Quit'),T('Cancel'),quitGame));
  hb('hMinus',()=>{
    G.heat=Math.max(0,G.heat-1);
    save();
    renderHome2()
  });
  hb('hPlus',()=>{
    G.heat=Math.min(G.heatMax,G.heat+1);
    save();
    renderHome2()
  });
}
/* PLAY: once omens or Quick Start are open, the start screen comes first; Back returns to the title screen.
   2.0: PLAY starts the mode picked on the mode chip (normal = 1 forces the normal run, the Normal row's own start;
   off the title, e.g. PLAY AGAIN after a Normal run, it is always a Normal run) */
function startRun(normal){if(!normal&&v2('home')&&state==='home'&&homeMode()!=='normal'){modeRow(homeMode()).go();return}
  if(omenOpen()||quickOpen())showOmens(o=>newRun(G.hero,null,null,null,o),()=>{if(state==='home')renderHome2();else showHome()});else newRun(G.hero)}
/* hub sheets: a sheet opened from a hub goes back to the hub when it is closed */
function hubGo(id,fn,back){on(id,()=>{sfx('ui');hubBack=back;fn()})}
function openProfile(){
  const h=HEROES[G.hero]||HEROES.nova,meta=(G.tot.ends|0)>0||G.best>0,n=ACH.filter(a=>G.ach[a.id]).length;
  openSheet('Profile','<div class="hubl"><button class="btn" id="pHer">'+ico('comet')+' '+T('Heroes')+'<small>'+h.name+(G.best?' · '+T('best wave {0}',G.best):'')+'</small></button>'
    +(meta?'<button class="btn" id="pRec">'+ico('chart')+' '+T('Records')+'<small>'+T('Records and mastery grid')+(G.bestScore?' · '+T('score {0}',fmt(G.bestScore)):'')+'</small></button>':'')
    +'<button class="btn" id="pTro">'+ico('trophy')+' '+T('Trophies')+'<small>'+n+'/'+ACH.length+'</small></button></div>');
  hubGo('pHer',openHeroes,openProfile);hubGo('pRec',openRecords,openProfile);hubGo('pTro',openTrophies,openProfile);
}
function openUpgrades(){
  const fs=forgeStored(),ups=WS.filter(w=>(G.ws[w.id]||0)<w.max&&wsCost(w,G.ws[w.id]||0)<=G.gold).length;
  openSheet('Upgrades','<div class="hubl"><button class="btn" id="uWs">'+ico('wrench')+' '+T('Workshop')+'<small>'+T('Permanent upgrades for every run.')+'</small>'+(ups?'<span class="dot">'+ups+'</span>':'')+'</button>'
    +'<button class="btn" id="uForge">'+ico('forge')+' '+T('Star Forge')+'<small>'+(fs>0?T('Star Forge has {0} gold waiting',fmt(fs)):T('Star Forge · level {0}',G.forge.lvl|0))+'</small>'+(fs>0?'<span class="dot">!</span>':'')+'</button></div>');
  hubGo('uWs',openWorkshop,openUpgrades);hubGo('uForge',openForge,openUpgrades);
}

/* ---------- sheets ---------- */
let sheetClose=null;
/* title is the English name: it is the key for the translated heading and stays as it is for the checks and the play statistics.
   A sheet that redraws itself (after a purchase, a claim, a switch) keeps its scroll position */
function openSheet(title,html,onClose){if(title!=='Heroes')hlSheetOff();const keep=!$('sheet').hidden&&$('sheet').dataset.k===title?$('shB').scrollTop:0;$('sheet').hidden=false;$('sheet').dataset.k=title;$('shT').textContent=T(title);$('shB').innerHTML=html;$('shG').innerHTML=gd(G.gold);$('shG').style.visibility=/^(Settings|How to play|Update log)$/.test(title)?'hidden':'';$('shB').scrollTop=keep;sheetClose=onClose||null}
function closeSheet(silent){if($('sheet').hidden)return;hlSheetOff();const hbk=hubBack;hubBack=null;$('sheet').hidden=true;const f=sheetClose;sheetClose=null;if(!silent&&f)f();if(!silent&&state==='home'){if(hbk)hbk();else renderHome2()}}
$('shX').onclick=()=>{sfx('ui');closeSheet()};
function openWorkshop(){
  const rows=WS.map(w=>{const l=G.ws[w.id]||0,mx=l>=w.max,c=wsCost(w,l),can=!mx&&G.gold>=c;
    return`<div class="wrow"><div class="ic">${ico(w.i)}</div><div class="tx"><div class="nm">${T(w.name)}</div><div class="ds">${l?w.d(l):''}${mx?'':`${l?' '+ico('arrowR')+' ':T('Next:')+' '}<b>${w.d(l+1)}</b>`}</div><div class="pips">${Array.from({length:w.max},(_,i)=>`<i class="${i<l?'on':''}"></i>`).join('')}</div></div>
    <button class="buy ${mx?'max':can?'':'no'}" data-id="${w.id}">${mx?T('MAX'):ico('gold')+' '+fmt(c)}</button></div>`}).join('');
  openSheet('Workshop',`<div class="ovS" style="text-align:left;margin-top:0">${T('Permanent upgrades for every run.')}</div>${rows}`);
  document.querySelectorAll('#shB .buy').forEach(b=>b.onclick=()=>{const w=WS.find(x=>x.id===b.dataset.id),l=G.ws[w.id]||0;if(l>=w.max)return;const c=wsCost(w,l);if(G.gold<c){sfx('deny');return}G.gold-=c;G.ws[w.id]=l+1;save();sfx('buy');openWorkshop()});
}
function openHeroes(){
  const rows=Object.keys(HEROES).map(id=>{
    const h=HEROES[id],own=!!G.heroes[id],sel=G.hero===id,ach=h.ach(G);
    const hx=[];
    FSH.emit('heroRows',id,hx,own);
    const btn=sel?'<button class="buy max">'+T('CHOSEN')+'</button>':own?`<button class="buy" data-sel="${id}">${T('Select')}</button>`:ach?`<button class="buy" data-free="${id}">${T('Unlock')}</button>`:`<button class="buy ${G.gold>=h.cost?'':'no'}" data-buy="${id}">${ico('gold')} ${fmt(h.cost)}</button>`;
    return`<div class="hcard ${sel?'sel':''}${G.mk&&G.mk[id+'10']?' crown':''}"><span class="orb" style="color:${h.col}"></span><div class="tx"><div class="nm">${h.name}</div><div class="ds">${esc(T(h.d))}</div>${own&&(G.bestBy||{})[id]?`<div class="lk">${T('Best wave: {0}',G.bestBy[id])}</div>`:''}${heroMarksHtml(id)}${hx.join('')}${own?'':`<div class="lk">${ach?ico('check')+' '+T('Earned: {0}',esc(T(h.unlock))):T('Unlock free: {0} · or buy',esc(T(h.unlock)))}</div>`}</div>${btn}</div>`
  }).join('');
  openSheet('Heroes',`${G.heatMax>0||G.wins?`<div class="ovS" style="text-align:left;margin-top:0">${T('Win on Heat 3, 6 and 10 with a hero to earn its marks: a title, a comet skin and a storm crown.')}</div><button class="btn ghost lnk" id="hRec">${ico('chart')} ${T('Records and mastery grid')}</button>`:''}${rows}`);
  on('hRec',()=>{
    sfx('ui');
    openRecords()
  });
  document.querySelectorAll('#shB [data-sel]').forEach(b=>b.onclick=()=>{
    G.hero=b.dataset.sel;
    save();
    sfx('pick');
    openHeroes()
  });
  document.querySelectorAll('#shB [data-free]').forEach(b=>b.onclick=()=>{
    G.heroes[b.dataset.free]=1;
    G.hero=b.dataset.free;
    save();
    sfx('reward');
    openHeroes()
  });
  document.querySelectorAll('#shB [data-buy]').forEach(b=>b.onclick=()=>{
    const h=HEROES[b.dataset.buy];
    if(G.gold<h.cost){
      sfx('deny');
      return
    }
    G.gold-=h.cost;
    G.heroes[b.dataset.buy]=1;
    G.hero=b.dataset.buy;
    save();
    sfx('buy');
    openHeroes()
  });
  hlSheet();
}
/* hlead: the Heroes sheet plays the chosen hero's lead, a tap on a card that hero's; leaving the sheet goes back to the chosen one */
function hlSheet(){if(!v2('hlead'))return;hlHero(G.hero,1);const ids=Object.keys(HEROES);document.querySelectorAll('#shB .hcard').forEach((c,i)=>{const id=ids[i];if(id)c.addEventListener('click',()=>hlHero(id,1))})}
function hlSheetOff(){if(v2('hlead')&&!$('sheet').hidden&&$('sheet').dataset.k==='Heroes')hlHero(state==='home'||!R?G.hero:R.hero)}
const dayKey=(d=new Date())=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
const isYesterday=k=>{const d=new Date();d.setDate(d.getDate()-1);return k===dayKey(d)};
/* the same date gives the same Rift everywhere: the seed is the calendar date as plain digits, and every list is frozen by id (RIFT_H, RIFT_M, RIFT_C in depth.js) */
function dailySpec(dt){const key=dayKey(dt);let h=7;for(const ch of key)h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;const r=mulberry(h);const hs=RIFT_H,hero=hs[Math.floor(r()*hs.length)],mod=RIFT_M[Math.floor(r()*RIFT_M.length)];
  const pool=RIFT_C;const cards=[];while(cards.length<2){const id=pool[Math.floor(r()*pool.length)];if(!cards.includes(id))cards.push(id)}
  let mod2=null;for(let i=0;i<20&&!mod2;i++){const m=RIFT_M[Math.floor(r()*RIFT_M.length)];if(m!==mod&&!RIFT_BAD[mod+','+m])mod2=m}const s={key,hero,mod,mod2,cards};return typeof tbSpec==='function'?tbSpec(s):s/* Toy Box Week deals its own two twists (toybox.js) */}
function startDaily(){const d=dailySpec(),prac=G.dtry===d.key,go=()=>{G.run=null;newRun(d.hero,null,d)};
  ask(prac?T('Daily Rift practice'):'Daily Rift',`${typeof tbDlg==='function'?tbDlg():''}${T('<b>{0}</b>, starting with {1} and {2}.',HEROES[d.hero].name,esc(T(CARDS[d.cards[0]].n)),esc(T(CARDS[d.cards[1]].n)))}<br>${riftMods(d).map(m=>`<b>${esc(T(m.n))}</b>: ${esc(T(m.d))}`).join('<br>')}<br><br>${prac?T("Today's counted run is used. This run is <b>practice</b>: it is not recorded and pays no bonus."):T("This is today's <b>counted run</b>: its result goes into your Rift history. Later runs today are practice.")}${G.run?'<br>'+T('Your saved run will be lost.'):''}`,T('Start'),T('Cancel'),go,!!G.run)}
function dailyReady(){return !G.daily||G.daily.last!==dayKey()}
function openDaily(){
  if(!dailyReady())return;
  const sn=streakNext(),streak=sn.s,msM=STRK_MS[streak]||1;
  const base=40+Math.min(60,G.best)*5,mult=(1+(Math.min(10,streak)-1)*.1)*msM;
  const v=rnd();
  const k=v<.07?5:v<.32?3:1;
  const amt=Math.round(base*(k===5?6:k===3?2.2:1)*rr(.85,1.15)*mult);
  G.daily={last:dayKey(),streak,fz:sn.saved?streak:streak>1&&G.daily?G.daily.fz:undefined,best:Math.max(streak,(G.daily&&G.daily.best)|0)};
  G.gold+=amt;
  save();
  tel('cache',{streak,saved:sn.saved?1:0,amt,k});
  remSync();
  openOv(`<div class="ovT gold">${T('DAILY CACHE')}</div><div class="ovS">${T('Day {0} streak',streak)}${msM>1?' · <b class="g">'+T('milestone: reward ×{0}',msM)+'</b>':streak>1?' · '+T('+{0}% bonus',Math.round((mult-1)*100)):''}${sn.saved?'<br>'+T('You missed a day. The streak was kept.'):''}<br>${(()=>{
    const nx=Object.keys(STRK_MS).map(Number).find(d=>d>streak);
    return nx?T('Come back tomorrow for more · next milestone: day {0}',nx):T('Come back tomorrow for more')
  })()}</div><div class="jack" id="jk"></div><div class="flips">${flipTiles(k)}</div><div class="earn" id="dEarn" style="visibility:hidden">+${fmt(amt)} ${ico('gold')}</div><div class="ovB"><button class="btn big" id="dOk" style="visibility:hidden">${T('COLLECT')}</button></div>`);
  /* the size first, then k gold tiles flip over (1.2.57; was three spinning icons) */
  const evAt=flipTimes(k);
  let t=0,ev=0;
  const tick=setInterval(()=>{
    t+=.06;
    if(!$('jk')){
      clearInterval(tick);
      return
    }
    while(ev<evAt.length&&t>=evAt[ev]){
      if(ev===0)flipCount(k===5?T('BIG CACHE'):k===3?T('BONUS CACHE'):'',k);else flipUp(ev-1,'gold','gd');
      ev++
    }
    if(ev>=evAt.length){
      clearInterval(tick);
      $('dEarn').style.visibility='visible';
      $('dOk').style.visibility='visible';
      ovAt=performance.now()-200;
      sfx('coin');
      on('dOk',()=>{
        sfx('ui');
        closeOv();
        renderHome2();
        if(v2('home')&&state==='home'&&hgMeta())openToday();/* 2.0: back to the Today sheet it was opened from */
        remOffer()
      })
    }
  },60);
}
const FORGE_MAX=7;
function openForge(){
  const l=G.forge.lvl,fs=forgeStored(),c=Math.round(180*Math.pow(2.05,l)),mx=l>=FORGE_MAX,can=!mx&&G.gold>=c;
  openSheet('Star Forge',`<div class="mrow"><div class="nm">${ico('forge')} ${T('Star Forge · level {0}',l)}</div><div class="ovS" style="text-align:left;margin:6px 0">${T('Makes gold while you are away, even when the game is closed. Holds up to 10 hours.')}</div>
  <div class="ft"><span>${l?T('+{0} gold per hour',forgeRate(l)):T('Not built yet')}</span><span>${mx?T('MAX'):l?T('next level: +{0} per hour',forgeRate(l+1)):''}</span></div></div>
  <div class="hbtns" style="margin:10px auto"><button class="btn gold" id="fCol" ${fs>0?'':'disabled'}>${T('Collect {0}',gd(fs,'+'))}</button>${mx?'<button class="btn ghost" id="fUp" disabled>'+T('MAX · the Forge is complete')+'</button>':`<button class="btn ${can?'':'ghost'}" id="fUp">${l?T('Upgrade'):T('Build##forge')} · ${ico('gold')} ${fmt(c)}</button>`}</div>${mx?'<div class="ovS">'+T('The Forge is complete: it stops at level 7. The long goals now are Heat, hero marks and records.')+'</div>':''}`);
  $('fCol').onclick=()=>{const v=forgeStored();if(v<=0)return;G.gold+=v;G.forge.t=Date.now();save();sfx('reward');openForge()};
  $('fUp').onclick=()=>{if(mx)return;if(G.gold<c){sfx('deny');return}const v=forgeStored();G.gold+=v;G.gold-=c;G.forge.lvl++;G.forge.t=Date.now();save();sfx('buy');openForge()};
}
function openHow(){
  const hw=(ic,html)=>`<div class="hw"><div class="ic">${ico(ic)}</div><div>${html}</div></div>`;
  const hp=[];
  FSH.emit('howPages',hp,hw);/* 2.0: lanes add How to play lines (HTML strings; hw(icon, html) makes one), after the basics */
  openSheet('How to play',`<div class="how">
  <div class="ovS" style="text-align:left;margin:0 0 8px">${T('New here? Press PLAY. The first waves teach the controls.')}</div>
  ${COARSE?'':`<div class="keys"><span>${T('Mouse')}</span><span>${T('Hold anywhere, drag back, release to flick')}</span><kbd>${T('Space')}</kbd><span>${T('Unleash STORM when the meter is full')}</span><kbd>Esc</kbd><span>${T('Pause, or go back')}</span><kbd>1 2 3 4</kbd><span>${T('Pick a card')}</span><kbd>R</kbd><span>${T('Reroll the offer')}</span><kbd>B</kbd><span>${T('Banish a card')}</span><kbd>S</kbd><span>${T('Skip for gold')}</span><kbd>Enter</kbd><span>${T('Continue or collect')}</span><span>${T('Controller')}</span><span>${T('Pull the left stick back and let go to flick · X for STORM · Start to pause')}</span>${DESK?'<kbd>F11</kbd><span>'+T('Fullscreen on or off')+'</span>':''}</div>`}
  ${hw(COARSE?'drag':'mouse',COARSE?T('<b>Drag back anywhere and release</b> to flick your comet, like a slingshot. A longer drag means more power. Time slows while you aim: the ring around the comet is your slow-mo.'):T('<b>Hold, drag back and release</b> to flick your comet, like a slingshot. A longer drag means more power. Time slows while you aim: the ring around the comet is your slow-mo.'))}
  ${hw('comet',T('<b>Fast, you are the weapon.</b> While your tail is bright you smash enemies and their orbs. <b style="color:#ff8a84">Slow, you are the target.</b> Anything that touches you then costs a heart.'))}
  ${hw('bolt',T('Each flick costs a <b>charge</b> (the yellow dots under you). They refill over time. You can flick again mid-flight.'))}
  ${hw('check',T('Re-flick in the last moment before you slow down (a white ring flashes) for a <b>PERFECT</b>: it refunds part of a charge and fills STORM.'))}
  ${hw('momentum',T('Kills while you are fast build a <b>CHAIN</b>. Re-flick before you slow down to keep it alive. Bigger chains pay more XP and gold.'))}
  ${hw('ricochet',T('Bank shots off walls: <b>Wardens</b> block hits from the front. <b>Thorns</b> hurt you unless your hit kills them.'))}
  ${hw('card',T('Level up to pick cards. Read them: the same card can come with bigger or smaller numbers, and <b>Luck</b> makes the bigger ones more common. Two matching abilities at level 2 or higher can <b>fuse</b> into a new one. Cursed cards are a risk. <b>Reroll</b> an offer, or <b>Banish</b> a card (2 per run) so it never shows up again that run.'))}
  ${hw('door',T('<b>Rift Paths:</b> between waves, pick the next door. Calm doors give small rewards, dangerous ones give big rewards, and the <b>???</b> door is a risk.'))}
  ${hw('bumper',T('<b>Bumpers</b> kick you faster, count as bank shots and block enemy orbs. The aim line shows the bounce.'))}
  ${hw('darkorb',T('<b>Dark orbs</b> (wave 16 on, earlier on Heat) cannot be smashed and hurt you even while you are fast. From wave 25, lasers, dark orbs and lava deal 2 hearts (3 from wave 40).'))}
  ${hw('globe',T('Each region has its own hazard: <b>ice fields</b> (waves 11 to 20) let you glide, <b>lava vents</b> (21 to 30) erupt on anything slow, and <b>portals</b> (31 to 40) teleport your comet.'))}
  ${hw('relic',T('Every boss drops a <b>relic</b> choice: a strong effect that lasts the whole run. Elites can have <b>affixes</b> like Shielded or Blinking.'))}
  ${hw('crown',T('<b>Elites</b> drop chests: open one for 1, 3 or 5 free cards. Catch the odd <b>Bounty</b> for a pile of gold.'))}
  ${hw('gold',T('Gold you collect is kept when the run ends. Spend it in the <b>Workshop</b>, unlock <b>Heroes</b>, build the <b>Star Forge</b>. Beat wave 30 to unlock <b>Heat</b>: ten levels, each adds a new rule. Win on your highest Heat to open the next. Wins on Heat 3, 6 and 10 earn hero marks (see <b>Records</b>).'))}
  ${hp.join('')}<details class="cdx"><summary class="sect">${T('Abilities')}</summary><div class="ovS" style="text-align:left;margin:0 0 6px">${T('Shown at level 1. Picking one again levels it up.')}</div>${Object.keys(CARDS).filter(k=>CARDS[k].k==="a").map(k=>{
    const c=CARDS[k],col='var(--teal)';
    return`<div class="hw"><div class="ic" style="color:${col}">${ico(c.i)}</div><div><b style="color:${col}">${esc(T(c.n))}</b> <span style="color:var(--dim);font-size:12px">${T('max lv {0}',c.max)}${c.haz?" · "+T('region card'):""}</span><br>${esc(c.d(1))}</div></div>`
  }).join("")}</details>
  <details class="cdx"><summary class="sect">${T('Fusions')}</summary><div class="ovS" style="text-align:left;margin:0 0 6px">${T('Get both abilities to level 2 and the next elite drops a Fusion Core. Smash it with a fast comet to fuse them.')}</div>${Object.keys(CARDS).filter(k=>CARDS[k].k==='f').map(k=>{
    const c=CARDS[k];
    return`<div class="hw"><div class="ic">${ico(c.i)}</div><div><b style="color:var(--teal)">${esc(T(c.n))}</b> <span style="color:var(--dim);font-size:12px">${c.req.map(r=>esc(T(CARDS[r].n))).join(' + ')}</span><br>${esc(c.d())}</div></div>`
  }).join('')}</details>
  <details class="cdx"><summary class="sect">${T('Relics')}</summary>${Object.keys(CARDS).filter(k=>CARDS[k].k==='r').map(k=>{
    const c=CARDS[k];
    return`<div class="hw"><div class="ic" style="color:var(--org)">${ico(c.i)}</div><div><b style="color:var(--org)">${esc(T(c.n))}</b><br>${esc(c.d())}</div></div>`
  }).join('')}</details>
  <details class="cdx"><summary class="sect">${T('Enemies · {0}/{1} met',Object.keys(EN).filter(k=>G.seen[k]).length,Object.keys(EN).length)}</summary>${Object.keys(EN).map(k=>{
    const e=EN[k];
    if(!G.seen[k])return`<div class="hw" style="opacity:.55"><div class="ic" style="color:var(--dim)">${ico('mystery')}</div><div><b>???</b> <span style="color:var(--dim);font-size:12px">${e.wt||e.lw?T('from wave {0}',e.w0):T('seldom seen')}</span><br>${T('Not met yet.')}</div></div>`;
    return`<div class="hw"><div class="ic">${enPic(k)}</div><div><b style="color:${e.col}">${T(e.name)}</b>${e.w0>1?` <span style="color:var(--dim);font-size:12px">${T('from wave {0}',e.w0)}</span>`:''}<br>${esc(T(e.d))}</div></div>`
  }).join('')}</details>
  <details class="cdx"><summary class="sect">${T('Bosses · {0}/{1} met',BOSSES.slice(0,MAIN_BOSSES).filter(b=>G.seen['boss_'+b.id]).length,MAIN_BOSSES)}</summary><div class="ovS" style="text-align:left;margin:0 0 6px">${T('Below 25% health every boss enters a desperate final phase.')}</div>${BOSSES.map((b,i)=>i>=MAIN_BOSSES&&!G.seen['boss_'+b.id]?'':!G.seen['boss_'+b.id]?`<div class="hw" style="opacity:.55"><div class="ic" style="color:var(--dim)">${ico('skull')}</div><div><b>???</b> <span style="color:var(--dim);font-size:12px">${T('wave {0}',(i+1)*10)}</span><br>${T('Not met yet.')}</div></div>`:`<div class="hw"><div class="ic" style="color:${b.col}">${ico('skull')}</div><div><b style="color:${b.col}">${T(b.name)}</b> <span style="color:var(--dim);font-size:12px">${T('wave {0}',((b.home!=null?b.home:i)+1)*10)}</span><br>${esc(T(b.d))}</div></div>`).join('')}</details>
  <details class="cdx"><summary class="sect">${T('Credits')}</summary><div class="ovS" style="text-align:left;margin:0">${T('Typeface: Rubik by Hubert and Fischer, Meir Sadan and Cyreal, under the SIL Open Font License 1.1. Icons: Phosphor Icons, MIT licence.')}</div></details></div>`);
}
function openSettings(){
  const seg=(k,opts)=>`<div class="seg">${opts.map(([v,l])=>`<button data-k="${k}" data-v="${v}" class="${String(G.set[k])===String(v)?'on':''}">${l}</button>`).join('')}</div>`;
  const full=isFull(),oo=[[1,T('On')],[0,T('Off')]],lg=LANGS.includes(G.set.lang)?G.set.lang:'auto';
  openSheet('Settings',`<button class="btn" id="sHow" style="width:100%;margin-bottom:12px">${ico('info')} ${T('How to play')}</button><button class="btn" id="sNews" style="width:100%;margin-bottom:12px">${ico('scroll')} ${T('Update log')}<small>${T('Version {0}',VERSION)}</small></button><div class="sect" style="margin-top:0">${ico('globe')} ${T('Language')}</div><div class="seg lgs">${[['auto',T('Auto')]].concat(LANGS.map(l=>[l,LNAME[l]])).map(([v,l])=>`<button data-lang="${v}" class="${lg===v?'on':''}">${l}</button>`).join('')}</div>
  ${DESK?`<div class="sect">${T('Display')}</div><div class="setrow">${T('Window')} <div class="seg"><button id="sFull" class="${full?'on':''}">${T('Fullscreen')}</button><button id="sWin" class="${full?'':'on'}">${T('Windowed')}</button></div></div>`:''}
  <div class="sect">${T('Sound')}</div><div class="setrow">${T('Sound effects')} ${seg('sfx',oo)}</div><div class="setrow">${T('Music')} ${seg('music',[[0,T('Off')],[.4,T('Low##music')],[.7,T('High##music')]])}</div>${IOSDEV?'<div class="ovS" style="text-align:left;margin:0 2px 10px">'+T('No sound? Check the silent switch on the side of your device, or Silent Mode in Control Centre. The game stays quiet when it is on.')+'</div>':''}
  <div class="sect">${T('Play##settings')}</div><div class="setrow">${T('Aiming')} ${seg('aim',[['pull',T('Pull back')],['push',T('Push')]])}</div><div class="setrow">${T('Screen shake')} ${seg('shake',oo)}</div><div class="setrow">${T('Damage numbers')} ${seg('nums',oo)}</div><div class="setrow">${T('Screen flashes')} ${seg('flash',[[1,T('Full')],[0,T('Soft')]])}</div>${v2('super')?`<div class="setrow">${T('Super intro')} ${seg('supI',[['auto',T('Auto')],['full',T('Always full')],['quick',T('Quick')],['off',T('Off')]])}</div>`:''}<div class="setrow">${T('Graphics')} ${seg('gfx',[['auto',T('Auto')],['high',T('High##graphics')],['low',T('Low##graphics')]])}</div>${typeof winRow==='function'?winRow(seg,oo):''}${typeof boardSetRow==='function'?boardSetRow():''}${COARSE?`<div class="setrow">${T('Vibration')} ${seg('haptics',oo)}</div><div class="setrow">${T('STORM button')} ${seg('storm',[['L',T('Left')],['R',T('Right')]])}</div>`:''}${NAT?`<div class="setrow">${T('Daily reminder')} <div class="seg"><button id="sRemOn" class="${G.set.remind?'on':''}">${T('On')}</button><button id="sRemOff" class="${G.set.remind?'':'on'}">${T('Off')}</button></div></div>`:''}
  <div class="sect">${T('Save backup')}</div><div class="ovS" style="text-align:left">${DESK?T('Your progress is saved on this computer. A save code is a text copy of it: use it as a backup, or to move progress between devices.'):NAT?T('Your progress is saved on this device. A save code is a text copy of it: use it as a backup, or to move progress to another device.'):T('On iPhone, tap Share then <b>Add to Home Screen</b> for full-screen play. The Home Screen app starts with its own empty save, so copy your save code here first and load it there.')}</div>
  <div class="row"><button class="btn" id="sExp">${T('Copy save code')}</button><button class="btn" id="sImp">${T('Load save code')}</button></div>
  <div class="sect">${T('Stats')}</div><div class="ovS" style="text-align:left">${[T('Runs {0}',G.tot.runs),T('Wins {0}',G.wins),T('Kills {0}',fmt(G.tot.kills)),T('Best chain {0}',G.bestChain),T('Bosses {0}',G.tot.bosses),T('Time played {0} min',Math.round(G.tot.time/60)),G.bestScore?T('Best score {0}',fmt(G.bestScore)):'',G.rushWins?T('Boss Rush clears {0}',G.rushWins)+(G.rushTime?' '+T('(best {0})',Math.floor(G.rushTime/60)+':'+String(G.rushTime%60).padStart(2,"0")):''):'',T('Perfect re-flicks {0}',fmt(G.tot.perfects||0))].filter(Boolean).join(' · ')}</div>
  ${NAT||telAvail()?'<div class="sect">'+T('About')+'</div>'+(telAvail()?'<div class="setrow">'+T('Play statistics')+' '+seg('stats',oo)+'</div><div class="ovS" style="text-align:left;margin:0 2px 10px">'+T('Anonymous numbers about how the game is played, such as waves reached and errors. No name, no account, no ads.')+(G.tid?' '+T('Install number: {0}',esc(G.tid)):'')+'</div>':'')+(NAT?'<div class="row"><button class="btn" id="sRate">'+T('Rate Flickstorm')+'</button><button class="btn" id="sPriv">'+T('Privacy policy')+'</button></div>':'<div class="row"><button class="btn" id="sPriv">'+T('Privacy policy')+'</button></div>'):''}<div class="sect">${T('Danger zone')}</div><button class="btn red" id="sReset" style="width:100%">${T('Reset all progress')}</button>`);
  /* a new language shows at once: the page text, the HUD labels and the reminders are written again; nothing else changes */
  document.querySelectorAll('#shB [data-lang]').forEach(b=>b.onclick=()=>{
    G.set.lang=b.dataset.lang;
    save();
    setLang();
    hudWide=null;
    layoutHud();
    remSync();
    sfx('ui');
    openSettings()
  });
  document.querySelectorAll('#shB .seg button[data-k]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.k,v=b.dataset.v;
    if(k==='stats'&&+v===0){
      tel('stats_off',{});
      telFlush(false)
    }
    G.set[k]=isNaN(+v)?v:+v;
    applyVol();
    if(k==='gfx')applyGfx();
    save();
    sfx('ui');
    openSettings()
  });
  hubGo('sHow',openHow,openSettings);
  hubGo('sNews',openNews,openSettings);
  if(DESK){
    $('sFull').onclick=()=>{
      setFull(true);
      sfx('ui');
      setTimeout(openSettings,250)
    };
    $('sWin').onclick=()=>{
      setFull(false);
      sfx('ui');
      setTimeout(openSettings,250)
    }
  }
  $('sExp').onclick=()=>{
    save();
    let code='';
    try{
      const u8=new TextEncoder().encode(saveText());
      let bs='';
      for(let i=0;i<u8.length;i++)bs+=String.fromCharCode(u8[i]);
      code='FS1:'+btoa(bs)
    }catch(e){return}
    const fallback=()=>askText(T('Save code'),T('Copy this code and keep it somewhere safe.'),code,T('Copy'));
    try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(code).then(()=>toast(ico('check')+' '+T('Save code copied. Paste it somewhere safe.'),2600,true),fallback);else fallback()}catch(e){fallback()}
    sfx('ui')
  };
  $('sImp').onclick=()=>askText(T('Load save code'),T('Paste your save code. It starts with FS1:'),'',T('Load'),raw=>{
    if(!raw)return;
    try{
      const t=raw.trim();
      if(!t.startsWith('FS1:'))throw 0;
      const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.slice(4).replace(/\s+/g,'')),ch=>ch.charCodeAt(0))));
      if(!o||o.v!==1||typeof o.gold!=='number'||!isFinite(o.gold)||/[<>]/.test(JSON.stringify(o)))throw 0;if(typeof boardImport==='function')boardImport(o);
      ask(T('Load this save?'),T('Best wave {0}, {1} gold. It replaces the progress on this device.',o.best|0,fmt(o.gold)),T('Load'),T('Cancel'),()=>{/* a loaded code replaces both copies outright, whatever their play time */
        LOADED=false;
        try{localStorage.setItem(SKEY,JSON.stringify(o))}catch(e){}
        if(NAT){natHold=false;natJ=JSON.stringify(o);natFlush()}
        if(FSD){try{FSD.writeSaveSync(JSON.stringify(o))}catch(e){}}
        location.reload()
      },true)
    }catch(e){tell(T('That code did not work'),T('Copy the whole code, including the FS1: at the start.'))}
  });
  if($('sRemOn')){
    $('sRemOn').onclick=()=>{
      sfx('ui');
      remEnable(openSettings)
    };
    $('sRemOff').onclick=()=>{
      sfx('ui');
      G.set.remind=0;
      save();
      remSync();
      tel('remind',{on:0,from:'settings'});
      openSettings()
    }
  }
  if($('sRate'))$('sRate').onclick=()=>{
    sfx('ui');
    tel('rate_open',{});
    nat('AppReview','openAppStore',{appId:'6847053475'}).catch(()=>{})
  };
  if($('sPriv'))$('sPriv').onclick=()=>ask(T('Privacy'),telAvail()?T('Flickstorm has no accounts and no ads. It sends anonymous play statistics (such as waves reached and errors) to help improve the game; you can turn this off in Settings. Your progress is stored only on this device.'):T('Flickstorm collects no personal data. It has no accounts, no ads and no analytics, and it never connects to the internet. Your progress is stored only on this device.'),T('Full policy'),T('Close'),()=>{try{
    const a=document.createElement('a');
    a.href='https://alih552.github.io/flickstorm/privacy.html';
    a.target='_blank';
    a.rel='noopener';
    document.body.appendChild(a);
    a.click();
    a.remove()
  }catch(e){}});
  $('sReset').onclick=()=>ask(T('Erase all progress?'),T('Every unlock, upgrade and record will be deleted.'),T('Erase'),T('Cancel'),()=>ask(T('Are you sure?'),T('This cannot be undone.'),T('Erase everything'),T('Cancel'),()=>{
    G=defG();
    G.hints={intro:1};
    try{SRAW=localStorage.getItem(SKEY)||''}catch(e){}/* erase means erase, whatever another tab has saved */
    save();
    if(NAT){natHold=false;natFlush()}/* the app's copy is blanked at once, or its longer play time would bring the old progress back */
    if(FSD){try{FSD.writeSaveSync(saveText())}catch(e){}}
    try{localStorage.removeItem(SBAK);localStorage.removeItem(SBAD)}catch(e){}
    LOADED=false;
    location.reload()
  },true),true);
}

/* ---------- trophies + skins ---------- */
function checkAch(){if(typeof tbTro==='function')tbTro();const got=[];for(const a of ACH){if(G.ach[a.id])continue;let ok=false;try{ok=a.c(G)}catch(e){}if(!ok)continue;G.ach[a.id]=1;if(a.rw.gold)G.gold+=a.rw.gold;if(a.rw.skin)G.skins[a.rw.skin]=1;if(a.rw.title){G.titles=G.titles||{};G.titles[a.rw.title]=1}got.push(a);steamAch(a.id)}if(got.length)save();return got}
const achRw=a=>a.rw.skin?T('Skin: {0}',T(SKINS[a.rw.skin].n)):a.rw.title?T('Title: {0}',esc(T(TITLES[a.rw.title].n))):gd(a.rw.gold);
function openTrophies(){checkAch();
  const own=Object.keys(SKINS).filter(k=>G.skins[k]),n=ACH.filter(a=>G.ach[a.id]).length;
  const sk=`<div class="sect" style="margin-top:0">${T('Comet skin')}</div><div class="skins">${Object.keys(SKINS).map(k=>{const s=SKINS[k],o=!!G.skins[k],col=s.col==='rainbow'?'conic-gradient(#ff5d8f 0 20%,#ffe95c 0 40%,#9dff7a 0 60%,#5ce1ff 0 80%,#c58bff 0)':s.col||(HEROES[G.hero]||HEROES.nova).col;return`<button class="skin ${G.skin===k?'on':''} ${o?'':'lock'}" data-k="${k}"><span style="background:${col}"></span>${o?T(s.n):ico('lock')}</button>`}).join('')}</div>`;
  const rows=ACH.map(a=>{const d=!!G.ach[a.id];return`<div class="mrow ach ${d?'done':''}"><div class="nm">${ico('trophy')} ${esc(T(a.n))}</div><div class="ft"><span>${esc(T(a.d))}</span><span style="color:${a.rw.skin||a.rw.title?'var(--org)':'var(--yel)'};white-space:nowrap">${achRw(a)}</span></div></div>`}).join('');
  const hist=(G.hist||[]).slice().reverse().map(r=>`<div class="hrun"><b>${T('W{0}',r.w)}</b><span class="orb" style="color:${(HEROES[r.h]||HEROES.nova).col};width:14px;height:14px"></span><span>${esc((HEROES[r.h]||HEROES.nova).name)}${r.r?' '+ico('skull'):''}${r.d?' '+ico('sun'):''}${r.heat?' '+ico('heat')+r.heat:''}${r.o&&OMEN[r.o]?' '+ico(OMEN[r.o].i):''}${r.q?' '+ico('next'):''}</span><span>${T('lv {0}',r.lv)} · ×${r.ch} · ${gd(r.g)}</span><span class="hr">${/^[a-z0-9,]+$/.test(r.rel||'')?relIcons(r.rel.split(',')):''} ${esc(SRCN[r.top]?T(SRCN[r.top]):'')}</span></div>`).join('');
  openSheet('Trophies',`${sk}${hist?`<div class="sect">${T('Recent runs')}</div><div class="hist">${hist}</div>`:''}<div class="sect">${T('Trophies')} · ${n}/${ACH.length}</div>${rows}`);
  document.querySelectorAll('#shB .skin').forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(!G.skins[k]){sfx('deny');toast(skinHow(k),1800,true);return}G.skin=k;save();sfx('pick');openTrophies()});
}

/* ---------- missions ---------- */
function mStat(m){const t=MT.find(x=>x.k===m.k);return t}
function mProg(m){const t=mStat(m);if(!t)return 0;return t.stat?(G.tot[t.stat]||0)-m.base:(m.p||0)}
function newMission(exclude){const ks=MT.filter(t=>!exclude.includes(t.k));const t=pick(ks);const tier=Math.min(t.n.length-1,(G.mdone/3|0)+ri(0,1));return{k:t.k,tier,n:t.n[tier],base:t.stat?(G.tot[t.stat]||0):0,p:0}}
function ensureMissions(){G.missions=(G.missions||[]).filter(m=>m&&mStat(m));while(G.missions.length<3)G.missions.push(newMission(G.missions.map(m=>m.k)))}
function mReward(m){return Math.round(60*Math.pow(m.tier+1,1.55))}
function mbest(k,v){for(const m of G.missions||[])if(m.k===k&&v>(m.p||0))m.p=v}
function checkMissions(){ensureMissions();return G.missions.filter(m=>mProg(m)>=m.n&&!m.told&&(m.told=1)).map(m=>mStat(m).t(m.n))}
/* the three mission rows (Missions sheet, and the 2.0 Today sheet) and their Claim buttons; reopen redraws the sheet they are on */
function misRows(){
  return G.missions.map((m,i)=>{
    const t=mStat(m),p=Math.min(m.n,mProg(m)),ok=p>=m.n;
    return`<div class="mrow"><div class="nm">${esc(t.t(m.n))}</div><div class="mbar"><i style="width:${(p/m.n*100).toFixed(1)}%"></i></div><div class="ft"><span>${fmt(p)} / ${fmt(m.n)}</span>${ok?`<button class="buy" data-i="${i}">${T('Claim')} ${ico('gold')} ${mReward(m)}</button>`:gd(mReward(m))}</div></div>`
  }).join('')
}
function wireMis(reopen){
  document.querySelectorAll('#shB .buy[data-i]').forEach(b=>b.onclick=()=>{
    const i=+b.dataset.i,m=G.missions[i];
    if(mProg(m)<m.n)return;
    G.gold+=mReward(m);
    G.mdone++;
    G.missions.splice(i,1);
    G.missions.push(newMission(G.missions.map(x=>x.k).concat(m.k)));
    save();
    sfx('reward');
    reopen()
  });
}
function openMissions(){
  ensureMissions();
  openSheet('Missions',`<div class="ovS" style="text-align:left;margin-top:0">${T('Complete missions for gold. New ones get harder and pay more.')}</div>${misRows()}<div class="ovS">${T('Missions completed: {0}',G.mdone)}</div>`);
  wireMis(openMissions);
}

/* ---------- retention: streak, next goals, sharing, reminders, rating ---------- */
const SITE='https://alih552.github.io/flickstorm/';
const IOSDEV=(()=>{try{return /iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}catch(e){return false}})();
/* public web copy (the one on the site): it points players at the store apps. IOS_LIVE: set true once the App Store version is out. */
/* the dev copies (the tunnel test copy, this PC, file: pages, ?dev=1) keep the old footer; every other host is the public copy, so portals that host the files show the version line, not a dead dev link */
function devHost(h,p,q){return p==='file:'||/(^|\.)trycloudflare\.com$/.test(h)||h==='localhost'||h==='127.0.0.1'||h==='[::1]'||/^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(h)||/[?&]dev=1/.test(q)}
const PUB=!NAT&&!DESK&&(!devHost(location.hostname,location.protocol,location.search)||/[?&]pub=1/.test(location.search)),IOS_LIVE=true;
function storeUrl(src){const ua=navigator.userAgent||'';if(/Android/i.test(ua))return'https://play.google.com/store/apps/details?id=com.flickstorm.game&referrer='+encodeURIComponent('utm_source=webgame&utm_medium='+src);if(IOS_LIVE&&/iP(hone|od|ad)/.test(ua))return'https://apps.apple.com/app/id6847053475';return SITE+'?from='+src}
function getApp(id,src){return'<a id="'+id+'" href="'+storeUrl(src)+'" target="_blank" rel="noopener">'+T('Get the free app')+'</a>'}
const STRK_MS={3:1.5,7:2,14:2.5,30:3,60:3,100:4};
const dayGap=k=>{if(!k)return 99;const p=String(k).split('-').map(Number);if(p.length!==3||p.some(isNaN))return 99;const a=new Date(p[0],p[1]-1,p[2]),n=new Date();n.setHours(0,0,0,0);return Math.round((n-a)/864e5)};
/* the Daily Cache streak forgives one missed day, at most once every five days of streak */
function streakNext(){const d=G.daily;if(!d||!d.streak)return{s:1};const gp=dayGap(d.last),s=d.streak|0;if(gp<0)return{s:Math.max(1,s)};/* the date went back (a flight west, a clock set right): keep the streak, no step up */if(gp===1)return{s:Math.min(999,s+1)};if(gp===2&&s>=2&&s-(d.fz||-9)>=5)return{s:Math.min(999,s+1),saved:1};return{s:1}}
const HGOAL={ember:g=>[g.best,10],volt:g=>[g.bestChain,30],titan:g=>[Math.min(g.best,21),21],rico:g=>[g.tot.bounces|0,1500],sage:g=>[g.tot.relics|0,5],jinx:g=>[g.tot.chests|0,12]};
/* what to aim for next: things that are ready first, then the goals closest to done */
function nextGoals(skipRift){const out=[],meta=(G.tot.ends|0)>0||G.best>0;if(!meta)return out;
  const pr=[];ensureMissions();
  const rdyM=G.missions.filter(m=>mProg(m)>=m.n);if(rdyM.length)out.push({k:'mis',ic:'check',t:rdyM.length>1?TN('{n} mission rewards ready',rdyM.length):T('Mission reward ready'),s:mStat(rdyM[0]).t(rdyM[0].n),rdy:1});
  for(const m of G.missions){const p=mProg(m);if(p<m.n)pr.push({k:'mis',ic:'check',t:mStat(m).t(m.n),s:fmt(Math.max(0,p))+' / '+fmt(m.n)+' · '+T('{0} gold',mReward(m)),p:Math.max(0,p)/m.n})}
  const hr=Object.keys(HEROES).filter(id=>!G.heroes[id]);const free=hr.filter(id=>HEROES[id].ach(G));
  if(free.length)out.push({k:'hero',ic:'star',t:T('New hero ready: {0}',HEROES[free[0]].name),s:T('Unlock free in Heroes'),rdy:1});
  if(dailyReady()){const sn=streakNext();out.push({k:'cache',ic:'gift',t:T('Daily Cache is ready'),s:sn.s>1?T('Day {0} streak',sn.s)+(STRK_MS[sn.s]?' · '+T('milestone reward'):''):T('Free, once a day'),rdy:1})}
  const d=dailySpec();if(!skipRift&&!(G.dailyBest||{})[d.key]&&G.dtry!==d.key)out.push({k:'rift',ic:'sun',t:'Daily Rift · '+HEROES[d.hero].name,s:T('One counted run today · it pays bonus gold'),rdy:1});
  const fs=forgeStored();if(G.forge.lvl&&fs>=forgeRate(G.forge.lvl)*5)out.push({k:'forge',ic:'forge',t:T('Star Forge'),s:T('{0} gold waiting',fmt(fs)),rdy:1});
  if(!free.length){let b=null;for(const id of hr){const f=HGOAL[id];if(!f)continue;const v=f(G),p=Math.min(.999,v[0]/v[1]);if(!b||p>b.p)b={k:'hero',ic:'star',t:T('Unlock {0}: {1}',HEROES[id].name,T(HEROES[id].unlock).toLowerCase()),s:fmt(Math.min(v[0],v[1]))+' / '+fmt(v[1]),p}}if(b)pr.push(b)}
  const open=WS.filter(w=>(G.ws[w.id]||0)<w.max);if(open.length&&!open.some(w=>wsCost(w,G.ws[w.id]||0)<=G.gold)){const w=open.slice().sort((a,b)=>wsCost(a,G.ws[a.id]||0)-wsCost(b,G.ws[b.id]||0))[0],c=wsCost(w,G.ws[w.id]||0);pr.push({k:'ws',ic:'gold',t:T('Workshop: {0}',T(w.name)),s:T('{0} more gold',fmt(c-G.gold)),p:Math.min(.999,G.gold/c)})}
  if(G.best<10)pr.push({k:'play',ic:'skull',t:T('Reach wave 10 and beat the first boss'),s:T('Best wave {0} / {1}',G.best,10),p:G.best/10});
  depthGoals(pr);return depthOrder(out,pr)}
let NXL=[];
function nextUpHtml(n,skipRift){NXL=nextGoals(skipRift).slice(0,n);if(!NXL.length)return'';return'<div class="nx"><div class="sect">'+T('Next up')+'</div>'+NXL.map((x,i)=>'<button class="nxr'+(x.rdy?' rdy':'')+'" id="nx'+i+'_'+x.k+'"><span class="ic">'+ico(x.ic)+'</span><span class="tx"><b>'+esc(x.t)+'</b><span>'+esc(x.s)+'</span>'+(x.rdy?'':'<span class="mbar"><i style="width:'+(x.p*100).toFixed(1)+'%"></i></span>')+'</span>'+(x.k==='play'||x.k==='win'?'':'<span class="go">'+ico('arrowR')+'</span>')+'</button>').join('')+'</div>'}
function goalAct(k,over){const home=()=>{if(over){closeOv();showHome()}};sfx('ui');
  if(k==='tbw')openModes();else if(k==='cache'){home();openDaily()}else if(k==='rift'){home();startDaily()}else if(k==='mis'){home();openMissions()}else if(k==='hero'){home();openHeroes()}else if(k==='ws'){home();openWorkshop()}else if(k==='forge'){home();openForge()}else if(k==='tro'){home();openTrophies()}else if(k==='heat'){home();openHeat()}else if(k==='mark'||k==='deep'||k==='rush'){home();openRecords()}}
function wireNextUp(over){document.querySelectorAll(over?'#ovc .nxr':'#home .nxr,#home .goal').forEach(b=>{const k=b.dataset.k||(b.id||'').split('_')[1];if(k==='play'||k==='win'){b.disabled=true;return}b.onclick=()=>{if(over&&!ovReady())return;unlockAudio();goalAct(k,over)}})}
/* one line on the home screen: the goal closest to done */
function goalLine(){const x=nextGoals(true).filter(q=>!q.rdy&&q.k!=='ws')[0];if(!x)return'';return'<button class="goal" id="gl0_'+x.k+'"><b>'+T('Next goal')+'</b> '+esc(x.t)+' <i>'+esc(x.s.split(' · ')[0])+'</i></button>'}
/* Run Strip (1.2.52): the run wave by wave, from R.ws plus a cross where the run fell */
function stripMarks(){const s=String(R.ws||'')+(R.hp<=0?'x':'');return s.length>RS_SHOW?{cut:s.length-RS_SHOW,s:s.slice(-RS_SHOW)}:{cut:0,s}}
function stripHtml(){const m=stripMarks();if(m.s.length<2)return'';const nm={c:T('clean wave'),h:T('one heart lost'),H:T('two or more hearts lost'),B:T('boss down'),x:T('fell here')};
  return'<div class="runst" aria-label="'+esc(T('Your run, wave by wave'))+'"><div class="rsT">'+T('Your run, wave by wave')+'</div><div class="rsR">'+(m.cut?'<i class="rsN">+'+m.cut+'</i>':'')+[...m.s].map((k,i)=>'<i class="rs rs'+k+'" title="'+T('Wave {0}',m.cut+i+1)+': '+nm[k]+'"></i>').join('')+'</div></div>'}
function stripTxt(){const m=stripMarks();if(m.s.length<2)return'';const ch={c:'\u2588',h:'\u2593',H:'\u2591',B:'\u25c6',x:'\u2715'};let o=m.cut?'\u2026':'';[...m.s].forEach((k,i)=>{if(i&&i%10===0)o+=' ';o+=ch[k]});return o}
function shareRun(get){/* get 1: only hand back the text and the link (card916.js) */const h=(HEROES[R.hero]||HEROES.nova).name,sc=runScore();let url=SITE,head='Flickstorm';
  if(R.daily){const p=String(R.daily).split('-'),iso=p[0]+'-'+String(p[1]).padStart(2,'0')+'-'+String(p[2]).padStart(2,'0');head='Flickstorm Daily Rift '+iso;url=SITE+'?rift='+iso+'&h='+encodeURIComponent(h)+'&w='+R.wave+'&s='+sc}
  const tn=titleName(),nb=(R.badges||[]).length,tw=R.daily?riftName({mod:R.dmod,mod2:R.dmod2}):'';
  let body=head+(R.prac?' '+T('(practice)'):'')+'\n'+TN('{0} · wave {1} · chain ×{2} · {3} points',sc,h+(tn?' ('+tn+')':'')+(tw?' · '+tw:'')+(R.heat?' · Heat '+R.heat:''),R.wave,R.bestChain+(nb?' · '+TN('{n} badge|{n} badges',nb):''),sc.toLocaleString('en-US'))+(stripTxt()?'\n'+stripTxt():'')+'\n'+T('Can you beat it?');
  if(climbRun()&&R.climb){/* a Climb shares its height and sends nothing (cycle 85 review) */const bc=T('Floor {0} · {1}',R.climb.n,T((BIOMES[R.climb.land]||BIOMES[0]).name));const cb='Flickstorm · '+T('The Climb')+'\n'+h+(R.heat?' · Heat '+R.heat:'')+' · '+T('{0} m',R.climb.m)+' · '+bc+'\n'+T('Can you beat it?');body=cb}
  else if(get!==1)tel('share',{mode:R.rush?'rush':R.daily?'daily':'normal',wave:R.wave});
  if(get===1)return{body,url};
  const copy=()=>{const all=body+'\n'+url;try{navigator.clipboard.writeText(all).then(()=>toast(ico('check')+' '+T('Copied. Paste it anywhere.'),2000,true),()=>askText(T('Share'),T('Copy this text:'),all,T('Copy')))}catch(e){askText(T('Share'),T('Copy this text:'),all,T('Copy'))}};
  if(NAT){nat('Share','share',{title:'Flickstorm',text:body,url,dialogTitle:T('Share your run')}).catch(e=>{if(!/cancel/i.test(String(e&&e.message||e)))copy()});return}
  try{if(navigator.share){navigator.share({title:'Flickstorm',text:body,url}).catch(()=>{});return}}catch(e){}
  copy()}
/* reminders: local notifications only, opt-in, at most four after the last session (next day, Star Forge full, day 3, day 7) */
const REM_IDS=[7101,7102,7103,7104];
function remAt(days){const now=new Date(),t=new Date(now.getFullYear(),now.getMonth(),now.getDate()+days,now.getHours(),now.getMinutes());const mins=t.getHours()*60+t.getMinutes(),cl=Math.max(600,Math.min(1230,mins));t.setHours(Math.floor(cl/60),cl%60,0,0);return t}
function remList(){const L=[],mk=(id,at,title,body)=>L.push({id,title,body,schedule:{at},smallIcon:'ic_stat_flick',iconColor:'#FFD23F',isExactNotification:false});
  const rift=d=>{const s=dailySpec(d);return T('{0} with {1}',HEROES[s.hero].name,riftName(s))};
  const t1=remAt(1),st=G.daily&&dayGap(G.daily.last)===0?G.daily.streak|0:0;
  mk(REM_IDS[0],t1,T('A new Daily Rift is open'),st>=1?T('Today: {0}. Day {1} of your streak is waiting.',rift(t1),st+1):T('Today: {0}. Your Daily Cache is ready too.',rift(t1)));
  if(G.forge.lvl>0){let f=new Date((G.forge.t<=Date.now()?G.forge.t:Date.now())+36e6);if(f.getHours()>=22)f=new Date(f.getFullYear(),f.getMonth(),f.getDate()+1,9,0);else if(f.getHours()<9)f.setHours(9,0,0,0);
    if(f-Date.now()>54e5&&Math.abs(f-t1)>72e5)mk(REM_IDS[1],f,T('Star Forge is full'),T('{0} gold is ready to collect.',fmt(forgeRate(G.forge.lvl)*10)))}
  const t3=remAt(3);mk(REM_IDS[2],t3,T('The Rift has changed'),T('Today: {0}. Your comet is ready.',rift(t3)));
  const t7=remAt(7);mk(REM_IDS[3],t7,'Flickstorm',T('A week of new Rifts has gone by. Today: {0}.',rift(t7)));
  return L}
let remBusy=false,remAgain=false;
function remSync(){if(!NAT)return;if(remBusy){remAgain=true;return}remBusy=true;const done=()=>{remBusy=false;if(remAgain){remAgain=false;remSync()}};
  nat('LocalNotifications','cancel',{notifications:REM_IDS.map(id=>({id}))}).catch(()=>{}).then(()=>{if(!G.set.remind)return;let L=[];try{L=remList()}catch(e){telErr('remList: '+(e&&e.message||e))}if(L.length)return nat('LocalNotifications','schedule',{notifications:L})}).catch(()=>{}).then(done)}
function remEnable(cb){nat('LocalNotifications','requestPermissions').then(r=>{const ok=!!r&&r.display==='granted';G.set.remind=ok?1:0;save();tel('remind',{on:ok?1:0});if(ok){remSync();toast(ico('check')+' '+T('Reminder on. One a day at most.'),2400,true)}else tell(T('Reminders are off'),T('Notifications are blocked for Flickstorm in your device settings.'));if(cb)cb()}).catch(()=>{G.set.remind=0;save();if(cb)cb()})}
function remOffer(){if(!NAT||G.hints.rem||G.set.remind)return;G.hints.rem=1;save();tel('remind_offer',{});ask(T('Get a reminder tomorrow?'),T('One notification when your next Daily Cache and a new Daily Rift are ready. You can switch it off in Settings.'),T('Remind me'),T('No thanks'),()=>remEnable(()=>{if(state==='home')renderHome2()}))}
/* store rating: the system's own prompt, after a good moment, once per version, never before a few runs */
function maybeRate(why){if(!NAT||!why)return;const r=G.rate||(G.rate={});if(r.v===VERSION||(r.n|0)>=3||(G.tot.ends|0)<5)return;r.v=VERSION;r.n=(r.n|0)+1;r.t=Date.now();save();tel('rate_prompt',{why});setTimeout(()=>{if(state==='over')nat('AppReview','requestReview').catch(()=>{})},1600)}
function remInit(){if(!NAT)return;/* reminders follow the device permission; a tap on one is counted */
  if(G.set&&G.set.remind)nat('LocalNotifications','checkPermissions').then(r=>{if(!r||r.display!=='granted'){G.set.remind=0;save()}remSync()}).catch(()=>{});
  try{const C=window.Capacitor,P=C.Plugins&&C.Plugins.LocalNotifications,cb=e=>{try{tel('notif_open',{id:e&&e.notification&&e.notification.id|0})}catch(x){}};if(P&&P.addListener)P.addListener('localNotificationActionPerformed',cb);else if(C.addListener)C.addListener('LocalNotifications','localNotificationActionPerformed',cb)}catch(e){}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)remSync()})}

/* ---------- updates ---------- */
/* ---------- update log ---------- */
/* how many log entries are newer than the one the player last opened (a player from before the log sees the newest one) */
function newsUnseen(){const m=(G.tot.ends|0)>0||G.best>0,s=G.hints.logv;if(!m)return 0;if(!s)return 1;const i=UPDLOG.findIndex(e=>e.v===s);return i<0?1:i}
/* "16 hours ago", "2 days ago" in the player's language (Intl), or the plain date where Intl lacks it */
function agoTxt(iso){const t=Date.parse(iso);if(!t)return'';const s=Math.max(0,(Date.now()-t)/1000);if(s<60)return T('just now');
  const D=86400,u=s<3600?['minute',s/60]:s<D?['hour',s/3600]:s<14*D?['day',s/D]:s<60*D?['week',s/(7*D)]:s<365*D?['month',s/(30*D)]:['year',s/(365*D)];
  try{return new Intl.RelativeTimeFormat(LTAG[LANG]||'en',{numeric:'always'}).format(-Math.floor(u[1]),u[0])}catch(e){return dayTxt(iso)}}
function dayTxt(iso){const t=Date.parse(iso);if(!t)return'';try{return new Date(t).toLocaleDateString(LTAG[LANG]||'en',{day:'numeric',month:'short',year:'numeric'})}catch(e){return new Date(t).toISOString().slice(0,10)}}
function openNews(){
  const fresh=newsUnseen(),one=(e,i)=>'<div class="ule'+(i===0?' top':'')+'"><div class="ulh"><span class="ulv">'+esc(e.v)+'</span>'+(i<fresh?'<span class="ulnew">'+T('NEW##update log')+'</span>':'')+'<span class="ula" title="'+esc(dayTxt(e.at))+'">'+esc(agoTxt(e.at))+'</span></div>'
    +'<div class="ult">'+esc(T(e.t))+'</div><ul>'+e.b.map(b=>'<li>'+esc(T(b))+'</li>').join('')+'</ul><div class="uld">'+esc(dayTxt(e.at))+'</div></div>';
  const top=UPDLOG.slice(0,6),old=UPDLOG.slice(6);
  openSheet('Update log','<div class="ulog"><p class="ulsub">'+T('You have version {0}. Flickstorm gets new updates often: here is what changed and when.',esc(VERSION))+'</p>'
    +top.map(one).join('')+(old.length?'<details class="ulold"><summary>'+T('Earlier updates ({0})',old.length)+'</summary>'+old.map((e,i)=>one(e,i+6)).join('')+'</details>':'')+'</div>');
  if(G.hints.logv!==UPDLOG[0].v){G.hints.logv=UPDLOG[0].v;save()}
  tel('news_open',{fresh});
}
function checkUpdate(){if(DESK||NAT||location.protocol==='file:')return;try{fetch('index.html?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>{const m=/game\.js\?v=(\d+)/.exec(t||'');if(m&&+m[1]>BUILD){try{if(sessionStorage.fsUpd===m[1])return;sessionStorage.fsUpd=m[1]}catch(e){}if(state==='play'||state==='cards'||state==='pause'||state==='over'){updatePending=true}else{save();location.reload()}}}).catch(()=>{})}catch(e){}}

/* ---------- boot ---------- */
document.addEventListener('touchend',unlockAudio,{passive:true});document.addEventListener('click',unlockAudio);cv.addEventListener('pointerup',unlockAudio);
load();LOADED=true;setLang();
/* phone app: the copy kept in the app's preferences is restored when the web view's storage came back empty or unreadable, or when it is the newer one
   (the app was killed before the web view wrote its last save to disk). Nothing is written over it until it has answered (natHold): with no good save here
   that copy may be the only one, so the hold stays for as long as it takes and a failed read is tried again; with a good save here it ends after 12 s */
if(NAT){let has=false,n=0;try{has=!!localStorage.getItem(SKEY)&&!SBROKE}catch(e){}const g0={tot:{time:saveTime(G)},sn:G.sn|0};/* as loaded, before the boot's own saves */natHold=true;const go=()=>{if(!natHold)return;natHold=false;if(natJ)natSave(natJ)},fail=()=>{if(has)go();else if(++n<40&&natHold)setTimeout(ask,Math.min(15000,500*n))};if(has)setTimeout(go,12000);
  function ask(){nat('Preferences','get',{key:SKEY}).then(r=>{const s=okSave(r&&r.value);if(!natHold)return;if(!s||(has?!newerSave(s,g0):newerSave(g0,s)||saveTime(s)<saveTime(G)))return go();try{if(sessionStorage.fsNatR)return go();sessionStorage.fsNatR='1'}catch(e){return go()}
    try{localStorage.setItem(SKEY,r.value)}catch(e){return go()}LOADED=false;natJ='';location.reload()}).catch(fail)}ask();
  /* Android back button: close what is open, pause a run, otherwise leave the app in the background */
  {const onBack=()=>{if(state==='cards'&&$('dlg').hidden&&$('sheet').hidden)return;if(!backAction())nat('App','minimizeApp').catch(()=>{})};try{const C=window.Capacitor,A=C.Plugins&&C.Plugins.App;if(A&&A.addListener)A.addListener('backButton',onBack);else if(C.addListener)C.addListener('App','backButton',onBack)}catch(e){}}}
if(G.rushPay){G.gold+=G.rushPay;delete G.rushPay;save()}ensureMissions();applyGfx();
if(G.run&&!runOk(G.run))G.run=null;
showHome();remInit();
/* web: a link ending in ?rift=1 offers today's Daily Rift straight away */
if(!NAT&&!DESK&&/[?&]rift=/.test(location.search)){try{history.replaceState(null,'',location.pathname)}catch(e){}const d=dailySpec();tel('rift_link',{});ask('Daily Rift',T('Everyone gets the same run today: <b>{0}</b> with {1}. How far can you get?',HEROES[d.hero].name,esc(riftName(d)))+(G.run?'<br>'+T('Your saved run will be lost.'):''),T('Start'),T('Not now'),()=>{G.run=null;newRun(d.hero,null,d)})}
if(!G.hints.intro||!G.hints.new46){G.hints.intro=1;G.hints.new46=1;save()}
if(FSD){for(const a of ACH)if(G.ach[a.id])steamAch(a.id);try{FSD.onFullscreenChange(()=>{if(state==='home'&&!$('sheet').hidden&&$('sheet').dataset.k==='Settings')openSettings()})}catch(e){}}
requestAnimationFrame(frame);
setTimeout(checkUpdate,1500);
try{if(!DESK&&!NAT&&'serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
setInterval(()=>{if(state==='home'&&$('sheet').hidden&&$('dlg').hidden&&!document.querySelector('#home .padf'))renderHome2()},30000);

/* ---------- touch feel: light haptic ticks for flicks, kills and presses (touch devices, when Vibration is on) ---------- */
(function(){if(!COARSE)return;const W=window,pre=(n,fn)=>{const f=W[n];if(typeof f!=='function')return;W[n]=function(){try{fn.apply(this,arguments)}catch(e){}return f.apply(this,arguments)}};
  let kt=0;pre('sfx',n=>{if(n==='deny'||n==='empty')hapticN('WARNING');else if(n==='levelup'||n==='buy'||n==='chest')haptic(26);else if(n==='reward'||n==='legend')haptic(45)});pre('killEnemy',()=>{const t=performance.now();if(t-kt>120){kt=t;haptic(8)}});pre('pickCard',()=>haptic(24));pre('pickDoor',()=>haptic(24));pre('waveCleared',()=>haptic(30));
  document.addEventListener('pointerdown',e=>{const b=e.target&&e.target.closest&&e.target.closest('button,.chip');if(b&&!b.disabled&&state!=='play')haptic(8)},true)})();

/* ---------- play statistics hooks: the game's own functions are wrapped here, nothing inside them changes ---------- */
(function(){if(!telAvail())return;
  const W=window,wrap=(n,before,after)=>{const f=W[n];if(typeof f!=='function')return;W[n]=function(){let c;try{c=before?before.apply(this,arguments):1}catch(e){}const r=f.apply(this,arguments);try{if(after&&c)after.call(this,c,arguments,r)}catch(e){}return r}};
  const mode=()=>R.rush?'rush':R.daily?'daily':'normal';
  /* 2.0 (PLAN-2.0 F10): a Climb sends nothing (every run event below is suppressed, not relabelled); tap and screen events pass
     only for the ids of 1.2.60 (new buttons and sheets send nothing until the owner says yes); first_input is unchanged */
  const climb=()=>!!R&&/climb$/.test(R.mode||''),rt=(n,o)=>{if(!climb())tel(n,o)};
  const TAP_OK=new Set('a2hs bCont bDaily bMis bNews bSet dNo dYes bHeroes bHow bPlay bProf bQuit bRift bRush bUpg bVer bgWalk cBan cReroll cSkip chOk dGo dOk fCol fUp goAgain goHome goShare goWs hMinus hPlus hRec hRules mEnd mGo mHome mMus mRes mSnd mWs menuBtn myOk noSaveA oBack oNone oPre oQuick pHer pRec pTro sExp sFull sHow sImp sNews sPriv sRate sRemOff sRemOn sReset sWin stormBtn uForge uWs vCash vEnd getAppH getAppO'.split(' ')),TAP_RE=/^(gl0_|nx\d+_)/;
  const SCR_OK=new Set(['Workshop','Upgrades','Update log','Trophies','Star Forge','Settings','Profile','Missions','How to play','Heroes','Records','Heat rules']);
  const once=k=>{if(climb())return;G.tf=G.tf||{};if(G.tf[k])return;G.tf[k]=1;tel('first',{step:k,sec:Math.round((Date.now()-(G.t0||Date.now()))/1000),runs:G.tot.runs|0});save()};
  const cards=()=>Object.keys(R.cards||{}).map(k=>{const c=R.cards[k];return k+(c&&typeof c==='object'?(c.n|0):(c|0))}).join(',').slice(0,300);
  wrap('newRun',null,(c,a)=>{TEL.run={t:Date.now()};if(a[1])rt('run_resume',{hero:R.hero,wave:R.wave|0,mode:mode()});else{rt('run_start',{hero:R.hero,heat:R.heat|0,mode:mode()});once('run');if((G.tot.runs|0)>=1)once('run2')}});
  wrap('startWave',null,()=>{TEL.wv={t:Date.now(),hp:R.hp,k:R.kills,f:TEL.fc}});
  wrap('waveCleared',null,()=>{const v=TEL.wv||{t:Date.now(),hp:R.hp,k:R.kills,f:TEL.fc},s=Math.max(1,(Date.now()-v.t)/1000);rt('wave_end',{wave:WV.w,boss:WV.boss?1:0,ev:WV.ev||(/^tr_/.test(WV.sp||'')?'':WV.sp)||'',mode:mode(),dur:Math.round(s),hp:R.hp,maxhp:S.maxHp,lost:Math.max(0,v.hp-R.hp),kills:R.kills-v.k,chain:R.bestChain,lvl:R.level,gold:R.gold,fps:Math.round((TEL.fc-v.f)/s)});once('wave')});
  wrap('flick',()=>{once('flick');return 1},null);
  wrap('killEnemy',()=>{once('kill');return 1},null);
  wrap('pickCard',o=>{rt('card_pick',{id:o.id,t:o.t|0,wave:R.wave,lvl:R.level});once('card');return 1},null);
  wrap('pickDoor',d=>{rt('door_pick',{k:d.k||'',ev:d.ev||'',rew:d.rew||'',wave:R.wave,dare:d.dare?1:0,ds:R.dare|0});return 1},null);
  wrap('buyDeal',d=>({g:R.gold,id:d.id}),c=>{if(R.gold<c.g||mBought.has(c.id))rt('deal_buy',{id:c.id,wave:R.wave,cost:c.g-R.gold})});
  wrap('showChest',null,()=>rt('chest',{wave:R.wave}));
  wrap('bossDeath',null,(c,a)=>rt('boss_kill',{wave:R.wave,boss:(a[0]&&(a[0].name||a[0].type))||'',mode:mode()}));
  wrap('gameOver',()=>state!=='over',()=>{rt('run_end',{result:R.hp<=0?'death':R.won?'win':'quit',wave:R.wave,lvl:R.level,hero:R.hero,heat:R.heat|0,mode:mode(),dur:Math.round(R.time||0),kills:R.kills,chain:R.bestChain,bosses:R.bosses,gold:R.gold,cause:R.hp<=0?(R.lastHit||''):'',score:runScore(),cards:cards(),hurt:JSON.stringify(HURTLOG).slice(0,200)});if(R.hp<=0)once('death');telFlush(false)});
  wrap('showVictory',null,()=>rt('run_win',{hero:R.hero,heat:R.heat|0,dur:Math.round(R.time||0),cards:cards()}));
  wrap('showRushWin',null,()=>rt('rush_win',{hero:R.hero,dur:Math.round(R.rt||R.time||0)}));
  wrap('leaveRun',()=>{rt('run_leave',{wave:R?R.wave|0:0,state:state});return 1},null);
  wrap('openSheet',null,(c,a)=>{if(SCR_OK.has(String(a[0]||'')))tel('screen',{name:String(a[0]||'').slice(0,24)})});
  document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button[id],a[id]');if(b&&b.id&&b.id!=='shX'&&!climb()&&(TAP_OK.has(b.id)||TAP_RE.test(b.id)))tel('tap',{id:b.id,state:state})},true);
  telInit();G.ns=(G.ns|0)+1;/* bot-proof visitor counting (SPRINT funnel 3): automation, iframe, pointer kind, tab visibility and blocked saving on app_open, and one first_input per session on the first tap or key. Game state only, no new personal data. */
  let fIn=0;const fI=e=>{if(fIn)return;fIn=1;document.removeEventListener('pointerdown',fI,true);document.removeEventListener('keydown',fI,true);tel('first_input',{sec:Math.round(performance.now()/100)/10,kind:e.type==='keydown'?'key':(e.pointerType||'pointer'),state:state})};document.addEventListener('pointerdown',fI,true);document.addEventListener('keydown',fI,true);
  let inFr=0;try{inFr=window.top!==window?1:0}catch(e){inFr=1}
  tel('app_open',{first:G.ns===1?1:0,saved:G.run?1:0,gold:G.gold|0,heroes:Object.keys(G.heroes||{}).length,wd:navigator.webdriver?1:0,fr:inFr,ptr:matchMedia('(pointer:fine)').matches?'fine':'coarse',vis:document.visibilityState==='visible'?'visible':'hidden',ns:NOSAVE?1:0});save()})();
