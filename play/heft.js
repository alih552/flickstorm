'use strict';
/* Flickstorm "Hero weight" (PLAN-2.0 7e P1/QH (d), Fy0aCDmgnxg idea 4; flag heft). Feel only: every hero hits like itself.
   Nova is the plain default: it has no row, so with Nova every number, frame and sound is master's.
   Each other hero's row is applied to the hero comet's own contacts (game.js and wreck.js emit 'heft' with the kind and the
   shake amount master just added: 'hit', 'kill', 'wall' (a rail bank), 'bump', 'blk' (a fort block), 'fly' (the launch),
   'land' (no layer there); ghost twins, Jinx mirrors and Super comets never reach it, only c===hero):
   - shake: master's shakeA (game.js) is left exactly as it is, and so are render.js's two rr() draws a frame (taken only while
     shakeA > .3, as before). The drawn amplitude is shakeA minus the part the hero's own contacts put in (hfC, decaying at
     master's rate 10/s) plus that part reshaped by the row (hfD: x m, capped at cap, decaying at k/s). Titan: bigger and slower,
     Volt: small and quick. When master draws no rr() but hfD still shakes (Titan's longer tail), the direction comes from a
     hash of a frame counter, never from rnd(). G.set.shake off: no shake for any hero (render.js already skips it).
   - squash (squash.js comet squash, flag squash): the row's depth sq and recover time sd replace the 0.11 s cq^2 curve for
     the hero; Rico's curve swings past round once and back (ov), Volt is stiff and short, Titan deep and slow. Its clock is
     game time (the 'update' step), so hit-stop holds the contact frame as before. lowFx: master's squash.
   - haptics: only where a haptic already fires (the launch, fort blocks): x hp (Titan longer, Volt shorter); haptic() keeps
     the Haptics setting.
   - one impact sound layer (audio.js hfThud/hfTick/hfHiss/hfBoing/hfChime/hfClick) under the hit sound: quieter, short,
     droppable, skipped under load, no Math.random. Rico's boing is loudest on banks and bumpers.
   - the Heroes sheet: one short line per hero on how it hits.
   Never: a hit-stop, game-time, position, damage or rnd() change; no game logic reads hfC, hfD, c.ht or c.hn.
   v2off=heft (or a ?test page without &v2 or &heft) plays, draws and shakes exactly as master. */
/* m shake x, cap (u), k shake decay /s (master 10), sq squash depth x, sd squash recover s (master .11), ov swings past round,
   hp haptic x, v the layer voice, l layer volume per contact kind */
const HF_L0={hit:.5,kill:.6,wall:.45,bump:.5,blk:.5,fly:.28};/* no 'land' layer: master plays no sound there to sit under */
const HF={
  ember:{m:1.15,cap:12,k:11,sq:1.1,sd:.1,ov:0,hp:1,v:'hfHiss',l:HF_L0},
  volt:{m:.55,cap:6,k:17,sq:.6,sd:.065,ov:0,hp:.6,v:'hfTick',l:{hit:.5,kill:.6,wall:.45,bump:.5,blk:.5,fly:.4}},
  titan:{m:1.6,cap:14,k:6,sq:1.4,sd:.21,ov:0,hp:1.6,v:'hfThud',l:{hit:.6,kill:.7,wall:.5,bump:.5,blk:.65,fly:.25}},
  rico:{m:1,cap:10,k:9,sq:1.15,sd:.24,ov:1.5,hp:1,v:'hfBoing',l:{hit:.4,kill:.45,wall:.7,bump:.75,blk:.45,fly:.25}},
  sage:{m:.85,cap:9,k:11,sq:.85,sd:.15,ov:0,hp:.85,v:'hfChime',l:HF_L0},
  jinx:{m:1.05,cap:10,k:12,sq:1,sd:.1,ov:0,hp:1,v:'hfClick',l:HF_L0}
};
const HF_TXT={nova:N_('Even, steady hits'),ember:N_('Hot, crackling hits'),volt:N_('Light, quick hits'),titan:N_('Heavy hits'),
  rico:N_('Springy hits that love a bank'),sage:N_('Soft, clear hits'),jinx:N_('Odd, clicky hits')};
