'use strict';
/* Flickstorm 2.0q "Every hit pays out" (PLAN-2.0 7e, P7 parts a and b; flag `marks`). Drawing only.
   a. The table remembers: during a wave the fight leaves marks baked into one floor layer under everything (the first
      WORLD_LAYERS entry, before the drift dust and the hazards): a few flecks in the family's own body colour where a toy
      breaks ('kill'), pale scuffs on the floor along a wall where the comet banks at speed (new WHIT entries), and a little
      fort dust where a fort block breaks or a tower lands (a block leaving BLK, a FALL entry turning f.hit). The marks are
      opaque shapes in a small offscreen canvas (at most 1.5 px per arena unit, never a full-screen device-pixel cache) drawn
      with one drawImage of the marked box at alpha MK_A (<= .35), so overlaps never stack past it; at most MK_CAP 120 marks
      (the oldest 20 dropped at once, then one rebake). Red-hued family colours turn raspberry or clay (red is only for hurt),
      no rings or lines (those are the telegraphs). At the wave clear the layer fades out over MK_FADE 350 ms of real time;
      the clear is never held. None on lowFx, none in the Daily Rift (v2r), nothing collected while the layer fades.
   b. Spent goes dark: resting rubble (wreck.js DEB chunks on the floor, drawn by drawBlocks: they can no longer BONK, which
      needs d.z > CH_BZ) draws from its own cells at 55% value and 60% saturation with a thinner outline; flying chunks keep
      full colour (drawDebris). drawBlocks is wrapped: the blocks are warmed as before, then chunkC is swapped for the spent
      cells only while drawBlocks runs (it draws nothing else with chunkC).
   Rules: no rnd(), rr() or Math.random: shapes come from mulberry seeded by a hash of the mark. The hooks only push small
   objects into MK (no game state, no timing); the canvas is drawn only in the layer (mkAdd may clear it on a cap overflow); a throw in the layer turns marks off for the session, so the world layers after it keep drawing; the spent cells are warmed with the live ones in blkWarm. Flag off: the layer returns at
   once and drawBlocks is the original, so frames are pixel-identical to 2.0.6. Hooks: kill, update, cleared, waveStart,
   arena, reset (bus); WORLD_LAYERS (render.js); drawBlocks / chunkC (wreck.js globals). */

const MK_CAP=120,MK_DROP=20,MK_A=.34,MK_FADE=.35,MK_Q=1.5;
const MK={L:[],fade:-1,shut:0,c:null,q:0,box:null,seq:0,blk:[],wh:new WeakSet(),fl:new WeakSet(),bd:new WeakSet(),col:new Map()};
const mkOn=()=>!MK.off&&v2r('marks')&&!lowFx();
function mkClear(){MK.L.length=0;MK.fade=-1;MK.box=null;if(MK.c){const c=MK.c.getContext('2d');if(c){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,MK.c.width,MK.c.height)}}}
/* hex -> [h(deg), s, l] and back */
function mkHsl(hex){const n=parseInt(hex.slice(1,7),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
  let h=0;if(d){h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,d?d/(1-Math.abs(2*l-1)):0,l]}
function mkHex(h,s,l){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2,i=Math.floor(h/60)%6,
  v=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][i];return '#'+v.map(t=>('0'+Math.round(Math.min(1,Math.max(0,t+m))*255).toString(16)).slice(-2)).join('')}
/* a family colour as a floor mark: settled a little deeper; red hues move to raspberry (from 340) or clay (under 18) */
function mkFam(hex){if(typeof hex!=='string'||hex[0]!=='#'||hex.length<7)hex='#9b5cff';let v=MK.col.get(hex);if(v)return v;
  let[h,s,l]=mkHsl(hex);if(s>.3&&(h>=340||h<18)){if(h>=340){h=328;s=Math.min(s,.62)}else{h=24;s=Math.min(s,.42);l*=.82}}
  v=mkHex(h,s,Math.min(.62,l*.88));MK.col.set(hex,v);return v}
const mkLand=()=>Math.max(0,(R&&R.biome)|0)%4;
/* pale scuff per land: a light rub, on the pale Frozen floor a steel-blue one */
const MK_SCUFF=['#f6ffe6','#4f8fc4','#fffaf0','#fff4fb'];
function mkAdd(k,x,y,col,sz,side){
  if(MK.fade>=0||MK.shut||state!=='play')return;
  x=Math.max(4,Math.min(AW-4,x));y=Math.max(4,Math.min(AH-4,y));
  MK.L.push({k,x,y,col,sz:sz||1,side:side|0,s:(Math.imul(Math.round(x*8),73856093)^Math.imul(Math.round(y*8),19349663)^Math.imul(++MK.seq,83492791))|0,b:0});
  if(MK.L.length>MK_CAP){MK.L.splice(0,MK.L.length-(MK_CAP-MK_DROP));MK.box=null;for(const m of MK.L)m.b=0;if(MK.c){const c=MK.c.getContext('2d');if(c){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,MK.c.width,MK.c.height)}}}}
