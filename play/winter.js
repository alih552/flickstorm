'use strict';
/* Flickstorm "Winter table" (BACKLOG G1; flag winter). Drawing only, date-gated.
   When: 21 December to 6 January inclusive by the device's LOCAL date (winDay); off on 7 January, back next December. A ?test
   page on a dev host or file: (V2T, the same pages that honour v2off) may fake the date with &wdate=YYYY-MM-DD.
   Setting: G.set.wlights (core.js defG, default 1). Its Settings row "Winter lights" (winRow, called from ui.js openSettings)
   shows only inside the window. Off, or outside the window: nothing here draws and frames are what master draws.
   What it draws:
   a. A string of small warm lights on the arena's outer frame: a thin wire waving along the top faces of the four walls with a
      bulb every ~25 u (warm white and soft peach only, never gold-pickup gold, red, the orange danger tells or the comet's
      cyan). The wire and the bulbs are baked into the wall pieces (wallC / wallV) by a wallPaint wrapper, each piece only with
      the bulbs inside it and the halos from one cached sprite, so the string costs nothing a frame and little at a rebake. The
      twinkle is a few soft glow stamps a frame (one small baked sprite per colour, drawn only for bulbs near the top of their
      own slow gT wave, about a quarter of them) right after the walls (a drawBorder wrapper), clipped to outside the play
      field; none on lowFx (the baked bulbs stay).
   b. A thin snow cap on the far edge of the top face of every standing toy block (brick, slab, tower, ice, basalt; crystal panes
      are thin glass and keep none), baked into the block's toy-atlas cell: blkCell bakes a '|sn' variant while it is on (a tSpr
      swap with try/finally, as marks.js swaps chunkC), blkCellC drops a cached cell when the state changes and clears b.wm, so
      blkWarm pre-bakes the cracked cells of the new look in the same frame (no lazy bake at the first crack). Cracks are drawn
      again over the snow, so a cracked block reads as before.
   Never: a rule, number, hitbox or timing change; anything inside the play field but the caps on blocks; random draws (shapes
   come from fixed tables and the bulb index through a hash; the twinkle from gT); text other than the one setting label.
   Hooks: wallPaint and drawBorder (render.js: the bake, the glows and a rebake when the state changes), blkCell / blkCellC
   (wreck.js) globals; no bus hook; wrapped once at DOMContentLoaded and only when the flag is on, so with ?v2off=winter nothing is wrapped. */

const WT={t:-1e9,d:0,bk:0,B:[],lk:'',wS:0,spr:null,q:0,halo:null,hq:0,inst:0};
/* inside the window: 21 Dec .. 6 Jan, local calendar date */
function winDay(dt){const m=dt.getMonth(),d=dt.getDate();return(m===11&&d>=21)||(m===0&&d<=6)}
const WDATE=(()=>{if(!V2T)return null;const m=location.search.match(/[?&]wdate=(\d{4})-(\d{1,2})-(\d{1,2})(?![\d])/);return m?[+m[1],+m[2]-1,+m[3]]:null})();
function winNow(){return WDATE?new Date(WDATE[0],WDATE[1],WDATE[2],12):new Date()}
/* the date is read again at most every 20 s (a session left open past midnight on 6 January switches off on its own) */
function winWin(){const n=performance.now();if(n-WT.t>20000||n<WT.t){WT.t=n;WT.d=winDay(winNow())?1:0}return WT.d}
function winOn(){return v2('winter')&&winWin()===1&&G.set.wlights!==0}
/* the Settings row (ui.js): only inside the window and with the flag on */
function winRow(seg,oo){return v2('winter')&&winWin()===1?`<div class="setrow">${T('Winter lights')} ${seg('wlights',oo)}</div>`:''}

/* ---------- a. lights ---------- */
/* bulb colours: warm white (0) and soft peach (1) only (away from the pickup gold, the red, the orange danger-tell rings and the
   comet's cyan). Walls: on the light ones (Night Shallows tan, Frozen Rift snow, Void Garden lavender) a dark ring would read as
   a rivet or a hole, so the bulb edge is a warm brown at lower alpha and the halo stronger; on the dark Ember walls INK */
