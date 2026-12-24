'use strict';
/* Flickstorm 2.0 THE NEW FRONT DOOR (lane H, PLAN-2.0 section 7c; FOUNDATION-A).
   Lane H owns renderHome2 / startRun / openDaily / openMissions in ui.js and renderHome / homeTick / DECO in render.js; they call
   in here while v2('home') is on (1.2.60 title otherwise, e.g. every check page with &v2off=all).

   The title: a diorama (#homeDio) with FLICKSTORM in 10 toy blocks and your hero's comet in a cradle on a pedestal, standing on a
   strip of the land you last played. Flick the comet: a slow flick bounces round the diorama and knocks letters about (they hop and
   spring back to their slots after 2.5 s); a fast flick (pow >= .6) that hits a letter before any wall bursts every letter into
   chunks, the view dives into the field and the run starts (a saved run always continues, never a new one over it). Under the
   diorama: the hero line with arrows, PLAY, one mode chip (#bMode, opens the mode sheet: Normal with Heat and Quick Start, Daily
   Rift, Boss Rush; lane C adds the Climb rows to MODE_ROWS in drop b) and Profile / Upgrades. Today (#bToday) merges the Daily
   Cache and the Missions into one sheet.

   Rules kept: drawing is random-free (chunks are thrown in hgTick with mulberry); text only through fitText/gtext; every block,
   chunk, the pedestal and the floor strip are baked once into the toy atlas (tSpr) and stamped; no shadowBlur/filter; gradients
   are cached (tGrad) except the ball's tail ribbons (3); lowFx draws no chunks and no tail. No telemetry event of its own (the
   new tap ids and sheet names are filtered by F's allowlist in ui.js). Save: G.set.mode (F's default 'normal') and G.hints.v2. */

/* ---------- modes ---------- */
/* one row per mode in the sheet (order = sheet order). id is the value kept in G.set.mode.
   name(): label; line(): state under the name in the sheet; chip(): the state part of the chip ("" = name only);
   lock(): '' when playable, else the unlock line; ready(): 1 when a counted run is waiting (the chip's dot);
   go(): starts it from PLAY (the caller has already asked "Start a new run?" when a saved run would be lost, except for rows
   with own:1, which ask themselves). Lane C pushes The Climb, Daily Climb and Weekly Climb rows here in drop b. */
const hgMeta=()=>(G.tot.ends|0)>0||G.best>0;
const hgMMSS=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const MODE_ROWS=[
  {id:'normal',icon:'comet',name:()=>T('Normal'),
    line:()=>G.best?T('best wave {0}',G.best):T('normal difficulty'),
    chip:()=>{const h=G.heatMax>0?'Heat '+G.heat:''/* Heat stays English, like the HEAT row */;return typeof stockOn==='function'&&stockOn()?(h?h+' · ':'')+T('Stock'):h},lock:()=>'',ready:()=>0,go:()=>startRun(1)},
  {id:'daily',icon:'sun',name:()=>'Daily Rift',own:1,
    line:()=>{const d=dailySpec(),best=(G.dailyBest||{})[d.key],used=G.dtry===d.key;return HEROES[d.hero].name+' · '+(used?(best?T('wave {0}',best):T('counted run: in progress')):T('counted run ready'))},
    chip:()=>{const d=dailySpec(),best=(G.dailyBest||{})[d.key];return G.dtry===d.key?(best?T('wave {0}',best):T('practice')):T('ready')},
    lock:()=>hgMeta()?'':T('Finish a run to unlock'),ready:()=>hgMeta()&&G.dtry!==dailySpec().key?1:0,go:()=>startDaily()},
  {id:'rush',icon:'skull',name:()=>'Boss Rush',
    line:()=>G.rushTime?T('best time {0}',hgMMSS(G.rushTime)):G.bestRush?T('best {0}/4',G.bestRush):T('4 bosses in a row'),
    chip:()=>G.rushTime?T('best {0}',hgMMSS(G.rushTime)):G.bestRush?T('best {0}/4',G.bestRush):'',
    lock:()=>(G.tot.bosses|0)>=1?'':T('Beat a boss to unlock'),ready:()=>0,go:()=>newRun(G.hero,null,null,true)}];
function modeRow(id){return MODE_ROWS.find(r=>r.id===id)||MODE_ROWS[0]}
/* the selected mode, falling back to Normal while the saved one is locked or unknown */
function homeMode(){const r=MODE_ROWS.find(x=>x.id===G.set.mode);return r&&!r.lock()?r.id:'normal'}
function modeDot(){let n=0;for(const r of MODE_ROWS)if(!r.lock())n+=r.ready()|0;return n}
function todayDot(){const m=(G.missions||[]).filter(x=>mProg(x)>=x.n).length;return(dailyReady()?1:0)+m}
/* PLAY for the selected mode: one confirm when a saved run would be lost, then (a real tap) the dive, then the mode */
function hgPlay(e){const r=modeRow(homeMode()),go=()=>hgGo(r.go,e);
  if(r.own){r.go();return}
  if(G.run)ask(r.id==='rush'?T('Start a Boss Rush?'):T('Start a new run?'),T('Your saved run will be lost.'),T('Start'),T('Cancel'),()=>{G.run=null;go()},true);else go()}

