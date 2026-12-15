'use strict';
/* Flickstorm: shared helpers, save data, canvas sizing, audio shim. */
const BUILD=72;
const VERSION='1.1.0';
const TEST=/[?&]test\b/.test(location.search);
/* desktop build: the Electron shell exposes window.fsDesktop (file saves, fullscreen, quit, Steam achievements) */
const FSD=window.fsDesktop||null;
const DESK=!!FSD||/[?&]desktop\b/.test(location.search);
/* phone build: the Capacitor shell from the App Store / Google Play (native haptics, a second copy of the save, back button) */
const NAT=(()=>{try{return !!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())}catch(e){return false}})();
function nat(p,m,o){try{const C=window.Capacitor,q=C.Plugins&&C.Plugins[p];if(q&&typeof q[m]==='function')return Promise.resolve(q[m](o||{}));return C.nativePromise(p,m,o||{})}catch(e){return Promise.reject(e)}}
const COARSE=(()=>{try{return matchMedia('(pointer:coarse)').matches}catch(e){return false}})();
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
const rnd=Math.random;
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rr=(a,b)=>a+(b-a)*rnd();
const ri=(a,b)=>Math.floor(a+(b-a+1)*rnd());
const pick=a=>a[Math.floor(rnd()*a.length)];
function wpick(a,wf){let t=0;for(const x of a)t+=Math.max(0,wf(x));let v=rnd()*t;for(const x of a){v-=Math.max(0,wf(x));if(v<=0)return x}return a[a.length-1]}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));const t=a[i];a[i]=a[j];a[j]=t}return a}
const fmt=n=>{n=Math.floor(n||0);return n>=1e9?(n/1e9).toFixed(1)+'B':n>=1e6?(n/1e6).toFixed(n>=1e7?0:1)+'M':n>=1e4?(n/1e3).toFixed(n>=1e5?0:1)+'K':n.toLocaleString('en-US')};
const pc=v=>Math.round(v*100)+'%';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* gold amount with the coin icon, for HTML */
const gd=(n,pre)=>'<span class="g">'+(pre||'')+ico('gold')+' '+(typeof n==='number'?fmt(n):n)+'</span>';
/* canvas font stacks (the same faces the CSS loads): Rubik only; display text sets weight 800 itself */
const FD='"Rubik",system-ui,sans-serif',FT='"Rubik",system-ui,sans-serif';

/* ---------- languages ----------
   English is the source text: it is written in the code and doubles as the lookup key. Each lang-xx.js adds one
   table to FSL, and an entry missing from a table shows the English. T(key,a,b) fills {0} {1}. TN(key,n,a) is for
   a count next to a noun: the forms are split by | and picked by n, and {n} is the count (Russian has three forms,
   Indonesian one). A key may end in ##note to tell two uses of the same English apart; the note is never shown.
   N_ only marks a text that is stored first and translated where it is shown. Tq translates a text if the table
   has it and says nothing otherwise. ?lang=xx forces a language and wins over the setting. */