const WL_COL=['#fff2d8','#ffd2a0'],WL_GLO=['255,226,170','255,196,136'],WL_GR=8,WL_DARK=[0,0,1,0];
/* a fixed hash of an integer to [0,1) */
const winH=i=>((Math.imul(i+1,2654435761)^Math.imul(i+7,40503))>>>0)/4294967296;
/* the bulbs (arena units): bulb centres on the top wall's top face (y -11..-4), the bottom wall's top face (AH..AH+7) and the
   side walls' top faces when they are at least 4.5 u wide; every bulb hangs straight down the screen from its socket on the
   wire (the light never turns); s side, c colour, p phase, w speed, r radius. Bulbs are a quarter larger where an arena unit is
   under 1.6 device px (a desktop window at 1x), so they still read as bulbs */
const WL_Y0=-7.1,WL_Y1=AH+4.1;
function winLay(wS,q){const key=wS+'|'+(q<1.6?1:0);if(WT.lk===key)return WT.B;WT.lk=key;const B=[],nx=16,ny=28,z=q<1.6?1.25:1,r0=2.3*z,rs=Math.min(2.3*z,wS*.34);let i=0;
  const add=(x,y,s,r)=>{B.push({x,y,s,r,c:i%2,p:winH(i)*TAU,w:.42+.3*winH(i+101)});i++};
  for(let j=0;j<nx;j++)add((j+.5)*AW/nx,WL_Y0,0,r0);
  if(wS>=4.5)for(let j=0;j<ny;j++)add(AW+wS/2,(j+.5)*AH/ny,3,rs);
  for(let j=nx-1;j>=0;j--)add((j+.5)*AW/nx,WL_Y1,1,r0);
  if(wS>=4.5)for(let j=ny-1;j>=0;j--)add(-wS/2,(j+.5)*AH/ny,2,rs);
  return WT.B=B}
/* the socket point of a bulb (where it hangs on the wire) */
const winSock=b=>b.y-b.r*1.15;
/* the wire of one side through its sockets, drooping a little between them (toward the front, or outward on the sides) */
function winWire(c,L,s,a,x0,y0,x1,y1){if(!L.length)return;const v=s>=2,o=s===2?-a:a;c.moveTo(x0,y0);let px=x0,py=y0;
  for(let k=0;k<=L.length;k++){const b=L[k],nx=b?b.x:x1,ny=b?winSock(b):y1,mx=(px+nx)/2+(v?o:0),my=(py+ny)/2+(v?0:a);c.quadraticCurveTo(mx,my,nx,ny);px=nx;py=ny}}
/* a soft round sprite per colour at q px per unit: the baked halo (soft) or the twinkle glow (a warm core and a halo) */
function winSprite(q,glow){const n=Math.max(4,Math.ceil(2*WL_GR*q));return WL_GLO.map(rgb=>{const C=document.createElement('canvas');C.width=C.height=n;const c=C.getContext('2d',glow?undefined:{willReadFrequently:true}),h=n/2,g=c.createRadialGradient(h,h,0,h,h,h);
  if(glow){g.addColorStop(0,'rgba(255,250,236,.95)');g.addColorStop(.16,'rgba('+rgb+',.62)');g.addColorStop(.42,'rgba('+rgb+',.2)')}else{g.addColorStop(0,'rgba('+rgb+',1)');g.addColorStop(.3,'rgba('+rgb+',.45)')}
  g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(0,0,n,n);return C})}
function winHalo(q){if(!WT.halo||WT.hq!==q){WT.hq=q;WT.halo=winSprite(q,0)}return WT.halo}
/* baked into one wall piece (called by the wallPaint wrapper, arena units, inside the piece's clip): only the bulbs and wire
   sides that fall inside this piece's canvas (wallPaint runs once per piece: top band, bottom band, left and right columns) */