/* ---------- the title (renderHome2 calls this while v2('home')) ---------- */
function homeV2(){
  const home=$('home'),h=HEROES[G.hero]||HEROES.nova,run=G.run,fs=forgeStored(),meta=hgMeta();
  if(HG.busy()){HG.pend=1;return}/* never rebuild under a flick in flight, a drag or the dive (the 30 s refresh, a toast) */
  HG.pend=0;
  const ups=WS.filter(w=>(G.ws[w.id]||0)<w.max&&wsCost(w,G.ws[w.id]||0)<=G.gold).length;
  if(telOn()&&!G.hints.stats&&!telNote){telNote=1;G.hints.stats=1;save()}
  if(!meta&&G.hints.logv!==UPDLOG[0].v)G.hints.logv=UPDLOG[0].v;
  if(!meta&&(G.tot.runs|0)===0&&!G.hints.v2){G.hints.v2=1;save()}/* a new save never gets the 2.0 demo */
  const ib=(id,ic,lab,dot,cls)=>'<button class="hib'+(cls?' '+cls:'')+'" id="'+id+'" aria-label="'+lab+'" title="'+lab+'">'+ico(ic)+(dot?'<span class="dot">'+dot+'</span>':'')+'</button>';
  const md=modeRow(homeMode()),mdot=modeDot(),td=todayDot();
  const own=Object.keys(HEROES).filter(id=>G.heroes[id]),many=own.length>1;
  home.className='h2';
  home.innerHTML=`<div class="htop"><div class="cash">${gd(G.gold)}</div><div class="hic">${meta?ib('bToday','gift',T('Today'),td||'',dailyReady()?'gold':''):''}${ib('bNews','scroll',T('Update log'),newsUnseen()||'')}${ib('bSet','gear',T('Settings'))}</div></div>
  <div id="hdSlot"></div>
  <div class="hR">
    <div class="hhero">${many?`<button class="harr" id="hPrev" aria-label="${T('Previous hero')}">${ico('arrowR')}</button>`:''}<button class="heroline" id="bHeroes"><span class="orb${G.mk&&G.mk[G.hero+'10']?' crown':''}" style="color:${h.col}"></span><span class="hnm">${h.name}${G.best?' · '+T('best wave {0}',G.best):''}</span></button>${many?`<button class="harr nx" id="hNext" aria-label="${T('Next hero')}">${ico('arrowR')}</button>`:''}</div>
    ${meta?'':`<div class="tag">${T('Fast, you are the weapon. Slow, you are the target.')}</div>`}${depthHomeTitle()}${meta?(typeof tbLine==='function'&&tbLine())||goalLine():''}
    <div class="hbtns">
    ${run?`<button class="btn big" id="bCont">${T('CONTINUE')}<small>${run.rush?'Boss Rush · ':''}${T('wave {0} · {1} · lv {2}',run.rush?run.wave+10:run.wave+1,HEROES[run.hero].name,run.level)} ${relIcons(Object.keys(run.cards||{}).filter(id=>CARDS[id]&&(CARDS[id].k==='r'||CARDS[id].k==='f')))}</small></button><button class="btn" id="bPlay">${T('New run')}<small>${md.id==='normal'?T('abandons the saved run'):md.name()+' · '+T('abandons the saved run')}</small></button>`:`<button class="btn big" id="bPlay">${T('PLAY')}${md.id!=='normal'?'<small>'+md.name()+'</small>':''}</button>`}
    ${meta?`<button class="mchip ${md.id}" id="bMode" aria-label="${T('Choose a mode')}"><span class="mci">${ico(md.icon)}</span><span class="mct"></span><span class="mcv">${ico('down')}</span>${mdot?'<span class="dot">'+mdot+'</span>':''}</button>`:''}
    <div class="row hub"><button class="btn" id="bProf">${ico('trophy')} ${T('Profile')}</button><button class="btn" id="bUpg">${ico('wrench')} ${T('Upgrades')}${ups||(meta&&fs>0)?`<span class="dot">${ups||'!'}</span>`:''}</button>${meta?'':`<button class="btn" id="bHow">${ico('info')} ${T('How to play')}</button>`}</div>
    ${DESK?'<button class="btn ghost" id="bQuit">'+T('Quit to desktop')+'</button>':''}
    </div>
  ${(()=>{try{return !DESK&&!NAT&&/iP(hone|od|ad)/.test(navigator.userAgent)&&navigator.standalone===false&&!G.hints.a2hs?'<div class="a2hs" id="a2hs">'+T('Full screen and offline play: tap <b>Share</b>, then <b>Add to Home Screen</b>. Copy your save code first (Settings). <u>Got it</u>')+'</div>':''}catch(e){return''}})()}${telOn()&&telNote===1?'<div class="a2hs" id="telN">'+T('Flickstorm sends anonymous play statistics (such as waves reached and errors) to help improve the game. No name, no account. You can turn this off in Settings. <u>Got it</u>')+'</div>':''}
  <div class="foot">${NOSAVE?'<span id="noSave">'+T('Progress is not saved in this window. {0} to keep it.','<a id="noSaveA" href="https://alih552.github.io/flickstorm/play/?src=embed" target="_blank" rel="noopener">'+T('Open the game in its own tab')+'</a>')+'</span><br>':''}${DESK||NAT?'<button class="vlink" id="bVer">'+T('Version {0}',VERSION)+'</button>':PUB?((G.tot.runs|0)>=1?T('{0} for your phone: plays offline, no ads.',getApp('getAppH','home'))+'<br>':'')+'<button class="vlink" id="bVer">'+T('Version {0}',VERSION)+'</button>':T('Also playable: {0}','<a href="shatterfall/">Shatterfall</a>')+'<br><button class="vlink" id="bVer">'+T('Build {0}',BUILD)+'</button>'}</div></div>`;
  $('hdSlot').replaceWith(HG.node());
  /* the chip: name · state on one line; shrinks to 80% when it must, then drops the state */
  const ct=home.querySelector('.mct');
  if(ct){const st=md.chip(),full=st?md.name()+' · '+st:md.name();ct.textContent=full;let px=parseFloat(getComputedStyle(ct).fontSize)||17;const p0=px;
    while(ct.scrollWidth>ct.clientWidth+1&&px>p0*.8){px-=.5;ct.style.fontSize=px+'px'}
    if(ct.scrollWidth>ct.clientWidth+1){ct.style.fontSize='';ct.textContent=md.name()}}
  const hb=(id,fn)=>{const el=$(id);if(el)el.onclick=e=>{unlockAudio();sfx('ui');fn(e)}};
  hb('bPlay',hgPlay);
  hb('bCont',e=>hgGo(()=>newRun(G.run.hero,G.run),e));
  hb('bHeroes',openHeroes);
  hb('hPrev',()=>hgHero(-1));
  hb('hNext',()=>hgHero(1));
  hb('bMode',openModes);
  hb('bToday',openToday);
  hb('bHow',openHow);
  hb('bSet',openSettings);
  hb('bNews',openNews);
  hb('bVer',openNews);
  hb('bProf',openProfile);
  hb('bUpg',()=>meta?openUpgrades():openWorkshop());
  hb('a2hs',()=>{G.hints.a2hs=1;save();renderHome2()});
  hb('telN',()=>{telNote=2;renderHome2()});
  wireNextUp(false);
  hb('bQuit',()=>ask(T('Quit Flickstorm?'),T('Your progress is saved.'),T('Quit'),T('Cancel'),quitGame));
  HG.dirty=Math.max(HG.dirty,1);
  hgDemoMaybe();
}
/* the hero arrows: the next unlocked hero, with a 1 s Super preview in the diorama */
function hgHero(d){const own=Object.keys(HEROES).filter(id=>G.heroes[id]);if(own.length<2)return;let i=own.indexOf(G.hero);if(i<0)i=0;
  G.hero=own[(i+d+own.length)%own.length];save();HG.prev={t:0,hero:G.hero};sfx('pick');renderHome2();hlHero(G.hero,1)}

/* ---------- the mode sheet ---------- */
function openModes(){
  const sel=homeMode(),n=modeDot();
  const rows=MODE_ROWS.map(r=>{const lk=r.lock(),on=r.id===sel;
    let x=`<div class="mrw${on?' on':''}${lk?' lock':''}" data-m="${r.id}"><button class="mpick" id="mo_${r.id}"${lk?' disabled':''}${on?' aria-current="true"':''}><span class="mic">${ico(lk?'lock':r.icon)}</span><span class="mtx"><b>${r.name()}</b><span>${lk?esc(lk):r.line()}</span></span><span class="mck">${on?ico('check'):''}</span>${!lk&&r.ready()?'<span class="dot">!</span>':''}</button>`;
    if(r.id==='normal'&&!lk&&G.heatMax>0)x+=`<div class="heatrow"><button id="hMinus" aria-label="${T('Lower Heat')}">−</button><button class="hmid" id="hRules">${ico('heat')} HEAT ${G.heat}<span class="hd">${G.heat?esc(T(HEAT_RULES[G.heat].n))+(G.heat>1?' '+TN('+ {n} more',G.heat-1):''):T('normal difficulty')} ${ico('info')}</span></button><button id="hPlus" aria-label="${T('Raise Heat')}">+</button></div>`;
    if(r.id==='normal'&&!lk&&quickOpen())x+=`<button class="qsw${G.qs?' on':''}" id="mQuick" role="switch" aria-checked="${G.qs?'true':'false'}"><span class="ic">${ico('next')}</span><span class="tx"><b>${T('Quick Start')}</b><small>${T('Begin at wave 11 with a burst draft')}</small>${qsPrLine()}</span><i></i></button>`;
    if(r.id==='normal'&&!lk&&typeof stockOpen==='function'&&stockOpen())x+=stockSw('mStock');
    if(r.id==='daily'&&!lk&&typeof tbRow==='function')x+=tbRow();
    return x+'</div>'}).join('');
  openSheet('Modes',`<div class="ovS mhint">${T('Choose a mode')}${n?' · '+T('Runs ready: {0}',n):''}</div><div class="mlist">${rows}</div>${typeof boardModeRow==='function'?boardModeRow():''}`);
  document.querySelectorAll('#shB .mpick').forEach(b=>b.onclick=()=>{const r=modeRow(b.parentNode.dataset.m);if(r.lock()){sfx('deny');return}G.set.mode=r.id;save();sfx('pick');closeSheet()});
  const hb=(id,fn)=>{const el=$(id);if(el)el.onclick=()=>{sfx('ui');fn()}};
  hb('hMinus',()=>{G.heat=Math.max(0,G.heat-1);save();openModes()});
  hb('hPlus',()=>{G.heat=Math.min(G.heatMax,G.heat+1);save();openModes()});
  hb('hRules',()=>{hubBack=openModes;openHeat()});
  hb('mQuick',()=>{G.qs=G.qs?0:1;save();const b=$('mQuick');if(b){b.classList.toggle('on',!!G.qs);b.setAttribute('aria-checked',G.qs?'true':'false')}});
  if(typeof stockBind==='function')stockBind('mStock');
  if(typeof tbBind==='function')tbBind();
}

