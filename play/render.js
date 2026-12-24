'use strict';
/* Flickstorm: drawing, in the "Toy" look (flickstorm-art/toy/STYLE.md): every gameplay object is a chunky glossy plastic toy
   seen from above, with a fat INK outline, a side band that drops straight down the screen, a toon-lit top face (light from the
   top-left, it never turns), one curved highlight stroke and a soft contact shadow. The shared palette and helpers (toyBody,
   toyFlat, toyBall, tele, shadowAt, the toy atlas tSpr/tStamp) live in toy.js. Rules: shape first, colour second; red means
   "hurts you"; no creatures, faces or eyes; pure white belongs to the comet, pickups, hit flash and text (ENW elsewhere); lines
   at least 1.2 u; anything that repeats is baked once and stamped; no shadowBlur or ctx.filter; drawing never calls
   Math.random/rnd; canvas text only through otext, btext, stext and gtext; every new effect has a lowFx() path. */
const INK='#1c1433',PAPER='#fffaf0',YEL='#ffcf3f',REDC='#ff3d4a',TEAL='#22d3c5',PAGE='#1846c8';
let bgC=null;const VIG={};const AFL=[];let aflF=-1;

/* ---------- small drawing helpers ---------- */
function rrect(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}
function star(x,y,n,ro,ri2){cx.beginPath();for(let i=0;i<n*2;i++){const r=i%2?ri2:ro,a=i*Math.PI/n-Math.PI/2;cx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}cx.closePath()}
function poly(n,r,rot){cx.beginPath();for(let i=0;i<n;i++){const a=rot+i*TAU/n;cx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}cx.closePath()}
function disc(x,y,r){cx.beginPath();cx.arc(x,y,Math.max(.1,r),0,TAU)}
/* the px size of the current canvas font (the text helpers size their INK stroke from it) */
const FPX=new Map();function fontPx(){const f=cx.font;let v=FPX.get(f);if(v===undefined){const m=/([\d.]+)px/.exec(f);v=m?+m[1]:12;if(FPX.size>600)FPX.clear();FPX.set(f,v)}return v}
/* text with an INK outline (no drop): damage numbers and small labels */
function otext(s,x,y,col,lw){cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=lw||Math.max(3,fontPx()*.22);cx.strokeText(s,x,y);cx.fillStyle=col;cx.fillText(s,x,y)}
/* text with an INK outline lw and a hard INK drop off units straight down (skipped on lowFx) */
function btext(s,x,y,col,lw,off){cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=lw||Math.max(2.4,fontPx()*.2);if(off&&!lowFx()){cx.fillStyle=INK;cx.strokeText(s,x,y+off);cx.fillText(s,x,y+off)}cx.strokeText(s,x,y);cx.fillStyle=col;cx.fillText(s,x,y)}
/* icon with an ink outline */
function icoO(n,x,y,size,col){let p=ICOP[n];if(!p)p=ICOP[n]=new Path2D(ICO[n]||ICO.mystery);const k=size/256;cx.save();cx.translate(x-size/2,y-size/2);cx.scale(k,k);cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=3.2/k;cx.stroke(p);cx.fillStyle=col;cx.fill(p);cx.restore()}
/* screen-edge tint, cached at quarter size (low hearts, long chains) */
function vig(col,r0,r1,a){const sz='|'+W+'x'+H,k=col+r0+r1+sz;let c=VIG[k];if(!c){for(const q in VIG)if(!q.endsWith(sz))delete VIG[q];c=VIG[k]=document.createElement('canvas');c.width=Math.max(8,Math.ceil(W/4));c.height=Math.max(8,Math.ceil(H/4));const x=c.getContext('2d'),w=c.width,h=c.height,g=x.createRadialGradient(w/2,h/2,Math.min(w,h)*r0,w/2,h/2,Math.max(w,h)*r1);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(1,`rgba(${col},1)`);x.fillStyle=g;x.fillRect(0,0,w,h)}const ga=cx.globalAlpha;cx.globalAlpha=ga*a;cx.drawImage(c,0,0,W,H);cx.globalAlpha=ga}
/* a flat disc with one lighter upper-left facet */
function litDisc(x,y,r,col,lit){disc(x,y,r);cx.fillStyle=col;cx.fill();cx.fillStyle=lit||shade(col,.5);lens(x,y,r);cx.fill()}
/* the lit facet: where the disc overlaps a copy of itself shifted up and left (two arcs, no clipping) */
const LENS=(()=>{const ox=-.46,oy=-.54,r2=.95,d=Math.hypot(ox,oy),a=(1-r2*r2+d*d)/(2*d),h=Math.sqrt(1-a*a),bx=ox/d,by=oy/d,p1=[bx*a-by*h,by*a+bx*h],p2=[bx*a+by*h,by*a-bx*h];
  return{ox,oy,r2,a1:Math.atan2(p1[1],p1[0]),a2:Math.atan2(p2[1],p2[0]),b1:Math.atan2(p1[1]-oy,p1[0]-ox),b2:Math.atan2(p2[1]-oy,p2[0]-ox)}})();
function lens(x,y,r){const L=LENS;cx.beginPath();cx.arc(x,y,r,L.a1,L.a2,true);cx.arc(x+L.ox*r,y+L.oy*r,L.r2*r,L.b2,L.b1,true);cx.closePath()}
/* text with an INK outline and a hard INK drop d*1.1 straight down (the drop is skipped on lowFx) */
function stext(s,x,y,col,d){cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=Math.max(2.4,fontPx()*.2);if(d&&!lowFx()){const dy=d*1.1;cx.fillStyle=INK;cx.strokeText(s,x,y+dy);cx.fillText(s,x,y+dy)}cx.strokeText(s,x,y);cx.fillStyle=col;cx.fillText(s,x,y)}
/* big display text (chain, callouts, banners): INK outline b wide and a hard INK drop oy*1.1 (skipped on lowFx); col may be a
   CanvasGradient; never touches globalAlpha (chainfx reads it) */
function gtext(s,x,y,col,b,oy){cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=b||Math.max(2.4,fontPx()*.2);if(oy&&!lowFx()){const dy=oy*1.1;cx.fillStyle=INK;cx.strokeText(s,x,y+dy);cx.fillText(s,x,y+dy)}cx.strokeText(s,x,y);cx.fillStyle=col;cx.fillText(s,x,y)}
/* 2.0 shared title fit (PLAN-2.0 2): every new canvas title is laid out here. txt at px in font (default the display font
   FT) on ctx, centred on x,y by the caller's textAlign/textBaseline: if it is wider than maxW it shrinks, down to 80% of px;
   below that it breaks into two lines at the space nearest the middle (and shrinks again only if a line still does not fit).
   o: {col, b (outline at px), oy (drop at px), w (font weight, default '400'), draw (false = measure only)}.
   Draws with gtext's look (INK outline, hard INK drop skipped on lowFx). Returns {px, lines, lh}. */
function fitText(ctx,txt,x,y,maxW,px,font,o){
  o=o||{};
  const fam=font||FT,wt=o.w||'400',F=p=>wt+' '+p+'px '+fam;
  txt=String(txt);
  ctx.font=F(px);
  const w=ctx.measureText(txt).width;
  let p=px,lines=[txt];
  if(w>maxW){
    if(maxW/w>=.8)p=px*maxW/w;
    else{
      let best=-1,bd=1e9;
      for(let i=0;i<txt.length;i++)if(txt[i]===' '){const d=Math.abs(i-txt.length/2);if(d<bd){bd=d;best=i}}
      if(best>0){
        lines=[txt.slice(0,best),txt.slice(best+1)];
        let mw=0;
        for(const l of lines)mw=Math.max(mw,ctx.measureText(l).width);
        p=px*Math.min(1,maxW/mw)
      }else p=px*maxW/w
    }
  }
  const lh=p*1.08,k=p/px;
  if(o.draw===false)return{px:p,lines,lh};
  ctx.font=F(p);
  const b=(o.b!=null?o.b:Math.max(2.4,px*.2))*k,oy=(o.oy||0)*k,col=o.col||'#ffffff';
  for(let i=0;i<lines.length;i++){
    const ly=y+(i-(lines.length-1)/2)*lh;
    if(ctx===cx){gtext(lines[i],x,ly,col,b,oy);continue}
    ctx.lineJoin='round';
    ctx.strokeStyle=INK;
    ctx.lineWidth=b;
    if(oy&&!lowFx()){ctx.fillStyle=INK;ctx.strokeText(lines[i],x,ly+oy*1.1);ctx.fillText(lines[i],x,ly+oy*1.1)}
    ctx.strokeText(lines[i],x,ly);
    ctx.fillStyle=col;
    ctx.fillText(lines[i],x,ly)
  }
  return{px:p,lines,lh}
}
/* a soft round glow in one colour (one cached unit radial gradient per colour, scaled into place; the comet only) */
const GLOW={};
function glow(x,y,R,col,a){const k=col+a;let g=GLOW[k];if(!g){g=GLOW[k]=cx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,hexA(col,a));g.addColorStop(.42,hexA(col,a*.42));g.addColorStop(1,hexA(col,0))}
  cx.save();cx.translate(x,y);cx.scale(R,R);cx.fillStyle=g;disc(0,0,1);cx.fill();cx.restore()}

/* ---------- the arena (STYLE 4): a tiled play-mat floor per region (bgC), the Brawl-blue page with its bolt print (pageC) and
   the raised block walls outside the bounce edge (wallC). All three are built here, deterministically (mulberry), and rebuilt
   only on resize, region change or font load (bgDirty). ---------- */
let pageC=null,wallC=null,wallV=null,wallP=[0,0,0,0,1,1,2,2],pageS=[0,0];
/* the side-wall width in units: whatever margin the screen leaves beside the field, at most 14 */
function wallW(){return Math.min(14,Math.max(0,OX/SC))}
/* a scatter point inside the field, never within 30 u of the centre spot (decals must not crowd the kick-off) */
function decalAt(rn,m){for(let n=0;n<8;n++){const x=m+rn()*(AW-2*m),y=m+12+rn()*(AH-2*m-12);if(Math.hypot(x-AW/2,y-AH/2)>=30)return[x,y]}return[m,m+12]}
/* the floor of region bi into c (arena units): checker tiles, sun wash, court marks, decals, the floor shadow under the walls */
function floorDraw(c,bi){
  const f=FLOOR[bi],T=32,rn=mulberry(1515+bi);
  c.fillStyle=f.b;c.fillRect(0,0,AW,AH);c.fillStyle=f.a;c.beginPath();
  for(let j=0;-2+j*T<AH;j++)for(let i=0;-24+i*T<AW;i++)if((i+j)%2)c.rect(-24+i*T,-2+j*T,T,T);c.fill();
  {const g=c.createRadialGradient(110,180,0,110,180,560);g.addColorStop(0,'rgba(255,255,220,.22)');g.addColorStop(.7,'rgba(255,255,220,0)');g.addColorStop(1,'rgba(0,40,60,.10)');c.fillStyle=g;c.fillRect(0,0,AW,AH)}
  /* court marks, mown or painted in the region's line colour */
  c.strokeStyle=f.line;c.fillStyle=f.line;c.lineWidth=6;c.lineCap='butt';c.beginPath();c.moveTo(0,AH/2);c.lineTo(AW,AH/2);c.moveTo(AW/2+72,AH/2);c.arc(AW/2,AH/2,72,0,TAU);
  c.moveTo(AW/2+96,0);c.arc(AW/2,0,96,0,Math.PI);c.moveTo(AW/2-96,AH);c.arc(AW/2,AH,96,Math.PI,TAU);c.stroke();c.beginPath();c.arc(AW/2,AH/2,7,0,TAU);c.fill();
  /* decals: flat, at most 4 u tall, never objects */
  c.lineCap=c.lineJoin='round';
  const crack=(col,lw,n,len)=>{c.strokeStyle=col;c.lineWidth=lw;c.beginPath();for(let k=0;k<n;k++){let[x,y]=decalAt(rn,16);const L=len[0]+rn()*(len[1]-len[0]),a=rn()*TAU;c.moveTo(x,y);
    for(let s=0;s<3;s++){const b=a+(s%2?.7:-.7)*(.5+rn()*.5);x+=Math.cos(b)*L/3;y+=Math.sin(b)*L/3;c.lineTo(x,y)}}c.stroke()};
  if(bi===0){
    for(let n=0;n<120;n++){const[x,y]=decalAt(rn,10);c.strokeStyle=rn()<.5?'#5cb83c':'rgba(60,140,40,.7)';c.lineWidth=1.6;
      c.beginPath();c.moveTo(x-3,y-3);c.lineTo(x-1,y);c.lineTo(x+1,y-4);c.moveTo(x+1,y);c.lineTo(x+3.5,y-2.8);c.stroke()}
    for(let n=0;n<16;n++){const[x,y]=decalAt(rn,14);c.fillStyle='rgba(30,90,20,.25)';c.beginPath();c.arc(x,y+1.2,2.2,0,TAU);c.fill();c.fillStyle=rn()<.5?'#fff6d0':'#ffd84a';c.beginPath();c.arc(x,y,1.8,0,TAU);c.fill()}}
  else if(bi===1){
    crack('rgba(70,130,190,.35)',1.2,10,[20,40]);
    /* snow drifts banked against the walls: long low mounds, at most 4 u into the field */
    for(let n=0;n<14;n++){const side=n%4,L=10+rn()*12,t=.08+rn()*.84,x=side<2?(side?AW:0):t*AW,y=side<2?t*AH:(side===2?0:AH),rx=side<2?3.6:L/2,ry=side<2?L/2:3.6;
      c.fillStyle='rgba(90,150,200,.3)';c.beginPath();c.ellipse(x,y+2,rx,ry,0,0,TAU);c.fill();c.fillStyle='rgba(255,255,255,.7)';c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill()}
    c.strokeStyle=hexA(ENW,.7);c.lineWidth=1.2;c.lineCap='round';c.beginPath();
    for(let n=0;n<60;n++){const[x,y]=decalAt(rn,10),s=1+rn()*.75;c.moveTo(x-s,y);c.lineTo(x+s,y);c.moveTo(x,y-s);c.lineTo(x,y+s)}c.stroke()}
  else if(bi===2){
    crack('rgba(130,100,60,.35)',1.2,18,[16,34]);crack('rgba(255,138,30,.35)',2,6,[10,18]);
    for(let n=0;n<40;n++){const[x,y]=decalAt(rn,10),r=1.5+rn()*1.5;c.fillStyle='#a88a62';c.beginPath();c.arc(x,y+1,r,0,TAU);c.fill();c.fillStyle='#cfae80';c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
    c.strokeStyle='#b9a070';c.lineWidth=1.4;c.beginPath();
    for(let n=0;n<10;n++){const[x,y]=decalAt(rn,12);c.moveTo(x-3,y-2.6);c.lineTo(x-.8,y);c.lineTo(x+.4,y-3.6);c.moveTo(x+.8,y);c.lineTo(x+3.2,y-2.4)}c.stroke()}
  else if(bi===4){
    /* Bumper Works felt: faint stitched seams along tile edges and a few flat chrome screw heads (flat, under 4 u) */
    c.strokeStyle='rgba(20,80,70,.22)';c.lineWidth=1.2;c.lineCap='butt';c.setLineDash([3,3]);c.beginPath();
    for(let n=0;n<8;n++){const L=24+rn()*24;if(n%2){const x=8+32*Math.floor(rn()*12),y=30+rn()*(AH-80);c.moveTo(x,y);c.lineTo(x,y+L)}else{const y=30+32*Math.floor(rn()*21),x=20+rn()*(AW-60);c.moveTo(x,y);c.lineTo(x+L,y)}}c.stroke();c.setLineDash([]);
    for(let n=0;n<14;n++){const[x,y]=decalAt(rn,14),a=rn()*Math.PI;c.fillStyle='rgba(14,52,46,.3)';c.beginPath();c.arc(x+.6,y+1,2.4,0,TAU);c.fill();
      c.fillStyle='#c8d0e4';c.beginPath();c.arc(x,y,2.2,0,TAU);c.fill();c.strokeStyle='#5a6384';c.lineWidth=1.2;c.beginPath();c.moveTo(x-Math.cos(a)*1.5,y-Math.sin(a)*1.5);c.lineTo(x+Math.cos(a)*1.5,y+Math.sin(a)*1.5);c.stroke()}}
  else{
    /* lavender paving seams along tile edges keep the region's violet next to its lavender walls */
    c.strokeStyle='rgba(125,117,181,.25)';c.lineWidth=1.4;c.lineCap='butt';c.beginPath();
    for(let n=0;n<8;n++){const L=20+rn()*20;if(n%2){const x=8+32*Math.floor(rn()*12),y=30+rn()*(AH-80);c.moveTo(x,y);c.lineTo(x,y+L)}else{const y=30+32*Math.floor(rn()*21),x=20+rn()*(AW-60);c.moveTo(x,y);c.lineTo(x+L,y)}}c.stroke();
    crack('rgba(140,60,110,.30)',1.2,12,[16,32]);c.lineCap='round';
    for(let n=0;n<50;n++){const[x,y]=decalAt(rn,10);c.strokeStyle=rn()<.5?'#6fcf7a':'#4fae5a';c.lineWidth=1.6;
      c.beginPath();c.moveTo(x-2.6,y-2.6);c.lineTo(x-.6,y);c.lineTo(x+.8,y-3.4);c.moveTo(x+.8,y);c.lineTo(x+3,y-2.2);c.stroke()}
    for(let n=0;n<16;n++){const[x,y]=decalAt(rn,14);c.fillStyle=rn()<.5?'#9b6bff':'#fff6c0';c.beginPath();
      for(let i=0;i<5;i++){const a=i*TAU/5-Math.PI/2;c.moveTo(x+Math.cos(a)*1.9+1.4,y+Math.sin(a)*1.9);c.arc(x+Math.cos(a)*1.9,y+Math.sin(a)*1.9,1.4,0,TAU)}c.fill();
      c.fillStyle='#ffc21a';c.beginPath();c.arc(x,y,1.2,0,TAU);c.fill()}}
  /* the walls' floor shadow: the light comes from the top-left */
  {const g=c.createLinearGradient(0,0,0,14);g.addColorStop(0,'rgba('+f.sh+',.42)');g.addColorStop(1,'rgba('+f.sh+',0)');c.fillStyle=g;c.fillRect(0,0,AW,14)}
  {const g=c.createLinearGradient(0,0,10,0);g.addColorStop(0,'rgba('+f.sh+',.30)');g.addColorStop(1,'rgba('+f.sh+',0)');c.fillStyle=g;c.fillRect(0,0,10,AH)}
}
/* the raised block walls into c (arena units), exactly inside x -wS..AW+wS, y -11..AH+14 (STYLE 4.1): the top wall shows a
   4 u front face above the field, the bottom wall its front face below the field, the side walls their top faces only; four
   corner caps; INK as fill strips (never a stroke centred on an edge), block seams every 40 u */
function wallDraw(c,f,wS){
  const iw=wS<8?1.6:2,ow=wS<8?1.2:2,top=(y0,y1)=>{const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,f.wHi);g.addColorStop(.4,f.wTop);g.addColorStop(1,f.wTop);return g},
    front=(y0,y1)=>{const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,f.wFront);g.addColorStop(1,f.wFrontD);return g};
  /* side walls: top faces, lit a little toward the field-facing edge */
  c.fillStyle=f.wTop;c.fillRect(-wS,0,wS,AH);c.fillRect(AW,0,wS,AH);
  /* top wall: top face y -11..-4, front face -4..0; bottom wall: top face AH..AH+7, front face AH+7..AH+14 */
  c.fillStyle=top(-11,-4);c.fillRect(-wS,-11,AW+2*wS,7);c.fillStyle=front(-4,0);c.fillRect(-wS,-4,AW+2*wS,4);
  c.fillStyle=top(AH,AH+7);c.fillRect(-wS,AH,AW+2*wS,7);c.fillStyle=front(AH+7,AH+14);c.fillRect(-wS,AH+7,AW+2*wS,7);
  /* corner caps: the end blocks, top face lighter */
  c.fillStyle=f.wHi;for(const x of[-wS,AW]){c.fillRect(x,-11,wS,7);c.fillRect(x,AH,wS,7)}
  /* gloss strips along the top faces */
  c.fillStyle='rgba(255,255,255,.5)';c.fillRect(1.5,-11+ow+.6,AW-3,2.2);c.fillRect(1.5,AH+iw+.6,AW-3,2.2);
  /* Bumper Works (FLOOR[4].trim): a yellow rail trim along the field-facing edge of every wall top */
  if(f.trim){c.fillStyle=f.trim;c.fillRect(-wS,-6.4,AW+2*wS,2.4);c.fillRect(-wS,AH+iw,AW+2*wS,2);if(wS>=6){c.fillRect(-iw-2,0,2,AH);c.fillRect(AW+iw,0,2,AH)}}
  /* block seams: dark line through top and front, light line beside it on the top face */
  const sd=f.seamD,sl=f.seamL;
  for(let i=1;i<10;i++){const x=i*40;c.fillStyle=sd;c.fillRect(x-.8,-11,1.6,11);c.fillRect(x-.8,AH,1.6,14);c.fillStyle=sl;c.fillRect(x+.8,-11+ow,1.6,7-ow);c.fillRect(x+.8,AH+iw,1.6,7-iw)}
  {const n=Math.round(AH/40),s=AH/n;for(let i=1;i<n;i++){const y=i*s;c.fillStyle=sd;c.fillRect(-wS,y-.8,wS,1.6);c.fillRect(AW,y-.8,wS,1.6);c.fillStyle=sl;c.fillRect(-wS+ow,y+.8,Math.max(0,wS-ow-iw),1.6);c.fillRect(AW+iw,y+.8,Math.max(0,wS-ow-iw),1.6)}}
  /* the caps' inner edges */
  c.fillStyle=sd;c.fillRect(-.8,-11,1.6,11);c.fillRect(AW-.8,-11,1.6,11);c.fillRect(-.8,AH,1.6,14);c.fillRect(AW-.8,AH,1.6,14);
  c.fillRect(-wS,-1.6,wS,1.6);c.fillRect(AW,-1.6,wS,1.6);c.fillRect(-wS,AH,wS,1.6);c.fillRect(AW,AH,wS,1.6);
  /* INK: inner strips just outside the bounce edge, outer strips on the band's outer edge */
  c.fillStyle=INK;c.fillRect(-iw,-iw,AW+2*iw,iw);c.fillRect(-iw,AH,AW+2*iw,iw);c.fillRect(-iw,0,iw,AH);c.fillRect(AW,0,iw,AH);
  c.fillRect(-wS,-11,AW+2*wS,ow);c.fillRect(-wS,AH+14-ow,AW+2*wS,ow);c.fillRect(-wS,-11,ow,AH+25);c.fillRect(AW+wS-ow,-11,ow,AH+25)}
/* the walls plus the island's drop shadow on the page (4.1): the band's footprint moved 3 right and 12 down, painted under the
   walls and never inside the field (it only shows beyond the walls) */
function wallPaint(c,f,wS,bi){c.save();c.beginPath();c.rect(-wS-1,-12,AW+2*wS+8,AH+40);c.rect(0,0,AW,AH);c.clip('evenodd');
  c.fillStyle='rgba(6,16,60,.45)';rrectC(c,-wS+3,1,AW+2*wS,725,10);c.fill();c.restore();wallDraw(c,f,wS);
  if(bi>=0){c.save();c.beginPath();c.rect(-wS,-11,AW+2*wS,AH+25);c.rect(0,0,AW,AH);c.clip('evenodd');moodDraw(c,bi,-wS,-11,AW+2*wS,AH+25);c.restore()}}
/* 2.0q arena (PLAN-2.0 7e P3): a light mood per land, like one lamp shining on the table. Baked into the floor and the walls
   once per build (no per-frame cost, so lowFx needs no cut): a multiply wash from the lamp (white in the pool, the land's light
   tint at its edge) into the land's shade colours on the far side of the table (the land's one dominant tint), then a screen
   pool of the lamp's colour around it. The gameplay layers are drawn on top and never pass through it. x,y lamp (arena units),
   r shade reach, mid/sh/dk multiply stops (pool edge, shade, far corner), pr pool radius, pc pool colour 'r,g,b' at pa.
   The shade never takes a floor under about 40% lightness (the navy Warden and the dark orbs keep their contrast; moodchk).
   Flag `arena` (v2, so the Daily Rift has it too); off = the 2.0.3 floor. */
const MOOD=[
  /* Night Shallows: a warm desk lamp at the top-left corner, the far side in a night blue */
  {x:20,y:30,r:760,mid:'#fff0d0',sh:'#b4c0e0',dk:'#a8b6dc',pr:310,pc:'255,186,84',pa:.62},
  /* Frozen Rift: cool window light from the top-right, the far side in steel blue */
  {x:420,y:-10,r:800,mid:'#f2f8ff',sh:'#b6c6ea',dk:'#a2b4e0',pr:340,pc:'232,248,255',pa:.66},
  /* Ember Wastes: an ember glow from the bottom-left, the far side in smoky brown */
  {x:-10,y:720,r:800,mid:'#fff2e2',sh:'#eecab4',dk:'#dcb09a',pr:340,pc:'255,146,56',pa:.66},
  /* Void Garden: a violet night-light at the right, low, the far side in deep lavender */
  {x:410,y:440,r:680,mid:'#f8eeff',sh:'#cec0ec',dk:'#b8a8de',pr:310,pc:'190,128,255',pa:.62},
  /* Bumper Works (cycle 84): a warm workshop lamp over the top middle, the far (drain) end in a cool steel violet that takes the
     green out of the mint felt (moodchk: p1 about 53%, mean colour about 32 RGB from flag off) */
  {x:200,y:-30,r:780,mid:'#fff8ee',sh:'#ccd2f0',dk:'#bcc4e8',pr:330,pc:'255,200,120',pa:.6}];
function moodDraw(c,bi,x,y,w,h){const m=MOOD[bi];c.save();
  let g=c.createRadialGradient(m.x,m.y,0,m.x,m.y,m.r);g.addColorStop(0,'#ffffff');g.addColorStop(.22,m.mid);g.addColorStop(.55,m.sh);g.addColorStop(1,m.dk);
  c.globalCompositeOperation='multiply';c.fillStyle=g;c.fillRect(x,y,w,h);
  g=c.createRadialGradient(m.x,m.y,0,m.x,m.y,m.pr);g.addColorStop(0,'rgba('+m.pc+','+m.pa+')');g.addColorStop(.45,'rgba('+m.pc+','+(m.pa*.55)+')');g.addColorStop(1,'rgba('+m.pc+',0)');
  c.globalCompositeOperation='screen';c.fillStyle=g;c.fillRect(x,y,w,h);c.restore()}
