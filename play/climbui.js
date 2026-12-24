'use strict';
/* Flickstorm 2.0.19 THE CLIMB, the shell (lane U, PLAN-2.0 section 7b; contract: notes/cycle85/BRIEF-COMMON.md). Flag climb.
   Lane C (climb.js) plays the tower: startClimb(kind), R.mode 'climb', R.climb={n,m,land,floorT}, climbState() and the events
   'climbFloor'(n,m,time) and 'climbEnd'(R.climb). This file only reads them, always behind typeof, so it is inert without climb.js:
   - save: G.climb={best,bh,sp,dk,dh,wk,wh} kept in shape by ensureClimb() (load() merges only set/tot/forge/heroes);
   - records: best height overall and per hero on 'climbEnd'; the splits of the best climb (G.climb.sp[n] = run time at floor n),
     written only when the run beats the best; a "The Climb" section in Records (recRows);
   - the mode sheet row 'climb' (pushed into MODE_ROWS after Boss Rush), locked until the first boss kill, a dot until first played;
     the first-time toast when it opens (G.hints.climbU);
   - the run-over panel of a Climb (climbOverHtml, called by gameOver in ui.js): height, best, the floor and land you fell on;
   - the pace ruler in a wall band (drawTop; left on wide screens, bottom on phones): the current floor at 1 m = 10 u, a gold flag at your best height and a pace
     tick where your best climb was at this run time; never over the field;
   - How to play (howPages), 4 lines once the Climb is open;
   - sound: the flood riser (Shepard-Risset, four sines an octave apart, level 0 -> 0.05 as the flood nears the comet from 260 to
     60 u, holds while the flood pauses; music volume and SFX both on) and a chord stinger the first time a run passes your best.
   Never changes a normal run: every handler returns at once unless R.mode is 'climb'; no rnd(), no tel(). */
const CLU_M=70;/* metres per floor */
const clOn=()=>v2('climb');
const clRun=()=>!!R&&/climb$/.test(R.mode||'')&&!!R.climb;
const cluOpen=()=>(G.tot.bosses|0)>=1;
const clNum=(v,lo,hi)=>{v=+v;return isFinite(v)?Math.min(hi,Math.max(lo,v)):lo};
/* ---------- save ---------- */
function ensureClimb(){const o=(v)=>!!v&&typeof v==='object'&&!Array.isArray(v);
  if(!o(G.climb))G.climb={};const c=G.climb;
  c.best=Math.floor(clNum(c.best,0,1e7));
  for(const k of ['bh','dh','wh']){if(!o(c[k]))c[k]={};const m=c[k];for(const h in m){const v=Math.floor(+m[h]);if(!(v>0&&v<=1e7))delete m[h];else m[h]=v}}
  if(!Array.isArray(c.sp))c.sp=[];c.sp=c.sp.slice(0,2000).map(v=>clNum(v,0,1e6));
  for(const k of ['dk','wk'])if(typeof c[k]!=='string')c[k]='';
  return c}
setTimeout(()=>{try{if(LOADED&&clOn())ensureClimb()}catch(e){}},0);/* after ui.js's load() */
/* ---------- records (lane C emits the events) ---------- */
const CLU={run:null,sp:[],prev:0,nb:0,stung:0,done:null,rt:0,ph:0,lvl:0,ruler:null};
/* the height this run chases: the plain Climb its best; a Daily/Weekly Climb that tower's counted result for its key (0 on the counted run itself) */
function clPrev(){const c=ensureClimb();if(R.mode==='climb')return c.best;const k=R.climb&&R.climb.dk,h=R.mode==='wclimb'?c.wh:c.dh;return k&&h?(h[k]|0):0}
function clTrack(){if(CLU.run!==R){CLU.run=R;CLU.sp=[0,0];CLU.prev=clPrev();CLU.nb=0;CLU.stung=0;CLU.done=null;CLU.ph=0;CLU.lvl=0}}
FSH.on('newRun',()=>{if(clRun()){clTrack();G.hints.climbP=1}});
FSH.on('climbFloor',(n,m,t)=>{if(!clRun())return;clTrack();n=Math.floor(+n);if(n>=1&&n<2000)CLU.sp[n]=clNum(t,0,1e6);
  if(!CLU.stung&&CLU.prev>0&&+m>CLU.prev){CLU.stung=1;sfx('clBest')}});