/* ---------- Today: the Daily Cache and the Missions in one sheet ---------- */
function openToday(){
  ensureMissions();
  const meta=hgMeta(),rdy=dailyReady()&&meta,sn=streakNext();
  const cache=rdy?`<button class="btn gold tcache" id="bDaily">${ico('gift')} ${T('Daily Cache')}<small>${sn.s>1?T('Day {0} streak',sn.s):T('Free, once a day')}</small><span class="dot">!</span></button>`
    :`<div class="mrow tdone"><div class="nm">${ico('check')} ${T('Daily Cache')}</div><div class="ft"><span>${T('Come back tomorrow for more')}</span><span>${G.daily&&G.daily.streak?T('Day {0} streak',G.daily.streak):''}</span></div></div>`;
  openSheet('Today',`<div class="sect" style="margin-top:0">${T('Daily Cache')}</div>${cache}<div class="sect">${T('Missions')}</div><div class="ovS" style="text-align:left;margin-top:0">${T('Complete missions for gold. New ones get harder and pay more.')}</div>${misRows()}<div class="ovS">${T('Missions completed: {0}',G.mdone)}</div>`);
  const b=$('bDaily');if(b)b.onclick=()=>{sfx('ui');closeSheet(true);openDaily()};
  wireMis(openToday);
}

/* ---------- the diorama ---------- */
/* letter blocks: colour per letter (blue, yellow, pink, teal, violet / orange, blue, green, yellow, violet); never red-dominant */
const HGA=[-.07,.05,-.03,.06,-.05,.05,-.06,.03,-.04,.07],HGY=[3,-3,2,-2,1,-2,3,-3,2,-1];
const HGL='FLICKSTORM',HGC=['#3d8bff','#ffc21a','#ff5aa8','#22d3c5','#9b5cff','#ff8a1e','#3d8bff','#7ee02a','#ffc21a','#9b5cff'];
const HG={
  el:null,rect:{x:0,y:0,w:0,h:0},k:1,Dw:360,Dh:300,z:1,dirty:1,pend:0,
  bl:[],ball:null,aim:null,ch:[],fx:[],dive:null,demo:null,prev:null,shk:0,acc:0,seed:1,gone:0,reform:0,
  kAng:-Math.PI/2,kShow:0,sheetT:0,wasOpen:0,hint:0,
  busy(){return !!(this.aim||this.dive||(this.ball&&this.ball.st!=='rest'))},
  node(){
    if(!this.el){
      const el=document.createElement('button');
      el.id='homeDio';
      el.className='hdio';
      el.type='button';
      el.setAttribute('aria-label',T('Flick to play'));
      el.addEventListener('pointerdown',hgDown);
      el.addEventListener('pointermove',hgMove);
      el.addEventListener('pointerup',e=>hgUp(e,false));
      el.addEventListener('pointercancel',e=>hgUp(e,true));
      el.addEventListener('click',e=>{if(e.detail===0)hgKeyFire()});/* Enter, Space, the gamepad's A: a full-power flick at the aim */
      el.addEventListener('keydown',hgKey);
      el.addEventListener('contextmenu',e=>e.preventDefault());
      this.el=el
    }
    this.el.setAttribute('aria-label',T('Flick to play'));
    return this.el
  }};
/* the diorama in its own units: 360 wide (more on wide screens), at least 300 high; k = CSS px per unit */
function hgLayout(){
  const el=HG.el;if(!el||!el.isConnected)return false;
  const q=el.getBoundingClientRect();
  if(q.width<40||q.height<40)return false;
  const r=HG.rect,ch=q.left!==r.x||q.top!==r.y||q.width!==r.w||q.height!==r.h;
  if(!ch&&!HG.dirty)return true;
  r.x=q.left;r.y=q.top;r.w=q.width;r.h=q.height;
  HG.k=Math.min(r.w/360,r.h/300);
  HG.Dw=r.w/HG.k;HG.Dh=r.h/HG.k;
  HG.z=Math.max(.5,Math.round(HG.k/Math.max(.3,SC)*4)/4);
  /* blocks grow a little on tall screens; the two rows sit a third of the free height down, each block with its own small lean */
  /* and never wider than the page: a row is 5 B + 4 gaps, offset 0.1 B, leaned up to 0.07 rad with its 6-unit base and outline,
     so its half-width is about 2.635 B + 7.6; that keeps >= 16 CSS px from the screen's sides (6 px from a WIDE column's) */
  const m=Math.max(16-r.x,6)/HG.k,B=Math.floor(Math.min(clamp(58+(HG.Dh-300)*.08,58,66),(HG.Dw-2*m-15.2)/5.27)),gp=3,x0=HG.Dw/2-(5*B+4*gp)/2+B/2,y0=clamp(14+(HG.Dh-300)*.3,14,92)+B/2;
  const fresh=!HG.bl.length||HG.dirty===2||HG.B!==B;
  for(let i=0;i<10;i++){
    const hx=x0+(i%5)*(B+gp)+(i<5?-B*.1:B*.1),hy=y0+(i<5?0:B+10)+HGY[i];
    let b=HG.bl[i];
    if(!b||fresh)b=HG.bl[i]={i,hx,hy,x:hx,y:hy,vx:0,vy:0,z:0,vz:0,a:HGA[i],va:0,t:9,s:1,pop:HG.bl.length&&!fresh?1:0};
    else{b.x+=hx-b.hx;b.y+=hy-b.hy;b.hx=hx;b.hy=hy}
  }
  HG.B=B;
  HG.fy=HG.Dh-70;/* the floor strip's top */
  HG.px=HG.Dw/2;HG.py=HG.fy+30;/* the pedestal's foot */
  HG.rx=HG.px;HG.ry=HG.py-44;/* the comet at rest */
  if(!HG.ball||fresh)HG.ball={x:HG.rx,y:HG.ry,z:0,vx:0,vy:0,st:'rest',t:0,fast:0,direct:0,tr:[],r:20,pull:0,pa:0};
  else if(HG.ball.st==='rest'){HG.ball.x=HG.rx;HG.ball.y=HG.ry}
  HG.dirty=0;
  return true
}
/* the land you last played: the saved run's, else the last finished run's, else the first */
function hgBiome(){const w=G.run?G.run.wave+1:G.hist&&G.hist.length?G.hist[G.hist.length-1].w:1,s=Math.max(0,Math.floor((Math.max(1,w|0)-1)/10))%4;
  const rt=G.run&&Array.isArray(G.run.route)&&G.run.route.length===4?G.run.route[s]:-1;/* lands.js: a saved run on a route shows its own land */
  return rt>=0&&rt<FLOOR.length?rt:s}/* cycle 84: land 4 (Bumper Works) shows its own floor */
