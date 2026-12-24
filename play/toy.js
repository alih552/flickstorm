'use strict';
/* Flickstorm toy kit: the shared palette and drawing helpers of the "Toy" look (glossy chunky plastic toys seen from above).
   Spec: flickstorm-art/toy/STYLE.md (sections 2, 3, 4.4, 5.4, 9.1, 10.2); API notes: flickstorm-art/toy/FOUNDATION.md.
   Rules every helper here keeps, and every caller must keep:
   - every helper takes its canvas context c explicitly (tStamp alone stamps into cx) and sets all the canvas state it uses;
   - no randomness: never Math.random, rnd, rr or pick; decoration uses mulberry(seed) or hashes, animation uses gT;
   - body fills go through K() (or the o.fl flag) so the sprite hit flash turns them white; INK outlines stay dark;
   - the light comes from the top-left (TLIGHT) and never turns; extrusions and contact shadows drop straight down the screen;
   - no text is drawn here: canvas text goes through otext, btext, stext and gtext in render.js;
   - hexA() needs '#rrggbb': toneH and toneS return that, shade() returns rgb() and must never be fed to hexA;
   - anything that repeats is baked once into the toy atlas (tSpr) or the enemy atlas (spr) and stamped.
   Loaded after content.js and before game.js; it only defines things, so nothing here runs until the game draws. */

/* ---------- palette (STYLE 2.1-2.2) ---------- */
const TC={ink:'#1c1433',page:'#1846c8',pageA:'#2f8bff',pageC:'#1638a8',white:'#ffffff',gold:'#ffd030',goldD:'#c97f0a',
  yel:'#ffc21a',red:'#ff3d4a',redD:'#8c1222',teal:'#22d3c5',blue:'#3d8bff',frost:'#9fe8ff',ice:'#dcf8ff',tele:'#ff4a50'};
/* "white" for enemy, boss, bumper and floor details; pure #ffffff belongs to the comet, pickups, hit flash and text (rule 13) */
const ENW='#efe9ff';
/* one entry per region (bi = R.biome 0..4): floor tiles a/b, court line colour, contact-shadow tint 'r,g,b', dust, and the walls
   (top face, top highlight, front face, front face dark, block seams dark/light; moss only for region 3) */
const FLOOR=[
  {a:'#86dc56',b:'#78d24c',line:'rgba(235,255,200,.30)',sh:'18,48,14',dust:'#f4ffc0',
   wTop:'#ffbe78',wHi:'#ffe0b0',wFront:'#d06a3a',wFrontD:'#9e4424',seamD:'rgba(120,40,20,.75)',seamL:'rgba(255,240,210,.8)'},
  {a:'#b4e4fa',b:'#a6dbf3',line:'rgba(255,255,255,.55)',sh:'20,60,110',dust:'#f4fbff',
   wTop:'#f4fbff',wHi:'#fafdff',wFront:'#8cc4ec',wFrontD:'#5a94c8',seamD:'rgba(90,148,200,.75)',seamL:'rgba(255,255,255,.85)'},
  {a:'#f0dcb4',b:'#e8d0a4',line:'rgba(255,252,240,.50)',sh:'90,50,20',dust:'#ffb347',
   wTop:'#7d5a52',wHi:'#a8847a',wFront:'#4a2e2a',wFrontD:'#2e1a18',seamD:'rgba(30,16,14,.8)',seamL:'rgba(200,170,160,.6)'},
  {a:'#f2c8dc',b:'#eabfd3',line:'rgba(255,246,252,.55)',sh:'90,30,70',dust:'#c9a7ff',
   wTop:'#d3cdea',wHi:'#f0ecff',wFront:'#7d75b5',wFrontD:'#5a5290',seamD:'rgba(90,82,144,.75)',seamL:'rgba(248,246,255,.8)',moss:'#6fcf7a'},
  /* 4 Bumper Works (cycle 84): a pale mint toy felt (the PLAN's #5fc9b6/#55bdaa sat on the Lander's #17b3a0, dE 8.5: paled until
     dE76 >= 25 to every enemy and boss main colour, tools/floorde.cjs), chrome-grey walls, a yellow rail trim along the walls'
     inner edge (trim: render.js wallDraw) */
  {a:'#b2d8c4',b:'#a8d1bc',line:'rgba(240,255,250,.45)',sh:'14,52,46',dust:'#fff2b8',
   wTop:'#8e9ab8',wHi:'#e2e8f8',wFront:'#454d6c',wFrontD:'#2e344c',seamD:'rgba(36,40,62,.8)',seamL:'rgba(226,232,248,.75)',trim:'#ffc21a'}];