function winBake(c,wS,li){const m=c.getTransform(),q=m.a,B=winLay(wS,q);WT.wS=wS;
  const x0=-m.e/q-WL_GR,x1=(c.canvas.width-m.e)/q+WL_GR,y0=-m.f/q-WL_GR,y1=(c.canvas.height-m.f)/q+WL_GR,L=B.filter(b=>b.x>x0&&b.x<x1&&b.y>y0&&b.y<y1);if(!L.length)return;
  const dark=WL_DARK[li]===1,H=winHalo(q);
  /* this piece's part outside the field is one rectangle (top band y<0, bottom band y>AH, left column x<0, right x>AW): a plain
     rectangle clip (an even-odd clip costs a mask raster per piece) */
  const vx0=-m.e/q,vx1=(c.canvas.width-m.e)/q,vy0=-m.f/q,vy1=(c.canvas.height-m.f)/q,BIG=99;
  c.save();c.beginPath();if(vy1<AH/2)c.rect(-wS-BIG,-BIG,AW+2*wS+2*BIG,BIG);else if(vy0>AH/2)c.rect(-wS-BIG,AH,AW+2*wS+2*BIG,BIG);else if(vx1<AW/2)c.rect(-wS-BIG,0,wS+BIG,AH);else c.rect(AW,0,wS+BIG,AH);c.clip();
  c.lineJoin=c.lineCap='round';c.setLineDash([]);
  /* a warm halo under every bulb (it reads as a light even when it is not twinkling): one cached sprite, stronger on light walls */
  c.globalAlpha=dark?.5:.75;for(const b of L){const R0=b.r*2.8;c.drawImage(H[b.c],b.x-R0,b.y-R0,2*R0,2*R0)}c.globalAlpha=1;
  /* the wire: 1.2 u (the thinnest line the toy look allows), a little see-through so it sits on the wall */
  const r0=B[0].r,yt=WL_Y0-r0*1.15,yb=WL_Y1-r0*1.15,a=Math.min(1.1,wS*.12),in2=x=>x>x0&&x<x1;c.beginPath();
  if(y0<yt&&y1>yt)winWire(c,L.filter(b=>b.s===0),0,1.5,-wS,yt,AW+wS,yt);
  if(y0<yb&&y1>yb)winWire(c,L.filter(b=>b.s===1),1,1.5,-wS,yb,AW+wS,yb);
  if(wS>=4.5){if(in2(-wS/2))winWire(c,L.filter(b=>b.s===2),2,a,-wS/2,-4,-wS/2,AH+2);if(in2(AW+wS/2))winWire(c,L.filter(b=>b.s===3),3,a,AW+wS/2,-4,AW+wS/2,AH+2)}
  c.globalAlpha=dark?.6:.5;c.strokeStyle=dark?TC.ink:'#6e4428';c.lineWidth=1.2;c.stroke();c.globalAlpha=1;
  /* the bulbs: a small socket on the wire, a rounded bulb under it with a soft edge, and one highlight dot */
  const edge=dark?TC.ink:'#8a5636';
  for(const b of L){const r=b.r,sy=winSock(b);
    c.fillStyle=edge;c.globalAlpha=dark?.85:.7;c.fillRect(b.x-r*.5,sy-r*.15,r,r*.6);c.globalAlpha=1;
    c.beginPath();c.ellipse(b.x,b.y+r*.1,r*.78,r,0,0,TAU);c.fillStyle=WL_COL[b.c];c.fill();
    c.globalAlpha=dark?.55:.42;c.strokeStyle=edge;c.lineWidth=1.2;c.stroke();c.globalAlpha=1;
    c.beginPath();c.arc(b.x-r*.25,b.y-r*.2,r*.28,0,TAU);c.fillStyle='rgba(255,252,240,.9)';c.fill()}
  c.restore()}
/* the twinkle glow sprites, baked at the arena scale */
function winSpr(){const q=SC*DPR;if(!WT.spr||WT.q!==q){WT.q=q;WT.spr=winSprite(q,1)}return WT.spr}
/* per frame, drawn right after the walls (drawBorder) and before the wall-hit bars, numbers and banners: about a quarter of the
   bulbs glow, each on its own slow wave (period 9-15 s), at most .7 alpha, clipped outside the field; no clip when none glows */
const WL_LIT=[];
function winGlow(){const B=WT.B,wS=WT.wS;WL_LIT.length=0;
  for(const b of B){const s=Math.sin(gT*b.w+b.p);if(s>=.7)WL_LIT.push(b,(s-.7)/.3)}
  if(!WL_LIT.length)return;const S=winSpr();
  cx.save();
  try{cx.beginPath();cx.rect(-wS-WL_GR-2,-11-WL_GR-2,AW+2*wS+2*WL_GR+4,AH+25+2*WL_GR+4);cx.rect(0,0,AW,AH);cx.clip('evenodd');
    for(let i=0;i<WL_LIT.length;i+=2){const b=WL_LIT[i],R0=WL_GR*(b.r/2.5);cx.globalAlpha=.7*WL_LIT[i+1];cx.drawImage(S[b.c],b.x-R0,b.y-R0,2*R0,2*R0)}}
  finally{cx.restore();cx.globalAlpha=1}}

