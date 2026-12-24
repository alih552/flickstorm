'use strict';
/* Flickstorm: in-game dialogs, keyboard and gamepad input, and the side panels used on wide screens. */

/* ---------- dialogs (no browser confirm/prompt/alert anywhere) ---------- */
let dlgAt=0;
const dlgReady=()=>performance.now()-dlgAt>350;
function closeDlg(){$('dlg').hidden=true;$('dlg').innerHTML='';try{if(COARSE)scrollTo(0,0)}catch(e){}}
function openDlg(html,focusId){$('dlg').innerHTML='<div class="dbox">'+html+'</div>';$('dlg').hidden=false;dlgAt=performance.now();if(!COARSE){const f=$(focusId);try{if(f)f.focus({preventScroll:true})}catch(e){}}}
function ask(title,msg,yes,no,fn,danger){sfx('ui');
  openDlg(`<div class="dt">${title}</div><div class="dm">${msg}</div><div class="row"><button class="btn" id="dNo">${no}</button><button class="btn ${danger?'red':'gold'}" id="dYes">${yes}</button></div>`,danger?'dNo':'dYes');
  $('dNo').onclick=()=>{if(!dlgReady())return;sfx('ui');closeDlg()};$('dYes').onclick=()=>{if(!dlgReady())return;closeDlg();fn()}}
function tell(title,msg){sfx('ui');
  openDlg(`<div class="dt">${title}</div><div class="dm">${msg}</div><div class="row"><button class="btn gold" id="dYes">${T('OK')}</button></div>`,'dYes');
  $('dYes').onclick=()=>{if(!dlgReady())return;sfx('ui');closeDlg()}}
/* text box: with fn it asks for input, without fn it shows text to copy */
function askText(title,msg,val,okLabel,fn){sfx('ui');
  openDlg(`<div class="dt">${title}</div><div class="dm">${msg}</div><textarea id="dTxt" spellcheck="false" ${fn?'':'readonly'}></textarea><div class="row"><button class="btn" id="dNo">${fn?T('Cancel'):T('Close')}</button><button class="btn gold" id="dYes">${okLabel}</button></div>`,'dTxt');
  const t=$('dTxt');t.value=val||'';try{if(!fn)t.select()}catch(e){}
  $('dNo').onclick=()=>{sfx('ui');closeDlg()};
  $('dYes').onclick=()=>{const v=t.value;if(fn){closeDlg();fn(v)}else{try{t.select();document.execCommand('copy')}catch(e){}closeDlg();toast(ico('check')+' '+T('Copied'),1600,true)}}}

/* ---------- wide layout: move the HUD pieces into the side panels ---------- */
let hudWide=null,sideKey=null,sideSKey=null;
function layoutHud(){const w=WIDE;if(w===hudWide)return;hudWide=w;
  if(w){$('sWave').append($('wavebox'));$('sHp').append($('hearts'));$('sXp').append($('xpbar'));$('sStorm').append($('stormBar'),$('stormBtn'));$('sGold').append($('goldT'));$('sMenu').append($('menuBtn'))}
  else{$('hrow').append($('hearts'),$('wavebox'),$('goldT'),$('menuBtn'));$('hud').append($('xpbar'),$('stormBar'));document.body.insertBefore($('stormBtn'),$('home'))}
  $('menuBtn').innerHTML=w?ico('pause')+'<small>'+T('PAUSE')+'</small><kbd>Esc</kbd>':ico('menu');$('menuBtn').setAttribute('aria-label',w?T('Pause menu'):T('MENU'));
  $('stormBtn').innerHTML=ico('bolt')+'<small>STORM</small>'+(w?'<kbd>'+T('Space')+'</kbd>':'');
  $('sHelp').innerHTML=`<div>${T('Aim')}<span>${COARSE?T('drag back'):T('hold and drag back')}</span></div><div>${T('Flick')}<span>${T('release')}</span></div><div>${T('Slow time')}<span>${T('while aiming')}</span></div><div class="konly">STORM<kbd>${T('Space')}</kbd></div><div class="konly">${T('Pause')}<kbd>Esc</kbd></div>`;
  sideKey=sideSKey=null;if(typeof updHUD==='function'&&R&&S)updHUD(true)}
