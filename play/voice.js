'use strict';
/* Flickstorm 2.0q "Bosses with a voice" (lane QV, PLAN-2.0 7e P2 + P9; MEGABONK-LESSONS items 6, 7, 13). Words and drawing only.
   1. Epithets: every boss has a dry grand epithet (VO[bid].ep), drawn as its own line on the 2.0 entrance name card between
      the name and WAVE {0} BOSS (boss2.js b2drawCard reads B2.card.ep; the ribbon grows by one line) and on the How to play
      boss sheet lines ('howEpi'). A Twin Finale card shows neither epithet (two names already share the ribbon).
   2. Speech bubbles: a boss says one short deadpan line (VO[bid].s) in a white toy bubble with an INK outline and a tail
      pointing at it, at six moments: its entrance ends (in), the ENRAGED tell (rage), the DESPERATION tell (desp), the
      OVERDRIVE tell (od), the hit that ends your run (win) and its defeat (down, a last word through the Collapse). One bubble
      per boss at a time (a new line replaces the old), 2 s, a 0.12 s pop-in (0.6 -> 1, back ease) and a 0.25 s fade; it follows
      the boss, sits above it (below it near the top edge, or when the space above is taken by the name card, the OVERDRIVE
      plate, SMASHED!, the banner or the other boss's bubble) and stays inside the arena. It is drawn in the world pass at
      'drawAirFx' (over the bosses, under orbs, comets, rings, tell rings and floating labels); the floor threats drawn under
      it (laser beams and their warning lines, REFRACT beams, falling-brick and Lander/Storm Front marks, crusher rails) make
      it fade to 30% while its plate overlaps one (eased, 0.15 s), so it never hides a danger tell.
      lowFx: drawn flat (no drop shadow). No sound. The text layout is measured once per line and language (vSay / vMeasure).
      The moments are read from boss state each frame (e.wuR / e.wuD / e.wuO set by bossTell and b2odTell, e.spawnT, e.dead),
      so game.js needs no hook for them; the run-ending hit is read at 'runEnd' (R.hp <= 0).
   3. The rule line (P9): when a run ends on a boss wave while its boss is alive (killed by the boss or by anything else on
      that wave), the run-over screen (ui.js 'overRule', always, not only in the first 25 runs) names the rule of the phase
      the boss was in: its base phase, ENRAGED, DESPERATION or OVERDRIVE (B2OD[bid].d), counterplay included, and the boss's
      parting line in italics. The phase is the one whose tell has started. When the old kill tip would say the same thing
      (VO[bid].dup: per phase, the hit sources whose tip repeats the rule) only the rule line shows. Twin Finale: the boss that dealt the final blow when the hit names it (laser, brick, crusher, a
      touch: the nearest boss), else the one with less health left.
   4. Pressure bands (item 13): five deadpan band names (1-4, 5-9, 10-14, 15-19, 20). When a clear raises Pressure into a new
      band the clear banner adds the band ("PRESSURE 10 · GALE WARNING", game.js 'prBand'), unless that clear already names a
      rule it unlocks (Storm Tempo, Thin Mending, Storm Front, Storm Eye, Storm Sweep): then the band takes the banner's second
      line (sub2) when that is free and is left out otherwise, so the banner never shrinks for it; the run-over peak Pressure stat
      names the band of the peak ('prPeak'). Pressure itself and the HUD chip are unchanged.
   Rules: gated by v2r('voice') (off in the Daily Rift; ?test pages see it only with &v2 or &voice). Never rnd(), never
   Math.random, no sim state written (the bosses' own fields are only read); the line for each moment is fixed per boss.
   Hooks: update, bossSpawn, runEnd, newRun, reset, leave, drawAirFx (bus); overRule, prBand, prPeak (ui.js, game.js) and
   howEpi (boss2.js). Nothing is saved. */