const LANGS=['en','pt','es','id','ru'],LNAME={en:'English',pt:'Português',es:'Español',id:'Indonesia',ru:'Русский'},LTAG={en:'en',pt:'pt-BR',es:'es-419',id:'id',ru:'ru'};
const FSL={},N_=s=>s;
const LANGQ=(()=>{const m=/[?&]lang=([a-z]{2})(&|$)/.exec(location.search);return m&&LANGS.includes(m[1])?m[1]:''})();
let LANG='en',LT=null;
/* Auto follows the device's first language only: pt, es, id (or the old code "in") and ru; anything else is English */
function langAuto(){let l='';try{l=String((navigator.languages&&navigator.languages[0])||navigator.language||'')}catch(e){}l=l.toLowerCase().split(/[-_]/)[0];return l==='pt'||l==='es'||l==='ru'?l:l==='id'||l==='in'?'id':'en'}
function langWant(){const s=G.set&&G.set.lang;return LANGQ||(LANGS.includes(s)?s:langAuto())}
const plural=(l,n)=>{n=Math.abs(+n)||0;if(l==='id')return 0;if(l!=='ru')return n===1?0:1;if(n%1)return 1;const a=n%10,b=n%100;return a===1&&b!==11?0:a>=2&&a<=4&&(b<12||b>14)?1:2};
const tfill=(s,a)=>a.length?s.replace(/\{(\d)\}/g,(m,i)=>a[i]===undefined?m:a[i]):s;
function T(k,...a){let s=LT?LT[k]:undefined;if(s===undefined){if(LT&&k&&window.__i18nMiss)window.__i18nMiss[k]=1;const i=k.indexOf('##');s=i<0?k:k.slice(0,i)}return tfill(s,a)}
function TN(k,n,...a){const own=!!LT&&LT[k]!==undefined,f=T(k).split('|');return tfill(f[Math.min(plural(own?LANG:'en',n),f.length-1)].replace(/\{n\}/g,n),a)}
const Tq=s=>LT&&LT[s]!==undefined?LT[s]:s;
function setLang(){let l=langWant();if(l!=='en'&&!FSL[l])l='en';LANG=l;LT=l==='en'?null:FSL[l];
  try{document.documentElement.lang=LTAG[l]}catch(e){}
  /* Russian: the Cyrillic Rubik files load only when Cyrillic text is drawn, and canvas text does not wait for them, so fetch them now and redraw */
  if(l==='ru')try{for(const f of ['800 20px Rubik','700 14px Rubik','500 14px Rubik','400 14px Rubik'])document.fonts.load(f,'Жя').then(()=>{bgDirty=true})}catch(e){}
  /* elite affix names are drawn straight from AFX by the enemy drawing code, so their n reads through T */
  if(typeof AFX!=='undefined')for(const k in AFX){const o=AFX[k],d=Object.getOwnPropertyDescriptor(o,'n');if(d&&!d.get){const en=d.value;Object.defineProperty(o,'n',{get:()=>T(en),enumerable:true,configurable:true})}}
  /* text that sits in index.html (the Records title buttons use data-t for their id, so the sheet is left alone) */
  document.querySelectorAll('[data-t]').forEach(e=>{if(!e.closest('#shB'))e.textContent=T(e.dataset.t)});document.querySelectorAll('[data-ta]').forEach(e=>e.setAttribute('aria-label',T(e.dataset.ta)))}

/* ---------- save ---------- */
const SKEY='flickstorm-v1';
function defG(){return{v:1,gold:0,best:0,runs:0,wins:0,bestChain:0,bestLevel:0,hero:'nova',heroes:{nova:1},ws:{},forge:{lvl:0,t:Date.now()},heat:0,heatMax:0,missions:[],mdone:0,
  set:{sfx:1,music:.7,aim:'pull',shake:1,nums:1,haptics:1,storm:'R',gfx:'auto',flash:1,stats:1,remind:0,lang:'auto'},run:null,hints:{},tot:{kills:0,bounces:0,crits:0,gold:0,chests:0,bosses:0,time:0,runs:0,fusions:0,relics:0,risky:0,perfects:0,rt:0},ach:{},skins:{hero:1},skin:'hero',seen:{},
  /* depth update: save schema 2 (records per hero and Heat, marks, titles, badges, Daily Rift history) */
  sv:2,wb:{},bw:{},rec:{},mk:{},titles:{},title:'',bdg:{},rh:[],dtry:''}}
let G=defG(),LOADED=false;
/* the desktop file and localStorage normally agree; if they differ (a cloud copy from another PC, a failed write) the one with more play time wins.
   Anything that is not a version 1 save, or carries markup, is ignored */
function readSave(){const ok=raw=>{if(!raw||/[<>]/.test(raw))return null;try{const s=JSON.parse(raw);return s&&s.v===1?s:null}catch(e){return null}};let a=null,b=null;if(FSD){try{a=ok(FSD.loadSave())}catch(e){}}try{b=ok(localStorage.getItem(SKEY))}catch(e){}
  if(a&&b){const t=s=>+((s.tot||{}).time)||0;return t(b)>t(a)?b:a}return a||b}