function chipCls(id){const c=CARDS[id];return c.k==='c'?'cu':c.k==='r'?'rl':c.k==='s'||c.k==='h'?'ks':'ka'}
function chipHtml(id){const c=CARDS[id],o=R.cards[id];return`<span class="chip ${chipCls(id)}" data-id="${id}" tabindex="0">${ico(c.i)}${esc(T(c.n))}${o.n>1?' ×'+o.n:''}</span>`}
function updSide(){if(!WIDE||!R||!S)return;
  const ids=Object.keys(R.cards).filter(id=>CARDS[id]&&CARDS[id].k!=='h'),key=ids.map(id=>id+R.cards[id].n).join(',');
  if(key!==sideKey){sideKey=key;$('sBuild').innerHTML=ids.length?ids.map(chipHtml).join(''):'<span style="color:var(--dim);font-size:12.5px">'+T('Level up to pick cards.')+'</span>';$('sBuildD').textContent='';
    document.querySelectorAll('#sBuild .chip').forEach(ch=>{const show=()=>{$('sBuildD').innerHTML='<b>'+esc(T(CARDS[ch.dataset.id].n))+':</b> '+esc(chipDesc(ch.dataset.id))};ch.onmouseenter=show;ch.onclick=show})}
  const sk=R.kills+'/'+R.bestChain+'/'+R.rerolls+'/'+R.hero+'/'+(R.heat|0);
  if(sk!==sideSKey){sideSKey=sk;const h=HEROES[R.hero]||HEROES.nova;$('sStats').innerHTML=`<div class="sstat">${T('Hero')}<b>${h.name}</b></div><div class="sstat">${T('Kills')}<b>${fmt(R.kills)}</b></div><div class="sstat">${T('Best chain')}<b>×${R.bestChain}</b></div><div class="sstat">${T('Rerolls')}<b>${R.rerolls}</b></div>${R.heat?`<div class="sstat">Heat<b>${R.heat}</b></div>`:''}${R.omen&&OMEN[R.omen]?`<div class="sstat">${T('Omen')}<b>${esc(T(OMEN[R.omen].n))}</b></div>`:''}`}}

