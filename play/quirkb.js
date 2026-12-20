'use strict';
/* Flickstorm 2.0q "Power shows on the comet" (lane QB, PLAN-2.0 7e P5; MEGABONK-LESSONS 5.1 item 5).
   The cards a run holds (R.cards: {n level, m, t}) add small toy parts to the HERO comet, and every card taken is written over
   the comet for 1.2 s (its translated name and level), once live play resumes: at most 4 show at once in stacked rows (below
   the comet when there is no room above), following the comet through the world zoom; past 8 queued, the oldest waiting one
   goes.
   Card -> part (every card the player can take adds or grows one; drawn size is cosmetic only, nothing here touches hero.r,
   S, physics or any number):
   - SPIKES (steel-gold triangles on the rim; one per level): damage cards power, crit, critx, size, burn, overchg (relic);
     cursed cards glass, fools, reckless, pact, hunted give plum spikes (never red: red only hurts).
   - STUDS (rounded toy studs on the rim; one per level, coloured per card): utility and economy cards magnet, luck, greed,
     xp, focus, regen, cap, kcharge, fuel, patch.
   - RING (a tilted mint ring behind the ball, a planet ring; thicker per level, a second ring from 4 levels): defence cards
     hull, aegis, siphon, mend and the relics titanh, phoenix, bloodm.
   - NOSE (a pointed lilac cone ahead of the ball, longer per level; turns with the flight): phase, reaper, warpcore; the
     Piercer fusion adds a gold collar.
   - FINS (swept fins behind the ball in the hero's side colour, longer per level, 1 / 3 / 5 fins): speed, glide, momentum,
     boom, magnetar.
   - BEADS (small hex nuts on a slow orbit at r+17, golden-angle spaced, one per card, bigger per level, coloured by element; nuts, never balls, so
     they cannot read as enemy orbs): arc, fire, shards, moons, shock, frost, venom, twin, detonate, star, hole, icewalk,
     lavaborn, light, and the Super cards aftershock, quickfuse, sparkcol.
   - GEMS (one faceted diamond per relic on the rim, in the relic's colour): every other relic.
   - FUSIONS: a toothed cog plate behind the ball (the bigger part), its teeth painted in each fusion's own colour (FUSC);
     more fusions, more teeth.
   Any card not named above (a later lane's row) falls back to a stud by its kind, so it still shows.
   Placement uses the golden angle from a fixed start per part family, so no two equal parts ever sit as a mirrored pair (STYLE
   rule 6: no faces); nothing here is round and dark, nothing is red, nothing is white (white belongs to the comet's ball).
   Rules: everything is gated by v2r('quirk') (off in the Daily Rift; ?test pages see it only with &v2 or &quirk). No rnd()
   anywhere: motion reads gT. The static layer (cog, ring, spikes, studs, gems) is baked once per build signature into one
   small canvas (QB.cv, about 2*(r+16) units) and stamped; only the nose, fins and beads are drawn live (toyFlat paths, no
   gradients). lowFx(): a flat one-tone bake, no fins, at most 4 beads. When an enemy orb comes near, the parts fade to 35% so
   they never hide a threat. Registers: drawHero (render.js drawComets, between the flame and the ball), drawTop, update,
   cardTaken (game.js addCard), newRun, reset. Nothing is saved. */

const QB={cv:null,key:'',sig:'',ok:'',ordR:null,ordN:-1,r:0,q:0,lf:null,parts:null,beads:[],bcv:null,builds:0,fa:1,
  lab:[],drawn:0,ldrawn:0};
