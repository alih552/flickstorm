'use strict';
/* Flickstorm RANKS (lane board, PLAN-2.0 section 7d and lane 9.10). Flag board.
   Five boards: best (Best Run: a normal run, any Heat), rift (Daily Rift), dclimb, wclimb (Daily / Weekly Climb) and rush (a full
   Boss Rush clear). Two halves:
   1. YOUR TOP 10, on this device: no account, no network, every platform. A finished counted run takes its place at 'runEnd'; the
      run-over screen gets one chip next to NEW BEST ("#3 in your Top 10"); a tap opens the list with this run lit, climbing from
      the bottom to its place. Also one row at the end of the mode sheet and one button in Records. Nothing on the title screen.
      Never on a board: Quick Start runs, Rift and Climb practice, a Boss Rush that was not cleared.
   2. WORLD RANKS (Game Center, Play Games, Steam): written, switched off. BOARD_NET is 0 for every platform, so bdProv() is null,
      BOARD.submit() does nothing, nothing is queued and no button, switch or toast about it is shown. Turning one on needs the
      owner's store setup first (flickstorm-growth/big/push-1223/board-owner-steps.md).
   Save: G.board={q,last,on,seen,in,bf,top}, made at the first run or the first look, never at load (an untouched save stays as it was):
     top[id] = up to 10 rows, best first: best {w,z,h,t,s?} wave, Heat, hero, end time, Stock; rift {k,w,s,h} day, wave, seconds;
       dclimb / wclimb {k,m,h} day or week, metres; rush {s,h,t} seconds
     q = scores waiting for the network (max 20), last[id]={k,v,r} the last one accepted and its rank, on = the Online ranks switch,
     in = 1 once the player has signed in, seen = the first toast, bf = 1 once the old records were read in
   boardFix() drops every row that could not be real (BDC caps), so an edited or broken save can neither crash a screen nor post.
   No rnd(), no tel(), nothing drawn on the canvas, no reward for a rank. */
const BOARD_NET={ios:0,android:0,steam:0};
const BDS={
  best:{ic:'comet',n:()=>T('Best Run'),d:()=>T('Your best normal runs. Quick Start runs do not count.')},
  rift:{ic:'sun',day:1,n:()=>'Daily Rift',d:()=>T('Your best days. One counted run a day.')},
  rush:{ic:'skull',n:()=>'Boss Rush',d:()=>T('Your fastest clears of all 4 bosses.')},
  dclimb:{ic:'flag',day:1,n:()=>T('Daily Climb'),d:()=>T('Your best days. One counted run a day.')},
  wclimb:{ic:'target',week:1,n:()=>T('Weekly Climb'),d:()=>T('Your best weeks. One counted run a week.')}};
/* what can be real: a wave, a Climb's floor, seconds; the shortest time a wave, a floor and a Boss Rush boss can take */
const BDC={n:10,q:20,wave:400,floor:400,m:70,sec:86400,wMin:1.5,fMin:1.5,rush:20};
const boardOn=()=>v2('board');
const bdObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const bdInt=(v,lo,hi)=>typeof v==='number'&&Number.isInteger(v)&&v>=lo&&v<=hi;
/* 'Y-M-D' (dayKey) or 'YYYY-Www' (dcWeekKey) -> whole days since 1970 (a week: its Monday), or -1 */
function bdKeyDay(id,k){if(typeof k!=='string')return -1;let m;
  if(BDS[id].week){m=/^(\d{4})-W(\d{2})$/.exec(k);if(!m||+m[2]<1||+m[2]>53)return -1;const j=Date.UTC(+m[1],0,4);return Math.round(j/864e5)-(new Date(j).getUTCDay()+6)%7+(+m[2]-1)*7}
  m=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(k);if(!m)return -1;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
  return d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?Math.round(d/864e5):-1}