/* the page behind everything, in device pixels: Brawl-blue gradient, a light top-left lobe and the faint bolt print */
function pageDraw(c,w,h,d){
  {const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,TC.pageA);g.addColorStop(.5,TC.page);g.addColorStop(1,TC.pageC);c.fillStyle=g;c.fillRect(0,0,w,h)}
  {const g=c.createRadialGradient(.3*w,.07*h,0,.3*w,.07*h,1.3*w);g.addColorStop(0,'rgba(120,200,255,.35)');g.addColorStop(1,'rgba(120,200,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}
  c.save();c.scale(d,d);c.globalAlpha=.09;c.fillStyle='#ffffff';
  for(let j=0;j*78<h/d+40;j++)for(let i=-1;i*76<w/d+40;i++){polyAt(c,i*76+(j%2?38:0),j*78+10,18,-.35,BOLTP);c.fill()}c.restore()}
function buildBg(){
  const bi=(state==='home'||!R)?homeBiome:Math.max(0,R.biome),f=FLOOR[bi%FLOOR.length];
  const w=Math.max(2,Math.round(AW*SC*DPR)),h=Math.max(2,Math.round(AH*SC*DPR)),k=w/AW;
  bgC=bgC||document.createElement('canvas');bgC.width=w;bgC.height=h;
  const md=v2('arena')?bi%FLOOR.length:-1;
  {const c=bgC.getContext('2d');c.setTransform(k,0,0,k,0,0);c.save();c.beginPath();c.rect(0,0,AW,AH);c.clip();floorDraw(c,bi%FLOOR.length);if(md>=0)moodDraw(c,md,0,0,AW,AH);c.restore()}
  /* walls and island shadow: only the band is kept (small textures are much cheaper to blit every frame than one mostly empty
     field-sized canvas), in whole device pixels around the field origin so the pieces line up with bgC exactly. wallC holds the
     top band (field rows -pt..0) over the bottom band (rows h-1..h+pb); wallV the left column (cols -px..0) beside the right
     one (cols w-1..w+pr), both over rows 1..h-1. Every piece reaches 1 px into the field to cover the seam. */
  {const wS=wallW(),px=Math.ceil(wS*k),pt=Math.ceil(11*k),pb=Math.ceil(26*k),pr=px+Math.ceil(3*k),W0=px+w+pr;
    wallC=wallC||document.createElement('canvas');wallC.width=W0;wallC.height=pt+pb+2;
    wallV=wallV||document.createElement('canvas');wallV.width=px+pr+2;wallV.height=Math.max(1,h-2);
    const pc=(C,ox,oy,x,y,cw,ch)=>{const c=C.getContext('2d');c.save();c.setTransform(1,0,0,1,0,0);c.beginPath();c.rect(x,y,cw,ch);c.clip();c.setTransform(k,0,0,k,ox,oy);wallPaint(c,f,wS,md);c.restore()};
    pc(wallC,px,pt,0,0,W0,pt+1);pc(wallC,px,pt+2-h,0,pt+1,W0,pb+1);pc(wallV,px,-1,0,0,px+1,h-2);pc(wallV,px+2-w,-1,px+1,0,pr+1,h-2);
    wallP=[px,pt,pb,pr,k,SC*DPR,w,h]}
  /* page: screen size, painted at no more than 1.5 px per CSS px (a soft gradient and a faint print; a quarter of the texture at
     3x keeps the per-frame blit cheap); lowFx keeps the flat PAGE fill instead (9.4) */
  pageS=[cv.width,cv.height];
  if(lowFx())pageC=null;else{const pq=Math.min(DPR,1.5),pw=Math.max(2,Math.round(cv.width*pq/DPR)),ph=Math.max(2,Math.round(cv.height*pq/DPR));
    pageC=pageC||document.createElement('canvas');pageC.width=pw;pageC.height=ph;const c=pageC.getContext('2d');c.setTransform(1,0,0,1,0,0);pageDraw(c,pw,ph,pw/(cv.width/DPR))}
  blobBuild(bi%FLOOR.length);
  bgDirty=false;
}

/* 2.0: the world pass as an ordered list of [id, draw(rdt)] (PLAN-2.0 5, the dark layer): a lane may insert an entry or reorder
   the threat layers (lane B's TOTAL draws enemies under its dark fill with drawEnemies(notBoss,.4) and the boss above it).
   Every entry calls the global by name when it runs, so tools that wrap drawEnemies / drawShadows (eperf) still see them.
   drawFloorFx, drawAirFx and drawOverFx are the lanes' world draw hooks (after obstacles, after enemies, after comets). */
const WORLD_LAYERS=[
  ['dust',rdt=>{if(PTMAX>=650)drawDust(state==='play'?rdt*ts:0)}],
  ['haz',()=>drawHaz()],
  ['fire',()=>drawFire()],
  ['holes',()=>drawHoles()],
  ['ground',()=>drawGround()],
  ['shadows',()=>drawShadows()],
  ['obs',()=>drawObs()],
  ['floorFx',rdt=>FSH.emit('drawFloorFx',rdt)],
  ['lasers',()=>drawLasers()],
  ['vault',()=>{if(WV&&WV.sp==='vault')drawVault()}],
  ['pickups',()=>drawPickups()],
  ['cells',()=>{if(R.core)drawCore();if(lsOpen)drawLsOpen();if(ocCell)drawOc();if(lsCell)drawLs();if(splCell)drawSpl()}],
  ['enemies',()=>drawEnemies()],
  ['air',()=>drawAir()],
  ['airFx',rdt=>FSH.emit('drawAirFx',rdt)],
  ['bullets',()=>drawBullets()],
  ['shards',()=>drawShards()],
  ['comets',()=>drawComets()],
  ['overFx',rdt=>FSH.emit('drawOverFx',rdt)],
  ['moons',()=>drawMoons()],
  ['rings',()=>drawRings()],
  ['bolts',()=>drawBolts()],
  ['particles',()=>drawParticles()],
  ['fusefx',rdt=>{if(FUSEFX.length)drawFuseFx(rdt)}],
  ['impact',rdt=>{if(ifrP)drawImpact(rdt)}],
  ['still',()=>{if(stillNow){cx.fillStyle='rgba(159,216,255,.07)';cx.fillRect(0,0,AW,AH)}}],
];
function render(rdt){
  if(bgDirty||!bgC||pageS[0]!==cv.width||pageS[1]!==cv.height)buildBg();
  cx.setTransform(1,0,0,1,0,0);
  cx.globalAlpha=1;
  cx.globalCompositeOperation='source-over';
  /* the page: on the title one full-screen blit; in a run only the four strips around the field and its walls (the floor and the
     walls cover the rest; the cut-out shrinks by the current shake): about 0.2 ms a frame less at 2x and 3x (integration, pab) */
  const inRun=!(state==='home'||state==='boot'||!R||!hero);
  if(!pageC){
    cx.fillStyle=PAGE;
    cx.fillRect(0,0,cv.width,cv.height)
  }
  else if(!inRun)cx.drawImage(pageC,0,0,cv.width,cv.height);
  else{
    const W0=cv.width,H0=cv.height,fx=pageC.width/W0,fy=pageC.height/H0,m=Math.round(Math.min(wallW(),11)*SC*DPR)-Math.ceil((FSH.h.shakeM?Math.max(shakeA,FSH.claim('shakeM')):shakeA)*SC*DPR)-2,
      x0=Math.max(0,Math.floor(OX*DPR)-m),y0=Math.max(0,Math.floor(OY*DPR)-m),x1=Math.min(W0,Math.ceil((OX+AW*SC)*DPR)+m),y1=Math.min(H0,Math.ceil((OY+AH*SC)*DPR)+m),
      bl=(x,y,w,h)=>{if(w>0&&h>0)cx.drawImage(pageC,x*fx,y*fy,w*fx,h*fy,x,y,w,h)};
    if(x1<=x0||y1<=y0)cx.drawImage(pageC,0,0,W0,H0);else{
      bl(0,0,W0,y0);
      bl(0,y1,W0,H0-y1);
      bl(0,y0,x0,y1-y0);
      bl(x1,y0,W0-x1,y1-y0)
    }
  }
  if(!inRun){
    renderHome(rdt);
    return
  }
  shakeA*=Math.exp(-rdt*10);
  let sx=0,sy=0;
  if(shakeA>.3&&G.set.shake){
    sx=rr(-1,1)*shakeA;
    sy=rr(-1,1)*shakeA
  }
  if(FSH.h.shakeD){const q=FSH.claim('shakeD',sx,sy,rdt);if(q){sx=q.x;sy=q.y}}/* hero weight (heft.js): the drawn shake per hero; master's two random draws above stay as they are */
  const k=SC*DPR,ox=(OX+sx*SC)*DPR,oy=(OY+sy*SC)*DPR;
  cx.setTransform(k,0,0,k,ox,oy);
  /* wave killcam: a slight zoom that eases in and out around the last kill (1 the rest of the time) */
  let kz=kcZ&&killcam>0?(kcFS?1+.07*clamp(killcam/KCFS,0,1):1+.07*Math.sin(Math.PI*clamp(1-killcam/KCAM,0,1))):kcZ&&(fsT>0||fsR>0)?1+.07*fsA:1,zx=kcZ?clamp(kcZ.x,AW*.25,AW*.75):0,zy=kcZ?clamp(kcZ.y,AH*.25,AH*.75):0;
  if(zoomReq&&zoomReq.z>kz){/* 2.0: a lane's zoom request (the Collapse, the Climb) */
    kz=zoomReq.z;
    zx=clamp(zoomReq.x,AW*.25,AW*.75);
    zy=clamp(zoomReq.y,AH*.25,AH*.75)
  }
  const cdy=FSH.h.climbDy?+FSH.claim('climbDy')||0:0;/* lane C (climb.js): the world's y offset during a floor slide, 0 otherwise */
  /* the floor (the walls are drawn after the world, unzoomed) */
  if(kz>1){
    cx.save();
    cx.beginPath();
    cx.rect(0,0,AW,AH);
    cx.clip();
    cx.setTransform(1,0,0,1,0,0);
    cx.drawImage(bgC,ox+k*zx*(1-kz),oy+k*zy*(1-kz),bgC.width*kz,bgC.height*kz);
    cx.restore()
  }
  else if(cdy){/* lane C: the Climb's floor slide: the one floor image twice, the next floor above the old one */
    cx.setTransform(1,0,0,1,0,0);
    cx.save();
    cx.beginPath();
    cx.rect(Math.round(ox),Math.round(oy),Math.round(AW*k),Math.round(AH*k));
    cx.clip();
    cx.drawImage(bgC,Math.round(ox),Math.round(oy+cdy*k));
    cx.drawImage(bgC,Math.round(ox),Math.round(oy+(cdy+AH)*k));
    cx.restore()
  }
  else{
    cx.setTransform(1,0,0,1,0,0);
    cx.drawImage(bgC,Math.round(ox),Math.round(oy))
  }
  cx.setTransform(k,0,0,k,ox,oy);
  cx.save();
  cx.beginPath();
  cx.rect(0,0,AW,AH);
  cx.clip();
  if(cdy)cx.translate(0,cdy);
  if(kz>1){
    cx.translate(zx,zy);
    cx.scale(kz,kz);
    cx.translate(-zx,-zy)
  }
  try{
    for(let i=0;i<WORLD_LAYERS.length;i++)WORLD_LAYERS[i][1](rdt);
  }
  finally{
    cx.restore();
    cx.globalAlpha=1;
    cx.setLineDash([])
  }
  drawBorder();
  drawWallHits(rdt);
  drawTexts();
  if(aim&&state==='play')drawAim();
  drawBossBar();
  if(state==='play')drawChain();
  drawCallout();
  drawBanner();
  FSH.emit('drawTop',rdt);
  drawHints();
  cx.setTransform(DPR,0,0,DPR,0,0);
  if(aim&&state==='play')drawDrag();
  if(ts<.7){
    cx.fillStyle=`rgba(80,150,230,${(1-ts)*.06})`;
    cx.fillRect(0,0,W,H)
  }
  if(R.chain>=15&&hero.blaze){
    const k2=Math.min(1,(R.chain-15)/45),col=R.chain<25?'255,207,63':R.chain<50?'255,141,63':'240,82,75',a=(.05+.08*k2)*(.75+.25*Math.sin(gT*10));
    vig(col,.42,.72,a)
  }
  if(R.hp===1&&S.maxHp>1)vig('255,61,74',.35,.75,.13+.08*Math.sin(gT*6));
  if(flashA>0){
    cx.fillStyle=`rgba(${flashC},${flashA})`;
    cx.fillRect(0,0,W,H);
    flashA=Math.max(0,flashA-rdt*2.6)
  }
  FSH.emit('drawScreen',rdt);/* 2.0: screen space (CSS px, DPR transform), over everything */
}
/* 1.2.59 Impact frame (Final Strike kill): frame 1 PAPER over the arena with INK rays from the kill point, an INK ring and the comet
   in INK; frame 2 the same inverted, INK with PAPER rays. Screen flashes: Soft draws no fill and only the rays and ring of the
   second frame at half strength. lowFx: 8 rays instead of 14. Fixed angles from the strike line, no rnd() */
function drawImpact(dt){const soft=!G.set.flash,ink=ifrP===2,fg=ink?PAPER:INK,n=lowFx()?8:14;
  if(ink||!soft){if(!soft){cx.globalAlpha=ink?.86:.9;cx.fillStyle=ink?INK:PAPER;cx.fillRect(-60,-60,AW+120,AH+120)}
    cx.globalAlpha=soft?.5:1;cx.fillStyle=fg;cx.beginPath();
    for(let i=0;i<n;i++){const a=ifrA+(i+(ink?.5:0))*2*Math.PI/n,L=(i%2?.55:1)*(ink?640:540),w=.075,r0=ink?30:22;
      cx.moveTo(ifrX+Math.cos(a-w)*r0,ifrY+Math.sin(a-w)*r0);cx.lineTo(ifrX+Math.cos(a)*L,ifrY+Math.sin(a)*L);cx.lineTo(ifrX+Math.cos(a+w)*r0,ifrY+Math.sin(a+w)*r0);cx.closePath()}
    cx.fill();cx.strokeStyle=fg;cx.lineWidth=ink?5:7;cx.beginPath();cx.arc(ifrX,ifrY,ink?46:30,0,Math.PI*2);cx.stroke();
    if(!soft&&hero){cx.beginPath();cx.arc(hero.x,hero.y,hero.r*1.15,0,Math.PI*2);cx.fill()}cx.globalAlpha=1}
  ifrT+=dt;ifrF++;if(ifrT>=IFR_H&&ifrF>=1){if(ifrP===1){ifrP=2;ifrT=0;ifrF=0}else ifrP=0}}
/* the walls and the island shadow, blitted from wallC and wallV in four pieces (arena transform, shaken with the arena, never
   zoomed by the killcam). Under the arena scale they were built for, on whole device pixels from the rounded field origin, exactly
   like the floor, so the inner INK lines up with bgC; under any other transform, scaled into place. */
function drawBorder(){if(!wallC||bgDirty)buildBg();const m=cx.getTransform(),[px,pt,pb,pr,k,q,w,h]=wallP,ex=Math.abs(m.a-q)<1e-6&&!m.b&&!m.c,
    s=ex?1:1/k,X=ex?Math.round(m.e):0,Y=ex?Math.round(m.f):0,bl=(C,sx,sy,sw,sh,dx,dy)=>{if(sw>0&&sh>0)cx.drawImage(C,sx,sy,sw,sh,X+dx*s,Y+dy*s,sw*s,sh*s)};
  if(ex)cx.setTransform(1,0,0,1,0,0);
  bl(wallC,0,0,wallC.width,pt+1,-px,-pt);bl(wallC,0,pt+1,wallC.width,pb+1,-px,h-1);bl(wallV,0,0,px+1,h-2,-px,1);bl(wallV,px+1,0,pr+1,h-2,w-1,1);
  if(ex)cx.setTransform(m)}
/* a fast comet's wall hit: a white bar on the wall face 2 u outside the edge, over an INK under-bar, kept inside the wall band;
   frost blue on the Frozen Rift, whose snow walls would swallow white */
const WHC1='#9fe8ff';
function drawWallHits(dt){if(!WHIT.length)return;const wS=wallW(),wc=R&&Math.max(0,R.biome)%4===1?WHC1:'#ffffff';cx.save();cx.beginPath();cx.rect(-wS,-11,AW+2*wS,AH+25);cx.clip();cx.lineCap='round';cx.setLineDash([]);
  for(const w of WHIT){w.t+=dt;const a=Math.max(0,1-w.t/.35),L=24+w.t*240,v=w.side<3,lim=v?AH:AW,p0=Math.max(2,w.p-L),p1=Math.min(lim-2,w.p+L),q=w.side===1||w.side===3?-2:(v?AW:AH)+2;if(p1<=p0)continue;
    cx.beginPath();if(v){cx.moveTo(q,p0);cx.lineTo(q,p1)}else{cx.moveTo(p0,q);cx.lineTo(p1,q)}
    cx.globalAlpha=a*.5;cx.strokeStyle=INK;cx.lineWidth=5*a+1.5+2.4;cx.stroke();cx.globalAlpha=a;cx.strokeStyle=wc;cx.lineWidth=5*a+1.5;cx.stroke()}
  cx.restore();cx.globalAlpha=1;filterInPlace(WHIT,w=>w.t<.35)}
const DUST=[];
function drawDust(dt){if(DUST.length<26)for(let i=0;i<26;i++)DUST.push({x:rnd()*AW,y:rnd()*AH,v:rr(4,16),s:rr(1.2,2.4),a:rr(.12,.34),p:rnd()*TAU});const bi=Math.max(0,R.biome)%FLOOR.length;
  cx.fillStyle=FLOOR[bi].dust;
  for(const d of DUST){d.p+=dt;let ox=Math.sin(d.p)*4;
    if(bi===1){d.y+=d.v*1.6*dt;d.x+=Math.sin(d.p*.8)*12*dt}else if(bi===2){d.y-=d.v*2.6*dt;ox=Math.sin(d.p*3)*3}else if(bi===3){d.x+=d.v*1.2*dt;d.y+=Math.sin(d.p*1.3)*10*dt;ox=0}else d.y-=d.v*dt;
    if(d.y<0){d.y=AH;d.x=rnd()*AW}else if(d.y>AH){d.y=0;d.x=rnd()*AW}if(d.x>AW){d.x=0}else if(d.x<0)d.x=AW;
    cx.globalAlpha=d.a;if(bi===1){disc(d.x+ox,d.y,d.s*.7);cx.fill()}else cx.fillRect(d.x+ox,d.y,d.s,d.s)}cx.globalAlpha=1}

/* ---------- hazards, bumpers, ground effects (STYLE 4.4) ---------- */
/* the static parts are baked once into the toy atlas: the vent's rocks and crater, the portal torus per colour.
   Lava vent (r 42 units, stamped at r/42): a broken ring of 7 chunky rock blocks with gaps (fixed hash, no rnd) around a jagged,
   cracked crater. No concentric rings and no round core: the lava shows as cracks, which glow when it warns (rules 6, 11). */
const VH=(i,k)=>{const v=Math.sin(i*12.9898+k*78.233)*43758.5453;return v-Math.floor(v)};
const VROCK=c=>{c.beginPath();for(let i=0;i<7;i++){const a0=i*TAU/7+.14+(VH(i,1)-.5)*.1,a1=(i+1)*TAU/7-.14+(VH(i,2)-.5)*.1,am=(a0+a1)/2+(VH(i,6)-.5)*.12,
  ri=19+VH(i,3)*2.5,ro=28+VH(i,4)*3.5,rm=ro+1+1.5*VH(i,5),P=(a,d)=>[Math.cos(a)*d,Math.sin(a)*d],q=[P(a0,ri+1),P(a0+.03,ro-1.5),P(am,rm),P(a1-.03,ro-.5),P(a1,ri+.5),P(am,ri-1.2)];
  c.moveTo(q[0][0],q[0][1]);for(let j=1;j<q.length;j++)c.lineTo(q[j][0],q[j][1]);c.closePath()}};
const VCRAT=c=>{c.beginPath();for(let i=0;i<10;i++){const a=i*TAU/10+.2,d=20+VH(i,7)*2.4;c.lineTo(Math.cos(a)*d,Math.sin(a)*d)}c.closePath()};
const VCRK=new Path2D('M-14 -4L-7 -1L-3 -6L3 -1L8 -4L14 2M-3 -6L-5 -12L-1 -17M3 -1L1 6L6 11L4 17M-7 -1L-11 6L-9 12');
function ventCell(){return tSpr('hzVent',72,74,c=>{
  c.fillStyle='#6a2c14';VCRAT(c);c.fill();c.strokeStyle=INK;c.lineWidth=2;c.stroke();
  c.save();VCRAT(c);c.clip();c.fillStyle='#843f1e';c.beginPath();c.arc(-4,-5,16,0,TAU);c.fill();
  c.lineCap=c.lineJoin='round';c.strokeStyle=INK;c.lineWidth=4;c.stroke(VCRK);c.strokeStyle='#e8641e';c.lineWidth=2;c.stroke(VCRK);c.restore();
  toyFlat(c,VROCK,{col:'#b08a70',dark:'#80604c',side:'#4e3428',lw:2,k:1.6,drop:3,fl:false});
  c.save();VROCK(c);c.clip();c.translate(-1.2,-1.4);c.strokeStyle='rgba(255,226,200,.35)';c.lineWidth=1.4;VROCK(c);c.stroke();c.restore()})}
function portalCell(col){return tSpr('hzPortal'+col,52,52,c=>{const r=20;c.fillStyle=INK;c.beginPath();c.arc(0,0,r+2,0,TAU);c.fill();
  toyFlat(c,q=>{q.beginPath();q.arc(0,0,r,0,TAU);q.moveTo(r-5,0);q.arc(0,0,r-5,0,TAU,true)},{col,dark:toneS(col,'b'),lw:1.4,k:2,fl:false});
  c.fillStyle=toneS(col,'s');c.beginPath();c.arc(0,0,r-5,0,TAU);c.fill();c.strokeStyle=INK;c.lineWidth=1.4;c.stroke()})}
function drawHaz(){if(!HAZ.length)return;cx.save();cx.setLineDash([]);cx.lineJoin='round';
  for(const h of HAZ){const s=Math.min(1,h.t/.5);cx.globalAlpha=s;
    if(h.k==='ice'){const r=h.r;
      cx.fillStyle='rgba(63,168,240,.42)';disc(h.x,h.y,r);cx.fill();
      cx.save();disc(h.x,h.y,r);cx.clip();cx.fillStyle='rgba(255,255,255,.28)';disc(h.x-.12*r,h.y-.14*r,.92*r);cx.fill();cx.restore();
      cx.strokeStyle=INK;cx.lineWidth=2.4;disc(h.x,h.y,r);cx.stroke();cx.strokeStyle=ENW;cx.lineWidth=2.5;disc(h.x,h.y,r-2.5);cx.stroke();
      cx.lineCap='round';cx.globalAlpha=s*.6;cx.lineWidth=1.4;cx.beginPath();for(let i=0;i<6;i++){const a=h.seed+i*TAU/6;cx.moveTo(h.x+Math.cos(a)*r*.15,h.y+Math.sin(a)*r*.15);cx.lineTo(h.x+Math.cos(a)*r*.85,h.y+Math.sin(a)*r*.85)}cx.stroke();
      cx.globalAlpha=s*.9;cx.lineWidth=2;cx.beginPath();for(let i=0;i<3;i++){const a=-2.45+i*.28,d=r*(.62-.08*i),L=6+2*i;cx.moveTo(h.x+Math.cos(a)*d-Math.sin(a)*L/2,h.y+Math.sin(a)*d+Math.cos(a)*L/2);cx.lineTo(h.x+Math.cos(a)*d+Math.sin(a)*L/2,h.y+Math.sin(a)*d-Math.cos(a)*L/2)}cx.stroke();cx.lineCap='butt'}
    else if(h.k==='vent'){const r=h.r,hot=h.ph===2?1:h.ph===1?.5+.5*Math.sin(gT*18):0;
      tStamp(ventCell(),h.x,h.y,r/42);
      if(h.ph===2){const j=.9+.1*Math.sin(gT*34),b=(n,ro,ri,a)=>{cx.beginPath();for(let i=0;i<2*n;i++){const d=i%2?ri:ro,t=a+i*Math.PI/n;cx.lineTo(h.x+Math.cos(t)*d,h.y+Math.sin(t)*d)}cx.closePath()};
        cx.globalAlpha=s;cx.fillStyle='#ff6a1f';disc(h.x,h.y,r*j);cx.fill();cx.strokeStyle=INK;cx.lineWidth=2.4;cx.stroke();
        cx.lineJoin='round';cx.fillStyle='#ffd23f';b(9,r*.7*j,r*.46*j,gT*1.6);cx.fill();cx.fillStyle='#fffbe0';b(6,r*.34*j,r*.2*j,-gT*2.2);cx.fill()}
      else{/* the cracks glow: dim at rest, pulsing bright while the vent warns */
        cx.save();cx.translate(h.x,h.y);cx.scale(r/42,r/42);cx.lineCap=cx.lineJoin='round';cx.globalAlpha=s*(.25+.75*hot);cx.strokeStyle='#ffc04a';cx.lineWidth=2;cx.stroke(VCRK);cx.restore();cx.globalAlpha=s}
      if(h.ph>=1){cx.setLineDash([7,6]);cx.lineDashOffset=-gT*40;disc(h.x,h.y,r);cx.globalAlpha=s*.5;cx.strokeStyle=INK;cx.lineWidth=5;cx.stroke();
        cx.globalAlpha=s*(.4+.5*hot);cx.strokeStyle='#ff4a50';cx.lineWidth=2.8;cx.stroke();cx.setLineDash([])}}
    else{const col=h===HAZ.find(o=>o.k==='portal')?'#b06bff':'#5fe05a',fl=Math.max(0,h.hit/.3),r=h.r;
      tStamp(portalCell(col),h.x,h.y,r/20);
      if(fl>0){cx.globalAlpha=s*fl;cx.fillStyle=toneH(col,.5);disc(h.x,h.y,r-5);cx.fill();cx.globalAlpha=s}
      cx.lineCap='round';cx.beginPath();for(let i=0;i<3;i++){const R0=r*(.7-.22*i),a=gT*(3+i)+i*2;cx.moveTo(h.x+Math.cos(a)*R0,h.y+Math.sin(a)*R0);cx.arc(h.x,h.y,R0,a,a+3.6)}
      cx.strokeStyle=col;cx.lineWidth=3.4;cx.stroke();cx.strokeStyle=ENW;cx.lineWidth=2.4;cx.stroke();cx.lineCap='butt'}}
  cx.restore();cx.globalAlpha=1}
/* bumper: a pinball post baked per radius and state (STYLE 4.4); top face exactly on the collision circle, side band below.
   The contact shadow is drawShadows' (B). Pop-in and the 14% hit swell are a stamp scale. */
function bumpCell(rk,hit){const R=rk+1,d=6;return tSpr('bump'+rk+(hit?'h':''),2*R+8,2*(R+d+4),c=>{
  const cap=hit?['#fff6b0','#ffd030','#c47a00']:['#9cc8ff','#3d8bff','#1a4fb8'],O=q=>{q.beginPath();q.arc(0,0,R,0,TAU)};
  c.strokeStyle=INK;c.lineWidth=5;for(let k=0;k<=d;k++){c.translate(0,k);O(c);c.stroke();c.translate(0,-k)}
  for(let k=d;k>=.5;k-=.5){c.translate(0,k);O(c);c.fillStyle=k>d*.5?'#224c8c':'#2c64b8';c.fill();c.translate(0,-k)}
  let g=c.createRadialGradient(-.35*R,-.45*R,0,-.35*R,-.45*R,1.4*R);g.addColorStop(0,'#f4f0ff');g.addColorStop(.6,'#e6e0f0');g.addColorStop(1,'#c4b8d6');O(c);c.fillStyle=g;c.fill();
  g=c.createRadialGradient(-.25*R,-.32*R,0,-.25*R,-.32*R,R);g.addColorStop(0,cap[0]);g.addColorStop(.5,cap[1]);g.addColorStop(1,cap[2]);
  c.beginPath();c.arc(0,0,.7*R,0,TAU);c.fillStyle=g;c.fill();c.strokeStyle=INK;c.lineWidth=1.6;c.stroke();
  c.save();c.beginPath();c.arc(0,0,.7*R,0,TAU);c.clip();hiStroke(c,.7*R,.7);c.restore();
  c.beginPath();c.arc(0,0,.32*R,0,TAU);c.fillStyle=ENW;c.fill();c.strokeStyle=INK;c.lineWidth=1.4;c.stroke();
  O(c);c.strokeStyle=INK;c.lineWidth=2.2;c.stroke()})}
/* 2.0q arena: each land's own toy post (flag arena), same radius, hitbox, pop-in, swell and hit flash as bumpCell: the top face
   on the collision circle, a darker side band below, a fat INK outline, one highlight; the hit variant turns the face gold like
   the classic cap. Night Shallows: a crimped bottle cap; Frozen Rift: a frosted ice puck with a cube glint; Ember Wastes: a
   brass hex nut; Void Garden: a violet glass marble with a swirl; Bumper Works: a chrome-ringed pop bumper. Baked per land, radius and state into the toy atlas. */
function landBumpCell(bi,rk,hit){const R=rk+1,d=bi===3?3:6;return tSpr('bumpL'+bi+'_'+rk+(hit?'h':''),2*R+8,2*(R+d+4),c=>{
  const HIT=['#fff6b0','#ffd030','#c47a00'],O=(q,r)=>{q.beginPath();q.arc(0,0,r,0,TAU)},
    rad=(c0,c1,c2,r)=>{const g=c.createRadialGradient(-.35*r,-.45*r,0,-.35*r,-.45*r,1.4*r);g.addColorStop(0,c0);g.addColorStop(.55,c1);g.addColorStop(1,c2);return g},
    band=(P,sideA,sideB)=>{c.strokeStyle=INK;c.lineWidth=5;for(let k=0;k<=d;k++){c.translate(0,k);P();c.stroke();c.translate(0,-k)}
      for(let k=d;k>=.5;k-=.5){c.translate(0,k);P();c.fillStyle=k>d*.5?sideA:sideB;c.fill();c.translate(0,-k)}};
  if(bi===0){/* bottle cap: 21 crimps on the rim, a flat painted top with a pressed ring */
    const n=21,P=()=>{c.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n,r=i%2?R-1.7:R;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.closePath()};
    band(P,'#4e4a64','#646080');P();c.fillStyle=hit?rad(...HIT,R):rad('#fbfaff','#d4d0e2','#9a94b0',R);c.fill();
    O(c,.68*R);c.fillStyle=hit?rad('#fffbe0','#ffe680','#e0a020',.68*R):rad('#ff9a4a','#f0722a','#b84c14',.68*R);c.fill();c.strokeStyle='rgba(28,20,51,.55)';c.lineWidth=1.4;c.stroke();
    O(c,.48*R);c.strokeStyle='rgba(255,226,190,.6)';c.lineWidth=1.2;c.stroke();
    c.save();O(c,.68*R);c.clip();hiStroke(c,.68*R,.75);c.restore();P();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke()}
  else if(bi===1){/* ice puck: frosted top, a deeper blue rim ring, a square cube glint and two frost lines */
    const P=()=>O(c,R);band(P,'#2f6aa8','#3f84c4');P();c.fillStyle=hit?rad(...HIT,R):rad('#f2fcff','#bfeaff','#7cc0ea',R);c.fill();
    O(c,.8*R);c.strokeStyle=hit?'rgba(196,122,0,.55)':'rgba(60,130,200,.55)';c.lineWidth=1.6;c.stroke();
    c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=1.2;c.beginPath();c.moveTo(.1*R,.15*R);c.lineTo(.42*R,.38*R);c.lineTo(.36*R,.6*R);c.moveTo(.42*R,.38*R);c.lineTo(.62*R,.3*R);c.stroke();
    c.save();c.translate(-.3*R,-.32*R);c.rotate(-.35);c.fillStyle='rgba(255,255,255,.85)';const q=.36*R;rrectC(c,-q/2,-q/2,q,q,q*.22);c.fill();c.strokeStyle='rgba(60,130,200,.5)';c.lineWidth=1.2;c.stroke();c.restore();
    P();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke()}
  else if(bi===2){/* hex nut: a brass hexagon, bevelled corners, a dark threaded hole */
    const P=()=>{c.beginPath();for(let i=0;i<6;i++){const a=i*TAU/6+Math.PI/6;c.lineTo(Math.cos(a)*R*1.04,Math.sin(a)*R*1.04)}c.closePath()};
    band(P,'#6a3c14','#8a5420');P();c.fillStyle=hit?rad(...HIT,R):rad('#ffe2a0','#e0a050','#a8682a',R);c.fill();
    O(c,.82*R);c.strokeStyle=hit?'rgba(196,122,0,.5)':'rgba(120,70,24,.45)';c.lineWidth=1.4;c.stroke();
    c.save();P();c.clip();hiStroke(c,R,.7);c.restore();
    O(c,.34*R);c.fillStyle=hit?'#9a6414':'#3a2418';c.fill();c.strokeStyle=INK;c.lineWidth=1.6;c.stroke();
    c.beginPath();c.arc(0,0,.25*R,.2,2.4);c.strokeStyle='rgba(255,210,150,.55)';c.lineWidth=1.2;c.stroke();
    P();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke()}
  else if(bi===4){/* Bumper Works pop bumper: a chrome ring (light top-left), a yellow rail band, a red cap that turns gold when
      hit, a small chrome centre button; four flat rivets on the ring. A toy machine part: no face, no lamp */
    const P=()=>O(c,R);band(P,'#2e344c','#454d6c');P();c.fillStyle=rad('#f4f7ff','#c6cee2','#8e9ab8',R);c.fill();
    c.fillStyle='#5a6384';for(let i=0;i<4;i++){const a=i*TAU/4+Math.PI/4;c.beginPath();c.arc(Math.cos(a)*.86*R,Math.sin(a)*.86*R,Math.max(.6,.06*R),0,TAU);c.fill()}
    O(c,.74*R);c.fillStyle='#ffc21a';c.fill();c.strokeStyle=INK;c.lineWidth=1.4;c.stroke();
    O(c,.6*R);c.fillStyle=hit?rad(...HIT,.6*R):rad('#ff8a90','#ff3d4a','#b81c2c',.6*R);c.fill();c.strokeStyle='rgba(28,20,51,.6)';c.lineWidth=1.2;c.stroke();
    c.save();O(c,.6*R);c.clip();hiStroke(c,.6*R,.75);c.restore();
    O(c,.24*R);c.fillStyle=rad('#ffffff','#dfe5f4','#8e9ab8',.24*R);c.fill();c.strokeStyle=INK;c.lineWidth=1.2;c.stroke();
    P();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke()}
  else{/* glass marble: a short dark rim below (it sits in a dimple), a violet sphere, a swirl ribbon and a big glint */
    const P=()=>O(c,R);band(P,'#3a1a6a','#4a2484');P();c.fillStyle=hit?rad(...HIT,R):rad('#f6eeff','#c4a2ff','#7a4ccc',R);c.fill();
    c.save();P();c.clip();c.lineCap='round';c.beginPath();c.moveTo(-.7*R,.5*R);c.bezierCurveTo(-.2*R,-.1*R,.3*R,.7*R,.8*R,.1*R);
      c.strokeStyle=hit?'rgba(255,255,255,.6)':'rgba(255,200,236,.85)';c.lineWidth=.22*R;c.stroke();c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=.07*R;c.stroke();
      const g=c.createRadialGradient(.2*R,.3*R,.2*R,0,0,R*1.05);g.addColorStop(0,'rgba(40,10,80,0)');g.addColorStop(1,'rgba(40,10,80,.35)');P();c.fillStyle=g;c.fill();c.restore();
    c.beginPath();c.ellipse(-.38*R,-.42*R,.26*R,.17*R,-.6,0,TAU);c.fillStyle='rgba(255,255,255,.9)';c.fill();
    c.translate(.3*R,.36*R);O(c,.09*R);c.fillStyle='rgba(255,255,255,.55)';c.fill();c.translate(-.3*R,-.36*R);
    P();c.strokeStyle=INK;c.lineWidth=2.2;c.stroke()}})}
function drawObs(){if(!OBS.length)return;const lb=v2('arena')?Math.max(0,R.biome)%FLOOR.length:-1;
  for(const b of OBS){const s=Math.min(1,b.t/.35),h=Math.max(0,b.hit/.3),r=b.r*(b.pd!=null?inPop(b):s<1?s*(1.3-.3*s):1)*(1+.14*h);if(r<=0)continue;/* b.pd: intent.js's piece-by-piece pop (drawing only) */
    const rk=Math.max(4,Math.round(b.r));tStamp(lb<0?bumpCell(rk,h>0):landBumpCell(lb,rk,h>0),b.x,b.y,r/rk)}}

function drawFire(){if(!FIRE.length)return;
  /* each layer is one path filled once: every patch, plus a band joining it to the next patch of the same trail,
     so a trail reads as one ribbon; an INK layer underneath gives the whole trail one outline; patches shrink as they burn out */
  const rad=f=>{const a=1-f.t/f.life;return f.r*(.35+.65*Math.min(1,a*1.6))},
  layer=(col,al,k,j)=>{cx.fillStyle=col;cx.globalAlpha=al;cx.beginPath();let p=null,pr=0,pr0=0;
    for(const f of FIRE){const r0=rad(f),r=r0*k*(1+j*Math.sin(gT*22+f.x*.7+f.y));if(r<1){p=null;continue}cx.moveTo(f.x+r,f.y);cx.arc(f.x,f.y,r,0,TAU);
      if(p){const dx=f.x-p.x,dy=f.y-p.y,d=Math.hypot(dx,dy);if(d>1&&d<Math.min(48,(r0+pr0)*1.4)){const nx=-dy/d,ny=dx/d;cx.moveTo(p.x-nx*pr,p.y-ny*pr);cx.lineTo(f.x-nx*r,f.y-ny*r);cx.lineTo(f.x+nx*r,f.y+ny*r);cx.lineTo(p.x+nx*pr,p.y+ny*pr);cx.closePath()}}
      p=f;pr=r;pr0=r0}
    cx.fill('nonzero')};
  layer(INK,.85,.5,.05);layer('#ff6a1f',.9,.42,.05);layer('#ffd23f',.95,.18,.1);cx.globalAlpha=1}

function drawHoles(){if(!HOLE.length)return;cx.save();cx.setLineDash([]);cx.lineCap='round';
  for(const h of HOLE){const a=Math.min(1,h.t*4,(h.life-h.t)*3);cx.globalAlpha=a;
    disc(h.x,h.y,h.r);cx.fillStyle='rgba(80,40,160,.16)';cx.fill();cx.strokeStyle='rgba(28,20,51,.25)';cx.lineWidth=2;cx.stroke();
    disc(h.x,h.y,16);cx.fillStyle=INK;cx.fill();disc(h.x,h.y,15);cx.strokeStyle='#9b5cff';cx.lineWidth=2;cx.stroke();
    cx.beginPath();for(let i=0;i<3;i++){const R0=20+i*10,s0=h.t*6+i;cx.moveTo(h.x+Math.cos(s0)*R0,h.y+Math.sin(s0)*R0);cx.arc(h.x,h.y,R0,s0,s0+2)}
    cx.strokeStyle=INK;cx.lineWidth=4.4;cx.stroke();cx.strokeStyle='#c9a7ff';cx.lineWidth=2.4;cx.stroke()}
  cx.restore();cx.globalAlpha=1}
function drawLasers(){for(const l of LAS){const ex=l.x+Math.cos(l.a)*l.len,ey=l.y+Math.sin(l.a)*l.len;
  if(l.t<l.warn){const p=l.t/l.warn,w=1.5+p*2;cx.setLineDash([10,8]);cx.lineDashOffset=-gT*60;cx.lineCap='butt';cx.beginPath();cx.moveTo(l.x,l.y);cx.lineTo(ex,ey);
    cx.globalAlpha=.6;cx.strokeStyle=INK;cx.lineWidth=w+2.4;cx.stroke();cx.globalAlpha=1;cx.strokeStyle=l.sw?`rgba(224,82,240,${.35+.5*p})`:`rgba(255,61,74,${.35+.5*p})`;cx.lineWidth=w;cx.stroke();cx.setLineDash([])}
  else{const a=l.sw?Math.min(1,(l.warn+l.act-l.t)/.25):1-(l.t-l.warn)/l.act;cx.globalAlpha=Math.max(0,a);cx.lineCap='round';cx.beginPath();cx.moveTo(l.x,l.y);cx.lineTo(ex,ey);
    cx.strokeStyle=INK;cx.lineWidth=l.w*1.5+6;cx.stroke();cx.strokeStyle=l.sw?'#e052f0':REDC;cx.lineWidth=l.w*1.5;cx.stroke();cx.strokeStyle='#fff3ee';cx.lineWidth=l.w*.45;cx.stroke();cx.lineCap='butt';cx.globalAlpha=1}}}

/* pickups (STYLE 4.4): every one a stamp from the toy atlas, baked once (gems 4 sizes, coins 4 spin frames per region because
   they carry their contact shadow, the heart, 10 star frames, the chest and its arrow); only the bob is live. Atlas keys are
   built once here, never per frame. */
const COINF=[1,.8,.6,.45],COINK=COINF.map((f,i)=>[0,1,2,3,4].map(b=>'pkCoin'+i+'|'+b)),STARK=Array.from({length:10},(_,i)=>'pkStar'+i);
const GEMP=s=>c=>{c.beginPath();c.moveTo(0,-1.4*s);c.lineTo(s,0);c.lineTo(0,1.4*s);c.lineTo(-s,0);c.closePath()};
function gemCell(s){return tSpr('pkGem'+s,2*s+4,2.8*s+6,c=>{const d=1.2;toyBody(c,GEMP(s),{r:s*1.2,col:'#22d3c5',hi:'#b5fff6',side:'#0f7f78',lw:1.2,d,spec:false,rim:false,y:d/2,fl:false});
  c.beginPath();c.moveTo(0,-1.4*s);c.lineTo(.42*s,-.12*s);c.lineTo(-s,0);c.closePath();c.fillStyle='#a6f6ee';c.fill();
  GEMP(s)(c);c.strokeStyle=INK;c.lineWidth=1.2;c.stroke()})}
/* a chunky coin turning about its upright axis: the face (half-width r*f, f never below .45) and beside it the rim band
   (2.3 sin), so the edge-on frames stay mostly gold (about 4.3 u of gold across at the thinnest); a light-gold ring on the face-on frame only */
function coinCell(fi,bi){return tSpr(COINK[fi][bi],13,14,c=>{const r=3.8,f=COINF[fi],a=r*f,t=2.3*Math.sqrt(1-f*f),d=1.5;
  c.globalAlpha=.38;c.drawImage(blobBuild(bi),-1.1*r,r+1.2-.45*r,2.2*r,.9*r);c.globalAlpha=1;
  const P=q=>{q.beginPath();q.ellipse(-t/2,0,a,r,0,Math.PI/2,Math.PI*1.5);q.lineTo(t/2,-r);q.ellipse(t/2,0,a,r,0,-Math.PI/2,Math.PI/2);q.closePath()};
  toyBody(c,P,{r,col:'#ffd030',hi:'#fff6b8',base:'#f0b020',side:'#c97f0a',lw:1.2,d,spec:false,rim:false,k:.7*f,y:d/2,fl:false});
  c.save();
  if(t>.1){P(c);c.clip();c.beginPath();c.rect(-t/2-a-2,-r-2,t+2*a+4,2*r+4);c.ellipse(-t/2,0,a,r,0,0,TAU);c.fillStyle='#f4b526';c.fill('evenodd')}
  else{c.beginPath();c.arc(-.3,-.3,r*.5,0,TAU);c.strokeStyle='#fff3a6';c.lineWidth=1.2;c.stroke()}
  c.restore();P(c);c.strokeStyle=INK;c.lineWidth=1.2;c.stroke()})}
function heartCell(){return tSpr('pkHeart',22,24,c=>{const d=2.4,lw=1.7,P=q=>heartPath(q,0,-d/2,16);
  c.strokeStyle=INK;c.lineWidth=2*lw;for(let k=0;k<=d;k+=.8){c.translate(0,k);P(c);c.stroke();c.translate(0,-k)}
  for(let k=d;k>=.5;k-=.5){c.translate(0,k);P(c);c.fillStyle='#c4122e';c.fill();c.translate(0,-k)}
  const g=c.createRadialGradient(-3,-5,0,-3,-5,12);g.addColorStop(0,'#ff9aa6');g.addColorStop(.45,'#ff3d55');g.addColorStop(1,'#c4122e');P(c);c.fillStyle=g;c.fill();
  c.strokeStyle=INK;c.lineWidth=lw;c.stroke();c.save();P(c);c.clip();c.translate(-1.5,-3.2);hiStroke(c,8,.9);c.restore()})}
function starCell(f){return tSpr(STARK[f],30,30,c=>{
  const a=f*TAU/50,P=q=>{q.beginPath();for(let i=0;i<10;i++){const rr2=i%2?5:11,b=a+i*Math.PI/5-Math.PI/2;q.lineTo(Math.cos(b)*rr2,Math.sin(b)*rr2)}q.closePath()};
  toyBody(c,P,{r:10,col:'#ffd030',hi:'#fff6b8',side:'#c97f0a',lw:1.7,d:2.5,k:1.4,ha:.9,rim:false,y:1.25,fl:false})})}
function chestCell(){return tSpr('pkChest',34,30,c=>{
  const box=q=>rrectC(q,-13,-10,26,20+4,4);c.strokeStyle=INK;c.lineWidth=3.6;box(c);c.stroke();
  /* front: planks; the bottom 4 u darker (the side band) */
  c.fillStyle='#8a4a14';box(c);c.fill();c.fillStyle='#b86a22';rrectC(c,-13,-10,26,20,4);c.fill();
  c.strokeStyle='#8a4a14';c.lineWidth=1.2;c.beginPath();c.moveTo(-12,2.5);c.lineTo(12,2.5);c.moveTo(-12,6.5);c.lineTo(12,6.5);c.stroke();
  /* lid top face */
  let g=c.createLinearGradient(0,-10,0,-2);g.addColorStop(0,'#ffd28a');g.addColorStop(.5,'#f0a64a');g.addColorStop(1,'#f0a64a');c.fillStyle=g;rrectC(c,-13,-10,26,8,4);c.fill();
  c.fillStyle='rgba(255,255,255,.55)';rrectC(c,-10,-8.6,20,1.8,.9);c.fill();
  c.fillStyle='#8a4a14';c.fillRect(-13,-2.6,26,1.2);
  /* gold strap and lock */
  c.fillStyle='#ffd030';c.fillRect(-13,-2,26,3.5);c.strokeStyle=INK;c.lineWidth=1.2;c.strokeRect(-12.4,-2,24.8,3.5);
  c.fillStyle='#fff0b0';rrectC(c,-3,-4.5,6,8,1.5);c.fill();c.stroke();c.fillStyle=INK;c.fillRect(-.6,-1.2,1.2,2.6);
  box(c);c.strokeStyle=INK;c.lineWidth=1.8;c.stroke()})}
function arrowCell(){return tSpr('pkArrow',16,14,c=>{c.beginPath();c.moveTo(-5,-4);c.lineTo(5,-4);c.lineTo(0,4);c.closePath();c.lineJoin='round';
  c.strokeStyle=INK;c.lineWidth=2.8;c.translate(0,1.2);c.stroke();c.fillStyle=INK;c.fill();c.translate(0,-1.2);c.stroke();c.fillStyle='#ffc21a';c.fill()})}
function drawPickups(){if(!PK.length)return;const bi=Math.max(0,R.biome)%FLOOR.length;cx.globalAlpha=1;
  for(const p of PK){
    if(p.t==='xp'){const s=2.8+Math.min(3,p.v*.4);tStamp(gemCell(clamp(Math.round(s),3,6)),p.x,p.y)}
    else if(p.t==='gold'){const q=Math.abs(Math.cos(gT*6+p.x));tStamp(coinCell(q>.875?0:q>.625?1:q>.375?2:3,bi),p.x,p.y)}
    else if(p.t==='heart'){shadowAt(cx,p.x+.8,p.y+9,7,3.2,.38);tStamp(heartCell(),p.x,p.y+Math.sin(gT*5)*2)}
    else if(p.t==='star'){shadowAt(cx,p.x+.5,p.y+10,12,4,.38);tStamp(starCell(Math.floor(((gT*3)%1.2566)/.12566)%10),p.x,p.y)}
    else if(p.t==='chest'){const y=p.y+Math.sin(gT*4)*3;shadowAt(cx,p.x+1,p.y+15,15,4.5,.38);tStamp(chestCell(),p.x,y);
      tStamp(arrowCell(),p.x,y-22-Math.abs(Math.sin(gT*5))*4)}}}

/* ---------- enemies ---------- */
/* Every kind is a chunky plastic toy (STYLE.md 3 and 5.1): its body is baked once per kind, size, frame and state into a cell of the
   shared enemy atlas at the screen's pixel scale (toyBody/toyFlat from toy.js: fat INK outline, a side band that drops straight down
   the screen, a toon-lit top face, one curved highlight stroke), so a crowd costs one image and one shadow stamp per enemy. The light
   never turns: kinds that turn are baked at 16 angles (A), drawn upright (F), or drawn upright with one live turning part (P).
   SPZ lets the review tools ask for sprites at another zoom. */
let g=cx,FLW=false,OLW=2.6,SPZ=0,sprK=0,sprB=-1,PF=0,PV=0,PA=0,PX=1,PY=1,PZ=0,PR=0;const SG=[-1,1],BONE='#fff3dc';
const K=c=>FLW?'#ffffff':c;
/* legacy helpers of the old outlined-creature look (kept for old tools; unused by the kinds) */
function gp(col,lw){g.fillStyle=K(col);g.fill();if(lw!==0){g.lineWidth=lw||OLW;g.stroke()}}
function ge(x,y,rx,ry,col,lw,rot){g.beginPath();g.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),rot||0,0,TAU);gp(col,lw)}
function gl(w){const a=arguments;g.beginPath();g.moveTo(a[1],a[2]);for(let i=3;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.lineWidth=w;g.stroke()}
function gq(w,x0,y0,xc,yc,x1,y1){g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(xc,yc,x1,y1);g.lineWidth=w;g.stroke()}
function gy(col,lw){const a=arguments;g.beginPath();g.moveTo(a[2],a[3]);for(let i=4;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();gp(col,lw)}
function gr(x,y,w,h,q,col,lw){g.beginPath();g.moveTo(x+q,y);g.arcTo(x+w,y,x+w,y+h,q);g.arcTo(x+w,y+h,x,y+h,q);g.arcTo(x,y+h,x,y,q);g.arcTo(x,y,x+w,y,q);g.closePath();gp(col,lw)}
function gb(col,w,x0,y0,xc,yc,x1,y1,ed){g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(xc,yc,x1,y1);g.lineWidth=w+(ed||2.8);g.stroke();g.strokeStyle=K(col);g.lineWidth=w;g.stroke();g.strokeStyle=INK}
function gk(col,w){const a=arguments;g.beginPath();g.moveTo(a[2],a[3]);for(let i=4;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.lineWidth=w+2;g.stroke();g.strokeStyle=K(col);g.lineWidth=w;g.stroke();g.strokeStyle=INK}
function gh(x,y,rx,ry,rot){if(FLW)return;g.fillStyle='rgba(255,255,255,.32)';g.beginPath();g.ellipse(x,y,rx,ry,rot||0,0,TAU);g.fill()}
function gu(col,bl){g.lineWidth=5.2;for(const b of bl){g.beginPath();g.ellipse(b[0],b[1],b[2],b[3],0,0,TAU);g.stroke()}g.fillStyle=K(col);for(const b of bl){g.beginPath();g.ellipse(b[0],b[1],b[2],b[3],0,0,TAU);g.fill()}}
/* legacy shape helpers of the old look (unused by the toy kinds; kept so older edits still merge). pC disc, pA ring, pP polygon
   (points in radii), pN rounded regular polygon, pR rounded box; ff fills, fL fills and lights the upper-left; cut chips a corner */
const LIT=.17;
/* shade() as a #rrggbb colour, so a shaded colour can be shaded again (the facet of a dark body) */
const ENSH={};
function enShade(col,t){const q=col+t;let v=ENSH[q];if(v)return v;const n=parseInt(col.slice(1),16),f=t<0?0:255,a=Math.abs(t),c=x=>Math.round(x+(f-x)*a);return ENSH[q]='#'+((1<<24)|(c(n>>16&255)<<16)|(c(n>>8&255)<<8)|c(n&255)).toString(16).slice(1)}
function pC(x,y,R){g.beginPath();g.arc(x,y,Math.max(.1,R),0,TAU)}
function pA(x,y,R,q){g.beginPath();g.arc(x,y,R,0,TAU);g.moveTo(x+q,y);g.arc(x,y,q,0,TAU,true)}
function pP(r,p){g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i]*r,p[i+1]*r);g.closePath()}
function pN(x,y,R,n,rot,q){const P=[];for(let i=0;i<n;i++){const a=rot+i*TAU/n;P.push(x+Math.cos(a)*R,y+Math.sin(a)*R)}pQ(P,q)}
/* a closed polygon with rounded corners (q the corner radius), points as a flat list in arena units */
function pQ(P,q){const n=P.length/2;g.beginPath();g.moveTo((P[2*n-2]+P[0])/2,(P[2*n-1]+P[1])/2);for(let i=0;i<n;i++){const j=(i+1)%n;g.arcTo(P[2*i],P[2*i+1],(P[2*i]+P[2*j])/2,(P[2*i+1]+P[2*j+1])/2,q)}g.closePath()}
function pR(x,y,w,h,q){g.beginPath();g.moveTo(x+q,y);g.arcTo(x+w,y,x+w,y+h,q);g.arcTo(x+w,y+h,x,y+h,q);g.arcTo(x,y+h,x,y,q);g.arcTo(x,y,x+w,y,q);g.closePath()}
function ff(col){g.fillStyle=K(col);g.fill()}
function fL(col,x,y,R,k){g.fillStyle=K(col);g.fill();if(FLW)return;g.save();g.clip();g.fillStyle=enShade(col,k==null?LIT:k);g.beginPath();g.arc(x-.55*R,y-.6*R,1.05*R,0,TAU);g.fill();g.restore()}
/* cut a polygon out of what is drawn so far (a chipped corner) */
function cut(r,p){g.save();g.globalCompositeOperation='destination-out';pP(r,p);g.fillStyle='#000';g.fill();g.restore()}
const eyeR=(q,r)=>Math.max(1.9,q[2]*r);
function gws(r,ey,col){for(const q of ey)ge(q[0]*r,q[1]*r,eyeR(q,r),eyeR(q,r),col||'#ffffff',1.3)}
/* sprites live on shared atlas pages (one texture, so a swarm is stamped in one batch), packed in shelves. Pages are 1024 px
   (at most 12; a cell too big for a page gets a canvas of its own): Chrome flushes a canvas mid-frame once the images one frame
   draws from pass about 32 MB, and two 2048 px pages (enemies + toy atlas) with the floor and page caches went over it. Each kind keeps a
   table from (size, frame, state, mode) to its cell; a cell is only as big as the drawing, measured once on a small probe */
const ATS=1024,ATL=[],SPR={size:0},SLN=[{c:null,x:0,y:0,h:0},{c:null,x:0,y:0,h:0},{c:null,x:0,y:0,h:0,pg:[]}];let prx=null;
function sprFlush(){for(const c of ATL)c.width=c.height=0;ATL.length=0;for(const k in CR)CR[k].m=null;for(const k in PART)PART[k].m=null;SPR.size=0;for(const L of SLN){L.c=null;L.x=L.y=L.h=0;if(L.pg)L.pg.length=0}}
/* lane 2 holds the shadowless squash cells (m&2, 2.0 squash): at most SQPG pages of its own; when full it drops only its own
   cells and reuses its first page, so a burst of hit squashes never forces a full sprFlush of the body atlas */
const SQPG=2;
function sprSqRecycle(L){for(const T of [CR,PART])for(const k in T){const M=T[k].m;if(M)for(const key of [...M.keys()])if(key&2){M.delete(key);SPR.size--}}
  for(let i=1;i<L.pg.length;i++){const j=ATL.indexOf(L.pg[i]);if(j>=0)ATL.splice(j,1);L.pg[i].width=L.pg[i].height=0}
  L.pg.length=1;L.c=L.pg[0];L.c.getContext('2d').clearRect(0,0,ATS,ATS);L.x=L.y=L.h=0}
/* two lanes, each on its own pages: bodies and live parts (0), hit-flash cells (1). The crowd then stamps from one page, so the
   y-sorted order does not swap textures between neighbours; only the few flashing enemies use the other page */
function sprCell(w,h,ln){if(w>ATS||h>ATS){if(ATL.length>=12)sprFlush();const c=document.createElement('canvas');c.width=w;c.height=h;ATL.push(c);return{c,x:1,y:1,w:w-2,h:h-2,ox:0,oy:0,aw:0,ah:0}}
  let L=SLN[ln|0];if(!L.c||L.x+w>ATS){L.x=0;L.y+=L.h;L.h=0}if(!L.c||L.y+h>ATS){if(L.pg&&L.pg.length>=SQPG){sprSqRecycle(L)}else{if(ATL.length>=12){sprFlush();L=SLN[ln|0]}L.c=document.createElement('canvas');L.c.width=L.c.height=ATS;ATL.push(L.c);if(L.pg)L.pg.push(L.c);L.x=L.y=L.h=0}}
  const o={c:L.c,x:L.x+1,y:L.y+1,w:w-2,h:h-2,ox:0,oy:0,aw:0,ah:0};L.x+=w;L.h=Math.max(L.h,h);return o}
/* the box a kind's drawing fills, over all its frames, in arena units [x0,y0,x1,y1]; angle kinds (C.a) get one box per angle
   (over that angle's frames), so a thin shape turned 45 degrees does not pay for the union of all 16 */
function sprBox(t,C,rq,v,f){const B=C.bb||(C.bb={}),af=C.a&&f!=null?f%C.a:-1,k=(rq<<4|v)*32+af+1;if(B[k])return B[k];
  if(!prx){const c=document.createElement('canvas');c.width=c.height=128;prx=c.getContext('2d',{willReadFrequently:true})}
  const r=rq/4,ext=r*C.x+5,sc=64/ext,o=g,fw=FLW;g=prx;FLW=false;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,128,128);g.setTransform(sc,0,0,sc,64,64);g.lineJoin=g.lineCap='round';g.strokeStyle=INK;g.setLineDash([]);g.globalAlpha=1;OLW=C.o||2.6;
  for(let q=0;q<(C.n||4);q++)if(af<0||q%C.a===af)C.d(r,q,v,'#888888');g=o;FLW=fw;
  const d=prx.getImageData(0,0,128,128).data;let x0=128,y0=128,x1=-1,y1=-1;
  for(let y=0,i=3;y<128;y++)for(let x=0;x<128;x++,i+=4)if(d[i]>6){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0){x0=y0=0;x1=y1=127}
  return B[k]=[(x0-64)/sc-1.2,(y0-64)/sc-1.2,(x1+1-64)/sc+1.2,(y1+1-64)/sc+1.2]}