const QB_LIFE=1.2,QB_MAXQ=8,QB_SHOW=4,QB_GOLD=2.39996;
/* part families by card id; unknown ids fall back by kind (k) */
const QB_FAM={
  power:'spk',crit:'spk',critx:'spk',size:'spk',burn:'spk',overchg:'spk',
  glass:'cur',fools:'cur',reckless:'cur',pact:'cur',hunted:'cur',
  magnet:'std',luck:'std',greed:'std',xp:'std',focus:'std',regen:'std',cap:'std',kcharge:'std',fuel:'std',patch:'std',
  hull:'ring',aegis:'ring',siphon:'ring',mend:'ring',titanh:'ring',phoenix:'ring',bloodm:'ring',
  phase:'nose',reaper:'nose',warpcore:'nose',
  speed:'fin',glide:'fin',momentum:'fin',boom:'fin',magnetar:'fin',
  arc:'bead',fire:'bead',shards:'bead',moons:'bead',shock:'bead',frost:'bead',venom:'bead',twin:'bead',detonate:'bead',star:'bead',
  hole:'bead',icewalk:'bead',lavaborn:'bead',light:'bead',aftershock:'bead',quickfuse:'bead',sparkcol:'bead'};
/* colours: studs, beads and gems per card (no red, no white, no dark round shapes) */
const QB_COL={magnet:'#5fd8ff',luck:'#6fdc5a',greed:'#ffd030',xp:'#22d3c5',focus:'#b9a6ff',regen:'#ffe14a',cap:'#ffc21a',
  kcharge:'#ffb84a',fuel:'#5fd8ff',patch:'#8cf04a',
  arc:'#ffe14a',fire:'#ffa53a',shards:'#c9b8ff',moons:'#fff3d6',shock:'#7fd0ff',frost:'#bff0ff',venom:'#8be04a',twin:'#9fc4ff',
  detonate:'#ffc23a',star:'#ffd030',hole:'#9b6bff',icewalk:'#a6e8ff',lavaborn:'#ffb35a',light:'#ffe95c',aftershock:'#ffb84a',
  quickfuse:'#ffe14a',sparkcol:'#7ff6e8',
  pinball:'#3d8bff',overchg:'#ffe14a',chrono:'#b9a6ff',midas:'#ffd030',echo:'#9fc4ff',thunder:'#ffe95c',gravity:'#9b6bff',
  prism:'#7ff6ff',clover4:'#6fdc5a',stormc:'#5ce1ff',voideat:'#a98bff',bumpking:'#5fb0ff'};
const QB_KCOL={s:'#9fd4ff',a:'#7ff6e8',r:'#ffb347',c:'#d6a8ff',h:'#8cf04a'};
const qbOn=()=>typeof v2r==='function'&&!!R&&v2r('quirk');
function qbFam(id){const f=QB_FAM[id];if(f)return f;const c=CARDS[id];if(!c)return '';return c.k==='f'?'fuse':c.k==='r'?'gem':c.k==='c'?'cur':'std'}

/* the build: part lists from R.cards (levels capped so a long run stays readable) */
function qbParts(){const P={spk:[],std:[],gem:[],fuse:[],ring:0,nose:0,pierce:0,fin:0,bead:[],n:0};
  const ids=Object.keys(R.cards).sort();
  for(const id of ids){const c=R.cards[id],L=Math.max(1,c&&c.n|0),f=qbFam(id);if(!f)continue;P.n+=L;
    if(f==='spk'||f==='cur')for(let i=0;i<Math.min(L,4);i++)P.spk.push(f==='cur'?'#7d4bb0':id==='size'?'#c9d2ea':'#ffc21a');
    else if(f==='std')for(let i=0;i<Math.min(L,3);i++)P.std.push(QB_COL[id]||QB_KCOL[CARDS[id].k]||'#9fd4ff');
    else if(f==='ring')P.ring+=L;
    else if(f==='nose')P.nose+=L;
    else if(f==='fin')P.fin+=L;
    else if(f==='bead')P.bead.push({c:QB_COL[id]||'#7ff6e8',L});
    else if(f==='gem')P.gem.push(QB_COL[id]||'#ffb347');
    else if(f==='fuse'){P.fuse.push(typeof fuseCol==='function'?fuseCol(id):'#7ff6ff');if(id==='pierce')P.pierce=1}}
  P.g=1+Math.min(.3,P.n*.008);P.spk.length=Math.min(P.spk.length,12);P.std.length=Math.min(P.std.length,12);P.bead.length=Math.min(P.bead.length,10);
  return P}