const VO={
  queen:{ep:N_('Ships Same Day'),
    s:{in:N_('Doors open. Mind the toys.'),rage:N_('Who scuffed my paint?'),desp:N_('All toys on deck!'),od:N_('Brick delivery. Sign here.'),win:N_('Returned to sender.'),down:N_('Hangar closed for repairs.')},
    r:{base:N_('Launches Motes and fires rings of orbs. Keep flicking: a fast comet smashes them.'),
      rage:N_('Bigger rings, more launches and Bombers from the edges. Pop a Bomber, then keep moving.'),
      desp:N_('Three Bombers and a ring of 20 orbs at once, then it all comes faster. Be moving when the ring arrives.')},
    dup:{base:['bullet'],rage:['bullet','bomb','touch:bomber'],desp:['bullet','bomb','touch:bomber'],od:['drop']}},
  prism:{ep:N_('Polished Daily'),
    s:{in:N_("Don't smudge the facets."),rage:N_('You touched the glass?!'),desp:N_('Every angle is my best.'),od:N_("Hold still. I'm shining."),win:N_('Spotless. As always.'),down:N_('My finish! Ruined!')},
    r:{base:N_('Crystals orbit it and its lasers hurt even at full speed. Flick out of the thin warning line before it fires.'),
      rage:N_('A fourth crystal and a fourth laser, fired more often. Cross the warning lines, never fly along them.'),
      desp:N_('Six lasers fan out from it at once. Get into a gap between the warning lines before they fire.')},
    dup:{base:['laser'],rage:['laser'],desp:['laser']}},
  eclipse:{ep:N_('No Photos, Please'),
    s:{in:N_('Lights. Me. Action.'),rage:N_("You're in my light!"),desp:N_('Encore! ENCORE!'),od:N_('House lights down, darling.'),win:N_('And scene.'),down:N_('Curtain… call…')},
    r:{base:N_('Teleports, then fires a spiral of orbs where it lands. Keep your distance: the gaps between the arms grow wider.'),
      rage:N_('Teleports more often and its spirals grow a third arm. Stay far out, where the gaps are widest.'),
      desp:N_('One long spiral for 3.5 seconds. Get far away, then slip through a gap.')},dup:{}},
  maw:{ep:N_('Accepts All Returns'),
    s:{in:N_('Now accepting comets.'),rage:N_('Please remain in line.'),desp:N_('Everything must go. In.'),od:N_('Now with added walls.'),win:N_('Accepted. Thank you.'),down:N_('Returns desk closed.')},
    r:{base:N_('During PULL it drags you in and takes +50% damage. Stay fast and hit it hard; never drift in slow.'),
      rage:N_('A stronger pull, wider fans of orbs, and Splitters join the Anvils. Use every pull for fast hits.'),
      desp:N_('One long pull for 3.5 seconds. Stay fast through it and hit back: it takes +50% damage.')},
    dup:{base:['touch:boss'],rage:['touch:boss'],desp:['touch:boss'],od:['crush']}},
};
/* the six moments, in the order a fight meets them (a later one on the same frame wins) */
const VMOM=['in','rage','desp','od','win','down'];
/* Pressure bands: 1-4, 5-9, 10-14, 15-19, 20 (Supercell is the Pressure-20 comet skin's name too) */
const VPB=[N_('Light Drizzle'),N_('Bring a Coat'),N_('Gale Warning'),N_('Thunderhead'),N_('Supercell')];
const vBand=p=>(p|0)<=0?-1:p<5?0:p<10?1:p<15?2:p<20?3:4;

const VC={bub:[],trk:[],over:null,drawn:0,last:null,n:0,log:[],pb:null};
const V_LIFE=2,V_POP=.12,V_OUT=.25,V_MW=176,V_PX=15,V_GAP=46,V_FADE=.3;
const vOn=()=>typeof v2r==='function'&&v2r('voice');
const vBack=t=>{if(t<=0)return 0;if(t>=1)return 1;const c=1.70158,u=t-1;return 1+(c+1)*u*u*u+c*u*u};