/* m: 0 body, 1 hit flash (every K() fill white, INK stays); +2 the same without the baked contact shadow (the hit squash, sqPre). The flash uses the same frame f as the body, so a flashing enemy keeps
   its tilt, spin or angle. The contact shadow (STYLE 3.5: the region's blob, same place, size and alpha) is stamped into the cell
   under the body (shB), so a crowd costs one drawImage per enemy, not two; the cells follow the region (a region change rebuilds
   them). Hovering kinds, the Gem's hop and a Lander in the air keep a live stamp in drawShadows: their shadow stays on the ground. */
const shB=(C,v)=>!!C.cs&&!C.hv&&!C.fs&&v!==C.fv,sprBi=()=>Math.max(0,(typeof R!=='undefined'&&R&&R.biome)|0);
function spr(t,C,r,f,v,m){
  const q=SPZ||SC*DPR,bi=sprBi();if(q!==sprK||bi!==sprB){sprFlush();sprK=q;sprB=bi}
  const rq=Math.round(r*4),key=rq<<12|f<<6|v<<2|m,M=C.m||(C.m=new Map());let s=M.get(key);if(s)return s;
  let bb=sprBox(t,C,rq,v,f);const sb=!(m&2)&&shB(C,v),k4=rq/4,srx=sb?C.cs[0]*k4:0,sry=sb?C.cs[1]*k4:0,scx=.1*k4,scy=(C.sy||.78)*k4+(C.dp||0)/2;
  if(sb)bb=[Math.min(bb[0],scx-srx-.5),Math.min(bb[1],scy-sry-.5),Math.max(bb[2],scx+srx+.5),Math.max(bb[3],scy+sry+.5)];
  s=sprCell(Math.ceil((bb[2]-bb[0])*q)+2,Math.ceil((bb[3]-bb[1])*q)+2,m&2?2:m&1);
  s.ox=bb[0];s.oy=bb[1];s.aw=s.w/q;s.ah=s.h/q;
  const o=g;g=s.c.getContext('2d');g.save();g.beginPath();g.rect(s.x,s.y,s.w,s.h);g.clip();
  g.setTransform(q,0,0,q,s.x-bb[0]*q,s.y-bb[1]*q);g.lineJoin=g.lineCap='round';g.strokeStyle=INK;g.setLineDash([]);
  if(sb){if(!TBLOB||TBLOBI!==bi)blobBuild(bi);g.globalAlpha=.38;g.drawImage(TBLOB,scx-srx,scy-sry,2*srx,2*sry)}
  g.globalAlpha=1;OLW=C.o||2.6;FLW=(m&1)===1;C.d(k4,f,v,C.c||EN[t].col);FLW=false;
  g.restore();g=o;(C.m||(C.m=new Map())).set(key,s);SPR.size++;return s;
}
/* a pose is worked out once a frame, by the shadow pass, and kept on the enemy for the body pass */
let sprT=1,BK=1,BX=0,BY=0;
function baseT(){const m=cx.getTransform();BK=m.a;BX=m.e;BY=m.f}
function pose(e,C){if(e.pT===sprT){PF=e.pF;PV=e.pV;PA=e.pA;PX=e.pX;PY=e.pY;PZ=e.pZ;PR=e.pR;return}PF=PV=PA=PZ=PR=0;PX=PY=1;C.p(e,Math.atan2(hero.y-e.y,hero.x-e.x));e.pT=sprT;e.pF=PF;e.pV=PV;e.pA=PA;e.pX=PX;e.pY=PY;e.pZ=PZ;e.pR=PR}
/* the old look's pupils (no kind has eyes any more: owner rule; kept unused) */
function pupils(e,C,r,look){const ey=C.e;if(!ey)return;
  if(((e.t+e.seed*3)%4.6)<.12&&!(e.flash>0)){cx.fillStyle=C.lid||C.c||e.col;cx.strokeStyle=INK;cx.lineWidth=1.3;for(const q of ey){const er=eyeR(q,r);disc(q[0]*r,q[1]*r,er);cx.fill();cx.stroke();cx.beginPath();cx.moveTo(q[0]*r-er,q[1]*r);cx.lineTo(q[0]*r+er,q[1]*r);cx.stroke()}return}
  const la=PX<0?Math.PI-look+PA:look-PA,cl=Math.cos(la),sl=Math.sin(la);cx.fillStyle=INK;
  for(const q of ey){const er=eyeR(q,r);cx.beginPath();cx.arc(q[0]*r+cl*er*.38,q[1]*r+sl*er*.38,er*.55,0,TAU);cx.fill()}}
const nearH=(e,d)=>{const x=hero.x-e.x,y=hero.y-e.y;return x*x+y*y<d*d};

/* ---------- the enemies: one set of functions per kind ----------
   Look (STYLE.md 5.1): machines, toys, gems and blocks only; no faces, no eyes, no pairs of round shapes. Each kind has its own
   silhouette; colour comes second. Contract:
     poseX(e,look)   the ONLY place that reads the enemy (timers, state, facing, health) and turns it into drawing inputs:
                     PF frame, PV state, PA a small residual turn of the sprite (radians), PR the angle of a live part, PX/PY
                     stretch, PZ lift off the ground. look = the angle from the enemy to the comet.
     drawX(r,f,v,c)  bakes the body around (0,0) into the sprite context g, using only its arguments: r = hit radius, f = frame,
                     v = state, c = the kind's colour (EN.col). A-types get f = angle frame + 16 * PF and draw facing angle
                     (f%16) * TAU/16 (the path turns, the light does not). Every fill goes through K() (or toyBody/toyFlat) so the
                     hit flash works; everything stays inside r*C.x + 5 units.
   CR per kind: x reach in radii (probe bound), n frames (x angles), a 16 for angle kinds, cs contact-shadow radii [rx, ry] in r,
   dp side-band depth and sy the shadow's centre below the hit centre in r (default .78; both place the shadow), hv hovering (fainter
   live shadow), fs a live shadow (the Gem hops), fv the state whose shadow is live (the Lander in the air); every other shadow is baked, u/l live parts under/over the sprite (P-types: drawn every
   frame with toyFlat at angle PR in a translate + scale frame; Orbiter's l is drawn in its turned frame), ui(r,a) the live part for
   the How-to picture, ia its angle there. */
const A16=TAU/16;
/* a rounded polygon through points Q ([[x,y],...], arena units); cr = corner radius */
function rpolyA(c,Q,cr){const n=Q.length;c.beginPath();c.moveTo((Q[n-1][0]+Q[0][0])/2,(Q[n-1][1]+Q[0][1])/2);
  for(let i=0;i<n;i++){const a=Q[i],b=Q[(i+1)%n];c.arcTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2,cr||0)}c.closePath()}
/* the same from unit points P scaled by s and turned by rot */
function rpoly(c,P,s,rot,cr){const co=Math.cos(rot||0),si=Math.sin(rot||0);rpolyA(c,P.map(p=>[(p[0]*co-p[1]*si)*s,(p[0]*si+p[1]*co)*s]),cr)}
/* the silhouette ink and the side band of a toy (toyBody steps 2-3), for kinds that paint their own top face (facets) */
function tSide(c,path,d,lw,side){c.save();c.translate(0,-d/2);c.lineJoin=c.lineCap='round';c.strokeStyle=INK;c.lineWidth=2*lw;
  const fd=Math.floor(d);for(let q=0;q<=fd;q++){c.translate(0,q);path(c);c.stroke();c.translate(0,-q)}if(d>fd){c.translate(0,d);path(c);c.stroke();c.translate(0,-d)}
  if(d>0){c.fillStyle=K(side);for(let q=d;q>=.5;q-=.5){c.translate(0,q);path(c);c.fill();c.translate(0,-q)}}c.restore()}
/* fill the current path, then an INK outline */
function fillInk(c,col,lw){c.fillStyle=K(col);c.fill();c.strokeStyle=INK;c.lineWidth=lw;c.stroke()}
/* the top face of a toy sits d/2 above its centre: draw details there */
function onTop(d,fn){g.save();g.translate(0,-d/2);g.lineJoin=g.lineCap='round';fn();g.restore()}

/* Mote (mite): the basic swarm chaser, the most numerous enemy. A small glossy violet cube; 3 tilts (by seed), so a crowd is not
   a grid of copies but stays calm and costs one stamp each */
const MOTE_T=[-.22,0,.22];
function poseMite(e,look){PF=((e.seed||0)*7|0)%3}
function drawMite(r,f,v,c){const h=.86*r,t=MOTE_T[f%3];
  toyBody(g,q=>{q.save();q.rotate(t);rrectC(q,-h,-h,2*h,2*h,.3*r);q.restore()},{r,col:c,hi:'#e0c8ff',base:'#7042b8',side:'#4a2296',lw:1.6,d:2.5})}

/* Dart (runner): a fast chaser that weaves; baked at 16 angles, the weave shows as the residual turn. A pink arrowhead with two
   speed lines behind it */
function poseRunner(e,look){PA=e.face+.28*Math.cos(e.t*7+e.seed)}
const DARTP=[[1,0],[-.75,.62],[-.38,0],[-.75,-.62]];
function drawRunner(r,f,v,c){const a=(f&15)*A16,co=Math.cos(a),si=Math.sin(a),d=2,P=(x,y)=>[x*co-y*si,x*si+y*co];
  onTop(d,()=>{g.beginPath();for(const s of SG){const p0=P(-1.0*r,s*.5*r),p1=P(-2.2*r,s*.5*r);g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1])}
    g.strokeStyle=INK;g.lineWidth=3.2;g.stroke();g.strokeStyle=K(hexA(ENW,.85));g.lineWidth=1.6;g.stroke()});
  const body=q=>polyAt(q,0,0,1.5*r,a,DARTP);
  toyBody(g,body,{r,col:c,hi:'#ffd6ea',base:'#b83578',side:'#a3125e',lw:1.7,d,k:.12*r,spec:false});
  /* the ridge highlight, on whichever flank faces the light */
  if(!FLW)onTop(d,()=>{const sd=(.6*si-.8*co)>0?1:-1,p0=P(.94*r,0),p1=P(-.25*r,sd*.33*r);g.save();body(g);g.clip();g.beginPath();g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1]);
    g.strokeStyle='rgba(255,230,242,.9)';g.lineWidth=1.4;g.stroke();g.restore()})}

/* Gunner (spitter): keeps its distance and fires slow orbs. A steel octagon turret base (the sprite); its barrel (live, over the
   base) turns to the comet and a glossy yellow dome caps the barrel's root. v 1-3: the last TELL.spit s before a shot, the dome heats up in three steps and a glow grows at the
   muzzle. Squashed for .22 s after a shot */
const GUN_DOME=['#ffc21a','#ffd65a','#ffe98f','#fff6d0'];
function poseSpitter(e,look){PR=look;if(e.cd<TELL.spit)PV=1+Math.min(2,(1-e.cd/TELL.spit)*3|0);const q=e.t-(e.lsT||-9);if(q<.22){PX=.82+q*.8;PY=1.12-q*.5}}
function drawSpitter(r,f,v,c){
  toyBody(g,q=>rngon(q,0,0,1.33*r,8,Math.PI/8,.33*r),{r:1.33*r,col:'#7d88a6',hi:'#d8def0',side:'#3b4360',lw:2,d:4,spec:false,gloss:true});
  onTop(4,()=>{g.beginPath();g.arc(0,-.25*r,.86*r,0,TAU);g.fillStyle=K('#5f6a88');g.fill()})}
/* the dome, centred on its own middle (top face 1.25 u above it); v 3 adds a hot ring */
function gunDomeDraw(c,r,v,fl){toyBody(c,q=>{q.beginPath();q.arc(0,0,.8*r,0,TAU)},{r:.8*r,col:GUN_DOME[v&3],hi:'#fff3b0',base:'#ea8f1a',side:'#b36a00',lw:2,d:2.5,fl});
  if(v===3&&!fl){c.beginPath();c.arc(0,-1.25,.8*r+2.4,0,TAU);c.strokeStyle=INK;c.lineWidth=3.2;c.stroke();c.strokeStyle=ENW;c.lineWidth=1.4;c.stroke()}}
/* the barrel and its muzzle cap, turned to rot; the drop and the light stay screen-aligned (toyFlat). Baked at 16 angles (PART) */
function gunBarrel(c,r,rot,fl){
  toyFlat(c,q=>rrectC(q,.17*r,-.38*r,1.91*r,.76*r,.25*r),{col:'#5a6280',dark:'#3c4460',side:'#3b4360',lw:2,drop:2,rot,fl});
  toyFlat(c,q=>rrectC(q,1.58*r,-.5*r,.59*r,r,.22*r),{col:'#ffc21a',dark:'#ea8f1a',lw:1.6,rot,fl})}
/* live: the baked barrel (turned by its small residual), the wind-up glow at the muzzle (1 path), the dome stamp over its root */
function liveSpitter(e,look,r,fl){cx.translate(0,-2);partStamp(PART.gun,'spitter',r,PR,0,fl);
  if(PV>=1){cx.beginPath();cx.arc(Math.cos(PR)*2.2*r,Math.sin(PR)*2.2*r,(.12+.08*PV)*r,0,TAU);cx.fillStyle=fl?'#ffffff':'#fff6d0';cx.fill();cx.strokeStyle=INK;cx.lineWidth=1.2;cx.stroke()}
  cx.translate(0,-1.25-.25*r);const s=spr('spitter',PART.dome,r,0,PV,fl?1:0);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah);cx.translate(0,3.25+.25*r)}

/* Anvil (brute): a heavy chaser the comet bounces off. An armoured steel block on two treads (an H from above) with an orange
   hazard band and a vent. v 1 below half health (a corner chipped off, a crack, the vent glows orange), 2 below a quarter (the band
   chipped too, a second crack, the vent goes dark) */
function poseBrute(e,look){PV=e.hp<e.maxHp*.25?2:e.hp<e.maxHp*.5?1:0;PY=1+.025*Math.sin(e.t*3+e.seed)}
function anvilCut(r,d,P,E){g.save();g.globalCompositeOperation='destination-out';rpolyA(g,P,0);g.fillStyle='#000';g.fill();
  g.globalCompositeOperation='source-atop';g.beginPath();g.moveTo(E[0][0],E[0][1]);g.lineTo(E[1][0],E[1][1]);g.strokeStyle=INK;g.lineWidth=4.8;g.stroke();g.restore()}
