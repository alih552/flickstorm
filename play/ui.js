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
  if(force||hk!==hudKey){hudKey=hk;let h='';const hn=S.maxHp+(R.aegis?1:0),he=$('hearts');/* one row always: smaller hearts from 7, a counter from 9 */if(hn>8)h=`<span class="ht${R.hp>0?'':' e'}">${ico('heart')}</span><span class="hn">${R.hp}<i>/${S.maxHp}</i></span>`;else for(let i=0;i<S.maxHp;i++)h+=`<span class="ht${i<R.hp?'':' e'}">${ico('heart')}</span>`;if(R.aegis)h+='<span class="ht sh">'+ico('shield')+'</span>';he.classList.toggle('h7',hn>6&&hn<=8);he.innerHTML=h}
  const wt=$('waveT');const boss=WV&&WV.boss;const ev=WV&&WV.ev&&WV.phase==='fight'?EVT[WV.ev]:null;const rwI=WV&&WV.phase==='fight'?[WV.rew,WV.rew2].filter(Boolean).map(id=>ico(DOOR_REW[id].i)).join(''):'';
  const pre=(R.contract&&WV&&R.contract.w===R.wave&&WV.phase==='fight'?ico('contract')+' ':'')+(R.rush?ico('skull')+' ':'')+(R.daily?ico('sun')+' ':''),base=boss?'BOSS · W'+R.wave:'WAVE '+R.wave,evS=!boss&&ev?' · '+ev.n:'',rwS=!boss&&rwI?' · '+rwI:'',htS=!boss&&R.heat?' · '+ico('heat')+R.heat:'',label=pre+base+evS+rwS+htS;
  if(wt.dataset.l!==label){wt.dataset.l=label;wt.innerHTML=label;let fs=WIDE?19:14;const mn=WIDE?13:11.5;wt.style.fontSize='';while(wt.scrollWidth>wt.clientWidth&&fs>mn){fs-=.5;wt.style.fontSize=fs+'px'}if(wt.scrollWidth>wt.clientWidth&&evS)wt.innerHTML=pre+base+rwS+htS;if(wt.scrollWidth>wt.clientWidth&&rwS)wt.innerHTML=pre+base+htS}wt.className=boss?'boss':'';
  let f=0;if(WV){if(WV.boss){const b=WV.boss0;f=b?1-clamp(b.hp/b.maxHp,0,1):1}else{let alive=0;for(const e of E)if(!e.dead&&EN[e.type])alive+=EN[e.type].cost;f=WV.budget?clamp((WV.spent-alive)/WV.budget,0,1):1}if(WV.phase!=='fight')f=1}
  $('waveBar').firstChild.style.width=(f*100).toFixed(1)+'%';
  const gs=fmt(R.gold),gt=$('goldT');if(gt.dataset.v!==gs){gt.dataset.v=gs;gt.innerHTML=ico('gold')+' '+gs}
  $('xpbar').firstChild.style.width=(clamp(R.xp/R.xpNext,0,1)*100).toFixed(1)+'%';
  const ls='LV '+R.level;if($('lvT').textContent!==ls)$('lvT').textContent=ls;
  updSide();
}

/* ---------- overlays ---------- */
let ovAt=0;
let ovFT=0;
function openOv(html,again){$('stormBtn').hidden=true;try{callout=null;chainPop=null}catch(e){}stormKey='';const o=$('ov');clearTimeout(ovFT);$('ovF').hidden=true;document.body.classList.add('ovon');o.hidden=false;$('ovc').onclick=null;$('ovc').classList.toggle('noan',!!again);$('ovc').innerHTML=html;o.scrollTop=0;ovAt=performance.now()}
function closeOv(){const o=$('ov'),was=!o.hidden;o.hidden=true;$('ovc').innerHTML='';document.body.classList.remove('ovon');if(was){const f=$('ovF');f.hidden=false;clearTimeout(ovFT);ovFT=setTimeout(()=>{f.hidden=true},160)}}
const ovReady=()=>performance.now()-ovAt>380;
function on(id,fn){const el=$(id);if(el)el.onclick=e=>{if(!ovReady()&&!$('ov').hidden)return;unlockAudio();fn(e)}}

/* ---------- card offers ---------- */
function tierRoll(luck){const w=[60,28*(1+luck*.035),9*(1+luck*.06),2.2*(1+luck*.09)];let t=w[0]+w[1]+w[2]+w[3],v=rnd()*t;for(let i=0;i<4;i++){v-=w[i];if(v<=0)return i}return 0}
function eligible(id){const c=CARDS[id],cur=R.cards[id];
  if(R.banned&&R.banned[id])return false;
  if(R.rush&&(id==='mend'||id==='bumpking'))return false;
  if((id==='cap'||id==='pact')&&S.charges>=8)return false;
  if(c.haz&&(!HAZ.some(h=>h.k===c.haz)||!(R.dmod==='warp'||R.dmod==='lava'||R.wave>=40||R.wave%10<9)))return false;
  if(c.k==='h')return R.hp<S.maxHp;
  if(c.k==='m')return true;
  if(c.k==='s')return true;
  if(cur&&c.max&&cur.n>=c.max)return false;
  if(c.k==='f')return c.req.every(r=>lv(r)>=2);
  if(c.k==='c')return !cur;
  return true}
function rollCard(luck,noCurse,exclude){
  exclude=exclude||new Set();
  const newb=!(G.tot.ends|0)&&!(G.best>0)&&!R.rush&&!R.daily&&R.level<=2;if(newb)noCurse=true;
  const fus=Object.keys(CARDS).filter(id=>CARDS[id].k==='f'&&eligible(id)&&!exclude.has(id));
  if(fus.length&&rnd()<.55)return{id:pick(fus),t:3};
  const r=rnd();
  if(!noCurse&&r<.07){const cs=Object.keys(CARDS).filter(id=>CARDS[id].k==='c'&&eligible(id)&&!exclude.has(id));if(cs.length)return{id:pick(cs),t:-1}}
  if(!noCurse&&r>.93&&!exclude.has('mystery'))return{id:'mystery',t:2};
  const t=tierRoll(luck);
  let pool=Object.keys(CARDS).filter(id=>{const c=CARDS[id];if(exclude.has(id)||!eligible(id))return false;return c.k==='s'||c.k==='a'||c.k==='h'});
  if(newb){const ab=pool.filter(id=>CARDS[id].k==='a');if(ab.length)pool=ab}
  const it=wpick(pool,id=>{const c=CARDS[id];if(c.k==='h')return R.hp<=2?3:.8;if(c.k==='s')return 1;
    const own=lv(id)>0?1.6:1;return(c.r===2?(t>=2?1.2:.45):(t>=1?1.1:.75))*own});
  const c=CARDS[it];
  return{id:it,t:c.k==='s'?t:c.k==='h'?0:c.r};
}
function offer(n,luck,safe){const ex=new Set(),out=[];
  for(let i=0;i<n;i++){const o=rollCard(luck==null?S.luck:luck,!!safe,ex);ex.add(o.id);out.push(o)}
  return out}
function cardDesc(o){const c=CARDS[o.id];if(c.k==='s')return c.d(TM[o.t]);if(c.k==='a')return c.d(lv(o.id)+1);return c.d()}
function cardCls(o){const c=CARDS[o.id];if(c.k==='r')return 'rl';if(c.k==='c')return 'cu';if(c.k==='m')return 'my';return c.k==='s'||c.k==='h'?'ks':'ka'}
function rarLabel(o){const c=CARDS[o.id];if(c.k==='r')return 'Relic · lasts the whole run';if(c.k==='c')return 'Cursed · big upside';if(c.k==='m')return '??? · Mystery';if(c.k==='f')return 'Fusion';if(c.k==='h')return 'Heal';return c.k==='a'?'Ability':'Boost'}
function lvLabel(o){const c=CARDS[o.id];if(c.k!=='a')return c.k==='s'&&R.cards[o.id]?'OWNED ×'+R.cards[o.id].n:'';const l=lv(o.id);return l?`LV ${l} to ${l+1}`:'NEW'}
function fuseHint(id){if(CARDS[id].k!=="a")return"";const B=R.banned||{};for(const f in CARDS){const c=CARDS[f];if(c.k!=="f"||R.cards[f]||B[f]||!c.req.includes(id))continue;const other=c.req.find(x=>x!==id);if(!lv(other)||(B[other]&&lv(other)<2))continue;return`<div class="fh">${ico('constel')} Fuses with your ${esc(CARDS[other].n)} into ${esc(c.n)}</div>`}return""}
function cardHtml(o,i){const c=CARDS[o.id];return`<button class="card ${cardCls(o)}" data-i="${i}" style="animation-delay:${i*.07}s"><div class="ic">${ico(c.i)}</div><div class="tx"><div class="ra">${rarLabel(o)}</div><div class="nm">${esc(c.n)}</div><div class="ds">${esc(cardDesc(o))}</div>${fuseHint(o.id)}</div><div class="lv">${lvLabel(o)}</div><kbd class="key">${i+1}</kbd></button>`}

let curOffer=null;
function openPending(){
  if(R.pendRelic){R.pendRelic=0;showRelics();return}
  if(R.pendBoon){const b=R.pendBoon;R.pendBoon=0;showCards(b);return}
  if(R.pendMys>0){R.pendMys--;state='cards';revealMystery(R.wave<=1&&R.hero==='jinx'&&R.kills===0);return}
  if(R.pendLv>0){showCards();return}
  if(R.pendChest>0){showChest();return}
  if(R.pendShop){R.pendShop=0;showMerchant();return}
  resumePlay();
}
function hpTag(){return R&&S?` <span class="hpt">${ico('heart')} ${Math.max(0,R.hp)}/${S.maxHp}</span>`:''}
function resumePlay(){closeOv();stormKey='';if(hero)hero.buf=null;if(hasPend()){openPending();return}state='play';ts=.15;if(hero)hero.inv=Math.max(hero.inv,.35);mus('setMode',WV&&WV.phase==='fight'?(WV.boss?'boss':'battle'):'shop');updHUD(true);stormUI()}
let curBoon=false;
function showCards(boon){
  curBoon=boon||false;state='cards';if(boon===1&&!R.boonOffer){R.boonOffer=offer(3,S.luck+35,true).map(o=>CARDS[o.id].k==='s'&&o.t<1?{id:o.id,t:1}:o);if(G.run&&G.run.pendBoon===1){G.run.boonOffer=R.boonOffer;G.run.rerolls=R.rerolls;G.run.banishes=R.banishes;G.run.banned=JSON.parse(JSON.stringify(R.banned||{}));save()}}curOffer=boon===1?R.boonOffer:boon?offer(3,S.luck+35,true).map(o=>CARDS[o.id].k==='s'&&o.t<1?{id:o.id,t:1}:o):offer(3);sfx('card');
  const lvTo=R.level-R.pendLv+1,rd=R.rush&&!boon;
  openOv(`<div class="ovT">${boon===2?'BONUS CARD':boon?'OPENING DRAFT':rd?(R.bosses?'BOSS REWARD':'RUSH DRAFT'):'LEVEL UP'}</div><div class="ovS">${boon===2?'Your reward for taking the dangerous path':boon?'Pick a card to shape this run':rd?`${R.bosses?'Pick a card':'Build your deck, then fight all four bosses'}${R.pendLv>1?` · ${R.pendLv-1} more after this`:''}`:`Level ${lvTo} · pick one${R.pendLv>1?` · ${R.pendLv-1} more after this`:''}`}${hpTag()}</div><div class="cards">${curOffer.map(cardHtml).join('')}</div>
  <div class="ovB"><button class="btn" id="cReroll" ${R.rerolls>0?'':'hidden'}>${ico('reroll')} Reroll <kbd>R</kbd><small>${R.rerolls} left</small></button><button class="btn ghost" id="cBan" ${(R.banishes|0)>0?'':'hidden'}><span id="cBanL">${ico('banish')} Banish</span> <kbd>B</kbd><small>${R.banishes|0} left</small></button><button class="btn ghost" id="cSkip" ${boon?'hidden':''}>Skip <kbd>S</kbd><small>+${Math.round((8+R.wave*2)*S.gold)} gold</small></button></div>`);
  let banMode=false;
  document.querySelectorAll('#ovc .card').forEach(b=>b.onclick=()=>{if(!ovReady())return;const o=curOffer[+b.dataset.i];if(banMode){if(CARDS[o.id].k==='m'){sfx('deny');return}R.banned=R.banned||{};R.banned[o.id]=1;R.banishes=(R.banishes|0)-1;sfx('shieldBreak');toast(ico('banish')+' <b>'+esc(CARDS[o.id].n)+'</b> banished for this run',1600,true);R.boonOffer=null;showCards(curBoon);return}pickCard(o)});
  const ovs0=document.querySelector('#ovc .ovS'),sub0=ovs0?ovs0.textContent:'';
  on('cBan',()=>{if((R.banishes|0)<=0)return;banMode=!banMode;sfx('ui');if(ovs0)ovs0.textContent=banMode?TAPC+' a card to banish it for the rest of this run':sub0;const bb=$('cBan');if(bb){bb.classList.toggle('red',banMode);$('cBanL').innerHTML=banMode?'Cancel':ico('banish')+' Banish'}document.querySelectorAll('#ovc .card').forEach(c=>{if(!c.classList.contains('my'))c.classList.toggle('banning',banMode)})});
  on('cReroll',()=>{if(R.rerolls<=0)return;R.rerolls--;R.boonOffer=null;sfx('ui');showCards(curBoon)});
  on('cSkip',()=>{const g=Math.round((8+R.wave*2)*S.gold);R.gold+=g;G.tot.gold+=g;R.pendLv--;sfx('coin');resumePlay()});
}
function pickCard(o){
  if(!curBoon)R.pendLv--;curBoon=false;sfx('pick');
  if(o.id==='mystery'){revealMystery(false);return}
  addCard(o.id,o.t);if(CARDS[o.id].k==='c')flash('255,60,100',.3);
  resumePlay();
}
/* ---------- Rift Paths: choose the next wave ---------- */
const EVI={gold:'greed',swarm:'swarm',frenzy:'frenzy',giant:'giant',static:'bolt',lucky:'luck',royal:'royal',hunt:'hunt'};
let curDoors=null;
function genDoors(n){
  const fe=R.dmod==='swarm'?'swarm':null,pos=['gold','lucky','static'],bad=['swarm','frenzy','royal'].concat(n>=5?['giant']:[],n>=7?['hunt']:[]);
  const lo=DOOR_LO.filter(id=>id!=='spring'||R.hp<S.maxHp);
  const A={ev:fe||(R.dmod==='events'||rnd()<.35?pick(pos):null),rew:pick(lo),k:'calm'};
  const bEv=fe||pick(bad),B={ev:bEv,rew:bEv==='royal'?null:pick(DOOR_HI),k:'risk'};
  const out=[A,B];
  if(rnd()<.28+Math.min(40,S.luck)*.005+.1*(G.ws.path||0)){const all=Object.keys(EVT).filter(k=>!(n<5&&(k==='giant'||k==='royal'))&&!(n<7&&k==='hunt')),rw=pick(DOOR_HI);out.push({ev:fe||(rnd()<.25&&R.dmod!=='events'?null:pick(all)),rew:rw,rew2:rnd()<.35?pick(DOOR_HI.concat(lo).filter(x=>x!==rw)):null,k:'myst'})}
  return shuffle(out)}