/* screen point (client px) -> diorama units */
function hgPt(x,y){return{x:(x-HG.rect.x)/HG.k,y:(y-HG.rect.y)/HG.k}}
/* no flick while a sheet, dialog or overlay is up, nor within 200 ms of one closing (wasOpen covers the frame before hgTick sees it) */
function hgBlocked(){return !$('sheet').hidden||!$('dlg').hidden||!$('ov').hidden||state!=='home'||HG.wasOpen||performance.now()-HG.sheetT<200}

/* ---------- input ---------- */
function hgDown(e){
  unlockAudio();
  if(HG.demo){hgDemoEnd();return}
  if(HG.dive){hgDiveEnd();return}/* a tap skips the dive */
  if(hgBlocked()||HG.aim||!hgLayout())return;
  const b=HG.ball;if(!b||HG.gone)return;
  if(b.st!=='rest'&&b.st!=='back')return;
  if(b.st==='back'){b.st='rest';b.x=HG.rx;b.y=HG.ry;b.z=0}
  try{HG.el.setPointerCapture(e.pointerId)}catch(_){}
  HG.aim={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,full:0};
  HG.hint=0;
  e.preventDefault()
}
function hgMove(e){const a=HG.aim;if(!a||e.pointerId!==a.id)return;a.x=e.clientX;a.y=e.clientY;
  const v=aimVec(a);if(v&&v.pow>=.6&&!a.full){a.full=1;sfx('fullPull',{vol:.9});haptic(8)}else if(!v||v.pow<.6)a.full=0}
function hgUp(e,cancel){const a=HG.aim;if(!a||e.pointerId!==a.id)return;HG.aim=null;
  try{HG.el.releasePointerCapture(e.pointerId)}catch(_){}
  if(cancel||hgBlocked())return;
  const v=aimVec(a);if(v)hgFire(v.dx,v.dy,v.pow)}
/* keyboard on the focused diorama: left / right turn the aim (it starts at the centre letter); Enter or Space fires */
function hgKey(e){const k=e.key;if(k!=='ArrowLeft'&&k!=='ArrowRight')return;
  HG.kAng=clamp(HG.kAng+(k==='ArrowLeft'?-.09:.09),-Math.PI+.35,-.35);HG.kShow=1.6;e.preventDefault();e.stopPropagation()}
function hgKeyFire(){if(hgBlocked()||!hgLayout()||HG.gone||HG.dive)return;const b=HG.ball;if(!b||b.st!=='rest')return;hgFire(Math.cos(HG.kAng),Math.sin(HG.kAng),1)}
function hgFire(dx,dy,pow){
  const b=HG.ball;if(!b)return;
  const sp=380+900*pow;
  b.st='fly';b.vx=dx*sp;b.vy=dy*sp;b.fast=pow>=.6?1:0;b.direct=1;b.t=0;b.tr.length=0;b.z=0;b.pull=0;
  sfx('flick',{size:pow});haptic(pow>=.6?14:8)
}

/* ---------- simulation (30 Hz steps, from homeTick) ---------- */
function hgTick(dt){
  if(!hgLayout())return;
  /* sheets, dialogs and overlays: a flick that starts within 200 ms of one closing is ignored */
  const open=!$('sheet').hidden||!$('dlg').hidden||!$('ov').hidden;
  if(HG.wasOpen&&!open)HG.sheetT=performance.now();
  HG.wasOpen=open;
  if(open&&HG.aim)HG.aim=null;
  hgPad(dt);
  HG.acc=Math.min(.2,HG.acc+dt);
  const st=1/30;
  while(HG.acc>=st){HG.acc-=st;hgStep(st)}
  if(HG.pend&&!HG.busy()&&state==='home')renderHome2()
}
function hgStep(dt){
  const b=HG.ball,B=HG.B,Dw=HG.Dw,Dh=HG.Dh;
  HG.kShow=Math.max(0,HG.kShow-dt);
  HG.shk*=Math.exp(-dt*9);
  if(HG.prev){HG.prev.t+=dt;if(HG.prev.t>1.2)HG.prev=null}
  /* the comet */
  if(b){
    const a=HG.aim;
    if(a&&b.st==='rest'){const v=aimVec(a);b.pull+=((v?v.pow:0)-b.pull)*Math.min(1,dt*18);if(v)b.pa=Math.atan2(v.dy,v.dx)}
    else b.pull*=Math.exp(-dt*14);
    if(b.st==='fly'){
      b.t+=dt;
      const n=4,h=dt/n;
      for(let s=0;s<n&&b.st==='fly';s++){
        b.x+=b.vx*h;b.y+=b.vy*h;
        const r=b.r;
        if(b.x<r){b.x=r;b.vx=Math.abs(b.vx)*.86;hgWall()}
        if(b.x>Dw-r){b.x=Dw-r;b.vx=-Math.abs(b.vx)*.86;hgWall()}
        if(b.y<r){b.y=r;b.vy=Math.abs(b.vy)*.86;hgWall()}
        if(b.y>Dh-r){b.y=Dh-r;b.vy=-Math.abs(b.vy)*.86;hgWall()}
        if(!HG.gone)for(const k of HG.bl){
          if(k.pop<1)continue;
          const qx=clamp(b.x,k.x-B/2,k.x+B/2),qy=clamp(b.y,k.y-B/2-3,k.y+B/2+3),dx=b.x-qx,dy=b.y-qy,d2=dx*dx+dy*dy;
          if(d2>=r*r)continue;
          if(b.fast&&b.direct){hgBurst(k.i,b.x,b.y,b.vx,b.vy);return}
          const d=Math.sqrt(d2)||1,nx=d2?dx/d:0,ny=d2?dy/d:-1,vn=b.vx*nx+b.vy*ny;
          b.x=qx+nx*(r+.5);b.y=qy+ny*(r+.5);
          if(vn<0){b.vx-=1.7*vn*nx;b.vy-=1.7*vn*ny;hgKnock(k,-vn,b.vx,b.vy)}
          b.direct=0
        }
      }
      const f=Math.exp(-dt*1.5);b.vx*=f;b.vy*=f;
      b.tr.push(b.x,b.y);if(b.tr.length>28)b.tr.splice(0,2);
      if(Math.hypot(b.vx,b.vy)<55&&b.t>.2){b.st='back';b.t=0;b.bx=b.x;b.by=b.y}
    }else if(b.st==='back'){
      b.t+=dt;if(b.tr.length)b.tr.splice(0,2);
      const w=b.t<.35?0:Math.min(1,(b.t-.35)/.45),e=w*w*(3-2*w);
      b.x=b.bx+(HG.rx-b.bx)*e;b.y=b.by+(HG.ry-b.by)*e;b.z=Math.sin(Math.PI*w)*34;
      if(w>=1){b.st='rest';b.z=0;b.tr.length=0;sfx('bounce',{pitch:.55,vol:.35})}
    }
  }
  /* letters: knocked ones slide and hop, then spring back to their slots after 2.5 s */
  for(const k of HG.bl){
    k.t+=dt;
    if(k.pop<1)k.pop=Math.min(1,k.pop+dt*2.6);/* (negative = waiting its turn in the pop-in) */
    if(k.t<2.5){const f=Math.exp(-dt*3.2);k.vx*=f;k.vy*=f;k.x+=k.vx*dt;k.y+=k.vy*dt;
      k.x=clamp(k.x,B/2,Dw-B/2);k.y=clamp(k.y,B/2,HG.fy-B/2)}
    else{const sx=k.hx-k.x,sy=k.hy-k.y;k.vx+=(sx*60-k.vx*11)*dt;k.vy+=(sy*60-k.vy*11)*dt;k.x+=k.vx*dt;k.y+=k.vy*dt;
      if(k.t<2.6&&Math.hypot(sx,sy)>6&&k.z<=0)k.vz=150}
    if(k.z>0||k.vz>0){k.vz-=980*dt;k.z+=k.vz*dt;if(k.z<0){k.z=0;k.vz=k.vz<-90?-k.vz*.3:0}}
    k.va+=((HGA[k.i]-k.a)*90-k.va*9)*dt;k.a=clamp(k.a+k.va*dt,-.18,.18)
  }
  hgBreakStep(dt);
  /* chunks */
  for(const c of HG.ch){c.t+=dt;c.vz-=900*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;c.sp+=c.vs*dt;
    if(c.z<0){c.z=0;if(c.vz<-120){c.vz=-c.vz*.38;c.vx*=.6;c.vy*=.6}else{c.vz=0;c.vx*=Math.exp(-dt*8);c.vy*=Math.exp(-dt*8)}}}
  for(let i=HG.ch.length-1;i>=0;i--)if(HG.ch[i].t>=HG.ch[i].life)HG.ch.splice(i,1);
  for(const f of HG.fx)f.t+=dt;
  for(let i=HG.fx.length-1;i>=0;i--)if(HG.fx[i].t>=HG.fx[i].d)HG.fx.splice(i,1);
  /* the letters come back after a burst that did not start anything (a dialog cancelled, the start screen closed) */
  if(HG.gone&&!HG.dive){HG.reform-=dt;if(HG.reform<=0&&state==='home'&&$('dlg').hidden&&$('ov').hidden)hgReform()}
  if(HG.dive){const d=HG.dive;d.t+=dt;if(d.t>=d.d)hgDiveEnd()}
  if(HG.demo)hgDemoStep(dt)
}
function hgWall(){const b=HG.ball;b.direct=0;if(Math.hypot(b.vx,b.vy)>120)sfx('bounce',{pitch:.9,vol:.4})}
/* a slow hit: the block hops and slides the way the comet was going, its neighbours hop a little */
function hgKnock(k,vn,vx,vy){
  const s=Math.min(1,vn/700);
  const nx=k.x-HG.ball.x,ny=k.y-HG.ball.y,d=Math.hypot(nx,ny)||1;
  k.vx+=nx/d*vn*.55;k.vy+=ny/d*vn*.55;
  k.vz=Math.max(k.vz,120+300*s);k.va+=(nx>0?1:-1)*(2+4*s);k.t=0;
  for(const o of HG.bl)if(o!==k&&Math.abs(o.hx-k.hx)<HG.B*1.2&&Math.abs(o.hy-k.hy)<HG.B*1.4&&o.z<=0){o.vz=60+120*s;o.t=Math.min(o.t,1.5)}
  sfx('bumper',{pitch:.8+.5*s,vol:.5});haptic(8)
}
/* deterministic noise for throws (never in drawing) */
function hgRnd(){HG.seed=(HG.seed+1)|0;if(!HG.rng||HG.rngS!==HG.seed){HG.rng=mulberry(HG.seed*7919+13);HG.rngS=HG.seed}return HG.rng()}
/* the letters break in a wave that runs out from x,y (nearest first, about 0.25 s across the logo) */
function hgBreak(x,y){HG.gone=1;HG.reform=1.6;HG.bx=x;HG.by=y;for(const k of HG.bl)k.bt=Math.hypot(k.x-x,k.y-y)/1300}
function hgBreakStep(dt){if(!HG.gone)return;for(const k of HG.bl){if(k.bt==null||k.bt<0)continue;k.bt-=dt;
  if(k.bt<0){hgChunks(k,HG.bx,HG.by,4,1);HG.fx.push({k:'puff',x:k.x,y:k.y-k.z,t:0,d:.24,c:HGC[k.i]});if(k.i%3===0)sfx('bumper',{pitch:1.2+k.i*.05,vol:.3})}}}