/* the row for comet c, or null (flag off, no run, not the hero comet, Nova) */
function hfP(c){return v2('heft')&&R&&c&&c===hero&&!c.ghost?HF[R.hero]||null:null}

/* ---------- shake ---------- */
let hfC=0,hfD=0,hfK=10,hfN=0;const HFS={x:0,y:0};
const hfHash=n=>{let h=Math.imul(n^0x9e3779b9,0x85ebca6b)>>>0;h=(h^(h>>>13))>>>0;h=Math.imul(h,0xc2b2ae35)>>>0;return ((h^(h>>>16))>>>0)/4294967296};
FSH.on('heft',(kind,c,a)=>{const p=hfP(c);if(!p)return;
  if(a>0){const d=a*.7;hfC=Math.min(hfC+d,shakeA);hfD=Math.min(p.cap,hfD+d*p.m);hfK=p.k}
  const v=p.l[kind]||0;if(v>0)sfx(p.v,{vol:v,pitch:p.v==='hfBoing'&&(kind==='wall'||kind==='bump')?1+Math.min(c.bounces|0,8)*.04:1,pan:clamp((c.x/AW)*2-1,-1,1)*.5})});
FSH.on('shakeD',(sx,sy,rdt)=>{if(!(hfC>0||hfD>0))return 0;
  hfC*=Math.exp(-rdt*10);hfD*=Math.exp(-rdt*hfK);hfC=Math.min(hfC,shakeA);
  if(hfC<1e-3&&hfD<1e-3){hfC=hfD=0;return 0}
  if(!G.set.shake||!v2('heft'))return 0;
  const A=Math.min(18,Math.max(0,shakeA-hfC)+hfD);HFS.x=HFS.y=0;if(A<=.3)return HFS;/* master's 18 u cap */
  if(shakeA>.3){HFS.x=sx/shakeA*A;HFS.y=sy/shakeA*A}/* master's own rr() direction */
  else{hfN++;HFS.x=(hfHash(hfN*2)*2-1)*A;HFS.y=(hfHash(hfN*2+1)*2-1)*A}
  return HFS});

/* render.js sizes the page repaint margin with max(shakeA, this): the amplitude heft may draw this frame (its terms only
   decay before the draw), so the rails never keep a strip of the last frame. 0 (master's margin) while heft adds nothing */
FSH.on('shakeM',()=>hfD>0&&G.set.shake&&v2('heft')?Math.min(18,Math.max(0,shakeA-hfC)+hfD):0);

/* ---------- squash ---------- */
FSH.on('contact',c=>{if(!v2('squash')||!hfP(c))return;c.ht=0;c.hn=1});
FSH.on('update',(wdt,rdt,dt)=>{const c=hero;if(!c||c.ht==null)return;if(c.hn)c.hn=0;else c.ht+=dt});
const HFQ={q:0,a:0};
FSH.on('heftSq',c=>{const p=hfP(c);if(!p||c.ht==null||lowFx())return 0;
  const u=c.ht/p.sd;if(u>=1){HFQ.q=0;HFQ.a=0;return HFQ}
  const w=(1-u)*(1-u);let f=1;if(p.ov){f=Math.cos(p.ov*2*Math.PI*u);if(f<0)f*=.6}
  HFQ.q=1-u;HFQ.a=p.sq*w*f;return HFQ});

/* ---------- haptics ---------- */
FSH.on('heftHap',(c,ms)=>{const p=hfP(c);return p?Math.max(4,Math.round(ms*p.hp)):0});

/* ---------- the Heroes sheet ---------- */
FSH.on('heroRows',(id,hx)=>{if(!v2('heft')||!HF_TXT[id])return;hx.push('<div class="lk hfw">'+esc(T(HF_TXT[id]))+'</div>')});

for(const n of ['newRun','reset','leave'])FSH.on(n,()=>{hfC=hfD=0;hfK=10;if(hero){hero.ht=null;hero.hn=0}});