const bdKeyNow=id=>BDS[id].week?(typeof dcWeekKey==='function'?dcWeekKey():''):BDS[id].day?dayKey():'';
/* one row, cleaned: a new object with known fields only, or null */
function bdRow(id,e){if(!bdObj(e)||typeof e.h!=='string'||!Object.prototype.hasOwnProperty.call(HEROES,e.h))return null;
  const t=bdInt(e.t,1,Date.now()+864e5)?e.t:0,s=bdInt(e.s,1,BDC.sec)?e.s:0;
  if(id==='best'){if(!bdInt(e.w,1,BDC.wave))return null;const o={w:e.w,z:bdInt(e.z,0,10)?e.z:0,h:e.h,t};if(e.s===1)o.s=1;return o}
  if(id==='rush')return s>=BDC.rush?{s,h:e.h,t}:null;
  const kd=bdKeyDay(id,e.k);if(kd<20000||kd>Date.now()/864e5+2)return null;/* 20000 = Oct 2024 */
  if(id==='rift')return bdInt(e.w,1,BDC.wave)?{k:e.k,w:e.w,s,h:e.h}:null;
  return bdInt(e.m,BDC.m,BDC.m*BDC.floor)&&e.m%BDC.m===0?{k:e.k,m:e.m,h:e.h}:null}
/* best first; a tie never overtakes: the older one keeps its place */
const BDCMP={best:(a,b)=>b.w-a.w||b.z-a.z||a.t-b.t,rush:(a,b)=>a.s-b.s||a.t-b.t,
  rift:(a,b)=>b.w-a.w||(a.s||1e9)-(b.s||1e9)||bdKeyDay('rift',a.k)-bdKeyDay('rift',b.k),
  dclimb:(a,b)=>b.m-a.m||bdKeyDay('dclimb',a.k)-bdKeyDay('dclimb',b.k),wclimb:(a,b)=>b.m-a.m||bdKeyDay('wclimb',a.k)-bdKeyDay('wclimb',b.k)};
/* ---------- save ---------- */
function boardFix(){if(!bdObj(G.board))G.board={};const b=G.board,top=bdObj(b.top)?b.top:{},T0={};
  for(const id in BDS){const seen={},a=Array.isArray(top[id])?top[id].slice(0,200):[];
    T0[id]=a.map(e=>bdRow(id,e)).filter(e=>e&&!(e.k&&seen[e.k])&&(e.k?seen[e.k]=1:1)).sort(BDCMP[id]).slice(0,BDC.n)}
  b.top=T0;
  b.q=(Array.isArray(b.q)?b.q.slice(-200):[]).map(bdQRow).filter(Boolean).slice(-BDC.q);
  const l=bdObj(b.last)?b.last:{};b.last={};
  for(const id in BDS){const x=l[id];if(bdObj(x)&&typeof x.k==='string'&&(x.k===''||bdKeyDay(id,x.k)>=0)&&bdInt(x.v,1,1e9))b.last[id]={k:x.k,v:x.v,r:bdInt(x.r,1,1e9)?x.r:0}}
  b.on=b.on===0?0:1;for(const k of ['seen','in','bf'])b[k]=b[k]?1:0;
  if(!b.bf){b.bf=1;bdOld()}
  return b}
let bdG=null;
/* the save's boards, cleaned once per loaded save (G is replaced by a reset or a loaded code) */
function bdGet(){if(bdG!==G.board||!bdG)bdG=boardFix();return bdG}
/* the first time: the runs the save already knows about. Undated rows carry t 0 and read "Earlier": the old records did not keep whether a
   run was a Quick Start; one the history still knows about is left out, and so is the 30 a win writes while its run is still going */