/* the page print bolt (the sampler's BOLT with x/y swapped; BOLT itself is a game.js array): unit points for polyAt */
const BOLTP=[[-1,.2],[.12,-.52],[.12,-.06],[1,-.22],[-.2,.54],[-.2,.08]];
/* the fixed light: unit direction (x,y) it comes FROM, and its angle a (rad) for facetTone */
const TLIGHT={x:-.6,y:-.8,a:-2.214};
/* size classes (STYLE 3.1): outline width lw and extrusion depth d in arena units; never draw a line under 1.2 u (rule 14) */
const TSZ={XS:{lw:1.2,d:1},S:{lw:1.7,d:2.5},M:{lw:2,d:3},L:{lw:2.4,d:6},XL:{lw:3.4,d:7},comet:{lw:2.8,d:0},min:1.2};
/* the reference radius every toy ball is baked at (ballCell); stamps scale it down to the radius they need */
const TREF=24;

/* ---------- colour ---------- */
const THX={},TSH={};
function tRgb(h){h=String(h);if(h.length===4)h='#'+h[1]+h[1]+h[2]+h[2]+h[3]+h[3];const n=parseInt(h.slice(1,7),16);return[n>>16&255,n>>8&255,n&255]}
function tHex(r,g,b){const f=v=>{v=Math.max(0,Math.min(255,Math.round(v)));return(v<16?'0':'')+v.toString(16)};return'#'+f(r)+f(g)+f(b)}
function tMix(h,to,t){const a=tRgb(h),b=tRgb(to);return tHex(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t)}
/* exact mix toward white (t>0) or black (t<0); returns '#rrggbb'; for lightening (hi colours) and UI only, never for shadows */
function toneH(hex,t){const k=hex+'|'+t;let v=THX[k];if(v)return v;return THX[k]=tMix(hex,t<0?'#000000':'#ffffff',Math.abs(t))}
/* hue-shifted shadow (STYLE 2): w 'b' = top-face dark side (base), 's' = extrusion band (side). Warm colours (HSL hue 15-75 deg,
   saturation > .45) mix toward #d0521a by .42 (base) / #6e1e10 by .50 (side); every other colour toward #3a1f6e by .38 /
   INK #1c1433 by .50. Returns '#rrggbb'. Hand-picked table values win over this formula. */
