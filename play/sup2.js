'use strict';
/* Flickstorm 2.0 SECOND SUPERS (lane S2, PLAN-2.0 section 4 "Second Supers", drop 2.0b): the veteran gold sink.
   Each hero gets one alternative Super: a row SUPERS[hero+'2'] (of: the hero) that runs its hero's code in super.js with ONE
   rule swapped (super.js reads it through SU.alt; no new systems):
     Nova  STAR CHAIN   each landed star links to the one before with a beam (0.4 x power on the line)
     Ember FIRE RING    fire patches only on bounces, none on the way, each twice the size (flare 68 u)
     Volt  STORM CAGE   nodes pin to the walls (every other one to the opposite wall), so the arcs cross the arena
     Titan AFTERQUAKE   two smaller slams (110 u each), the second on the densest crowd left
     Rico  FLIPPER LINE four flippers along the floor, no bumpers: HELD (row off, see below)
     Sage  SLOW BLOOM   the world at x0.5 (not x0.35), hits store 35% (not 25%): HELD (row off, see below)
     Jinx  DOUBLE TAKE  one mirror comet (the both-ways mirror) at 100% instead of three at 60%
   Unlock per hero on the Heroes sheet for SUP2_COST gold, or free with that hero's third hero mark (the Heat 10 mark),
   whichever comes first; never random, never charged twice. Gate (ebot prog, paired seeds vs the first Super): STAR CHAIN,
   FIRE RING, STORM CAGE, AFTERQUAKE and DOUBLE TAKE pass with their first Super's time and bonus; FLIPPER LINE and SLOW
   BLOOM are held (their rows are off, below). Once open, a two-way switch picks the Super.
   Save: G.sup2 = {hero: 1 unlocked | 2 unlocked and chosen}; a save without it loads unchanged (read through s2()); a missing
   or unknown value is the first Super. The run's choice is fixed at its start (R.sA, a plain number: a resumed run keeps
   its Super whatever the sheet says later). Flag V2.sup2; off in the Daily Rift and Boss Rush (v2r, classic STORM there).
   Random stream: nothing here draws rnd(); a Second Super changes the run (as any different move does), the first Super and
   the flag off leave every run as it was. Drawing (super.js) uses gT only. */

const SUP2_COST=2500,SUP2_MK=10;
Object.assign(SUPERS,{
  nova2: {of:'nova', n:'STAR CHAIN',  d:'Every star links to the last one with a beam.',  ic:'supNova', t:6,mul:1.5,free:1,pit:1.08},
  ember2:{of:'ember',n:'FIRE RING',   d:'Fire only where you bounce, twice as big.',      ic:'supEmber',t:6,mul:1.3,free:1,pit:.96},
  volt2: {of:'volt', n:'STORM CAGE',  d:'Touched enemies pin arcs to the walls.',          ic:'supVolt', t:5,mul:1.3,free:1,pit:1.18},
  titan2:{of:'titan',n:'AFTERQUAKE',  d:'Two smaller slams, the second on the next crowd.',ic:'supTitan',t:6,mul:1.5,free:1,pit:.82},
  /* Rico FLIPPER LINE is held (cycle 82 gate, 64 paired seeds): it read easier than BUMPER BOOM at 5 s (+9.6 waves, 3 cap runs
     to 0), at 4 s (cap runs 2 to 0) and at 4 s with no damage bonus (+5.9 waves, cap runs 4 to 0); the next cut is the effect.
     Without the row Rico has no Second Super (no Unlock button, no switch). The rule (SU.alt: four flippers, no bumpers) stays
     in super.js:
  rico2: {of:'rico', n:'FLIPPER LINE',d:'Four flippers guard the floor. No bumpers.',      ic:'supRico', t:4,mul:1,free:0,pit:1.12}, */
  /* Sage SLOW BLOOM is held (cycle 82 gate: it read easier than TIME FOLD at 5 s and again at 4 s, on average wave, cap runs,
     hearts per wave and per boss wave; Sage has no damage bonus to cut, so the next cut is the effect itself). Without the row
     Sage simply has no Second Super: no Unlock button, no switch, R.sA stays 0. The rule (SU.alt: world x0.5, echoes 35%)
     stays in super.js for the next try:
  sage2: {of:'sage', n:'SLOW BLOOM',  d:'The world slows by half. Hits store more echo.',  ic:'supSage', t:4,mul:1,  free:1,pit:.9}, */
  jinx2: {of:'jinx', n:'DOUBLE TAKE', d:'One mirror comet that hits as hard as you.',      ic:'supJinx', t:6,mul:1.3,free:1,pit:1.26},
});
const s2=()=>G.sup2&&typeof G.sup2==='object'&&!Array.isArray(G.sup2)?G.sup2:(G.sup2={});
/* open: bought (1 or 2) or the hero's Heat 10 mark is held; chosen: 2 and open */
function sup2Open(h){if(!SUPERS[h+'2'])return false;const v=s2()[h];return v===1||v===2||!!(G.mk&&G.mk[h+SUP2_MK])}
function sup2Sel(h){return s2()[h]===2&&sup2Open(h)}
/* a resumed run (snap) keeps the Super it started with (cycle 82 review: it took the sheet's choice at Continue) */
FSH.on('newRun',(o,snap)=>{if(!R)return;const on=v2r('sup2')&&v2r('super')&&!!SUPERS[R.hero+'2'];
  if(snap&&(snap.sA===0||snap.sA===1)){R.sA=on&&snap.sA?1:0;return}R.sA=on&&sup2Sel(R.hero)?1:0});