/* chunks: n per block (none on lowFx), thrown away from x,y and up */
function hgChunks(k,x,y,n,pw){
  if(lowFx())return;
  for(let j=0;j<n&&HG.ch.length<40;j++){
    const a=Math.atan2(k.y-y,k.x-x)+(hgRnd()-.5)*2.2,sp=(120+260*hgRnd())*pw;
    const q=j/n*TAU+hgRnd()*.8;
    HG.ch.push({x:k.x+Math.cos(q)*HG.B*.22,y:k.y+Math.sin(q)*HG.B*.22,z:k.z+8+hgRnd()*10,vx:Math.cos(a)*sp+Math.cos(q)*60,vy:Math.sin(a)*sp+Math.sin(q)*60,vz:220+360*hgRnd()*pw,
      s:14+7*hgRnd(),col:HGC[k.i],t:0,life:1.1+.5*hgRnd(),sp:hgRnd()*6,vs:(hgRnd()-.5)*24})
  }
}
/* the fast hit: every letter bursts into chunks, then the dive, then the run */
function hgBurst(i,x,y,vx,vy){
  const b=HG.ball;
  hgBreak(x,y);
  HG.fx.push({k:'ring',x,y,t:0,d:.5,r:130},{k:'pop',x,y,t:0,d:.2});
  HG.shk=7;
  b.vx*=.35;b.vy*=.35;b.direct=0;b.fast=0;
  sfx('explode',{size:.9,vol:.7});haptic(30);
  HG.burstAt={x,y};
  hgGo(hgAct,null,1)
}
/* what a burst starts: the saved run (never a new run over it), else the selected mode */
function hgAct(){if(G.run){newRun(G.run.hero,G.run);return}const r=modeRow(homeMode());r.go()}
/* the dive: 0.5 s, the view scales 1 -> 1.4 toward the hit and the buttons fade, then fn. Only after a real tap or a burst, and not
   for rows that ask first (the Daily Rift) or with reduced motion: then fn runs at once. When a Normal start opens the omen /
   Quick Start screen first, only the burst plays (0.3 s, no zoom, no floor fill), so the screen opens over the burst, not a dive. */
function hgGo(fn,e,burst){
  const rm=(()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(_){return false}})();
  const real=burst||(e&&e.isTrusted&&e.detail>0);
  if(!real||rm||state!=='home'||!hgLayout()||burst&&!G.run&&modeRow(homeMode()).own){fn();return}
  if(!burst){/* PLAY: the comet does the burst itself, straight up into the centre letter */
    const k=HG.bl[7];hgBreak(k.x,k.y+30);
    HG.fx.push({k:'ring',x:k.x,y:k.y,t:0,d:.5,r:120});HG.shk=5;sfx('explode',{size:.8,vol:.6});HG.burstAt={x:k.x,y:k.y}}
  const lite=!G.run&&homeMode()==='normal'&&(omenOpen()||quickOpen());
  HG.dive={t:0,d:lite?.3:.5,lite,fn,x:HG.burstAt?HG.burstAt.x:HG.Dw/2,y:HG.burstAt?HG.burstAt.y:HG.Dh/2};
  if(lite)return;
  $('home').classList.add('hdive');
  sfx('whiz',{vol:.5})
}
function hgDiveEnd(){const d=HG.dive;if(!d)return;HG.dive=null;$('home').classList.remove('hdive');
  try{d.fn()}catch(err){console.error(err)}
  if(state==='home'){HG.reform=Math.max(HG.reform,.6)}else hgClear()}
function hgReform(){HG.gone=0;HG.ch.length=0;for(const k of HG.bl){k.bt=null;k.x=k.hx;k.y=k.hy;k.vx=k.vy=0;k.z=0;k.vz=0;k.t=9;k.a=HGA[k.i];k.va=0;k.pop=-.06*k.i}
  const b=HG.ball;if(b&&b.st!=='rest'){b.st='back';b.t=0;b.bx=b.x;b.by=b.y}sfx('pick',{vol:.4})}