function doorHtml(d,i,n){
  if(d.k==='myst')return`<button class="card my door" data-i="${i}" style="animation-delay:${i*.07}s"><div class="ic">${ico('mystery')}</div><div class="tx"><div class="ra">Unknown door · a gamble</div><div class="nm">???</div><div class="ds">Anything could be behind it. Always a big reward, sometimes two.</div></div></button>`;
  const ev=d.ev&&EVT[d.ev],rw=d.rew&&DOOR_REW[d.rew];
  return`<button class="card ${d.k==='risk'?'cu':'r1'} door" data-i="${i}" style="animation-delay:${i*.07}s"><div class="ic" style="color:${ev?ev.col:'#bfe9e4'}">${ico(ev?EVI[d.ev]||'warn':'calm')}</div><div class="tx"><div class="ra">${d.k==='risk'?'Dangerous path':'Calm path'}</div><div class="nm" style="color:${ev?ev.col:'#bfe9e4'}">${ev?ev.n:'QUIET WAVE'}</div><div class="ds">${ev?esc(ev.d):'A normal wave'}</div>${rw?`<div class="fh">${ico(rw.i)} Reward: ${rw.n} · ${esc(rw.d(n))}</div>`:`<div class="fh">Reward: just the usual drops</div>`}${d.k==='risk'?'<div class="fh bad">'+ico('warn')+' 20% more enemies</div>':''}</div></button>`}
function showPaths(){
  state='cards';aim=null;mus('setSlowmo',false);const n=R.wave+1;curDoors=R.doors||genDoors(n);R.doors=curDoors;G.run=snapshot();save();sfx('card');
  openOv(`<div class="ovT">CHOOSE YOUR PATH</div><div class="ovS">Wave ${n} · the reward is paid when you clear it${hpTag()}</div><div class="cards">${curDoors.map((d,i)=>doorHtml(d,i,n)).join('')}</div>`);
  document.querySelectorAll('#ovc .card').forEach(b=>b.onclick=()=>{if(!ovReady())return;pickDoor(curDoors[+b.dataset.i],n)});
}
function pickDoor(d,n){
  R.doors=null;R.door={ev:d.ev,rew:d.rew,rew2:d.rew2||null,k:d.k};G.run=snapshot();save();
  if(d.k!=='myst'){sfx('door');resumePlay();return}
  const ev=d.ev&&EVT[d.ev],rs=[d.rew,d.rew2].filter(Boolean).map(id=>DOOR_REW[id]);sfx('door');setTimeout(()=>sfx(d.rew2?'jackpot':'legend'),250);
  openOv(`<div class="ovT ${d.rew2?'gold':''}">${d.rew2?'DOUBLE REWARD!':'THE DOOR OPENS'}</div><div class="ovS">Wave ${n}</div><div class="cards"><button class="card my door" data-i="0"><div class="ic" style="color:${ev?ev.col:'#bfe9e4'}">${ico(ev?EVI[d.ev]||'warn':'calm')}</div><div class="tx"><div class="ra">Behind the door</div><div class="nm" style="color:${ev?ev.col:'#bfe9e4'}">${ev?ev.n:'QUIET WAVE'}</div><div class="ds">${ev?esc(ev.d):'A normal wave'}</div>${rs.map(r=>`<div class="fh">${ico(r.i)} Reward: ${r.n}</div>`).join('')}</div></button></div><div class="ovB"><button class="btn big" id="dGo">GO</button></div>`);
  const go=()=>{sfx('ui');resumePlay()};on('dGo',go);const c=document.querySelector('#ovc .card');if(c)c.onclick=()=>{if(ovReady())go()};
}
function showRelics(){
  const pool=shuffle(Object.keys(CARDS).filter(id=>CARDS[id].k==='r'&&!R.cards[id]&&!(R.rush&&id==='bumpking')));if(!pool.length){resumePlay();return}
  state='cards';curOffer=pool.slice(0,3+(G.ws.relic?1:0)+(R.hero==='sage'?1:0)).map(id=>({id,t:3}));sfx('legend');
  openOv(`<div class="ovT gold">RELIC</div><div class="ovS">${R.rush&&!R.bosses?'Boss Rush: choose a starting relic. It lasts the whole run.':'The boss dropped a relic. Pick one. It lasts the whole run.'}</div><div class="cards">${curOffer.map(cardHtml).join('')}</div>`);
  document.querySelectorAll('#ovc .card').forEach(b=>b.onclick=()=>{if(!ovReady())return;const o=curOffer[+b.dataset.i];addCard(o.id,3);sfx('relic');flash('255,200,120',.3);resumePlay()});
}

/* ---------- Rift Merchant: spend run gold (or hearts) for power now ---------- */
const DEALS=[
  {id:'mys',  n:'Mystery Box',   i:'mystery', d:'A face-down card, usually a strong one',                 cost:()=>Math.max(20,Math.round(R.gold*.3)),ok:()=>true,          f:()=>{R.pendMys++}},
  {id:'heal', n:'Healing Spring',i:'mend', d:'Restore all your hearts',                             cost:()=>25+R.wave*3,ok:()=>R.hp<S.maxHp,                         f:()=>{R.hp=S.maxHp;updHUD(true)}},
  {id:'chest',n:'Sealed Chest',  i:'chest', d:'Spin the chest reels: 1, 3 or 5 cards',               cost:()=>Math.max(30,Math.round(R.gold*.4)),ok:()=>true,          f:()=>{R.pendChest++;R.chests++;G.tot.chests++}},
  {id:'blood',n:'Blood Altar',   i:'pact', d:'Give up 1 max heart. Gain a random powerful ability',     cost:()=>0,hp:1,ok:()=>S.maxHp>2&&epicPool().length>0,            f:()=>{R.bloodHp=(R.bloodHp||0)+1;const id=pick(epicPool());addCard(id,2);return CARDS[id].n}},
  {id:'reroll',n:'Fate Tokens',  i:'reroll', d:'+2 card rerolls',                                     cost:()=>15+R.wave*2,ok:()=>true,                                 f:()=>{R.rerolls+=2}},
  {id:'relic',n:'Relic Cache',   i:'vault', d:'Choose a relic for this run',                              cost:()=>Math.max(150,Math.round(R.gold*.6)),ok:()=>R.wave>=15&&Object.keys(CARDS).some(id=>CARDS[id].k==='r'&&!R.cards[id]),f:()=>{R.pendRelic=1}},
  {id:'contract',n:'Flawless Contract',i:'contract',d:'Bet 40% of your gold. Clear the next wave without getting hit and win 3× back', cost:()=>Math.floor(R.gold*.4),ok:()=>R.gold>=40&&!R.contract&&!R.rush,f:()=>{R.contract={bet:Math.floor(R.gold*.4)+0,w:R.wave+1}}},
  {id:'flip', n:'Coin Flip',     i:'flip', d:'Bet half your gold. Win and it doubles. Luck helps.', cost:()=>Math.floor(R.gold/2),ok:()=>R.gold>=20,                  f:null},
];
const epicPool=()=>Object.keys(CARDS).filter(id=>CARDS[id].k==='a'&&CARDS[id].r===2&&eligible(id));
let mDeals=null,mBought=null;
function showMerchant(){
  state='cards';mDeals=shuffle(DEALS.filter(d=>d.ok())).slice(0,3);mBought=new Set();sfx('chest');renderMerchant('');
}
function renderMerchant(msg,again){
  openOv(`<div class="ovT gold">RIFT MERCHANT</div><div class="ovS">Spend this run's gold for power now. Unspent gold is kept when the run ends.<br><b>${gd(R.gold)}</b> · <span style="color:var(--red)">${ico('heart')}</span> ${R.hp}/${S.maxHp}</div>
  <div class="cards">${mDeals.map((d,i)=>{const c=d.cost(),bought=mBought.has(d.id),can=!bought&&d.ok()&&(d.hp?true:R.gold>=c&&(c>0||d.id==='flip'));return`<button class="card ${d.id==='blood'?'cu':d.id==='flip'?'my':'r1'}${bought?' sold':can?'':' off'}" data-i="${i}"><div class="ic">${ico(d.i)}</div><div class="tx"><div class="nm">${d.n}</div><div class="ds">${d.d}</div></div><span class="pr${bought?' sold':can?'':' no'}">${bought?ico('check')+' Sold':d.hp?ico('heart')+' −1 max':ico('gold')+' '+fmt(c)}</span></button>`}).join('')}</div>
  <div class="jack" id="mMsg" style="font-size:16px">${msg||''}</div>
  <div class="ovB"><button class="btn big" id="mGo">CONTINUE</button></div>`,again);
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
    openOv(`<div class="ovT gold">COIN FLIP</div><div class="ovS">Bet ${gd(bet)}</div><div class="reels"><div class="reel coin" id="coin">${ico('gold')}</div></div><div class="jack" id="cRes"></div>`);
    let n=0;const iv=setInterval(()=>{n++;const el=$('coin');if(el)el.style.transform='scaleX('+(n%2?.25:1)+')';sfx('tick',{pitch:1+n*.03,vol:.4});
      if(n>=16){clearInterval(iv);if(win){R.gold+=bet*2;sfx('jackpot');flash('255,220,120',.3)}else sfx('hurt',{vol:.5});
        if(el){el.style.transform='';el.innerHTML=ico(win?'gold':'x');if(win)el.classList.add('win')}const r=$('cRes');if(r)r.textContent=win?'WIN! +'+fmt(bet*2):'LOST';
        setTimeout(()=>{if(state==='cards')renderMerchant(win?'Doubled!':'The rift keeps your bet')},900)}},70);
    return;
  }
  if(!d.hp)R.gold-=c;
  mBought.add(d.id);
  const got=d.id==='contract'?(R.contract={bet:c,w:R.wave+1},null):d.f();sfx(d.id==='blood'?'legend':'buy');if(d.id==='blood')flash('255,40,80',.3);
  updHUD(true);renderMerchant(got?'Gained '+got+'!':d.id==='mys'||d.id==='chest'||d.id==='relic'?'Opens when you continue':d.id==='contract'?'Contract signed. Do not get hit next wave!':'',true);
}
function revealMystery(fromStart){
  state='cards';
  const ex=new Set(['mystery']);let o;
  if(rnd()<.12){const cs=Object.keys(CARDS).filter(id=>CARDS[id].k==='c'&&eligible(id));o=cs.length?{id:pick(cs),t:-1}:rollCard(S.luck+40,true,ex)}
  else{o=rollCard(S.luck+45,true,ex);if(CARDS[o.id].k==='s'&&o.t<1)o.t=1}
  const card=cardHtml(o,0);
  addCard(o.id,o.t);
  openOv(`<div class="ovT ${CARDS[o.id].k==='c'?'red':''}">${CARDS[o.id].k==='c'?'CURSED!':'MYSTERY'}</div><div class="ovS">${fromStart?'Jinx starts with a mystery card':'The mystery card flips over…'}</div><div class="cards">${card}</div><div class="ovB"><button class="btn big" id="myOk">${CARDS[o.id].k==='c'?'GULP':'NICE'}</button></div>`);
  sfx(CARDS[o.id].k==='c'?'hurt':'legend');
  on('myOk',()=>{sfx('ui');resumePlay()});
  const rc=document.querySelector('#ovc .card');if(rc)rc.onclick=()=>{if(!ovReady())return;sfx('ui');resumePlay()};
}