/* signature of everything the bake reads: card levels, radius, sprite zoom, lowFx */
function qbSig(r,q,lf){let s='';for(const id of Object.keys(R.cards).sort())s+=id+(R.cards[id].n|0)+',';return s+'|'+r.toFixed(2)+'|'+q+'|'+(lf?1:0)}

/* one part painter for the bake: the toy two-tone face (toyFlat) with a 1 u drop, or one flat tone on lowFx */
function qbPart(c,x,y,rot,col,path,lf){c.save();c.translate(x,y);
  if(lf){c.rotate(rot);path(c);c.fillStyle=col;c.fill();c.strokeStyle=INK;c.lineWidth=1.4;c.lineJoin='round';c.stroke()}
  else toyFlat(c,path,{col,dark:toneS(col,'b'),side:toneS(col,'s'),lw:1.4,k:.9,drop:1,rot});
  c.restore()}
function qbBake(r,q,lf,P){
  const g=P.g,ext=r+22,px=Math.ceil(2*ext*q)+2;
  if(!QB.cv)QB.cv=document.createElement('canvas');
  const cv=QB.cv;if(cv.width!==px||cv.height!==px){cv.width=px;cv.height=px}
  const c=cv.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,px,px);c.setTransform(q,0,0,q,px/2,px/2);
  c.lineJoin=c.lineCap='round';c.setLineDash([]);c.globalAlpha=1;
  /* fusions: a cog plate behind everything, teeth in each fusion's colour */
  if(P.fuse.length){const nT=Math.min(16,6+2*P.fuse.length),r0=r+5.5,r1=r+11+1.5*Math.min(4,P.fuse.length)/4,hw=TAU/nT*.27;
    const cog=cc=>{cc.beginPath();for(let i=0;i<nT;i++){const a=i*TAU/nT+.2;cc.lineTo(Math.cos(a-hw*1.9)*r0,Math.sin(a-hw*1.9)*r0);
      cc.lineTo(Math.cos(a-hw)*r1,Math.sin(a-hw)*r1);cc.lineTo(Math.cos(a+hw)*r1,Math.sin(a+hw)*r1);cc.lineTo(Math.cos(a+hw*1.9)*r0,Math.sin(a+hw*1.9)*r0)}cc.closePath()};
    qbPart(c,0,0,0,'#a3aec8',cog,lf);
    for(let i=0;i<nT;i++){const a=i*TAU/nT+.2,col=P.fuse[i%P.fuse.length];c.beginPath();
      c.moveTo(Math.cos(a-hw)*r1,Math.sin(a-hw)*r1);c.lineTo(Math.cos(a+hw)*r1,Math.sin(a+hw)*r1);
      c.lineTo(Math.cos(a+hw*1.5)*(r0+2),Math.sin(a+hw*1.5)*(r0+2));c.lineTo(Math.cos(a-hw*1.5)*(r0+2),Math.sin(a-hw*1.5)*(r0+2));c.closePath();
      c.fillStyle=col;c.fill();c.strokeStyle=INK;c.lineWidth=1.2;c.stroke()}}
  /* defence: a tilted planet ring behind the ball (the ball covers its middle) */
  if(P.ring){const w=Math.min(5.4,2.6+.7*P.ring),rx=r+11,ry=(r+11)*.4,tl=-.42,col='#6fe3c8';
    const ring=(rx2,w2)=>{c.beginPath();c.ellipse(0,1,rx2,ry*(rx2/rx),tl,0,TAU);c.strokeStyle=INK;c.lineWidth=w2+2.8;c.stroke();
      c.strokeStyle=lf?col:toneS(col,'b');c.lineWidth=w2;c.stroke();
      if(!lf){c.beginPath();c.ellipse(0,1,rx2,ry*(rx2/rx),tl,Math.PI*1.05,Math.PI*1.95);c.strokeStyle=col;c.lineWidth=Math.max(1.2,w2*.55);c.stroke()}};
    ring(rx,w);if(P.ring>=4)ring(Math.min(r+18,rx+w+2.2),Math.max(1.6,w*.45))}
  /* gems (relics), studs (utility), spikes (damage): golden-angle slots from different starts, so no mirrored pairs */
  P.gem.forEach((col,i)=>{const a=-2.1+i*QB_GOLD*1.03,d=r+3.6;
    qbPart(c,Math.cos(a)*d,Math.sin(a)*d,a,col,cc=>{cc.beginPath();cc.moveTo(6*g,0);cc.lineTo(0,3.8*g);cc.lineTo(-3.8*g,0);cc.lineTo(0,-3.8*g);cc.closePath()},lf)});
  P.std.forEach((col,i)=>{const a=2.5+i*QB_GOLD,d=r+2.6,h=3.3*g;
    qbPart(c,Math.cos(a)*d,Math.sin(a)*d,a,col,cc=>rrectC(cc,-h,-h,2*h,2*h,1.8),lf)});
  const sl=Math.min(3,P.spk.length*.3);
  P.spk.forEach((col,i)=>{const a=-.8+i*QB_GOLD,d=r-1;
    qbPart(c,Math.cos(a)*d,Math.sin(a)*d,a,col,cc=>{cc.beginPath();cc.moveTo(-1,-4.2*g);cc.lineTo((9+sl)*g,0);cc.lineTo(-1,4.2*g);cc.closePath()},lf)});
  /* beads: one baked hex nut per bead in a strip (live orbit only stamps them) */
  const B=P.bead,bc=Math.ceil(14*q)+2;
  if(!QB.bcv)QB.bcv=document.createElement('canvas');
  const bcv=QB.bcv,bw=Math.max(1,B.length)*bc;if(bcv.width!==bw||bcv.height!==bc){bcv.width=bw;bcv.height=bc}
  const b=bcv.getContext('2d');b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,bw,bc);
  QB.beads=B.map((o,i)=>{const s=Math.min(4.8,3.4+.45*Math.min(o.L,3));b.setTransform(q,0,0,q,i*bc+bc/2,bc/2);b.lineJoin=b.lineCap='round';
    qbPart(b,0,-.5,0,o.c,cc=>rngon(cc,0,0,s,6,0),lf);return{sx:i*bc,s:bc/q}});
  QB.ext=ext;QB.px=px;QB.builds++}