function bdOld(){const hs=Array.isArray(G.hist)?G.hist.filter(bdObj):[],n=v=>Math.floor(+v)||0;
  const have={},quick={};{const u=bdObj(G.run)?G.run:R;if(u&&u.winCounted)quick[u.hero+(u.heat|0)+'/30']=1}
  for(const r of hs){if(r.d||r.r)continue;const w=n(r.w),z=n(r.heat);if(r.q){quick[r.h+z+'/'+w]=1;continue}bdAdd('best',{w,z,h:r.h,t:n(r.t)});have[r.h+z+'/'+w]=1}
  for(const h in bdObj(G.bw)?G.bw:{}){const a=G.bw[h];if(Array.isArray(a))a.forEach((w,z)=>{const k=h+z+'/'+n(w);if(!have[k]&&!quick[k]){have[k]=1;bdAdd('best',{w:n(w),z,h,t:0})}})}
  /* a save from before 1.1.0's records: best wave per hero, Heat unknown */
  for(const h in bdObj(G.bestBy)?G.bestBy:{}){const w=n(G.bestBy[h]);if(![0,1,2,3,4,5,6,7,8,9,10].some(z=>have[h+z+'/'+w]||quick[h+z+'/'+w]))bdAdd('best',{w,z:0,h,t:0})}
  bdSync()}
/* the per-day, per-week and Boss Rush records of the save, read again each time a list opens (a run that ended outside gameOver) */
function bdSync(){const n=v=>Math.floor(+v)||0,ru=G.rec&&bdObj(G.rec.rush)?G.rec.rush:{},top=G.board.top;
  for(const x of Array.isArray(G.rh)?G.rh:[])if(bdObj(x))bdAdd('rift',{k:x.k,w:n(x.w),h:x.h});
  if(bdObj(G.rbest))bdAdd('rift',{k:G.rbest.k,w:n(G.rbest.w),h:G.rbest.h});
  for(const h in ru)if(bdObj(ru[h])&&!top.rush.some(e=>e.h===h&&e.s<=n(ru[h].t)))bdAdd('rush',{s:n(ru[h].t),h,t:0});
  if(typeof dcSpec==='function'&&bdObj(G.climb))for(const [id,m] of [['dclimb',G.climb.dh],['wclimb',G.climb.wh]])if(bdObj(m))for(const k in m){
    const d=bdKeyDay(id,k);if(d>=0){const u=new Date(d*864e5);bdAdd(id,{k,m:n(m[k]),h:dcSpec(id,new Date(u.getUTCFullYear(),u.getUTCMonth(),u.getUTCDate(),12)).hero})}}}
/* put a row on a list; returns its rank 1..10, or 0. A day or week has one row: a better result replaces it */
function bdAdd(id,e){e=bdRow(id,e);if(!e)return 0;const a=G.board.top[id],c=BDCMP[id];
  if(e.k){const i=a.findIndex(x=>x.k===e.k);if(i>=0){if(c(e,a[i])>=0)return i+1;a.splice(i,1)}}
  let i=a.length;while(i>0&&c(e,a[i-1])<0)i--;if(i>=BDC.n)return 0;a.splice(i,0,e);a.length=Math.min(a.length,BDC.n);return i+1}
/* ---------- the finished run ---------- */
const BD={now:null,id:'',busy:0,rose:null};
/* the board and row of the run that just ended, or null when it has none */
function bdOfRun(){if(!R)return null;const sec=Math.round(+R.time)||0,h=R.hero,t=Math.floor(Date.now());
  if(R.rush)return R.rushDone?{id:'rush',e:{s:Math.round(+R.rt)||0,h,t},sec:Math.round(+R.rt)||0}:null;
  if(R.daily)return R.prac?null:{id:'rift',e:{k:R.daily,w:R.wave,s:sec,h},sec};
  if(R.mode==='dclimb'||R.mode==='wclimb'){const c=R.climb;return c&&!c.pr&&c.dk?{id:R.mode,e:{k:c.dk,m:c.m,h},sec}:null}
  if(climbRun()||R.quick)return null;
  const e={w:R.wave,z:R.heat|0,h,t};if(R.stock)e.s=1;return{id:'best',e,sec}}
/* also called by showRushWin (ui.js) before it saves: a clear counts even when the app is closed on that screen. Once per run */
function boardRun(){if(BD.now&&BD.now.run===R)return;BD.now=null;if(!boardOn())return;try{const x=bdOfRun();if(!x)return;bdGet();const e=bdRow(x.id,x.e);if(!e)return;
  const rk=bdAdd(x.id,e);BD.now={id:x.id,e,rk,run:R};BOARD.submit(x.id,bdVal(x.id,e),{k:e.k||'',h:e.h,s:x.sec});
  if(bdProv()&&x.id==='rift'&&G.board.on&&!G.board.seen){G.board.seen=1;setTimeout(()=>toast(ico('trophy')+' '+esc(T('Daily ranks are on: see where you stand')),3600),1200)}}catch(e){BD.now=null}}