/* say line k for boss e (replaces that boss's current bubble) */
function vSay(e,k){const o=e&&VO[e.bid];if(!o||!o.s[k])return null;
  for(let i=VC.bub.length-1;i>=0;i--)if(VC.bub[i].e===e)VC.bub.splice(i,1);
  const b={e,k,s:o.s[k],t:0,life:V_LIFE,x:e.x,y:e.y,fa:1,M:null,L:{}};vMeasure(b);VC.bub.push(b);VC.n++;if(VC.log.length<40)VC.log.push(e.bid+':'+k);return b}
/* the text layout of a bubble (measured once, again only if the language changes): lines, px, line height, plate w and h */
function vMeasure(b){if(b.M&&b.M.lang===LANG)return b.M;const s=T(b.s);cx.save();cx.letterSpacing='0px';
  const m=fitText(cx,s,0,0,V_MW,V_PX,FT,{draw:false});cx.font='400 '+m.px+'px '+FT;let tw=0;for(const l of m.lines)tw=Math.max(tw,cx.measureText(l).width);cx.restore();
  return b.M={lang:LANG,s,lines:m.lines,px:m.px,lh:m.lh,w:Math.ceil(tw)+22,h:Math.ceil(m.lines.length*m.lh)+13}}
/* the phase a boss is in now, its tell included (once a phase's tell has started, that phase): OVERDRIVE, DESPERATION,
   ENRAGED or its base phase */
const vPhase=e=>e.od||e.wuO?'od':e.desp||e.wuD?'desp':e.rage||e.wuR?'rage':'base';
/* the boss a run ended to: the living boss of this boss wave; Twin Finale: the one the final blow names, else the weaker one */
function vKiller(){if(!WV||!WV.boss||WV.bossDead)return null;
  const L=E.filter(e=>e.boss&&!e.dead&&VO[e.bid]);if(L.length<2)return L[0]||null;
  const h=R.lastHit||'',by={laser:'prism',drop:'queen',crush:'maw'}[h];
  if(by){const e=L.find(q=>q.bid===by);if(e)return e}
  if(h==='touch:boss'&&hero)return L.slice().sort((a,b)=>Math.hypot(a.x-hero.x,a.y-hero.y)-Math.hypot(b.x-hero.x,b.y-hero.y))[0];
  return L.slice().sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0]}

/* ---------- the moments (boss state is only read) ---------- */
FSH.on('update',(wdt,rdt)=>{if(!vOn())return;
  if(VC.pb){if(typeof banner==='object'&&banner&&banner.txt===T('WAVE CLEAR')&&!banner.sub2)banner.sub2=VC.pb;VC.pb=null}
  for(const e of E)if(e.boss&&VO[e.bid]&&!VC.trk.some(q=>q.e===e))VC.trk.push({e,in:0,rage:0,desp:0,od:0,down:0});
  for(const q of VC.trk){const e=q.e;
    if(e.dead){if(!q.down){q.down=1;vSay(e,'down')}continue}
    if(!q.in&&e.spawnT<=0){q.in=1;vSay(e,'in')}
    if(!q.in)continue;
    if(!q.rage&&(e.wuR||e.rage)){q.rage=1;vSay(e,'rage')}
    if(!q.desp&&(e.wuD||e.desp)){q.desp=1;vSay(e,'desp')}
    if(!q.od&&(e.wuO||e.od)){q.od=1;vSay(e,'od')}}
  vAge(rdt>0?rdt:0);
  for(let i=VC.trk.length-1;i>=0;i--){const q=VC.trk[i];if(q.e.dead&&!VC.bub.some(b=>b.e===q.e))VC.trk.splice(i,1)}});
function vAge(dt){for(let i=VC.bub.length-1;i>=0;i--){const b=VC.bub[i];b.t+=dt;if(b.t>=b.life)VC.bub.splice(i,1)}}
/* a Twin Finale card names two bosses: no epithet then */
FSH.on('bossSpawn',e=>{if(!vOn()||typeof B2!=='object'||!B2.card)return;const o=VO[e.bid];
  B2.card.ep=o&&B2.ent.length===1&&!(WV&&WV.twin)?T(o.ep):''});
/* the run-ending hit (game over with no hearts): its boss says its line, and the run-over screen gets its rule */
FSH.on('runEnd',()=>{VC.over=null;if(!vOn()||!R||R.hp>0)return;const e=vKiller();if(!e)return;
  VC.over={bid:e.bid,ph:vPhase(e),hit:R.lastHit||''};vSay(e,'win')});
