'use strict';
/* Flickstorm "Stock comet: play with the Workshop off" (BACKLOG, daily video study 20 Dec 2026, item 4; flag stock). Harder by choice.
   After the first win (quickOpen()), the mode sheet (openModes, hangar.js) and the start screen (showOmens, depth.js) carry a
   second switch under Quick Start: "Stock comet". It is saved as G.stock (0/1, sanitised in ensureOmen like G.qs). newRun sets
   R.stock=1 for a normal run when the switch is on (the Daily Rift, its practice, Boss Rush and the Climb never set it); the run
   snapshot keeps it on Continue. While R.stock is set, wsR() gives every in-run Workshop read an empty Workshop: stats
   (computeStats), Head Start, the Heat 7 reroll cut, door gold (and its text), Second Wind, the ??? door chance and Relic Sense.
   Workshop screens, costs and wsFull() keep G.ws. Shown: "Stock" in the mode chip, a STOCK chip by the HUD wave label and on the
   run-over screen, and a Records section with one line per hero that has a Stock run: "Best Stock run: wave N" (G.rec.stk[hero],
   normal runs, any Heat; created on the first Stock run, so a save without it loads as before). No score bonus, no trophy, no
   new analytics property. Quick Start and Stock can be on together (both switches show, one under the other).
   v2off=stock: no switch, R.stock is never set and wsR() is G.ws, so every run plays as master. */
/* wsR() and WS0, the Workshop as the run sees it, live in game.js (before computeStats) */
const stockOpen=()=>v2('stock')&&quickOpen();
const stockOn=()=>stockOpen()&&!!G.stock;
/* the switch (mode sheet: mStock, start screen: oStock), styled as the Quick Start switch */
function stockSw(id){const on=!!G.stock;return`<button class="qsw stk${on?' on':''}" id="${id}" role="switch" aria-checked="${on?'true':'false'}"><span class="ic">${ico('wrench')}</span><span class="tx"><b>${T('Stock comet')}</b><small>${T('Workshop off: a factory-fresh comet. Your upgrades stay, they just sit this run out.')}</small></span><i></i></button>`}
function stockBind(id,after){const b=$(id);if(!b)return;b.onclick=()=>{G.stock=G.stock?0:1;save();sfx('ui');b.classList.toggle('on',!!G.stock);b.setAttribute('aria-checked',G.stock?'true':'false');if(after)after()}}
/* the small chip: k=0 the run-over line (' ' before), 1 the HUD wave label (' ' after), 2 the HUD's icon-only chip when the word does not fit */
function stockChip(k){if(!R||!R.stock||!v2('stock'))return'';const c=k===2?'<span class="stkc ic">'+ico('wrench')+'</span>':'<span class="stkc">'+T('STOCK')+'</span>';return k?c+' ':' '+c}
/* the record: the best wave of a Stock run per hero */
FSH.on('runEnd',rows=>{if(!v2('stock')||!R||!R.stock||R.daily||R.rush||qsNone())return;const r=G.rec;if(!isObj(r.stk))r.stk={};
  const h=R.hero,w=R.wave|0;if(HEROES[h]&&w>(r.stk[h]|0))r.stk[h]=w});
FSH.on('recRows',xr=>{if(!v2('stock'))return;const st=G.rec&&isObj(G.rec.stk)?G.rec.stk:null,hs=st?Object.keys(HEROES).filter(h=>(st[h]|0)>0):[];if(!hs.length)return;
  xr.push(`<div class="sect">${T('Stock comet')}</div>`+hs.map(h=>`<div class="rrow"><span>${esc(HEROES[h].name)}</span><b>${T('Best Stock run: wave {0}',st[h]|0)}</b></div>`).join(''))});
/* save: G.rec.stk keeps heroes that exist and whole waves 1..9999 */
function stockFix(){const r=G.rec;if(!isObj(r)||r.stk===undefined)return;if(!isObj(r.stk)){delete r.stk;return}
  for(const h in r.stk){const v=Math.floor(+r.stk[h]);if(!HEROES[h]||!(v>=1&&v<=9999))delete r.stk[h];else r.stk[h]=v}}