FSH.on('runEnd',boardRun);
/* made (and the old records read) before the run can add to them: after it, the run would be counted twice */
FSH.on('newRun',()=>{BD.now=null;BD.rose=null;if(boardOn())try{bdGet()}catch(e){}});
const bdVal=(id,e)=>id==='rush'?e.s:id==='best'||id==='rift'?e.w:e.m;
/* ---------- the run-over chip ---------- */
/* next to NEW BEST when there is one, else on its own line above the gold; from the second run on a board (a list of one says nothing) */
function bdChip(){const x=BD.now;if(!x||x.run!==R||G.board.top[x.id].length<2&&!bdProv())return'';const l=G.board.last[x.id],w=bdProv()&&l&&l.r&&l.k===(x.e.k||'')?l.r:0;
  const s=w?(BDS[x.id].day?T('#{0} today',w):BDS[x.id].week?T('#{0} this week',w):T('#{0} in the world',w)):x.rk?T('#{0} in your Top 10',x.rk):T('Your Top 10');
  return`<button class="bdc${x.rk||w?' hot':''}" id="goRanks" data-bd="${x.id}">${ico('trophy')}<span>${esc(s)}</span>${ico('arrowR')}</button>`}
FSH.on('overPanel',()=>{try{bdOver()}catch(e){console.error(e)}});/* never in the way of the buttons wired after it */
function bdOver(){if(!boardOn())return;const h=bdChip(),o=$('ovc');if(!h||!o)return;const a=o.querySelector('.newbest,.nearbest'),b=$('earn');
  if(a)a.insertAdjacentHTML('afterend',' '+h);else if(b)b.insertAdjacentHTML('beforebegin','<div>'+h+'</div>')}
/* ---------- the list ---------- */
const bdHas=()=>{const b=bdGet();return Object.keys(BDS).filter(id=>b.top[id].length)};
const bdDate=y=>{try{return new Intl.DateTimeFormat(LTAG[LANG]||'en',Object.assign({day:'numeric',month:'short'},y?{year:'numeric'}:{}))}catch(e){return{format:x=>x.toISOString().slice(0,10)}}};
function bdWhen(id,e){let d;if(e.k){const u=new Date(bdKeyDay(id,e.k)*864e5);d=new Date(u.getUTCFullYear(),u.getUTCMonth(),u.getUTCDate(),12)}else if(e.t)d=new Date(e.t);else return'';
  const f=bdDate(d.getFullYear()!==new Date().getFullYear());if(BDS[id].week&&f.formatRange)try{return f.formatRange(d,new Date(+d+6*864e5))}catch(x){}return f.format(d)}
const bdMain=(id,e)=>id==='rush'?mmss(e.s):id==='best'||id==='rift'?T('wave {0}',e.w):T('{0} m',fmt(e.m));
function bdLine(id,e,n,me){const sub=[];if(id==='best'&&e.z)sub.push('Heat '+e.z);if(id==='rift'&&e.s)sub.push(mmss(e.s));const w=bdWhen(id,e)||(id==='best'?T('Earlier'):'');if(w)sub.push(esc(w));
  return`<div class="bdr${n===1?' top':''}${me?' me':''}"><b class="bdn">${n||'–'}</b><span class="bdt"><b><i class="orb" style="color:${HEROES[e.h].col}"></i>${esc(HEROES[e.h].name)}${id==='best'&&e.s?' <em>'+T('STOCK')+'</em>':''}</b><small>${sub.join(' · ')}</small></span>${me?`<u>${esc(T('THIS RUN'))}</u>`:''}<b class="bdv">${esc(bdMain(id,e))}</b></div>`}