/* rngon from toy.js builds a path on c (beginPath, closed) */

/* per frame: rebuild only when the signature changes (checked only when the card order, radius, zoom or lowFx moved) */
function qbEnsure(r){const q=SPZ||SC*DPR,lf=lowFx();
  if(QB.ordR!==R.order||QB.ordN!==R.order.length||QB.r!==r||QB.q!==q||QB.lf!==lf){QB.ordR=R.order;QB.ordN=R.order.length;QB.r=r;QB.q=q;QB.lf=lf;
    const s=qbSig(r,q,lf);if(s!==QB.key){QB.key=s;QB.parts=qbParts();qbBake(r,q,lf,QB.parts);QB.sig=s}}
  return QB.parts}

/* drawn by drawComets for the hero, after the flame and before the ball (c = hero, st = its stretch, lf = lowFx) */
FSH.on('drawHero',(c,st,lf)=>{
  if(!qbOn()||!c||c.ghost||!R.cards)return;
  const r=c.r,P=qbEnsure(r);if(!P||!P.n)return;
  /* fade when an enemy orb is near, so a part never hides a threat */
  let near=false;const nr=r+26;for(let i=0;i<BUL.length;i++){const b=BUL[i],dx=b.x-c.x,dy=b.y-c.y,rr2=nr+(b.r||6);if(dx*dx+dy*dy<rr2*rr2){near=true;break}}
  const tg=near?.35:1;QB.fa+=(tg-QB.fa)*Math.min(1,(QB.dtA||1/60)*10);
  const ga=cx.globalAlpha;cx.globalAlpha=ga*QB.fa;
  QB.wm=cx.getTransform();QB.wx=c.x;QB.wy=c.y;QB.wr=r;/* the world transform (killcam, Collapse, zoomReq), for the labels */
  cx.save();cx.setLineDash([]);cx.lineJoin=cx.lineCap='round';
  /* the baked layer */
  if(QB.cv&&QB.px){const e=QB.ext;cx.drawImage(QB.cv,0,0,QB.px,QB.px,c.x-e,c.y-e,2*e,2*e)}
  const f=c.face||0,col=heroPal(heroCol());
  cx.translate(c.x,c.y);
  /* fins: behind the ball, swept back from the flight */
  if(P.fin&&!lf){const n=P.fin>=7?5:P.fin>=3?3:1,len=(7+1.6*Math.min(P.fin,8))*P.g,sp=[0,.6,-.6,1.1,-1.1];
    for(let i=0;i<n;i++){const a=f+Math.PI+sp[i],L=i?len*.75:len;
      toyFlat(cx,cc=>{cc.beginPath();cc.moveTo(r-3,-5);cc.lineTo(r+L,-1.4);cc.lineTo(r+L-1.8,1.8);cc.lineTo(r-3,4.4);cc.closePath()},
        {col:col.side,dark:toneS(col.side,'b'),lw:1.4,k:.8,rot:a})}}
  /* nose: a cone ahead of the ball; Piercer adds a gold collar */
  if(P.nose||P.pierce){const L=(6+2.4*Math.min(P.nose+(P.pierce?2:0),6))*P.g;
    const nose=cc=>{cc.beginPath();cc.moveTo(r-4,-6.4);cc.lineTo(r+L,0);cc.lineTo(r-4,6.4);cc.closePath()};
    if(lf){cx.save();cx.rotate(f);nose(cx);cx.fillStyle='#c9c3f2';cx.fill();cx.strokeStyle=INK;cx.lineWidth=1.4;cx.stroke();cx.restore()}
    else toyFlat(cx,nose,{col:'#d6d0ff',dark:'#9d92d8',lw:1.4,k:.9,rot:f});
    if(P.pierce){const cl=cc=>{cc.beginPath();cc.moveTo(r+1,-5.6);cc.lineTo(r+5,-4);cc.lineTo(r+5,4);cc.lineTo(r+1,5.6);cc.closePath()};
      if(lf){cx.save();cx.rotate(f);cl(cx);cx.fillStyle='#ffd030';cx.fill();cx.strokeStyle=INK;cx.lineWidth=1.2;cx.stroke();cx.restore()}
      else toyFlat(cx,cl,{col:'#ffd030',dark:'#c97f0a',lw:1.2,k:.6,rot:f})}}
  /* beads: hex nuts on a slow orbit (gT only) */
  const B=QB.beads,nb=lf?Math.min(4,B.length):B.length;
  if(nb&&QB.bcv){const ro=r+17,a0=gT*1.3,cs=QB.bcv.height,h=B[0].s;
    for(let i=0;i<nb;i++){const a=a0+i*QB_GOLD;cx.drawImage(QB.bcv,B[i].sx,0,cs,cs,Math.cos(a)*ro-h/2,Math.sin(a)*ro-h/2,h,h)}}
  cx.restore();cx.globalAlpha=ga;QB.drawn++});