/* ---------- keyboard ---------- */
const vis=el=>!!el&&!el.hidden&&el.style.visibility!=='hidden'&&el.offsetParent!==null;
/* a selector that finds the same control again after its screen was re-rendered */
function ctlKey(el){if(!el||!el.tagName)return'';if(el.id)return'#'+el.id;let s=el.tagName.toLowerCase();for(const a of el.attributes)if(a.name.startsWith('data-'))s+='['+a.name+'="'+String(a.value).replace(/"/g,'')+'"]';return s.indexOf('[')>0?s:''}
/* the obvious next step on the current screen: continue, collect, resume. strong = the Enter key; a danger dialog is never confirmed this way */
function defaultAction(strong){
  if(!$('dlg').hidden){const y=$('dYes');if(y&&!y.classList.contains('red')){y.click();return true}return false}
  if(!$('sheet').hidden)return false;
  if(!$('ov').hidden){/* the start screen: the choice made last time */const pre=$('oPre')||($('oNone')&&$('oNone').dataset.pre&&$('oNone'));if(vis(pre)){pre.click();return true}
    for(const id of ['mRes','dGo','mGo','myOk','vEnd','vCash','chOk','dOk'].concat(strong?['goAgain','tbAgain']:[])){const b=$(id);if(vis(b)){b.click();return true}}
    if(document.querySelector('#ovc .reels,#ovc .flips')){$('ovc').click();return true}return false}
  if(state==='home'){const b=$('bCont')||$('bPlay');if(b){b.click();return true}}
  return false}
function backAction(){
  if(FSH.claim('back'))return true;/* 2.0q curtain: Back skips the Curtain Call to the run-over screen (curtain.js) */
  if(!$('dlg').hidden){const n=$('dNo')||$('dYes');if(n){dlgAt=0;n.click()}return true}
  if(!$('sheet').hidden){$('shX').click();return true}
  if(state==='play'){openMenu();return true}
  if(state==='pause'){const r=$('mRes');if(r)r.click();return true}
  if(!$('ov').hidden&&$('oBack')){$('oBack').click();return true}
  return false}
addEventListener('keydown',e=>{
  const k=e.key,tg=e.target&&e.target.tagName;
  if(tg==='TEXTAREA'||tg==='INPUT'){if(k==='Escape'){backAction();e.preventDefault()}return}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.repeat){if(k===' '||k==='Enter')e.preventDefault();return}
  unlockAudio();
  if(k==='Escape'){if(backAction())e.preventDefault();return}
  const ae=document.activeElement,focused=!!ae&&ae!==document.body&&ae!==document.documentElement;
  if(!$('dlg').hidden){/* focus stays inside the dialog; Enter and Space only press the focused button */
    const inside=focused&&$('dlg').contains(ae);
    if(k==='Tab'){const els=[...$('dlg').querySelectorAll('button,textarea')];if(els.length){const i=els.indexOf(ae);els[(i+(e.shiftKey?els.length-1:1))%els.length].focus()}e.preventDefault()}
    else if((k==='Enter'||k===' ')&&!inside){if(k==='Enter')defaultAction(true);e.preventDefault()}
    return}
  if(state==='play'){if(k===' '){activateStorm();e.preventDefault()}return}
  if(!$('ov').hidden&&$('sheet').hidden){
    if(k>='1'&&k<='5'){const c=document.querySelector('#ovc .card[data-i="'+(+k-1)+'"]');if(c){c.click();e.preventDefault()}return}
    const lk=k.toLowerCase();
    if(lk==='r'&&vis($('cReroll'))){$('cReroll').click();e.preventDefault();return}
    if(lk==='b'&&vis($('cBan'))){$('cBan').click();e.preventDefault();return}
    if(lk==='s'&&vis($('cSkip'))){$('cSkip').click();e.preventDefault();return}
    if(lk==='s'&&vis($('bgWalk'))){$('bgWalk').click();e.preventDefault();return}}
  if(k==='Enter'||k===' '){
    if(focused){if(ae.classList&&ae.classList.contains('chip')){ae.click();e.preventDefault()}return}
    if(defaultAction(k==='Enter'))e.preventDefault()}
});
/* a mouse click should not leave keyboard focus on a button (Space would press it again) */
document.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'){const b=e.target&&e.target.closest&&e.target.closest('button');if(b)setTimeout(()=>{try{b.blur()}catch(_){}},0)}});
/* a keyboard press that re-renders the screen (heat, sound, a purchase) keeps focus on the same control */
document.addEventListener('click',e=>{if(e.detail!==0||padOn)return;const b=e.target&&e.target.closest&&e.target.closest('button,.chip');const sel=ctlKey(b);if(!sel)return;
  setTimeout(()=>{const a=document.activeElement;if(a&&a!==document.body&&document.contains(a))return;const r=padRoot(),n=r?r.querySelector(sel):null;if(n&&vis(n)){try{n.focus({preventScroll:true})}catch(_){}}},0)},true);

/* ---------- gamepad ---------- */
let padBtn=[],padEl=null,padRep=0,padHist=[],padOn=false,padArm=false,padRest=0;
function padRoot(){return !$('dlg').hidden?$('dlg'):!$('sheet').hidden?$('sheet'):!$('ov').hidden?$('ov'):state==='home'?$('home'):null}
function padFocus(el){if(padEl)padEl.classList.remove('padf');padEl=el;if(el){el.__root=padRoot();el.classList.add('padf');try{el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}catch(e){}}}
function padMove(dx,dy){const root=padRoot();if(!root)return;const els=[...root.querySelectorAll('button,.chip,summary')].filter(vis).filter(b=>!b.disabled);if(!els.length)return;
  if(!padEl||!root.contains(padEl)||!vis(padEl)){padFocus(root.querySelector('.btn.big')&&vis(root.querySelector('.btn.big'))?root.querySelector('.btn.big'):els[0]);return}
  const r0=padEl.getBoundingClientRect(),x0=r0.left+r0.width/2,y0=r0.top+r0.height/2;let best=null,bs=1e9;
  for(const el of els){if(el===padEl)continue;const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,p=dx?(x-x0)*dx:(y-y0)*dy,o=dx?Math.abs(y-y0):Math.abs(x-x0);if(p<6)continue;const sc=p+o*2.2;if(sc<bs){bs=sc;best=el}}
  if(best){padFocus(best);sfx('ui',{vol:.35})}}
function padPoll(){requestAnimationFrame(padPoll);let gp=null;
  try{const gs=navigator.getGamepads?navigator.getGamepads():[];for(const g of gs)if(g&&g.connected&&g.mapping==='standard'&&g.buttons.length>=10){gp=g;break}}catch(e){}
  if(!gp){if(aim&&aim.pad)aim=null;return}
  const hit=i=>{const d=!!(gp.buttons[i]&&gp.buttons[i].pressed),was=padBtn[i];padBtn[i]=d;return d&&!was};
  const ax=gp.axes[0]||0,ay=gp.axes[1]||0,m=Math.hypot(ax,ay);
  const A=hit(0),B=hit(1),X=hit(2),ST=hit(9),RT=hit(7),U=hit(12),Dn=hit(13),L=hit(14),Rt=hit(15);
  if(!padOn&&(A||B||X||ST||U||Dn||L||Rt||m>.5)){padOn=true;document.body.classList.add('pad')}
  if(A||B||X||ST)unlockAudio();
  /* the stick must come to rest before it can start an aim: stops a tilted stick firing on resume, a cancelled aim restarting, and the snap-back shot */
  const nowT=performance.now();if(m<.2){if(!padRest)padRest=nowT;if(nowT-padRest>90)padArm=true}else padRest=0;
  if(state==='play'&&$('dlg').hidden){
    if(ST){if(aim&&aim.pad){aim=null;mus('setSlowmo',false)}padArm=false;openMenu();return}
    if(X||RT||(A&&!aim))activateStorm();
    if(!hero)return;
    const sx=OX+hero.x*SC,sy=OY+hero.y*SC,K=PULL+8;
    if(m>.28){if(!aim&&padArm){aim={id:'pad',pad:1,sx,sy,x:sx,y:sy};padHist.length=0;if(hero.focus>.05){sfx('focusIn',{vol:.45});mus('setSlowmo',true)}}
      if(aim&&aim.pad){const mm=Math.min(1,m);aim.sx=sx;aim.sy=sy;aim.x=sx+ax/m*mm*K;aim.y=sy+ay/m*mm*K;padHist.push([ax,ay,m]);if(padHist.length>7)padHist.shift();if(B){aim=null;padArm=false;mus('setSlowmo',false)}}}
    else if(aim&&aim.pad){/* stick let go: fire with the strongest pull of the last few frames, so the snap back does not weaken the shot */
      let bx=0,by=0,bm=0;for(const h of padHist)if(h[2]>bm){bm=h[2];bx=h[0];by=h[1]}const a=aim;aim=null;padArm=false;mus('setSlowmo',false);
      if(bm>.28){const mm=Math.min(1,bm);a.x=sx+bx/bm*mm*K;a.y=sy+by/bm*mm*K;const v=aimVec(a);if(v)flick(v.dx,v.dy,v.pow)}}
    return}
  if(aim&&aim.pad){aim=null;mus('setSlowmo',false)}
  padArm=false;
  /* menus */
  const now=performance.now();let dx=0,dy=0;
  if(L)dx=-1;else if(Rt)dx=1;else if(U)dy=-1;else if(Dn)dy=1;
  else if(m>.6&&now>padRep){if(Math.abs(ax)>Math.abs(ay))dx=ax>0?1:-1;else dy=ay>0?1:-1}
  if(m<.3)padRep=0;
  if(dx||dy){padRep=now+(padRep?170:340);padMove(dx,dy)}
  if(A){const root=padRoot();
    if(padEl&&root&&root.contains(padEl)&&vis(padEl)){const sel=ctlKey(padEl),was=padEl;was.click();/* the press may have re-rendered the screen: stay on the same control if it still exists */
      if(!document.contains(was)){const r2=padRoot(),n=r2&&sel?r2.querySelector(sel):null;padFocus(n&&vis(n)?n:null)}}
    else if(padEl&&!document.contains(padEl)&&padEl.__stale!==1&&root===padEl.__root){padEl.__stale=1;padMove(0,1)}
    else if(!defaultAction(false))padMove(0,1)}
  if(B)backAction();
  if(ST){if(state==='pause')backAction();else defaultAction(false)}
  const ry=gp.axes[3]||0;if(Math.abs(ry)>.3){const sc=!$('sheet').hidden?$('shB'):!$('ov').hidden?$('ov'):state==='home'?$('home'):null;if(sc)sc.scrollTop+=ry*16}
}
requestAnimationFrame(padPoll);
addEventListener('gamepadconnected',()=>{try{toast(ico('pad')+' '+T('Controller connected'),1800)}catch(e){}});

/* ---------- desktop shell ---------- */
function isFull(){try{return FSD?!!FSD.isFullscreen():!!document.fullscreenElement}catch(e){return false}}
function setFull(on){try{if(FSD)FSD.setFullscreen(!!on);else if(on)document.documentElement.requestFullscreen();else document.exitFullscreen()}catch(e){}}
function quitGame(){save();try{if(FSD){FSD.writeSaveSync(saveText());FSD.quit()}}catch(e){}}
/* 2.0 (PLAN 8): only achievements that exist in Steamworks are sent; the list matches flickstorm-steam/steam/achievements.md.
   Trophies added later (the 1.2.x Pressure/record trophies, the 2.0 ones) are sent once the owner adds them there and their id here. */
const STEAM_ACH=new Set('first chain25 boss1 risk fusion w20 bounce chests chain60 relics lv25 kills win roster codex rush heat3'.split(' '));
function steamAch(id){if(!FSD||!STEAM_ACH.has(String(id)))return;try{FSD.unlockAchievement('ACH_'+String(id).toUpperCase())}catch(e){}}