/* what this run was short of, when the list is full and it did not make it */
function bdGap(id,e){const z=G.board.top[id][BDC.n-1];if(!z)return'';
  if(id==='rush')return T('{0} s faster for the Top 10',e.s-z.s+1);if(id==='best'||id==='rift'){const n=z.w-e.w+1;return TN('{n} more wave for the Top 10|{n} more waves for the Top 10',n)}
  return T('{0} m more for the Top 10',fmt(z.m-e.m+BDC.m))}
function openRanks(id){const b=bdGet();bdSync();const L=bdHas();if(!L.length){sfx('deny');return}
  if(!L.includes(id))id=L.includes(BD.id)?BD.id:L[0];BD.id=id;
  const x=BD.now&&BD.now.run===R&&BD.now.id===id&&(state==='over'||state==='cards')?BD.now:null,a=b.top[id],mi=x&&x.rk?a.findIndex(e=>JSON.stringify(e)===JSON.stringify(x.e)):-1;
  const tabs=L.length>1?`<div class="bdtabs">${L.map(k=>`<button class="bdtab b-${k}${k===id?' on':''}" data-bdt="${k}" aria-label="${esc(BDS[k].n())}"${k===id?' aria-current="true"':''}>${ico(BDS[k].ic)}</button>`).join('')}</div>`:'';
  openSheet('Your Top 10',`${tabs}<div class="bdh"><b>${esc(BDS[id].n())}</b><span>${esc(BDS[id].d())}</span></div><div class="bdl">${a.map((e,i)=>bdLine(id,e,i+1,i===mi)).join('')}</div>${x&&!x.rk?`<div class="bdmiss">${bdLine(id,x.e,0,1)}<span>${esc(bdGap(id,x.e))}</span></div>`:''}${bdProv()&&b.on?`<button class="btn lnk" id="bdWorld" data-bdw="${id}">${ico('globe')} ${esc(T('World ranks'))}</button>`:''}`);
  $('shG').style.visibility='hidden';/* no gold here: ranks pay nothing */
  if(mi>=0&&BD.rose!==x){BD.rose=x;bdRise(mi)}
  const me=document.querySelector('#shB .bdr.me');if(me&&mi!==0)try{me.scrollIntoView({block:'nearest'})}catch(e){}}
/* the new row climbs from under the list to its place; each row it passes steps down by one. Transforms only, once per run */
function bdRise(mi){const rs=[...document.querySelectorAll('#shB .bdl .bdr')],me=rs[mi],n=rs.length-1-mi;if(!me)return;
  if(!me.animate||matchMedia('(prefers-reduced-motion:reduce)').matches){sfx('reward',{vol:.5});return}
  const st=n>0?rs[mi+1].offsetTop-me.offsetTop:0,D=n>0?260+90*n:0,ez='cubic-bezier(.3,.1,.25,1)';me.style.zIndex=2;
  if(n>0)me.animate([{transform:`translateY(${st*n}px)`},{transform:'none'}],{duration:D,delay:240,easing:'linear',fill:'backwards'});
  for(let i=1;i<=n;i++)rs[mi+i].animate([{transform:`translateY(${-st}px)`},{transform:'none'}],{duration:170,delay:240+D*(n-i+.35)/n-40,easing:ez,fill:'backwards'});
  me.animate([{scale:'1'},{scale:'1.05'},{scale:'1'}],{duration:260,delay:240+D,easing:'ease-out'});
  setTimeout(()=>{if(me.isConnected){sfx('reward',{vol:.5});haptic(20)}},240+D)}