const vClear=()=>{VC.bub.length=0;VC.trk.length=0;VC.pb=null};
FSH.on('newRun',()=>{vClear();VC.over=null});
FSH.on('reset',vClear);
FSH.on('leave',vClear);

/* ---------- the run-over rule line (ui.js gameOver: {h: html, dup: the old kill tip says the same}) ---------- */
function vRuleTxt(bid,ph){const V=VO[bid];if(!V)return'';if(ph==='od')return typeof B2OD==='object'&&B2OD[bid]?T(B2OD[bid].d):'';return T(V.r[ph]||V.r.base)}
const vQuote=s=>LANG==='ru'?'«'+s+'»':'“'+s+'”';
FSH.on('overRule',()=>{const o=VC.over;if(!o||!vOn())return 0;const B=BOSSES.find(b=>b.id===o.bid),V=VO[o.bid];if(!B||!V)return 0;
  const rule=vRuleTxt(o.bid,o.ph);if(!rule)return 0;
  const pn=o.ph==='od'?T('OVERDRIVE'):o.ph==='desp'?T('DESPERATION'):o.ph==='rage'?T('ENRAGED'):'';
  const h='<br><span class="vrl"><b style="color:'+B.col+'">'+esc(T(B.name))+(pn?' · '+esc(pn):'')+'</b>: '+esc(rule)+'</span><br><i class="vqt">'+esc(vQuote(T(V.s.win)))+'</i>';
  return{h,dup:!!V.dup&&(V.dup[o.ph]||[]).includes(o.hit)}});
(()=>{try{const s=document.createElement('style');s.textContent='.ovS .vrl{display:inline-block;font-size:12.5px;line-height:1.35;margin-top:5px}.ovS .vqt{font-size:12.5px;color:#c9d6ff}'+
  '.stat .vpb{display:block;font:700 9.5px/1.2 var(--ft);font-style:normal;color:#ffd25a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}';document.head.appendChild(s)}catch(e){}})();

/* ---------- Pressure bands ---------- */
FSH.on('prBand',(p0,p1,prS)=>{if(!vOn())return 0;const a=vBand(p0),b=vBand(p1);if(!(b>a&&b>=0))return 0;
  const base=' · '+(p1>=PR_MAX?T('PRESSURE MAX'):T('PRESSURE {0}',p1));if(prS!==base){VC.pb=T(VPB[b]).toLocaleUpperCase();return 0}/* the clear already names a rule it unlocks: the band goes to the banner's second line if that is free */
  return base+' · '+T(VPB[b]).toLocaleUpperCase()});
FSH.on('prPeak',p=>{if(!vOn()||!(p>0))return 0;const b=vBand(p);return b<0?0:'<i class="vpb">'+esc(T(VPB[b]))+'</i>'});
/* How to play: the epithet under each boss's OVERDRIVE line */
FSH.on('howEpi',bid=>{if(typeof v2!=='function'||!v2('voice')||!VO[bid])return 0;return'<br><i style="opacity:.85">'+esc(T(VO[bid].ep))+'</i>'});

/* ---------- the bubble ---------- */
/* areas a bubble keeps clear of (arena units): the name card and the OVERDRIVE plate (AH*.58), SMASHED! (AH*.34), the banner (AH*.36) */
function vCardH(c){if(c.vk!==c.txt+'|'+c.ep+'|'+LANG){cx.save();cx.letterSpacing='0px';const m=fitText(cx,c.txt,0,0,AW-62,34,FT,{draw:false});cx.restore();
  c.vk=c.txt+'|'+c.ep+'|'+LANG;c.vh=70+(m.lines.length>1?m.lh:0)+(c.ep?22:0)}return c.vh}