/* a run started: the title is rebuilt fresh next time */
function hgClear(){if(HG.baked){HG.baked=0;tFlush()}/* the title's cells leave the toy atlas, so play keeps its page budget */
  HG.gone=0;HG.ch.length=0;HG.fx.length=0;HG.aim=null;HG.dive=null;HG.demo=null;HG.dirty=2;HG.shk=0;
  if(HG.el)HG.el.blur();const h=$('home');if(h){h.classList.remove('hdive','hdemo')}}
FSH.on('newRun',()=>{if(v2('home'))hgClear()});

/* gamepad: the right stick aims the title comet (A on the focused diorama fires, through its click) */
function hgPad(dt){
  if(typeof padOn==='undefined'||!padOn)return;
  let gp=null;try{const gs=navigator.getGamepads?navigator.getGamepads():[];for(const g of gs)if(g&&g.connected&&g.mapping==='standard'){gp=g;break}}catch(e){}
  if(!gp)return;
  const ax=gp.axes[2]||0,ay=gp.axes[3]||0;
  if(Math.hypot(ax,ay)>.4&&ay<.2){HG.kAng=clamp(Math.atan2(ay,ax),-Math.PI+.35,-.35);HG.kShow=1.2}
}

/* ---------- the 2.0 welcome: a 5 s demo inside the diorama, once, for a save that played 1.2.x ---------- */
function hgDemoMaybe(){
  if(HG.demo||G.hints.v2||(G.tot.runs|0)<1||TEST||location.protocol==='file:'||state!=='home')return;
  G.hints.v2=1;save();
  HG.demo={t:0,ph:0,fort:[]};
  $('home').classList.add('hdemo');
  document.addEventListener('pointerdown',hgDemoEnd,{capture:true,once:true})
}
function hgDemoEnd(){if(!HG.demo)return;HG.demo=null;const h=$('home');if(h)h.classList.remove('hdemo');for(const k of HG.bl)if(k.t<2.5)k.t=2.5}
function hgDemoStep(dt){
  const d=HG.demo,b=HG.ball;d.t+=dt;
  const lb=HG.bl[7].hy+HG.B/2+6,fx=HG.Dw/2+72,fy=Math.max((lb+HG.ry)/2+10,lb+60);/* right of the pedestal, clear of the letters */
  if(d.ph===0&&d.t>.2){d.ph=1;d.fort=[[-31,10],[0,10],[31,10],[-15,-17],[15,-17],[0,-44]].map(([x,y],i)=>({x:fx+x,y:fy+y,i,pop:0}));sfx('card',{vol:.5})}
  for(const f of d.fort)f.pop=Math.min(1,f.pop+dt*4);
  if(d.ph===1&&d.t>.9&&b.st==='rest'){d.ph=2;const a=Math.atan2(fy-b.y,fx-b.x);b.st='fly';b.vx=Math.cos(a)*900;b.vy=Math.sin(a)*900;b.fast=1;b.direct=0;b.t=0;b.tr.length=0;sfx('flick',{size:.9})}
  if(d.ph===2&&Math.hypot(b.x-fx,b.y-fy)<44){d.ph=3;
    if(!lowFx())for(const f of d.fort)for(let j=0;j<3&&HG.ch.length<40;j++){const a=Math.atan2(f.y-b.y,f.x-b.x)+(hgRnd()-.5)*2,sp=140+240*hgRnd();
      HG.ch.push({x:f.x,y:f.y,z:6,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,vz:220+300*hgRnd(),s:7+4*hgRnd(),col:HGC[(f.i*3)%10],t:0,life:1.2+.4*hgRnd(),sp:0,vs:(hgRnd()-.5)*20})}
    d.fort.length=0;HG.fx.push({k:'ring',x:fx,y:fy,t:0,d:.45,r:90});HG.shk=5;sfx('explode',{size:.7,vol:.6});b.vx*=.3;b.vy*=.3}
  if(d.ph===3&&d.t>2.4&&b.st==='rest'){d.ph=4;HG.prev={t:0,hero:G.hero};sfx('pick',{vol:.5})}
  if(d.ph===4&&d.t>3.4){d.ph=5;const p=$('bCont')||$('bPlay');if(p){p.classList.remove('hpulse');void p.offsetWidth;p.classList.add('hpulse')}}
  if(d.t>5)hgDemoEnd()
}

/* ---------- drawing (renderHome calls this; screen space, CSS px) ---------- */
/* cells (toy atlas): letter blocks, chunk cubes, the pedestal and the floor strip, baked at z so they are crisp at the title's scale */
function hgBlockCell(i){const z=HG.z,B=HG.B,fk=hgFont();
  return tSpr('hgB'+i+'|'+B+'|'+z+'|'+fk,(B+14)*z,(B+18)*z,c=>{c.scale(z,z);const col=HGC[i];
    toyBody(c,q=>rrectC(q,-B/2,-B/2,B,B,11),{r:B/2,col,d:6,lw:2.4,fl:false,y:0});
    c.textAlign='center';c.textBaseline='middle';
    fitText(c,HGL[i],0,-3-1,B*.78,B*.7,FT,{col:'#ffffff',b:5.5,oy:2.6})})}
function hgFont(){try{return document.fonts&&document.fonts.check('400 40px Toy')?1:0}catch(e){return 0}}
function hgChunkCell(col){const z=HG.z;return tSpr('hgC'+col+'|'+z,22*z,24*z,c=>{c.scale(z,z);toyBody(c,q=>rrectC(q,-6,-6,12,12,3.5),{r:6,col,d:2.5,lw:1.7,fl:false,spec:false})})}
function hgPedCell(){const z=HG.z;return tSpr('hgP|'+z,110*z,74*z,c=>{c.scale(z,z);
  /* two tiers: a navy plinth and a yellow drum with a cup ring on top (the comet sits in it) */
  toyBody(c,q=>{q.beginPath();q.ellipse(0,0,44,15,0,0,TAU)},{r:30,col:'#3d8bff',d:12,lw:2.4,fl:false,y:10,spec:false,gloss:true});
  toyBody(c,q=>{q.beginPath();q.ellipse(0,0,29,10,0,0,TAU)},{r:22,col:'#ffc21a',d:14,lw:2.4,fl:false,y:-10,spec:false,gloss:true});
  c.save();c.translate(0,-17);c.beginPath();c.ellipse(0,0,17,5.5,0,0,TAU);c.fillStyle='#c47a00';c.fill();c.lineWidth=2.4;c.strokeStyle=TC.ink;c.stroke();c.restore()})}
function hgFloorCell(bi){const z=HG.z,f=FLOOR[bi],W2=316,H2=58;return tSpr('hgF'+bi+'|'+z,(W2+12)*z,(H2+24)*z,c=>{c.scale(z,z);
  const path=q=>rrectC(q,-W2/2,-H2/2,W2,H2,16);
  /* side: the land's wall front, then the mat in its two tiles, a wall-top rim and the INK outline */
  c.save();c.translate(0,-4);
  c.strokeStyle=TC.ink;c.lineWidth=4.8;for(let q=0;q<=10;q+=2){c.translate(0,q);path(c);c.stroke();c.translate(0,-q)}
  for(let q=10;q>=.5;q-=.5){c.translate(0,q);path(c);c.fillStyle=q>6?f.wFrontD:f.wFront;c.fill();c.translate(0,-q)}
  path(c);c.fillStyle=f.wTop;c.fill();
  c.save();rrectC(c,-W2/2+7,-H2/2+7,W2-14,H2-14,10);c.clip();c.fillStyle=f.a;c.fillRect(-W2/2,-H2/2,W2,H2);c.fillStyle=f.b;
  const T2=22;for(let y=-H2/2,r=0;y<H2/2;y+=T2,r++)for(let x=-W2/2+(r%2)*T2;x<W2/2;x+=T2*2)c.fillRect(x,y,T2,T2);
  c.strokeStyle=f.line;c.lineWidth=2;c.beginPath();c.ellipse(0,0,46,16,0,0,TAU);c.stroke();c.restore();
  rrectC(c,-W2/2+7,-H2/2+7,W2-14,H2-14,10);c.strokeStyle=f.wFrontD;c.lineWidth=1.6;c.stroke();
  path(c);c.strokeStyle=TC.ink;c.lineWidth=2.4;c.stroke();
  c.save();path(c);c.clip();c.beginPath();c.moveTo(-W2/2+14,-H2/2+3.5);c.lineTo(W2/2-14,-H2/2+3.5);c.strokeStyle=f.wHi;c.lineWidth=2;c.stroke();c.restore();
  c.restore()})}
