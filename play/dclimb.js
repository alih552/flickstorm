'use strict';
/* Flickstorm 2.0.20 DAILY CLIMB and WEEKLY CLIMB (cycle 86 lane D, PLAN-2.0 section 7b). Flag climb (as climb.js / climbui.js).
   The same tower for everyone that day (kind 'dclimb', key dayKey(), the Daily Rift's key) or that ISO week (kind 'wclimb', key
   dcWeekKey(), e.g. '2026-W52', local date, Monday start): the hero (frozen RIFT_H, depth.js), the land order of the 10-floor bands
   (Night Shallows first, then a permutation of the other three from the frozen DC_ROUTES; Bumper Works stays out of the Climb) and
   the run seed each floor's trapdoor spot is drawn from (R.climb.seed, climb.js clHatchX). Daily: Heat 0. Weekly: Heat 3.
   Honest limit (PLAN): the fight inside a floor still uses rnd(): the same tower, not the same frames.
   - dcSpec(kind, date) -> {kind, key, hero, heat, route, seed}: seed = the string hash of key + 'climb' / key + 'wclimb' (ui.js
     dailySpec's hash) into mulberry; draw order hero, route, seed.
   - startClimb('dclimb'|'wclimb') (climb.js) calls dcStart(kind): the spec's hero (need not be unlocked), its Heat (R.heat through
     newRun, so computeStats and every Heat rule see it; G.heat is put back at once), then climb.js's newRun handler calls dcApply()
     for the route and the seed. The plain Climb never reaches this file.
   - One counted run a day / a week: G.climb.dk / G.climb.wk = the key once a counted run STARTS (quitting does not refund it, as
     G.dtry for the Rift). Later runs with that key are practice (R.climb.pr = 1): no record, no bonus. The counted run's end
     ('climbEnd'): G.climb.dh[dayKey] / G.climb.wh[weekKey] = metres (pruned to the last 60 day keys / 26 week keys), G.climb.db /
     G.climb.wb = the best ever, and a gold bonus on top of the banked gold (R.climb.bon; ui.js gameOver adds it to the earned gold
     once): Daily 40 + 2 per floor reached, Weekly 100 + 3 per floor.
   - A Daily/Weekly Climb never writes G.climb.best, bh or sp (climbui.js climbRecord skips them for these kinds), no Daily Rift field,
     no tel(). Missions and trophies as a plain Climb.
   - The mode sheet rows (after 'climb', own:1: the start dialog asks itself), the run-over panel (dcOverHtml, called by
     climbui.js climbOverHtml; #goAgain plays the same tower again, as practice), Records (30-day and 12-week strips).
   No rnd(), nothing drawn on the canvas, no game state written outside a Daily/Weekly Climb's start and end. */
const DC_ROUTES=[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]];/* FROZEN: bands 11-20, 21-30, 31-40 (then again); band 1-10 is land 0 */
const DC_HEAT={dclimb:0,wclimb:3},DC_PAY={dclimb:[40,2],wclimb:[100,3]},DC_KEEP={dclimb:60,wclimb:26},DC_DAYS=30,DC_WEEKS=12;
const DC={pend:null,again:null};
const dcOn=()=>v2('climb');
const dcKind=k=>k==='wclimb'?'wclimb':'dclimb';
const dcRun=()=>!!R&&(R.mode==='dclimb'||R.mode==='wclimb')&&!!R.climb;
/* the ISO week of a local date: the week (Monday start) holding that date's Thursday, numbered in the Thursday's year */
function dcWeekKey(dt){dt=dt||new Date();const d=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate(),12),wd=(d.getDay()+6)%7;d.setDate(d.getDate()-wd+3);
  const y=d.getFullYear(),j=new Date(y,0,4,12),w=1+Math.round(((d-j)/864e5-3+(j.getDay()+6)%7)/7);return y+'-W'+String(w).padStart(2,'0')}
function dcSpec(kind,dt){kind=dcKind(kind);const key=kind==='wclimb'?dcWeekKey(dt):dayKey(dt||new Date());
  let h=7;for(const ch of key+(kind==='wclimb'?'wclimb':'climb'))h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;const r=mulberry(h);
  const hero=RIFT_H[Math.floor(r()*RIFT_H.length)],route=[0].concat(DC_ROUTES[Math.floor(r()*DC_ROUTES.length)]),seed=Math.floor(r()*2147483647);
  return{kind,key,hero,heat:DC_HEAT[kind],route,seed}}