function load(){try{const s=readSave();if(s&&s.v===1){const d=defG();G=Object.assign(d,s);G.set=Object.assign(defG().set,s.set||{});G.tot=Object.assign(defG().tot,s.tot||{});G.forge=Object.assign(defG().forge,s.forge||{});G.heroes=Object.assign({nova:1},s.heroes||{});G.ws=s.ws||{};G.hints=s.hints||{};G.ach=s.ach||{};G.seen=s.seen||{};if(!s.seen&&typeof EN!=='undefined'){const b=s.best|0;for(const k in EN)if(EN[k].wt&&EN[k].w0<=b)G.seen[k]=1;BOSSES.forEach((x,i)=>{if((i+1)*10<=b)G.seen['boss_'+x.id]=1})}G.skins=Object.assign({hero:1},s.skins||{});const d0=defG();for(const k in d0){const a=d0[k],b=G[k];if(a===null)continue;if(Array.isArray(a)?!Array.isArray(b):(typeof b!==typeof a||b===null||Array.isArray(b)||(typeof a==='number'&&!isFinite(b))))G[k]=a}
    if(typeof depthMigrate==='function')depthMigrate(s)}}catch(e){}}
function save(){if(!LOADED)return;let j;try{j=JSON.stringify(G)}catch(e){return}try{localStorage.setItem(SKEY,j)}catch(e){}if(FSD){try{FSD.writeSave(j)}catch(e){}}if(NAT)natSave(j)}
/* phone app: the save is also kept in the app's own preferences, in case the system empties the web view's storage */
let natT=0,natJ='';
function natFlush(){if(!NAT||!natJ)return;clearTimeout(natT);natT=0;const j=natJ;natJ='';nat('Preferences','set',{key:SKEY,value:j}).catch(()=>{})}
function natSave(j){natJ=j;if(!natT)natT=setTimeout(natFlush,500)}
/* never write before the real save was read: a script that failed to load must not replace the file with an empty save */
if(FSD)addEventListener('beforeunload',()=>{if(!LOADED)return;try{FSD.writeSaveSync(JSON.stringify(G))}catch(e){}});

/* ---------- audio shim (audio.js may be missing or fail; never throw) ---------- */
function sfx(n,o){if(!G.set.sfx)return;try{window.FXA&&window.FXA.sfx(n,o)}catch(e){}}
function mus(fn,a){try{const m=window.FXA&&window.FXA.music;if(m&&typeof m[fn]==='function')m[fn](a)}catch(e){}}
function applyVol(){try{window.FXA&&window.FXA.setVolumes&&window.FXA.setVolumes(G.set.sfx?1:0,G.set.music);if(audioOn)mus(G.set.music>0?'start':'stop')}catch(e){}}
let audioOn=false;
function unlockAudio(){try{if(window.FXA){window.FXA.unlock();const ac=window.FXA.ctx;if(ac&&!ac.__fsI){ac.__fsI=1;ac.addEventListener('statechange',()=>{if(ac.state==='interrupted'&&state==='play'&&typeof openMenu==='function')openMenu()})}if(!audioOn){audioOn=true;applyVol()}if(!audChk){audChk=setTimeout(()=>{audChk=0;try{const c=window.FXA.ctx,st=c?c.state:'none';if(st!=='running'&&!document.hidden&&!audSeen[st]){audSeen[st]=1;tel('audio',{st,rb:window.FXA.rebuilds|0})}}catch(e){}},1500)}}}catch(e){}}
let audChk=0;const audSeen={};