/* the end of a Climb: best height and per hero; the run's splits replace the stored ones only when it beats the best */
function climbRecord(){if(!clRun())return null;clTrack();if(CLU.done)return CLU.done;const c=ensureClimb(),cl=R.climb,m=Math.floor(clNum(cl.m,0,1e7)),h=R.hero;
  const pl=R.mode==='climb',prev=CLU.prev,nb=pl&&m>prev&&m>0;/* 2.0.20 lane D: a Daily/Weekly Climb writes no best, bh or sp */
  if(nb){c.best=m;const sp=[];for(let i=0;i<=Math.floor(m/CLU_M)+1&&i<2000;i++)sp[i]=clNum(CLU.sp[i],0,1e6);for(let i=sp.length-1;i>1&&!(sp[i]>0);i--)sp.length=i;c.sp=sp}
  if(pl&&HEROES[h]&&m>(c.bh[h]|0))c.bh[h]=m;
  G.hints.climbP=1;
  CLU.done={m,prev,nb,n:Math.max(1,Math.floor(clNum(cl.n,1,1e5))),land:Math.floor(clNum(cl.land,0,99))};
  save();return CLU.done}
FSH.on('climbEnd',()=>{try{climbRecord()}catch(e){}});
FSH.on('recRows',xr=>{if(!clOn())return;const c=ensureClimb();if(!cluOpen()&&!c.best)return;
  const hs=Object.keys(HEROES).filter(h=>(c.bh[h]|0)>0);
  xr.push(`<div class="sect">${esc(T('The Climb'))}</div><div class="rrow"><span>${esc(T('Best height'))}</span><b>${c.best?esc(T('{0} m',fmt(c.best))):'-'}</b></div>`+
    hs.map(h=>`<div class="rrow"><span>${esc(HEROES[h].name)}</span><b>${esc(T('{0} m',fmt(c.bh[h])))}</b></div>`).join(''))});
/* ---------- the mode sheet row and the unlock toast ---------- */
if(typeof MODE_ROWS!=='undefined'&&clOn()&&!MODE_ROWS.some(r=>r.id==='climb')){const i=MODE_ROWS.findIndex(r=>r.id==='rush');
  MODE_ROWS.splice(i<0?MODE_ROWS.length:i+1,0,{id:'climb',icon:'up',name:()=>T('The Climb'),
    line:()=>{const b=ensureClimb().best;return b?T('best {0} m',fmt(b)):T('floor by floor, ahead of the flood')},
    chip:()=>{const b=ensureClimb().best;return b?T('best {0} m',fmt(b)):''},
    lock:()=>cluOpen()?'':T('Beat a boss to unlock'),ready:()=>cluOpen()&&!G.hints.climbP?1:0,
    go:()=>{if(typeof startClimb==='function'){G.hints.climbP=1;save();startClimb('climb')}}})}
function clToast(){if(!clOn()||!cluOpen()||G.hints.climbU)return;G.hints.climbU=1;save();
  toast(ico('up')+' '+esc(T('The Climb is open: a tower, floor by floor, ahead of the flood. Choose it under PLAY.')),4200)}
FSH.on('runEnd',()=>{try{clToast()}catch(e){}});
/* ---------- How to play ---------- */
FSH.on('howPages',(hp,hw)=>{if(!clOn()||!cluOpen())return;
  hp.push(hw('up','<b style="color:#ffd84a">'+esc(T('The Climb'))+'</b><br>'+[
    'A tower, floor by floor: each floor is one arena with a wave of enemies.',
    'Knock out most of the floor and a trapdoor opens in the top wall: fly up through it.',
    'From 6 seconds in, a red flood rises. Slow in it, you lose a heart; fast, you are safe.',
    'Every 3 floors a calm Landing opens your cards; every 10 floors a boss. A floor is 70 m.'].map(s=>esc(T(s)).replace(/(\d) (m|м)(?=[.,;]|$)/g,'$1&nbsp;$2')).join('<br>')))});