/* ---------- chest: three reels ---------- */
function showChest(){
  state='cards';R.pendChest--;
  const L=S.luck,w=[62,30*(1+L*.02),8*(1+L*.04)];let v=rnd()*(w[0]+w[1]+w[2]);let k=v<w[0]?1:v<w[0]+w[1]?3:5;if(k===1&&lv('clover4'))k=3;
  const items=[];const ex=new Set();for(let i=0;i<k;i++){const o=rollCard(L+15,true,ex);ex.add(o.id);if(CARDS[o.id].k==='h'&&R.hp>=S.maxHp)continue;items.push(o)}
  const icons=['power','crit','bolt','fire','moons','detonate','star','greed','comet','luck'];
  const fin=k===5?['star','star','star']:k===3?(()=>{const s=pick(icons);return shuffle([s,s,pick(icons.filter(x=>x!==s))])})():(()=>{const a=shuffle(icons.slice());return[a[0],a[1],a[2]]})();
  openOv(`<div class="ovT gold">CHEST</div><div class="ovS">Free cards. A pair gives 3, three of a kind gives 5. ${TAPC} to stop a reel early.</div><div class="reels"><div class="reel" id="rl0">${ico('mystery')}</div><div class="reel" id="rl1">${ico('mystery')}</div><div class="reel" id="rl2">${ico('mystery')}</div></div><div class="jack" id="jk"></div><div class="loot" id="loot"></div><div class="ovB"><button class="btn big" id="chOk" style="visibility:hidden">COLLECT</button></div>`);
  sfx('chest');
  let t=0,stopped=0,done=false,doneAt=0,taps=0;const stopAt=[.9,1.45,2.05];
  const tick=setInterval(()=>{t+=.06;for(let i=stopped;i<3;i++)$('rl'+i).innerHTML=ico(pick(icons));sfx('tick',{pitch:1+stopped*.15,vol:.35});
    while(stopped<3&&t>=stopAt[stopped]){const el=$('rl'+stopped);el.innerHTML=ico(fin[stopped]);el.classList.add('stop');stopped++;sfx('pick',{vol:.5,pitch:1+stopped*.1})}
    if(stopped>=3&&!done)finish()},60);
  function finish(){done=true;doneAt=performance.now();clearInterval(tick);{const h=document.querySelector('#ovc .ovS');if(h)h.textContent=TAPC+' anywhere to collect'}
    if(k>1){for(let i=0;i<3;i++)if(k===5||fin[i]===fin.find((x,j)=>fin.indexOf(x)!==j))$('rl'+i).classList.add('win')}
    $('jk').textContent=k===5?'JACKPOT ×5':k===3?'PAIR ×3':'';
    if(k===5){sfx('jackpot');flash('255,220,120',.3)}else if(k===3)sfx('levelup');
    const descs=items.map(o=>cardDesc({id:o.id,t:o.t}));items.forEach(o=>addCard(o.id,o.t));
    $('loot').innerHTML=items.map((o,i)=>{const c=CARDS[o.id];return`<div class="mini ${cardCls(o)}" style="animation-delay:${i*.12}s"><div class="ic">${ico(c.i)}</div><div><b>${esc(c.n)}</b><div>${esc(descs[i])}</div></div></div>`}).join('')||'<div class="ovS">Fully stocked: +gold instead</div>';
    if(!items.length){const g=Math.round(20*S.gold);R.gold+=g}
    $('chOk').style.visibility='visible';ovAt=performance.now()-200;
    on('chOk',()=>{sfx('ui');resumePlay()});
  }
  $('ovc').onclick=e=>{if(e.target.id==='chOk')return;if(done){if(performance.now()-doneAt>900&&!$('ov').hidden){$('ovc').onclick=null;sfx('ui');resumePlay()}return}taps=Math.max(taps,stopped);t=Math.max(t,stopAt[Math.min(2,taps)]);taps++};
}

/* ---------- menu (pause) ---------- */
function buildChips(){const ids=Object.keys(R.cards).filter(id=>CARDS[id].k!=='h');if(!ids.length)return'<div class="ovS">No cards yet.</div>';
  return`<div class="ovS" style="margin:4px 0 0">Your build · ${TAPW} a card to read it</div><div class="chips" style="max-height:calc(var(--vh)*34);overflow-y:auto">${ids.map(chipHtml).join('')}</div><div class="chipd" id="chipd"></div>`}
function chipDesc(id){const c=CARDS[id],o=R.cards[id];if(c.k==='s')return c.d(o.m)+' (total)';if(c.k==='a')return c.d(o.n);return c.d()}
function wireChips(){document.querySelectorAll('#ovc .chip').forEach(ch=>ch.onclick=()=>{document.querySelectorAll('#ovc .chip').forEach(x=>x.classList.remove('sel'));ch.classList.add('sel');$('chipd').textContent=CARDS[ch.dataset.id].n+': '+chipDesc(ch.dataset.id);sfx('ui',{vol:.5})})}
function openMenu(){
  if(state!=='play')return;state='pause';aim=null;mus('setSlowmo',false);sfx('ui');
  const st=`<div class="stats"><div class="stat"><b>${R.kills}</b><span>kills</span></div><div class="stat"><b>${R.bestChain}</b><span>best chain</span></div></div>`;
  openOv(`<div class="ovT">PAUSED</div><div class="ovS">Wave ${R.wave} · Level ${R.level} · ${gd(R.gold)}</div>
  <div class="hbtns" style="margin:0 auto"><button class="btn big" id="mRes">RESUME</button>
  <div class="row"><button class="btn" id="mWs">Workshop<small>run is saved</small></button><button class="btn" id="mHome">Main menu<small>run is saved</small></button></div>
  <div class="row"><button class="btn" id="mSnd">${ico(G.set.sfx?'sndOn':'sndOff')} Sound ${G.set.sfx?'on':'off'}</button><button class="btn" id="mMus">${ico('music')} Music ${G.set.music>0?'on':'off'}</button></div>
  <button class="btn red" id="mEnd">End run<small>collect your gold now</small></button></div>
  ${st}${buildChips()}<div class="ovS" style="font-size:12px;margin-top:14px">The run saves at the start of each wave. Resuming later restarts the current wave.</div>`);
  wireChips();
  on('mRes',()=>{sfx('ui');resumePlay()});
  on('mHome',()=>{sfx('ui');leaveRun();showHome()});
  on('mWs',()=>{sfx('ui');leaveRun();showHome();openWorkshop()});
  on('mSnd',()=>{G.set.sfx=G.set.sfx?0:1;applyVol();save();state='play';openMenu()});
  on('mMus',()=>{G.set.music=G.set.music>0?0:.7;applyVol();save();state='play';openMenu()});
  on('mEnd',()=>ask('End this run?','You keep the gold you collected.','End run','Keep playing',()=>{closeOv();state='play';gameOver()},true));
}
function leaveRun(){closeOv();if(R&&R.rush&&G.run)G.run.rt=Math.max(G.run.rt||0,R.rt||0);save();state='home';aim=null}
$('menuBtn').onclick=()=>{unlockAudio();openMenu()};$('shX').innerHTML=ico('x');
{const sb=$('stormBtn');let sp=null;const fwd=(type,e)=>{try{cv.dispatchEvent(new PointerEvent(type,{pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,bubbles:true,pointerType:e.pointerType,isPrimary:e.isPrimary}))}catch(x){}};
  sb.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();unlockAudio();sp={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,t:performance.now()};try{sb.setPointerCapture(e.pointerId)}catch(x){}});
  sb.addEventListener('pointermove',e=>{if(!sp||e.pointerId!==sp.id)return;if(!sp.drag&&Math.hypot(e.clientX-sp.x,e.clientY-sp.y)>14){sp.drag=true;fwd('pointerdown',{pointerId:sp.id,clientX:sp.x,clientY:sp.y,pointerType:e.pointerType,isPrimary:e.isPrimary})}if(sp.drag)fwd('pointermove',e)});
  const end=(e,cancel)=>{if(!sp||e.pointerId!==sp.id)return;const s=sp;sp=null;try{sb.releasePointerCapture(e.pointerId)}catch(x){}if(s.drag)fwd(cancel?'pointercancel':'pointerup',e);else if(!cancel)activateStorm()};
  sb.addEventListener('pointerup',e=>end(e,false));sb.addEventListener('pointercancel',e=>end(e,true))}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(state==='play')openMenu();if(R&&R.rush&&G.run)G.run.rt=Math.max(G.run.rt||0,R.rt||0);save();natFlush()}else checkUpdate()});
{const mq=matchMedia('(orientation:landscape) and (max-height:500px)'),rotP=()=>{if(mq.matches&&state==='play')openMenu()};try{mq.addEventListener('change',rotP)}catch(e){try{mq.addListener(rotP)}catch(e2){}}}
addEventListener('blur',()=>{if(state==='play')openMenu();if(aim&&aim.pad)aim=null});addEventListener('pagehide',()=>{if(state==='play')openMenu();save();natFlush()});

/* ---------- game over / victory ---------- */
const SRCN={hit:'Comet',ghost:'Ghost comets',arc:'Arc Coil',fire:'Wildfire',psn:'Venom',shard:'Splinters',moon:'Moons',hole:'Singularity',det:'Detonator',bomb:'Explosions',shock:'Impact Wave',storm:'STORM blast',revive:'Second Wind',vent:'Lava vents',pinball:'Pinball Wizard',bump:'Bumper King'};
function killTip(s){if(!s)return'';if(s==='touch:boss')return'Tip: bosses hit for 2 hearts. Keep flicking so you are never slow next to one.';if(s==='touch:bomber')return'Tip: a Bomber blast only hurts while you are slow. Keep moving after you pop one.';if(s.startsWith('touch:'))return'Tip: enemies only hurt you while you are slow. Flick again before you stop.';return{spiked:'Tip: a Spiked elite hurts you if your hit does not kill it. Hit harder, or let abilities finish it.',thorn:'Tip: a Thorn hurts you if your hit does not kill it. Hit it at full power, or let abilities finish it.',dark:'Tip: purple dark orbs hurt even at full speed. Steer around them.',bullet:'Tip: a fast comet smashes enemy orbs. Flick through them instead of waiting.',laser:'Tip: a beam shows a thin warning line first. Flick out of that line.',bomb:'Tip: blasts only hurt while you are slow. Keep moving near Bombers.',vent:'Tip: lava vents glow before they erupt. Never stop on a glowing vent.'}[s]||''}
function killerName(s){if(!s)return'';if(s.startsWith('touch:')){const t=s.slice(6);return t==='boss'?((WV&&WV.boss0&&WV.boss0.name)||'the boss'):(EN[t]?EN[t].name:t)}return{spiked:'a Spiked elite',dark:'a dark orb',bullet:'an enemy orb',laser:'a laser beam',thorn:'Thorn spikes',bomb:'an explosion',vent:'a lava vent'}[s]||''}
function runScore(){return Math.round((R.wave*1000+R.kills*6+R.bestChain*25+R.level*60+R.bosses*1500)*(1+.25*(R.heat||0)))}
function dmgReport(){const db=R.dmgBy||{};const rows=Object.keys(db).filter(k=>SRCN[k]&&db[k]>0).sort((a,b)=>db[b]-db[a]).slice(0,5);if(rows.length<2)return'';const mx=db[rows[0]],tot=rows.reduce((t,k)=>t+db[k],0)||1;
  return`<div class="dmgr"><div class="sect" style="margin:6px 0 4px">Damage by source</div>${rows.map(k=>`<div class="dr"><span>${SRCN[k]}</span><i><b style="width:${(db[k]/mx*100).toFixed(1)}%"></b></i><em>${Math.round(db[k]/tot*100)}%</em></div>`).join('')}</div>`}