function drawBrute(r,f,v,c){const d=7,lw=2.4,hb=.85*r,bh=.47*r;
  const body=q=>rrectC(q,-r,-hb,2*r,2*hb,.42*r);
  toyBody(g,body,{r,col:'#8e9ab8',hi:'#e2e8f8',base:'#6a7290',side:'#454d6c',lw,d,spec:false,gloss:true});
  onTop(d,()=>{
    /* hazard band along the front of the top face */
    g.save();body(g);g.clip();const y0=hb-bh;g.fillStyle=K('#ff8a1e');g.fillRect(-r-1,y0,2*r+2,bh+1);
    if(!FLW){g.beginPath();for(let x=-1.6*r;x<1.4*r;x+=.41*r){g.moveTo(x,hb+1);g.lineTo(x+.2*r,hb+1);g.lineTo(x+.2*r+.5*bh,y0);g.lineTo(x+.5*bh,y0);g.closePath()}g.fillStyle=INK;g.fill()}
    g.beginPath();g.moveTo(-r,y0);g.lineTo(r,y0);g.strokeStyle=INK;g.lineWidth=1.6;g.stroke();g.restore();
    /* the vent: three slots, the middle one glowing */
    g.fillStyle=INK;
    for(const y of [-.5,-.28,-.06]){rrectC(g,-.45*r,(y-.065)*r,.9*r,.13*r,.06*r);g.fill()}
    const gw=Math.max(1.2,.05*r);rrectC(g,-.33*r,-.28*r-gw/2,.66*r,gw,gw/2);g.fillStyle=K(v===2?'#b84d0a':v===1?'#ff8a1e':'#ffe08a');g.fill();
    /* four corner rivets (a rectangle of four, never a pair) */
    g.beginPath();for(const p of [[-.72,-.62],[.72,-.62],[-.72,.2],[.72,.2]]){g.moveTo(p[0]*r+.1*r,p[1]*r);g.arc(p[0]*r,p[1]*r,.1*r,0,TAU)}g.fillStyle=INK;g.fill();
    g.beginPath();for(const p of [[-.72,-.62],[.72,-.62],[-.72,.2],[.72,.2]]){g.moveTo(p[0]*r+.05*r,p[1]*r);g.arc(p[0]*r,p[1]*r,.05*r,0,TAU)}g.fillStyle=K('#c8cfe0');g.fill();
    if(v){anvilCut(r,d,[[.62*r,-hb-3],[r+3,-hb-3],[r+3,-hb+.38*r]],[[.62*r,-hb-1],[r+1,-hb+.36*r]]);
      g.beginPath();g.moveTo(.68*r,-.6*r);g.lineTo(.5*r,-.44*r);g.lineTo(.56*r,-.24*r);g.lineTo(.34*r,-.1*r);g.strokeStyle=INK;g.lineWidth=1.4;g.stroke()}
    if(v>1){anvilCut(r,d,[[-r-3,hb-.3*r],[-r-3,hb+d+3],[-.6*r,hb+d+3]],[[-r-1,hb-.28*r],[-.62*r,hb+d+1]]);
      g.beginPath();g.moveTo(-.7*r,.3*r);g.lineTo(-.52*r,.16*r);g.lineTo(-.58*r,-.02*r);g.lineTo(-.36*r,-.14*r);g.strokeStyle=INK;g.lineWidth=1.4;g.stroke()}});
  /* the treads go on last, so a chip cuts only the body */
  for(const s of SG){const tx=s*1.11*r;
    toyBody(g,q=>rrectC(q,-.16*r,-.95*r,.32*r,1.9*r,.12*r),{r:.6*r,col:'#4c5574',hi:'#7a84a6',side:'#2e3450',lw,d,spec:false,gloss:false,x:tx});
    onTop(d,()=>{g.save();rrectC(g,tx-.16*r,-.95*r,.32*r,1.9*r,.12*r);g.clip();g.beginPath();for(let i=1;i<=5;i++){const y=-.95*r+i*1.9*r/6;g.moveTo(tx-.2*r,y);g.lineTo(tx+.2*r,y)}g.strokeStyle=INK;g.lineWidth=1.2;g.stroke();g.restore()})}}

/* Bomber (bomber): explodes when it dies. A red cherry bomb with a steel cap and a lit fuse. v 1 while the comet is within
   TELL.bombNear: red-hot with a white-hot rim, a big spark and a faster pulse (pose); drawGround marks the real blast zone */
function poseBomber(e,look){const n=nearH(e,TELL.bombNear);PV=n?1:0;PF=(gT*(n?18:7)+e.seed)%4|0;const k=1+(n?.07:.03)*Math.sin(gT*(n?30:8)+e.seed);PX=PY=k}
const BOMB_S=[1,1.25,1,.8];
function drawBomber(r,f,v,c){const d=2.5,R=.85*r,p=v===1;
  toyBody(g,q=>{q.beginPath();q.arc(0,0,R,0,TAU)},{r:R,col:p?'#ff6a5a':c,hi:p?'#fff0d8':'#ffb0b0',base:'#b82c35',side:'#8c1222',lw:2,d});
  onTop(d,()=>{
    if(p){g.beginPath();g.arc(0,0,.97*r,0,TAU);g.strokeStyle=K(ENW);g.lineWidth=2.2;g.stroke();g.beginPath();g.arc(0,0,1.11*r,0,TAU);g.strokeStyle=INK;g.lineWidth=1.6;g.stroke()}
    g.save();g.translate(.42*r,-.86*r);g.rotate(.5);rrectC(g,-.27*r,-.23*r,.54*r,.46*r,.12*r);fillInk(g,'#5a6280',1.6);g.restore();
    g.beginPath();g.moveTo(.54*r,-1.08*r);g.quadraticCurveTo(.69*r,-1.54*r,1.0*r,-1.46*r);g.strokeStyle=INK;g.lineWidth=3.2;g.stroke();g.strokeStyle=K('#e8d3a8');g.lineWidth=1.5;g.stroke();
    const s=(p?.7:.38)*r*BOMB_S[f&3],X=1.04*r,Y=-1.5*r;
    sparkPath(g,X+(p?.5:0),Y+(p?.8:0),s+(p?2:1.4));g.fillStyle=INK;g.fill();
    sparkPath(g,X,Y,s);g.fillStyle=K('#ffe14a');g.fill();sparkPath(g,X,Y,s*.5);g.fillStyle=K('#fff6c0');g.fill()})}

/* Lancer (dasher): stops, aims for TELL.aim s, lunges. A blue drill-lance; the pose coils it while it aims and stretches it in the
   lunge; the aim line is drawn by drawBody */
function poseDasher(e,look){PA=e.face;if(e.st===1){const q=1-e.stT/TELL.aim;PX=1-.22*q;PY=1+.2*q+.04*Math.sin(gT*50)}else if(e.st===2){PX=1.25;PY=.8}}
function drawDasher(r,f,v,c){const a=(f&15)*A16,d=3,co=Math.cos(a),si=Math.sin(a);
  const body=q=>{q.save();q.rotate(a);q.beginPath();q.moveTo(1.64*r,0);q.lineTo(-.55*r,.62*r);q.arc(-.55*r,0,.62*r,Math.PI/2,1.5*Math.PI);q.closePath();q.restore()};
  /* the steel motor housing (the round rear) under the blue drill cone */
  toyBody(g,q=>{q.beginPath();q.arc(0,0,.62*r,0,TAU)},{r:.62*r,col:'#8e9ab8',hi:'#e2e8f8',base:'#6a7290',side:'#454d6c',lw:2,d,spec:false,gloss:true,x:-.55*r*co,y:-.55*r*si});
  toyBody(g,q=>{q.save();q.rotate(a);q.beginPath();q.moveTo(1.64*r,0);q.lineTo(-.45*r,.6*r);q.lineTo(-.45*r,-.6*r);q.closePath();q.restore()},{r,col:c,hi:'#c8e8ff',base:'#1e75b8',side:'#175a8c',lw:2,d});
  onTop(d,()=>{g.save();body(g);g.clip();g.rotate(a);
    g.fillStyle=K('#a3aec8');g.fillRect(-.47*r,-r,.22*r,2*r);g.beginPath();g.moveTo(-.25*r,-r);g.lineTo(-.25*r,r);g.strokeStyle=INK;g.lineWidth=1.4;g.stroke();
    g.beginPath();for(const x of [.08,.52,.96]){g.moveTo((x-.16)*r,-.8*r);g.lineTo((x+.16)*r,.8*r)}g.strokeStyle=INK;g.lineWidth=2.4;g.stroke();g.strokeStyle=K(ENW);g.lineWidth=1.2;g.stroke();
    g.restore();body(g);g.strokeStyle=INK;g.lineWidth=2;g.stroke()})}

/* Splitter (splitter): breaks into three Motes when it dies, so the body is three outward-pointing blades with gaps that breathe
   apart and close (6 frames): it reads "about to split into three". A small residual wobble */
const SPL_G=[.16,.20,.24,.28,.24,.20];
function poseSplitter(e,look){PA=Math.sin(e.t*.8+e.seed)*.18;PF=(e.t*6+e.seed)%6|0}
function drawSplitter(r,f,v,c){const gp=SPL_G[f%6]*r,D0=.28*r+gp,T=1.12*r+gp;
  for(const a of [-Math.PI/2,Math.PI*5/6,Math.PI/6]){const co=Math.cos(a),si=Math.sin(a),m=(2*D0+T)/3,mx=co*m,my=si*m,
      Q=[[D0*co+.5*r*si-mx,D0*si-.5*r*co-my],[T*co-mx,T*si-my],[D0*co-.5*r*si-mx,D0*si+.5*r*co-my]];
    toyBody(g,q=>rpolyA(q,Q,.14*r),{r:.5*r,col:a<0?'#e57bff':c,hi:'#f2c4ff',base:'#9c37b8',side:'#6a1a8c',lw:2,d:3,x:mx,y:my})}}

/* Warden (warden): blocks every hit from the front (1.05 rad each side of its facing). A blue hex capsule with a rank emblem,
   behind a white arc shield (live, C.l) that covers exactly the blocking arc and turns to e.face. v 1 held (frozen, stunned or in a
   Still Wave: the plate frosts over and cracks), 2 the last Warden of a wave (amber plate, one long crack) */
function poseWarden(e,look){PR=e.face;PV=e.stun>0||e.frz>0||(stillNow&&!e.thaw)?1:e.lone?2:0}
function drawWarden(r,f,v,c){const d=3;
  toyBody(g,q=>rngon(q,0,0,.77*r/.866,6,Math.PI/6,.23*r),{r,col:c,hi:'#c9d0ff',base:'#3542b8',side:'#1f2a99',lw:2,d});
  onTop(d,()=>{g.beginPath();for(const oy of [-.07*r,.13*r]){g.moveTo(-.24*r,.08*r+oy);g.lineTo(0,-.14*r+oy);g.lineTo(.24*r,.08*r+oy)}g.strokeStyle=INK;g.lineWidth=Math.max(1.2,.13*r);g.stroke()})}
const WPF=['#eef3ff','#bfeaff','#ffd9a0'],WPL=['#7fd8ff',ENW,'#ffb347'];
/* the shield plate: annulus 1.06r..1.38r over rot -1.05..+1.05 exactly, dropped 3 u straight down (6-8 path ops) */
function wPlate(c,r,rot,pv,fl){const a0=rot-1.05,a1=rot+1.05,P=()=>{c.beginPath();c.arc(0,0,1.38*r,a0,a1);c.arc(0,0,1.06*r,a1,a0,true);c.closePath()};
  c.save();c.lineJoin=c.lineCap='round';c.setLineDash([]);
  c.translate(0,3);P();c.strokeStyle=INK;c.lineWidth=3.8;c.stroke();c.fillStyle=fl?'#ffffff':'#6f7fa6';c.fill();c.translate(0,-3);
  P();c.fillStyle=fl?'#ffffff':WPF[pv]||WPF[0];c.fill();c.strokeStyle=INK;c.lineWidth=1.9;c.stroke();
  if(!fl){c.beginPath();c.arc(0,0,1.22*r,a0+.12,a1-.12);c.strokeStyle=WPL[pv]||WPL[0];c.lineWidth=1.6;c.stroke();
    if(pv===1){c.beginPath();for(const s of [-.4,.4]){const a=rot+s;c.moveTo(Math.cos(a)*1.09*r,Math.sin(a)*1.09*r);c.lineTo(Math.cos(a+.09)*1.19*r,Math.sin(a+.09)*1.19*r);c.lineTo(Math.cos(a-.05)*1.27*r,Math.sin(a-.05)*1.27*r);c.lineTo(Math.cos(a+.05)*1.35*r,Math.sin(a+.05)*1.35*r)}c.strokeStyle='#5f9fd0';c.lineWidth=1.2;c.stroke()}
    else if(pv===2){c.beginPath();const a=rot+.15;c.moveTo(Math.cos(a)*1.09*r,Math.sin(a)*1.09*r);c.lineTo(Math.cos(a+.17)*1.2*r,Math.sin(a+.17)*1.2*r);c.lineTo(Math.cos(a+.05)*1.28*r,Math.sin(a+.05)*1.28*r);c.lineTo(Math.cos(a+.27)*1.35*r,Math.sin(a+.27)*1.35*r);c.strokeStyle='#c27a2c';c.lineWidth=1.4;c.stroke()}}
  c.restore()}
function liveWarden(e,look,r,fl){partStamp(PART.plate,'warden',r,PR,PV,fl)}

/* Thorn (thorn): hitting it hurts the comet unless the hit kills. A spike mine: a steel core ringed by eight red cones (each lit on
   the side that faces the light); 6 frames turn the spikes, the core stays still. v 1 while the comet is within TELL.thornNear:
   longer spikes with hot pale tips */
function poseThorn(e,look){PV=nearH(e,TELL.thornNear)?1:0;PF=(e.t*(PV?16:5)+e.seed)%6|0}
const THT=['#ee2a3e','#ff3046','#ff8a95'];
function drawThorn(r,f,v,c){const d=2.5,L=(v?1.6:1.28)*r,B=.55*r,w=.36*r,o=(f%6)*TAU/48,S=[];
  for(let i=0;i<8;i++){const a=o+i*TAU/8;S.push([a,Math.cos(a),Math.sin(a)])}
  const sp=q=>{q.beginPath();for(const s of S){const co=s[1],si=s[2];q.moveTo(co*B-si*w,si*B+co*w);q.lineTo(co*L,si*L);q.lineTo(co*B+si*w,si*B-co*w);q.closePath()}};
  tSide(g,sp,d,2,'#8c1a27');
  onTop(d,()=>{for(const s of S){const co=s[1],si=s[2];for(const k of SG){g.beginPath();g.moveTo(co*B,si*B);g.lineTo(co*B-k*si*w,si*B+k*co*w);g.lineTo(co*L,si*L);g.closePath();g.fillStyle=K(THT[facetTone(s[0]+k*Math.PI/2)]);g.fill()}}
    if(v){g.beginPath();const b=B+.75*(L-B),hw=.25*w;for(const s of S){const co=s[1],si=s[2];g.moveTo(co*b-si*hw,si*b+co*hw);g.lineTo(co*L,si*L);g.lineTo(co*b+si*hw,si*b-co*hw);g.closePath()}g.fillStyle=K('#fff0f0');g.fill()}
    sp(g);g.strokeStyle=INK;g.lineWidth=1.4;g.stroke()});
  /* the steel core sits flat on the spikes (no side band: a dark crescent under a dotted disc reads as a mouth) with one hex nut */
  toyBody(g,q=>{q.beginPath();q.arc(0,0,.62*r,0,TAU)},{r:.62*r,col:'#8b97b3',hi:'#e2e7f2',side:'#4c5362',lw:2,d:0,y:-d/2});
  onTop(d,()=>{rngon(g,0,0,.25*r,6,Math.PI/6,.04*r);fillInk(g,'#c8cfe0',1.4)})}

/* Mender (shaman): heals nearby enemies every 3-4 s. A hovering mint plus sign with one pale centre disc; v 1: the last TELL.heal s
   before a heal, it lights up with four ticks (drawBody adds the pulse ring) */
function poseShaman(e,look){PV=e.cd<TELL.heal?1:0;PZ=Math.sin(e.t*2.6+e.seed)*1.5}
function drawShaman(r,f,v,c){const d=3,a=1.14*r,b=.42*r,Q=[[-b,-a],[b,-a],[b,-b],[a,-b],[a,b],[b,b],[b,a],[-b,a],[-b,b],[-a,b],[-a,-b],[-b,-b]];
  toyBody(g,q=>rpolyA(q,Q,.2*r),{r,col:v?'#8cf5d6':c,hi:'#c8fff0',base:'#21a67f',side:'#11806a',lw:2,d});
  onTop(d,()=>{if(v){g.beginPath();for(const p of [[0,-1],[1,0],[0,1],[-1,0]]){g.moveTo(p[0]*.5*r,p[1]*.5*r);g.lineTo(p[0]*.92*r,p[1]*.92*r)}g.strokeStyle=INK;g.lineWidth=2.8;g.stroke();g.strokeStyle=K(ENW);g.lineWidth=1.4;g.stroke()}
    g.beginPath();g.arc(0,0,.38*r,0,TAU);fillInk(g,ENW,1.2)})}

/* Pylon (totem): does not move, fires a ring of shots. A tripod pylon: a triangle base on three socket feet, a smaller top tier and
   a hub; v 1: the last TELL.totem s before it fires, the sockets and the hub light up (drawBody adds the closing ring) */
function poseTotem(e,look){PV=e.cd<TELL.totem?1:0;PY=1+.02*Math.sin(e.t*2.2+e.seed)}
function drawTotem(r,f,v,c){const d=6;
  toyBody(g,q=>rngon(q,0,0,1.12*r,3,0,.3*r),{r:1.12*r,col:'#8a70c8',hi:'#b9a5ee',side:'#5e4aa0',lw:2,d,spec:false});
  for(const a of [-Math.PI/2,Math.PI*5/6,Math.PI/6]){const x=Math.cos(a)*r,y=Math.sin(a)*r,h=.18*r;
    toyBody(g,q=>{q.save();q.rotate(a);rrectC(q,-h,-h,2*h,2*h,.08*r);q.restore()},{r:.3*r,col:'#7059b4',hi:'#a892e6',side:'#4a3a86',lw:2,d,spec:false,x,y});
    onTop(d,()=>{g.save();g.translate(x,y);g.rotate(a);rrectC(g,-.08*r,-.08*r,.16*r,.16*r,.03*r);if(v)fillInk(g,'#ffd030',1.2);else{g.fillStyle=INK;g.fill()}g.restore()})}
  toyBody(g,q=>rngon(q,0,0,.72*r,3,0,.2*r),{r:.72*r,col:c,hi:'#e6dcff',base:'#8f72d0',side:'#5a4796',lw:1.6,d:2,y:-d/2-1});
  /* the hub: a small emitter prism (a triangle like the tiers, never a disc: a pale disc in a hooded triangle reads as a face) */
  g.save();g.translate(0,-d/2-2);rngon(g,0,.02*r,.24*r,3,0,.05*r);fillInk(g,v?ENW:'#d4c0ff',1.4);g.restore()}

/* Seer (seer): charges a beam that hurts even a fast comet. A hovering pink crystal, four facets lit from the top-left; v 1 while
   charging, it brightens and a pale core shows (the warning line is drawLasers) */
function poseSeer(e,look){PV=e.chg>0?1:0;PZ=Math.sin(e.t*3+e.seed)*1.6}
const SEERF=['#ffd6f2','#ff8ad8','#e06cbf','#b04a96'];
function drawSeer(r,f,v,c){const H=1.38*r,W=.92*r,D=q=>{q.beginPath();q.moveTo(0,-H);q.lineTo(W,0);q.lineTo(0,H);q.lineTo(-W,0);q.closePath()};
  D(g);g.strokeStyle=INK;g.lineWidth=4;g.stroke();
  const F=[[[0,-H],[-W,0]],[[0,-H],[W,0]],[[-W,0],[0,H]],[[W,0],[0,H]]];
  F.forEach((p,i)=>{g.beginPath();g.moveTo(0,0);g.lineTo(p[0][0],p[0][1]);g.lineTo(p[1][0],p[1][1]);g.closePath();g.fillStyle=K(v?toneH(SEERF[i],.4):SEERF[i]);g.fill()});
  g.beginPath();g.moveTo(0,-H);g.lineTo(0,H);g.moveTo(-W,0);g.lineTo(W,0);g.strokeStyle=INK;g.lineWidth=1.2;g.stroke();
  if(v){const k=.45;g.beginPath();g.moveTo(0,-H*k);g.lineTo(W*k,0);g.lineTo(0,H*k);g.lineTo(-W*k,0);g.closePath();fillInk(g,ENW,1.2)}
  D(g);g.strokeStyle=INK;g.lineWidth=2;g.stroke()}

/* Orbiter (orbiter): circles the comet and fires bursts inward. An orange crescent satellite dish (baked at 16 angles) open toward
   the comet, with three lamp slots on its back; the live muzzle shows during a burst */
function poseOrbiter(e,look){PA=look}
function drawOrbiter(r,f,v,c){const a=(f&15)*A16,d=3,ao=.676,ai=1.035;
  const body=q=>{q.save();q.rotate(a);q.beginPath();q.arc(0,0,1.1*r,ao,TAU-ao);q.arc(.45*r,0,.8*r,-ai,ai,true);q.closePath();q.restore()};
  toyBody(g,body,{r,col:c,hi:'#ffc49a',base:'#d94a14',side:'#8a2a0e',lw:2,d});
  onTop(d,()=>{g.rotate(a);for(const b of [-110,180,110]){const t=b*Math.PI/180;g.save();g.translate(Math.cos(t)*.86*r,Math.sin(t)*.86*r);g.rotate(t+Math.PI/2);rrectC(g,-.18*r,-.09*r,.36*r,.18*r,.09*r);fillInk(g,ENW,1.2);g.restore()}})}
function liveOrbiter(e,look,r,fl){if(e.bn>0){cx.beginPath();cx.arc(1.32*r,0,.3*r,0,TAU);cx.fillStyle=fl?'#ffffff':'#fff6c0';cx.fill();cx.strokeStyle=INK;cx.lineWidth=1.2;cx.stroke()}}

/* Drain (leech): a fast chaser that steals a flick charge from a slow comet and dies. An upright slate U-magnet with gold pole tips
   and a pulsing field above them (6 frames) */
function poseLeech(e,look){PF=(e.t*12+e.seed)%6|0}
function drawLeech(r,f,v,c){const d=2.5,O=.9*r,I=.38*r,top=-.85*r,cy=-.05*r;
  const U=q=>{q.beginPath();q.moveTo(-O,top);q.lineTo(-O,cy);q.arc(0,cy,O,Math.PI,0,true);q.lineTo(O,top);q.lineTo(I,top);q.lineTo(I,cy);q.arc(0,cy,I,0,Math.PI);q.lineTo(-I,top);q.closePath()};
  toyBody(g,U,{r,col:c,hi:'#b8c0d8',base:'#353b51',side:'#22273a',lw:1.7,d});
  onTop(d,()=>{g.save();U(g);g.clip();g.fillStyle=K('#ffd030');g.fillRect(-O-2,top-2,2*O+4,.3*r+2);
      if(!FLW){g.fillStyle='#fff6b8';g.fillRect(-O,top,.22*r,.3*r);g.fillRect(I,top,.22*r,.3*r)}
      g.beginPath();g.moveTo(-O,top+.3*r);g.lineTo(O,top+.3*r);g.strokeStyle=INK;g.lineWidth=1.2;g.stroke();g.restore();
    U(g);g.strokeStyle=INK;g.lineWidth=1.7;g.stroke();
    g.beginPath();for(const k of [.22,.42]){const R=(k+.04*(f%6))*r;g.moveTo(Math.cos(-2.5)*R,top+Math.sin(-2.5)*R);g.arc(0,top,R,-2.5,-.64)}
    g.strokeStyle=INK;g.lineWidth=2.6;g.stroke();g.strokeStyle=K('#ffd030');g.lineWidth=1.4;g.stroke()})}

/* Phantom (phantom): every few seconds cannot be hit and cannot hurt for 1.3 s. A pale four-point star that turns (6 frames);
   v 1 while faded: no ink, no side band, only a faint fill and a dashed outline (drawBody also fades it; no shadow) */
function posePhantom(e,look){PF=(e.t*7+e.seed)%6|0;PV=e.eth?1:0;PZ=Math.sin(e.t*2.4+e.seed)*1.8}
function drawPhantom(r,f,v,c){const o=(f%6)*Math.PI/12,a=1.34*r,k=.42*r,d=2.5;
  const S=q=>{q.save();q.rotate(o);q.beginPath();q.moveTo(a,0);q.quadraticCurveTo(k,k,0,a);q.quadraticCurveTo(-k,k,-a,0);q.quadraticCurveTo(-k,-k,0,-a);q.quadraticCurveTo(k,-k,a,0);q.closePath();q.restore()};
  if(v){g.save();S(g);g.fillStyle=K('rgba(169,184,255,.22)');g.fill();g.setLineDash([3.5,3]);g.globalAlpha=.6;g.strokeStyle=INK;g.lineWidth=3.6;g.stroke();g.globalAlpha=1;g.strokeStyle=K(ENW);g.lineWidth=2.2;g.stroke();g.setLineDash([]);g.restore();return}
  toyBody(g,S,{r,col:c,hi:'#eef1ff',base:'#7f7ec8',side:'#4a5aa8',lw:2,d});
  onTop(d,()=>{const q=.34*r;g.rotate(o);g.beginPath();g.moveTo(q,0);g.lineTo(0,q);g.lineTo(-q,0);g.lineTo(0,-q);g.closePath();fillInk(g,ENW,1.2)})}

/* Bounty (golden): runs away, pays a lot of gold, escapes after 9 s. A hopping cut gem with a cream sparkle (the only enemy
   sparkle: it is a prize, not a threat) */
function poseGolden(e,look){PZ=Math.abs(Math.sin(e.t*7+e.seed))*1.6;PF=(e.t*6+e.seed)%4|0}
const GEMF=['#fff6c0','#ffe58d','#ffd030','#ffc21a','#d98a12'];
function drawGolden(r,f,v,c){const d=2,G=[[-.45,-.65],[.45,-.65],[1,-.1],[0,1.05],[-1,-.1]].map(p=>[p[0]*r,p[1]*r]),body=q=>rpolyA(q,G,.06*r);
  tSide(g,body,d,1.7,'#b0600e');
  onTop(d,()=>{const P=[[[-1,-.1],[-.45,-.65],[-.2,-.1]],[[-.45,-.65],[.45,-.65],[.2,-.1],[-.2,-.1]],[[.45,-.65],[1,-.1],[.2,-.1]],[[-1,-.1],[0,-.1],[0,1.05]],[[0,-.1],[1,-.1],[0,1.05]]];
    g.save();body(g);g.clip();P.forEach((p,i)=>{g.beginPath();p.forEach((q,j)=>j?g.lineTo(q[0]*r,q[1]*r):g.moveTo(q[0]*r,q[1]*r));g.closePath();g.fillStyle=K(GEMF[i]);g.fill()});
    g.beginPath();g.moveTo(-r,-.1*r);g.lineTo(r,-.1*r);g.moveTo(-.2*r,-.1*r);g.lineTo(-.45*r,-.65*r);g.moveTo(.2*r,-.1*r);g.lineTo(.45*r,-.65*r);g.moveTo(0,-.1*r);g.lineTo(0,1.05*r);g.strokeStyle=INK;g.lineWidth=1.2;g.stroke();g.restore();
    body(g);g.strokeStyle=INK;g.lineWidth=1.7;g.stroke();
    const s=.35*r*[1,1.3,1,.75][f&3];sparkPath(g,-.45*r,-.5*r,s+1.4);g.fillStyle=INK;g.fill();sparkPath(g,-.45*r,-.5*r,s);g.fillStyle=K('#fff6c0');g.fill()})}

/* Convoy (crawler): one segment of a toy train, each segment an enemy (baked at 16 angles). v 0 the locomotive (wedge nose, one
   headlamp), 1 a cart with an orange cargo cube and a coupler, 2 the short last cart with a pale stripe. Wheel nubs on every one */
function poseCrawler(e,look){PA=e.face;PV=!e.ld?0:e.fl&&!e.fl.dead?1:2}
function drawCrawler(r,f,v,c){const a=(f&15)*A16,d=2.5,hw=v===2?.52*r:.62*r,O={r,col:c,hi:'#ffe0a8',base:'#ea7c1a',side:'#8c4a00',lw:1.7,d};
  const NX=v===0?[-.6,.1]:v===1?[-.55,.55]:[-.42,.42];
  /* wheel nubs and the coupler, under the body */
  onTop(d,()=>{g.rotate(a);if(v===1){g.beginPath();g.moveTo(-.85*r,0);g.lineTo(-1.15*r,0);g.strokeStyle=INK;g.lineWidth=2.4;g.stroke()}
    g.beginPath();for(const nx of NX)for(const s of SG)g.rect((nx-.15)*r,s*(hw+.04*r)-.08*r,.3*r,.16*r);g.strokeStyle=INK;g.lineWidth=2.4;g.stroke();g.fillStyle=K('#3b4360');g.fill()});
  let body;
  if(v===0)body=q=>{q.save();q.rotate(a);q.beginPath();q.moveTo(-.9*r+.15*r,-hw);q.lineTo(.4*r,-hw);q.lineTo(1.25*r,-.12*r);q.arcTo(1.31*r,0,1.25*r,.12*r,.12*r);q.lineTo(.4*r,hw);q.lineTo(-.75*r,hw);q.arcTo(-.9*r,hw,-.9*r,hw-.15*r,.15*r);q.lineTo(-.9*r,-hw+.15*r);q.arcTo(-.9*r,-hw,-.75*r,-hw,.15*r);q.closePath();q.restore()};
  else{const hl=v===2?.72*r:.9*r;body=q=>{q.save();q.rotate(a);rrectC(q,-hl,-hw,2*hl,2*hw,.15*r);q.restore()}}
  toyBody(g,body,O);
  onTop(d,()=>{g.rotate(a);
    if(v===0){g.beginPath();g.arc(.98*r,0,.2*r,0,TAU);fillInk(g,'#fff6c0',1.2);g.beginPath();g.moveTo(.4*r,-hw+1);g.lineTo(.4*r,hw-1);g.strokeStyle=INK;g.lineWidth=1.2;g.stroke()}
    else if(v===2){g.beginPath();g.moveTo(-.55*r,-hw+1.2);g.lineTo(-.55*r,hw-1.2);g.strokeStyle=INK;g.lineWidth=2.8;g.stroke();g.strokeStyle=K(ENW);g.lineWidth=1.6;g.stroke()}});
  if(v===1){const h=.36*r;toyBody(g,q=>{q.save();q.rotate(a);rrectC(q,-h,-h,2*h,2*h,.08*r);q.restore()},{r:.5*r,col:'#ff8a1e',hi:'#ffd08a',base:'#e06a12',side:'#9c4a00',lw:1.2,d:1.5,y:-d/2-.75,spec:false})}}

/* Foundry (nest): a stationary machine that makes Motes. A bronze tray with a steel chimney and an output chute, a Mote cube in its
   well; v 1: the TELL.hatch s before a release, the cube swells and the well glows (the pose also squashes and shakes it) */
function poseNest(e,look){PV=e.go?1:0;if(PV){const k=1.1+.05*Math.sin(gT*38);PX=k;PY=2.2-k}}
function drawNest(r,f,v,c){const d=6;
  /* the output chute hangs off the front edge, over the side band */
  toyBody(g,q=>rrectC(q,-r,-r,2*r,2*r,.35*r),{r,col:c,hi:'#ffd2a0',base:'#b8622a',side:'#6e3e12',lw:2.4,d});
  g.beginPath();const y0=r-d/2-.04*r,y1=r+d/2+.4*r;g.moveTo(-.45*r,y0);g.lineTo(.45*r,y0);g.lineTo(.28*r,y1);g.lineTo(-.28*r,y1);g.closePath();fillInk(g,'#7d88a6',2);
  g.beginPath();g.moveTo(-.34*r,y1-.1*r);g.lineTo(.34*r,y1-.1*r);g.strokeStyle=INK;g.lineWidth=1.4;g.stroke();
  g.beginPath();g.moveTo(-.38*r,y0+.12*r);g.lineTo(.38*r,y0+.12*r);g.strokeStyle=INK;g.lineWidth=1.2;g.stroke();
  onTop(d,()=>{
    g.beginPath();for(const p of [[-1,-1],[1,-1],[-1,1],[1,1]]){const x=p[0]*.78*r,y=p[1]*.78*r;g.moveTo(x+.09*r,y);g.arc(x,y,.09*r,0,TAU)}g.fillStyle=INK;g.fill();
    rrectC(g,-.66*r,-.66*r,1.32*r,1.32*r,.18*r);fillInk(g,'#3a2410',2);
    g.save();rrectC(g,-.66*r,-.66*r,1.32*r,1.32*r,.18*r);g.clip();g.beginPath();g.moveTo(-.66*r,-.5*r);g.lineTo(.5*r,-.5*r);g.lineTo(.5*r,.66*r);g.strokeStyle=K('rgba(255,210,160,.22)');g.lineWidth=1.6;g.stroke();
    if(v){g.beginPath();g.arc(0,0,.52*r,0,TAU);g.strokeStyle=K('rgba(155,92,255,.5)');g.lineWidth=2.4;g.stroke()}g.restore()});
  const h=(v?.42:.3)*r;toyBody(g,q=>rrectC(q,-h,-h,2*h,2*h,.1*r),{r:h,col:'#9b5cff',hi:'#e0c8ff',base:'#7042b8',side:'#4a2296',lw:1.4,d:1.5,y:-d/2+.75-1.5});
  toyBody(g,q=>rrectC(q,-.21*r,-.3*r,.42*r,.6*r,.09*r),{r:.45*r,col:'#a3aec8',hi:'#e2e8f8',side:'#4c5574',lw:2,d:5,spec:false,gloss:true,x:.62*r,y:-r-.5})}

