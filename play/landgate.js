'use strict';
/* Flickstorm 2.0b "Roads", lane G: the Land Gate screen (PLAN-2.0 section 6 "Land Gate"), flag `lands`.
   After a route player's wave-10 and wave-20 boss (once the relic pick, the merchant and every chest are done, before the door
   and the Victory Lap) the inter phase holds through the 'flow' claim and this screen offers the two lands lnGateOpts() names.
   It only talks to lane R's route engine (lands.js) through the contract: lnGateDue(), lnGateOpts(), lnGatePick(land) and
   lnRouteLine(). Without those functions, or when lnGateDue() is false, nothing here runs: the game is 2.0.16.
   Never in the Daily Rift, Boss Rush or practice. Escape and Android Back do nothing on this screen (state 'cards', no back
   button): the choice cannot be skipped. A tap picks after the 0.38 s card guard (ovReady). No rnd() anywhere in this file. */

/* per land: its rule in one line (the hazard banners' own lines where the game has them) and the hazard icon */
const LG_LAND=[
  {r:N_('No hazards'),i:'calm'},
  {r:N_('ice fields let you glide'),i:'frost'},
  {r:N_('lava vents erupt on anything slow'),i:'fire'},
  {r:N_('portals teleport your comet'),i:'warpcore'},
  /* cycle 84: Bumper Works (land 4), with its own hand-drawn flipper icon (icons.js) */
  {r:N_('flippers bat you back up, mind the drain'),i:'flipper'}];
let lgOn=0,lgW=-1,lgOpts=null,lgCss=0;
const LGI={};
const lgApi=()=>typeof lnGateDue==='function'&&typeof lnGateOpts==='function'&&typeof lnGatePick==='function';
/* the gate's run rules on top of lane R's: a normal run with the lands flag, never the Daily Rift, Boss Rush or practice */
const lgRun=()=>!!R&&!R.daily&&!R.rush&&!R.prac&&v2r('lands');
/* the land's floor as a small picture: floorDraw (mulberry decals, no rnd()) baked once per land into a data URL */
function lgSwatch(l){
  if(LGI[l]!==undefined)return LGI[l];
  LGI[l]='';
  try{if(!FLOOR[l])return'';const W=176,H=96,q=2,z=.62,c=document.createElement('canvas');c.width=W*q;c.height=H*q;const x=c.getContext('2d');
    x.setTransform(q*z,0,0,q*z,W*q/2-AW/2*q*z,H*q/2-AH/2*q*z);floorDraw(x,l);LGI[l]=c.toDataURL()}catch(e){LGI[l]=''}
  return LGI[l]}
function lgStyle(){if(lgCss)return;lgCss=1;try{const st=document.createElement('style');st.textContent=
  '#ovc .cards.lgc{flex-direction:column;align-items:stretch;gap:12px;margin:12px 0 6px}'+
  '@media (min-width:380px){#ovc .cards.lgc{flex-direction:row;align-items:stretch}#ovc .cards.lgc .card.gate{flex:1 1 0}}'+
  '#ovc .card.gate{flex:none;min-width:0;flex-direction:column;align-items:stretch;text-align:center;gap:7px;padding:10px 10px 12px;border:2px solid var(--ink);border-radius:84px 84px 14px 14px;'+
  'box-shadow:inset 0 0 0 5px var(--rc),inset 0 -9px 0 #0c2163,0 4px 0 var(--ink);min-height:0;width:auto}'+
  '#ovc .card.gate::before{display:none}'+
  '#ovc .card.gate .lgS{position:relative;height:88px;border-radius:74px 74px 8px 8px;border:2px solid var(--ink);background-color:var(--rc);background-size:cover;background-position:center;box-shadow:inset 0 5px 0 rgba(28,20,51,.28)}'+
  '#ovc .card.gate .lgH{position:absolute;right:6px;bottom:6px;width:34px;height:34px;border-radius:50%;border:2px solid var(--ink);background:var(--rc);display:flex;align-items:center;justify-content:center;font-size:20px;color:#fff;box-shadow:0 2px 0 var(--ink)}'+
  '#ovc .card.gate .lgH .ico{fill:#fff}'+
  '#ovc .card.gate .lgN{font:400 20px/1.1 var(--fd);color:#fff;text-shadow:var(--ts1);white-space:nowrap;overflow:hidden;margin-top:4px}'+
  '#ovc .card.gate .lgN.two{white-space:normal}'+
  '#ovc .card.gate .lgR{font:600 13px/1.3 var(--ft);color:#eef4ff}#ovc .card.gate .lgR::first-letter{text-transform:uppercase}'+
  '#ovc .card.gate .lgB{font:700 12.5px/1.3 var(--ft);display:flex;align-items:center;justify-content:center;gap:5px;flex-wrap:nowrap;padding:5px 6px;min-width:0;border-radius:9px;background:rgba(12,33,99,.55);box-shadow:inset 0 0 0 2px var(--ink)}'+
  '#ovc .card.gate .lgB .ico{width:16px;height:16px;flex:none}#ovc .card.gate .lgB span{white-space:nowrap;overflow:hidden;min-width:0}#ovc .card.gate .lgB.two span{white-space:normal}'+
  '#ovc .card.gate .key{position:static;align-self:center;margin-top:-1px}'+
  'body.wide #ovc .card.gate{width:238px;flex:0 0 238px;border-top:2px solid var(--ink)}'+
  '@media (max-width:379px){#ovc .card.gate{border-radius:60px 60px 14px 14px}#ovc .card.gate .lgS{height:72px;border-radius:52px 52px 8px 8px}}'+
  '.ovS .omr.lgr{border-left-color:#22d3c5}';
  document.head.appendChild(st)}catch(e){}}