/* ---------- canvas ---------- */
const cv=$('cv'),cx=cv.getContext('2d');
const AW=400,AH=700;
let W=0,H=0,DPR=1,SC=1,OX=0,OY=0,SAT=0,SAB=0,bgDirty=true,LOWFX=false,WIDE=false,PULL=100,UIZ=1;
const lowFx=()=>G.set.gfx==='low'||(G.set.gfx!=='high'&&LOWFX);
function readSafe(){const p=document.createElement('div');p.style.cssText='position:fixed;top:0;left:0;width:1px;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none';document.body.appendChild(p);const cs=getComputedStyle(p);SAT=parseFloat(cs.paddingTop)||0;SAB=parseFloat(cs.paddingBottom)||0;p.remove()}
/* a phone's web view reports its notch and home-bar insets a moment after the page starts, with no resize event: measure again */
function safeWatch(){let n=0;const iv=setInterval(()=>{const a=SAT,b=SAB;readSafe();if(a!==SAT||b!==SAB)resize();if(++n>12)clearInterval(iv)},250)}
let DCAP=3,SDOCK=false;
function resize(){readSafe();W=innerWidth;H=innerHeight;DPR=Math.min(lowFx()?1.5:G.set.gfx==='high'?3:DCAP,window.devicePixelRatio||1);cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
  WIDE=W>=900&&W/H>=1.25;document.body.classList.toggle('wide',WIDE);document.body.classList.toggle('keys',!COARSE);
  {const wt=$('waveT');if(wt)wt.dataset.l=''}
  if(WIDE){/* arena centred, HUD lives in the two side panels */
    const m=clamp(H*.03,16,30);SC=Math.min((H-m*2)/AH,(W-520)/AW);OX=(W-AW*SC)/2;OY=(H-AH*SC)/2;PULL=clamp(H*.2,120,210);
    /* big monitors: the HTML interface is zoomed so text keeps its size relative to the arena; lengths handed to CSS are pre-divided */
    UIZ=clamp(H/1080,1,2.4);const st=document.documentElement.style,z=UIZ;st.setProperty('--ui',z.toFixed(3));st.setProperty('--vw',(W/z/100)+'px');st.setProperty('--vh',(H/z/100)+'px');st.setProperty('--sl',((W-OX+26)/z)+'px');st.setProperty('--sr',((OX+AW*SC+26)/z)+'px');st.setProperty('--at',(OY/z)+'px');st.setProperty('--ah',(AH*SC/z)+'px');st.setProperty('--sw',clamp((OX-60)/z,190,300)+'px')}
  else{/* phones and upright tablets: the HTML interface is zoomed to the screen (designed at 390 wide), so text and buttons keep their size relative to the device */
    const st=document.documentElement.style,z=UIZ=clamp(Math.min(W/390,H/790),.9,2.2);st.setProperty('--ui',z.toFixed(3));st.setProperty('--vw',(W/z/100)+'px');st.setProperty('--vh',(H/z/100)+'px');const top=SAT+84*z,bot=Math.max(SAB,8)+10;SC=Math.min((W-10)/AW,(H-top-bot)/AH);OX=(W-AW*SC)/2;const slack=Math.max(0,(H-top-bot)-AH*SC),sb=64*z,dockH=sb+14*z;SDOCK=slack>=dockH;OY=top+(SDOCK?(slack-dockH)*.3:slack*.15);PULL=Math.min(W,H)*.26;
    st.setProperty('--hx',(Math.max(0,OX-10*z)/z)+'px');st.setProperty('--hp',Math.min(10,OX/z).toFixed(2)+'px');
    {const below=H-(OY+AH*SC);st.setProperty('--sbb',((SDOCK?Math.max(SAB,8)+Math.max(0,(below-Math.max(SAB,8)-sb)/2):below+10*z)/z).toFixed(1)+'px');st.setProperty('--sbx',((OX+(SDOCK?2:10*z))/z).toFixed(1)+'px')}}
  {const st=document.documentElement.style;st.setProperty('--sat',(SAT/UIZ)+'px');st.setProperty('--sab',(SAB/UIZ)+'px');if(WIDE){st.setProperty('--hx','0px');st.removeProperty('--sbb');st.removeProperty('--sbx');st.removeProperty('--hp');SDOCK=false}}
  if(typeof layoutHud==='function')layoutHud();bgDirty=true}