function gameOver(){
  if(state==='over')return;
  state='over';aim=null;mus('setSlowmo',false);TQ.length=0;$('stormBtn').hidden=true;stormKey='';
  if(R.bestChain>G.bestChain)G.bestChain=R.bestChain;mbest('chain',R.bestChain);
  if(hero&&R.hp<=0){const col=heroCol();hero.gone=true;burst(hero.x,hero.y,col,40,420);burst(hero.x,hero.y,'#ffffff',16,260);shatter(hero.x,hero.y,col,18,320);RING.push({x:hero.x,y:hero.y,r0:hero.r,r1:150,t:0,life:.8,col:'#ff4d6d',w:8});flash('255,60,90',.5);shake(16);haptic(90)}
  let dBonus=0;if(R.daily){G.dailyBest=G.dailyBest||{};for(const k2 in G.dailyBest)if(k2!==R.daily)delete G.dailyBest[k2];if(!G.dailyBest[R.daily])dBonus=50+R.wave*12;G.dailyBest[R.daily]=Math.max(G.dailyBest[R.daily]||0,R.wave);R.gold+=dBonus;if(dBonus){const rf=G.rift||{n:0,s:0,last:''},gp=dayGap(rf.last);rf.s=gp===1?(rf.s|0)+1:gp===0?(rf.s||1):1;rf.n=(rf.n|0)+1;rf.last=R.daily;G.rift=rf;tel('rift_day',{n:rf.n,s:rf.s,wave:R.wave})}}
  if(R.rush){G.bestRush=Math.max(G.bestRush||0,R.bosses)}
  const earned=Math.floor(R.gold),nb=!R.rush&&R.wave>G.best;
  const score=runScore(),nbs=score>(G.bestScore||0)&&!R.daily&&!R.rush;if(nbs)G.bestScore=score;
  delete G.rushPay;G.gold+=earned;if(nb)G.best=R.wave;G.bestBy=G.bestBy||{};if(!R.daily&&!R.rush&&R.wave>(G.bestBy[R.hero]||0))G.bestBy[R.hero]=R.wave;
  const newHeroes=Object.keys(HEROES).filter(id=>!G.heroes[id]&&HEROES[id].ach(G)&&!G.hints['h_'+id]);newHeroes.forEach(id=>G.hints['h_'+id]=1);if(R.bestChain>G.bestChain)G.bestChain=R.bestChain;
  if(!R.rush&&R.wave>=20&&G.heatMax<1)G.heatMax=1;
  G.run=null;
  G.tot.ends=(G.tot.ends||0)+1;
  {const db=R.dmgBy||{},top=Object.keys(db).filter(k=>SRCN[k]).sort((a,b)=>db[b]-db[a])[0];const rel=Object.keys(R.cards).filter(id=>CARDS[id].k==='r'||CARDS[id].k==='f').join(',');G.hist=(G.hist||[]).concat([{w:R.wave,h:R.hero,lv:R.level,k:R.kills,ch:R.bestChain,g:Math.floor(R.gold),top:top||'',rel,d:R.daily?1:0,r:R.rush?1:0,heat:R.heat|0,t:Date.now()}]).slice(-12)}const done=checkMissions();const achs=checkAch();save();
  sfx('gameOver');mus('setMode','menu');
  const ups=WS.filter(w=>(G.ws[w.id]||0)<w.max&&wsCost(w,G.ws[w.id]||0)<=G.gold).length;
  setTimeout(()=>{
  openOv(`${R.hp>0&&(R.won||R.rushDone)?`<div class="ovT gold">${R.rush?'RUSH CLEARED':'VICTORY'}</div>`:'<div class="ovT red">RUN OVER</div>'}<div class="ovS">${R.rush?`Boss Rush · ${R.bosses}/4 bosses · best ${G.bestRush||0}/4 · `:''}${R.daily?'Daily Rift · ':''}Wave ${R.wave} · ${(HEROES[R.hero]||HEROES.nova).name}${R.heat?' · Heat '+R.heat:''}${dBonus?`<br><b>${gd(dBonus,'+')} daily bonus</b>${G.rift&&G.rift.s>1?` · Rift day ${G.rift.s} in a row`:''}`:''}${R.hp<=0&&killerName(R.lastHit)?`<br><span style="color:#ff8a84">${ico('skull')} Final blow: ${esc(killerName(R.lastHit))}</span>${(G.tot.ends|0)<=25&&killTip(R.lastHit)?`<br><span style="font-size:12.5px">${killTip(R.lastHit)}</span>`:''}`:''}</div>${nb?'<div class="newbest">NEW BEST WAVE</div>':''}
  ${R.rush?"":`<div class="score">SCORE <b>${fmt(score)}</b>${nbs?' <i>NEW HIGH SCORE</i>':G.bestScore&&!R.daily?` <span>best ${fmt(G.bestScore)}</span>`:''}</div>`}
  <div class="earn" id="earn">+0</div>
  <div class="stats s4"><div class="stat"><b>${R.kills}</b><span>kills</span></div><div class="stat"><b>${R.bestChain}</b><span>chain</span></div><div class="stat"><b>${R.level}</b><span>level</span></div><div class="stat"><b>${fmt(R.dmgDealt)}</b><span>damage</span></div></div>
  ${achs.map(a=>`<div class="mdone tro">${ico('trophy')} Trophy: ${esc(a.n)} · ${achRw(a)}</div>`).join('')}${nextUpHtml(3,!!R.daily)}${(()=>{const dr=dmgReport(),ch=Object.keys(R.cards).filter(id=>CARDS[id].k!=="h");return dr||ch.length?`<details class="cdx rd"${WIDE?' open':''}><summary class="sect">Run details</summary>${dr}${ch.length?`<div class="chips">${ch.map(chipHtml).join("")}</div>`:''}</details>`:''})()}
  ${PUB&&(G.tot.ends|0)>=2?'<div class="foot" style="text-align:center;margin-top:10px">Playing in a browser? '+getApp('getAppO','over')+': offline, no ads.</div>':''}
  <div class="hbtns goB"><button class="btn big" id="goAgain">PLAY AGAIN${R.daily?'<small>Daily Rift</small>':R.rush?'<small>Boss Rush</small>':''}</button>
  <div class="row r3"><button class="btn ${ups?'gold':''}" id="goWs">Workshop${ups?`<span class="dot">${ups}</span>`:''}</button>${DESK?'':'<button class="btn ghost" id="goShare">Share</button>'}<button class="btn ghost" id="goHome">Menu</button></div></div>`);
  wireNextUp(true);maybeRate(R.hp>0&&(R.won||R.rushDone)?'win':nb&&R.wave>=10?'best':R.bosses>=1&&(G.tot.bosses|0)===R.bosses?'boss':'');remSync();
  let v=0;const st=performance.now();const iv=setInterval(()=>{const p=Math.min(1,(performance.now()-st)/900);v=Math.round(earned*p);const el=$('earn');if(el)el.innerHTML='+'+fmt(v)+' '+ico('gold');if(p>=1)clearInterval(iv)},40);
  on('goAgain',()=>{if(updatePending){save();location.reload();return}sfx('ui');closeOv();if(R.rush)newRun(G.hero,null,null,true);else if(R.daily)newRun(null,null,dailySpec());else newRun(G.hero)});
  on('goWs',()=>{sfx('ui');closeOv();showHome();openWorkshop()});
  on('goHome',()=>{sfx('ui');closeOv();showHome()});
  on('goShare',shareRun);
  },650);
}
function showRushWin(){
  state='cards';G.rushWins=(G.rushWins||0)+1;const bonus=400;R.gold+=bonus;const tm=Math.round(R.rt||0),nbT=!G.rushTime||tm<G.rushTime;if(nbT)G.rushTime=tm;G.run=null;G.rushPay=Math.floor(R.gold);save();
  const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  sfx('victory');flash('255,240,200',.6);
  openOv(`<div class="ovT gold">RUSH CLEARED</div><div class="ovS">All four bosses defeated in a row!<br>Fight time <b>${mmss(tm)}</b>${nbT?' · <b class="g">NEW BEST</b>':' · best '+mmss(G.rushTime)}<br>${gd(bonus,'+')} rush bonus</div><div class="hbtns" style="margin:0 auto"><button class="btn big" id="vCash">COLLECT</button></div>`);
  on('vCash',()=>{closeOv();state='play';gameOver()});
}
function showVictory(){
  state='cards';if(!R.winCounted){G.wins++;R.winCounted=1;if(G.run)G.run.winCounted=1}G.heatMax=Math.max(G.heatMax,Math.min(10,R.heat+1));const bonus=Math.round(300*(1+R.heat*.5));R.gold+=bonus;save();
  sfx('victory');flash('255,240,200',.6);
  openOv(`<div class="ovT gold">STORM CONQUERED</div><div class="ovS">You beat all 30 waves${R.heat?' on Heat '+R.heat:''}!<br>${gd(bonus,'+')} victory bonus${G.heatMax>R.heat?`<br><b style="color:var(--org)">Heat ${G.heatMax} unlocked</b>: tougher enemies, more gold.`:''}</div>
  <div class="hbtns" style="margin:0 auto"><button class="btn big" id="vEnd">KEEP GOING<small>endless mode</small></button><button class="btn gold" id="vCash">Cash out</button></div>`);
  on('vEnd',()=>{R.endless=true;sfx('ui');resumePlay()});
  on('vCash',()=>{closeOv();state='play';gameOver()});
}

/* ---------- home ---------- */
function forgeRate(l){return l?Math.round(14*l*Math.pow(1.32,l-1)):0}
function forgeStored(){const l=G.forge.lvl;if(!l)return 0;if(!(G.forge.t<=Date.now()))G.forge.t=Date.now();const h=Math.min(10,(Date.now()-G.forge.t)/36e5);return Math.max(0,Math.floor(forgeRate(l)*h))}
function showHome(){
  if(updatePending){save();location.reload();return}
  state='home';showHUD(false);closeSheet(true);aim=null;TQ.length=0;
  homeBiome=0;bgDirty=true;
  mus('setMode','menu');const ga=checkAch();renderHome2();if(ga.length)toast(ico('trophy')+' Trophy: <b>'+esc(ga[0].n)+'</b> · '+achRw(ga[0])+(ga.length>1?' (+'+(ga.length-1)+' more)':''),3200);
}
function relIcons(ids){return ids.map(id=>CARDS[id]?ico(CARDS[id].i):'').join('')}
function renderHome2(){
  const h=HEROES[G.hero]||HEROES.nova,run=G.run,fs=forgeStored(),mReady=(G.missions||[]).filter(m=>mProg(m)>=m.n).length;
  const ups=WS.filter(w=>(G.ws[w.id]||0)<w.max&&wsCost(w,G.ws[w.id]||0)<=G.gold).length,meta=(G.tot.ends|0)>0||G.best>0;
  $('home').innerHTML=`<div class="hL"><div class="logo">FLICK<span>ST<i></i>RM</span></div><div class="tag">Fast, you are the weapon. Slow, you are the target.</div>
  <div class="cash">${gd(G.gold)}</div>
  <div class="heroline"><span class="orb" style="color:${h.col}"></span>${h.name}${G.best?` · best wave ${G.best}`:''}${G.bestScore?` · score ${fmt(G.bestScore)}`:''}</div>
  ${meta&&!dailyReady()&&G.daily&&G.daily.streak>=2?`<div class="strk">${ico('heat')} Day ${G.daily.streak} streak · next Daily Cache tomorrow</div>`:''}${meta?goalLine():''}
  ${G.forge.lvl&&fs>0?`<div class="forgeline">${ico('forge')} Star Forge has ${fmt(fs)} gold waiting</div>`:''}
  ${G.heatMax>0?`<div class="heatrow"><button id="hMinus">−</button><div>${ico('heat')} HEAT ${G.heat}<span class="hd">${G.heat?`enemies +${G.heat*30}% HP · gold +${G.heat*20}%${G.heat>=1?` · dark orbs from wave ${Math.max(8,16-2*G.heat)}`:''}`:'normal difficulty'}</span></div><button id="hPlus">+</button></div>`:''}</div>
  <div class="hR"><div class="hbtns">
    ${run?`<button class="btn big" id="bCont">CONTINUE<small>${run.rush?'Boss Rush · ':''}wave ${run.rush?run.wave+10:run.wave+1} · ${HEROES[run.hero].name} · lv ${run.level} ${relIcons(Object.keys(run.cards||{}).filter(id=>CARDS[id]&&(CARDS[id].k==='r'||CARDS[id].k==='f')))}</small></button><button class="btn" id="bPlay">New run<small>abandons the saved run</small></button>`:`<button class="btn big" id="bPlay">PLAY</button>`}
    ${G.tot.bosses>=1?`<button class="btn rush" id="bRush">${ico('skull')} Boss Rush<small>All 4 bosses back to back with a quick-drafted build${G.rushTime?` · best time ${Math.floor(G.rushTime/60)}:${String(G.rushTime%60).padStart(2,'0')}`:G.bestRush?` · best ${G.bestRush}/4`:''}</small></button>`:''}
    ${!meta?'':(()=>{const d=dailySpec(),m=DMODS.find(x=>x.id===d.mod),best=(G.dailyBest||{})[d.key];return`<button class="btn rift" id="bRift">${ico('sun')} Daily Rift · ${HEROES[d.hero].name}<small>${m.n}: ${m.d} · ${d.cards.map(id=>CARDS[id].n).join(' + ')}${best?` · today's best: wave ${best}`:' · first run pays bonus gold'}${G.rift&&G.rift.n>1?` · ${G.rift.n} Rifts played`:''}</small></button>`})()}
    <div class="row"><button class="btn" id="bHeroes">Heroes</button><button class="btn ${ups?'gold':''}" id="bWs">Workshop${ups?`<span class="dot">${ups}</span>`:''}</button></div>
    ${!meta?'':`<div class="row"><button class="btn" id="bMis">Missions${mReady?`<span class="dot">${mReady}</span>`:''}</button><button class="btn" id="bForge">Star Forge${fs>0?`<span class="dot">!</span>`:''}</button></div>`}
    ${dailyReady()&&meta?`<button class="btn gold" id="bDaily">${ico('gift')} Daily Cache<small>${(()=>{const sn=streakNext();return sn.s>1?`day ${sn.s} streak${sn.saved?' kept':''} · ${STRK_MS[sn.s]?'milestone reward':'bigger reward'}`:'free spin, once a day'})()}</small></button>`:""}
    <div class="row r3"><button class="btn ghost" id="bTro">Trophies${(()=>{const n=ACH.filter(a=>G.ach[a.id]).length;return`<small>${n}/${ACH.length}</small>`})()}</button><button class="btn ghost" id="bHow">How to play</button><button class="btn ghost" id="bSet">Settings</button></div>
    ${DESK?'<button class="btn ghost" id="bQuit">Quit to desktop</button>':''}
  </div>
  ${(()=>{try{return !DESK&&!NAT&&/iP(hone|od|ad)/.test(navigator.userAgent)&&navigator.standalone===false&&!G.hints.a2hs?'<div class="a2hs" id="a2hs">Full screen and offline play: tap <b>Share</b>, then <b>Add to Home Screen</b>. Copy your save code first (Settings). <u>Got it</u></div>':''}catch(e){return''}})()}${telOn()&&!G.hints.stats?'<div class="a2hs" id="telN">Flickstorm sends anonymous play statistics (such as waves reached and errors) to help improve the game. No name, no account. You can turn this off in Settings. <u>Got it</u></div>':''}
  <div class="foot">${DESK||NAT?'Version '+VERSION:PUB?getApp('getAppH','home')+' for your phone: plays offline, no ads.<br>Version '+VERSION:'Also playable: <a href="shatterfall/">Shatterfall</a><br>Build '+BUILD}</div></div>`;
  const hb=(id,fn)=>{const el=$(id);if(el)el.onclick=()=>{unlockAudio();sfx('ui');fn()}};
  const fresh=(title,fn)=>{if(G.run)ask(title,'Your saved run will be lost.','Start','Cancel',()=>{G.run=null;fn()},true);else fn()};
  hb('bPlay',()=>fresh('Start a new run?',()=>newRun(G.hero)));
  hb('bCont',()=>{newRun(G.run.hero,G.run)});
  hb('bHeroes',openHeroes);hb('bWs',openWorkshop);hb('bMis',openMissions);hb('bForge',openForge);hb('bHow',openHow);hb('bDaily',openDaily);hb('bRift',startDaily);hb('bSet',openSettings);hb('bTro',openTrophies);hb('bRush',()=>fresh('Start a Boss Rush?',()=>newRun(G.hero,null,null,true)));hb('a2hs',()=>{G.hints.a2hs=1;save();renderHome2()});hb('telN',()=>{G.hints.stats=1;save();renderHome2()});wireNextUp(false);
  hb('bQuit',()=>ask('Quit Flickstorm?','Your progress is saved.','Quit','Cancel',quitGame));
  hb('hMinus',()=>{G.heat=Math.max(0,G.heat-1);save();renderHome2()});hb('hPlus',()=>{G.heat=Math.min(G.heatMax,G.heat+1);save();renderHome2()});
}