/* ---------- the run-over panel (gameOver in ui.js calls this for a Climb run; o = {achs, DX}) ---------- */
(()=>{try{const s=document.createElement('style');s.textContent='.clH{font:400 54px var(--fd);line-height:1;color:#fff;text-shadow:3px 3px 0 var(--ink);margin:8px 0 2px}.clH small{font-size:26px;margin-left:4px;color:#ffe45a}.clF{font:400 15px var(--fd);letter-spacing:.03em;color:#ffd84a;text-shadow:var(--ts1,2px 2px 0 #1a1030);text-transform:uppercase}.clB{margin-top:6px}';document.head.appendChild(s)}catch(e){}})();
function climbOverHtml(o){if(!clRun())return'';o=o||{};if(R.mode!=='climb'&&typeof dcOverHtml==='function')return dcOverHtml(o);/* 2.0.20 lane D */const d=climbRecord()||{m:0,prev:0,nb:0,n:1,land:0},c=ensureClimb(),hr=HEROES[R.hero]||HEROES.nova,bi=BIOMES[d.land]||BIOMES[0];
  const t=Math.max(0,Math.round(R.time||0)),mm=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  const kb=R.hp<=0&&typeof killerName==='function'&&killerName(R.lastHit)?`<br><span style="color:#ff9aa0">${ico('skull')} ${T('Final blow: {0}',esc(killerName(R.lastHit)))}</span>`:'';
  return`<div class="ovT red">${T('RUN OVER')}</div><div class="ovS">${esc(T('The Climb'))} · ${hr.name}${R.heat?' · Heat '+R.heat:''}${kb}</div>
  <div class="clH">${esc(T('{0} m',fmt(d.m))).replace(/ (\S+)$/,'<small>$1</small>')}</div><div class="clF">${esc(T('Floor {0} · {1}',d.n,T(bi.name)))}</div>
  <div class="clB">${d.nb?'<div class="newbest">'+esc(T('NEW BEST HEIGHT'))+'</div>':'<div class="nearbest">'+esc(T('Best height: {0} m',fmt(c.best)))+'</div>'}</div>
  <div class="earn" id="earn">+0</div>
  <div class="stats s4"><div class="stat"><b>${R.kills|0}</b><span>${T('kills')}</span></div><div class="stat"><b>${R.bestChain|0}</b><span>${T('chain')}</span></div><div class="stat"><b>${mm}</b><span>${esc(T('time##climb'))}</span></div><div class="stat"><b>${R.level|0}</b><span>${T('level')}</span></div></div>
  ${o.DX||''}${(o.achs||[]).map(a=>`<div class="mdone tro">${ico('trophy')} ${T('Trophy: {0}',esc(T(a.n)))} · ${achRw(a)}</div>`).join('')}
  <div class="hbtns goB"><button class="btn big" id="goAgain">${T('PLAY AGAIN')}<small>${esc(T('The Climb'))}</small></button>
  <div class="row r3"><button class="btn${o.ups?' gold':''}" id="goWs">${T('Workshop')}${o.ups?`<span class="dot">${o.ups}</span>`:''}</button>${DESK&&!v2('card916')?'':'<button class="btn ghost" id="goShare">'+T('Share')+'</button>'}<button class="btn ghost" id="goHome">${T('Menu')}</button></div></div>`}
/* #goAgain on a Climb's panel: another Climb */
/* ---------- the pace ruler (drawTop runs in arena units, over the walls) ---------- */
/* the best climb's height at run time t, from its splits (floor k reached at sp[k]; floor 1 at 0) */
function clPace(t){const sp=ensureClimb().sp;if(sp.length<3)return-1;let k=1;for(let i=2;i<sp.length;i++){if(sp[i]>0&&sp[i]<=t)k=i;else if(sp[i]>t)break}
  const a=sp[k]||0,b=sp[k+1];const f=b>a?Math.min(1,(t-a)/(b-a)):0;return(k-1+f)*CLU_M}
/* the ruler shows the current floor (base .. top metres, 1 m = 10 u); positions are floor fractions 0 (floor) .. 1 (the hatch).
   Where the side wall band is wide enough (>= 9 u, wide screens) it stands in the left wall band; on a phone (about 5 u) it lies
   in the bottom wall band instead (x 10 .. AW-10, y AH+2 .. AH+9), read left to right. Never over the field. */
function clRuler(){const w=typeof wallW==='function'?wallW():0,cl=R.climb,top=clNum(cl.m,0,1e7)||CLU_M,base=top-CLU_M;
  const pl=R.mode==='climb',best=pl?ensureClimb().best:(clTrack(),CLU.prev),pace=pl?clPace(clNum(R.time,0,1e7)):-1/* a Daily/Weekly Climb: its own tower's mark, no pace tick (the splits are the plain Climb's) */,fr=h=>Math.max(-.02,Math.min(1.02,(h-base)/CLU_M));
  const g=w>=9?{dir:'v',x0:-w+1,x1:-1,y0:0,y1:AH}:{dir:'h',x0:10,x1:AW-10,y0:AH+2,y1:AH+9};
  g.base=base;g.top=top;g.flag=best>0?fr(best):null;g.pace=pace>=0?fr(pace):null;g.me=hero&&!hero.gone?Math.max(0,Math.min(1,(AH-hero.y)/AH)):null;return g}