addEventListener('resize',()=>setTimeout(resize,60));
addEventListener('load',safeWatch);document.addEventListener('visibilitychange',()=>{if(!document.hidden)safeWatch()});
addEventListener('orientationchange',()=>setTimeout(resize,250));
document.addEventListener('touchmove',e=>{if(e.target===cv)e.preventDefault()},{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('dblclick',e=>e.preventDefault());
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());
try{document.fonts.load('800 20px Rubik').then(()=>{bgDirty=true});document.fonts.load('700 14px Rubik');document.fonts.load('500 14px Rubik')}catch(e){}

function hexA(col,a){const n=parseInt(col.slice(1),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
/* mix a #rrggbb colour toward white (t>0) or black (t<0) */
const SHADE={};
function shade(col,t){t=Math.round(t*8)/8;const k=col+t;let v=SHADE[k];if(v)return v;const n=parseInt(col.slice(1),16),f=t<0?0:255,a=Math.abs(t),c=x=>Math.round(x+(f-x)*a);return SHADE[k]='rgb('+c(n>>16&255)+','+c(n>>8&255)+','+c(n&255)+')'}

/* haptics: Android vibrate, or the iOS switch-checkbox tick (works on some iOS versions, only inside a tap) */
let hapEl=null,hapT=0,hapS=0;
/* a stronger buzz is never swallowed by a light tick that came just before it */
function haptic(ms){if(!G.set.haptics||!COARSE)return;const now=performance.now(),s=ms||12;if(now-hapT<60&&s<=hapS)return;hapT=now;hapS=s;
  if(NAT){nat('Haptics','impact',{style:(ms||12)>=40?'HEAVY':(ms||12)>=20?'MEDIUM':'LIGHT'}).catch(()=>{});return}
  try{if(navigator.vibrate){navigator.vibrate(ms||12);return}
    if(!/iP(hone|ad|od)/.test(navigator.userAgent))return;
    if(!hapEl){hapEl=document.createElement('label');hapEl.setAttribute('aria-hidden','true');hapEl.style.cssText='position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';hapEl.innerHTML='<input type="checkbox" switch tabindex="-1">';document.body.appendChild(hapEl)}
    hapEl.click()}catch(e){}}
let toastT=0,toastCur=null;const TQ=[];
function hapticN(type){if(!G.set.haptics||!COARSE)return;const now=performance.now();if(now-hapT<120)return;hapT=now;hapS=30;if(NAT){nat('Haptics','notification',{type:type||'WARNING'}).catch(()=>{});return}try{if(navigator.vibrate)navigator.vibrate([10,50,10])}catch(e){}}
function toastShow(m,ms){const t=$('toast');toastCur=m;t.innerHTML=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>{t.classList.remove('on');toastT=setTimeout(toastNext,350)},ms||2200)}
function toastNext(){toastCur=null;const now=performance.now();let n;while((n=TQ.shift())&&now-n[2]>5000);if(n)toastShow(n[0],n[1])}
function toast(msg,ms,urgent){if(urgent){if(toastCur!==null&&toastCur!==msg&&$('toast').classList.contains('on')&&TQ.length<3)TQ.unshift([toastCur,2600,performance.now()]);toastShow(msg,ms);return}if(toastCur===null){toastShow(msg,ms);return}if(msg!==toastCur&&TQ.length<3&&!TQ.some(q=>q[0]===msg))TQ.push([msg,ms,performance.now()])}

/* ---------- play statistics ----------
   Anonymous numbers about how the game is played, so problems can be found and fixed: a random install id, no name,
   no account, no advertising id, no contacts or location. Nothing is sent while TEL_KEY is empty, and nothing is
   recorded when the player turns "Play statistics" off in Settings. Events wait in a small local queue, so offline
   play is counted the next time the game is online. ?teldbg=1 collects events in TEL.log without sending them. */
const TEL_HOST='https://eu.i.posthog.com',TEL_KEY='phc_mcMkrz8RjenvTJTMvoJrn9vGESsHN4Hk28hRYZ3WBFqc';
const TEL={q:[],log:/[?&]teldbg=1/.test(location.search)?[]:null,sid:Math.random().toString(36).slice(2,12),n:0,t0:Date.now(),errs:0,seen:{},busy:false,dirty:false,fc:0,run:null,wv:null};
const TELQ='flickstorm-telq';
function telAvail(){return !!TEL.log||(!!TEL_KEY&&location.protocol!=='file:'&&!/[?&]notel=1/.test(location.search))}
function telOn(){return telAvail()&&!(G.set&&+G.set.stats===0)}
const TEL_SRC=(()=>{try{const m=/[?&]src=([a-z0-9_-]{1,16})(&|$)/.exec(location.search);if(m){sessionStorage.fsSrc=m[1];return m[1]}return sessionStorage.fsSrc||''}catch(e){return''}})();
function telPlat(){try{if(NAT)return Capacitor.getPlatform()}catch(e){}return DESK?'desktop':'web'}
function telBase(){const d=G.t0?Math.floor((Date.now()-G.t0)/864e5):0;return{v:VERSION,build:BUILD,plat:telPlat(),src:TEL_SRC||undefined,sid:TEL.sid,scr:innerWidth+'x'+innerHeight,dpr:Math.round((window.devicePixelRatio||1)*10)/10,lang:(navigator.language||'').slice(0,5),ui:LANG,lowfx:lowFx()?1:0,day:d,sess:G.ns|0,runs:(G.tot&&G.tot.runs)|0,best:G.best|0}}
function tel(ev,p){try{if(!telOn())return;if(!G.tid){G.tid='i'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);G.t0=Date.now();save()}
  const o={e:ev,t:Date.now(),n:++TEL.n,u:telUid(),p:p||{}};TEL.q.push(o);if(TEL.q.length>400)TEL.q.splice(0,TEL.q.length-400);if(TEL.log)TEL.log.push(o);TEL.dirty=true}catch(e){}}
function telUid(){try{if(crypto.randomUUID)return crypto.randomUUID()}catch(e){}return'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,ch=>{const r=Math.random()*16|0;return(ch==='x'?r:r&3|8).toString(16)})}
function telStore(){if(!TEL.dirty)return;TEL.dirty=false;try{localStorage.setItem(TELQ,JSON.stringify(TEL.q.slice(-400)))}catch(e){}}
function telFlush(last){telStore();try{if(!TEL_KEY||!TEL.q.length||TEL.busy||!telOn())return;const n=Math.min(TEL.q.length,100),base=telBase(),url=TEL_HOST+'/batch/';
  const body=JSON.stringify({api_key:TEL_KEY,batch:TEL.q.slice(0,n).map(x=>({event:x.e,uuid:x.u||telUid(),timestamp:new Date(x.t).toISOString(),properties:Object.assign({distinct_id:G.tid,$process_person_profile:false,$geoip_disable:true,seq:x.n},base,x.p)}))});
  const done=()=>{TEL.q.splice(0,n);TEL.dirty=true;telStore()};
  TEL.busy=true;fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:!!last&&body.length<60000}).then(r=>{if(r.ok)done()}).catch(()=>{}).then(()=>{TEL.busy=false})}catch(e){TEL.busy=false}}