/* ---------- sheets ---------- */
let sheetClose=null;
function openSheet(title,html,onClose){/* a sheet that redraws itself (after a purchase, a claim, a switch) keeps its scroll position */const keep=!$('sheet').hidden&&$('shT').textContent===title?$('shB').scrollTop:0;$('sheet').hidden=false;$('shT').textContent=title;$('shB').innerHTML=html;$('shG').innerHTML=gd(G.gold);$('shG').style.visibility=/^(Settings|How to play)$/.test(title)?'hidden':'';$('shB').scrollTop=keep;sheetClose=onClose||null}
function closeSheet(silent){if($('sheet').hidden)return;$('sheet').hidden=true;const f=sheetClose;sheetClose=null;if(!silent&&f)f();if(!silent&&state==='home')renderHome2()}
$('shX').onclick=()=>{sfx('ui');closeSheet()};
function openWorkshop(){
  const rows=WS.map(w=>{const l=G.ws[w.id]||0,mx=l>=w.max,c=wsCost(w,l),can=!mx&&G.gold>=c;
    return`<div class="wrow"><div class="ic">${ico(w.i)}</div><div class="tx"><div class="nm">${w.name}</div><div class="ds">${l?w.d(l):''}${mx?'':`${l?' '+ico('arrowR')+' ':'Next: '}<b>${w.d(l+1)}</b>`}</div><div class="pips">${Array.from({length:w.max},(_,i)=>`<i class="${i<l?'on':''}"></i>`).join('')}</div></div>
    <button class="buy ${mx?'max':can?'':'no'}" data-id="${w.id}">${mx?'MAX':ico('gold')+' '+fmt(c)}</button></div>`}).join('');
  openSheet('Workshop',`<div class="ovS" style="text-align:left;margin-top:0">Permanent upgrades for every run.</div>${rows}`);
  document.querySelectorAll('#shB .buy').forEach(b=>b.onclick=()=>{const w=WS.find(x=>x.id===b.dataset.id),l=G.ws[w.id]||0;if(l>=w.max)return;const c=wsCost(w,l);if(G.gold<c){sfx('deny');return}G.gold-=c;G.ws[w.id]=l+1;save();sfx('buy');openWorkshop()});
}
function openHeroes(){
  const rows=Object.keys(HEROES).map(id=>{const h=HEROES[id],own=!!G.heroes[id],sel=G.hero===id,ach=h.ach(G);
    const btn=sel?'<button class="buy max">CHOSEN</button>':own?`<button class="buy" data-sel="${id}">Select</button>`:ach?`<button class="buy" data-free="${id}">Unlock</button>`:`<button class="buy ${G.gold>=h.cost?'':'no'}" data-buy="${id}">${ico('gold')} ${fmt(h.cost)}</button>`;
    return`<div class="hcard ${sel?'sel':''}"><span class="orb" style="color:${h.col}"></span><div class="tx"><div class="nm">${h.name}</div><div class="ds">${esc(h.d)}</div>${own&&(G.bestBy||{})[id]?`<div class="lk">Best wave: ${G.bestBy[id]}</div>`:''}${own?'':`<div class="lk">${ach?ico('check')+' Earned: ':'Unlock free: '}${esc(h.unlock)}${ach?'':' · or buy'}</div>`}</div>${btn}</div>`}).join('');
  openSheet('Heroes',rows);
  document.querySelectorAll('#shB [data-sel]').forEach(b=>b.onclick=()=>{G.hero=b.dataset.sel;save();sfx('pick');openHeroes()});
  document.querySelectorAll('#shB [data-free]').forEach(b=>b.onclick=()=>{G.heroes[b.dataset.free]=1;G.hero=b.dataset.free;save();sfx('jackpot');openHeroes()});
  document.querySelectorAll('#shB [data-buy]').forEach(b=>b.onclick=()=>{const h=HEROES[b.dataset.buy];if(G.gold<h.cost){sfx('deny');return}G.gold-=h.cost;G.heroes[b.dataset.buy]=1;G.hero=b.dataset.buy;save();sfx('buy');openHeroes()});
}
const dayKey=(d=new Date())=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
const isYesterday=k=>{const d=new Date();d.setDate(d.getDate()-1);return k===dayKey(d)};
function dailySpec(dt){const key=dayKey(dt);let h=7;for(const ch of key)h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;const r=mulberry(h);const hs=Object.keys(HEROES),hero=hs[Math.floor(r()*hs.length)],mod=DMODS[Math.floor(r()*DMODS.length)].id;
  const pool=Object.keys(CARDS).filter(id=>CARDS[id].k==='a'&&id!=='hull'&&id!=='cap'&&!CARDS[id].haz);const cards=[];while(cards.length<2){const id=pool[Math.floor(r()*pool.length)];if(!cards.includes(id))cards.push(id)}return{key,hero,mod,cards}}