/* ---------- save ---------- */
const dcSlot=k=>k==='wclimb'?{k:'wk',h:'wh',b:'wb',u:'wu'}:{k:'dk',h:'dh',b:'db',u:'du'};
function dcEnsure(){const c=ensureClimb();for(const k of ['db','wb'])if(k in c)c[k]=Math.floor(clNum(c[k],0,1e7));return c}/* db/wb appear with the first counted run (a load keeps G.climb's cycle-85 shape) */
/* a key is used when a counted run started on it: the newest one (dk/wk), any with a result, any in the started list (du/wu), so moving
   the device date back never gives a second counted run */
function dcUsed(k,key){const c=dcEnsure(),s=dcSlot(k);return c[s.k]===key||(c[s.h][key]|0)>0||Array.isArray(c[s.u])&&c[s.u].includes(key)}
function dcUse(k,key){const c=dcEnsure(),s=dcSlot(k),u=(Array.isArray(c[s.u])?c[s.u]:[]).filter(x=>typeof x==='string'&&x!==key);u.push(key);c[s.u]=u.slice(-DC_KEEP[k]);c[s.k]=key}
/* the order of keys, oldest first: day keys 'Y-M-D' (not padded) by date, week keys 'YYYY-Www' as text */
const dcOrd=k=>{const m=/^(\d+)-(\d+)-(\d+)$/.exec(k);return m?(+m[1])*1e4+(+m[2])*100+(+m[3]):0};
function dcPrune(map,kind){const ks=Object.keys(map),n=DC_KEEP[kind];if(ks.length<=n)return;
  ks.sort(kind==='wclimb'?(a,b)=>a<b?-1:a>b?1:0:(a,b)=>dcOrd(a)-dcOrd(b));for(const k of ks.slice(0,ks.length-n))delete map[k]}
/* ---------- start ---------- */
/* startClimb (climb.js) hands Daily/Weekly here; DC.again (the run-over panel's PLAY AGAIN) replays that panel's tower */
function dcStart(kind){kind=dcKind(kind);if(!dcOn())return false;const a=DC.again;DC.again=null;
  const re=!!a&&a.kind===kind,sp=re?a:dcSpec(kind),pr=re||dcUsed(kind,sp.key)?1:0;
  if(!pr)dcUse(kind,sp.key);/* the counted run is used once it starts */
  DC.pend={kind,key:sp.key,hero:sp.hero,heat:sp.heat,route:sp.route.slice(),seed:sp.seed,pr};
  const h0=G.heat;G.heat=sp.heat;/* newRun reads G.heat into R.heat before computeStats; put back right after */
  try{newRun(sp.hero,null,null,null,{mode:kind})}finally{G.heat=h0;DC.pend=null}
  save();return true}
/* climb.js's newRun handler, after its own seed draw: the spec's seed and land order */
function dcApply(){if(!dcRun())return;const p=DC.pend&&DC.pend.kind===R.mode?DC.pend:Object.assign(dcSpec(R.mode),{pr:1});
  const c=R.climb;c.seed=p.seed;c.dk=p.key;c.pr=p.pr?1:0;c.bon=0;c.hz=p.heat;R.route=p.route.slice()}
/* the start dialog (the mode sheet's PLAY and the row): hero, Heat, lands, counted or practice */
function dcAsk(kind){kind=dcKind(kind);const sp=dcSpec(kind),used=dcUsed(kind,sp.key),w=kind==='wclimb',hn=(HEROES[sp.hero]||HEROES.nova).name;
  const lands=sp.route.map(l=>esc(T((BIOMES[l]||BIOMES[0]).name))).join(' · ');
  const t=w?(used?T('Weekly Climb practice'):T('Weekly Climb')):(used?T('Daily Climb practice'):T('Daily Climb'));
  const msg=`<b>${hn}</b> · Heat ${sp.heat}<br>${T('Lands: {0}',lands)}<br><br>${used?(w?T("This week's counted run is used. This run is <b>practice</b>: it is not recorded and pays no bonus."):T("Today's counted run is used. This run is <b>practice</b>: it is not recorded and pays no bonus.")):(w?T("This is this week's <b>counted run</b>: its height goes into your records and pays a gold bonus. Later runs this week are practice."):T("This is today's <b>counted run</b>: its height goes into your records and pays a gold bonus. Later runs today are practice."))}${G.run?'<br>'+T('Your saved run will be lost.'):''}`;
  ask(t,msg,T('Start'),T('Cancel'),()=>{G.run=null;DC.again=null;if(typeof startClimb==='function')startClimb(kind)},!!G.run)}