/* the row at the end of the mode sheet (hangar.js) and the button in Records */
function boardModeRow(){if(!boardOn()||!bdHas().length)return'';return`<button class="btn lnk bdlnk" id="mRanks" data-bd="">${ico('trophy')} ${esc(T('Your Top 10'))}</button>`}
FSH.on('recRows',xr=>{const h=boardModeRow();if(h)xr.unshift(h.replace('mRanks','rRanks'))});
document.addEventListener('click',e=>{const q=s=>e.target&&e.target.closest?e.target.closest(s):null;let b;
  if(b=q('[data-bd]')){const k=$('sheet').hidden?'':$('sheet').dataset.k,up=hubBack,f=k==='Modes'?openModes:k==='Records'?openRecords:null;
    if(!k&&!ovReady())return;/* a tap still meant for the arena */
    sfx('ui');if(f)hubBack=()=>{f();hubBack=up};openRanks(b.dataset.bd)}
  else if(b=q('[data-bdt]')){sfx('pick');openRanks(b.dataset.bdt)}
  else if(b=q('[data-bdw]')){sfx('ui');BOARD.world(b.dataset.bdw)}
  else if(b=q('[data-bdon]')){bdGet().on=+b.dataset.bdon?1:0;if(!G.board.on)G.board.q=[];save();sfx('ui');openSettings()}});
/* ---------- world ranks (off: see the header) ---------- */
/* the platform's service behind one shape: {ok(), signIn(), submit(name, score, tag), show(name)}, each a promise; null = none.
   A ?test page on a dev host may put a stub in window.__bdStub */
function bdProv(){if(V2T&&window.__bdStub)return window.__bdStub;
  if(NAT){let p='';try{p=Capacitor.getPlatform()}catch(e){}return BOARD_NET[p]===1?BDNAT:null}
  return FSD&&BOARD_NET.steam===1&&typeof FSD.boardSubmit==='function'?BDSTEAM:null}
const BDNAT={signIn:()=>nat('FlickBoards','signIn').then(r=>!!(r&&r.ok)),submit:(n,v,g)=>nat('FlickBoards','submit',{board:n,score:v,tag:g}),show:n=>nat('FlickBoards','show',{board:n})};
const BDSTEAM={signIn:()=>Promise.resolve(true),submit:(n,v,g)=>FSD.boardSubmit(n,v,g),show:n=>FSD.boardShow(n)};
/* the board's name at the service. A day runs up to 50 h around the world (UTC+14 to UTC-12), so neighbouring days overlap: the
   days take turns on 3 boards (a, b, c) and the weeks on 2, and nobody is ranked against a different day's tower */
function bdName(id,k){const d=bdKeyDay(id,k||'');return BDS[id].day?id+'_'+'abc'[d%3]:BDS[id].week?id+'_'+'ab'[Math.floor((d+3)/7)%2]:id}
/* a score that may be sent: possible, and played in a possible time */
function bdSane(id,v,x){if(!bdInt(v,1,1e6)||!bdObj(x))return false;const s=+x.s||0;
  if(id==='rush')return v>=BDC.rush&&v<=BDC.sec;if(!(s>0&&s<=BDC.sec*7))return false;
  if(id==='best'||id==='rift')return v<=BDC.wave&&s>=v*BDC.wMin;return v%BDC.m===0&&v<=BDC.m*BDC.floor&&s>=v/BDC.m*BDC.fMin}
function bdQRow(q){if(!bdObj(q)||typeof q.id!=='string'||!Object.prototype.hasOwnProperty.call(BDS,q.id)||typeof q.k!=='string'||!bdSane(q.id,q.v,{s:q.s}))return null;const B=BDS[q.id];
  if(B.day||B.week?bdKeyDay(q.id,q.k)<0:q.k!=='')return null;return{id:q.id,v:q.v,k:q.k,s:q.s,h:HEROES[q.h]?q.h:'nova'}}