/* Lander (hopper): jumps to a marked spot. A teal drop pod with a window band. v 0 on the ground, 1 crouched (TELL.crouch s: squat,
   bright window), 2 in the air (TELL.air s; the pose lifts and enlarges it, out of reach: a paler body and thrust flames) */
function poseHopper(e,look){const st=e.st|0;if(st===2){const q=clamp(1-e.stT/TELL.air,0,1),h=Math.sin(q*Math.PI);PV=2;PZ=h*46;PX=PY=1+.22*h}else if(st===1){PV=1;PX=1+.05*Math.sin(gT*46)}else{const q=e.t-(e.lsT||-9);if(q<.2){PY=.78+q*1.1;PX=1.16-q*.8}}}
function drawHopper(r,f,v,c){const d=3,t=v===1?-.5*r:-.82*r,tw=v===1?.62*r:.5*r,bw=v===1?1.12*r:1.0*r,by=.62*r,col=v===2?toneH(c,.3):c;
  const P=q=>rpolyA(q,[[-tw,t],[tw,t],[bw,by],[-bw,by]],.15*r);
  if(v===2){/* three toon thrust tongues under the base */
    g.beginPath();for(const x of [-.55,0,.55]){const X=x*r,L=(x?.42:.6)*r;g.moveTo(X-.2*r,by+d/2-1);g.quadraticCurveTo(X-.18*r,by+d/2+L*.6,X,by+d/2+L);g.quadraticCurveTo(X+.18*r,by+d/2+L*.6,X+.2*r,by+d/2-1);g.closePath()}
    g.strokeStyle=INK;g.lineWidth=2.8;g.stroke();g.fillStyle=K('#ff8a1e');g.fill();
    g.beginPath();for(const x of [-.55,0,.55]){const X=x*r,L=(x?.42:.6)*r*.6;g.moveTo(X-.1*r,by+d/2-1);g.quadraticCurveTo(X-.09*r,by+d/2+L*.6,X,by+d/2+L);g.quadraticCurveTo(X+.09*r,by+d/2+L*.6,X+.1*r,by+d/2-1);g.closePath()}g.fillStyle=K('#ffd030');g.fill()}
  else{rrectC(g,-bw*.92,by+d/2-.06*r,1.84*bw,.2*r,.1*r);fillInk(g,'#2a3550',1.6)}
  toyBody(g,P,{r,col,hi:'#9ff0e4',base:'#118173',side:'#0b5f55',lw:2,d});
  onTop(d,()=>{g.save();P(g);g.clip();const wy=t+(v===1?.12:.16)*r,wh=(v===1?.3:v===2?.24:.18)*r;g.fillStyle=K(v===1?'#e8fffb':v===2?'#f4fffd':'#c8fff7');g.fillRect(-1.3*r,wy,2.6*r,wh);
    g.beginPath();g.moveTo(-1.3*r,wy);g.lineTo(1.3*r,wy);g.moveTo(-1.3*r,wy+wh);g.lineTo(1.3*r,wy+wh);g.strokeStyle=INK;g.lineWidth=1.4;g.stroke();g.restore();P(g);g.strokeStyle=INK;g.lineWidth=2;g.stroke()})}

/* Sentry (lurker): inert while the comet is fast (v 0: a grey faceted stud), awake when it is slow or aiming (v 1: a red diamond with
   hazard chevrons and a hot core); shakes for TELL.wake s before it runs, then leans into its run */
function poseLurker(e,look){const w=e.wk>0;PV=w?1:0;if(w){if(e.wk<TELL.wake)PX=1+.07*Math.sin(gT*70);else PA=clamp(e.vx/120,-1,1)*.16}}
function drawLurker(r,f,v,c){const d=4;
  if(!v){const h=r,ch=.3*r,sq=q=>rpolyA(q,[[-h+ch,-h],[h-ch,-h],[h,-h+ch],[h,h-ch],[h-ch,h],[-h+ch,h],[-h,h-ch],[-h,-h+ch]],.06*r);tSide(g,sq,d,2,'#2e3240');
    onTop(d,()=>{const a=.3*r,H=h+2;g.save();sq(g);g.clip();const T=[[[-H,-H],[H,-H],[a,-a],[-a,-a]],[[-H,-H],[-a,-a],[-a,a],[-H,H]],[[H,-H],[H,H],[a,a],[a,-a]],[[-H,H],[-a,a],[a,a],[H,H]]],TC2=['#b4bccc','#8d95a8','#6b7388','#4d5362'];
      T.forEach((p,i)=>{g.beginPath();p.forEach((q,j)=>j?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fillStyle=K(TC2[i]);g.fill()});
      g.beginPath();for(const p of [[-1,-1],[1,-1],[1,1],[-1,1]]){g.moveTo(p[0]*(h-.17*r),p[1]*(h-.17*r));g.lineTo(p[0]*a,p[1]*a)}g.strokeStyle=INK;g.lineWidth=1.2;g.stroke();
      rrectC(g,-a,-a,2*a,2*a,.05*r);g.fillStyle=K('#c9d0de');g.fill();g.strokeStyle=INK;g.lineWidth=1.4;g.stroke();
      g.restore();sq(g);g.strokeStyle=INK;g.lineWidth=2;g.stroke()});return}
  const R=1.22*r,D=q=>rngon(q,0,0,R,4,0,.2*r);
  toyBody(g,D,{r:R,col:'#ff3d4a',hi:'#ffb0b0',base:'#c42a36',side:'#8c1222',lw:2,d});
  onTop(d,()=>{const Ri=R-.3*r*Math.SQRT2,Di=q=>rngon(q,0,0,Ri,4,0,.1*r);g.save();D(g);g.clip();g.beginPath();g.rect(-R-2,-R-2,2*R+4,2*R+4);g.moveTo(0,-Ri);g.lineTo(Ri,0);g.lineTo(0,Ri);g.lineTo(-Ri,0);g.closePath();
    g.fillStyle=K('#ffd030');g.fill('evenodd');
    if(!FLW){g.beginPath();g.rect(-R-2,-R-2,2*R+4,2*R+4);g.moveTo(0,-Ri);g.lineTo(Ri,0);g.lineTo(0,Ri);g.lineTo(-Ri,0);g.closePath();g.clip('evenodd');g.beginPath();for(let k=-9;k<=9;k++){const x=k*.34*r;g.moveTo(x,-R-2);g.lineTo(x+.16*r,-R-2);g.lineTo(x+.16*r+2*R+4,R+2);g.lineTo(x+2*R+4,R+2);g.closePath()}g.fillStyle=INK;g.fill()}
    g.restore();Di(g);g.strokeStyle=INK;g.lineWidth=1.4;g.stroke();D(g);g.strokeStyle=INK;g.lineWidth=2;g.stroke();
    g.beginPath();g.arc(0,0,.25*r,0,TAU);fillInk(g,'#fff0d8',1.4)})}

/* Bastion (bastion): walks with the pack; others inside its dome take 35% damage. A slate-blue fort from above: a notched square
   with four round corner towers and a pale keep with a pulsing blue core (4 frames). The dome and the ward arcs are drawGround and
   drawBody */
function poseBastion(e,look){PF=(e.t*5+e.seed)%4|0;PZ=Math.abs(Math.sin(e.t*5+e.seed))*.8}
function drawBastion(r,f,v,c){const d=4,a=.82*r,n=.16*r,w=.13*r,O={r,col:c,hi:'#b8c6e8',base:'#41558f',side:'#2a3770',lw:2,d};
  for(const p of [[-1,-1],[1,-1],[-1,1],[1,1]])toyBody(g,q=>{q.beginPath();q.arc(0,0,.3*r,0,TAU)},Object.assign({},O,{r:.3*r,spec:false,x:p[0]*a,y:p[1]*a}));
  const F=[[-a,-a],[-w,-a],[-w,-a+n],[w,-a+n],[w,-a],[a,-a],[a,-w],[a-n,-w],[a-n,w],[a,w],[a,a],[w,a],[w,a-n],[-w,a-n],[-w,a],[-a,a],[-a,w],[-a+n,w],[-a+n,-w],[-a,-w]];
  toyBody(g,q=>rpolyA(q,F,.05*r),O);
  const k=.44*r;toyBody(g,q=>rrectC(q,-k,-k,2*k,2*k,.1*r),{r:k,col:'#cfe6ff',hi:'#f4f8ff',side:'#7f9cd8',lw:1.6,d:2,y:-d/2-1,spec:false});
  const s=(.18+[0,.03,.05,.03][f&3])*r;rrectC(g,-s,-d/2-2-s,2*s,2*s,.05*r);fillInk(g,'#3d8bff',1.4)}

/* Mortar (mortar): stays back and lobs shells at marked circles. A brick cart on tread blocks with a live tube (C.l) that leans
   toward the comet's side; v 1: the last TELL.lob s before a shot (the tube draws in, its mouth glows); recoil for .25 s after */
function poseMortar(e,look){PV=e.cd<TELL.lob?1:0;PR=hero.x<e.x?-(Math.PI-1.0):-1.0;const q=e.t-(e.lsT||-9);if(q<.25){PY=.8+q*.8;PX=1.14-q*.56}else if(PV){PY=.9+.04*Math.sin(gT*40);PX=1.08}}
function drawMortar(r,f,v,c){const d=4,P=q=>rpolyA(q,[[-.8*r,-.3*r],[.8*r,-.3*r],[1.2*r,.45*r],[-1.2*r,.45*r]],.12*r);
  toyBody(g,P,{r,col:c,hi:'#ffb39f',base:'#973d2a',side:'#6e2414',lw:2,d,spec:false,gloss:true});
  /* two tread blocks over the bottom corners (blocks, not wheels: two round shapes side by side read as eyes) */
  for(const s of SG){rrectC(g,s*.9*r-.21*r,.45*r+d/2-.12*r,.42*r,.24*r,.06*r);fillInk(g,'#3a3f55',1.6)}
  onTop(d,()=>{g.beginPath();g.moveTo(-.96*r,.12*r);g.lineTo(.96*r,.12*r);g.strokeStyle=K('#973d2a');g.lineWidth=1.4;g.stroke()})}
/* the tube: rrect along rot, drawn in when v 1; mouth band dark, or hot when primed */
function mTube(c,r,rot,pv,fl){const L=(pv?.98:1.28)*r;c.save();c.translate(0,-.35*r-2);
  toyFlat(c,q=>rrectC(q,-.18*r,-.25*r,L+.18*r,.5*r,.12*r),{col:'#5a6280',dark:'#41475c',side:'#2e3450',lw:2,drop:2,rot,fl});
  if(!fl){c.save();c.rotate(rot);c.beginPath();c.moveTo(0,-.13*r);c.lineTo(L-.3*r,-.13*r);c.strokeStyle='#8b97b3';c.lineWidth=1.4;c.lineCap='round';c.stroke();c.restore()}
  toyFlat(c,q=>rrectC(q,L-.24*r,-.31*r,.3*r,.62*r,.08*r),{col:pv?'#ffd030':'#3a3f55',dark:pv?'#e0a010':'#2a2e40',lw:1.6,rot,fl});
  if(pv&&!fl){c.save();c.rotate(rot);c.beginPath();c.arc(L-.09*r,0,.13*r,0,TAU);c.fillStyle='#fff6c0';c.fill();c.restore()}
  c.restore()}
function liveMortar(e,look,r,fl){const s=spr('mortar',PART.tube,r,PR<-Math.PI/2?1:0,PV,fl?1:0);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah)}

/* the turning parts of the P-types, baked into the enemy atlas like bodies (light and drop baked per angle): the Gunner barrel and
   the Warden plate at 16 angles, stamped turned by the small residual to the exact angle (so the plate covers exactly +-1.05 rad
   around the facing); the Mortar tube at its two lean angles. A stamp instead of 6-8 live path ops and clips per enemy */
const PART={
  gun:  {x:2.5,n:16,a:16,d:(r,f)=>gunBarrel(g,r,(f&15)*A16,FLW)},
  plate:{x:1.65,n:16,a:16,d:(r,f,v)=>wPlate(g,r,(f&15)*A16,v,FLW)},
  dome: {x:1.2,n:1,d:(r,f,v)=>gunDomeDraw(g,r,v,FLW)},
  tube: {x:2.1,n:2,d:(r,f,v)=>mTube(g,r,f?-(Math.PI-1.0):-1.0,v,FLW)}};
function partStamp(P,t,r,ang,v,fl){const af=((Math.round(ang/A16)%16)+16)%16,qa=af*A16,s=spr(t,P,r,af,v,fl?1:0);cx.rotate(ang-qa);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah);cx.rotate(qa-ang)}

const CR={
  mite:     {x:1.45,n:3,cs:[1.1,.5],dp:2.5,p:poseMite,d:drawMite},
  runner:   {x:2.6,n:16,a:16,cs:[.95,.45],dp:2,p:poseRunner,d:drawRunner},
  spitter:  {x:1.55,n:1,cs:[1.2,.55],dp:4,p:poseSpitter,d:drawSpitter,l:liveSpitter,ui:(r,a)=>{g.save();g.translate(0,-2);gunBarrel(g,r,a,false);g.translate(0,-1.25-.25*r);gunDomeDraw(g,r,0,false);g.restore()},ia:-.5,ir:2.0},
  brute:    {x:1.4,n:1,cs:[1.3,.5],dp:7,p:poseBrute,d:drawBrute},
  bomber:   {x:2.6,n:4,cs:[1.1,.5],dp:2.5,p:poseBomber,d:drawBomber},
  dasher:   {x:1.85,n:16,a:16,cs:[1.1,.45],dp:3,p:poseDasher,d:drawDasher},
  splitter: {x:1.55,n:6,cs:[1.15,.5],dp:3,p:poseSplitter,d:drawSplitter},
  warden:   {x:1.2,n:1,cs:[1.1,.5],dp:3,p:poseWarden,d:drawWarden,l:liveWarden,ui:(r,a)=>wPlate(g,r,a,0,false),ia:-.5,ir:1.45},
  thorn:    {x:1.75,n:6,cs:[1.0,.5],dp:2.5,p:poseThorn,d:drawThorn},
  shaman:   {x:1.35,n:1,cs:[1.0,.45],dp:3,hv:1,p:poseShaman,d:drawShaman},
  totem:    {x:1.35,n:1,cs:[1.15,.5],dp:6,p:poseTotem,d:drawTotem},
  seer:     {x:1.55,n:1,cs:[.8,.35],sy:1.3,dp:0,hv:1,p:poseSeer,d:drawSeer},
  orbiter:  {x:1.45,n:16,a:16,cs:[1.1,.45],dp:3,p:poseOrbiter,d:drawOrbiter,l:liveOrbiter},
  leech:    {x:1.45,n:6,cs:[1.0,.48],dp:2.5,p:poseLeech,d:drawLeech},
  phantom:  {x:1.5,n:6,cs:[1.0,.45],dp:2.5,hv:1,p:posePhantom,d:drawPhantom},
  golden:   {x:1.3,n:4,cs:[.95,.45],dp:2,fs:1,p:poseGolden,d:drawGolden},
  crawler:  {x:1.45,n:16,a:16,cs:[.95,.45],dp:2.5,p:poseCrawler,d:drawCrawler},
  nest:     {x:1.4,n:1,cs:[1.2,.5],dp:6,p:poseNest,d:drawNest},
  hopper:   {x:1.45,n:1,cs:[1.15,.5],dp:3,fv:2,p:poseHopper,d:drawHopper},
  lurker:   {x:1.45,n:1,cs:[1.1,.5],dp:4,p:poseLurker,d:drawLurker},
  bastion:  {x:1.3,n:4,cs:[1.15,.5],dp:4,p:poseBastion,d:drawBastion},
  mortar:   {x:1.3,n:1,cs:[1.15,.5],dp:4,p:poseMortar,d:drawMortar,l:liveMortar,ui:(r,a)=>mTube(g,r,a,0,false),ia:-1.0,ir:1.5},
};
/* one enemy as a picture (How to play): a data URL, cached. Fitted to its real drawn box; A-types at angle frame 15 (up-right),
   P-types with their live part at angle C.ia */
const ENI={};
function enIcon(t,px){const k=t+px;if(ENI[k])return ENI[k];const C=CR[t],d=EN[t];if(!C||!d)return'';const q=Math.min(3,Math.max(2,window.devicePixelRatio||1)),c=document.createElement('canvas');c.width=c.height=Math.round(px*q);
  const o=g,fw=FLW;
  try{const r=d.r,bb=C.ir?[-C.ir*r,-C.ir*r,C.ir*r,C.ir*r]:sprBox(t,C,Math.round(r*4),0,C.a?15:0),w=Math.max(bb[2]-bb[0],bb[3]-bb[1],1),z=Math.min(1.25,(px-2)/w),f=C.a?15:0;
    g=c.getContext('2d');FLW=false;OLW=C.o||2.6;g.setTransform(q*z,0,0,q*z,px*q/2-(bb[0]+bb[2])/2*q*z,px*q/2-(bb[1]+bb[3])/2*q*z);g.lineJoin=g.lineCap='round';g.strokeStyle=INK;g.setLineDash([]);g.globalAlpha=1;
    if(C.ui&&C.u)C.ui(r,C.ia);C.d(r,f,0,C.c||d.col);if(C.ui&&!C.u)C.ui(r,C.ia);ENI[k]=c.toDataURL()}catch(err){ENI[k]=''}g=o;FLW=fw;return ENI[k]}

/* the hero's ally-ring colour: the flame "mid" of its table entry (STYLE 2.7), or the comet colour itself for skins and STORM */
const AMID={nova:'#5feaff',ember:'#ffb84a',volt:'#ffe95c',titan:'#ff8ccc',rico:'#9dff7a',sage:'#fff0b0',jinx:'#c58bff'};
function allyCol(){const col=heroCol(),h=R&&R.hero,H=HEROES[h],P=typeof HPAL!=='undefined'&&HPAL[h];return H&&col===H.col&&(P&&P.mid||AMID[h])||col}
/* every contact shadow (STYLE 3.5): one stamp of the region's soft blob per body, straight down the screen, never turning; and the
   always-on ally ring under the player's comet. Poses are worked out here once a frame */
function drawShadows(){baseT();sprT++;
  for(const b of OBS){if(b.pd!=null?b.t-b.pd<IN_POP*.5:b.t<.2)continue;const R0=b.r+1;shadowAt(cx,b.x+.1*R0,b.y+.62*R0+3,1.2*R0,.6*R0)}
  for(const c of COM){if(c===hero&&hero.gone)continue;shadowAt(cx,c.x+.1*c.r,c.y+.62*c.r,1.15*c.r,.55*c.r,c.ghost?.16:.38)}
  if(!hero.gone)allyRing(cx,hero.x,hero.y,hero.r/13,allyCol(),hero.blaze?1:.6);
  for(const e of E){if(e.spawnT>0)continue;
    if(e.boss){shadowAt(cx,e.x+.1*e.r,e.y+.62*e.r+3.5,1.15*e.r,.5*e.r,.42);continue}
    const C=CR[e.type];if(!C)continue;pose(e,C);if((e.eth&&!e.air)||shB(C,PV))continue;
    const r=e.r,cs=C.cs,dp=C.dp||0;let a=C.hv?.28:.38,k=1;
    if(e.air){k=Math.max(.25,1-PZ/110);a=.38*Math.max(.15,1-PZ/80)}
    shadowAt(cx,e.x+.1*r,e.y+(C.sy||.78)*r*k+dp/2,cs[0]*r*k,cs[1]*r*k,a)}}
/* a pale wash under a telegraph's red hatch, so on the green floor the red mixes toward pink instead of brown */
function teleWash(x,y,r){cx.globalAlpha=.55;cx.fillStyle='#fff6f0';disc(x,y,r);cx.fill();cx.globalAlpha=1}
/* under everything that stands: Bastion domes, Bomber blast zones, and marked ground (a Lander's landing ring, a Mortar shell's
   target, a Comet Shower stone's spot), all as one "do not be slow here" telegraph (tele, STYLE 4.4) */
function drawGround(){
  for(const e of E){if(e.type!=='bastion'||e.spawnT>0||e.dead)continue;const q=e.dr||78;cx.fillStyle='rgba(191,227,255,.14)';disc(e.x,e.y,q);cx.fill();
    cx.globalAlpha=.8;cx.strokeStyle=INK;cx.lineWidth=4;cx.stroke();cx.globalAlpha=1;cx.strokeStyle='#cfe6ff';cx.lineWidth=2.4;cx.stroke();
    cx.setLineDash([3,9]);cx.lineDashOffset=-gT*14;disc(e.x,e.y,q-6);cx.globalAlpha=.5;cx.strokeStyle=ENW;cx.lineWidth=1.6;cx.stroke();cx.globalAlpha=1;cx.setLineDash([])}
  for(const e of E)if(e.type==='bomber'&&e.spawnT<=0&&!e.dead&&nearH(e,TELL.bombNear)){teleWash(e.x,e.y,72);tele(cx,e.x,e.y,72,1)}
  for(const m of MRK){if(m.t<0)continue;const p=clamp(m.t/m.life,0,1);teleWash(m.x,m.y,m.r);tele(cx,m.x,m.y,m.r,p);
    if(m.k===1)shadowAt(cx,lerp(m.sx,m.x,p)+.6,lerp(m.sy,m.y,p)+2.2,6,2.8,.38);
    else if(m.k===2){const s=.4+.6*p*p;shadowAt(cx,m.x+.7,m.y+4.3,8*s,3.8*s,.38*p)}}
}
/* above the crowd: Mortar shells in flight (a steel toy ball with a lit fuse), and the stones of a Comet Shower (a toy rock baked
   once, falling straight and speeding up, with a short trail) */
const CSTONE=[[0,-1],[.95,-.28],[.62,.86],[-.6,.84],[-.96,-.26]];
function drawAir(){for(const m of MRK){if(m.k===2&&m.t>=0){const p=clamp(m.t/m.life,0,1),e=p*p,x=lerp(m.sx,m.x,e),y=lerp(m.sy,m.y,e),dx=m.x-m.sx,dy=m.y-m.sy,dl=Math.hypot(dx,dy)||1,tl=18+40*p;
    cx.lineCap='round';cx.beginPath();cx.moveTo(x-dx/dl*tl,y-dy/dl*tl);cx.lineTo(x,y);cx.globalAlpha=.35;cx.strokeStyle=INK;cx.lineWidth=7;cx.stroke();cx.globalAlpha=1;cx.strokeStyle='rgba(255,231,168,.6)';cx.lineWidth=4;cx.stroke();
    tStamp(tSpr('cstone',22,24,c=>toyBody(c,q=>rpoly(q,CSTONE,7,0,1.5),{r:7,col:'#9a8466',hi:'#e9d9b0',side:'#5a4630',lw:1.6,d:2,fl:false})),x,y);continue}
  if(m.k!==1||m.t<0)continue;const p=clamp(m.t/m.life,0,1),x=lerp(m.sx,m.x,p),y=lerp(m.sy,m.y,p)-Math.sin(p*Math.PI)*78,q=5.5+2.5*Math.sin(p*Math.PI);
  tStamp(ballCell({ball:'#5a6280',side:'#2e3450',deep:'#2e3450',hi:'#c8cde0',lw:1.4,band:0,ha:.7,r:5.5}),x,y,q/TREF);
  cx.beginPath();cx.arc(x+q*.62,y-q*.62,Math.max(1.6,q*.3),0,TAU);cx.fillStyle='#ffb15a';cx.fill();cx.strokeStyle=INK;cx.lineWidth=1.2;cx.stroke()}}
/* bodies are drawn in ground order (a y-sorted copy; E itself keeps its order), the Spark's marks last over the whole crowd */
const ESRT=[],ySort=(a,b)=>a.y-b.y;
/* 2.0: filter(e) picks the enemies to draw (all when absent); alpha is set before each body (lane B's TOTAL draws the crowd at .4
   under its dark fill); bodies that set their own alpha (phantoms, echoes) keep theirs */
function drawEnemies(filter,alpha){
  baseT();
  let sk=null;
  ESRT.length=0;
  for(const e of E)if(!filter||filter(e))ESRT.push(e);
  ESRT.sort(ySort);
  for(const e of ESRT){if(e.spawnT>0)drawPortal(e);else{
    if(alpha!=null)cx.globalAlpha=alpha;
    drawBody(e);
    if(e.spk&&!e.dead)sk=e
  }}
  ESRT.length=0;
  sprT++;
  if(sk){
    cx.setTransform(BK,0,0,BK,BK*sk.x+BX,BK*sk.y+BY);
    drawSpark(sk,sk.r);
    cx.setTransform(BK,0,0,BK,BX,BY)
  }
  if(alpha!=null)cx.globalAlpha=1;
}
/* a star of n points as a sub-path (no beginPath), for batching */
const STARQ=[];/* the unturned star's directions per point count (rot 0): the same values, worked out once */
function starP(c,x,y,n,ro,ri,rot){if(!rot){let q=STARQ[n];if(!q){q=STARQ[n]=[];for(let i=0;i<n*2;i++){const a=i*Math.PI/n-Math.PI/2;q.push(Math.cos(a),Math.sin(a))}}for(let i=0;i<n*2;i++){const r=i%2?ri:ro;if(i)c.lineTo(x+q[2*i]*r,y+q[2*i+1]*r);else c.moveTo(x+q[2*i]*r,y+q[2*i+1]*r)}c.closePath();return}
  for(let i=0;i<n*2;i++){const r=i%2?ri:ro,a=(rot||0)+i*Math.PI/n-Math.PI/2;if(i)c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);else c.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}c.closePath()}
function drawSpark(e,r){const p=(gT*1.3)%1,a0=gT*1.6,q=Math.min(1,(e.spkT||0)/.25),R1=r+6+(1-q)*14;cx.lineJoin='round';
  disc(0,0,R1+4+p*18);inkStroke(cx,2.5,'#ffd030',.85*(1-p));disc(0,0,R1+1);inkStroke(cx,1.5,'#ffd030',.5);
  cx.beginPath();for(let i=0;i<4;i++){const a=a0+i*TAU/4,c=Math.cos(a),s=Math.sin(a),x=c*R1,y=s*R1;cx.moveTo(x,y);cx.lineTo(x+c*12-s*6,y+s*12+c*6);cx.lineTo(x+c*12+s*6,y+s*12-c*6);cx.closePath()}
  cx.strokeStyle=INK;cx.lineWidth=2.8;cx.stroke();cx.fillStyle='#ffd030';cx.fill();
  const sy=-r-(e.elite?33:17)-Math.abs(Math.sin(gT*4))*2.5;cx.beginPath();starP(cx,0,sy,4,10,3.4);cx.lineWidth=2.8;cx.stroke();cx.fillStyle='#ffd030';cx.fill();cx.beginPath();starP(cx,0,sy,4,4.2,1.5);cx.fillStyle='#ffffff';cx.fill()}
function drawPortal(e){const p=clamp(1-e.spawnT/.75,0,1),r=e.r*(.4+1.1*p);cx.save();cx.translate(e.x,e.y);cx.rotate(gT*5);const a=.35+.6*p;cx.globalAlpha=a;
  cx.fillStyle=hexA(e.col,.18*p);disc(0,0,r*.8);cx.fill();cx.lineCap='round';cx.beginPath();for(let i=0;i<3;i++){cx.moveTo(Math.cos(i*TAU/3)*r,Math.sin(i*TAU/3)*r);cx.arc(0,0,r,i*TAU/3,i*TAU/3+1.3)}
  cx.globalAlpha=a*.6;cx.strokeStyle=INK;cx.lineWidth=4.4;cx.stroke();cx.globalAlpha=a;cx.strokeStyle=e.col;cx.lineWidth=2.4;cx.stroke();cx.lineCap='butt';cx.restore();cx.globalAlpha=1}
function eyes(e,r,look){const a=look,ex=Math.cos(a)*r*.22,ey=Math.sin(a)*r*.22,px=-Math.sin(a),py=Math.cos(a),o=r*.34,er=Math.max(2,r*.25);
  cx.lineWidth=1.3;cx.strokeStyle=INK;
  for(const s of [-1,1]){const x=ex+px*o*s,y=ey+py*o*s;cx.fillStyle='#fff';disc(x,y,er);cx.fill();cx.stroke();cx.fillStyle=INK;disc(x+Math.cos(a)*er*.38,y+Math.sin(a)*er*.38,er*.55);cx.fill()}}
function shine(r){cx.fillStyle='rgba(255,255,255,.3)';cx.beginPath();cx.ellipse(-r*.36,-r*.42,r*.3,r*.16,-.7,0,TAU);cx.fill()}
/* two-pass ring stroke of the current path: INK under at alpha ia, then the colour (alphas multiply the current one) */
function ring2(lwI,ia,col,lw,a){const ga=cx.globalAlpha;cx.globalAlpha=ga*ia;cx.strokeStyle=INK;cx.lineWidth=lwI;cx.stroke();cx.globalAlpha=ga*(a==null?1:a);cx.strokeStyle=col;cx.lineWidth=lw;cx.stroke();cx.globalAlpha=ga}
/* the hit squash (V2 squash, squash.js): with the body's transform set, stamp its contact shadow live and unsquashed (rot: an
   angle kind's frame turn) and return 2, so the body takes its shadowless cell; then pre-multiply the squash q=[q11,q12,q22]
   (symmetric, about the toy's centre on the hit circle) into the transform. Shadows, bars, rings and tells never squash. */
function sqPre(C,r,q,rot){let sm=0;
  if(shB(C,PV)){const bi=sprBi();if(!TBLOB||TBLOBI!==bi)blobBuild(bi);const k4=Math.round(r*4)/4,srx=C.cs[0]*k4,sry=C.cs[1]*k4,ga=cx.globalAlpha;
    if(rot)cx.rotate(rot);cx.globalAlpha=ga*.38;cx.drawImage(TBLOB,.1*k4-srx,(C.sy||.78)*k4+(C.dp||0)/2-sry,2*srx,2*sry);cx.globalAlpha=ga;if(rot)cx.rotate(-rot);sm=2}
  const m=cx.getTransform();cx.setTransform(q[0]*m.a+q[1]*m.b,q[1]*m.a+q[2]*m.b,q[0]*m.c+q[1]*m.d,q[1]*m.c+q[2]*m.d,m.e,m.f);return sm}