/* ---------- b. snow caps ---------- */
/* per kind: the top face's half height H (its far edge sits at y = -H) and half width; the cap is ~30-40% of the face deep */
const WSN={brick:[13,13],slab:[12,26],ice:[15,15],basalt:[13.7,14],tower:[14.6,15]};
function winSnow(c,b){const k=b.k,S0=WSN[k];if(!S0)return;const K0=BLKK[k],[H,hw]=S0,path=blkPath(k,b.ai|0),cr=b.crack|0,
    dep=Math.max(4.6,H*.42),n=Math.max(3,Math.round(2*hw/8)),seed=k.length*7+n;
  /* the cap's lower edge: n soft scallops hanging from the far edge, depths from a fixed hash of the kind and the scallop */
  const edge=(c,oy)=>{c.beginPath();c.moveTo(-hw-3,-H-4);c.lineTo(hw+3,-H-4);let px=hw+3,py=-H+dep*.7+oy;c.lineTo(px,py);
    for(let j=n-1;j>=0;j--){const x=-hw+(2*hw)*j/n,y=-H+dep*(.62+.3*winH(seed+j))+oy;c.quadraticCurveTo((px+x)/2,Math.max(py,y)+2.6,x,y);px=x;py=y}
    c.lineTo(-hw-3,py);c.closePath()};
  c.save();path(c);c.clip();c.lineJoin=c.lineCap='round';
  edge(c,1.4);c.fillStyle='#b3c4e0';c.fill();/* the cap's soft blue shade on the face below it */
  edge(c,0);c.fillStyle='#f6faff';c.fill();
  c.restore();
  /* the outline again over the cap's edge, then the cracks (a cracked block must read as before) */
  path(c);c.strokeStyle=TC.ink;c.lineWidth=K0.lw;c.stroke();
  if(cr>0){const sx=k==='tower'?14:K0.w/2,sy=k==='tower'?14:K0.h/2;c.save();path(c);c.clip();c.lineCap=c.lineJoin='round';c.beginPath();
    for(let j=0;j<cr;j++)BCRK[j].forEach((p,i)=>{const x=p[0]*sx,y=p[1]*sy;if(i)c.lineTo(x,y);else c.moveTo(x,y)});c.strokeStyle=TC.ink;c.lineWidth=1.6;c.stroke();c.restore()}}

/* ---------- wrappers (only with the flag on) ---------- */
function winInst(){if(WT.inst||!v2('winter'))return;WT.inst=1;
  if(typeof wallPaint==='function'){const P0=wallPaint;wallPaint=function(c,f,wS,bi){P0(c,f,wS,bi);const on=winOn();WT.bk=on?1:0;if(on)winBake(c,wS,FLOOR.indexOf(f));else{WT.B=[];WT.lk=''}}}
  /* the walls, then the glows (under the wall-hit bars, numbers and banners); a state change (toggle, the date) marks the
     background dirty, so render() rebakes it at the start of the next frame (never mid-frame, after the floor is drawn) */
  if(typeof drawBorder==='function'){const D0=drawBorder;drawBorder=function(){D0();const on=winOn()?1:0;if(on!==WT.bk){bgDirty=true;return}/* rebaked at the start of the next frame */
    if(on&&WT.B.length&&!lowFx())try{winGlow()}catch(e){}}}
  if(typeof blkCell==='function'&&typeof blkCellC==='function'&&typeof tSpr==='function'){const B0=blkCell,C0=blkCellC;
    blkCell=function(b){if(!b||!WSN[b.k]||!winOn())return B0(b);const T0=tSpr;tSpr=function(key,w,h,draw){return T0(key+'|sn',w,h,c=>{draw(c);winSnow(c,b)})};try{return B0(b)}finally{tSpr=T0}};
    blkCellC=function(b){const w=winOn()?1:0;if(b.celW!==w){if(b.celW!==undefined)b.wm=0;b.celW=w;b.cel=null}return C0(b)}}
  bgDirty=true}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',winInst);else winInst();