function startDaily(){const d=dailySpec(),go=()=>{G.run=null;newRun(d.hero,null,d)};if(G.run)ask('Start the Daily Rift?','Your saved run will be lost.','Start','Cancel',go,true);else go()}
function dailyReady(){return !G.daily||G.daily.last!==dayKey()}
function openDaily(){
  if(!dailyReady())return;
  const sn=streakNext(),streak=sn.s,msM=STRK_MS[streak]||1;
  const base=40+Math.min(60,G.best)*5,mult=(1+(Math.min(10,streak)-1)*.1)*msM;
  const v=rnd();const k=v<.07?5:v<.32?3:1;
  const amt=Math.round(base*(k===5?6:k===3?2.2:1)*rr(.85,1.15)*mult);
  const icons=['greed','star','luck','crit','crown','bolt','comet'];
  const fin=k===5?['greed','greed','greed']:k===3?(()=>{const s=pick(icons);return shuffle([s,s,pick(icons.filter(x=>x!==s))])})():shuffle(icons.slice()).slice(0,3);
  G.daily={last:dayKey(),streak,fz:sn.saved?streak:streak>1&&G.daily?G.daily.fz:undefined,best:Math.max(streak,(G.daily&&G.daily.best)|0)};G.gold+=amt;save();tel('cache',{streak,saved:sn.saved?1:0,amt,k});remSync();
  openOv(`<div class="ovT gold">DAILY CACHE</div><div class="ovS">Day ${streak} streak${msM>1?` · <b class="g">milestone: reward ×${msM}</b>`:streak>1?' · +'+Math.round((mult-1)*100)+'% bonus':''}${sn.saved?'<br>You missed a day. The streak was kept.':''}<br>${(()=>{const nx=Object.keys(STRK_MS).map(Number).find(d=>d>streak);return nx?`Come back tomorrow for more · next milestone: day ${nx}`:'Come back tomorrow for more'})()}</div><div class="reels"><div class="reel" id="rl0">${ico('mystery')}</div><div class="reel" id="rl1">${ico('mystery')}</div><div class="reel" id="rl2">${ico('mystery')}</div></div><div class="jack" id="jk"></div><div class="earn" id="dEarn" style="visibility:hidden">+${fmt(amt)} ${ico('gold')}</div><div class="ovB"><button class="btn big" id="dOk" style="visibility:hidden">COLLECT</button></div>`);
  let t=0,stopped=0;const stopAt=[.8,1.3,1.9];
  const tick=setInterval(()=>{t+=.06;for(let i=stopped;i<3;i++){const el=$('rl'+i);if(el)el.innerHTML=ico(pick(icons))}sfx('tick',{pitch:1+stopped*.15,vol:.35});
    while(stopped<3&&t>=stopAt[stopped]){const el=$('rl'+stopped);if(el){el.innerHTML=ico(fin[stopped]);el.classList.add('stop')}stopped++;sfx('pick',{vol:.5,pitch:1+stopped*.1})}
    if(stopped>=3){clearInterval(tick);if(!$('jk'))return;$('jk').textContent=k===5?'JACKPOT':k===3?'PAIR':'';$('dEarn').style.visibility='visible';$('dOk').style.visibility='visible';ovAt=performance.now()-200;
      if(k===5){sfx('jackpot');for(let i=0;i<3;i++)$('rl'+i).classList.add('win')}else sfx(k===3?'levelup':'coin');
      on('dOk',()=>{sfx('ui');closeOv();renderHome2();remOffer()})}},60);
}
function openForge(){
  const l=G.forge.lvl,fs=forgeStored(),c=Math.round(180*Math.pow(2.05,l)),can=G.gold>=c;
  openSheet('Star Forge',`<div class="mrow"><div class="nm">${ico('forge')} Star Forge · level ${l}</div><div class="ovS" style="text-align:left;margin:6px 0">Makes gold while you are away, even when the game is closed. Holds up to 10 hours.</div>
  <div class="ft"><span>${l?`+${forgeRate(l)} gold per hour`:'Not built yet'}</span><span>${l?`next level: +${forgeRate(l+1)} per hour`:''}</span></div></div>
  <div class="hbtns" style="margin:10px auto"><button class="btn gold" id="fCol" ${fs>0?'':'disabled'}>Collect ${gd(fs,'+')}</button><button class="btn ${can?'':'ghost'}" id="fUp">${l?'Upgrade':'Build'} · ${ico('gold')} ${fmt(c)}</button></div>`);
  $('fCol').onclick=()=>{const v=forgeStored();if(v<=0)return;G.gold+=v;G.forge.t=Date.now();save();sfx('jackpot');openForge()};
  $('fUp').onclick=()=>{if(G.gold<c){sfx('deny');return}const v=forgeStored();G.gold+=v;G.gold-=c;G.forge.lvl++;G.forge.t=Date.now();save();sfx('buy');openForge()};
}
function openHow(){
  const hw=(ic,html)=>`<div class="hw"><div class="ic">${ico(ic)}</div><div>${html}</div></div>`;
  openSheet('How to play',`<div class="how">
  <div class="ovS" style="text-align:left;margin:0 0 8px">New here? Press PLAY. The first waves teach the controls.</div>
  ${COARSE?'':`<div class="keys"><span>Mouse</span><span>Hold anywhere, drag back, release to flick</span><kbd>Space</kbd><span>Unleash STORM when the meter is full</span><kbd>Esc</kbd><span>Pause, or go back</span><kbd>1 2 3 4</kbd><span>Pick a card</span><kbd>R</kbd><span>Reroll the offer</span><kbd>B</kbd><span>Banish a card</span><kbd>S</kbd><span>Skip for gold</span><kbd>Enter</kbd><span>Continue or collect</span><span>Controller</span><span>Pull the left stick back and let go to flick · X for STORM · Start to pause</span>${DESK?'<kbd>F11</kbd><span>Fullscreen on or off</span>':''}</div>`}
  ${hw(COARSE?'drag':'mouse',`<b>${COARSE?'Drag back anywhere and release':'Hold, drag back and release'}</b> to flick your comet, like a slingshot. A longer drag means more power. Time slows while you aim: the ring around the comet is your slow-mo.`)}
  ${hw('comet','<b>Fast, you are the weapon.</b> While your tail is bright you smash enemies and their orbs. <b style="color:#ff8a84">Slow, you are the target.</b> Anything that touches you then costs a heart.')}
  ${hw('bolt','Each flick costs a <b>charge</b> (the yellow dots under you). They refill over time. You can flick again mid-flight.')}
  ${hw('check','Re-flick in the last moment before you slow down (a white ring flashes) for a <b>PERFECT</b>: it refunds part of a charge and fills STORM.')}
  ${hw('momentum','Kills while you are fast build a <b>CHAIN</b>. Re-flick before you slow down to keep it alive. Bigger chains pay more XP and gold.')}
  ${hw('ricochet','Bank shots off walls: <b>Wardens</b> block hits from the front. <b>Thorns</b> hurt you unless your hit kills them.')}
  ${hw('card','Level up to pick cards. Read them: the same card can come with bigger or smaller numbers, and <b>Luck</b> makes the bigger ones more common. Two matching abilities at level 2 or higher can <b>fuse</b> into a new one. Cursed cards are a gamble. <b>Reroll</b> an offer, or <b>Banish</b> a card (2 per run) so it never shows up again that run.')}
  ${hw('door','<b>Rift Paths:</b> between waves, pick the next door. Calm doors give small rewards, dangerous ones give big rewards, and the <b>???</b> door is a gamble.')}
  ${hw('bumper','<b>Bumpers</b> kick you faster, count as bank shots and block enemy orbs. The aim line shows the bounce.')}
  ${hw('darkorb','<b>Dark orbs</b> (wave 16 on, earlier on Heat) cannot be smashed and hurt you even while you are fast. From wave 25, lasers, dark orbs and lava deal 2 hearts (3 from wave 40).')}
  ${hw('globe','Each region has its own hazard: <b>ice fields</b> (waves 11 to 20) let you glide, <b>lava vents</b> (21 to 30) erupt on anything slow, and <b>portals</b> (31 to 40) teleport your comet.')}
  ${hw('relic','Every boss drops a <b>relic</b> choice: a strong effect that lasts the whole run. Elites can have <b>affixes</b> like Shielded or Blinking.')}
  ${hw('crown','<b>Elites</b> drop chests: spin the reels for 1, 3 or 5 free cards. Catch the shy <b>Goldimp</b> for a pile of gold.')}
  ${hw('gold','Gold you collect is kept when the run ends. Spend it in the <b>Workshop</b>, unlock <b>Heroes</b>, build the <b>Star Forge</b>. Reach wave 20 to unlock <b>Heat</b> (tougher runs, more gold). Beat wave 30 for higher Heat.')}
  <details class="cdx"><summary class="sect">Abilities</summary><div class="ovS" style="text-align:left;margin:0 0 6px">Shown at level 1. Picking one again levels it up.</div>${Object.keys(CARDS).filter(k=>CARDS[k].k==="a").map(k=>{const c=CARDS[k],col='var(--teal)';return`<div class="hw"><div class="ic" style="color:${col}">${ico(c.i)}</div><div><b style="color:${col}">${esc(c.n)}</b> <span style="color:var(--dim);font-size:12px">max lv ${c.max}${c.haz?" · region card":""}</span><br>${esc(c.d(1))}</div></div>`}).join("")}</details>
  <details class="cdx"><summary class="sect">Fusions</summary><div class="ovS" style="text-align:left;margin:0 0 6px">Get both abilities to level 2 and the fusion can show up in your card picks.</div>${Object.keys(CARDS).filter(k=>CARDS[k].k==='f').map(k=>{const c=CARDS[k];return`<div class="hw"><div class="ic">${ico(c.i)}</div><div><b style="color:var(--teal)">${esc(c.n)}</b> <span style="color:var(--dim);font-size:12px">${c.req.map(r=>esc(CARDS[r].n)).join(' + ')}</span><br>${esc(c.d())}</div></div>`}).join('')}</details>
  <details class="cdx"><summary class="sect">Relics</summary>${Object.keys(CARDS).filter(k=>CARDS[k].k==='r').map(k=>{const c=CARDS[k];return`<div class="hw"><div class="ic" style="color:var(--org)">${ico(c.i)}</div><div><b style="color:var(--org)">${esc(c.n)}</b><br>${esc(c.d())}</div></div>`}).join('')}</details>
  <details class="cdx"><summary class="sect">Enemies · ${Object.keys(EN).filter(k=>G.seen[k]).length}/${Object.keys(EN).length} met</summary>${Object.keys(EN).map(k=>{const e=EN[k];if(!G.seen[k])return`<div class="hw" style="opacity:.55"><div class="ic" style="color:var(--dim)">${ico('mystery')}</div><div><b>???</b> <span style="color:var(--dim);font-size:12px">${e.wt?'from wave '+e.w0:'rare'}</span><br>Not met yet.</div></div>`;return`<div class="hw"><div class="ic"><span class="orb" style="color:${e.col};width:22px;height:22px"></span></div><div><b style="color:${e.col}">${e.name}</b>${e.w0>1?` <span style="color:var(--dim);font-size:12px">from wave ${e.w0}</span>`:''}<br>${esc(e.d)}</div></div>`}).join('')}</details>
  <details class="cdx"><summary class="sect">Bosses · ${BOSSES.filter(b=>G.seen['boss_'+b.id]).length}/${BOSSES.length} met</summary><div class="ovS" style="text-align:left;margin:0 0 6px">Below 25% health every boss enters a desperate final phase.</div>${BOSSES.map((b,i)=>!G.seen['boss_'+b.id]?`<div class="hw" style="opacity:.55"><div class="ic" style="color:var(--dim)">${ico('skull')}</div><div><b>???</b> <span style="color:var(--dim);font-size:12px">wave ${(i+1)*10}</span><br>Not met yet.</div></div>`:`<div class="hw"><div class="ic" style="color:${b.col}">${ico('skull')}</div><div><b style="color:${b.col}">${b.name}</b> <span style="color:var(--dim);font-size:12px">wave ${(i+1)*10}</span><br>${esc(b.d)}</div></div>`).join('')}</details>
  <details class="cdx"><summary class="sect">Credits</summary><div class="ovS" style="text-align:left;margin:0">Typefaces: Bungee by David Jonathan Ross and Rubik by Hubert and Fischer, Meir Sadan and Cyreal, both under the SIL Open Font License 1.1. Icons: Phosphor Icons, MIT licence.</div></details></div>`);
}
function openSettings(){
  const seg=(k,opts)=>`<div class="seg">${opts.map(([v,l])=>`<button data-k="${k}" data-v="${v}" class="${String(G.set[k])===String(v)?'on':''}">${l}</button>`).join('')}</div>`;
  const full=isFull();
  openSheet('Settings',`${DESK?`<div class="sect" style="margin-top:0">Display</div><div class="setrow">Window <div class="seg"><button id="sFull" class="${full?'on':''}">Fullscreen</button><button id="sWin" class="${full?'':'on'}">Windowed</button></div></div>`:''}
  <div class="sect"${DESK?'':' style="margin-top:0"'}>Sound</div><div class="setrow">Sound effects ${seg('sfx',[[1,'On'],[0,'Off']])}</div><div class="setrow">Music ${seg('music',[[0,'Off'],[.4,'Low'],[.7,'High']])}</div>${IOSDEV?'<div class="ovS" style="text-align:left;margin:0 2px 10px">No sound? Check the silent switch on the side of your device, or Silent Mode in Control Centre. The game stays quiet when it is on.</div>':''}
  <div class="sect">Play</div><div class="setrow">Aiming ${seg('aim',[['pull','Pull back'],['push','Push']])}</div><div class="setrow">Screen shake ${seg('shake',[[1,'On'],[0,'Off']])}</div><div class="setrow">Damage numbers ${seg('nums',[[1,'On'],[0,'Off']])}</div><div class="setrow">Screen flashes ${seg('flash',[[1,'Full'],[0,'Soft']])}</div><div class="setrow">Graphics ${seg('gfx',[['auto','Auto'],['high','High'],['low','Low']])}</div>${COARSE?`<div class="setrow">Vibration ${seg('haptics',[[1,'On'],[0,'Off']])}</div><div class="setrow">STORM button ${seg('storm',[['L','Left'],['R','Right']])}</div>`:''}${NAT?`<div class="setrow">Daily reminder <div class="seg"><button id="sRemOn" class="${G.set.remind?'on':''}">On</button><button id="sRemOff" class="${G.set.remind?'':'on'}">Off</button></div></div>`:''}
  <div class="sect">Save backup</div><div class="ovS" style="text-align:left">${DESK?'Your progress is saved on this computer. A save code is a text copy of it: use it as a backup, or to move progress between devices.':NAT?'Your progress is saved on this device. A save code is a text copy of it: use it as a backup, or to move progress to another device.':'On iPhone, tap Share then <b>Add to Home Screen</b> for full-screen play. The Home Screen app starts with its own empty save, so copy your save code here first and load it there.'}</div>
  <div class="row"><button class="btn" id="sExp">Copy save code</button><button class="btn" id="sImp">Load save code</button></div>
  <div class="sect">Stats</div><div class="ovS" style="text-align:left">Runs ${G.tot.runs} · Wins ${G.wins} · Kills ${fmt(G.tot.kills)} · Best chain ${G.bestChain} · Bosses ${G.tot.bosses} · Time played ${Math.round(G.tot.time/60)} min${G.bestScore?` · Best score ${fmt(G.bestScore)}`:""}${G.rushWins?` · Boss Rush clears ${G.rushWins}${G.rushTime?` (best ${Math.floor(G.rushTime/60)}:${String(G.rushTime%60).padStart(2,"0")})`:""}`:""} · Perfect re-flicks ${fmt(G.tot.perfects||0)}</div>
  ${NAT||telAvail()?'<div class="sect">About</div>'+(telAvail()?'<div class="setrow">Play statistics '+seg('stats',[[1,'On'],[0,'Off']])+'</div><div class="ovS" style="text-align:left;margin:0 2px 10px">Anonymous numbers about how the game is played, such as waves reached and errors. No name, no account, no ads.'+(G.tid?' Install number: '+esc(G.tid):'')+'</div>':'')+(NAT?'<div class="row"><button class="btn" id="sRate">Rate Flickstorm</button><button class="btn" id="sPriv">Privacy policy</button></div>':''):''}<div class="sect">Danger zone</div><button class="btn red" id="sReset" style="width:100%">Reset all progress</button>`);
  document.querySelectorAll('#shB .seg button[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k,v=b.dataset.v;if(k==='stats'&&+v===0){tel('stats_off',{});telFlush(false)}G.set[k]=isNaN(+v)?v:+v;applyVol();if(k==='gfx')applyGfx();save();sfx('ui');openSettings()});
  if(DESK){$('sFull').onclick=()=>{setFull(true);sfx('ui');setTimeout(openSettings,250)};$('sWin').onclick=()=>{setFull(false);sfx('ui');setTimeout(openSettings,250)}}
  $('sExp').onclick=()=>{save();let code='';try{const u8=new TextEncoder().encode(JSON.stringify(G));let bs='';for(let i=0;i<u8.length;i++)bs+=String.fromCharCode(u8[i]);code='FS1:'+btoa(bs)}catch(e){return}
    const fallback=()=>askText('Save code','Copy this code and keep it somewhere safe.',code,'Copy');
    try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(code).then(()=>toast(ico('check')+' Save code copied. Paste it somewhere safe.',2600,true),fallback);else fallback()}catch(e){fallback()}sfx('ui')};
  $('sImp').onclick=()=>askText('Load save code','Paste your save code. It starts with FS1:','','Load',raw=>{if(!raw)return;
    try{const t=raw.trim();if(!t.startsWith('FS1:'))throw 0;const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.slice(4).replace(/\s+/g,'')),ch=>ch.charCodeAt(0))));if(!o||o.v!==1||typeof o.gold!=='number'||!isFinite(o.gold)||/[<>]/.test(JSON.stringify(o)))throw 0;
      ask('Load this save?',`Best wave ${o.best|0}, ${fmt(o.gold)} gold. It replaces the progress on this device.`,'Load','Cancel',()=>{/* a loaded code replaces both copies outright, whatever their play time */LOADED=false;try{localStorage.setItem(SKEY,JSON.stringify(o))}catch(e){}if(FSD){try{FSD.writeSaveSync(JSON.stringify(o))}catch(e){}}location.reload()},true)}catch(e){tell('That code did not work','Copy the whole code, including the FS1: at the start.')}});
  if($('sRemOn')){$('sRemOn').onclick=()=>{sfx('ui');remEnable(openSettings)};$('sRemOff').onclick=()=>{sfx('ui');G.set.remind=0;save();remSync();tel('remind',{on:0,from:'settings'});openSettings()}}
  if($('sRate'))$('sRate').onclick=()=>{sfx('ui');tel('rate_open',{});nat('AppReview','openAppStore',{appId:'6847053475'}).catch(()=>{})};
  if($('sPriv'))$('sPriv').onclick=()=>ask('Privacy',telAvail()?'Flickstorm has no accounts and no ads. It sends anonymous play statistics (such as waves reached and errors) to help improve the game; you can turn this off in Settings. Your progress is stored only on this device.':'Flickstorm collects no personal data. It has no accounts, no ads and no analytics, and it never connects to the internet. Your progress is stored only on this device.','Full policy','Close',()=>{try{const a=document.createElement('a');a.href='https://alih552.github.io/flickstorm/privacy.html';a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove()}catch(e){}});
  $('sReset').onclick=()=>ask('Erase all progress?','Every unlock, upgrade and record will be deleted.','Erase','Cancel',()=>ask('Are you sure?','This cannot be undone.','Erase everything','Cancel',()=>{G=defG();G.hints={intro:1};save();if(FSD){try{FSD.writeSaveSync(JSON.stringify(G))}catch(e){}}LOADED=false;location.reload()},true),true);
}