/* ---------- the Heroes sheet: under the "Super: ..." line (super.js) an Unlock button or the two-way switch ---------- */
FSH.on('heroRows',(id,hx,own)=>{if(!v2('sup2')||!v2('super')||!own)return;const a=SUPERS[id],b=SUPERS[id+'2'];if(!a||!b)return;
  if(!sup2Open(id)){const can=G.gold>=SUP2_COST;
    /* what it does first (2,500 gold is not spent blind), then one button: its name and the price */
    hx.push('<div class="s2"><i class="s2d">'+esc(T('Second Super: {0}',T(b.d)))+'</i><button class="s2b'+(can?'':' no')+'" data-s2u="'+id+'"><span>'+esc(T(b.n))+'</span><em>'+ico('gold')+' '+fmt(SUP2_COST)+'</em></button><i>'+esc(T('or free with the Heat 10 mark'))+'</i></div>')}
  else{const sel=sup2Sel(id);
    hx.push('<div class="s2 sw">'+[a,b].map((r,i)=>'<button class="s2c'+((i===1)===sel?' on':'')+'" data-s2p="'+id+'" data-v="'+(i?2:1)+'">'+esc(T(r.n))+'</button>').join('')+'</div>')}});
function sup2Buy(h){if(!SUPERS[h+'2'])return 0;if(sup2Open(h))return 0;if(G.gold<SUP2_COST){sfx('deny');return 0}
  G.gold-=SUP2_COST;s2()[h]=2;save();sfx('buy');return 1}
function sup2Pick(h,v){if(!sup2Open(h)||(v!==1&&v!==2))return 0;if((sup2Sel(h)?2:1)===v)return 0;s2()[h]=v;save();sfx('pick');return 1}
$('shB').addEventListener('click',e=>{const t=e.target&&e.target.closest?e.target.closest('[data-s2u],[data-s2p]'):null;if(!t||!v2('sup2'))return;
  e.stopPropagation();if(t.dataset.s2u)sup2Buy(t.dataset.s2u);else sup2Pick(t.dataset.s2p,+t.dataset.v);
  if($('sheet').dataset.k==='Heroes')openHeroes()});
{const st=document.createElement('style');
  st.textContent='.hcard .s2{margin-top:5px;display:flex;flex-wrap:wrap;gap:4px;align-items:center}'
    +'.hcard .s2 button{font-family:var(--fd);font-weight:400;font-size:11px;line-height:1.1;letter-spacing:.02em;padding:5px 8px;border-radius:9px;border:2px solid var(--ink,#1c1433);background:#2c2257;color:#cfc6f0;cursor:pointer;text-align:center;white-space:normal;max-width:100%}'
    +'.hcard .s2 .s2b{display:flex;gap:6px;align-items:center;background:#ffd030;color:#1c1433;box-shadow:0 2px 0 var(--ink,#1c1433)}'
    +'.hcard .s2 .s2b em{font-style:normal;white-space:nowrap}.hcard .s2 .s2b .ico{width:12px;height:12px;vertical-align:-2px}'
    +'.hcard .s2 .s2b.no{background:#5d5488;color:#e4def8;box-shadow:none}'
    +'.hcard .s2 i{font-style:normal;font-size:11px;line-height:1.2;color:#9fd8ff;flex:1 1 90px}.hcard .s2 i.s2d{flex-basis:100%;color:#eaf3ff}'
    +'.hcard .s2.sw{flex-wrap:nowrap}.hcard .s2.sw button{flex:1 1 0;min-width:0}'
    +'.hcard .s2.sw button.on{background:#fff27a;color:#1c1433;box-shadow:0 2px 0 var(--ink,#1c1433)}';
  document.head.appendChild(st)}

/* ---------- once: after a run that leaves enough gold, a toast says Second Supers exist (no nagging: G.hints.sup2) ---------- */
function sup2Hint(){if(!v2('sup2')||!v2('super')||!G.hints||G.hints.sup2||G.gold<SUP2_COST)return 0;
  if(!Object.keys(HEROES).some(h=>G.heroes[h]&&SUPERS[h+'2']&&!sup2Open(h)))return 0;
  G.hints.sup2=1;save();toast(ico('supNova')+' '+T('<b>Second Supers:</b> each hero can learn a second Super on the Heroes screen.'),4200);return 1}
FSH.on('runEnd',()=>{if(typeof TBX==='object'&&TBX.on)return;setTimeout(sup2Hint,900)});