const bdBetter=(id,a,b)=>id==='rush'?a<b:a>b;
const BOARD={
  /* queue a counted run's score and try to send it. false = not taken (no service, switched off, impossible, a stale day) */
  submit(id,score,extra){if(!boardOn()||!bdProv()||!Object.prototype.hasOwnProperty.call(BDS,id))return false;const b=bdGet();if(!b.on)return false;const x=extra||{};
    const q=bdQRow({id,v:score,k:x.k||'',s:x.s,h:x.h});if(!q||q.k!==bdKeyNow(id))return false;
    /* one waiting score per board and day: the better one. (Newest wins would let a weak run erase a strong one not sent yet) */
    const i=b.q.findIndex(o=>o.id===id&&o.k===q.k);if(i>=0){if(!bdBetter(id,q.v,b.q[i].v))return false;b.q.splice(i,1)}
    b.q.push(q);b.q=b.q.slice(-BDC.q);save();BOARD.flush();return true},
  /* send what waits, oldest first; nothing before the player has signed in; stops at the first failure and keeps the rest */
  flush(){const p=bdProv();if(BD.busy||!p||!boardOn())return Promise.resolve(0);const b=bdGet();if(!b.on||!b.in||!b.q.length||navigator.onLine===false)return Promise.resolve(0);BD.busy=1;let n=0;
    const step=()=>{const B=G.board,q=B===b&&b.on?b.q[0]:null;if(!q)return;if(q.k!==bdKeyNow(q.id)){b.q.shift();return step()}/* its day is over */
      return Promise.resolve(p.submit(bdName(q.id,q.k),q.v,q.h)).catch(e=>{if(/bad (score|board)/.test(e&&e.message||'')){const i=b.q.indexOf(q);if(i>=0)b.q.splice(i,1);return 0}throw e})/* refused for good: drop it, the rest goes on */.then(r=>{if(r===0)return step();if(!r||r.ok===false)throw 0;const i=b.q.indexOf(q);if(i>=0)b.q.splice(i,1);b.last[q.id]={k:q.k,v:q.v,r:bdInt(r.rank,1,1e9)?r.rank:0};n++;save();return step()})};
    return Promise.resolve().then(step).catch(()=>{}).then(()=>{BD.busy=0;if(n)bdChipNew();return n})},
  open(id){if(boardOn())openRanks(id)},
  /* the platform's own screen; the only place that can show a sign-in */
  world(id){const p=bdProv();if(!p||!boardOn()||!BDS[id])return Promise.resolve(false);const b=bdGet();
    /* always ask the service: it answers at once for a player who is still signed in, and one who signed out gets the sign-in again */
    return Promise.resolve(p.signIn()).then(ok=>{if(!ok){b.in=0;save();return false}b.in=1;save();return BOARD.flush().then(()=>p.show(bdName(id,bdKeyNow(id)))).then(()=>true)})
      .catch(()=>false).then(ok=>{if(!ok)toast(esc(T('World ranks are not available right now. Your scores stay on this device.')),2800,true);return ok})}};
function bdChipNew(){const c=$('goRanks'),h=c&&bdChip();if(h)c.outerHTML=h}
/* scores made offline go out when the network or the player comes back */
addEventListener('online',()=>{BOARD.flush()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)BOARD.flush()});setTimeout(()=>BOARD.flush(),4000);
/* a loaded save code brings the rows, never another device's sign-in or waiting scores (ui.js) */
function boardImport(o){if(bdObj(o.board)){o.board.in=0;o.board.q=[];o.board.last={}}}
/* Settings: shown only where a service is switched on */
function boardSetRow(){if(!boardOn()||!bdProv())return'';const on=bdGet().on;
  return`<div class="setrow">${esc(T('Online ranks'))} <div class="seg"><button data-bdon="1" class="${on?'on':''}">${T('On')}</button><button data-bdon="0" class="${on?'':'on'}">${T('Off')}</button></div></div>`}