/* ---------- trophies + skins ---------- */
function checkAch(){const got=[];for(const a of ACH){if(G.ach[a.id])continue;let ok=false;try{ok=a.c(G)}catch(e){}if(!ok)continue;G.ach[a.id]=1;if(a.rw.gold)G.gold+=a.rw.gold;if(a.rw.skin)G.skins[a.rw.skin]=1;got.push(a);steamAch(a.id)}if(got.length)save();return got}
const achRw=a=>a.rw.skin?`Skin: ${SKINS[a.rw.skin].n}`:gd(a.rw.gold);
function openTrophies(){checkAch();
  const own=Object.keys(SKINS).filter(k=>G.skins[k]),n=ACH.filter(a=>G.ach[a.id]).length;
  const sk=`<div class="sect" style="margin-top:0">Comet skin</div><div class="skins">${Object.keys(SKINS).map(k=>{const s=SKINS[k],o=!!G.skins[k],col=s.col==='rainbow'?'conic-gradient(#ff5d8f 0 20%,#ffe95c 0 40%,#9dff7a 0 60%,#5ce1ff 0 80%,#c58bff 0)':s.col||(HEROES[G.hero]||HEROES.nova).col;return`<button class="skin ${G.skin===k?'on':''} ${o?'':'lock'}" data-k="${k}"><span style="background:${col}"></span>${o?s.n:ico('lock')}</button>`}).join('')}</div>`;
  const rows=ACH.map(a=>{const d=!!G.ach[a.id];return`<div class="mrow ach ${d?'done':''}"><div class="nm">${ico('trophy')} ${esc(a.n)}</div><div class="ft"><span>${esc(a.d)}</span><span style="color:${a.rw.skin?'var(--org)':'var(--yel)'};white-space:nowrap">${achRw(a)}</span></div></div>`}).join('');
  const hist=(G.hist||[]).slice().reverse().map(r=>`<div class="hrun"><b>W${r.w}</b><span class="orb" style="color:${(HEROES[r.h]||HEROES.nova).col};width:14px;height:14px"></span><span>${esc((HEROES[r.h]||HEROES.nova).name)}${r.r?' '+ico('skull'):''}${r.d?' '+ico('sun'):''}${r.heat?' '+ico('heat')+r.heat:''}</span><span>lv ${r.lv} · ×${r.ch} · ${gd(r.g)}</span><span class="hr">${/^[a-z0-9,]+$/.test(r.rel||'')?relIcons(r.rel.split(',')):''} ${esc(SRCN[r.top]||'')}</span></div>`).join('');
  openSheet('Trophies',`${sk}${hist?`<div class="sect">Recent runs</div><div class="hist">${hist}</div>`:''}<div class="sect">Trophies · ${n}/${ACH.length}</div>${rows}`);
  document.querySelectorAll('#shB .skin').forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(!G.skins[k]){sfx('deny');toast('Earn the matching trophy to unlock this skin',1800,true);return}G.skin=k;save();sfx('pick');openTrophies()});
}

/* ---------- missions ---------- */
function mStat(m){const t=MT.find(x=>x.k===m.k);return t}
function mProg(m){const t=mStat(m);if(!t)return 0;return t.stat?(G.tot[t.stat]||0)-m.base:(m.p||0)}
function newMission(exclude){const ks=MT.filter(t=>!exclude.includes(t.k));const t=pick(ks);const tier=Math.min(t.n.length-1,(G.mdone/3|0)+ri(0,1));return{k:t.k,tier,n:t.n[tier],base:t.stat?(G.tot[t.stat]||0):0,p:0}}
function ensureMissions(){G.missions=(G.missions||[]).filter(m=>m&&mStat(m));while(G.missions.length<3)G.missions.push(newMission(G.missions.map(m=>m.k)))}
function mReward(m){return Math.round(60*Math.pow(m.tier+1,1.55))}
function mbest(k,v){for(const m of G.missions||[])if(m.k===k&&v>(m.p||0))m.p=v}
function checkMissions(){ensureMissions();return G.missions.filter(m=>mProg(m)>=m.n&&!m.told&&(m.told=1)).map(m=>mStat(m).t(m.n))}
function openMissions(){
  ensureMissions();
  const rows=G.missions.map((m,i)=>{const t=mStat(m),p=Math.min(m.n,mProg(m)),ok=p>=m.n;return`<div class="mrow"><div class="nm">${esc(t.t(m.n))}</div><div class="mbar"><i style="width:${(p/m.n*100).toFixed(1)}%"></i></div><div class="ft"><span>${fmt(p)} / ${fmt(m.n)}</span>${ok?`<button class="buy" data-i="${i}">Claim ${ico('gold')} ${mReward(m)}</button>`:gd(mReward(m))}</div></div>`}).join('');
  openSheet('Missions',`<div class="ovS" style="text-align:left;margin-top:0">Complete missions for gold. New ones get harder and pay more.</div>${rows}<div class="ovS">Missions completed: ${G.mdone}</div>`);
  document.querySelectorAll('#shB .buy[data-i]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i,m=G.missions[i];if(mProg(m)<m.n)return;G.gold+=mReward(m);G.mdone++;G.missions.splice(i,1);G.missions.push(newMission(G.missions.map(x=>x.k).concat(m.k)));save();sfx('jackpot');openMissions()});
}

/* ---------- retention: streak, next goals, sharing, reminders, rating ---------- */
const SITE='https://alih552.github.io/flickstorm/';
const IOSDEV=(()=>{try{return /iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}catch(e){return false}})();
/* public web copy (the one on the site): it points players at the store apps. IOS_LIVE: set true once the App Store version is out. */
const PUB=!NAT&&!DESK&&(/(^|\.)github\.io$/.test(location.hostname)||/[?&]pub=1/.test(location.search)),IOS_LIVE=false;
function storeUrl(src){const ua=navigator.userAgent||'';if(/Android/i.test(ua))return'https://play.google.com/store/apps/details?id=com.flickstorm.game&referrer='+encodeURIComponent('utm_source=webgame&utm_medium='+src);if(IOS_LIVE&&/iP(hone|od|ad)/.test(ua))return'https://apps.apple.com/app/id6847053475';return SITE+'?from='+src}
function getApp(id,src){return'<a id="'+id+'" href="'+storeUrl(src)+'" target="_blank" rel="noopener">Get the free app</a>'}
const STRK_MS={3:1.5,7:2,14:2.5,30:3,60:3,100:4};
const dayGap=k=>{if(!k)return 99;const p=String(k).split('-').map(Number);if(p.length!==3||p.some(isNaN))return 99;const a=new Date(p[0],p[1]-1,p[2]),n=new Date();n.setHours(0,0,0,0);return Math.round((n-a)/864e5)};
/* the Daily Cache streak forgives one missed day, at most once every five days of streak */
function streakNext(){const d=G.daily;if(!d||!d.streak)return{s:1};const gp=dayGap(d.last),s=d.streak|0;if(gp===1)return{s:Math.min(999,s+1)};if(gp===2&&s>=2&&s-(d.fz||-9)>=5)return{s:Math.min(999,s+1),saved:1};return{s:1}}
const HGOAL={ember:g=>[g.best,10],volt:g=>[g.bestChain,30],titan:g=>[Math.min(g.best,21),21],rico:g=>[g.tot.bounces|0,1500],sage:g=>[g.tot.relics|0,5],jinx:g=>[g.tot.chests|0,12]};
/* what to aim for next: things that are ready first, then the goals closest to done */
function nextGoals(skipRift){const out=[],meta=(G.tot.ends|0)>0||G.best>0;if(!meta)return out;
  const pr=[];ensureMissions();
  const rdyM=G.missions.filter(m=>mProg(m)>=m.n);if(rdyM.length)out.push({k:'mis',ic:'check',t:rdyM.length>1?rdyM.length+' mission rewards ready':'Mission reward ready',s:mStat(rdyM[0]).t(rdyM[0].n),rdy:1});
  for(const m of G.missions){const p=mProg(m);if(p<m.n)pr.push({k:'mis',ic:'check',t:mStat(m).t(m.n),s:fmt(Math.max(0,p))+' / '+fmt(m.n)+' · '+mReward(m)+' gold',p:Math.max(0,p)/m.n})}
  const hr=Object.keys(HEROES).filter(id=>!G.heroes[id]);const free=hr.filter(id=>HEROES[id].ach(G));
  if(free.length)out.push({k:'hero',ic:'star',t:'New hero ready: '+HEROES[free[0]].name,s:'Unlock free in Heroes',rdy:1});
  if(dailyReady()){const sn=streakNext();out.push({k:'cache',ic:'gift',t:'Daily Cache is ready',s:sn.s>1?'Day '+sn.s+' streak'+(STRK_MS[sn.s]?' · milestone reward':''):'Free, once a day',rdy:1})}
  const d=dailySpec();if(!skipRift&&!(G.dailyBest||{})[d.key])out.push({k:'rift',ic:'sun',t:'Daily Rift · '+HEROES[d.hero].name,s:'First run today pays bonus gold',rdy:1});
  const fs=forgeStored();if(G.forge.lvl&&fs>=forgeRate(G.forge.lvl)*5)out.push({k:'forge',ic:'forge',t:'Star Forge',s:fmt(fs)+' gold waiting',rdy:1});
  if(!free.length){let b=null;for(const id of hr){const f=HGOAL[id];if(!f)continue;const v=f(G),p=Math.min(.999,v[0]/v[1]);if(!b||p>b.p)b={k:'hero',ic:'star',t:'Unlock '+HEROES[id].name+': '+HEROES[id].unlock.toLowerCase(),s:fmt(Math.min(v[0],v[1]))+' / '+fmt(v[1]),p}}if(b)pr.push(b)}
  const open=WS.filter(w=>(G.ws[w.id]||0)<w.max);if(open.length&&!open.some(w=>wsCost(w,G.ws[w.id]||0)<=G.gold)){const w=open.slice().sort((a,b)=>wsCost(a,G.ws[a.id]||0)-wsCost(b,G.ws[b.id]||0))[0],c=wsCost(w,G.ws[w.id]||0);pr.push({k:'ws',ic:'gold',t:'Workshop: '+w.name,s:fmt(c-G.gold)+' more gold',p:Math.min(.999,G.gold/c)})}
  if(G.best<10)pr.push({k:'play',ic:'skull',t:'Reach wave 10 and beat the first boss',s:'Best wave '+G.best+' / 10',p:G.best/10});
  else if(G.best<20&&G.heatMax<1)pr.push({k:'play',ic:'heat',t:'Reach wave 20 to unlock Heat',s:'Best wave '+G.best+' / 20',p:G.best/20});
  pr.sort((a,b)=>b.p-a.p);return out.concat(pr)}
let NXL=[];
function nextUpHtml(n,skipRift){NXL=nextGoals(skipRift).slice(0,n);if(!NXL.length)return'';return'<div class="nx"><div class="sect">Next up</div>'+NXL.map((x,i)=>'<button class="nxr'+(x.rdy?' rdy':'')+'" id="nx'+i+'_'+x.k+'"><span class="ic">'+ico(x.ic)+'</span><span class="tx"><b>'+esc(x.t)+'</b><span>'+esc(x.s)+'</span>'+(x.rdy?'':'<span class="mbar"><i style="width:'+(x.p*100).toFixed(1)+'%"></i></span>')+'</span>'+(x.k==='play'?'':'<span class="go">'+ico('arrowR')+'</span>')+'</button>').join('')+'</div>'}
function goalAct(k,over){const home=()=>{if(over){closeOv();showHome()}};sfx('ui');
  if(k==='cache'){home();openDaily()}else if(k==='rift'){if(over){closeOv();state='home'}startDaily()}else if(k==='mis'){home();openMissions()}else if(k==='hero'){home();openHeroes()}else if(k==='ws'){home();openWorkshop()}else if(k==='forge'){home();openForge()}}
function wireNextUp(over){document.querySelectorAll(over?'#ovc .nxr':'#home .nxr,#home .goal').forEach(b=>{const k=(b.id||'').split('_')[1];if(k==='play'){b.disabled=true;return}b.onclick=()=>{if(over&&!ovReady())return;unlockAudio();goalAct(k,over)}})}
/* one line on the home screen: the goal closest to done */
function goalLine(){const x=nextGoals(true).filter(q=>!q.rdy&&q.k!=='ws')[0];if(!x)return'';return'<button class="goal" id="gl0_'+x.k+'"><b>Next goal</b> '+esc(x.t)+' <i>'+esc(x.s.split(' · ')[0])+'</i></button>'}
function shareRun(){const h=(HEROES[R.hero]||HEROES.nova).name,sc=runScore();let url=SITE,head='Flickstorm';
  if(R.daily){const p=String(R.daily).split('-'),iso=p[0]+'-'+String(p[1]).padStart(2,'0')+'-'+String(p[2]).padStart(2,'0');head='Flickstorm Daily Rift '+iso;url=SITE+'?rift='+iso+'&h='+encodeURIComponent(h)+'&w='+R.wave+'&s='+sc}
  const body=head+'\n'+h+' · wave '+R.wave+' · chain ×'+R.bestChain+' · '+sc.toLocaleString('en-US')+' points\nCan you beat it?';
  tel('share',{mode:R.rush?'rush':R.daily?'daily':'normal',wave:R.wave});
  const copy=()=>{const all=body+'\n'+url;try{navigator.clipboard.writeText(all).then(()=>toast(ico('check')+' Copied. Paste it anywhere.',2000,true),()=>askText('Share','Copy this text:',all,'Copy'))}catch(e){askText('Share','Copy this text:',all,'Copy')}};
  if(NAT){nat('Share','share',{title:'Flickstorm',text:body,url,dialogTitle:'Share your run'}).catch(e=>{if(!/cancel/i.test(String(e&&e.message||e)))copy()});return}
  try{if(navigator.share){navigator.share({title:'Flickstorm',text:body,url}).catch(()=>{});return}}catch(e){}
  copy()}
/* reminders: local notifications only, opt-in, at most four after the last session (next day, Star Forge full, day 3, day 7) */
const REM_IDS=[7101,7102,7103,7104];
function remAt(days){const now=new Date(),t=new Date(now.getFullYear(),now.getMonth(),now.getDate()+days,now.getHours(),now.getMinutes());const mins=t.getHours()*60+t.getMinutes(),cl=Math.max(600,Math.min(1230,mins));t.setHours(Math.floor(cl/60),cl%60,0,0);return t}
function remList(){const L=[],mk=(id,at,title,body)=>L.push({id,title,body,schedule:{at},smallIcon:'ic_stat_flick',iconColor:'#FFD23F',isExactNotification:false});
  const rift=d=>{const s=dailySpec(d),m=DMODS.find(x=>x.id===s.mod);return HEROES[s.hero].name+(m?' with '+m.n:'')};
  const t1=remAt(1),st=G.daily&&dayGap(G.daily.last)===0?G.daily.streak|0:0;
  mk(REM_IDS[0],t1,'A new Daily Rift is open','Today: '+rift(t1)+'. '+(st>=1?'Day '+(st+1)+' of your streak is waiting.':'Your Daily Cache is ready too.'));
  if(G.forge.lvl>0){let f=new Date((G.forge.t<=Date.now()?G.forge.t:Date.now())+36e6);if(f.getHours()>=22)f=new Date(f.getFullYear(),f.getMonth(),f.getDate()+1,9,0);else if(f.getHours()<9)f.setHours(9,0,0,0);
    if(f-Date.now()>54e5&&Math.abs(f-t1)>72e5)mk(REM_IDS[1],f,'Star Forge is full',fmt(forgeRate(G.forge.lvl)*10)+' gold is ready to collect.')}
  const t3=remAt(3);mk(REM_IDS[2],t3,'The Rift has changed','Today: '+rift(t3)+'. Your comet is ready.');
  const t7=remAt(7);mk(REM_IDS[3],t7,'Flickstorm','A week of new Rifts has gone by. Today: '+rift(t7)+'.');
  return L}
let remBusy=false,remAgain=false;
function remSync(){if(!NAT)return;if(remBusy){remAgain=true;return}remBusy=true;const done=()=>{remBusy=false;if(remAgain){remAgain=false;remSync()}};
  nat('LocalNotifications','cancel',{notifications:REM_IDS.map(id=>({id}))}).catch(()=>{}).then(()=>{if(!G.set.remind)return;let L=[];try{L=remList()}catch(e){telErr('remList: '+(e&&e.message||e))}if(L.length)return nat('LocalNotifications','schedule',{notifications:L})}).catch(()=>{}).then(done)}
function remEnable(cb){nat('LocalNotifications','requestPermissions').then(r=>{const ok=!!r&&r.display==='granted';G.set.remind=ok?1:0;save();tel('remind',{on:ok?1:0});if(ok){remSync();toast(ico('check')+' Reminder on. One a day at most.',2400,true)}else tell('Reminders are off','Notifications are blocked for Flickstorm in your device settings.');if(cb)cb()}).catch(()=>{G.set.remind=0;save();if(cb)cb()})}
function remOffer(){if(!NAT||G.hints.rem||G.set.remind)return;G.hints.rem=1;save();tel('remind_offer',{});ask('Get a reminder tomorrow?','One notification when your next Daily Cache and a new Daily Rift are ready. You can switch it off in Settings.','Remind me','No thanks',()=>remEnable(()=>{if(state==='home')renderHome2()}))}
/* store rating: the system's own prompt, after a good moment, once per version, never before a few runs */
function maybeRate(why){if(!NAT||!why)return;const r=G.rate||(G.rate={});if(r.v===VERSION||(r.n|0)>=3||(G.tot.ends|0)<5)return;r.v=VERSION;r.n=(r.n|0)+1;r.t=Date.now();save();tel('rate_prompt',{why});setTimeout(()=>{if(state==='over')nat('AppReview','requestReview').catch(()=>{})},1600)}
function remInit(){if(!NAT)return;/* reminders follow the device permission; a tap on one is counted */
  if(G.set&&G.set.remind)nat('LocalNotifications','checkPermissions').then(r=>{if(!r||r.display!=='granted'){G.set.remind=0;save()}remSync()}).catch(()=>{});
  try{const C=window.Capacitor,P=C.Plugins&&C.Plugins.LocalNotifications,cb=e=>{try{tel('notif_open',{id:e&&e.notification&&e.notification.id|0})}catch(x){}};if(P&&P.addListener)P.addListener('localNotificationActionPerformed',cb);else if(C.addListener)C.addListener('LocalNotifications','localNotificationActionPerformed',cb)}catch(e){}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)remSync()})}