/* the dust colour of a block palette: between its top and side, never the Ember seam amber */
function mkDust(pk){const P=BLKPAL[pk]||BLKPAL.def,a=mkHsl(P.top),b=mkHsl(P.side);return mkHex((a[0]+b[0])/2,Math.min(.5,(a[1]+b[1])/2),Math.min(.6,(a[2]+b[2])/2))}

/* ---------- collecting (hooks: read only) ---------- */
FSH.on('kill',e=>{if(!e||!mkOn())return;mkAdd(0,e.x,e.y,mkFam(e.col),e.boss?2.2:Math.max(.8,Math.min(1.6,(e.r||12)/12)))});
FSH.on('update',()=>{
  if(!mkOn()||MK.fade>=0||MK.shut||state!=='play')return;
  for(const w of WHIT){if(MK.wh.has(w))continue;MK.wh.add(w);
    const v=w.side<3,q=w.side===1||w.side===3?7:(v?AW:AH)-7;mkAdd(1,v?q:w.p,v?w.p:q,MK_SCUFF[mkLand()],1,w.side)}
  for(const b of MK.blk)if((b.dead||b.fall)&&!MK.bd.has(b)){MK.bd.add(b);if(!b.od)mkAdd(2,b.x,b.y,mkDust(b.pk),b.k==='slab'?1.4:1)}
  MK.blk.length=0;for(const b of BLK)if(!b.dead&&!b.fall)MK.blk.push(b);
  if(typeof FALL!=='undefined')for(const f of FALL)if(f.hit&&!MK.fl.has(f)){MK.fl.add(f);const col=mkDust(f.pk),L=(typeof TP_LEN!=='undefined'?TP_LEN-TP_W:80);
    for(let i=0;i<3;i++){const t=(i+.5)/3;mkAdd(2,f.x+(f.ux||0)*L*t,f.y+(f.uy||0)*L*t,col,.9)}}});
FSH.on('cleared',()=>{MK.shut=1;if(MK.L.length&&MK.fade<0)MK.fade=0});
const mkReset=()=>{mkClear();MK.shut=0;MK.blk.length=0};
FSH.on('waveStart',mkReset);FSH.on('arena',mkReset);FSH.on('reset',mkReset);

/* ---------- baking ---------- */
function mkBake(c,m){const rn=mulberry(m.s),sz=m.sz;c.fillStyle=c.strokeStyle=m.col;
  if(m.k===0){/* flecks: 4-6 small chips around the break, the larger ones nearer the centre */
    const n=5+Math.floor(rn()*3)+(sz>1.5?2:0),R0=10*sz;
    for(let i=0;i<n;i++){const a=rn()*TAU,d=R0*(.25+.75*rn()),x=m.x+Math.cos(a)*d,y=m.y+Math.sin(a)*d,s=(2.2+2.2*rn())*(1.15-.5*d/R0)*Math.min(sz,1.6),r=rn()*TAU,k=rn()<.5?3:4;
      c.beginPath();for(let j=0;j<k;j++){const q=r+j*TAU/k+(rn()-.5)*.6,rr0=s*(.7+.5*rn());j?c.lineTo(x+Math.cos(q)*rr0,y+Math.sin(q)*rr0):c.moveTo(x+Math.cos(q)*rr0,y+Math.sin(q)*rr0)}c.closePath();c.fill()}
  }else if(m.k===1){/* scuffs: 2-3 short rubs along the wall, a little apart */
    const v=m.side<3,n=3;c.lineCap='round';
    for(let i=0;i<n;i++){const L=(16+rn()*14)*(i===1?1:.7),o=(i-(n-1)/2)*4.2+(rn()-.5)*1.5,p=(rn()-.5)*10,t=(rn()-.5)*.22;c.lineWidth=2.2+rn()*1.2;c.beginPath();
      if(v){const x=m.x+o*(m.side===1?1:-1);c.moveTo(x-t*L/2,m.y+p-L/2);c.lineTo(x+t*L/2,m.y+p+L/2)}else{const y=m.y+o*(m.side===3?1:-1);c.moveTo(m.x+p-L/2,y-t*L/2);c.lineTo(m.x+p+L/2,y+t*L/2)}c.stroke()}
  }else{/* fort dust: a loose scatter of soft dots */
    const n=7+Math.floor(rn()*4),R0=16*sz;
    for(let i=0;i<n;i++){const a=rn()*TAU,d=R0*Math.sqrt(rn()),r=(1.8+2*rn())*(1.1-.5*d/R0);c.beginPath();c.arc(m.x+Math.cos(a)*d,m.y+Math.sin(a)*d,r,0,TAU);c.fill()}}
  m.b=1;const e=m.k===1?24:m.k===0?12*sz+6:17*sz+6,B=MK.box;
  if(!B)MK.box=[m.x-e,m.y-e,m.x+e,m.y+e];else{B[0]=Math.min(B[0],m.x-e);B[1]=Math.min(B[1],m.y-e);B[2]=Math.max(B[2],m.x+e);B[3]=Math.max(B[3],m.y+e)}}