function drawBody(e){
  const r=e.r,fl=e.flash>0,look=Math.atan2(hero.y-e.y,hero.x-e.x);
  if(e.boss){cx.save();cx.translate(e.x,e.y);const bw=FSH.claim('bossPose',e),bwA=bw&&e.bid!=='prism';BPOSE=bw&&!bwA?bw:0;if(bwA){cx.save();cx.transform(bw[0],bw[1],bw[2],bw[3],bw[4],bw[5])}/* breath: the volley wind-up and the tell crouch on the hull (shadow, bars and rings unsquashed; Prism Warden poses only its hull, in drawPrism, so its crystals draw where they collide) */
    const bq=e.sq>0&&FSH.claim('sqToy',e);if(bq){cx.save();cx.transform(bq[0],bq[1],bq[1],bq[2],0,0)}else if(e.sq>0){const k=1+.05*Math.sin(e.sq*Math.PI);cx.scale(k,k)}cx.lineJoin='round';cx.lineWidth=4;cx.strokeStyle=INK;cx.fillStyle=fl?'#ffffff':e.col;drawBoss(e,look);if(bw)FSH.emit('bossPoseFx',e,fl);if(bq)cx.restore();BPOSE=0;if(bwA)cx.restore();
    /* the boss tell ring (1 s before ENRAGED / DESPERATION): INK under, then rage pink or desperation red, blinking */
    if(e.wu>0){const p=1-e.wu/BT_T,s=Math.sin(gT*26);cx.globalAlpha=1;cx.setLineDash([]);disc(0,0,e.r+8+5*s);ring2(5+4*p,.6*(.55+.45*s),e.wuD&&!e.wuR?'#ff3d4a':'#ff5d8f',3+4*p,.55+.45*s)}cx.restore();
    /* the Eclipse's teleport marker, in world coordinates: where it will reappear */
    if(e.bid==='eclipse'&&e.tp>0){cx.save();cx.globalAlpha=1;cx.setLineDash([6,6]);cx.lineDashOffset=-gT*20;disc(e.tpx,e.tpy,e.r*(1.5-e.tp/.8*.5));ring2(4,.6,'#ff3d4a',2);cx.setLineDash([]);cx.restore()}
    return}
  const C=CR[e.type]||CR.mite;pose(e,C);
  const x=BK*e.x+BX,y=BK*(e.y-PZ)+BY,eth=e.eth&&!e.air;let sx=PX,sy=PY;const sqm=e.sq>0&&FSH.claim('sqToy',e);if(e.sq>0&&!sqm){const k=1+.2*Math.sin(e.sq*Math.PI);sx*=k;sy*=k}
  if(eth)cx.globalAlpha=.62+.12*Math.sin(gT*12);else if(e.echo)cx.globalAlpha=.55+.1*Math.sin(gT*8+e.seed);
  if(PA){const c=Math.cos(PA)*BK,sn=Math.sin(PA)*BK;cx.setTransform(c*sx,sn*sx,-sn*sy,c*sy,x,y)}else cx.setTransform(BK*sx,0,0,BK*sy,x,y);
  const sm=sqm?sqPre(C,r,sqm,C.a?-(((Math.round(PA/A16)%16)+16)%16)*A16:0):0;
  if(C.a){/* angle kinds: the frame nearest the facing, turned back by its angle, so only the small residual turn is applied */
    const af=((Math.round(PA/A16)%16)+16)%16,qa=af*A16;cx.rotate(-qa);const s=spr(e.type,C,r,af+16*PF,PV,(fl?1:0)|sm);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah);cx.rotate(qa);
    if(C.l)C.l(e,look,r,fl)}
  else{if(C.u)C.u(e,r,fl);const s=spr(e.type,C,r,PF,PV,(fl?1:0)|sm);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah);if(C.l)C.l(e,look,r,fl)}
  cx.setTransform(BK,0,0,BK,x,y);cx.lineJoin='round';cx.lineCap='butt';
  if(e.echo){cx.globalAlpha=1;cx.setLineDash([3,3]);cx.lineDashOffset=-gT*14;disc(0,0,r+3.5);ring2(3,.5,'#8fe3ff',1.6);cx.setLineDash([])}
  if(WV&&WV.ev==='blast'&&e.type!=='bomber'&&e.type!=='golden'){cx.setLineDash([4,4]);cx.lineDashOffset=gT*16;disc(0,0,r+4);ring2(3.4,.5,'#ffa53c',1.9,.68+.2*Math.sin(gT*6+e.x*.05));cx.setLineDash([])}
  if(e.type==='totem'&&e.cd<TELL.totem){disc(0,0,r*(1.2+(TELL.totem-e.cd)));ring2(4,.6,'#b08cff',2.2)}
  if(e.type==='shaman'&&e.cd<TELL.heal){disc(0,0,r*1.3+(TELL.heal-e.cd)*30);ring2(4,.6,'#2ee6b0',2.2,.8)}
  if(e.frz>0){/* frozen: an ice block (brighter than the slowed ring) */const h=r+(e.ld?1:3),rq=Math.min(.4*r,h);rrect(-h,-h,2*h,2*h,rq);cx.fillStyle='rgba(220,248,255,.45)';cx.fill();cx.strokeStyle=INK;cx.lineWidth=2;cx.stroke();
    rrect(-h+2,-h+2,2*h-4,2*h-4,Math.max(0,rq-2));cx.strokeStyle='#ffffff';cx.lineWidth=2;cx.stroke();cx.lineCap='round';cx.beginPath();cx.moveTo(-h+4,-h+9);cx.lineTo(-h+9,-h+4);cx.moveTo(-h+4,-h+14);cx.lineTo(-h+6.5,-h+11.5);cx.lineWidth=1.6;cx.stroke();cx.lineCap='butt'}
  else if(e.slowT>0||(stillNow&&!e.thaw)){disc(0,0,r+(e.ld?1:2.5));ring2(3.6*(e.ld?.6:1),.6,'#9fe8ff',1.6*(e.ld?.6:1))}
  if(e.wardT>wT){cx.lineCap='round';cx.beginPath();cx.arc(0,0,r+5,-2.3,-.84);ring2(4.6,1,'#cfe6ff',2.6);cx.lineCap='butt'}
  if(e.psn>0){cx.beginPath();for(let i=0;i<e.psnS;i++){const a=e.t*3+i*2.1,px=Math.cos(a)*(r+4),py=Math.sin(a)*(r+4);cx.moveTo(px+2.2,py);cx.arc(px,py,2.2,0,TAU)}cx.fillStyle='#7ee02a';cx.fill();cx.strokeStyle=INK;cx.lineWidth=1;cx.stroke()}
  if(e.stun>0&&!e.frz){cx.beginPath();for(let i=0;i<3;i++){const a=gT*6+i*TAU/3;starP(cx,Math.cos(a)*r*.7,-r-6+Math.sin(a)*2,4,4.9,1.9)}cx.fillStyle=INK;cx.fill();
    cx.beginPath();for(let i=0;i<3;i++){const a=gT*6+i*TAU/3;starP(cx,Math.cos(a)*r*.7,-r-6+Math.sin(a)*2,4,3.6,1.4)}cx.fillStyle='#ffd030';cx.fill()}
  if(hasA(e,'spiked')){cx.beginPath();starP(cx,0,0,12,r+9,r+3,e.t*1.2);ring2(4,1,'#ff3d4a',2.2)}
  if(e.shield>0){disc(0,0,r+11);ring2(5,.5,`rgba(143,216,255,${.85+.15*Math.sin(gT*5)})`,3);cx.lineCap='round';cx.beginPath();cx.arc(0,0,r+11,-2.6,-1.9);cx.strokeStyle=ENW;cx.lineWidth=2;cx.stroke();cx.lineCap='butt'}
  if(e.afx){cx.font='400 10px '+FT;cx.textAlign='center';cx.textBaseline='middle';const tl=e.afx.map(k=>AFX[k].n.toUpperCase()).join(' · '),hw=cx.measureText(tl).width/2,dx=clamp(e.x,hw+4,AW-hw-4)-e.x;if(aflF!==lastT){aflF=lastT;AFL.length=0}const lx=e.x+dx,ly=e.y-r-27;if(!AFL.some(q=>Math.abs(q[0]-lx)<hw+q[2]+4&&Math.abs(q[1]-ly)<12)){AFL.push([lx,ly,hw]);otext(tl,dx,-r-27,AFX[e.afx[0]].col,3)}}
  if(e.elite){cx.setLineDash([5,5]);cx.lineDashOffset=-gT*20;disc(0,0,r+7);ring2(4,.6,'#ffd030',2);cx.setLineDash([]);icoO('crown',0,-r-14,16,'#ffd030')}
  cx.setTransform(BK,0,0,BK,BX,BY);if(eth)cx.globalAlpha=1;
  if(e.bkW>0){cx.setLineDash([5,5]);disc(e.bx,e.by,e.r*(1.6-e.bkW*.6));ring2(4,.5,'#c58bff',2);cx.setLineDash([])}
  if(e.ai==='dash'&&e.st===1){cx.setLineDash([6,6]);cx.beginPath();cx.moveTo(e.x,e.y);cx.lineTo(e.x+Math.cos(e.da)*240,e.y+Math.sin(e.da)*240);ring2(4.2,.6,'#7fd0ff',2.2,.35+.5*(1-e.stT/TELL.aim));cx.setLineDash([])}
  if(e.hp<e.maxHp&&(e.r>=12||e.elite)){const w=e.r*2,f=clamp(e.hp/e.maxHp,0,1),bx=e.x-w/2-1.5,by=e.y-e.r-10.5;
    cx.fillStyle=INK;rrect(bx,by,w+3,6.5,3.25);cx.fill();cx.fillStyle='#4a1022';rrect(bx+1.3,by+1.3,w+.4,3.9,1.95);cx.fill();
    if(f>0){const fw=Math.max(3.9,(w+.4)*f);cx.fillStyle=f>.5?'#7ee02a':f>.25?'#ffc21a':'#ff3d4a';rrect(bx+1.3,by+1.3,fw,3.9,1.95);cx.fill();if(fw>4){cx.fillStyle='rgba(255,255,255,.45)';rrect(bx+2.3,by+1.7,fw-2,1.2,.6);cx.fill()}}}
}
/* ---------- bosses (STYLE 5.3) ----------
   Four bosses, one function each, drawn every frame around (0,0) inside drawBody's boss transform (translate plus the hit
   squash, never a rotation). Toy look: INK outlines, side bands that drop straight down the screen, light from the top-left.
   Only the round hulls of the Carrier, Eclipse and Vortex are baked (toy atlas, per boss x rage x flash); every part that turns
   is drawn live with toyFlat (o.rot) or with facets toned by facetTone, so the light never turns with it. Inputs: r hit radius,
   look the angle to the comet (unused: bosses have no faces or eyes), e.t age, fl the hit flash (the whole boss white, INK
   stays); prism: e.spin and e.crys (the orbiting crystals are part of the fight: centre e.r+34, hit radius 15, drawn exactly
   there); maw: e.inh>0 while pulling; eclipse: e.tp>0 while it teleports (it fades; drawBody draws where it reappears).
   e.rage (below half health) warms the hub, core, moon or arms; e.desp (desperation) adds hull cracks. */
let BPOSE=0;/* breath: the hull pose for a boss that applies it itself (drawPrism) */
const BOSSDRAW={queen:drawQueen,prism:drawPrism,maw:drawMaw,eclipse:drawEclipse};
function drawBoss(e,look){(BOSSDRAW[e.bid]||drawEclipse)(e,look,e.r,e.flash>0||(e.wu>0&&Math.sin(gT*26)>.35))}/* blinks white during a Boss Tell (1.2.17) */
/* a lit disc (the old flat boss body), kept for anything outside render.js that still calls it; the toy bosses use bossHull */
function bossDisc(x,y,R,col,lit){disc(x,y,R);cx.fillStyle=col;cx.fill();if(!lit)return;cx.save();disc(x,y,R);cx.clip();cx.fillStyle=lit;disc(x-.5*R,y-.56*R,R*.98);cx.fill();cx.restore()}
/* hull colours of the round bosses (STYLE 2.6); BOSSES[].col stays the bar colour */
const BPAL={queen:{col:'#b86bff',hi:'#e2c4ff',side:'#5a2a9c'},eclipse:{col:'#ff5d8f',hi:'#ffc0d4',side:'#9c1e4a'},maw:{col:'#ff4a3c',hi:'#ffb0a8',side:'#8c1a14'}};
/* a round boss hull: a toy disc of radius R and depth d, baked once per boss, rage and flash and stamped (top face at y -d/2);
   extra(c,R,d,fl) paints baked details on the top face */
function bossHull(e,R,d,fl,extra){const P=BPAL[e.bid]||BPAL.maw,s=2*(R+6)+d;
  tStamp(tSpr('bh'+e.bid+R+(e.rage?1:0)+(fl?1:0),s,s,c=>{toyBody(c,q=>{q.beginPath();q.arc(0,0,R,0,TAU)},{r:R,col:P.col,hi:P.hi,side:P.side,d,lw:3.4,fl});if(extra)extra(c,R,d,fl)}),0,0)}
/* desperation: three INK crack zigzags from the rim of a hull (radius R, top face at y hy) toward its middle */
function bossCracks(R,hy){cx.beginPath();for(const a of[.55,2.75,4.6]){const ca=Math.cos(a),sa=Math.sin(a);
    for(let j=0;j<4;j++){const d=R*(.97-j*.15),o=R*(j%2?.07:-.05)*(j?1:0);const x=ca*d-sa*o,y=hy+sa*d+ca*o;j?cx.lineTo(x,y):cx.moveTo(x,y)}}
  cx.lineJoin=cx.lineCap='round';cx.strokeStyle=INK;cx.lineWidth=2.2;cx.stroke()}
/* a convex gem drawn live (it turns): V = its corners (screen frame), (x,y) its centre. Each facet (centre to one edge) takes
   T[facetTone(edge normal)] (T = [dark, mid, lit]); with d > 0 the gem stands on a side band d deep that drops straight down
   (the outline swept down, filled side; faces toward the bottom-right a step darker); INK outline lw */
function gemFacets(V,x,y,T,side,lw,d,fl){const n=V.length;cx.lineJoin=cx.lineCap='round';
  if(d>0){const P=V.concat(V.map(p=>[p[0],p[1]+d])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),Hh=[];
    for(const p of P){while(Hh.length>=2&&cr(Hh[Hh.length-2],Hh[Hh.length-1],p)<=0)Hh.pop();Hh.push(p)}
    const lo=Hh.length+1;for(let i=P.length-2;i>=0;i--){const p=P[i];while(Hh.length>=lo&&cr(Hh[Hh.length-2],Hh[Hh.length-1],p)<=0)Hh.pop();Hh.push(p)}Hh.pop();
    cx.beginPath();Hh.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();cx.strokeStyle=INK;cx.lineWidth=2*lw;cx.stroke();cx.fillStyle=fl?'#fff':side;cx.fill();
    if(!fl){cx.beginPath();let k=0;for(let i=0;i<n;i++){const p=V[i],q=V[(i+1)%n];if(q[0]-p[0]>=0)continue;/* corners run clockwise, so bottom edges run right to left */
        const mx=(p[0]+q[0])/2-x;if(mx<=0)continue;cx.moveTo(p[0],p[1]);cx.lineTo(q[0],q[1]);cx.lineTo(q[0],q[1]+d);cx.lineTo(p[0],p[1]+d);cx.closePath();k++}
      if(k){cx.fillStyle='rgba(28,20,51,.28)';cx.fill()}}}
  for(let t=0;t<3;t++){cx.beginPath();let k=0;for(let i=0;i<n;i++){const p=V[i],q=V[(i+1)%n];let nx=q[1]-p[1],ny=p[0]-q[0];if(nx*((p[0]+q[0])/2-x)+ny*((p[1]+q[1])/2-y)<0){nx=-nx;ny=-ny}
      if(facetTone(Math.atan2(ny,nx))!==t)continue;cx.moveTo(x,y);cx.lineTo(p[0],p[1]);cx.lineTo(q[0],q[1]);cx.closePath();k++}
    if(k){cx.fillStyle=fl?'#fff':T[t];cx.fill()}}
  cx.beginPath();for(const p of V){cx.moveTo(x,y);cx.lineTo(p[0],p[1])}cx.strokeStyle='rgba(28,20,51,.45)';cx.lineWidth=1.2;cx.stroke();
  cx.beginPath();V.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();cx.strokeStyle=INK;cx.lineWidth=lw;cx.stroke()}
/* regular n-gon corners around (x,y), radius R, first corner at angle rot */
function ngonV(x,y,R,n,rot){const V=[];for(let i=0;i<n;i++){const a=rot+i*TAU/n;V.push([x+Math.cos(a)*R,y+Math.sin(a)*R])}return V}
/* The Carrier (queen, r 46): a launch carrier. A turning cog collar of 8 hangar blocks with bay lights under a round hull, and a
   faceted hexagonal hub turning the other way on top (pink when enraged; the bay lights blink red in desperation) */
function drawQueen(e,look,r,fl){
  const d=7,hy=-d/2,rg=e.rage,lt=e.desp&&Math.sin(gT*TAU*6)>0?'#ff3d4a':rg?'#ff5aa8':'#ffd030',rot=e.t*.4;
  const nb=e.ibq==null?8:e.ibq;/* 2.0 B: hangar blocks folded out so far (its entrance); OVERDRIVE: a caution band under the hull */
  if(e.od)b2Ring(e,r,hy);
  cx.save();
  cx.translate(0,hy+1.5);
  toyFlat(cx,c=>{
    c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      const ro=r*(.8+.26*Math.max(0,Math.min(1,nb-i)));
      if(ro<=r*.81)continue;
      c.moveTo(Math.cos(a-.275)*r*.8,Math.sin(a-.275)*r*.8);
      c.arc(0,0,ro,a-.275,a+.275);
      c.arc(0,0,r*.8,a+.275,a-.275,true);
      c.closePath()
    }
  },
    {col:'#a674ff',dark:'#7b3fd0',side:'#4a1f8c',lw:2.4,drop:2,rot,fl});
  /* bay lights: a small square on each hangar, outside the hull */
  cx.beginPath();
  for(let i=0;i<8;i++){
    if(i>nb-.6)continue;
    const a=rot+i*TAU/8,q=r*.975,s=r*.05,x=Math.cos(a)*q,y=Math.sin(a)*q,ca=Math.cos(a)*s,sa=Math.sin(a)*s;
    cx.moveTo(x+ca-sa,y+sa+ca);
    cx.lineTo(x-ca-sa,y-sa+ca);
    cx.lineTo(x-ca+sa,y-sa-ca);
    cx.lineTo(x+ca+sa,y+sa-ca);
    cx.closePath()
  }
  cx.fillStyle=fl?'#fff':e.od?(Math.sin(gT*TAU*4+0)>0?'#ff3d4a':'#ffc21a'):lt;
  cx.fill();
  cx.strokeStyle=INK;
  cx.lineWidth=1.4;
  cx.stroke();
  cx.restore();
  bossHull(e,r*.84,d,fl,(c,R,d)=>{
    c.save();
    c.translate(0,-d/2);
    c.beginPath();
    c.arc(0,0,R*.7,0,TAU);
    c.strokeStyle='rgba(28,20,51,.4)';
    c.lineWidth=1.6;
    c.stroke();
    c.beginPath();
    c.arc(0,0,R*.7+1.6,.15*Math.PI,.85*Math.PI);
    c.strokeStyle='rgba(255,255,255,.25)';
    c.lineWidth=1.4;
    c.stroke();
    c.restore()
  });
  if(e.desp)bossCracks(r*.84,hy);
  const H=rg?['#c42a7a','#ff5aa8','#ff9ccb']:['#4a1aa0','#6a2bd0','#9b5cff'];
  gemFacets(ngonV(0,hy-1,r*.42,6,-e.t*.3),0,hy-1,H,rg?'#8c1a5a':'#3a1280',2.4,3,fl)
}
/* Prism Warden (prism, r 38): a cut-crystal hull, drawn live (its facets change tone as it turns), a counter-turning core
   triangle (pink when enraged) and the orbiting crystals, exactly where the fight puts them */
function drawPrism(e,look,r,fl){
  const d=6,hy=-d/2,rg=e.rage;
  if(e.od)b2Ring(e,r,hy);/* 2.0 B: OVERDRIVE caution band */
  const bp=BPOSE;if(bp){cx.save();cx.transform(bp[0],bp[1],bp[2],bp[3],bp[4],bp[5])}/* breath: the hull's pose (never the crystals or REFRACT) */
  gemFacets(ngonV(0,hy,r,6,e.t*.6),0,hy,['#8f95d6','#c9cfff','#eef0ff'],'#6f74b8',3.4,d,fl);
  gemFacets(ngonV(0,hy-1,r*.62,3,-e.t*1.2),0,hy-1,rg?['#c42a4a','#ff5a7a','#ff9ab0']:['#4a3cc8','#6b5cff','#8f80ff'],rg?'#7a1430':'#2e2290',2.6,2.5,fl);
  if(e.desp)bossCracks(r*.9,hy);/* over the core, so they read at 1x */
  if(bp)cx.restore();
  const R0=e.r+34,dk=e.desp?'#ff9ab0':'#a9b0e6';
  if(e.odc){b2Refract(e,fl);if(!e.crys.length)return}/* 2.0 B: REFRACT puts the crystals in a laser triangle (a REMATCH keeps its orbit shields too) */
  for(const k of e.ibc||e.crys){/* 2.0 B: e.ibc while the entrance flies them in */
    const a=e.spin+k.a,x=Math.cos(a)*R0,y=Math.sin(a)*R0,ca=Math.cos(a),sa=Math.sin(a);
    gemFacets([[x+ca*18,y+sa*18],[x-sa*11,y+ca*11],[x-ca*18,y-sa*18],[x+sa*11,y-ca*11]],x,y,[dk,'#dfe3ff','#f4f2ff'],'#7f86c8',2.4,2,fl)
  }
}
/* The Vortex (maw, r 50): a drain drum. Five dark spiral arms turn on its top face around a drain hole (no glint); while it
   pulls (e.inh) rings run inward and the arms spin fast */
function drawMaw(e,look,r,fl){
  const op=e.inh>0,d=7,hy=-d/2;
  if(op){
    cx.beginPath();
    for(let i=0;i<4;i++){
      const q=r*(3.4-((gT*1.6+i/4)%1)*2.3);
      cx.moveTo(q,hy);
      cx.arc(0,hy,q,0,TAU)
    }
    const ga=cx.globalAlpha;
    cx.globalAlpha=ga*.4;
    cx.strokeStyle=INK;
    cx.lineWidth=4;
    cx.stroke();
    cx.globalAlpha=ga*.6;
    cx.strokeStyle='#ffb0a8';
    cx.lineWidth=2.5;
    cx.stroke();
    cx.globalAlpha=ga
  }
  if(e.od)b2Ring(e,r,hy);/* 2.0 B: OVERDRIVE caution band, and the arms turn faster */
  bossHull(e,r,d,fl);
  const s=e.t*(op?2.6:e.od?1.4:.5)+(e.brA||0),R=r*.9;/* breath: e.brA turns the arms backwards before PULL */
  cx.beginPath();
  for(let i=0;i<5;i++){
    const a=s+i*TAU/5;
    cx.moveTo(Math.cos(a)*R,hy+Math.sin(a)*R);
    cx.quadraticCurveTo(Math.cos(a+.7)*R*.7,hy+Math.sin(a+.7)*R*.7,Math.cos(a+1.9)*R*.06,hy+Math.sin(a+1.9)*R*.06);
    cx.quadraticCurveTo(Math.cos(a+.95)*R*.5,hy+Math.sin(a+.95)*R*.5,Math.cos(a+.5)*R,hy+Math.sin(a+.5)*R);
    cx.arc(0,hy,R,a+.5,a,true);
    cx.closePath()
  }
  cx.lineJoin='round';
  cx.fillStyle=fl?'#fff':e.rage?'#2a0606':'#5a0f0c';
  cx.fill();
  cx.strokeStyle=INK;
  cx.lineWidth=2;
  cx.stroke();
  cx.beginPath();
  cx.arc(0,hy,r*.22,0,TAU);
  cx.fillStyle=INK;
  cx.fill();
  if(e.desp)bossCracks(r,hy)
}
/* Eclipse (eclipse, r 42): a sun disc in a turning corona of toy spikes, its dark moon offset to the top-right so the lit hull
   shows as a crescent (an eclipse, never an eyeball; no highlight on the moon). Enraged the moon warms and gets a red rim;
   desperation turns the spikes' dark side red. Fades while it teleports */
function drawEclipse(e,look,r,fl){
  const d=6,hy=-d/2,ga=cx.globalAlpha,rg=e.rage;
  cx.globalAlpha=ga*(e.tp>0?Math.max(.15,e.tp/.8):1);
  const ns=e.ibs==null?12:e.ibs;/* 2.0 B: corona spikes punched out so far (entrance); OVERDRIVE flickers them faster */
  if(e.od)b2Ring(e,r,hy);
  cx.save();
  cx.translate(0,hy+1);
  toyFlat(cx,c=>{
    c.beginPath();
    for(let i=0;i<12;i++){
      if(i>=ns)continue;
      const a=i*TAU/12,q=(1.32+.1*Math.sin(gT*(e.od?14:5)+i))*(i+1>ns?.95+.05*(ns-i):1);
      c.moveTo(Math.cos(a-.17)*r*.95,Math.sin(a-.17)*r*.95);
      c.lineTo(Math.cos(a)*r*q,Math.sin(a)*r*q);
      c.lineTo(Math.cos(a+.17)*r*.95,Math.sin(a+.17)*r*.95);
      c.closePath()
    }
  },
    {col:'#ffb03a',dark:e.desp?'#ff3d4a':'#ff7a1a',side:'#a8380e',lw:2.4,drop:3,rot:e.t,fl});
  cx.restore();
  if(e.ibm>0)b2Sun(e,r,d,fl);/* 2.0 B: the entrance slides the moon in over a bare sun */
  else bossHull(e,r,d,fl,(c,R,d,fl)=>{
    c.save();
    c.translate(0,-d/2);
    c.beginPath();
    c.arc(0,0,R,0,TAU);
    c.clip();
    c.beginPath();
    c.arc(.42*R,-.3*R,.8*R,0,TAU);
    c.fillStyle=fl?'#ffffff':rg?'#4a0f2a':'#2a0f2a';
    c.fill();
    if(rg&&!fl){
      c.beginPath();
      c.arc(.42*R,-.3*R,.8*R-2.2,0,TAU);
      c.strokeStyle='#ff3d4a';
      c.lineWidth=2;
      c.stroke()
    }
    c.beginPath();
    c.arc(.42*R,-.3*R,.8*R,0,TAU);
    c.strokeStyle=INK;
    c.lineWidth=2.4;
    c.stroke();
    c.restore();
    c.save();
    c.translate(0,-d/2);
    c.beginPath();
    c.arc(0,0,R,0,TAU);
    c.strokeStyle=INK;
    c.lineWidth=3.4;
    c.stroke();
    c.restore()
  });
  if(e.desp)bossCracks(r,hy);
  cx.globalAlpha=ga
}
/* ---------- enemy shots, Splinters ---------- */
/* a shot body baked once per radius, its halo (1.65r) baked in: smashable (bright red-orange ball with a hot core) or dark
   (black-violet, dodge only) */
function bulCell(r,dark){const g=1.65*r,e=2*Math.ceil(g)+4;return tSpr('bul'+r+(dark?'d':''),e,e,c=>{const R=.9*r;
  c.beginPath();c.arc(0,0,g,0,TAU);c.fillStyle=dark?'rgba(224,82,240,.24)':'rgba(255,75,46,.2)';c.fill();
  if(dark){toyBall(c,R,{ball:'#3a1458',side:'#14061f',deep:'#14061f',hi:'#b06bd8',lw:1.8,band:0,ha:0});c.beginPath();c.arc(0,0,.95*r,0,TAU);c.strokeStyle=TC.ink;c.lineWidth=4;c.stroke();c.strokeStyle='#e052f0';c.lineWidth=2;c.stroke()}/* no glint: a dark ball with a light spot in a bright ring reads as an eye */
  else{toyBall(c,R,{ball:'#ff4b2e',side:'#9a1c10',deep:'#9a1c10',hi:'#ffe0a0',lw:1.8,band:0,ha:.9});c.beginPath();c.arc(.12*r,.12*r,.35*r,0,TAU);c.fillStyle='#ffe26a';c.fill()}})}
const BSTK=[[.75,3,'rgba(255,90,40,.55)'],[.32,2.2,'rgba(255,240,170,.9)']];
function drawBullets(){if(!BUL.length)return;
  /* the streaks behind the smashable shots, then the stamped bodies (halo and magenta rim baked), then the dark shots' pulse
     rings, so a crowd of shots stays readable: red-orange = smash it, black-violet = dodge it */
  cx.lineCap='round';
  /* streaks: a tapered wedge from the ball back 3r against its flight (outer orange, inner hot yellow). Small paths per shot on
     purpose: one batched path over the whole arena rasterises slower in a full frame (measured, perf 9.3) */
  for(const b of BUL){if(b.dark)continue;const sp=Math.hypot(b.vx,b.vy)||1,ux=b.vx/sp,uy=b.vy/sp;for(const [w,l,col] of BSTK){const h=b.r*w,L=b.r*l;
      cx.beginPath();cx.moveTo(b.x-uy*h,b.y+ux*h);cx.lineTo(b.x-ux*L,b.y-uy*L);cx.lineTo(b.x+uy*h,b.y-ux*h);cx.closePath();cx.fillStyle=col;cx.fill()}}
  let dn=0;for(const b of BUL){if(b.dark){dn++;if(b.sk!=null){const sp=Math.hypot(b.vx,b.vy)||1,tl=b.r*3.4;cx.strokeStyle=b.sk>0?'rgba(224,82,240,.55)':'rgba(224,82,240,.3)';cx.lineWidth=b.r*1.2;cx.beginPath();cx.moveTo(b.x,b.y);cx.lineTo(b.x-b.vx/sp*tl,b.y-b.vy/sp*tl);cx.stroke()}}
    tStamp(bulCell(Math.round(b.r),b.dark),b.x,b.y)}
  cx.lineCap='butt';if(!dn)return;
  cx.strokeStyle='rgba(224,82,240,.5)';cx.lineWidth=1.4;for(const b of BUL)if(b.dark){const pr=b.r*(1.45+.25*Math.sin(gT*10+b.x));cx.beginPath();cx.arc(b.x,b.y,pr,0,TAU);cx.stroke()}
}/* steered dark shots are marked by their tail only: a light dot in the middle of the dark ball read as an eye */
function drawShards(){if(!SHD.length)return;cx.lineCap='round';cx.beginPath();for(const s of SHD){cx.moveTo(s.x,s.y);cx.lineTo(s.x-s.vx*.025,s.y-s.vy*.025)}cx.strokeStyle=INK;cx.lineWidth=4.6;cx.stroke();cx.strokeStyle='#ffffff';cx.lineWidth=2.2;cx.stroke();cx.lineCap='butt'}

/* ---------- comets (STYLE 5.4) ---------- */
/* the tail is one flat ribbon that tapers to a point and fades out toward its end (name and signature kept: renderHome and
   the store-art tool call it). col must be '#rrggbb' */
function ribbon(tr,w0,col,a){const n=tr.length/2;if(n<3)return;cx.beginPath();const L=[],Rr=[];
  for(let i=0;i<n;i++){const x=tr[i*2],y=tr[i*2+1],j=Math.min(n-1,i+1),h=Math.max(0,i-1);let dx=tr[j*2]-tr[h*2],dy=tr[j*2+1]-tr[h*2+1];const d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;const w=w0*(i/(n-1));L.push(x-dy*w,y+dx*w);Rr.push(x+dy*w,y-dx*w)}
  cx.moveTo(L[0],L[1]);for(let i=2;i<L.length;i+=2)cx.lineTo(L[i],L[i+1]);for(let i=Rr.length-2;i>=0;i-=2)cx.lineTo(Rr[i],Rr[i+1]);cx.closePath();
  const g=cx.createLinearGradient(tr[0],tr[1],tr[n*2-2],tr[n*2-1]);g.addColorStop(0,hexA(col,0));g.addColorStop(.45,hexA(col,a*.55));g.addColorStop(1,hexA(col,a));cx.fillStyle=g;cx.fill()}
/* hero palettes (STYLE 2.7): ball face, ball side, flame deep / mid / core, mark. Any other comet colour (skins, STORM, rainbow)
   uses the formula, cached by colour (at most 32) */
const HPAL={nova:{ball:'#c8faff',side:'#1aa0d8',deep:'#1f8bff',mid:'#5feaff',core:'#e6fdff',mark:''},
  ember:{ball:'#ffd9b0',side:'#c9600f',deep:'#ff8a1e',mid:'#ffb84a',core:'#fff1d6',mark:'#c9600f'},
  volt:{ball:'#fff6b0',side:'#c98a00',deep:'#ffa800',mid:'#ffe95c',core:'#fffbe6',mark:'#c98a00'},
  titan:{ball:'#ffd0ec',side:'#c42a86',deep:'#ff3fae',mid:'#ff8ccc',core:'#ffe6f3',mark:'#c42a86'},
  rico:{ball:'#dcffcc',side:'#3a9a2a',deep:'#2fbf3a',mid:'#9dff7a',core:'#f2ffe8',mark:'#3a9a2a'},
  sage:{ball:'#fffbe8',side:'#c9a040',deep:'#ffc21a',mid:'#fff0b0',core:'#ffffff',mark:'#b8902a'},
  jinx:{ball:'#ecdcff',side:'#6a2bd0',deep:'#8a3cff',mid:'#c58bff',core:'#f5ecff',mark:'#6a2bd0'}};
const HPC=new Map();
function heroPal(col){const id=typeof R!=='undefined'&&R?R.hero:'',h=HEROES[id];if(h&&col===h.col&&HPAL[id])return HPAL[id];
  let p=HPC.get(col);if(!p){if(HPC.size>=(v2('smooth')?48:32))HPC.clear();p={ball:toneH(col,.6),side:toneS(col,'s'),deep:toneS(col,'b'),mid:col,core:toneH(col,.75),mark:toneS(col,'s')};HPC.set(col,p)}return p}
/* each hero's small mark on its ball, upright, in the hero's mark colour with an INK outline (Nova, the plain comet, has none) */
function heroMark(id,r,col){const m=r*.34,P=heroPal(col);cx.beginPath();
  switch(id){
    case 'ember':cx.moveTo(m*.15,-m*1.4);cx.bezierCurveTo(m*1.2,-m*.3,m*1.05,m*1,0,m*1.05);cx.bezierCurveTo(-m*.95,m*1,-m*1.05,0,-m*.55,-m*.55);cx.quadraticCurveTo(-m*.35,0,-m*.05,m*.05);cx.quadraticCurveTo(-m*.2,-m*.75,m*.15,-m*1.4);cx.closePath();break;
    case 'volt':{const P2=[[.3,-1.25],[-.62,.18],[-.04,.18],[-.3,1.25],[.62,-.2],[.04,-.2]];P2.forEach(([x,y],i)=>i?cx.lineTo(x*m,y*m):cx.moveTo(x*m,y*m));cx.closePath();break}
    case 'titan':for(let i=0;i<6;i++){const a=i*TAU/6;cx.lineTo(Math.cos(a)*m*1.25,Math.sin(a)*m*1.25)}cx.closePath();break;
    case 'rico':{/* one ricochet zigzag up to the top-right (three dots plus the ball's rim arc read as a face) */
      const Z=[[-1.25,.55],[-.5,-.2],[-.05,.55],[.75,-.55]];cx.lineJoin=cx.lineCap='round';Z.forEach(([x,y],i)=>i?cx.lineTo(x*m,y*m):cx.moveTo(x*m,y*m));
      cx.strokeStyle=INK;cx.lineWidth=m*.62+2.4;cx.stroke();cx.strokeStyle=P.mark;cx.lineWidth=m*.62;cx.stroke();
      cx.beginPath();cx.moveTo(m*1.3,-m*1.15);cx.lineTo(m*.3,-m*.95);cx.lineTo(m*1.05,-m*.15);cx.closePath();mkA();cx.strokeStyle=INK;cx.lineWidth=2.4;cx.stroke();cx.fillStyle=P.mark;cx.fill();mkB();cx.lineCap='butt';return}
    case 'sage':cx.moveTo(0,-m*1.25);cx.lineTo(m*.85,0);cx.lineTo(0,m*1.25);cx.lineTo(-m*.85,0);cx.closePath();break;
    case 'jinx':star(0,0,4,m*1.35,m*.4);break;
    default:return;
  }
  mkA();cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=2.4;cx.stroke();cx.fillStyle=P.mark||P.side;cx.fill();mkB()}/* 2.4 under the fill = 1.2 shows */