/* ---------- updates ---------- */
function checkUpdate(){if(DESK||NAT||location.protocol==='file:')return;try{fetch('index.html?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>{const m=/game\.js\?v=(\d+)/.exec(t||'');if(m&&+m[1]>BUILD){try{if(sessionStorage.fsUpd===m[1])return;sessionStorage.fsUpd=m[1]}catch(e){}if(state==='play'||state==='cards'||state==='pause'||state==='over'){updatePending=true}else{save();location.reload()}}}).catch(()=>{})}catch(e){}}

/* ---------- boot ---------- */
document.addEventListener('touchend',unlockAudio,{passive:true});document.addEventListener('click',unlockAudio);cv.addEventListener('pointerup',unlockAudio);
load();LOADED=true;
/* phone app: if the web view's storage came back empty, restore the copy kept in the app's preferences */
if(NAT){let has=false;try{has=!!localStorage.getItem(SKEY)}catch(e){}if(!has)nat('Preferences','get',{key:SKEY}).then(r=>{const v=r&&r.value;if(!v||/[<>]/.test(v))return;let s=null;try{s=JSON.parse(v)}catch(e){}if(!s||s.v!==1)return;try{if(sessionStorage.fsNatR)return;sessionStorage.fsNatR='1'}catch(e){return}LOADED=false;try{localStorage.setItem(SKEY,v)}catch(e){return}location.reload()}).catch(()=>{})
  /* Android back button: close what is open, pause a run, otherwise leave the app in the background */
  {const onBack=()=>{if(state==='cards'&&$('dlg').hidden&&$('sheet').hidden)return;if(!backAction())nat('App','minimizeApp').catch(()=>{})};try{const C=window.Capacitor,A=C.Plugins&&C.Plugins.App;if(A&&A.addListener)A.addListener('backButton',onBack);else if(C.addListener)C.addListener('App','backButton',onBack)}catch(e){}}}
if(G.rushPay){G.gold+=G.rushPay;delete G.rushPay;save()}ensureMissions();applyGfx();
if(G.run&&!HEROES[G.run.hero])G.run=null;
showHome();remInit();
/* web: a link ending in ?rift=1 offers today's Daily Rift straight away */
if(!NAT&&!DESK&&/[?&]rift=/.test(location.search)){try{history.replaceState(null,'',location.pathname)}catch(e){}const d=dailySpec(),m=DMODS.find(x=>x.id===d.mod);tel('rift_link',{});ask('Daily Rift','Everyone gets the same run today: <b>'+HEROES[d.hero].name+'</b>'+(m?' with '+m.n:'')+'. How far can you get?'+(G.run?'<br>Your saved run will be lost.':''),'Start','Not now',()=>{G.run=null;newRun(d.hero,null,d)})}
if(!G.hints.intro||!G.hints.new46){G.hints.intro=1;G.hints.new46=1;save()}
if(FSD){for(const a of ACH)if(G.ach[a.id])steamAch(a.id);try{FSD.onFullscreenChange(()=>{if(state==='home'&&!$('sheet').hidden&&$('shT').textContent==='Settings')openSettings()})}catch(e){}}
requestAnimationFrame(frame);
setTimeout(checkUpdate,1500);
try{if(!DESK&&!NAT&&'serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
setInterval(()=>{if(state==='home'&&$('sheet').hidden&&$('dlg').hidden&&!document.querySelector('#home .padf'))renderHome2()},30000);

/* ---------- touch feel: light haptic ticks for flicks, kills and presses (touch devices, when Vibration is on) ---------- */
(function(){if(!COARSE)return;const W=window,pre=(n,fn)=>{const f=W[n];if(typeof f!=='function')return;W[n]=function(){try{fn.apply(this,arguments)}catch(e){}return f.apply(this,arguments)}};
  let kt=0;pre('sfx',n=>{if(n==='deny'||n==='empty')hapticN('WARNING');else if(n==='levelup'||n==='buy'||n==='chest')haptic(26);else if(n==='jackpot'||n==='legend')haptic(45)});pre('killEnemy',()=>{const t=performance.now();if(t-kt>120){kt=t;haptic(8)}});pre('pickCard',()=>haptic(24));pre('pickDoor',()=>haptic(24));pre('waveCleared',()=>haptic(30));
  document.addEventListener('pointerdown',e=>{const b=e.target&&e.target.closest&&e.target.closest('button,.chip');if(b&&!b.disabled&&state!=='play')haptic(8)},true)})();

/* ---------- play statistics hooks: the game's own functions are wrapped here, nothing inside them changes ---------- */
(function(){if(!telAvail())return;
  const W=window,wrap=(n,before,after)=>{const f=W[n];if(typeof f!=='function')return;W[n]=function(){let c;try{c=before?before.apply(this,arguments):1}catch(e){}const r=f.apply(this,arguments);try{if(after&&c)after.call(this,c,arguments,r)}catch(e){}return r}};
  const mode=()=>R.rush?'rush':R.daily?'daily':'normal';
  const once=k=>{G.tf=G.tf||{};if(G.tf[k])return;G.tf[k]=1;tel('first',{step:k,sec:Math.round((Date.now()-(G.t0||Date.now()))/1000),runs:G.tot.runs|0});save()};
  const cards=()=>Object.keys(R.cards||{}).map(k=>k+R.cards[k]).join(',').slice(0,300);
  wrap('newRun',null,(c,a)=>{TEL.run={t:Date.now()};if(a[1])tel('run_resume',{hero:R.hero,wave:R.wave|0,mode:mode()});else{tel('run_start',{hero:R.hero,heat:R.heat|0,mode:mode()});once('run');if((G.tot.runs|0)>=1)once('run2')}});
  wrap('startWave',null,()=>{TEL.wv={t:Date.now(),hp:R.hp,k:R.kills,f:TEL.fc}});
  wrap('waveCleared',null,()=>{const v=TEL.wv||{t:Date.now(),hp:R.hp,k:R.kills,f:TEL.fc},s=Math.max(1,(Date.now()-v.t)/1000);tel('wave_end',{wave:WV.w,boss:WV.boss?1:0,ev:WV.ev||'',mode:mode(),dur:Math.round(s),hp:R.hp,maxhp:S.maxHp,lost:Math.max(0,v.hp-R.hp),kills:R.kills-v.k,chain:R.bestChain,lvl:R.level,gold:R.gold,fps:Math.round((TEL.fc-v.f)/s)});once('wave')});
  wrap('flick',()=>{once('flick');return 1},null);
  wrap('killEnemy',()=>{once('kill');return 1},null);
  wrap('pickCard',o=>{tel('card_pick',{id:o.id,t:o.t|0,wave:R.wave,lvl:R.level});once('card');return 1},null);
  wrap('pickDoor',d=>{tel('door_pick',{k:d.k||'',ev:d.ev||'',rew:d.rew||'',wave:R.wave});return 1},null);
  wrap('buyDeal',d=>({g:R.gold,id:d.id}),c=>{if(R.gold<c.g||mBought.has(c.id))tel('deal_buy',{id:c.id,wave:R.wave,cost:c.g-R.gold})});
  wrap('showChest',null,()=>tel('chest',{wave:R.wave}));
  wrap('bossDeath',null,(c,a)=>tel('boss_kill',{wave:R.wave,boss:(a[0]&&(a[0].name||a[0].type))||'',mode:mode()}));
  wrap('gameOver',()=>state!=='over',()=>{tel('run_end',{result:R.hp<=0?'death':R.won?'win':'quit',wave:R.wave,lvl:R.level,hero:R.hero,heat:R.heat|0,mode:mode(),dur:Math.round(R.time||0),kills:R.kills,chain:R.bestChain,bosses:R.bosses,gold:R.gold,cause:R.hp<=0?(R.lastHit||''):'',score:runScore(),cards:cards(),hurt:JSON.stringify(HURTLOG).slice(0,200)});if(R.hp<=0)once('death');telFlush(false)});
  wrap('showVictory',null,()=>tel('run_win',{hero:R.hero,heat:R.heat|0,dur:Math.round(R.time||0),cards:cards()}));
  wrap('showRushWin',null,()=>tel('rush_win',{hero:R.hero,dur:Math.round(R.rt||R.time||0)}));
  wrap('leaveRun',()=>{tel('run_leave',{wave:R?R.wave|0:0,state:state});return 1},null);
  wrap('openSheet',null,(c,a)=>tel('screen',{name:String(a[0]||'').slice(0,24)}));
  document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button[id],a[id]');if(b&&b.id&&b.id!=='shX')tel('tap',{id:b.id,state:state})},true);
  telInit();G.ns=(G.ns|0)+1;tel('app_open',{first:G.ns===1?1:0,saved:G.run?1:0,gold:G.gold|0,heroes:Object.keys(G.heroes||{}).length});save()})();