function telErr(msg,src,line,col,stack){try{if(TEL.errs>=10)return;const k=String(msg).slice(0,80)+':'+line+':'+col;if(TEL.seen[k])return;TEL.seen[k]=1;TEL.errs++;
  tel('error',{msg:String(msg).slice(0,200),src:String(src||'').split('/').pop().split('?')[0],line:line|0,col:col|0,stack:String(stack||'').replace(/https?:\/\/[^\s)]*\//g,'').slice(0,500),state:typeof state==='string'?state:'',wave:typeof R==='object'&&R?R.wave|0:0})}catch(e){}}
addEventListener('error',e=>telErr(e.message,e.filename,e.lineno,e.colno,e.error&&e.error.stack));
addEventListener('unhandledrejection',e=>{const r=e.reason;telErr('promise: '+(r&&r.message||r),'',0,0,r&&r.stack)});
function telInit(){if(!telAvail())return;try{const s=JSON.parse(localStorage.getItem(TELQ)||'[]');if(Array.isArray(s))TEL.q=s.filter(x=>x&&x.e&&x.t>Date.now()-30*864e5).slice(-400)}catch(e){}
  (function fr(){TEL.fc++;requestAnimationFrame(fr)})();setInterval(()=>telFlush(false),20000);setTimeout(()=>telFlush(false),2500);setTimeout(()=>telFlush(false),9000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){tel('app_hide',{dur:Math.round((Date.now()-TEL.t0)/1000)});telFlush(true)}else{TEL.t0=Date.now();tel('app_show',{});setTimeout(()=>telFlush(false),1500)}});
  addEventListener('pagehide',()=>telFlush(true))}