/* ---------- the end of a Daily/Weekly Climb: record and bonus (counted runs only) ---------- */
function dcEnd(){if(!dcRun())return null;const cl=R.climb;if(cl.dcD)return cl.dcD;
  const k=R.mode,sl=dcSlot(k),c=dcEnsure(),m=Math.floor(clNum(cl.m,0,1e7)),n=Math.max(1,Math.floor(clNum(cl.n,1,1e5)));let bon=0;
  if(!cl.pr&&m>0){c[sl.h][cl.dk]=Math.max(c[sl.h][cl.dk]|0,m);dcPrune(c[sl.h],k);if(m>(c[sl.b]|0))c[sl.b]=m;const p=DC_PAY[k];bon=p[0]+p[1]*n}
  cl.bon=bon;cl.dcD={m,n,bon,pr:cl.pr?1:0,key:cl.dk,rec:c[sl.h][cl.dk]|0};
  save();return cl.dcD}
FSH.on('climbEnd',()=>{try{dcEnd()}catch(e){}});
/* ---------- the mode sheet rows (after 'climb'; own:1: dcAsk asks) ---------- */
function dcRow(kind){const w=kind==='wclimb';
  const st=()=>{const sp=dcSpec(kind),c=dcEnsure(),sl=dcSlot(kind);return{sp,used:dcUsed(kind,sp.key),rec:c[sl.h][sp.key]|0}};
  return{id:kind,icon:w?'target':'flag',name:()=>w?T('Weekly Climb'):T('Daily Climb'),own:1,
    line:()=>{const s=st(),hn=(HEROES[s.sp.hero]||HEROES.nova).name;return hn+(w?' · Heat '+s.sp.heat:'')+' · '+(s.used?(s.rec?(w?T('{0} m this week',fmt(s.rec)):T('{0} m today',fmt(s.rec))):T('practice')):T('counted run ready'))},
    chip:()=>{const s=st();return s.used?(s.rec?T('{0} m',fmt(s.rec)):T('practice')):T('ready')},
    lock:()=>cluOpen()?'':T('Beat a boss to unlock'),ready:()=>cluOpen()&&!st().used?1:0,go:()=>dcAsk(kind)}}
if(typeof MODE_ROWS!=='undefined'&&dcOn()&&!MODE_ROWS.some(r=>r.id==='dclimb')){const i=MODE_ROWS.findIndex(r=>r.id==='climb');
  MODE_ROWS.splice(i<0?MODE_ROWS.length:i+1,0,dcRow('dclimb'),dcRow('wclimb'))}