const hgSh=()=>tGrad('decoSh',c=>{const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(6,16,60,.42)');g.addColorStop(.6,'rgba(6,16,60,.3)');g.addColorStop(1,'rgba(6,16,60,0)');return g});
function hgShadow(x,y,rx,ry,a){if(rx<.5||ry<.5)return;cx.save();cx.globalAlpha*=a;cx.translate(x,y);cx.scale(rx,ry);cx.fillStyle=hgSh();cx.beginPath();cx.arc(0,0,1,0,TAU);cx.fill();cx.restore()}
function hgPal(){const id=G.hero,sk=skinOf(),col=sk?(sk.col==='rainbow'?(v2('smooth')?smCol(gT):STORMC[Math.floor(gT*3)%8]):sk.col):(HEROES[id]||HEROES.nova).col;
  return{id,col,P:!sk&&HPAL[id]?HPAL[id]:heroPal(col)}}
function hgDraw(){
  if(!hgLayout())return;
  HG.baked=1;
  const k=HG.k,r=HG.rect,B=HG.B,lf=lowFx();
  let s=k,ox=r.x,oy=r.y;
  if(HG.shk>.2){ox+=Math.sin(gT*61)*HG.shk*k;oy+=Math.cos(gT*53)*HG.shk*k}
  const dv=HG.dive;let dz=1;
  if(dv&&!dv.lite){const w=Math.min(1,dv.t/dv.d);dz=1+.4*w*w*(3-2*w);ox+=dv.x*k*(1-dz);oy+=dv.y*k*(1-dz);s=k*dz}
  cx.setTransform(DPR*s,0,0,DPR*s,DPR*ox,DPR*oy);
  cx.globalAlpha=1;cx.lineJoin=cx.lineCap='round';cx.setLineDash([]);
  const bi=hgBiome(),z=HG.z,iz=1/z;
  /* the floor strip and the pedestal */
  hgShadow(HG.px,HG.fy+40,170,20,.55);
  tStamp(hgFloorCell(bi),HG.px,HG.fy+29,iz);
  const fl=FLOOR[bi];
  cx.save();cx.globalAlpha=.3;cx.translate(HG.px+3,HG.py+19);cx.scale(50,13);cx.fillStyle=`rgba(${fl.sh},1)`;cx.beginPath();cx.arc(0,0,1,0,TAU);cx.fill();cx.restore();
  tStamp(hgPedCell(),HG.px,HG.py-14,iz);
  /* the 2.0 demo's little fort */
  if(HG.demo)for(const f of HG.demo.fort){const p=f.pop,e=p<1?1+.25*Math.sin(p*Math.PI):1;hgShadow(f.x+2,f.y+15,20*p,7*p,.5);tStamp(hgChunkCell(HGC[(f.i*3)%10]),f.x,f.y,iz*2.5*p*e)}
  /* letters, back to front */
  {
    for(const q of HG.bl){if(HG.gone&&!(q.bt>=0))continue;const p=q.pop,e=p<1?Math.max(0,1-Math.pow(1-p,3))*(1+.18*Math.sin(p*Math.PI)):1;hgShadow(q.x+3,q.y+B/2+2,B*.62*e/(1+q.z/90),B*.2*e/(1+q.z/90),.6/(1+q.z/60))}
    const ord=HG.bl.slice().sort((a,b2)=>a.y-b2.y);
    for(const q of ord){if(HG.gone&&!(q.bt>=0))continue;const p=q.pop,e=p<1?Math.max(0,1-Math.pow(1-p,3))*(1+.18*Math.sin(p*Math.PI)):1;if(e<=0)continue;
      cx.save();cx.translate(q.x,q.y-q.z);if(q.a)cx.rotate(q.a);
      tStamp(hgBlockCell(q.i),0,0,iz*e);cx.restore()}
  }
  /* chunks */
  if(!lf&&HG.ch.length){
    for(const c of HG.ch){const a=c.t>c.life-.3?(c.life-c.t)/.3:1;hgShadow(c.x+1,c.y+c.s*.5,c.s*.6,c.s*.25,.45*a)}
    for(const c of HG.ch){const a=c.t>c.life-.3?Math.max(0,(c.life-c.t)/.3):1,sq=.65+.35*Math.abs(Math.cos(c.sp));
      cx.save();cx.globalAlpha=a;tStamp(hgChunkCell(c.col),c.x,c.y-c.z,iz*c.s/12,iz*c.s/12*sq);cx.restore()}
  }
  /* rings and pops */
  for(const f of HG.fx){const w=f.t/f.d;
    if(f.k==='ring'){const rr2=f.r*(1-Math.pow(1-w,3));cx.save();cx.globalAlpha=1-w;cx.beginPath();cx.arc(f.x,f.y,Math.max(.1,rr2),0,TAU);cx.strokeStyle=INK;cx.lineWidth=9*(1-w)+2;cx.stroke();cx.strokeStyle=hgPal().P.mid;cx.lineWidth=5*(1-w)+1.2;cx.stroke();cx.restore()}
    else if(f.k==='puff'){const r2=HG.B*(.4+.38*w);cx.save();cx.globalAlpha=(1-w)*.9;cx.beginPath();cx.arc(f.x,f.y,r2,0,TAU);cx.strokeStyle=INK;cx.lineWidth=7*(1-w)+1.2;cx.stroke();cx.strokeStyle=f.c;cx.lineWidth=4*(1-w)+1.2;cx.stroke();cx.restore()}
    else if(f.k==='pop'){cx.save();cx.globalAlpha=1-w;star(f.x,f.y,8,34*(.6+w),14*(.6+w));cx.fillStyle='#ffffff';cx.fill();cx.lineWidth=3;cx.strokeStyle=INK;cx.stroke();cx.restore()}
  }
  hgDrawBall();
  /* the Super preview (lane S draws it; pure drawing) for 1 s after a hero change, around the pedestal */
  if(HG.prev&&HG.prev.t<1){const bx=HG.rx,by=HG.ry,t=HG.prev.t;
    cx.save();try{superPreview(cx,HG.prev.hero,t,{x:bx-90,y:by-110,w:180,h:150})}catch(e){}cx.restore();
    const w=t,P=hgPal().P;for(let i=0;i<2;i++){const ww=clamp(w*1.4-i*.25,0,1);if(ww<=0||ww>=1)continue;cx.save();cx.globalAlpha=1-ww;cx.beginPath();cx.arc(bx,by,26+60*ww,0,TAU);cx.strokeStyle=INK;cx.lineWidth=6;cx.stroke();cx.strokeStyle=P.mid;cx.lineWidth=3;cx.stroke();cx.restore()}}
  /* the aim guide */
  hgDrawAim();
  /* the dive: the land's floor colour closes in over the last 0.2 s, the arena takes over from there */
  if(dv&&!dv.lite){const w=clamp((dv.t/dv.d-.6)/.4,0,1);if(w>0){cx.setTransform(1,0,0,1,0,0);cx.globalAlpha=w;cx.fillStyle=fl.a;cx.fillRect(0,0,cv.width,cv.height);cx.globalAlpha=1}}
  cx.setTransform(1,0,0,1,0,0)
}
function hgDrawBall(){
  const b=HG.ball;if(!b)return;
  const {id,col,P}=hgPal(),r=b.r,lf=lowFx(),rest=b.st==='rest';
  let x=b.x,y=b.y-b.z;
  if(rest&&b.pull>.01){x-=Math.cos(b.pa)*b.pull*14;y-=Math.sin(b.pa)*b.pull*14}
  const sp=Math.hypot(b.vx,b.vy),fast=b.st==='fly'&&sp>420;
  /* the sling: two bands from the cup ring to the comet while you pull */
  if(rest&&b.pull>.01){cx.beginPath();cx.moveTo(HG.rx-16,HG.ry+8);cx.lineTo(x,y+4);cx.lineTo(HG.rx+16,HG.ry+8);cx.strokeStyle=INK;cx.lineWidth=6;cx.stroke();cx.strokeStyle=b.pull>=.6?'#ffc21a':'#efe9ff';cx.lineWidth=3;cx.stroke()}
  if(!rest)hgShadow(b.x+2,b.y+r*.7,r*1.1/(1+b.z/80),r*.45/(1+b.z/80),.5);
  /* tail ribbons in flight (3 gradients) */
  if(!lf&&b.tr.length>=6){if(fast){ribbon(b.tr,r*.98,P.deep,.88);ribbon(b.tr,r*.6,P.mid,.9);ribbon(b.tr,r*.28,P.core,.95)}else ribbon(b.tr,r*.6,P.mid,.35)}
  /* the flame: idle it licks upward from the cradle (one tongue); fast it trails behind (three) */
  const s=r/13,ph=gT*14,f=fast?Math.atan2(b.vy,b.vx):Math.PI/2,big=fast||rest&&b.pull>=.6,nT=big&&!lf?3:1,
    sc=fast?1:rest?(.62+.38*b.pull):.5;
  if(rest||fast||b.st==='fly'){
    const L=fast?1:.8;
    cx.beginPath();for(let i=0;i<nT;i++){const T2=FLT[i];flameT(x,y,(19*s*T2[2]+2.75)*sc,f-T2[0],(76*s*T2[1]*L+4)*sc,.14,i*2+ph)}cx.fillStyle=INK;cx.fill();
    for(const [fr,fl2,o,fc] of [[19,76,0,P.deep],[15,58,2,P.mid],[10.5,40,4,P.core]]){cx.beginPath();for(let i=0;i<nT;i++){const T2=FLT[i];flameT(x-Math.cos(f)*o*s*sc,y-Math.sin(f)*o*s*sc,fr*s*T2[2]*sc,f-T2[0],fl2*s*T2[1]*L*sc,.14,i*2+ph)}cx.fillStyle=fc;cx.fill()}
  }
  /* the ball (a pop when the hero changes) */
  let pz=1;if(HG.prev){const t=HG.prev.t;pz=t<.3?.7+.3*Math.sin(t/.3*Math.PI/2)*1.12:1+.06*Math.max(0,Math.sin((t-.3)*9))*(1-t)}
  const st=fast?Math.min(.3,sp/2600):0,fa=Math.atan2(b.vy,b.vx);
  cx.save();cx.translate(x,y);if(st){cx.rotate(fa);cx.scale(1+st,1-st*.6);cx.rotate(-fa)}cx.scale(pz,pz);
  tStamp(ballCell({ball:P.ball,side:P.side,deep:P.deep,lw:2.8,r:14}),0,0,r/TREF);
  heroMark(id,r,col);
  cx.restore();
  /* sparkles (the comet's own white) */
  if(!lf&&(fast||rest)){const a=gT*1.5,ca=Math.cos(a),sa=Math.sin(a),k2=rest?.85:1;
    for(const k of[0,1]){cx.beginPath();for(const [dx,dy,zz] of [[-24,-12,6],[18,-22,4.8],[27,4,3.6]]){const X=x+(dx*ca-dy*sa)*s*k2+(k?0:.8),Y=y+(dx*sa+dy*ca)*s*k2+(k?0:1.4),q=k?zz*s:zz*s+1.6;
      cx.moveTo(X,Y-q);cx.quadraticCurveTo(X,Y,X+q,Y);cx.quadraticCurveTo(X,Y,X,Y+q);cx.quadraticCurveTo(X,Y,X-q,Y);cx.quadraticCurveTo(X,Y,X,Y-q);cx.closePath()}
      cx.fillStyle=k?'#ffffff':INK;cx.fill()}}
}
function hgDrawAim(){
  const b=HG.ball;if(!b||b.st!=='rest')return;
  let dx=0,dy=0,pow=0;
  if(HG.aim){const v=aimVec(HG.aim);if(v){dx=v.dx;dy=v.dy;pow=v.pow}}
  else if(HG.kShow>0){dx=Math.cos(HG.kAng);dy=Math.sin(HG.kAng);pow=1}
  if(pow>0){
    /* dots along the launch line, longer with power; they turn yellow when the flick is fast enough to break the letters */
    const n=Math.round(4+8*pow),go=pow>=.6,col=go?'#ffc21a':'#ffffff';
    cx.beginPath();for(let i=1;i<=n;i++){const d=24+i*15,X=b.x+dx*d,Y=b.y+dy*d;cx.moveTo(X+4.4,Y);cx.arc(X,Y,4.4-i*.12,0,TAU)}
    cx.fillStyle=INK;cx.fill();
    cx.beginPath();for(let i=1;i<=n;i++){const d=24+i*15,X=b.x+dx*d,Y=b.y+dy*d;cx.moveTo(X+2.6,Y);cx.arc(X,Y,2.6-i*.1,0,TAU)}
    cx.fillStyle=col;cx.fill();
    return
  }
  /* the "Flick to play" hand for the first runs: a ghost drag down from the comet and the line above it */
  if((G.tot.runs|0)<3&&!HG.demo&&!HG.gone){
    const p=(gT*.7)%1.8,w=Math.min(1,p/1.1),a=p<1.1?1:Math.max(0,1-(p-1.1)*3),hx=b.x+18*w,hy=b.y+18+40*w;
    /* the same white aim dots a real drag shows (a dashed line read as a row of rings over the comet), then the thumb */
    const lb=HG.bl[7].hy+HG.B/2+6,ty=Math.max(lb+13,Math.min((lb+b.y-66)/2,b.y-74));/* between the letters and the flame's tip, never on the letters */
    const L=Math.hypot(hx-b.x,hy-b.y)||1,ux=(b.x-hx)/L,uy=(b.y-hy)/L,n=Math.max(0,Math.min(Math.round(2+6*w),Math.floor(((ty+18-b.y)/(uy||-1)-24)/15)));/* the dots stop short of the words */
    cx.save();cx.globalAlpha=a*.95;
    cx.beginPath();for(let i=1;i<=n;i++){const d=24+i*15,X=b.x+ux*d,Y=b.y+uy*d;cx.moveTo(X+4.4,Y);cx.arc(X,Y,4.4-i*.12,0,TAU)}cx.fillStyle=INK;cx.fill();
    cx.beginPath();for(let i=1;i<=n;i++){const d=24+i*15,X=b.x+ux*d,Y=b.y+uy*d;cx.moveTo(X+2.6,Y);cx.arc(X,Y,2.6-i*.1,0,TAU)}cx.fillStyle='#ffffff';cx.fill();
    knob(hx,hy,10,2.5);cx.restore();
    cx.textAlign='center';cx.textBaseline='middle';
    fitText(cx,T('Flick to play'),b.x,ty,HG.Dw-40,20,FT,{col:'#ffffff',b:4.2,oy:2})
  }
}