FSH.on('drawTop',()=>{CLU.ruler=null;if(!clRun()||state!=='play')return;const g=clRuler();CLU.ruler=g;const v=g.dir==='v',L=v?g.y1-g.y0:g.x1-g.x0,T=v?g.x1-g.x0:g.y1-g.y0;
  /* P(f, a, len, thick): a box at floor fraction f, a = offset across the ruler; in arena units */
  const box=(f,a,len,th)=>{if(v)cx.fillRect(g.x0+a,g.y1-f*L-len/2,th,len);else cx.fillRect(g.x0+f*L-len/2,g.y0+a,len,th)};
  cx.save();cx.setLineDash([]);cx.globalAlpha=1;
  cx.fillStyle=INK;if(v)cx.fillRect(g.x0-1,g.y0-1,T+2,L+2);else{rrectC(cx,g.x0-1.5,g.y0-1.5,L+3,T+3,3);cx.fill()}
  cx.fillStyle='#ffe9b0';if(v)cx.fillRect(g.x0,g.y0,T,L);else{rrectC(cx,g.x0,g.y0,L,T,2);cx.fill()}
  cx.fillStyle='rgba(255,255,255,.55)';if(v)cx.fillRect(g.x0,g.y0,T*.35,L);else cx.fillRect(g.x0+2,g.y0+.6,L-4,T*.3);/* the gloss */
  cx.fillStyle=INK;for(let m=0;m<=CLU_M;m+=5){const big=m%10===0;box(m/CLU_M,0,1.1,big?T*.62:T*.34)}
  if(g.me!=null){cx.fillStyle=INK;box(g.me,-1,6.5,T+2);cx.fillStyle=typeof heroCol==='function'?heroCol():'#8fd3ff';box(g.me,0,4,T)}
  if(g.pace!=null){cx.fillStyle=INK;box(g.pace,-1.5,4.4,T+3);cx.fillStyle='#ffffff';box(g.pace,-.5,2.2,T+1)}
  if(g.flag!=null){const f=g.flag,ph=v?{x:g.x0+T/2,y:g.y1-f*L}:{x:g.x0+f*L,y:g.y0+T/2},s=v?Math.max(4,T*.9):6;
    cx.fillStyle=INK;cx.beginPath();if(v){cx.moveTo(g.x0-1,ph.y-s-1.5);cx.lineTo(g.x1+1,ph.y);cx.lineTo(g.x0-1,ph.y+s+1.5)}else{cx.moveTo(ph.x-s-1.5,g.y1+1.5);cx.lineTo(ph.x,g.y0-1.5);cx.lineTo(ph.x+s+1.5,g.y1+1.5)}cx.closePath();cx.fill();
    cx.fillStyle='#ffc21a';cx.beginPath();if(v){cx.moveTo(g.x0,ph.y-s);cx.lineTo(g.x1-.4,ph.y);cx.lineTo(g.x0,ph.y+s)}else{cx.moveTo(ph.x-s,g.y1);cx.lineTo(ph.x,g.y0-.3);cx.lineTo(ph.x+s,g.y1)}cx.closePath();cx.fill()}
  cx.restore()});
/* ---------- sound: the flood riser and the above-best stinger ---------- */
sfxDef('clBest',[1,1,0,0],(t,q,K)=>{const g=q.g,r=q.key||220;/* a bright major chord stinger with a bell on top */
  for(const s of [0,4,7,12])K.tone(t,'triangle',r*K.semi(s+12),.045*g,.01,.9,0,0,0,3200);K.bell(t+.06,r*K.semi(24),.03*g,.7)});
/* the flood riser (2.0.20, cycle 86 lane S): a sustained Shepard-Risset voice in audio.js (FXA.music.setRiser, the TOWER SCORE
   block), told every frame through tsRiser(level, hold) (climbmus.js); the engine glides its pitch one octave per 16 bars and holds
   level and pitch while hold is set; no call for 0.3 s (pause, cards, run over, leave, a hidden page) and it fades out */
function clRiseLevel(d){return .05*Math.max(0,Math.min(1,(260-d)/200))}
FSH.on('update',()=>{if(!clRun()||typeof climbState!=='function'||state!=='play')return;let s=null;try{s=climbState()}catch(e){}
  const f=s&&s.flood;let hold=0;
  if(!f||!hero||hero.gone)CLU.lvl=0;
  else{const moving=!!f.on&&!(s.landing|0);if(moving)CLU.lvl=clRiseLevel(clNum(f.y,-1e4,1e4)-hero.y);
    else if(!(f.y<AH))CLU.lvl=0;/* paused with the band on the field: the riser holds its level and pitch */
    hold=moving?0:1}
  if(typeof tsRiser==='function')tsRiser(G.set.music>0?CLU.lvl:0,hold)});