/* MKT (squash's steady mark): the undeformed transform the outline is stroked in, so it stays 1.2 u under the mark's 30% squash */
let MKT=null,MKD=null;const mkA=()=>{if(MKT){MKD=cx.getTransform();cx.setTransform(MKT)}},mkB=()=>{if(MKD){cx.setTransform(MKD);MKD=null}};
/* one toon flame tongue (the sampler's): a round front of radius r facing ang, a tail len long tapering to a point behind it
   with wavy licks (wob, phase ph). Adds to the current path */
function flameT(x,y,r,ang,len,wob,ph){const bx=-Math.cos(ang),by=-Math.sin(ang),nx=-by,ny=bx,N=8;
  for(let i=0;i<=6;i++){const a=ang+Math.PI/2-i*Math.PI/6,X=x+Math.cos(a)*r,Y=y+Math.sin(a)*r;i?cx.lineTo(X,Y):cx.moveTo(X,Y)}
  for(let i=1;i<=N;i++){const t=i/N,h=r*Math.pow(1-t,.9)*(1+wob*Math.sin(t*9+ph));cx.lineTo(x+bx*t*len+nx*h,y+by*t*len+ny*h)}
  for(let i=N-1;i>=1;i--){const t=i/N,h=r*Math.pow(1-t,.9)*(1+wob*Math.sin(t*9+ph+1.7));cx.lineTo(x+bx*t*len-nx*h,y+by*t*len-ny*h)}
  cx.closePath()}
/* Last Heart trail (1.2.42): at your last heart the comet trail loses up to 40% of its colour (toward a grey of the same
   brightness), in 4 steps so the colours stay cached; the ball, the flame and the ghost twin keep theirs */
const DRN={};
function drain(hex,k){const q=Math.round(k*4)/4;if(q<=0||typeof hex!=='string'||!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(hex))return hex;const key=hex+'|'+q;let v=DRN[key];if(v)return v;
  const c=tRgb(hex),l=c[0]*.299+c[1]*.587+c[2]*.114,t=.4*q;return DRN[key]=tHex(c[0]+(l-c[0])*t,c[1]+(l-c[1])*t,c[2]+(l-c[2])*t)}
/* the three tongues of a fast comet's flame: [side turn, length factor, radius factor] */
const FLT=[[0,1,1],[.42,.62,.72],[-.38,.55,.72]];
function drawComets(){
  for(const c of COM){
    const col=heroCol(),P=heroPal(col),sp=Math.hypot(c.vx,c.vy),tr=c.trail,fast=c.blaze&&!c.ghost,storm=R&&R.stormT>0,
      show=!(c===hero&&hero.gone)&&(c.ghost||!(hero.inv>0&&Math.sin(gT*40)>0)),lf=lowFx();
    /* no glow (STYLE 12.10, perf 9.3): the flame and the outline carry the comet */
    if(tr.length>=6){if(c.ghost)ribbon(tr,c.r*.6,P.mid,.16);
      else if(c.blaze){
    ribbon(tr,c.r*.98,drain(P.deep,lhK),.88);
    const fl=fusList(),smb=storm&&v2('smooth');/* smooth: the rainbow trails behind the comet, on the core (.45 r), or on the mid ribbon when a fusion colours the core */
    if(smb&&fl.length)smCore(tr,c.r*.6,.9,lhK);else ribbon(tr,c.r*.6,drain(P.mid,lhK),.9);
    if(smb&&!fl.length)smCore(tr,c.r*.45,.95,lhK);
    else ribbon(tr,c.r*.28,drain(fl.length?fuseCol(fl[fl.length-1]):P.core,lhK),.95)
  }
      else ribbon(tr,c.r*.6,drain(P.mid,lhK),.3)}
    if(!show)continue;
    const s=c.r/13,f=c.face,cs=FSH.claim('sqBall',c,Math.min(.32,sp/S.vmax*.32)),st=cs?cs.st:Math.min(.32,sp/S.vmax*.32);/* cs: the contact squash (squash.js) */
    const cfl=cs&&cs.sq>0;if(cfl){cx.save();cx.translate(cs.x,cs.y);cx.transform(cs.ba,cs.bb,cs.bb,cs.bd,0,0);cx.translate(-c.x,-c.y)}/* the flame flattens with the ball at a contact */
    if(fast){/* toon flame: three tongues, one INK outline under all of them, then the deep, mid and core bands; its round front
      moves forward with the ball's stretch so a rim of flame always shows ahead of the ball */
      const nT=lf?1:3,ph=gT*14,bx=-Math.cos(f),by=-Math.sin(f),fx=c.x-bx*c.r*st,fy=c.y-by*c.r*st;
    cx.lineJoin='round';
      /* the INK outline is the same tongues 2.75 u fatter, filled (a 5.5 u stroke of these paths costs far more, perf 9.3) */
      cx.beginPath();
    for(let i=0;i<nT;i++){
      const T=FLT[i];
      flameT(fx,fy,19*s*T[2]+2.75,f-T[0],76*s*T[1]+4,.12,i*2+ph)
    }
    cx.fillStyle=INK;
    cx.fill();
      if(storm&&v2('smooth'))smFlame(fx,fy,s,f,bx,by,nT,ph,P);/* smooth: each tongue drifts through STORMC */
      else for(const [fr,fl2,o,fc] of [[19,76,0,P.deep],[15,58,2,P.mid],[10.5,40,4,P.core]]){
      cx.beginPath();
      for(let i=0;i<nT;i++){
        const T=FLT[i];
        flameT(fx+bx*o*s,fy+by*o*s,fr*s*T[2],f-T[0],fl2*s*T[1],.12,i*2+ph)
      }
      cx.fillStyle=fc;
      cx.fill()
    }
  }
    /* 2.0 feature ghosts (c.fg: Supers, TRIPLE COMET, Twin Flip): one reduced tongue in the lane's tint c.tint (never white), 2 paths */
    if(!fast&&c.fg&&c.blaze&&!lf){
      const T=FLT[0],bx=-Math.cos(f),by=-Math.sin(f),ph=gT*14;
      cx.lineJoin='round';
      cx.beginPath();
      flameT(c.x,c.y,15*s*T[2]+2.2,f-T[0],52*s*T[1]+3,.12,ph);
      cx.fillStyle=INK;
      cx.fill();
      cx.beginPath();
      flameT(c.x+bx*2*s,c.y+by*2*s,12*s*T[2],f-T[0],40*s*T[1],.12,ph);
      cx.fillStyle=c.tint||P.mid;
      cx.fill()
    }
    if(cfl)cx.restore();
    if(storm&&!c.ghost&&v2('smooth'))smHalo(cs?cs.x:c.x,cs?cs.y:c.y,c.r);/* smooth: the steady STORM halo, at any speed, over the flame */
    if(cs){cx.save();cx.translate(cs.x-c.x,cs.y-c.y)}/* the parts follow the ball's drawn centre */
    if(c===hero)FSH.emit('drawHero',c,st,lf);/* 2.0q: parts on the hero comet (QB), over the flame and under the ball */
    if(cs)cx.restore();
    /* the ball: one baked toy ball per colour at TREF, stamped at the comet's radius, squashed along its flight */
    cx.save();
  if(cs){cx.translate(cs.x,cs.y);cx.transform(cs.a,cs.b,cs.c,cs.d,0,0)}else{
  cx.translate(c.x,c.y);
  cx.rotate(f);
  cx.scale(1+st,1-st*.6);
  cx.rotate(-f)}
    if(c.ghost)cx.globalAlpha*=.42;
    const ti=R&&R.hero==='titan';
  tStamp(ballCell({ball:P.ball,side:P.side,deep:P.deep,lw:ti?3.2:2.8,r:ti?19:14}),0,0,c.r/TREF);
    if(!c.ghost&&R&&!cs)heroMark(R.hero,c.r,col);
    else if(c.ghost){
    cx.globalAlpha/=.42;
    disc(0,0,c.r*.98);
    cx.strokeStyle=INK;
    cx.lineWidth=1.6;
    cx.stroke()
  }/* a crisp INK ring keeps the faded twin from going muddy */
    {const bw=c===hero?bkfW(c):0;if(bw){disc(0,0,c.r+1);cx.strokeStyle=INK;cx.lineWidth=bw+2.4;cx.stroke();cx.strokeStyle=col;cx.lineWidth=bw;cx.stroke()}}/* Bank First (flag bankf): banked this flight, a bw u outline in the hero colour on an INK edge */
    cx.restore();
    /* steady mark (squash): drawn after the ball, deformed 30% of the ball's squash and stretch, its outline kept at 1.2 u */
    if(cs&&!c.ghost&&R){cx.save();cx.translate(cs.x,cs.y);MKT=cx.getTransform();cx.transform(cs.ma,cs.mb,cs.mc,cs.md,0,0);heroMark(R.hero,c.r,col);MKT=null;cx.restore()}
    /* sparkles (pure white belongs to the comet): fast, or any time in STORM */
    if(!c.ghost&&!lf&&(fast||storm)){
    const a=gT*1.5,ca=Math.cos(a),sa=Math.sin(a);
      /* sparkPath's shape, the three of each colour in one path (2 fills, not 6) */
      for(const k of[0,1]){
      cx.beginPath();
      for(const [dx,dy,z] of [[-24,-12,6],[18,-22,4.8],[27,4,3.6]]){
        const X=c.x+(dx*ca-dy*sa)*s+(k?0:.8),Y=c.y+(dx*sa+dy*ca)*s+(k?0:1.4),q=k?z*s:z*s+1.6;
        cx.moveTo(X,Y-q);
        cx.quadraticCurveTo(X,Y,X+q,Y);
        cx.quadraticCurveTo(X,Y,X,Y+q);
        cx.quadraticCurveTo(X,Y,X-q,Y);
        cx.quadraticCurveTo(X,Y,X,Y-q);
        cx.closePath()
      }
      cx.fillStyle=k?'#ffffff':INK;
      cx.fill()
    }
  }
    if(!c.ghost&&R){
    const fl=fusList();
    if(fl.length)fuseMarks(c,fl);
      if(R.fS&&hero.blaze){
      const a=-gT*3.2,x=c.x+Math.cos(a)*(c.r+12),y=c.y+Math.sin(a)*(c.r+12);
      star(x,y,4,7,2.5);
      cx.lineJoin='round';
      cx.strokeStyle=INK;
      cx.lineWidth=2.4;
      cx.stroke();
      cx.fillStyle='#ffd030';
      cx.fill()
    }
      if(hero.ocT>0){
      const fr=hero.ocT/OC_T,rr2=c.r+7,a0=-Math.PI/2;
      cx.lineCap='round';
      cx.beginPath();
      cx.arc(c.x,c.y,rr2,a0,a0+TAU*fr);
      inkStroke(cx,3.5,hero.ocT<1.5&&Math.sin(gT*24)<0?'#ffffff':OC_COL);
      cx.lineCap='butt'
    }
      if(hero.splN>0){
      const rr3=c.r+13,a1=gT*2.4;
      cx.beginPath();
      for(let i=0;i<hero.splN;i++){
        const a=a1+i*TAU/3,x=c.x+Math.cos(a)*rr3,y=c.y+Math.sin(a)*rr3;
        cx.moveTo(x,y-6);
        cx.lineTo(x+4,y);
        cx.lineTo(x,y+4);
        cx.lineTo(x-4,y);
        cx.closePath()
      }
        cx.lineJoin='round';
      cx.strokeStyle=INK;
      cx.lineWidth=2.4;
      cx.stroke();
      cx.fillStyle=SPL_COL;
      cx.fill()
    }
  }
    if(!c.ghost){
      if(R.aegis){
      disc(c.x,c.y,c.r+7);
      cx.strokeStyle=INK;
      cx.lineWidth=4.6;
      cx.stroke();
      cx.strokeStyle=`rgba(130,225,255,${.75+.25*Math.sin(gT*4)})`;
      cx.lineWidth=2.6;
      cx.stroke()
    }
      /* charge pips (the only charge readout): yellow toy pips, dark when spent, a pie while one refills */
      const nC=S.charges,y=c.y+c.r+11,pr=3.4;
    cx.lineJoin='round';
      cx.beginPath();
    for(let i=0;i<nC;i++){
      const x=c.x+(i-(nC-1)/2)*9.5;
      cx.moveTo(x+pr,y);
      cx.arc(x,y,pr,0,TAU)
    }
    cx.strokeStyle=INK;
    cx.lineWidth=2.4;
    cx.stroke();
      cx.beginPath();
    let nf=0;
    for(let i=0;i<nC;i++){
      if(i>=hero.charges)continue;
      const x=c.x+(i-(nC-1)/2)*9.5;
      cx.moveTo(x+pr,y);
      cx.arc(x,y,pr,0,TAU);
      nf++
    }
    if(nf){
      cx.fillStyle='#ffc21a';
      cx.fill()
    }
      cx.beginPath();
    let ne=0;
    for(let i=0;i<nC;i++){
      if(i<hero.charges)continue;
      const x=c.x+(i-(nC-1)/2)*9.5;
      cx.moveTo(x+pr,y);
      cx.arc(x,y,pr,0,TAU);
      ne++
    }
      if(ne){
      cx.fillStyle='#2a1f4f';
      cx.fill();
      if(hero.emptyT>0){
        cx.strokeStyle=REDC;
        cx.lineWidth=1.4;
        cx.stroke()
      }
    }
      if(nf){
      cx.beginPath();
      for(let i=0;i<nC;i++){
        if(i>=hero.charges)continue;
        const x=c.x+(i-(nC-1)/2)*9.5;
        cx.moveTo(x-.9,y-1.2);
        cx.arc(x-1.1,y-1.2,1.15,0,TAU)
      }
      cx.fillStyle='rgba(255,255,255,.9)';
      cx.fill()
    }
      if(hero.charges<nC){
      const x=c.x+(hero.charges-(nC-1)/2)*9.5;
      cx.fillStyle='rgba(255,194,26,.8)';
      cx.beginPath();
      cx.moveTo(x,y);
      cx.arc(x,y,pr-.6,-Math.PI/2,-Math.PI/2+TAU*hero.chargeT);
      cx.closePath();
      cx.fill()
    }
      if(aim||hero.focus<S.focus-.01){
      cx.lineCap='round';
      cx.beginPath();
      cx.arc(c.x,c.y,c.r+16,-Math.PI/2,-Math.PI/2+TAU*Math.max(.001,hero.focus/S.focus));
      inkStroke(cx,3,hero.focus>0?TEAL:REDC);
      cx.lineCap='butt'
    }
      if(hero.blaze&&R.stormT<=0&&R.chain>=1&&hero.charges>=1){
      const s0=Math.hypot(hero.vx,hero.vy),th=S.vmax*S.blazeFrac;
      if(s0<th*1.45){
        const a=.6+.4*Math.sin(gT*30),ga=cx.globalAlpha;
        disc(c.x,c.y,c.r+9);
        cx.globalAlpha=ga*a*.6;
        cx.strokeStyle=INK;
        cx.lineWidth=4.4;
        cx.stroke();
        cx.globalAlpha=ga*a;
        cx.strokeStyle='#ffffff';
        cx.lineWidth=2.4;
        cx.stroke();
        cx.globalAlpha=ga
      }
    }
      if(!hero.blaze&&state==='play'){
      let near=false;
      for(const e of E)if(!e.dead&&e.spawnT<=0&&e.dmg>0&&d2(e,hero)<(e.r+70)**2){
        near=true;
        break
      }
        if(near){
        cx.setLineDash([4,4]);
        cx.lineDashOffset=gT*30;
        disc(c.x,c.y,c.r+5);
        inkStroke(cx,2.4,REDC,.5+.4*Math.sin(gT*14));
        cx.setLineDash([])
      }
    }
    }
  }
}
/* ---------- cells (Fusion Core, Overclock, Lodestone, Splitter): toy gems on a ground shadow, a pulse ring with INK under,
   the icon in white with an INK outline and a bobbing yellow pointer ---------- */
/* the colour stays opaque and the ring thins out instead of fading (a faded colour over INK turns khaki on grass and sand); a = 0..~.6 */
function cellRing(x,y,rad,col,a){const f=Math.min(1,a/.6);if(f<.05)return;const ga=cx.globalAlpha,w=.6+2.4*f;disc(x,y,rad);cx.globalAlpha=ga*.35*f;cx.strokeStyle=INK;cx.lineWidth=w+2.4;cx.stroke();cx.globalAlpha=ga;cx.strokeStyle=col;cx.lineWidth=w;cx.stroke()}
function cellArrow(x,ay){cx.beginPath();cx.moveTo(x-5,ay-4);cx.lineTo(x+5,ay-4);cx.lineTo(x,ay+4);cx.closePath();cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=2.8;cx.stroke();cx.fillStyle='#ffc21a';cx.fill()}
/* cell-size stand-ins (1.2.45): a white icon whose hole is a closed INK-rimmed loop reads as an eye at 1x (STYLE.md rule 6), so the
   Fusion Core and the fusion smash chip draw Inferno's drop-with-a-hole as a solid flame and Plague Reaper's ball without its two round cut-outs; the cards keep their own icon */
const CELLICO={inferno:'flameS',plague:'plagueS'};
function cellIco(id){const i=(CARDS[id]&&CARDS[id].i)||id;return CELLICO[i]||i}
/* Fusion Core: a spinning faceted hexagon gem in the fusion's colour with the fusion's icon */
function drawCore(){const k=R.core,col=fuseCol(k.id),t=k.t||0,q=Math.min(1,t/.35),pp=1+2.2*(q-1)**3+1.2*(q-1)**2,r=CORE_R*Math.max(.2,pp),y=k.y+Math.sin(gT*3)*2.5;
  const pr=(gT*1.6)%1;cellRing(k.x,y,r+6+pr*22,col,.55*(1-pr));
  shadowAt(cx,k.x+1,k.y+r+5,r*.95,4.4,.38);
  gemFacets(ngonV(k.x,y,r,6,gT*1.8),k.x,y,[toneS(col,'b'),col,toneH(col,.5)],toneS(col,'s'),2,3,false);
  icoO(cellIco(k.id),k.x,y,r*.82,'#ffffff');
  cellArrow(k.x,y-r-16-Math.abs(Math.sin(gT*5))*4)}
/* Overclock Cell: a lime rounded square (flat on top; the Splitter is the diamond) rocking gently, with a bolt; it blinks in its last 2 s */
function drawOc(){const k=ocCell,t=k.t,q=Math.min(1,t/.3),r=OC_R*Math.max(.2,1+2.2*(q-1)**3+1.2*(q-1)**2),y=k.y+Math.sin(gT*3.4)*2.5,col=OC_COL;
  if(t>OC_LIFE-2&&Math.sin(gT*22)<0)return;
  const pr=(gT*1.8)%1;cellRing(k.x,y,r+6+pr*20,col,.6*(1-pr));
  shadowAt(cx,k.x+1,k.y+r+6,r*.9,4.4,.38);
  cx.save();cx.translate(k.x,y);toyFlat(cx,c=>rngon(c,0,0,r*1.15,4,Math.PI/4,3),{col,dark:'#8fc21a',side:'#5a8a0e',lw:2,drop:3,rot:Math.sin(gT*2)*.15,fl:false});cx.restore();
  icoO('bolt',k.x,y,r*.85,'#ffffff');
  cellArrow(k.x,y-r-18-Math.abs(Math.sin(gT*5))*4)}
/* Lodestone (1.2.16): a round lavender stone with the magnet icon; once opened, three arcs spin inward, rings fall toward the
   centre and a rim arc shows the time left */
function drawLs(){const k=lsCell,t=k.t,q=Math.min(1,t/.3),r=LS_R*Math.max(.2,1+2.2*(q-1)**3+1.2*(q-1)**2),y=k.y+Math.sin(gT*3.1)*2.5,col=LS_COL;
  if(t>LS_LIFE-2&&Math.sin(gT*22)<0)return;
  const pr=(gT*1.6)%1;cellRing(k.x,y,r+26-pr*20,col,.6*pr);
  shadowAt(cx,k.x+1,k.y+r+6,r*.9,4.4,.38);
  cx.save();cx.translate(k.x,y);toyFlat(cx,c=>{c.beginPath();c.arc(0,0,r*1.05,0,TAU)},{col,dark:'#9a78d8',side:'#5e48a0',lw:2,drop:3,fl:false});cx.restore();
  /* a plain horseshoe, tilted 45 degrees, red pole ends: the white magnet icon (two pole tips over a U) read as a little face */
  {const a=r*.3,L=r*.36,w=r*.27;cx.save();cx.translate(k.x,y+r*.05);cx.rotate(-Math.PI/4);cx.lineJoin='round';cx.lineCap='butt';
    cx.beginPath();cx.moveTo(-a,-L);cx.lineTo(-a,0);cx.arc(0,0,a,Math.PI,0,true);cx.lineTo(a,-L);cx.strokeStyle=INK;cx.lineWidth=w+2.4;cx.stroke();cx.strokeStyle='#ffffff';cx.lineWidth=w;cx.stroke();
    cx.beginPath();cx.moveTo(-a,-L);cx.lineTo(-a,-L*.45);cx.moveTo(a,-L);cx.lineTo(a,-L*.45);cx.strokeStyle='#ff3d4a';cx.stroke();cx.restore()}
  cellArrow(k.x,y-r-18-Math.abs(Math.sin(gT*5))*4)}
/* Splitter (1.2.18): a teal diamond with the twin icon; it pulses and blinks out in its last 2 s */
function drawSpl(){const k=splCell,t=k.t,q=Math.min(1,t/.3),r=SPL_R*Math.max(.2,1+2.2*(q-1)**3+1.2*(q-1)**2),y=k.y+Math.sin(gT*3.4)*2.5,col=SPL_COL;
  if(t>SPL_LIFE-2&&Math.sin(gT*22)<0)return;
  const pr=(gT*1.6)%1;cellRing(k.x,y,r+26-pr*20,col,.6*pr);
  shadowAt(cx,k.x+1,k.y+r+8,r*.9,4.4,.38);
  const R2=r*1.3;cx.save();cx.translate(k.x,y);toyFlat(cx,c=>rngon(c,0,0,R2,4,0,2.5),{col,dark:'#2fae9c',side:'#1a7a6c',lw:2,drop:3,fl:false});cx.restore();
  icoO('twin',k.x,y,r*.82,'#ffffff');
  cellArrow(k.x,y-R2-16-Math.abs(Math.sin(gT*5))*4)}
function drawLsOpen(){const o=lsOpen,f=1-o.t/LS_T,col=LS_COL,a0=-gT*4.2;
  cx.fillStyle=hexA(col,.07);disc(o.x,o.y,LS_RAD);cx.fill();
  cx.lineWidth=2;for(let i=0;i<3;i++){const p=((gT*1.4)+i/3)%1,rr2=LS_RAD*(1-p)+10;cx.strokeStyle=hexA(col,.45*p);disc(o.x,o.y,rr2);cx.stroke()}
  cx.lineCap='round';cx.beginPath();for(let i=0;i<3;i++){const a=a0+i*TAU/3;cx.moveTo(o.x+Math.cos(a)*30,o.y+Math.sin(a)*30);cx.arc(o.x,o.y,30,a,a+1.3)}inkStroke(cx,4,col);
  disc(o.x,o.y,13);cx.fillStyle=INK;cx.fill();
  cx.beginPath();cx.arc(o.x,o.y,19,-Math.PI/2,-Math.PI/2+TAU*f);inkStroke(cx,3.5,o.t>LS_T-1&&Math.sin(gT*24)<0?'#ffffff':col);cx.lineCap='butt'}
/* the smash: the two ability chips slide together, then the fusion's chip pops and fades (real time, so hit-stop does not stall
   it). Chips are toy discs: INK outline, blue face, white icon; the fusion's chip is ringed in its colour */
function drawFuseFx(rdt){const f=FUSEFX[0];f.t+=rdt;if(f.t>1.5){FUSEFX.length=0;return}const C=CARDS[f.id],col=fuseCol(f.id),y=f.y-46;
  const chip=(ic,x,yy,sz,band,al)=>{const R=sz*.72;cx.globalAlpha=al;cx.save();cx.translate(x,yy);toyFlat(cx,c=>{c.beginPath();c.arc(0,0,R,0,TAU)},{col:'#3a7af0',dark:'#1f4fc4',side:'#12348f',lw:2.5,drop:2.5,fl:false});
    if(band){cx.beginPath();cx.arc(0,0,R-2.6,0,TAU);cx.strokeStyle=band;cx.lineWidth=3;cx.stroke()}cx.restore();icoO(ic,x,yy,sz,'#ffffff');cx.globalAlpha=1};
  if(f.t<.45){const p=f.t/.45,e=p*p,d=46*(1-e);chip(CARDS[C.req[0]].i||C.req[0],f.x-d,y,20,'',1);chip(CARDS[C.req[1]].i||C.req[1],f.x+d,y,20,'',1)}
  else{const p=(f.t-.45)/1.05,sz=26+12*Math.min(1,p*3),al=p<.6?1:Math.max(0,1-(p-.6)/.4),yy=y-p*10;chip(cellIco(f.id),f.x,yy,sz,col,al);
    cx.globalAlpha=al;cx.textAlign='center';cx.textBaseline='middle';const s1=1+.25*Math.max(0,1-p*5);cx.font=`400 ${Math.round(20*s1)}px ${FT}`;otext(f.hd||'FUSION!',f.x,yy-sz*.72-16,col,4);cx.font='400 15px '+FT;otext(f.nm||'',f.x,yy+sz*.72+14,'#ffffff',3.5);cx.globalAlpha=1}}
/* the fusions this run, as small diamonds orbiting the comet (INK outline, lit half) */
function fuseMarks(c,fl){const n=Math.min(4,fl.length),rad=c.r+9;for(let i=0;i<n;i++){const id=fl[fl.length-1-i],a=gT*2.4+i*TAU/n,x=c.x+Math.cos(a)*rad,y=c.y+Math.sin(a)*rad,fc=fuseCol(id);
  cx.save();cx.translate(x,y);cx.rotate(a+Math.PI/2);cx.lineJoin='round';cx.beginPath();cx.moveTo(6,0);cx.lineTo(0,4.2);cx.lineTo(-6,0);cx.lineTo(0,-4.2);cx.closePath();cx.strokeStyle=INK;cx.lineWidth=2.4;cx.stroke();
  cx.fillStyle=fc;cx.fill();cx.fillStyle=toneH(fc,.55);cx.beginPath();cx.moveTo(6,0);cx.lineTo(0,-4.2);cx.lineTo(0,0);cx.closePath();cx.fill();cx.restore()}}
/* Moons: small cream toy balls on the exact orbit the game uses (they block shots and hit enemies), each with a blob shadow */
function drawMoons(){const n=moonCount();if(!n||hero.gone)return;const rad=hero.r+26;
  for(let i=0;i<n;i++){const a=gT*3.4+i*TAU/n;shadowAt(cx,hero.x+Math.cos(a)*rad+.6,hero.y+Math.sin(a)*rad+5,5.8,2.8,.3)}
  for(let i=0;i<n;i++){const a=gT*3.4+i*TAU/n;tStamp(ballCell({ball:'#fff3d6',side:'#c9a66b',deep:'#c9a66b',lw:1.4,band:0,r:5.2}),hero.x+Math.cos(a)*rad,hero.y+Math.sin(a)*rad,5.2/TREF)}}

/* a Vault: each locked chest is tied to its Pylon by a dashed tether and ringed (INK under the violet) */
function drawVault(){cx.setLineDash([6,6]);cx.lineDashOffset=-gT*20;for(const p of PK){const e=p.lock;if(!e||e.dead)continue;const a=e.spawnT>0?.25:.75,ga=cx.globalAlpha;
  cx.beginPath();cx.moveTo(e.x,e.y);cx.lineTo(p.x,p.y);cx.moveTo(p.x+24+1.5*Math.sin(gT*4),p.y);cx.arc(p.x,p.y,24+1.5*Math.sin(gT*4),0,TAU);
  cx.globalAlpha=ga*a*.5/.75;cx.strokeStyle=INK;cx.lineWidth=4.4;cx.stroke();cx.globalAlpha=ga*a;cx.strokeStyle='#c9a7ff';cx.lineWidth=2.4;cx.stroke();cx.globalAlpha=ga}cx.setLineDash([])}
function drawRings(){for(const r of RING){if(r.t<0)continue;const p=r.t/r.life,rad=lerp(r.r0,r.r1,1-Math.pow(1-p,3)),w=r.w*(1-p)+1,ga=cx.globalAlpha;disc(r.x,r.y,rad);
  cx.globalAlpha=ga*(1-p)*.6;cx.strokeStyle=INK;cx.lineWidth=w+2.4;cx.stroke();cx.globalAlpha=ga;cx.strokeStyle=hexA(r.col,1-p);cx.lineWidth=w;cx.stroke()}}
function drawBolts(){if(!BOLT.length)return;if(v2('smooth')){smBolts();return}/* smooth.js: hashed, steady zigzags */cx.lineJoin='round';cx.lineCap='round';for(const b of BOLT){const a=1-b.t/b.life;
    if(b.heal){cx.setLineDash([5,5]);cx.lineDashOffset=-b.t*90;cx.beginPath();cx.moveTo(b.ax,b.ay);cx.lineTo(b.bx,b.by);cx.globalAlpha=a*.5;cx.strokeStyle=INK;cx.lineWidth=4.4;cx.stroke();cx.globalAlpha=a;cx.strokeStyle='#2ee6b0';cx.lineWidth=2.4;cx.stroke();cx.setLineDash([]);continue}
    cx.beginPath();cx.moveTo(b.ax,b.ay);const n=5;for(let i=1;i<n;i++){const f=i/n;cx.lineTo(lerp(b.ax,b.bx,f)+rr(-8,8),lerp(b.ay,b.by,f)+rr(-8,8))}cx.lineTo(b.bx,b.by);cx.globalAlpha=a;cx.strokeStyle=INK;cx.lineWidth=5.5;cx.stroke();cx.strokeStyle='#fff27a';cx.lineWidth=2.4;cx.stroke()}cx.lineCap='butt';cx.globalAlpha=1}

/* impact pops (STYLE 6.1): killEnemy calls pop(x,y,r); a comic star and three puffs for .22 s, drawn in drawParticles. At most 12
   (the oldest goes); no randomness (the puffs' angle is a hash of the position) */