/* ---------- the card label over the comet ---------- */
function qbLabel(id){const C=CARDS[id],c=R.cards[id];if(!C)return null;
  const multi=C.max!==1&&C.k!=='h';let s=T(C.n);if(multi&&c&&c.n)s+=' '+T('LV {0}',c.n);
  return{s:String(s).toUpperCase(),col:C.k==='f'?(typeof fuseCol==='function'?fuseCol(id):'#7ff6ff'):QB_KCOL[C.k]||'#ffffff',t:0,on:0,slot:-1,id}}
/* past QB_MAXQ queued, the oldest label not yet showing goes (one mid-fade is never cut) */
FSH.on('cardTaken',id=>{if(!qbOn())return;const L=qbLabel(id);if(!L)return;QB.lab.push(L);
  while(QB.lab.length>QB_MAXQ){const i=QB.lab.findIndex(o=>!o.on);if(i<0)break;QB.lab.splice(i,1)}});
/* the clocks run only in live play ('update' fires only while state is 'play'), so a card taken on an overlay waits for it */
FSH.on('update',(wdt,rdt)=>{const d=rdt>0?rdt:0;QB.dtA=d||1/60;if(!QB.lab.length)return;
  let act=0,last=9;for(const L of QB.lab){if(L.on){act++;last=Math.min(last,L.t)}}
  for(const L of QB.lab){if(L.on){L.t+=d;continue}
    if(act<QB_SHOW&&last>=.22){const used=new Set(QB.lab.filter(o=>o.on).map(o=>o.slot));let s=0;while(used.has(s))s++;L.slot=s;L.on=1;act++;last=0}}
  filterInPlace(QB.lab,L=>L.t<QB_LIFE)});