/* ---------- the run-over panel (climbui.js climbOverHtml hands Daily/Weekly here; o = {achs, DX, ups}) ---------- */
function dcOverHtml(o){if(!dcRun())return'';o=o||{};const d=climbRecord()||{m:0,n:1,land:0},e=dcEnd()||{m:0,n:1,bon:0,pr:1,rec:0},cl=R.climb,w=R.mode==='wclimb';
  const hr=HEROES[R.hero]||HEROES.nova,bi=BIOMES[d.land]||BIOMES[0],nm=w?T('Weekly Climb'):T('Daily Climb');
  DC.again={kind:R.mode,key:cl.dk,hero:R.hero,heat:cl.hz|0,route:(R.route||[0,1,2,3]).slice(),seed:cl.seed};/* PLAY AGAIN: this tower, as practice */
  const t=Math.max(0,Math.round(R.time||0)),mm=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  const kb=R.hp<=0&&typeof killerName==='function'&&killerName(R.lastHit)?`<br><span style="color:#ff9aa0">${ico('skull')} ${T('Final blow: {0}',esc(killerName(R.lastHit)))}</span>`:'';
  const res=e.pr?(e.rec?`<div class="nearbest">${esc(w?T("This week's counted run: {0} m",fmt(e.rec)):T("Today's counted run: {0} m",fmt(e.rec)))}</div>`:''):`<div class="newbest">${esc(w?T('This week: {0} m',fmt(e.rec||e.m)):T('Today: {0} m',fmt(e.rec||e.m)))}</div>`;
  return`<div class="ovT red">${T('RUN OVER')}</div><div class="ovS">${esc(nm)} · ${hr.name}${R.heat?' · Heat '+R.heat:''} · <b>${esc(e.pr?T('Practice (not counted)'):T('Counted run'))}</b>${kb}</div>
  <div class="clH">${esc(T('{0} m',fmt(d.m))).replace(/ (\S+)$/,'<small>$1</small>')}</div><div class="clF">${esc(T('Floor {0} · {1}',d.n,T(bi.name)))}</div>
  <div class="clB">${res}${e.bon?`<div class="dcBon"><b>${T('{0} Climb bonus',gd(e.bon,'+'))}</b></div>`:''}</div>
  <div class="earn" id="earn">+0</div>
  <div class="stats s4"><div class="stat"><b>${R.kills|0}</b><span>${T('kills')}</span></div><div class="stat"><b>${R.bestChain|0}</b><span>${T('chain')}</span></div><div class="stat"><b>${mm}</b><span>${esc(T('time##climb'))}</span></div><div class="stat"><b>${R.level|0}</b><span>${T('level')}</span></div></div>
  ${o.DX||''}${(o.achs||[]).map(a=>`<div class="mdone tro">${ico('trophy')} ${T('Trophy: {0}',esc(T(a.n)))} · ${achRw(a)}</div>`).join('')}
  <div class="hbtns goB"><button class="btn big" id="goAgain">${T('PLAY AGAIN')}<small>${esc(nm)} · ${esc(T('practice'))}</small></button>
  <div class="row r3"><button class="btn${o.ups?' gold':''}" id="goWs">${T('Workshop')}${o.ups?`<span class="dot">${o.ups}</span>`:''}</button>${DESK&&!v2('card916')?'':'<button class="btn ghost" id="goShare">'+T('Share')+'</button>'}<button class="btn ghost" id="goHome">${T('Menu')}</button></div></div>`}
(()=>{try{const s=document.createElement('style');s.textContent='.dcBon{margin-top:4px;font-size:15px;color:#ffe45a;text-shadow:2px 2px 0 var(--ink)}.rstrip.dcw{grid-template-columns:repeat(12,1fr)}';document.head.appendChild(s)}catch(e){}})();
/* ---------- Records: the last 30 days and the last 12 weeks (the Daily Rift's .rstrip squares: the floor a counted climb reached) ---------- */
function dcStrip(keys,map,now,cls){return`<div class="rstrip${cls}">${keys.map(k=>{const v=map[k]|0;return`<div class="${v?'on':''}${k===now?' now':''}">${v?Math.max(1,Math.floor(v/CLU_M)):''}</div>`}).join('')}</div>`}
FSH.on('recRows',xr=>{if(!dcOn())return;const c=dcEnsure();if(!cluOpen()&&!c.db&&!c.wb)return;
  const kv=(k,v)=>`<div class="rrow"><span>${esc(k)}</span><b>${v}</b></div>`,days=[],weeks=[],now=new Date();
  for(let i=DC_DAYS-1;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i,12);days.push(dayKey(d))}
  for(let i=DC_WEEKS-1;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-7*i,12);weeks.push(dcWeekKey(d))}
  xr.push(`<div class="sect">${esc(T('Daily Climb'))}</div>${kv(T('Best ever'),c.db?esc(T('{0} m',fmt(c.db))):'-')}${dcStrip(days,c.dh,dayKey(now),'')}<div class="ovS mgk">${esc(T('The last {0} days, oldest first. Each square shows the floor your counted climb reached.',DC_DAYS))}</div>`+
    `<div class="sect">${esc(T('Weekly Climb'))}</div>${kv(T('Best ever'),c.wb?esc(T('{0} m',fmt(c.wb))):'-')}${dcStrip(weeks,c.wh,dcWeekKey(now),' dcw')}<div class="ovS mgk">${esc(T('The last {0} weeks, oldest first. Each square shows the floor your counted climb reached.',DC_WEEKS))}</div>`)});