const POP=[];
function pop(x,y,r){if(POP.length>=12)POP.shift();POP.push({x,y,r:r||10,t0:gT})}
function drawParticles(){const lf=lowFx();
  /* each toy bit carries its own INK, drawn right under it at its alpha: square bits an INK square 1.6 larger, shards an INK
     triangle about 1.2 larger (their outline). Per bit on purpose: one batched path over the whole arena rasterises far slower
     in a full frame (perf 9.3). Bits under 2.2 u get none (an outline would turn them into INK dots); lowFx: shards only */
  for(const p of PT){if(p.hid)continue;/* fly.js: a sent kill's pieces wait for its pop (drawn there) */const a=clamp(p.life/p.max,0,1);cx.globalAlpha=a;
    if(p.k===0){cx.strokeStyle=p.col;cx.lineWidth=p.sz;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(p.x-p.vx*.03,p.y-p.vy*.03);cx.stroke()}
    else if(p.k===2){const ol=p.sz>=2.2;let g=ol?1+1.3/p.sz:1,c=Math.cos(p.rot)*p.sz,d=Math.sin(p.rot)*p.sz;
      if(ol){cx.beginPath();cx.moveTo(p.x+c*g,p.y+d*g);cx.lineTo(p.x-d*.6*g,p.y+c*.6*g);cx.lineTo(p.x-c*.7*g,p.y-d*.7*g);cx.closePath();cx.fillStyle=INK;cx.fill()}
      cx.beginPath();cx.moveTo(p.x+c,p.y+d);cx.lineTo(p.x-d*.6,p.y+c*.6);cx.lineTo(p.x-c*.7,p.y-d*.7);cx.closePath();cx.fillStyle=p.col;cx.fill()}
    else{if(!lf&&p.sz>=2.2){cx.fillStyle=INK;cx.fillRect(p.x-p.sz/2-.8,p.y-p.sz/2-.8,p.sz+1.6,p.sz+1.6)}cx.fillStyle=p.col;cx.fillRect(p.x-p.sz/2,p.y-p.sz/2,p.sz,p.sz)}}
  cx.globalAlpha=1;
  for(let i=POP.length-1;i>=0;i--){const o=POP[i],p=(gT-o.t0)/.22;if(p>=1||p<0){POP.splice(i,1);continue}
    /* it pops out to full size, holds, then shrinks away (opaque: a fading yellow star turns khaki on the dark and sand floors) */
    const R0=(9+.9*o.r)*(p<.45?.6+.6*p/.45:p<.7?1.2:1.2*(1-p)/.3),al=p<.5?1:1-(p-.5)/.5,h=(o.x*7+o.y*13)%6.28;cx.globalAlpha=al;
    if(!lf){cx.beginPath();for(let j=0;j<3;j++){const a=h+j*TAU/3,d=R0*.95,pr=(5+j)*(.7+.5*p);cx.moveTo(o.x+Math.cos(a)*d+pr,o.y+Math.sin(a)*d+pr*.18);cx.arc(o.x+Math.cos(a)*d,o.y+Math.sin(a)*d+pr*.18,pr,0,TAU)}cx.fillStyle='rgba(120,170,210,.55)';cx.fill();
      cx.beginPath();for(let j=0;j<3;j++){const a=h+j*TAU/3,d=R0*.95,pr=(5+j)*(.7+.5*p)*.9;cx.moveTo(o.x+Math.cos(a)*d+pr,o.y+Math.sin(a)*d);cx.arc(o.x+Math.cos(a)*d-pr*.08,o.y+Math.sin(a)*d-pr*.05,pr,0,TAU)}cx.fillStyle='rgba(255,255,255,.92)';cx.fill()}
    cx.globalAlpha=1;cx.beginPath();for(let j=0;j<16;j++){const a=h+j*TAU/16,d=R0*(j%2?.45:j%4?1:1.2)/1.2;j?cx.lineTo(o.x+Math.cos(a)*d,o.y+Math.sin(a)*d):cx.moveTo(o.x+Math.cos(a)*d,o.y+Math.sin(a)*d)}cx.closePath();
    cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=4;cx.stroke();
    cx.save();cx.translate(o.x,o.y);cx.scale(R0,R0);cx.fillStyle=tGrad('pop',c=>{const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#ffffff');g.addColorStop(.45,'#fff6a0');g.addColorStop(1,'#ffc21a');return g});cx.fill();cx.restore()}
  cx.globalAlpha=1}
/* floating texts: damage numbers (the crowd) get an INK outline only; crits and word labels also get the hard INK drop */
function drawTexts(){cx.textAlign='center';cx.textBaseline='middle';const hx=hero?hero.x:-999,hy=hero?hero.y:-999;for(const t of TX){const a=clamp((t.life-t.t)/Math.min(.16,t.life*.4),0,1),sc=(t.t<.08?1+(.08-t.t)*6:1)*(.75+.25*a),dh=(t.x-hx)**2+(t.y-hy)**2;cx.globalAlpha=a*(dh<1600?.4+.6*dh/1600:1);cx.font=`400 ${Math.round(t.size*sc*(t.n?1.06:1)*10)/10}px ${FT}`;const s=String(t.s).toUpperCase(),col=t.n&&t.col==='#ffd25a'?'#ffd030':t.col;if(t.n&&t.size<14)otext(s,t.x,t.y,col);else stext(s,t.x,t.y,col,t.n?1.1:1.4)}cx.globalAlpha=1}

/* ---------- aiming ---------- */
function aimPath(v){let x=hero.x,y=hero.y,dx=v.dx,dy=v.dy,left=110+440*v.pow;const pts=[[x,y]],r=hero.r;
  for(let b=0;b<6&&left>0;b++){const tx=dx>0?(AW-r-x)/dx:dx<0?(r-x)/dx:1e9,ty=dy>0?(AH-r-y)/dy:dy<0?(r-y)/dy:1e9;let t=Math.max(0,Math.min(tx,ty,left)),hb=null;
    for(const o of OBS){if(o.t<.3)continue;const R2=o.r+r,fx=x-o.x,fy=y-o.y,bb=fx*dx+fy*dy,cc=fx*fx+fy*fy-R2*R2;if(cc<0)continue;const disc2=bb*bb-cc;if(disc2<=0)continue;const tt=-bb-Math.sqrt(disc2);if(tt>.5&&tt<t){t=tt;hb=o}}
    let hp=null;for(const o of HAZ){if(o.k!=='portal'||o.t<.4)continue;const fx=x-o.x,fy=y-o.y,bb=fx*dx+fy*dy,cc=fx*fx+fy*fy-o.r*o.r;let tt;if(cc<0){if(b>0)continue;tt=0}else{const disc2=bb*bb-cc;if(disc2<=0)continue;tt=-bb-Math.sqrt(disc2);if(tt<=.5)continue}if(tt<t){t=tt;hp=o;hb=null}}
    x+=dx*t;y+=dy*t;left-=t;pts.push([x,y]);if(left<=0)break;
    if(hp){const o=hp.link;x=o.x+dx*(o.r+r+2);y=o.y+dy*(o.r+r+2);pts.push([x,y,1]);continue}
    if(hb){const R2=hb.r+r,nx=(x-hb.x)/R2,ny=(y-hb.y)/R2,vn=dx*nx+dy*ny;dx-=2*vn*nx;dy-=2*vn*ny;left*=1.08}else if(tx<=ty)dx=-dx;else dy=-dy}
  return pts}
/* the aim line (STYLE 6.2): the dots keep their size fade and fade out in 3 alpha buckets, each bucket one INK path of discs and
   one path of PAPER discs (6 fills in all; red with no charge); bounce rings INK then white; twin lines white over INK */
const AIMB=[[],[],[]],AIMA=[.79,.48,.16],AIMI=[.79,.55,.32],AIMN=[.9,.66,.34];/* AIMI: INK ring alpha (the far bucket stays legible on ice/sand); AIMN: no-charge red dots (not pink on blossom) */
function drawAim(){const v=aimVec(aim);if(!v){return}
  const pts=aimPath(v),total=110+440*v.pow,ok=hero.charges>=1,col=ok?PAPER:REDC,rc=ok?'#ffffff':REDC,B=AIMB,RG=[];let acc=0;
  B[0].length=B[1].length=B[2].length=0;
  for(let i=1;i<pts.length;i++){if(pts[i][2])continue;const [ax,ay]=pts[i-1],[bx,by]=pts[i],L=Math.hypot(bx-ax,by-ay)||1;
    for(let s=(13-acc%13)%13;s<L;s+=13){const f=(acc+s)/total;if(f>=1)continue;B[f<1/3?0:f<2/3?1:2].push(ax+(bx-ax)*s/L,ay+(by-ay)*s/L,3.1*(1-f*.5))}
    acc+=L;if(i<pts.length-1)RG.push(bx,by,Math.max(0,.85*(1-acc/total)))}
  cx.save();cx.setLineDash([]);cx.lineCap='round';
  for(let b=0;b<3;b++){const q=B[b];if(!q.length)continue;cx.globalAlpha=AIMI[b];
    /* INK: rings r..r+1.3 (even-odd, so the INK never sits under the dot and greys it at low alpha); then the dots */
    cx.beginPath();for(let j=0;j<q.length;j+=3){const x=q[j],y=q[j+1],r=q[j+2];cx.moveTo(x+r+1.3,y);cx.arc(x,y,r+1.3,0,TAU);cx.moveTo(x+r,y);cx.arc(x,y,r,0,TAU)}cx.fillStyle=INK;cx.fill('evenodd');cx.globalAlpha=ok?AIMA[b]:AIMN[b];
    cx.beginPath();for(let j=0;j<q.length;j+=3){const x=q[j],y=q[j+1],r=q[j+2];cx.moveTo(x+r,y);cx.arc(x,y,r,0,TAU)}cx.fillStyle=col;cx.fill()}
  for(let j=0;j<RG.length;j+=3){cx.globalAlpha=RG[j+2];disc(RG[j],RG[j+1],6.5);cx.strokeStyle=INK;cx.lineWidth=3.6;cx.stroke();cx.strokeStyle=rc;cx.lineWidth=1.8;cx.stroke()}
  if(lv('twin')){const base=Math.atan2(v.dy,v.dx);cx.beginPath();for(const o of [-1,1]){cx.moveTo(hero.x,hero.y);cx.lineTo(hero.x+Math.cos(base+o*.24)*90,hero.y+Math.sin(base+o*.24)*90)}
    cx.globalAlpha=.4;cx.strokeStyle=INK;cx.lineWidth=3.6;cx.stroke();cx.globalAlpha=.5;cx.strokeStyle='#ffffff';cx.lineWidth=1.4;cx.stroke()}
  cx.globalAlpha=1;cx.font='400 12px '+FT;cx.letterSpacing='.5px';cx.textAlign='center';cx.textBaseline='middle';stext(ok?(v.pow>=1?T('MAX'):Math.round(v.pow*100)+'%'):T('NO CHARGE'),hero.x,hero.y-hero.r-26,rc,1.1);cx.letterSpacing='0px';cx.restore()
}
/* the drag knob: the same white toy ball as the hints' ghost knob, stamped from the toy atlas (CSS px) */
const KNOB={ball:'#ffffff',side:'#a9c4ff',deep:'#a9c4ff',lw:2,band:0,r:8};
function knob(x,y,r,dy){const ga=cx.globalAlpha;cx.globalAlpha=ga*.3;cx.fillStyle=INK;disc(x,y+dy,r+1);cx.fill();cx.globalAlpha=ga;tStamp(ballCell(KNOB),x,y,r/TREF)}
function drawDrag(){const a=aim;if(a.pad)return;const z=WIDE?1:UIZ,R0=22*z,d=Math.hypot(a.x-a.sx,a.y-a.sy);cx.save();cx.lineCap='round';cx.setLineDash([]);
  cx.globalAlpha=.1;cx.fillStyle='#ffffff';disc(a.sx,a.sy,R0);cx.fill();
  cx.globalAlpha=1;disc(a.sx,a.sy,R0);cx.globalAlpha=.6;cx.strokeStyle=INK;cx.lineWidth=4.2*z;cx.stroke();cx.globalAlpha=.7;cx.strokeStyle='#ffffff';cx.lineWidth=2.2*z;cx.stroke();
  if(d>R0+2){const ux=(a.x-a.sx)/d,uy=(a.y-a.sy)/d;cx.beginPath();cx.moveTo(a.sx+ux*R0,a.sy+uy*R0);cx.lineTo(a.x,a.y);cx.globalAlpha=.6;cx.strokeStyle=INK;cx.lineWidth=5*z;cx.stroke();cx.globalAlpha=.9;cx.strokeStyle='#ffffff';cx.lineWidth=3*z;cx.stroke()}
  cx.globalAlpha=1;knob(a.x,a.y,8*z,2.5*z);cx.restore()}

/* ---------- arena overlays: boss bar, chain, banners, hints ---------- */
/* a notched ribbon path centred on (0,0): w wide, h tall, the ends cut in by n */
function ribbonPath(w,h,n){const x=w/2,y=h/2;cx.beginPath();cx.moveTo(-x,-y);cx.lineTo(x,-y);cx.lineTo(x-n,0);cx.lineTo(x,y);cx.lineTo(-x,y);cx.lineTo(-x+n,0);cx.closePath()}
/* a glossy display-text fill for px-sized Lilita centred on y 0 (textBaseline middle; glyphs span -.42em..+.33em): c0 -> c1 at 62%
   -> c2, the top 62% lifted toward white by .25 (the gloss, a hard edge; skipped on lowFx); cached per colours and size */
function glossFill(c0,c1,c2,px){const lo=lowFx(),k='gf'+c0+c1+c2+px+(lo?'L':'');return tGrad(k,c=>{const g=c.createLinearGradient(0,-.42*px,0,.33*px);
  if(lo){g.addColorStop(0,c0);g.addColorStop(.62,c1);g.addColorStop(1,c2)}else{g.addColorStop(0,toneH(c0,.25));g.addColorStop(.619,toneH(c1,.25));g.addColorStop(.62,c1);g.addColorStop(1,c2)}return g})}
function drawBossBar(){
  const b=WV&&WV.boss0;
  if(!b||b.dead||b.spawnT>0)return;
  const w=AW-60,f=clamp(b.hp/b.maxHp,0,1),fw=(w+2)*f,hex=/^#[0-9a-f]{6}$/i.test(b.col);
  cx.save();
  cx.setLineDash([]);
  cx.fillStyle=INK;
  rrect(26,10,w+8,18,9);
  cx.fill();
  rrect(26,8,w+8,18,9);
  cx.fill();
  cx.fillStyle='#4a1022';
  rrect(29,11,w+2,12,6);
  cx.fill();
  if(fw>0){
    cx.fillStyle=b.rage?tGrad('bbR',c=>{
      const g=c.createLinearGradient(0,11,0,23);
      g.addColorStop(0,'#ff8a7a');
      g.addColorStop(.5,REDC);
      g.addColorStop(1,'#c41f34');
      return g
    })
      :hex?tGrad('bb'+b.col,c=>{
      const g=c.createLinearGradient(0,11,0,23);
      g.addColorStop(0,toneH(b.col,.3));
      g.addColorStop(.5,b.col);
      g.addColorStop(1,toneH(b.col,-.25));
      return g
    }):b.col;
    rrect(29,11,Math.max(12,fw),12,6);
    cx.fill();
    if(fw>16){
      cx.fillStyle='rgba(255,255,255,.45)';
      rrect(34,13,fw-10,1.6,.8);
      cx.fill()
    }
  }
  cx.fillStyle=INK;
  for(const q of [.25,.5,.75])cx.fillRect(29+(w+2)*q-.6,11,1.2,12);
  cx.font='400 12px '+FT;
  cx.textAlign='center';
  cx.textBaseline='top';
  cx.letterSpacing='1px';
  const od=b.od||b.wuO,lb=T(b.name).toUpperCase()+(od?' · '+T('OVERDRIVE'):b.rage?' · '+T('ENRAGED'):''),lw=cx.measureText(lb).width;
  if(lw>w-8)cx.font='400 '+(12*(w-8)/lw).toFixed(2)+'px '+FT;
  stext(lb,AW/2+.6,30,od?'#ffc21a':b.rage?'#ff9aa0':'#ffffff',1.1);
  cx.letterSpacing='0px';
  cx.restore()
}

/* chain number fill per tier (STYLE 6.2): white, yellow, orange, then the STORM colours cycling */
function chainFill(n,sp){if(sp||(n>=10&&n<25))return glossFill('#fff27a','#ffc21a','#ff8a1e',44);if(n<10)return'#ffffff';if(n<50)return glossFill('#ffd08a','#ff8a1e','#ff4a1a',44);
  const c=v2('smooth')?smDrift(gT):STORMC[Math.floor(gT*10)%8];return glossFill(c,c,c,44)}
/* a comic burst behind the Flight Tally total: INK outline and drop, a cached unit radial fill */
function tallyBurst(n,ro,ri){cx.save();cx.translate(0,3);star(0,0,n,ro,ri);cx.fillStyle=INK;cx.fill();cx.restore();star(0,0,n,ro,ri);cx.strokeStyle=INK;cx.lineWidth=4;cx.lineJoin='round';cx.stroke();
  cx.save();cx.scale(ro,ro);cx.fillStyle=tGrad('tally',c=>{const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#fff6a0');g.addColorStop(.55,'#ffd84a');g.addColorStop(1,'#ffc21a');return g});cx.fill();cx.restore()}
function drawChain(){
  /* the Flight Tally: one number that climbs step by step (kills, x banks, x re-flicks), its step named under it, then the total and its pay */
  if(chainPop){const c=chainPop;if(!c.steps){c.steps=[{v:c.n||0,l:T('KILLS')}];c.tot=c.n||0;c.xp=c.xp||0;c.life=c.life||.8}const t=c.t,ns=c.steps.length,tf=ns*TSTEP,a=t<c.life-.15?1:Math.max(0,(c.life-t)/.15),live=R.chain>=3&&hero.blaze,y=(WV&&WV.boss0&&!WV.boss0.dead?16:0)+(live?144:112);
    const fin=t>=tf,si=Math.min(ns-1,Math.floor(t/TSTEP)),st=c.steps[si],p0=si?c.steps[si-1].v:0,q=clamp((t-si*TSTEP)/.1,0,1),v=fin?c.tot:Math.round(lerp(p0,st.v,q)),ps=fin?Math.max(0,1-(t-tf)/.12):1-q;
    cx.save();cx.setLineDash([]);cx.globalAlpha=a;cx.translate(AW/2,y);cx.textAlign='center';cx.textBaseline='middle';
    const gold=c.spk&&(fin||st.spk),burst=fin&&(c.tot>=25||c.spk);
    if(burst)tallyBurst(c.spk?4:10,28*(1+.2*ps),(c.spk?11:20)*(1+.2*ps));
    const sc=1+(fin||gold?.35:.2)*ps;cx.scale(sc,sc);cx.font='400 26px '+FT;cx.letterSpacing='0px';gtext(fin?'= '+v:String(v),0,0,burst?'#ffffff':gold?'#ffd030':'#ffffff',5,2.4);
    cx.font='400 11px '+FT;cx.letterSpacing='1px';gtext(fin?T('+{0} XP · +STORM',c.xp):st.l,0,24,fin?'#7ff6ff':gold?'#ffd030':'#ffffff',3,1);cx.letterSpacing='0px';cx.restore()}
  if(R.chain>=3&&hero.blaze){const n=R.chain,sc=1+chainPulse*.35,ns='×'+n;
    cx.save();cx.setLineDash([]);cx.translate(AW/2,WV&&WV.boss0&&!WV.boss0.dead?80:64);cx.scale(sc,sc);cx.rotate(-.06);cx.textAlign='center';cx.textBaseline='middle';cx.font='400 44px '+FT;cx.letterSpacing='0px';gtext(ns,0,0,chainFill(n,R.fS),7,4);
    if(R.fS){const sx=-cx.measureText(ns).width/2-16,a=gT*2;cx.save();cx.translate(sx,0);cx.save();cx.translate(0,2.4);cx.rotate(a);star(0,0,4,11,4);cx.fillStyle=INK;cx.fill();cx.restore();
      cx.rotate(a);star(0,0,4,11,4);cx.strokeStyle=INK;cx.lineWidth=3;cx.lineJoin='round';cx.stroke();cx.fillStyle='#ffd030';cx.fill();cx.restore()}
    /* the sub-line on a pink notched ribbon */
    const s=T('CHAIN  ·  ×{0} LOOT',(1+Math.min(n,100)*.03).toFixed(2));cx.font='400 11px '+FT;cx.letterSpacing='1px';const rw=cx.measureText(s).width+24;
    cx.translate(0,30);cx.save();cx.translate(0,2.5);ribbonPath(rw,18,6);cx.fillStyle=INK;cx.fill();cx.restore();
    ribbonPath(rw,18,6);cx.fillStyle=tGrad('chainRib',c=>{const g=c.createLinearGradient(0,-9,0,9);g.addColorStop(0,'#ff5aa8');g.addColorStop(1,'#d8207a');return g});cx.fill();cx.strokeStyle=INK;cx.lineWidth=2;cx.lineJoin='round';cx.stroke();
    gtext(s,.5,.5,'#ffffff',3,1.2);cx.letterSpacing='0px';cx.restore()}
}
function drawCallout(){if(!callout)return;const t=callout.t,a=t<.92?1:Math.max(0,1-(t-.92)/.16),sc=(t<.12?.6+t/.12*.6:1.2-Math.min(.2,(t-.12)*.4))*(.8+.2*a);const cy=((R&&R.chain>=3&&hero&&hero.blaze)||chainPop?AH*.29:AH*.22)+(WV&&WV.boss0&&!WV.boss0.dead?16:0);cx.save();/* never over the comet: the text fades while the comet is behind it */cx.globalAlpha=a*(hero&&Math.abs(hero.y-cy)<40&&Math.abs(hero.x-AW/2)<150?.35:1);/* below the chain counter and its gold line, so the three never overlap */cx.translate(AW/2,cy);const lz=1+.05*Math.min(Math.max((callout.lv|0)-1,0),4);cx.scale(sc*lz,sc*lz);cx.textAlign='center';cx.textBaseline='middle';cx.font='400 34px '+FT;cx.letterSpacing='.5px';const ct=String(T(callout.txt)).toUpperCase(),cw=cx.measureText(ct).width*1.2;if(cw>AW-20)cx.scale((AW-20)/cw,(AW-20)/cw);/* a long translation is scaled to fit the arena */
  const col=callout.col==='#ffffff'?(v2('smooth')?smDrift(gT):STORMC[Math.floor(gT*10)%8]):callout.col;gtext(ct,0,0,/^#[0-9a-f]{6}$/i.test(col)?glossFill(col,col,col,34):col,6,3);cx.letterSpacing='0px';cx.restore()}
function drawBanner(){
  if(!banner)return;
  const L=banner.life||2.3,t=banner.t,a=t<.25?t/.25:t>L-.5?Math.max(0,1-(t-(L-.5))/.5):1,sc=t<.25?1.4-.4*(t/.25):1;
  cx.save();
  cx.setLineDash([]);
  cx.globalAlpha=a;
  cx.translate(AW/2,AH*.36);
  cx.scale(sc,sc);
  cx.textAlign='center';
  cx.textBaseline='middle';
  cx.letterSpacing='0px';
  const F1='400 40px '+FT,F2='400 14.5px '+FT,F3='400 12px '+FT,T1=String(banner.txt).toUpperCase();
  cx.font=F1;
  const tw=cx.measureText(T1).width;
  let k=1;
  {
    let mw=tw;
    cx.font=F2;
    for(const s of [banner.sub,banner.sub2])if(s)mw=Math.max(mw,cx.measureText(s).width);
    if(banner.tag){
      cx.font=F3;
      mw=Math.max(mw,cx.measureText(banner.tag).width*1.15)
    }
    if(banner.rec){
      cx.font=F2;
      mw=Math.max(mw,cx.measureText(banner.rec).width*1.2)
    }
    if(mw*1.1>AW-24){
      k=(AW-24)/(mw*1.1);
      cx.scale(k,k)
    }
  }
  /* the blue ribbon plate behind the name: title width + 40, never wider than the arena less 8; it fades out .6-.9 s before the
     title (it is opaque and would hide a boss or enemies spawning under it) and sits at .8 (no INK drop, so it does
     not darken through) while a boss is alive */
  const pw=Math.min(tw+40,(AW-8)/(sc*k)),bo=WV&&WV.boss0&&!WV.boss0.dead,pa=clamp((L-.9-t)/.3,0,1)*(bo?.8:1);
  if(pa>0){
    cx.save();
    cx.globalAlpha=a*pa;
    if(!bo){
      cx.save();
      cx.translate(0,3);
      ribbonPath(pw,50,10);
      cx.fillStyle=INK;
      cx.fill();
      cx.restore()
    }
  ribbonPath(pw,50,10);
    cx.fillStyle=tGrad('banPlate',c=>{
      const g=c.createLinearGradient(0,-25,0,25);
      g.addColorStop(0,'#3a7af0');
      g.addColorStop(1,'#1a4fb8');
      return g
    });
    cx.fill();
  cx.save();
    cx.clip();
    cx.fillStyle='rgba(255,255,255,.16)';
    cx.fillRect(-pw/2,-25,pw,21);
    cx.restore();
    cx.strokeStyle=INK;
    cx.lineWidth=2.5;
    cx.lineJoin='round';
    cx.stroke();
    cx.restore()
  }
  /* a surprise wave: a small tag line above the name, and its reward under the rule */
  if(banner.tag){
    cx.font=F3;
    cx.letterSpacing='2px';
    gtext(banner.tag,0,-36,banner.col,4,1.2);
    cx.letterSpacing='0px'
  }
  /* record chase: a gold line above the name (above the tag when there is one); a NEW RECORD pulses in */
  if(banner.rec){
    const y=banner.tag?-60:-38,p=banner.recHot?1+.18*Math.max(0,1-t/.5)*Math.abs(Math.sin(t*14)):1;
    cx.save();
    cx.translate(0,y);
    cx.scale(p,p);
    cx.font=banner.recHot?'400 17px '+FT:F2;
    cx.letterSpacing='1.5px';
    gtext(banner.rec,0,0,'#ffd030',4,1.5);
    cx.restore()
  }
  cx.font=F1;
  gtext(T1,0,0,banner.col,7,3);
  if(banner.sub){
    cx.font=F2;
    cx.letterSpacing='.4px';
    gtext(banner.sub,0,39,'#ffffff',4,1.5)
  }
  if(banner.sub2){
    cx.font=F2;
    cx.letterSpacing='.4px';
    gtext(banner.sub2,0,61,'#ffe45a',4,1.5)
  }
  cx.letterSpacing='0px';
  /* boss intro best bar (1.2.56): your best share of this boss as a gold fill that grows in, INK notches at its phases */
  if(banner.bpb>0)drawBpBar(banner.bpb*clamp((t-.3)/.5,0,1),banner.bpn||[]);
  cx.restore()
}
function drawBpBar(p,ns){
  const w=150,h=9,x=-w/2,y=74;
  cx.save();
  rrect(x-1.5,y+.5,w+3,h+3,6);
  cx.fillStyle=INK;
  cx.fill();
  rrect(x,y,w,h,4.5);
  cx.fillStyle='#2a2540';
  cx.fill();
  const f=clamp(p,0,100)/100;
  if(f>0){
    cx.save();
    rrect(x,y,w,h,4.5);
    cx.clip();
    cx.fillStyle='#ffd030';
    cx.fillRect(x,y,w*f,h);
    cx.fillStyle='rgba(255,255,255,.4)';
    cx.fillRect(x,y,w*f,h*.4);
    cx.restore()
  }
  cx.fillStyle=INK;
  for(const n of ns)cx.fillRect(x+w*n/100-1,y,2,h);
  rrect(x,y,w,h,4.5);
  cx.strokeStyle=INK;
  cx.lineWidth=2;
  cx.stroke();
  cx.restore()
}
/* the ghost drag of the hints: a dashed white line over INK from the comet, and the white toy knob */
function ghostDrag(x0,y0,x1,y1,hx,hy){cx.setLineDash([4,5]);cx.lineCap='round';cx.beginPath();cx.moveTo(x0,y0);cx.lineTo(x1,y1);inkStroke(cx,2,'#ffffff');cx.setLineDash([]);knob(hx,hy,10,2.5)}

/* 1.2.30 next-flick nudge: while a new player is still learning to stay fast (waves 1-2, until the fast hint is learned),
   a comet that has sat slow for 1.2 s with no aim shows the ghost drag again, pulled back away from the closest enemy,
   and a ring pulses on that enemy. Drawing only: no rnd(), no gameplay change. */
let nudge=null,restAt=-1;
function nudgeHint(){
  nudge=null;if(!hero||aim||state!=='play'||!WV||WV.phase!=='fight'||Math.hypot(hero.vx,hero.vy)>=S.vmax*S.blazeFrac){restAt=-1;return}
  if(restAt<0||gT<restAt)restAt=gT;const it=gT-restAt-1.2;if(it<0)return;
  let tg=null,bd=1e9;for(const e of E){if(e.dead||e.spawnT>0||e.x<0||e.x>AW||e.y<0||e.y>AH)continue;const d=Math.hypot(e.x-hero.x,e.y-hero.y);if(d<bd){bd=d;tg=e}}
  if(!tg||bd<1)return;const ux=(tg.x-hero.x)/bd,uy=(tg.y-hero.y)/bd;nudge={ex:tg.x,ey:tg.y,ux,uy,t:it};
  /* the hand stays inside the arena: a drag can start anywhere, so for a comet resting on a wall the gesture moves inward */
  const room=Math.max(0,Math.min(ux>0?(hero.x-14)/ux:ux<0?(AW-14-hero.x)/-ux:1e9,uy>0?(hero.y-14)/uy:uy<0?(AH-14-hero.y)/-uy:1e9));
  const p=(it*.8)%1.6,f=Math.min(1,p/1.1),L=28+f*70-Math.max(0,98-room),hx=hero.x-ux*L,hy=hero.y-uy*L;nudge.hx=hx;nudge.hy=hy;
  cx.save();cx.globalAlpha=Math.min(1,it*3)*(p<1.1?1:Math.max(0,1-(p-1.1)*3));const g=Math.min(bd,Math.max(L,40)*1.6);ghostDrag(hero.x,hero.y,hero.x+ux*g,hero.y+uy*g,hx,hy);
  cx.globalAlpha=Math.min(1,it*3)*.85;disc(tg.x,tg.y,tg.r+7+3*Math.sin(it*7));inkStroke(cx,2.5,'#ffffff');cx.restore()}

function drawHints(){
  let msg=null,sub=null;
  if(!G.hints.flick&&R.wave<=1){msg=COARSE?T('Drag back anywhere, then release'):T('Click, drag back, then release');sub=T('Hold to slow time while you aim');
    if(!aim){const p=(gT*.8)%1.6,f=Math.min(1,p/1.1);cx.save();cx.globalAlpha=p<1.1?1:Math.max(0,1-(p-1.1)*3);const hx=hero.x+30,hy=hero.y+40+f*70;ghostDrag(hero.x,hero.y,hero.x-(hx-hero.x)*1.6,hero.y-(hy-hero.y)*1.6,hx,hy);cx.restore()}}
  else if(!G.hints.fast&&R.wave<=2){msg=T('Fast = you smash. Slow = you get hurt.');sub=T('Flick again before you stop to keep your chain going');if(R.bestChain>=6){G.hints.fast=1;save()}else nudgeHint()}
  else if(!G.hints.charge&&R.wave<=3&&hero.charges===0){msg=T('Out of charges. The yellow dots refill.');sub=null;G.hints.charge=1}
  if(!msg)return;cx.textAlign='center';cx.textBaseline='middle';cx.letterSpacing='0px';const fit=(s,wt,px)=>{cx.font=wt+' '+px+'px '+FT;const w=cx.measureText(s).width;if(w>AW-16)cx.font=wt+' '+(px*(AW-16)/w).toFixed(2)+'px '+FT};/* a long translation is set a little smaller instead of leaving the arena */
  fit(msg,400,15.5);const y=AH-58;stext(msg,AW/2,y,'#ffffff',1.5);if(sub){fit(sub,400,12.5);stext(sub,AW/2,y+22,'#eef4ff',1.3)}
}

/* ---------- title screen backdrop ---------- */
const DECO=[];
function homeTick(dt){
  const r=clamp(Math.min(W,H)*.03,13,30),v=Math.max(W,H)*.4;
  /* the three DECO draws run on both titles: they are part of every seeded run's random sequence (ebot, v2chk identity) */
  if(DECO.length<3)DECO.push({x:rr(r,W-r),y:rr(r,H-r),a:rnd()*TAU,col:pick(['#ff6b81','#ff8a3c','#b388ff','#ffcf3f']),tr:[]});
  if(v2('home')){/* 2.0: the title diorama (hangar.js) */
    hgTick(dt);
    gT+=dt;
    return
  }
  for(const d of DECO){
    let vx=Math.cos(d.a)*v,vy=Math.sin(d.a)*v;
    d.x+=vx*dt;
    d.y+=vy*dt;
    if(d.x<r||d.x>W-r){
      vx=-vx;
      d.x=clamp(d.x,r,W-r)
    }
    if(d.y<r||d.y>H-r){
      vy=-vy;
      d.y=clamp(d.y,r,H-r)
    }
    d.a=Math.atan2(vy,vx);
    d.tr.push(d.x,d.y);
    if(d.tr.length>34)d.tr.splice(0,2)
  }
  gT+=dt;
}
function renderHome(){
  if(v2('home')){/* 2.0: the title diorama (hangar.js) instead of the three toy comets */
    hgDraw();
    return
  }
  /* the page (pageC, blitted by render()) and three toy comets bouncing around it: ribbon, a soft shadow, the baked ball */
  const r=clamp(Math.min(W,H)*.03,13,30);
  cx.setTransform(DPR,0,0,DPR,0,0);
  for(const d of DECO){
    if(d.x>W+r||d.y>H+r){
      d.x=W/2;
      d.y=H/2;
      d.tr.length=0
    }
    ribbon(d.tr,r*.95,d.col,.6);
    cx.save();
    cx.translate(d.x+r*.1,d.y+r*.62);
    cx.scale(1.1*r,.5*r);
    cx.fillStyle=tGrad('decoSh',c=>{
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(6,16,60,.42)');
      g.addColorStop(.6,'rgba(6,16,60,.3)');
      g.addColorStop(1,'rgba(6,16,60,0)');
      return g
    });
    cx.beginPath();
    cx.arc(0,0,1,0,TAU);
    cx.fill();
    cx.restore();
    tStamp(ballCell({ball:toneH(d.col,.6),side:toneS(d.col,'s'),deep:toneS(d.col,'b'),lw:2.6,r}),d.x,d.y,r/TREF)
  }
  cx.setTransform(1,0,0,1,0,0);
}

/* ---------- test hooks ---------- */
if(TEST){window.__fs={get G(){return G},get R(){return R},get S(){return S},get E(){return E},get WV(){return WV},get hero(){return hero},get state(){return state},newRun,flick,startWave,addCard,computeStats,gainXp,hurt,
  setSpeed:v=>{TSPD=v},HURTLOG,activateStorm,get OBS(){return OBS},get HAZ(){return HAZ},get LAS(){return LAS},get BUL(){return BUL},get MRK(){return MRK},mkCrawler,mkEnemy,addAffix,aimPath,killAll:()=>{for(const e of E)if(!e.dead)dmgEnemy(e,1e9,false,null,'test')},save,CARDS,EN,
  get view(){return{OX,OY,SC,W,H,WIDE}},get nudge(){return nudge}}}