function vZones(){const Z=[];if(typeof B2==='object'){const c=B2.card;if(c&&!(c.out>0)){const h=vCardH(c)/2+8;Z.push([0,AH*.58-h,AW,AH*.58+h])}if(B2.odc)Z.push([0,AH*.58-40,AW,AH*.58+56]);
  if(B2.stamp||B2.col&&!B2.col.h)Z.push([AW/2-150,AH*.34-56,AW/2+150,AH*.34+66])}
  if(typeof banner==='object'&&banner)Z.push([12,AH*.36-46,AW-12,AH*.36+50]);return Z}
const vHit=(x0,y0,x1,y1,Z)=>Z.some(z=>x0<z[2]&&x1>z[0]&&y0<z[3]&&y1>z[1]);
/* the plate and tail for bubble b this frame: {x,y (plate centre), w,h, tx,ty (tail tip), up, lines, px} */
function vLay(b,Z){const e=b.e;if(!e.dead){b.x=e.x;b.y=e.y}
  const M=vMeasure(b),w=M.w,h=M.h,r=e.r||40,x=clamp(b.x,6+w/2,AW-6-w/2);
  /* above: the plate clears the lane where the tell's '!' and the ENRAGED / DESPERATION! labels rise (to about r+48 over the
     boss), and a long tail reaches down beside the '!'; below (the top edge, or the space above is taken): close under the boss */
  const pu=b.y-r-V_GAP,pd=b.y+r+16,upOk=pu-h>=32,dnOk=pd+h<=AH-8;
  const up=upOk&&!vHit(x-w/2,pu-h,x+w/2,pu,Z)?1:dnOk&&!vHit(x-w/2,pd,x+w/2,pd+h,Z)?0:upOk||!dnOk?1:0;
  const pe=up?Math.max(pu,32+h):Math.min(pd,AH-8-h),y=up?pe-h/2:pe+h/2,ty=up?Math.max(b.y-r-6,pe+8):Math.min(b.y+r+6,pe-8);
  const L=b.L;L.x=x;L.y=y;L.w=w;L.h=h;L.tx=clamp(b.x+12,x-w/2+16,x+w/2-16);L.ty=ty;L.up=up;L.lines=M.lines;L.px=M.px;L.lh=M.lh;L.s=M.s;return L}
/* ---------- the floor threats under the bubble: while its plate overlaps one, it fades to 30% ---------- */
/* segment (ax,ay)-(bx,by) widened by p against the rect x0..x1, y0..y1 (Liang-Barsky on the grown rect) */
function vSegRect(ax,ay,bx,by,p,x0,y0,x1,y1){x0-=p;y0-=p;x1+=p;y1+=p;let t0=0,t1=1;const dx=bx-ax,dy=by-ay;
  for(const [q,d] of [[ax-x0,-dx],[x1-ax,dx],[ay-y0,-dy],[y1-ay,dy]]){if(d===0){if(q<0)return false}else{const t=q/d;if(d<0){if(t>t1)return false;if(t>t0)t0=t}else{if(t<t0)return false;if(t<t1)t1=t}}}
  return t0<=t1}
const vCircRect=(cx0,cy0,r,x0,y0,x1,y1)=>{const qx=clamp(cx0,x0,x1),qy=clamp(cy0,y0,y1);return (cx0-qx)**2+(cy0-qy)**2<r*r};
function vThreat(L){const x0=L.x-L.w/2,y0=L.y-L.h/2,x1=x0+L.w,y1=y0+L.h;
  for(const l of LAS){if(l.t>=l.warn+l.act)continue;if(vSegRect(l.x,l.y,l.x+Math.cos(l.a)*l.len,l.y+Math.sin(l.a)*l.len,(l.w||14)*.9+3,x0,y0,x1,y1))return true}
  for(const m of MRK)if(vCircRect(m.x,m.y,(m.r||40)+4,x0,y0,x1,y1))return true;
  if(typeof B2==='object'){
    for(const d of B2.drops)if(vCircRect(d.x,d.y,26,x0,y0,x1,y1))return true;
    for(const s of B2.crush)if(y1>s.y-B2_SH/2-2&&y0<s.y+B2_SH/2+2)return true;
    if(typeof b2crys==='function')for(const e of E){if(!e.boss||e.dead||!e.odc||!(e.odw>=B2_RW))continue;
      for(let i=0;i<3;i++){const a=b2crys(e,i),c=b2crys(e,(i+1)%3);if(a.k.hp<=0||c.k.hp<=0)continue;if(vSegRect(a.x,a.y,c.x,c.y,B2_BW,x0,y0,x1,y1))return true}}}
  return false}