function lgArch(l,i){
  const b=BIOMES[l]||BIOMES[0],L=LG_LAND[l]||{r:'',i:'globe'},bo=BOSSES[typeof landBoss==='function'?landBoss(l):l],sw=lgSwatch(l);
  return`<button class="card gate" data-i="${i}" data-land="${l}" style="--rc:${b.acc};animation-delay:${i*.07}s"><div class="lgS"${sw?` style="background-image:url(${sw})"`:''}><span class="lgH">${ico(L.i)}</span></div>`+
    `<div class="lgN">${esc(T(b.name))}</div><div class="lgR">${esc(T(L.r))}</div>`+
    (bo?`<div class="lgB" style="color:${bo.col}">${ico('skull')}<span>${esc(T('Boss: {0}',T(bo.name)))}</span></div>`:'')+
    `${COARSE?'':`<kbd class="key">${i+1}</kbd>`}</button>`}
/* a land name that does not fit shrinks to 80% of its size, then takes two lines (the fitText rule for DOM titles) */
function lgFit(){document.querySelectorAll('#ovc .card.gate .lgN').forEach(n=>{let s=20;n.style.fontSize='';while(n.scrollWidth>n.clientWidth+1&&s>16){s--;n.style.fontSize=s+'px'}if(n.scrollWidth>n.clientWidth+1)n.classList.add('two')});
  /* the boss line: down to 10.5 px on one line, then two lines */
  document.querySelectorAll('#ovc .card.gate .lgB span').forEach(n=>{let s=12.5;n.style.fontSize='';while(n.scrollWidth>n.clientWidth+1&&s>10.5){s-=.5;n.style.fontSize=s+'px'}if(n.scrollWidth>n.clientWidth+1)n.parentNode.classList.add('two')})}
function lgOpen(){
  let o=null;try{o=lnGateOpts()}catch(e){o=null}
  o=Array.isArray(o)?o.filter(l=>Number.isInteger(l)&&BIOMES[l]):[];
  if(!o.length){lgW=R.wave;return false}
  lgStyle();lgOn=1;lgOpts=o;state='cards';aim=null;mus('setSlowmo',false);sfx('card');
  openOv(`<div class="ovT">${T('LAND GATE')}</div><div class="ovS">${T('Choose your next land')}${hpTag()}</div><div class="cards lgc">${o.map(lgArch).join('')}</div>`);
  lgFit();
  document.querySelectorAll('#ovc .card.gate').forEach(b=>b.onclick=()=>{if(!ovReady()||!lgOn)return;lgPick(lgOpts[+b.dataset.i])});
  return true}
function lgPick(l){
  lgOn=0;lgW=R.wave;
  try{lnGatePick(l)}catch(e){}
  G.run=snapshot();save();
  sfx('door');haptic(15);resumePlay()}
/* the inter phase: hold the flow at the moment the door (or the Victory Lap) would come, once nothing is pending */
FSH.on('flow',rdt=>{
  if(lgOn)return 1;
  const v=WV;
  if(!v||v.phase!=='inter'||!lgApi()||!lgRun()||lgW===R.wave||state!=='play'||hasPend())return 0;
  if(v.interT+rdt<=(tempo()?.25:.5))return 0;
  let due=false;try{due=!!lnGateDue()}catch(e){due=false}
  if(!due)return 0;
  return lgOpen()?1:0});
FSH.on('newRun',()=>{lgOn=0;lgW=-1;lgOpts=null});
FSH.on('reset',()=>{lgOn=0});
/* the run-over screen: one line with the run's road (ui.js calls it after the omen row); '' on the identity route */
function lgRoadRow(){
  if(typeof lnRouteLine!=='function'||!R||R.daily||R.rush)return'';
  let s='';try{s=lnRouteLine()}catch(e){s=''}
  if(!s||typeof s!=='string')return'';
  const road=s.split(' > ').map(n=>esc(T(n))).join(' › ');
  lgStyle();
  return`<div class="omr lgr"><span class="oi" style="color:#22d3c5">${ico('globe')}</span><span>${T('Road: {0}','<b>'+road+'</b>')}</span></div>`}
/* How to play: one line, once the player has a win (the Land Gate opens only then) */
FSH.on('howPages',(hp,hw)=>{if(!lgApi()||!v2('lands')||(G.wins|0)<1)return;
  hp.push(hw('globe',T('<b>Land Gates:</b> after the bosses of waves 10 and 20 you choose the next land. Each land keeps its own boss and hazard.')))});