function toneS(hex,w){const k=hex+'|'+w;let v=TSH[k];if(v)return v;
  const c=tRgb(hex),r=c[0]/255,g=c[1]/255,b=c[2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,l=(mx+mn)/2,
    s=d===0?0:d/(1-Math.abs(2*l-1));let hu=0;
  if(d){if(mx===r)hu=60*(((g-b)/d)%6);else if(mx===g)hu=60*((b-r)/d+2);else hu=60*((r-g)/d+4)}if(hu<0)hu+=360;
  const warm=hu>=15&&hu<=75&&s>.45;
  return TSH[k]=w==='s'?tMix(hex,warm?'#6e1e10':TC.ink,.5):tMix(hex,warm?'#d0521a':'#3a1f6e',warm?.42:.38)}

/* ---------- paths (each starts with beginPath; none fills or strokes) ---------- */
/* rounded regular polygon: n corners on radius r around (x,y); rot 0 puts a corner straight up (rot PI/n gives a flat top);
   cr = corner radius in units (0 = sharp) */
function rngon(c,x,y,r,n,rot,cr){const P=[];for(let i=0;i<n;i++){const a=(rot||0)+i*TAU/n-Math.PI/2;P.push([x+Math.cos(a)*r,y+Math.sin(a)*r])}
  c.beginPath();for(let i=0;i<n;i++){const p0=P[(i+n-1)%n],p1=P[i],p2=P[(i+1)%n];if(!i)c.moveTo((p0[0]+p1[0])/2,(p0[1]+p1[1])/2);
    c.arcTo(p1[0],p1[1],(p1[0]+p2[0])/2,(p1[1]+p2[1])/2,cr||0)}c.closePath()}
/* polygon from unit points pts [[x,y],...], scaled by s and turned by rot around (x,y) */
function polyAt(c,x,y,s,rot,pts){const co=Math.cos(rot||0),si=Math.sin(rot||0);c.beginPath();
  for(let i=0;i<pts.length;i++){const p=pts[i],X=x+(p[0]*co-p[1]*si)*s,Y=y+(p[0]*si+p[1]*co)*s;if(i)c.lineTo(X,Y);else c.moveTo(X,Y)}c.closePath()}
/* rounded rectangle with its top-left corner at (x,y) (render.js rrect() only draws on cx) */
function rrectC(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
/* heart centred on (x,y), about s wide (the sampler heart) */
function heartPath(c,x,y,s){const k=s/2;c.beginPath();c.moveTo(x,y+k*.95);c.bezierCurveTo(x-k*1.3,y+k*.05,x-k,y-k*1.15,x,y-k*.42);
  c.bezierCurveTo(x+k,y-k*1.15,x+k*1.3,y+k*.05,x,y+k*.95);c.closePath()}
/* 4-point sparkle centred on (x,y), tips s from the centre (for the comet, pickups and the Bounty only, rule 13) */
function sparkPath(c,x,y,s){c.beginPath();c.moveTo(x,y-s);c.quadraticCurveTo(x,y,x+s,y);c.quadraticCurveTo(x,y,x,y+s);c.quadraticCurveTo(x,y,x-s,y);
  c.quadraticCurveTo(x,y,x,y-s);c.closePath()}

/* ---------- shading ---------- */
/* the one curved highlight stroke (STYLE 3.2 step 8) around the current origin: top-left quarter of radius .62r, alpha a
   (.7 enemies/bosses/bumpers, .9 comet and pickups). The caller clips to the shape first. Never add a second white blob. */
function hiStroke(c,r,a){c.beginPath();c.arc(0,0,.62*r,3.55,4.60);c.lineWidth=Math.max(1.2,.16*r);c.lineCap='round';
  c.strokeStyle='rgba(255,255,255,'+(a==null?.7:a)+')';c.stroke()}
/* the thin top-edge gloss for matte metal (toyBody o.gloss), around the current origin; caller clips */
function tGloss(c,r){c.beginPath();c.arc(0,0,.86*r,3.7,4.5);c.lineWidth=Math.max(1.2,.07*r);c.lineCap='round';c.strokeStyle='rgba(255,255,255,.55)';c.stroke()}
/* tone of a facet whose outward normal points at angle a (rad, screen frame) against the fixed light: 2 lit, 1 mid, 0 dark */
function facetTone(a){const l=Math.cos(a-TLIGHT.a);return l>.35?2:l<-.35?0:1}
/* the baked toy body (STYLE 3.2). path(c) builds the top-face outline (beginPath included) in local units centred on (0,0).
   o = {r, col, hi, base, side, d=3, lw=2, k=.16r, rim, spec=true, gloss=false, ha=.7, fl=FLW, x=0, y=0}.
   The top face lands at (x, y-d/2) and the extrusion below it, so the whole silhouette is centred on (x,y) (rule 3);
   gameplay-exact visuals pass y already compensated. hi/base/side default to toneH(col,.45)/toneS(col,'b')/toneS(col,'s').
   rim defaults to !lowFx() (9.4). spec:false drops the highlight stroke; gloss:true adds the matte-metal top-edge strip.
   fl (default FLW, the sprite hit flash) turns every fill white and skips the lit face, rim and highlights; INK stays. */
function toyBody(c,path,o){
  const r=o.r||10,d=o.d==null?3:o.d,lw=o.lw==null?2:o.lw,k=o.k==null?.16*r:o.k,fl=o.fl===undefined?FLW:!!o.fl,
    col=o.col,hi=o.hi||toneH(col,.45),base=o.base||toneS(col,'b'),side=o.side||toneS(col,'s'),ha=o.ha==null?.7:o.ha,
    rim=o.rim===undefined?!lowFx():!!o.rim,F=v=>fl?'#ffffff':K(v);
  c.save();c.translate(o.x||0,(o.y||0)-d/2);c.lineJoin=c.lineCap='round';c.setLineDash([]);
  /* 2: silhouette ink, a fat INK stroke at every whole step of the extrusion and at d */
  c.strokeStyle=TC.ink;c.lineWidth=2*lw;
  const fd=Math.floor(d);for(let q=0;q<=fd;q++){c.translate(0,q);path(c);c.stroke();c.translate(0,-q)}
  if(d>fd){c.translate(0,d);path(c);c.stroke();c.translate(0,-d)}
  /* 3: side band, copies of the face from d up to .5 */
  if(d>0){c.fillStyle=F(side);for(let q=d;q>=.5;q-=.5){c.translate(0,q);path(c);c.fill();c.translate(0,-q)}}
  /* 4: top face in its dark side colour */
  path(c);c.fillStyle=F(base);c.fill();
  if(!fl){
    /* 5: lit face, the same shape moved up-left and clipped, so a hard dark crescent stays at the bottom-right */
    c.save();path(c);c.clip();c.translate(-k,-1.1*k);path(c);c.translate(k,1.1*k);
    const gr=c.createRadialGradient(-.4*r,-.5*r,0,-.4*r,-.5*r,1.6*r);gr.addColorStop(0,hi);gr.addColorStop(.42,col);gr.addColorStop(1,col);
    c.fillStyle=K(gr);c.fill();
    /* 6: rim light, a faint copy of the outline moved down-right */
    if(rim){c.translate(.1*r,.14*r);path(c);c.translate(-.1*r,-.14*r);c.strokeStyle='rgba(255,255,255,.22)';c.lineWidth=Math.max(1,.12*r);c.stroke()}
    c.restore()}
  /* 7: top outline */
  path(c);c.strokeStyle=TC.ink;c.lineWidth=lw;c.stroke();
  /* 8: the one highlight stroke (or the matte top-edge strip) */
  if(!fl&&(o.spec!==false||o.gloss)){c.save();path(c);c.clip();if(o.spec!==false)hiStroke(c,r,ha);if(o.gloss)tGloss(c,r);c.restore()}
  c.restore()}
/* the live two-tone part (STYLE 3.3) for things redrawn every frame (turning parts, boss pieces): no gradient.
   path(c) builds the part UNROTATED in its own frame; o.rot turns it, while the drop and the lit offset stay screen-aligned.
   The caller's frame must hold no rotation (translate and scale only). o = {col, dark=toneS(col,'b'), side, lw=2, k=1.2,
   drop=0, rot=0, fl=FLW}. With drop, an INK copy (2*lw) drops straight down by drop units, filled with side when given. */
function toyFlat(c,path,o){
  const lw=o.lw==null?2:o.lw,k=o.k==null?1.2:o.k,rot=o.rot||0,fl=o.fl===undefined?FLW:!!o.fl,col=o.col,dark=o.dark||toneS(col,'b');
  c.save();c.lineJoin=c.lineCap='round';c.setLineDash([]);
  if(o.drop){c.save();c.translate(0,o.drop);c.rotate(rot);path(c);c.strokeStyle=TC.ink;c.lineWidth=2*lw;c.stroke();
    if(o.side){c.fillStyle=fl?'#ffffff':K(o.side);c.fill()}c.restore()}
  c.save();c.rotate(rot);path(c);c.fillStyle=fl?'#ffffff':K(dark);c.fill();c.clip();c.rotate(-rot);c.translate(-k,-1.2*k);c.rotate(rot);path(c);
  c.fillStyle=fl?'#ffffff':K(col);c.fill();c.restore();
  c.save();c.rotate(rot);path(c);c.strokeStyle=TC.ink;c.lineWidth=lw;c.stroke();c.restore();
  c.restore()}
/* the toy ball (STYLE 5.4): comet, title comets, drag knobs, moons, Mortar shells. Drawn live around (0,0) of the current
   frame; callers normally stamp it from ballCell(). o = {ball, side, deep, hi='#ffffff', lw=2.8, band=2.5, ha=.9, fl=false} */
function toyBall(c,r,o){
  const lw=o.lw==null?2.8:o.lw,band=o.band==null?2.5:o.band,hi=o.hi||'#ffffff',ha=o.ha==null?.9:o.ha,fl=!!o.fl,F=v=>fl?'#ffffff':v,k=.16*r;
  c.save();c.lineJoin=c.lineCap='round';c.setLineDash([]);
  c.beginPath();c.arc(0,0,r+lw/2,0,TAU);c.fillStyle=TC.ink;c.fill();
  c.beginPath();c.arc(0,0,r,0,TAU);c.fillStyle=F(o.side);c.fill();
  if(!fl){c.save();c.clip();c.beginPath();c.arc(-k,-1.1*k,r,0,TAU);
    const gr=c.createRadialGradient(-.4*r,-.5*r,0,-.4*r,-.5*r,1.6*r);gr.addColorStop(0,hi);gr.addColorStop(.42,o.ball);gr.addColorStop(1,o.ball);
    c.fillStyle=gr;c.fill();c.restore();
    c.beginPath();c.arc(0,0,.69*r,.1,1.7);c.strokeStyle=o.side;c.lineWidth=2;c.stroke()}
  if(band>0){c.beginPath();c.arc(0,0,r-band/2,0,TAU);c.strokeStyle=F(o.deep);c.lineWidth=band;c.stroke()}
  if(!fl){c.save();c.beginPath();c.arc(0,0,r,0,TAU);c.clip();hiStroke(c,r,ha);c.restore()}
  c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=TC.ink;c.lineWidth=lw;c.stroke();
  c.restore()}
/* toy-atlas cell of toyBall baked at TREF (24 u). o is the toyBall options plus r = the radius its lw/band are meant for
   (default 14, the comet); lw and band are scaled by TREF/r. Stamp: tStamp(ballCell(o), x, y, rr/TREF) for radius rr.
   At most 32 ball looks live at once; a 33rd flushes the toy atlas (quantize continuous colours before calling). */
const TBALL=new Set();
function ballCell(o){const r0=o.r||14,s=TREF/r0,lw=(o.lw==null?2.8:o.lw)*s,band=(o.band==null?2.5:o.band)*s,
    key='ball'+o.ball+o.deep+o.band+'|'+o.side+(o.hi||'')+'|'+(o.ha==null?'':o.ha)+'|'+lw.toFixed(2)+'|'+(o.fl?1:0);
  if(!TBALL.has(key)){if(TBALL.size>=(v2('smooth')?80:32))tFlush();TBALL.add(key)}
  const e=2*(TREF+lw/2+1);
  return tSpr(key,e,e,c=>toyBall(c,TREF,{ball:o.ball,side:o.side,deep:o.deep,hi:o.hi,ha:o.ha,fl:o.fl,lw,band}))}

/* ---------- live strokes and zones ---------- */
/* strokes the current path twice: INK at lw+2.4 (alpha .6a), then col at lw (alpha a); the current dash applies to both;
   alphas multiply the current globalAlpha, which is restored */
function inkStroke(c,lw,col,a){if(a==null)a=1;const ga=c.globalAlpha;c.globalAlpha=ga*.6*a;c.strokeStyle=TC.ink;c.lineWidth=lw+2.4;c.stroke();
  c.globalAlpha=ga*a;c.strokeStyle=col;c.lineWidth=lw;c.stroke();c.globalAlpha=ga}
/* the always-on ring under the player's comet (STYLE 5.4): ellipse at (x, y+12s), radii 30s x 15s, INK lw 7 at .6a then col
   lw 4 at .8a; a = 1 fast, .6 slow. B calls it from drawShadows so B and C cannot disagree. */
function allyRing(c,x,y,s,col,a){if(a==null)a=1;c.save();c.setLineDash([]);c.beginPath();c.ellipse(x,y+12*s,Math.max(.1,30*s),Math.max(.1,15*s),0,0,TAU);
  const ga=c.globalAlpha;c.globalAlpha=ga*.6*a;c.strokeStyle=TC.ink;c.lineWidth=7;c.stroke();c.globalAlpha=ga*.8*a;c.strokeStyle=col;c.lineWidth=4;c.stroke();c.restore()}
/* the telegraph zone (STYLE 4.4): "do not be slow here". Hatch disc r, its growing part r*p (p 0..1) with the stripes shifted
   half a period, INK under-ring, red ring, white inner dash [7,5]. a = alpha (default 1). 5 path ops, no gradient.
   lowFx: the growing part is skipped. Leaves no dash, alpha or transform behind. */
function tele(c,x,y,r,p,a){if(a==null)a=1;const pat=tPat('hatch');c.save();c.setLineDash([]);c.lineCap='butt';const ga=c.globalAlpha;
  c.globalAlpha=ga*.45*a;c.fillStyle=pat||hexA(TC.red,.5);c.beginPath();c.arc(x,y,Math.max(.1,r),0,TAU);c.fill();
  if(p>0&&!lowFx()){c.translate(3,0);c.beginPath();c.arc(x-3,y,Math.max(.1,r*Math.min(1,p)),0,TAU);c.fill();c.translate(-3,0)}
  c.globalAlpha=ga*.6*a;c.strokeStyle=TC.ink;c.lineWidth=5;c.beginPath();c.arc(x,y+1.5,Math.max(.1,r),0,TAU);c.stroke();
  c.globalAlpha=ga*a;c.strokeStyle=TC.tele;c.lineWidth=3.4;c.beginPath();c.arc(x,y,Math.max(.1,r),0,TAU);c.stroke();
  if(r>7){c.globalAlpha=ga*.75*a;c.strokeStyle='#ffffff';c.lineWidth=1.4;c.setLineDash([7,5]);c.lineDashOffset=-gT*30;c.beginPath();c.arc(x,y,r-6,0,TAU);c.stroke();c.setLineDash([])}
  c.restore()}

/* ---------- caches ---------- */
/* cached CanvasGradient: returns the one stored under key, or stores make(cx). Only unit or fixed-position gradients
   (scale or translate the context to place them); never invalidated. */
const TGR=new Map();
function tGrad(key,make){let g=TGR.get(key);if(!g){g=make(cx);TGR.set(key,g)}return g}
/* cached CanvasPattern. 'hatch' (TPAT): a 6 x 6 u tile with one 45-degree stripe 2.2 u wide in opaque #ff3d4a, painted at
   q = SPZ||SC*DPR px per unit and mapped back with setTransform(scale(1/q)), so it is crisp under the arena transform.
   Rebuilt when q changes and on tFlush. Unknown keys return null. */
let TPAT=null,TPATQ=0;
function tPat(key){if(key!=='hatch')return null;const q=SPZ||SC*DPR;if(TPAT&&TPATQ===q)return TPAT;
  const T=Math.max(2,Math.round(6*q)),cv2=document.createElement('canvas');cv2.width=cv2.height=T;const x=cv2.getContext('2d');
  x.strokeStyle=TC.red;x.lineWidth=2.2*T/6;x.lineCap='butt';x.beginPath();
  for(const s of[0,T,2*T]){x.moveTo(s+T,-T);x.lineTo(-T,s+T)}x.stroke();
  TPAT=cx.createPattern(cv2,'repeat');TPATQ=q;
  if(TPAT&&TPAT.setTransform&&typeof DOMMatrix!=='undefined')TPAT.setTransform(new DOMMatrix().scale(6/T));
  return TPAT}
/* the region's soft contact-shadow blob (STYLE 3.5): 64 x 32 px, radial rgba(sh,1) -> (sh,.75) at .6 -> (sh,0) */
let TBLOB=null,TBLOBI=-1;
function blobBuild(bi){bi=Math.max(0,Math.min(FLOOR.length-1,bi|0));if(!TBLOB){TBLOB=document.createElement('canvas');TBLOB.width=64;TBLOB.height=32}
  const x=TBLOB.getContext('2d'),sh=FLOOR[bi].sh;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,64,32);x.translate(32,16);x.scale(1,.5);
  const gr=x.createRadialGradient(0,0,0,0,0,32);gr.addColorStop(0,'rgba('+sh+',1)');gr.addColorStop(.6,'rgba('+sh+',.75)');gr.addColorStop(1,'rgba('+sh+',0)');
  x.fillStyle=gr;x.fillRect(-32,-32,64,64);x.setTransform(1,0,0,1,0,0);TBLOBI=bi;return TBLOB}
/* stamps the blob as an ellipse of radii rx x ry centred on (x,y) under c's current transform, at alpha a (default .38,
   multiplied with the current globalAlpha, which is restored). Follows the current region (R.biome, 0 on the title). */
function shadowAt(c,x,y,rx,ry,a){const bi=Math.max(0,(typeof R!=='undefined'&&R&&R.biome)|0);if(!TBLOB||TBLOBI!==bi)blobBuild(bi);
  const ga=c.globalAlpha;c.globalAlpha=ga*(a==null?.38:a);c.drawImage(TBLOB,x-rx,y-ry,2*rx,2*ry);c.globalAlpha=ga}
/* the toy atlas (STYLE 9.1): shelf-packed 1024 px pages with a 1 px gutter, at most 8 (a cell too big for a page gets a canvas
   of its own; small pages keep the images one frame samples under Chrome's ~32 MB mid-frame flush); a cell that needs a 9th page flushes
   everything first (tFlush, TGEN++). Cells are drawn at q = SPZ||SC*DPR px per unit; a change of q flushes too. */
const TATS=1024,TAT={pg:[],m:new Map(),q:0,x:0,y:0,h:0,c:null};let TGEN=1;
function tFlush(){for(const p of TAT.pg)p.width=p.height=0;TAT.pg.length=0;TAT.m.clear();TAT.c=null;TAT.x=TAT.y=TAT.h=0;TPAT=null;TPATQ=0;TBALL.clear();TGEN++}
function tCell(pw,ph){if(pw>TATS||ph>TATS){if(TAT.pg.length>=8)tFlush();const p=document.createElement('canvas');p.width=pw;p.height=ph;TAT.pg.push(p);return{c:p,x:1,y:1,w:pw-2,h:ph-2,ox:0,oy:0,aw:0,ah:0,g:0}}
  if(TAT.c&&TAT.x+pw>TATS){TAT.x=0;TAT.y+=TAT.h;TAT.h=0}
  if(!TAT.c||TAT.y+ph>TATS){if(TAT.pg.length>=8)tFlush();const p=document.createElement('canvas');p.width=p.height=TATS;TAT.pg.push(p);TAT.c=p;TAT.x=TAT.y=TAT.h=0}
  const s={c:TAT.c,x:TAT.x+1,y:TAT.y+1,w:pw-2,h:ph-2,ox:0,oy:0,aw:0,ah:0,g:0};TAT.x+=pw;TAT.h=Math.max(TAT.h,ph);return s}
/* a toy-atlas cell holding a w x h unit drawing centred on (0,0): draw(c) paints in units (lineJoin/lineCap round, INK stroke,
   alpha 1 preset). Baked once per key; returns {c,x,y,w,h,ox,oy,aw,ah,g}. Never keep a cell across frames: call tSpr each
   time (a Map lookup). Flash variants: bake under their own key and pass fl:true to toyBody/toyFlat/toyBall inside draw. */
function tSpr(key,w,h,draw){const q=SPZ||SC*DPR;if(q!==TAT.q){if(TAT.q)tFlush();TAT.q=q}
  let s=TAT.m.get(key);if(s)return s;
  s=tCell(Math.ceil(w*q)+2,Math.ceil(h*q)+2);s.g=TGEN;s.aw=s.w/q;s.ah=s.h/q;s.ox=-s.aw/2;s.oy=-s.ah/2;
  const c=s.c.getContext('2d');c.save();c.setTransform(1,0,0,1,0,0);c.beginPath();c.rect(s.x,s.y,s.w,s.h);c.clip();
  c.setTransform(q,0,0,q,s.x+s.w/2,s.y+s.h/2);c.globalAlpha=1;c.lineJoin=c.lineCap='round';c.strokeStyle=TC.ink;draw(c);c.restore();
  TAT.m.set(key,s);return s}
/* stamps a cell centred on (x,y) under cx's current transform, scaled sx, sy (default 1, sy defaults to sx);
   draws nothing for a stale cell (baked before the last flush) */
function tStamp(s,x,y,sx,sy){if(!s||s.g!==TGEN)return;if(sx==null)sx=1;if(sy==null)sy=sx;
  cx.drawImage(s.c,s.x,s.y,s.w,s.h,x+s.ox*sx,y+s.oy*sy,s.aw*sx,s.ah*sy)}