function vPlate(L){const x0=L.x-L.w/2,y0=L.y-L.h/2;rrect(x0,y0,L.w,L.h,9)}
/* the tail: from the plate's edge (its base a little to the plate's side of the tip) to the tip; k > 0 is the inner fill that covers the joint */
function vTail(L,k){const by=L.up?L.y+L.h/2-k:L.y-L.h/2+k,bx=clamp(L.tx+6,L.x-L.w/2+14,L.x+L.w/2-14),hw=7.5-k*.7;
  cx.beginPath();cx.moveTo(bx-hw,by);cx.lineTo(L.tx,L.ty+(L.up?-k*1.6:k*1.6));cx.lineTo(bx+hw,by);cx.closePath()}
function vDraw(b,L){const lo=lowFx(),a=b.fa*(b.t>b.life-V_OUT?Math.max(0,(b.life-b.t)/V_OUT):1),sc=b.t<V_POP?.6+.4*vBack(b.t/V_POP):1;if(a<=0)return;
  cx.save();cx.setLineDash([]);cx.globalAlpha*=a;cx.lineJoin='round';
  if(sc!==1){cx.translate(L.tx,L.ty);cx.scale(sc,sc);cx.translate(-L.tx,-L.ty)}
  if(!lo){cx.save();cx.translate(0,3.5);cx.fillStyle='rgba(28,20,51,.42)';vPlate(L);cx.fill();vTail(L,0);cx.fill();cx.restore()}
  cx.lineWidth=3.2;cx.strokeStyle=INK;cx.fillStyle='#ffffff';
  vTail(L,0);cx.fill();cx.stroke();
  vPlate(L);cx.fill();
  /* a soft bevel along the lower edge, like the game's toy plates */
  cx.save();vPlate(L);cx.clip();cx.fillStyle='rgba(28,20,51,.09)';cx.fillRect(L.x-L.w/2,L.y+L.h/2-4.5,L.w,4.5);cx.restore();
  vPlate(L);cx.stroke();
  cx.fillStyle='#ffffff';vTail(L,2.6);cx.fill();/* the joint: the plate's outline is covered where the tail meets it */
  cx.fillStyle=INK;cx.textAlign='center';cx.textBaseline='middle';cx.letterSpacing='0px';cx.font='400 '+L.px+'px '+FT;
  for(let i=0;i<L.lines.length;i++)cx.fillText(L.lines[i],L.x,L.y+.5+(i-(L.lines.length-1)/2)*L.lh);
  cx.restore();VC.drawn++;VC.last={s:L.s,k:b.k,bid:b.e.bid,x:L.x,y:L.y,w:L.w,h:L.h,up:L.up,px:L.px,n:L.lines.length,lo,fa:b.fa}}
/* on the frame the share card copies the arena (card916.js) the bubbles wait and are drawn right after the copy, in the same frame */
FSH.on('drawAirFx',rdt=>{if(!VC.bub.length||!vOn())return;if(typeof c9Late==='function'&&c9Late(()=>vBubs(rdt)))return;vBubs(rdt)});
function vBubs(rdt){
  if(state==='over')vAge(rdt>0?rdt:0);/* the run-ending line: the world is still drawn under the run-over screen */
  const Z=vZones();
  const dt=rdt>0?Math.min(rdt,.1):0;
  for(const b of VC.bub){const L=vLay(b,Z),k=vThreat(L)?V_FADE:1;b.fa+=(k-b.fa)*Math.min(1,dt/.15*2.3);if(Math.abs(k-b.fa)<.01)b.fa=k;
    vDraw(b,L);Z.push([L.x-L.w/2-4,L.y-L.h/2-4,L.x+L.w/2+4,L.y+L.h/2+4])}}