/* drawTop runs unzoomed: the comet's place and size come through the world transform drawHero saw this frame, so a label stays
   on the comet under the killcam, the Collapse or a zoom request; with no room above the comet the stack goes below it */
function qbHeroAt(){let x=hero.x,y=hero.y,r=hero.r;const m=QB.wm;
  if(m){const t=cx.getTransform(),d=m.transformPoint(new DOMPoint(x,y)),l=t.inverse().transformPoint(d);
    if(isFinite(l.x)&&isFinite(l.y)){r*=Math.abs(m.a/(t.a||1));x=l.x;y=l.y}}return{x,y,r}}
FSH.on('drawTop',()=>{if(!QB.lab.length||state!=='play'||!hero||hero.gone||!qbOn())return;
  cx.save();cx.textAlign='center';cx.textBaseline='middle';cx.setLineDash([]);const ga=cx.globalAlpha,H=qbHeroAt();
  let top=0;for(const L of QB.lab)if(L.on)top=Math.max(top,L.slot);
  const below=H.y-H.r-24-top*20-18<34;
  for(const L of QB.lab){if(!L.on)continue;const p=L.t/QB_LIFE,a=L.t<.12?L.t/.12:p>.7?(1-p)/.3:1;if(a<=0)continue;
    const rise=18*(1-(1-p)*(1-p)),px=15,mw=AW-24,
      y=below?Math.min(AH-12,H.y+H.r+34+L.slot*20+rise*.5):Math.max(30,H.y-H.r-24-L.slot*20-rise);
    const m=fitText(cx,L.s,0,0,mw,px,FT,{draw:false});cx.font='400 '+m.px+'px '+FT;
    let w=0;for(const l of m.lines)w=Math.max(w,cx.measureText(l).width);
    const x=clamp(H.x,12+w/2,AW-12-w/2);QB.ly=y;QB.lx=x;
    cx.globalAlpha=ga*a;fitText(cx,L.s,x,y,mw,px,FT,{col:L.col,b:3,oy:1.4});QB.ldrawn++}
  cx.globalAlpha=ga;cx.restore()});
FSH.on('newRun',()=>{QB.lab.length=0;QB.key='';QB.ordR=null;QB.wm=null});
FSH.on('reset',()=>{QB.lab.length=0;QB.fa=1;QB.wm=null});