/* ---------- style ---------- */
(()=>{try{const s=document.createElement('style');s.textContent=`
.bdc{position:relative;display:inline-flex;align-items:center;gap:5px;margin:4px 0 0 2px;padding:3px 9px 4px;border:2px solid var(--ink);border-radius:999px;background:linear-gradient(#1f4fc4,#1a40a8);color:#fff;font:400 14px/1.2 var(--fd);letter-spacing:.02em;text-shadow:var(--ts1);box-shadow:0 2px 0 var(--ink);vertical-align:top;cursor:pointer}
.bdc::after{content:'';position:absolute;inset:-9px -4px}.bdc.hot{background:linear-gradient(#ffd94a,#ff9e0a)}.bdc:active{transform:translateY(2px);box-shadow:none}.bdc svg{width:15px;height:15px;flex:none}.bdc svg:last-child{width:11px;height:11px;opacity:.85}
.bdtabs{display:flex;gap:10px;justify-content:center;margin:2px 0 12px}.bdtab{width:52px;height:50px;border:2px solid var(--ink);border-radius:13px;display:grid;place-items:center;background:var(--gl,none),#22d3c5;box-shadow:0 3px 0 var(--ink);cursor:pointer;transform:scale(.86);transition:transform .14s}
.bdtab.b-rift{background:var(--gl,none),#ffc21a}.bdtab.b-rush{background:var(--gl,none),#ff8a1e}.bdtab.b-dclimb{background:var(--gl,none),#6fcf4a}.bdtab.b-wclimb{background:var(--gl,none),#ff5aa8}
.bdtab .ico{font-size:24px;fill:#fff;stroke:var(--ink);stroke-width:16;stroke-linejoin:round;paint-order:stroke fill;overflow:visible}.bdtab.on{transform:none;box-shadow:0 0 0 2px #fff,0 6px 0 1px var(--ink)}
.bdh{text-align:center;margin-bottom:10px}.bdh b{display:block;font:400 24px/1.15 var(--fd);color:#fff;text-shadow:var(--ts2);letter-spacing:.02em}.bdh span{font:500 13px/1.35 var(--ft);color:#cfe0ff}
.bdl{display:flex;flex-direction:column;gap:7px;position:relative;padding-bottom:4px}
.bdr{position:relative;display:flex;align-items:center;gap:10px;min-height:48px;padding:5px 12px 7px 6px;border:2px solid var(--ink);border-radius:12px;background:linear-gradient(180deg,#1b3f9e,#14307f);box-shadow:inset 0 -4px 0 #0c2163,inset 0 2px 0 rgba(255,255,255,.18),0 3px 0 var(--ink);text-align:left}
.bdn{flex:0 0 36px;height:34px;border:2px solid var(--ink);border-radius:9px;display:grid;place-items:center;font:400 19px/1 var(--fd);color:#fff;text-shadow:var(--ts1);background:linear-gradient(#5aa6ff,#2f6ff0);box-shadow:inset 0 -3px 0 #1a4fb8}
.bdr.top .bdn{background:linear-gradient(#ffe45a,#ff9e0a);box-shadow:inset 0 -3px 0 #c47a00}
.bdt{flex:1 1 0;min-width:0}.bdt>b{display:flex;align-items:center;gap:6px;font:400 16px/1.25 var(--fd);color:#fff;text-shadow:var(--ts1);letter-spacing:.02em}.bdt .orb{flex:none;width:13px;height:13px}.bdt em{font:400 11px/1 var(--fd);color:#ffe45a}
.bdt small{display:block;font:500 12.5px/1.3 var(--ft);color:#cfe0ff;min-height:1.3em}.bdt small:empty{display:none}
.bdv{flex:none;font:400 19px/1.1 var(--fd);color:#ffe45a;text-shadow:var(--ts1);letter-spacing:.02em;white-space:nowrap}
.bdr.me{background:linear-gradient(180deg,#2f8bff,#1f4fc4);box-shadow:inset 0 -4px 0 #163a9e,inset 0 2px 0 rgba(255,255,255,.35),0 0 0 2px #ffd030,0 5px 0 1px var(--ink)}
.bdr u{position:absolute;top:-9px;right:10px;padding:1px 8px 2px;border:2px solid var(--ink);border-radius:999px;background:linear-gradient(#ff5aa8,#d8207a);color:#fff;font:400 11px/1.25 var(--fd);letter-spacing:.03em;text-decoration:none;text-shadow:var(--ts1)}
.bdmiss{margin-top:18px;text-align:center}.bdmiss>span{display:block;margin-top:8px;font:500 13px/1.3 var(--ft);color:#ffe45a}
.bdlnk{margin:12px 0 0!important}#bdWorld{margin-top:16px}`;document.head.appendChild(s)}catch(e){}})();