/* the layer: bake new marks, then one drawImage of the marked box (arena units, under the world transform and zoom) */
function mkDraw(rdt){try{mkDraw0(rdt)}catch(e){cx.globalAlpha=1;MK.off=1;MK.L.length=0;MK.box=null;MK.c=null}}
function mkDraw0(rdt){
  if(!MK.L.length)return;
  if(!mkOn()){mkClear();return}
  let a=MK_A;
  if(MK.fade>=0){MK.fade+=rdt||0;if(MK.fade>=MK_FADE){mkClear();return}a=MK_A*(1-MK.fade/MK_FADE)}
  const q=Math.min(MK_Q,SC*DPR);
  if(!MK.c||MK.q!==q){MK.c=MK.c||document.createElement('canvas');MK.q=q;MK.c.width=Math.ceil(AW*q);MK.c.height=Math.ceil(AH*q);MK.box=null;for(const m of MK.L)m.b=0}
  let nb=0;for(const m of MK.L)if(!m.b){nb=1;break}
  if(nb){const c=MK.c.getContext('2d');if(!c)throw 0;c.setTransform(q,0,0,q,0,0);c.save();c.beginPath();c.rect(0,0,AW,AH);c.clip();for(const m of MK.L)if(!m.b)mkBake(c,m);c.restore()}
  const B=MK.box;if(!B)return;
  const x0=Math.max(0,Math.floor(B[0])),y0=Math.max(0,Math.floor(B[1])),x1=Math.min(AW,Math.ceil(B[2])),y1=Math.min(AH,Math.ceil(B[3]));if(x1<=x0||y1<=y0)return;
  cx.globalAlpha=a;cx.drawImage(MK.c,x0*q,y0*q,(x1-x0)*q,(y1-y0)*q,x0,y0,x1-x0,y1-y0);cx.globalAlpha=1}
WORLD_LAYERS.unshift(['marks',mkDraw]);

/* ---------- b. spent goes dark ---------- */
const MK_SV=.6,MK_VV=.55;
/* a colour at 60% saturation and 55% value (HSV) */
function mkSpentCol(hex){const k='s'+hex;let v=MK.col.get(k);if(v)return v;const n=parseInt(hex.slice(1,7),16),r=(n>>16&255),g=(n>>8&255),b=(n&255),mx=Math.max(r,g,b);
  const f=t=>Math.round((mx-(mx-t)*MK_SV)*MK_VV);v='#'+[r,g,b].map(t=>('0'+f(t).toString(16)).slice(-2)).join('');MK.col.set(k,v);return v}
function mkSpentCell(pk,s,f){const lo=lowFx();return tSpr('wkcS|'+pk+'|'+s+'|'+f+(lo?'l':''),20,22,c=>{const P=BLKPAL[pk]||BLKPAL.def,a=f*TAU/16,pts=CHS[s];
  toyBody(c,q=>polyAt(q,0,0,CH_U,a,pts),{r:CH_U*.62,col:mkSpentCol(P.top),side:mkSpentCol(P.side),lw:1.2,d:2.2,rim:false,ha:.3,fl:false,y:1.1})})}
const MKC=new Map();let MKCQ=0;
function mkSpentC(pk,s,f){const q=SPZ||SC*DPR,m=lowFx()?1:0;if(q!==MKCQ){MKCQ=q;MKC.clear()}let a=MKC.get(pk);if(!a){a=[[],[]];MKC.set(pk,a)}
  const A=a[m],i=s*16+f;let c=A[i];if(!c||c.g!==TGEN)c=A[i]=mkSpentCell(pk,s,f);return c}
(function(){if(typeof drawBlocks!=='function'||typeof chunkC!=='function'||typeof blkWarm!=='function')return;const D0=drawBlocks,C0=chunkC,W0=blkWarm,MKW=new Set();
  blkWarm=function(b){const r=W0(b);try{if(v2r('marks')){const key=b.pk+(lowFx()?'l':'')+'|'+TGEN+'|'+(SPZ||SC*DPR);if(!MKW.has(key)){MKW.add(key);for(let s=0;s<CHS.length;s++)for(let f=0;f<16;f++)mkSpentC(b.pk,s,f)}}}catch(e){}return r};
  drawBlocks=function(){if(!v2r('marks')||!DEB.length)return D0();
    for(const b of BLK)if(!b.wm&&!b.dead)blkWarm(b);/* warmed with the live cells, as before */
    chunkC=mkSpentC;try{return D0()}finally{chunkC=C0}}})();
