'use strict';
/* Flickstorm: drawing. Flat shapes with one lit upper-left facet and a soft offset shadow, no outlines; only the comet glows.
   Soft edges come from gradients and faint offset copies, never from shadowBlur or per-frame sprite copies. */
const INK='#0b0e14',PAPER='#f4ecdc',YEL='#ffcf3f',REDC='#f0524b',TEAL='#39cfc0',PAGE='#141a2c';
let bgC=null;const VIG={};const AFL=[];let aflF=-1;

/* ---------- small drawing helpers ---------- */
function rrect(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}
function star(x,y,n,ro,ri2){cx.beginPath();for(let i=0;i<n*2;i++){const r=i%2?ri2:ro,a=i*Math.PI/n-Math.PI/2;cx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}cx.closePath()}
function poly(n,r,rot){cx.beginPath();for(let i=0;i<n;i++){const a=rot+i*TAU/n;cx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}cx.closePath()}
function disc(x,y,r){cx.beginPath();cx.arc(x,y,Math.max(.1,r),0,TAU)}
/* text with an ink outline */
function otext(s,x,y,col,lw){cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=lw||3.5;cx.strokeText(s,x,y);cx.fillStyle=col;cx.fillText(s,x,y)}
/* text with an outline and a hard drop shadow, for the big callouts */
function btext(s,x,y,col,lw,off){cx.lineJoin='round';cx.fillStyle=INK;cx.strokeStyle=INK;cx.lineWidth=lw;cx.strokeText(s,x+off,y+off);cx.strokeText(s,x,y);cx.fillStyle=col;cx.fillText(s,x,y)}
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
/* text with a soft offset shadow instead of an ink outline (two dark copies, then the colour) */
function stext(s,x,y,col,d){cx.fillStyle='rgba(6,9,22,.78)';cx.fillText(s,x+d*.3,y+d*1.15);cx.fillStyle=col;cx.fillText(s,x,y)}
/* big display text (chain, callouts, banners): a faint offset copy as its shadow (no shadowBlur, no sprites) */
function gtext(s,x,y,col,b,oy){cx.fillStyle='rgba(5,8,20,.45)';cx.fillText(s,x,y+oy*1.1);cx.fillStyle=col;cx.fillText(s,x,y)}
/* a soft round glow in one colour (one cached unit radial gradient per colour, scaled into place; the comet only) */
const GLOW={};
function glow(x,y,R,col,a){const k=col+a;let g=GLOW[k];if(!g){g=GLOW[k]=cx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,hexA(col,a));g.addColorStop(.42,hexA(col,a*.42));g.addColorStop(1,hexA(col,0))}
  cx.save();cx.translate(x,y);cx.scale(R,R);cx.fillStyle=g;disc(0,0,1);cx.fill();cx.restore()}

/* ---------- playfield: flat colour, a printed pattern per region, court markings ---------- */
function buildBg(){
  const bi=(state==='home'||!R)?homeBiome:Math.max(0,R.biome),b=BIOMES[bi];
  const w=Math.max(2,Math.round(AW*SC*DPR)),h=Math.max(2,Math.round(AH*SC*DPR)),k=w/AW;
  bgC=bgC||document.createElement('canvas');bgC.width=w;bgC.height=h;
  const c=bgC.getContext('2d');c.setTransform(k,0,0,k,0,0);
  /* the floor, with rounded corners */
  c.beginPath();c.roundRect?c.roundRect(0,0,AW,AH,12):c.rect(0,0,AW,AH);c.fillStyle=b.bg;c.fill();c.save();c.clip();
  /* the region's printed pattern, faint */
  c.globalAlpha=.5;c.fillStyle=b.bg2;c.strokeStyle=b.bg2;c.lineWidth=1.2;
  if(bi===0){for(let y=12.5;y<AH;y+=25)for(let x=12.5;x<AW;x+=25){c.beginPath();c.arc(x,y,1.2,0,TAU);c.fill()}}
  else if(bi===1){c.beginPath();for(let d=-AH;d<AW;d+=20){c.moveTo(d,0);c.lineTo(d+AH,AH)}c.stroke()}
  else if(bi===2){for(let y=14,r=0;y<AH;y+=28,r++)for(let x=(r%2?28:14);x<AW;x+=28){c.beginPath();c.moveTo(x,y-3.5);c.lineTo(x+4,y+3);c.lineTo(x-4,y+3);c.closePath();c.fill()}}
  else{c.lineWidth=1.4;c.beginPath();for(let y=15;y<AH;y+=30)for(let x=15;x<AW;x+=30){c.moveTo(x-3,y);c.lineTo(x+3,y);c.moveTo(x,y-3);c.lineTo(x,y+3)}c.stroke()}
  c.globalAlpha=1;
  /* court markings at very low alpha */
  c.lineWidth=2;c.strokeStyle=hexA(b.acc,.1);
  c.beginPath();c.moveTo(0,AH/2);c.lineTo(AW,AH/2);c.stroke();
  c.beginPath();c.arc(AW/2,AH/2,72,0,TAU);c.stroke();
  c.fillStyle=hexA(b.acc,.13);c.beginPath();c.arc(AW/2,AH/2,5,0,TAU);c.fill();
  for(const y of [0,AH]){c.beginPath();c.arc(AW/2,y,96,0,TAU);c.stroke()}
  c.restore();
  bgDirty=false;
}

function render(rdt){
  if(bgDirty||!bgC)buildBg();
  cx.setTransform(1,0,0,1,0,0);cx.globalAlpha=1;cx.globalCompositeOperation='source-over';
  cx.fillStyle=PAGE;cx.fillRect(0,0,cv.width,cv.height);
  if(state==='home'||state==='boot'||!R||!hero){renderHome(rdt);return}
  shakeA*=Math.exp(-rdt*10);let sx=0,sy=0;if(shakeA>.3&&G.set.shake){sx=rr(-1,1)*shakeA;sy=rr(-1,1)*shakeA}
  const k=SC*DPR,ox=(OX+sx*SC)*DPR,oy=(OY+sy*SC)*DPR;cx.setTransform(k,0,0,k,ox,oy);
  /* wave killcam: a slight zoom that eases in and out around the last kill (1 the rest of the time) */
  const kz=kcZ&&killcam>0?1+.07*Math.sin(Math.PI*clamp(1-killcam/KCAM,0,1)):1,zx=kcZ?clamp(kcZ.x,AW*.25,AW*.75):0,zy=kcZ?clamp(kcZ.y,AH*.25,AH*.75):0;
  /* the rounded field straight on the page: no frame or slab under it (the border is drawn after the world) */
  if(kz>1){cx.save();cx.beginPath();cx.rect(0,0,AW,AH);cx.clip();cx.setTransform(1,0,0,1,0,0);cx.drawImage(bgC,ox+k*zx*(1-kz),oy+k*zy*(1-kz),bgC.width*kz,bgC.height*kz);cx.restore()}
  else{cx.setTransform(1,0,0,1,0,0);cx.drawImage(bgC,Math.round(ox),Math.round(oy))}
  cx.setTransform(k,0,0,k,ox,oy);
  cx.save();cx.beginPath();cx.rect(0,0,AW,AH);cx.clip();if(kz>1){cx.translate(zx,zy);cx.scale(kz,kz);cx.translate(-zx,-zy)}
  try{if(PTMAX>=650)drawDust(state==='play'?rdt*ts:0);drawHaz();drawFire();drawHoles();drawGround();drawShadows();drawObs();drawLasers();if(WV&&WV.sp==='vault')drawVault();drawPickups();if(R.core)drawCore();if(lsOpen)drawLsOpen();if(ocCell)drawOc();if(lsCell)drawLs();if(splCell)drawSpl();drawEnemies();drawAir();drawBullets();drawShards();drawComets();drawMoons();drawRings();drawBolts();drawParticles();if(FUSEFX.length)drawFuseFx(rdt);if(stillNow){cx.fillStyle='rgba(159,216,255,.07)';cx.fillRect(0,0,AW,AH)}}
  finally{cx.restore();cx.globalAlpha=1;cx.setLineDash([])}
  drawBorder();drawWallHits(rdt);drawTexts();
  if(aim&&state==='play')drawAim();
  drawBossBar();if(state==='play')drawChain();drawCallout();drawBanner();drawHints();
  cx.setTransform(DPR,0,0,DPR,0,0);
  if(aim&&state==='play')drawDrag();
  if(ts<.7){cx.fillStyle=`rgba(80,150,230,${(1-ts)*.06})`;cx.fillRect(0,0,W,H)}
  if(R.chain>=15&&hero.blaze){const k2=Math.min(1,(R.chain-15)/45),col=R.chain<25?'255,207,63':R.chain<50?'255,141,63':'240,82,75',a=(.05+.08*k2)*(.75+.25*Math.sin(gT*10));vig(col,.42,.72,a)}
  if(R.hp===1&&S.maxHp>1)vig('240,40,50',.35,.75,.13+.08*Math.sin(gT*6));
  if(flashA>0){cx.fillStyle=`rgba(${flashC},${flashA})`;cx.fillRect(0,0,W,H);flashA=Math.max(0,flashA-rdt*2.6)}
}
function drawBorder(){const b=BIOMES[Math.max(0,R.biome)];cx.strokeStyle=hexA(b.acc,.72);cx.lineWidth=2.5;rrect(1.25,1.25,AW-2.5,AH-2.5,11);cx.stroke()}
function drawWallHits(dt){for(const w of WHIT){w.t+=dt;const a=Math.max(0,1-w.t/.35),L=24+w.t*240,v=w.side<3,lim=v?AH:AW,p0=Math.max(2,w.p-L),p1=Math.min(lim-2,w.p+L),q=w.side===1||w.side===3?1.5:(v?AW:AH)-1.5;if(p1<=p0)continue;cx.strokeStyle=PAPER;cx.globalAlpha=a;cx.lineWidth=5*a+1.5;cx.lineCap='round';cx.beginPath();if(v){cx.moveTo(q,p0);cx.lineTo(q,p1)}else{cx.moveTo(p0,q);cx.lineTo(p1,q)}cx.stroke();cx.lineCap='butt';cx.globalAlpha=1}filterInPlace(WHIT,w=>w.t<.35)}
const DUST=[];
function drawDust(dt){if(DUST.length<26)for(let i=0;i<26;i++)DUST.push({x:rnd()*AW,y:rnd()*AH,v:rr(4,16),s:rr(1.2,2.4),a:rr(.12,.34),p:rnd()*TAU});const bi=Math.max(0,R.biome)%4,b=BIOMES[bi];
  cx.fillStyle=b.dust;
  for(const d of DUST){d.p+=dt;let ox=Math.sin(d.p)*4;
    if(bi===1){d.y+=d.v*1.6*dt;d.x+=Math.sin(d.p*.8)*12*dt}else if(bi===2){d.y-=d.v*2.6*dt;ox=Math.sin(d.p*3)*3}else if(bi===3){d.x+=d.v*1.2*dt;d.y+=Math.sin(d.p*1.3)*10*dt;ox=0}else d.y-=d.v*dt;
    if(d.y<0){d.y=AH;d.x=rnd()*AW}else if(d.y>AH){d.y=0;d.x=rnd()*AW}if(d.x>AW){d.x=0}else if(d.x<0)d.x=AW;
    cx.globalAlpha=d.a;if(bi===1){disc(d.x+ox,d.y,d.s*.7);cx.fill()}else cx.fillRect(d.x+ox,d.y,d.s,d.s)}cx.globalAlpha=1}

/* ---------- hazards, bumpers, ground effects ---------- */
function drawHaz(){if(!HAZ.length)return;
  for(const h of HAZ){const s=Math.min(1,h.t/.5);
    if(h.k==='ice'){cx.globalAlpha=s;cx.fillStyle='rgba(190,235,255,.13)';cx.strokeStyle='rgba(200,240,255,.55)';cx.lineWidth=2;disc(h.x,h.y,h.r);cx.fill();cx.stroke();
      cx.strokeStyle='rgba(220,248,255,.22)';cx.lineWidth=1.5;cx.beginPath();for(let i=0;i<6;i++){const a=h.seed+i*TAU/6;cx.moveTo(h.x+Math.cos(a)*h.r*.15,h.y+Math.sin(a)*h.r*.15);cx.lineTo(h.x+Math.cos(a)*h.r*.85,h.y+Math.sin(a)*h.r*.85)}cx.stroke();cx.globalAlpha=1}
    else if(h.k==='vent'){cx.globalAlpha=s;const hot=h.ph===2?1:h.ph===1?.5+.5*Math.sin(gT*18):0;
      if(h.ph>=1){cx.strokeStyle=hexA('#ffb347',.4+.5*hot);cx.lineWidth=2.5;cx.setLineDash([7,6]);cx.lineDashOffset=-gT*40;disc(h.x,h.y,h.r);cx.stroke();cx.setLineDash([])}
      cx.fillStyle='#1c0b07';disc(h.x,h.y,h.r*.5);cx.fill();cx.strokeStyle=hot>0?shade('#ff7a2a',hot*.4):'#a34a22';cx.lineWidth=3.2;cx.stroke();cx.fillStyle='rgba(255,170,120,.12)';disc(h.x-h.r*.12,h.y-h.r*.14,h.r*.3);cx.fill();
      if(h.ph===2){const j=.9+.1*Math.sin(gT*34);cx.fillStyle='rgba(255,122,42,.62)';disc(h.x,h.y,h.r*j);cx.fill();cx.fillStyle='rgba(255,207,63,.8)';disc(h.x,h.y,h.r*.62*j);cx.fill();cx.fillStyle='rgba(255,250,230,.9)';disc(h.x,h.y,h.r*.3*j);cx.fill()}
      else{cx.fillStyle=hexA('#ff7a2a',.3+.6*hot);disc(h.x,h.y,h.r*.26);cx.fill()}cx.globalAlpha=1}
    else{const col=h===HAZ.find(o=>o.k==='portal')?'#c58bff':'#9dff7a',fl=Math.max(0,h.hit/.3);cx.globalAlpha=s;
      cx.fillStyle=fl>0?shade(col,.5*fl):shade(col,-.75);disc(h.x,h.y,h.r);cx.fill();cx.strokeStyle=col;cx.lineWidth=3;cx.lineCap='round';
      for(let i=0;i<3;i++){cx.beginPath();cx.arc(h.x,h.y,h.r*(1-.27*i),gT*(3+i)+i*2,gT*(3+i)+i*2+3.6);cx.stroke()}cx.lineCap='butt';cx.globalAlpha=1}}}
function drawObs(){if(!OBS.length)return;const col=BIOMES[Math.max(0,R.biome)].acc;
  for(const b of OBS){const s=Math.min(1,b.t/.35),h=Math.max(0,b.hit/.3),r=b.r*(s<1?s*(1.3-.3*s):1)*(1+.14*h);if(r<=0)continue;
    cx.fillStyle=PAPER;disc(b.x,b.y,r);cx.fill();
    cx.fillStyle=h>0?YEL:col;disc(b.x,b.y,r*.62);cx.fill();
    cx.fillStyle=h>0?'#fff':PAPER;disc(b.x,b.y,r*.24);cx.fill()}}

function drawFire(){if(!FIRE.length)return;
  /* each layer is one path filled once: every patch, plus a band joining it to the next patch of the same trail,
     so a trail reads as one soft flat ribbon rather than a row of beads; patches shrink as they burn out */
  const rad=f=>{const a=1-f.t/f.life;return f.r*(.35+.65*Math.min(1,a*1.6))},
  layer=(col,al,k,j)=>{cx.fillStyle=col;cx.globalAlpha=al;cx.beginPath();let p=null,pr=0,pr0=0;
    for(const f of FIRE){const r0=rad(f),r=r0*k*(1+j*Math.sin(gT*22+f.x*.7+f.y));if(r<1){p=null;continue}cx.moveTo(f.x+r,f.y);cx.arc(f.x,f.y,r,0,TAU);
      if(p){const dx=f.x-p.x,dy=f.y-p.y,d=Math.hypot(dx,dy);if(d>1&&d<Math.min(48,(r0+pr0)*1.4)){const nx=-dy/d,ny=dx/d;cx.moveTo(p.x-nx*pr,p.y-ny*pr);cx.lineTo(f.x-nx*r,f.y-ny*r);cx.lineTo(f.x+nx*r,f.y+ny*r);cx.lineTo(p.x+nx*pr,p.y+ny*pr);cx.closePath()}}
      p=f;pr=r;pr0=r0}
    cx.fill()};
  layer('#ff6a1f',.72,.42,.05);layer('#ffb347',.85,.18,.1);cx.globalAlpha=1}

function drawHoles(){for(const h of HOLE){const a=Math.min(1,h.t*4,(h.life-h.t)*3);cx.globalAlpha=a;
  cx.fillStyle='rgba(120,80,200,.16)';disc(h.x,h.y,h.r);cx.fill();cx.fillStyle=INK;disc(h.x,h.y,16);cx.fill();
  cx.strokeStyle='#b388ff';cx.lineWidth=2.5;cx.lineCap='round';for(let i=0;i<3;i++){cx.beginPath();cx.arc(h.x,h.y,20+i*10,h.t*6+i,h.t*6+i+2);cx.stroke()}cx.lineCap='butt';cx.globalAlpha=1}}
function drawLasers(){for(const l of LAS){const ex=l.x+Math.cos(l.a)*l.len,ey=l.y+Math.sin(l.a)*l.len;
  if(l.t<l.warn){const p=l.t/l.warn;cx.strokeStyle=l.sw?`rgba(224,82,240,${.35+.5*p})`:`rgba(240,82,75,${.35+.5*p})`;cx.lineWidth=1.5+p*2;cx.setLineDash([10,8]);cx.lineDashOffset=-gT*60;cx.beginPath();cx.moveTo(l.x,l.y);cx.lineTo(ex,ey);cx.stroke();cx.setLineDash([])}
  else{const a=l.sw?Math.min(1,(l.warn+l.act-l.t)/.25):1-(l.t-l.warn)/l.act;cx.globalAlpha=a;cx.lineCap='round';cx.beginPath();cx.moveTo(l.x,l.y);cx.lineTo(ex,ey);cx.strokeStyle=l.sw?'rgba(224,82,240,.45)':'rgba(240,82,75,.28)';cx.lineWidth=l.w*1.5+6;cx.stroke();cx.strokeStyle=REDC;cx.lineWidth=l.w*1.5;cx.stroke();cx.strokeStyle='#fff3ee';cx.lineWidth=l.w*.45;cx.stroke();cx.lineCap='butt';cx.globalAlpha=1}}}

function drawPickups(){if(!PK.length)return;
  /* XP gems and coins: one path per colour for all of them (the smallest gems are too small to show a facet) */
  let nx=0,ng=0;cx.beginPath();
  for(const p of PK)if(p.t==='xp'){const s=2.8+Math.min(3,p.v*.4);cx.moveTo(p.x,p.y-s*1.4);cx.lineTo(p.x+s,p.y);cx.lineTo(p.x,p.y+s*1.4);cx.lineTo(p.x-s,p.y);cx.closePath();nx++}
  if(nx){cx.fillStyle='#33bfb3';cx.fill();cx.beginPath();for(const p of PK)if(p.t==='xp'&&p.v>=2){const s=2.8+Math.min(3,p.v*.4);cx.moveTo(p.x,p.y-s*1.4);cx.lineTo(p.x+s*.45,p.y-s*.1);cx.lineTo(p.x-s,p.y);cx.closePath()}cx.fillStyle='#a6f6ee';cx.fill()}
  cx.beginPath();for(const p of PK)if(p.t==='gold'){const w=Math.max(1,4*Math.abs(Math.cos(gT*6+p.x)));cx.moveTo(p.x+w,p.y+1.1);cx.ellipse(p.x,p.y+1.1,w,4,0,0,TAU);ng++}
  if(ng){cx.fillStyle='#c48d0c';cx.fill();cx.beginPath();for(const p of PK)if(p.t==='gold'){const w=Math.max(1,4*Math.abs(Math.cos(gT*6+p.x)));cx.moveTo(p.x+w,p.y);cx.ellipse(p.x,p.y,w,4,0,0,TAU)}cx.fillStyle='#ffd23f';cx.fill();}
  for(const p of PK){
    if(p.t==='heart'){const y=p.y+Math.sin(gT*5)*2;cx.fillStyle='rgba(5,8,20,.32)';cx.beginPath();cx.ellipse(p.x+.8,y+6,6.5,4,0,0,TAU);cx.fill();drawIco(cx,'heart',p.x,y,18,'#f45a5f')}
    else if(p.t==='star'){cx.save();cx.translate(p.x,p.y);cx.rotate(gT*3);cx.fillStyle='rgba(5,8,20,.4)';star(1,2,5,11,5);cx.fill();cx.lineJoin='round';star(0,0,5,11,5);cx.fillStyle='#ffd23f';cx.fill();cx.clip();cx.rotate(-gT*3);cx.fillStyle='#fff0a8';disc(-5,-6,10);cx.fill();cx.restore()}
    else if(p.t==='chest'){const bob=Math.sin(gT*4)*3,y=p.y+bob;cx.fillStyle='rgba(5,8,20,.32)';cx.beginPath();cx.ellipse(p.x,p.y+14,13,4,0,0,TAU);cx.fill();
      cx.fillStyle='#8a5622';rrect(p.x-13,y-10,26,20,4);cx.fill();cx.fillStyle='#b27838';rrect(p.x-13,y-10,26,7,4);cx.fill();cx.fillStyle='#ffd23f';cx.fillRect(p.x-13,y-3.5,26,3.5);cx.fillStyle='#fff0b0';rrect(p.x-3,y-5.5,6,8,1.5);cx.fill();
      const ay=y-22-Math.abs(Math.sin(gT*5))*4;cx.fillStyle='rgba(5,8,20,.4)';cx.beginPath();cx.moveTo(p.x-4.5,ay-2.5);cx.lineTo(p.x+5.5,ay-2.5);cx.lineTo(p.x+.5,ay+5.5);cx.closePath();cx.fill();cx.fillStyle='#ffd23f';cx.beginPath();cx.moveTo(p.x-5,ay-4);cx.lineTo(p.x+5,ay-4);cx.lineTo(p.x,ay+4);cx.closePath();cx.fill()}
  }
}

/* ---------- enemies ---------- */
/* A creature's body is drawn once per kind, size, animation frame and state into a small sprite at the screen's pixel scale, then
   swarm costs one image and one small fill per enemy. SPZ lets the review tools ask for sprites at another zoom. */
let g=cx,FLW=false,OLW=2.6,SPZ=0,sprK=0,PF=0,PV=0,PA=0,PX=1,PY=1,PZ=0;const SG=[-1,1],BONE='#fff3dc';
const K=c=>FLW?'#ffffff':c;
function gp(col,lw){g.fillStyle=K(col);g.fill();if(lw!==0){g.lineWidth=lw||OLW;g.stroke()}}
function ge(x,y,rx,ry,col,lw,rot){g.beginPath();g.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),rot||0,0,TAU);gp(col,lw)}
function gl(w){const a=arguments;g.beginPath();g.moveTo(a[1],a[2]);for(let i=3;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.lineWidth=w;g.stroke()}
function gq(w,x0,y0,xc,yc,x1,y1){g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(xc,yc,x1,y1);g.lineWidth=w;g.stroke()}
function gy(col,lw){const a=arguments;g.beginPath();g.moveTo(a[2],a[3]);for(let i=4;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();gp(col,lw)}
function gr(x,y,w,h,q,col,lw){g.beginPath();g.moveTo(x+q,y);g.arcTo(x+w,y,x+w,y+h,q);g.arcTo(x+w,y+h,x,y+h,q);g.arcTo(x,y+h,x,y,q);g.arcTo(x,y,x+w,y,q);g.closePath();gp(col,lw)}
/* limbs are coloured strokes with an ink edge (ink alone disappears on the dark field): gb a curve, gk straight pieces */
function gb(col,w,x0,y0,xc,yc,x1,y1,ed){g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(xc,yc,x1,y1);g.lineWidth=w+(ed||2.8);g.stroke();g.strokeStyle=K(col);g.lineWidth=w;g.stroke();g.strokeStyle=INK}
function gk(col,w){const a=arguments;g.beginPath();g.moveTo(a[2],a[3]);for(let i=4;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.lineWidth=w+2;g.stroke();g.strokeStyle=K(col);g.lineWidth=w;g.stroke();g.strokeStyle=INK}
function gh(x,y,rx,ry,rot){if(FLW)return;g.fillStyle='rgba(255,255,255,.32)';g.beginPath();g.ellipse(x,y,rx,ry,rot||0,0,TAU);g.fill()}
/* several overlapping blobs with one outline: [x,y,rx,ry] each */
function gu(col,bl){g.lineWidth=5.2;for(const b of bl){g.beginPath();g.ellipse(b[0],b[1],b[2],b[3],0,0,TAU);g.stroke()}g.fillStyle=K(col);for(const b of bl){g.beginPath();g.ellipse(b[0],b[1],b[2],b[3],0,0,TAU);g.fill()}}
const eyeR=(q,r)=>Math.max(1.9,q[2]*r);
function gws(r,ey,col){for(const q of ey)ge(q[0]*r,q[1]*r,eyeR(q,r),eyeR(q,r),col||'#ffffff',1.3)}
/* sprites live on shared atlas pages (one texture, so a swarm is stamped in one batch), packed in shelves. Each kind keeps a
   table from (size, frame, state, mode) to its cell; a cell is only as big as the drawing, measured once on a small probe */
const ATS=2048,ATL=[],SPR={size:0};let atX=0,atY=0,atH=0,atC=null,prx=null;
function sprFlush(){for(const c of ATL)c.width=c.height=0;ATL.length=0;for(const k in CR)CR[k].m=null;SPR.size=0;atX=atY=atH=0;atC=null}
function sprCell(w,h){if(!atC||atX+w>ATS){atX=0;atY+=atH;atH=0}if(!atC||atY+h>ATS){if(ATL.length>=3)sprFlush();atC=document.createElement('canvas');atC.width=atC.height=ATS;ATL.push(atC);atX=atY=atH=0}
  const o={c:atC,x:atX+1,y:atY+1,w:w-2,h:h-2,ox:0,oy:0,aw:0,ah:0};atX+=w;atH=Math.max(atH,h);return o}
/* the box a kind's drawing fills, over all its frames, in arena units [x0,y0,x1,y1] */
function sprBox(t,C,rq,v){const B=C.bb||(C.bb={}),k=rq<<4|v;if(B[k])return B[k];
  if(!prx){const c=document.createElement('canvas');c.width=c.height=128;prx=c.getContext('2d',{willReadFrequently:true})}
  const r=rq/4,ext=r*C.x+5,sc=64/ext,o=g;g=prx;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,128,128);g.setTransform(sc,0,0,sc,64,64);g.lineJoin=g.lineCap='round';g.strokeStyle=INK;OLW=C.o||2.6;
  for(let f=0;f<(C.n||4);f++)C.d(r,f,v,'#888888');g=o;
  const d=prx.getImageData(0,0,128,128).data;let x0=128,y0=128,x1=-1,y1=-1;
  for(let y=0,i=3;y<128;y++)for(let x=0;x<128;x++,i+=4)if(d[i]>6){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0){x0=y0=0;x1=y1=127}
  return B[k]=[(x0-64)/sc-1.2,(y0-64)/sc-1.2,(x1+1-64)/sc+1.2,(y1+1-64)/sc+1.2]}
/* m: 0 body, 1 hit flash (all fills white), 2 shadow: the body's outline in one dark colour, blurred by SHB arena units (padded by SHP) */
const SHB=1.1,SHP=2.8;
function spr(t,C,r,f,v,m){
  const q=SPZ||SC*DPR;if(q!==sprK){sprFlush();sprK=q}
  const rq=Math.round(r*4),key=rq<<12|f<<6|v<<2|m,M=C.m||(C.m=new Map());let s=M.get(key);if(s)return s;
  const b=m===2?spr(t,C,r,f,v,0):null,bb=sprBox(t,C,rq,v),pd=m===2?SHP:0;s=sprCell(Math.ceil((bb[2]-bb[0]+2*pd)*q)+2,Math.ceil((bb[3]-bb[1]+2*pd)*q)+2);if(b&&!b.c.width)return spr(t,C,r,f,v,m);
  s.ox=bb[0]-pd;s.oy=bb[1]-pd;s.aw=s.w/q;s.ah=s.h/q;
  const o=g;g=s.c.getContext('2d');g.save();g.beginPath();g.rect(s.x,s.y,s.w,s.h);g.clip();
  if(m===2){const tc=document.createElement('canvas');tc.width=b.w;tc.height=b.h;const tx=tc.getContext('2d');tx.drawImage(b.c,b.x,b.y,b.w,b.h,0,0,b.w,b.h);tx.globalCompositeOperation='source-in';tx.fillStyle='#05081a';tx.fillRect(0,0,b.w,b.h);g.filter='blur('+(SHB*q).toFixed(2)+'px)';g.drawImage(tc,s.x+pd*q,s.y+pd*q);g.filter='none';tc.width=tc.height=0}
  else{g.setTransform(q,0,0,q,s.x-bb[0]*q,s.y-bb[1]*q);g.lineJoin=g.lineCap='round';g.strokeStyle=INK;OLW=C.o||2.6;FLW=m===1;C.d(rq/4,f,v,C.c||EN[t].col);FLW=false}
  g.restore();g=o;(C.m||(C.m=new Map())).set(key,s);SPR.size++;return s;
}
/* a pose is worked out once a frame, by the shadow pass, and kept on the enemy for the body pass */
let sprT=1,BK=1,BX=0,BY=0;
function baseT(){const m=cx.getTransform();BK=m.a;BX=m.e;BY=m.f}
function pose(e,C){if(e.pT===sprT){PF=e.pF;PV=e.pV;PA=e.pA;PX=e.pX;PY=e.pY;PZ=e.pZ;return}PF=PV=PA=PZ=0;PX=PY=1;C.p(e,Math.atan2(hero.y-e.y,hero.x-e.x));e.pT=sprT;e.pF=PF;e.pV=PV;e.pA=PA;e.pX=PX;e.pY=PY;e.pZ=PZ}
/* pupils look at the comet; a blink now and then */
function pupils(e,C,r,look){const ey=C.e;if(!ey)return;
  if(((e.t+e.seed*3)%4.6)<.12&&!(e.flash>0)){cx.fillStyle=C.lid||C.c||e.col;cx.strokeStyle=INK;cx.lineWidth=1.3;for(const q of ey){const er=eyeR(q,r);disc(q[0]*r,q[1]*r,er);cx.fill();cx.stroke();cx.beginPath();cx.moveTo(q[0]*r-er,q[1]*r);cx.lineTo(q[0]*r+er,q[1]*r);cx.stroke()}return}
  const la=PX<0?Math.PI-look+PA:look-PA,cl=Math.cos(la),sl=Math.sin(la);cx.fillStyle=INK;
  for(const q of ey){const er=eyeR(q,r);cx.beginPath();cx.arc(q[0]*r+cl*er*.38,q[1]*r+sl*er*.38,er*.55,0,TAU);cx.fill()}}
const nearH=(e,d)=>{const x=hero.x-e.x,y=hero.y-e.y;return x*x+y*y<d*d};

/* ---------- the enemies: one set of functions per kind ----------
   Look: flat shapes, one lighter upper-left facet, a soft offset shadow (baked into the shadow sprite), no outlines, no eyes or
   faces. Kinds differ by shape and colour; motion (the pose) and wind-ups carry the personality.
   To restyle a kind, rewrite its draw function; nothing else has to change.
     poseX(e,look)   the ONLY place that reads the enemy (its timers, state, facing, health) and turns it into drawing inputs:
                     PF frame number, PV state number, PA turn in radians, PX/PY stretch (negative PX mirrors), PZ lift off the ground.
                     look = the angle from the enemy to the comet.
     drawX(r,f,v,c)  draws the body around (0,0) into the current sprite, using only its arguments: r = hit-circle radius,
                     f = frame, v = state, c = the kind's colour. Kinds that turn face +x. Fill through K(colour) (the helpers do) so
                     the hit flash (all fills white) works.
     liveX(e,look,r) optional: what must follow the comet every frame, drawn straight to the screen in the body's own turned frame.
   The table CR below holds, per kind: x reach in radii (an upper bound for the probe), n animation frames (4 unless given),
   c a colour override, sh a plain round shadow [radius, shift along the facing] for the swarm kinds (the others drop a soft copy
   of their own outline). */
/* shape helpers for the sprite context g: pC disc, pA ring, pP polygon (points in radii), pN rounded regular polygon (first corner
   at angle rot), pR rounded box. They only build the path; ff fills it, fL fills it and lights its upper-left: the facet is where a
   disc of 1.05 R, moved up and left by about half of R, overlaps the shape (R = the shape's size, (x,y) its centre). */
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

/* Mote (mite): the basic swarm chaser, the most numerous enemy. A plain lit disc: calm in a crowd of 50 */
function poseMite(e,look){}
function drawMite(r,f,v,c){pC(0,0,r);fL(c,0,0,r)}

/* Dart (runner): a fast chaser that weaves; the pose leans it into the weave. An arrowhead pointing where it goes */
function poseRunner(e,look){PA=e.face+.28*Math.cos(e.t*7+e.seed)}
const DARTP=[1.42,0,-.1,-.7,-1.05,-.98,-.48,0,-1.05,.98,-.1,.7];
function drawRunner(r,f,v,c){pP(r,DARTP);ff(c);pP(r,[1.42,0,-.1,-.7,-1.05,-.98,-.48,0]);ff(enShade(c,LIT))}

/* Gunner (spitter): keeps its distance and fires slow orbs; turns its barrel to the comet. v 1-3: the last TELL.spit s before a
   shot, in three steps: the bore lights up and a glow grows at the muzzle. Squashed for .22 s after a shot */
function poseSpitter(e,look){PA=look;if(e.cd<TELL.spit)PV=1+Math.min(2,(1-e.cd/TELL.spit)*3|0);const q=e.t-(e.lsT||-9);if(q<.22){PX=.82+q*.8;PY=1.12-q*.5}}
function drawSpitter(r,f,v,c){pR(.4*r,-.34*r,.92*r,.68*r,.14*r);ff(enShade(c,-.25));
      pR(-.82*r,-.82*r,1.64*r,1.64*r,.3*r);fL(c,0,0,.82*r);
      pR(-.34*r,-.13*r,1.1*r,.26*r,.13*r);ff(v===3?'#f2fff4':v===2?enShade(c,.55):v===1?enShade(c,.1):enShade(c,-.5));
      if(v){pC(1.32*r,0,(.08+.1*v)*r);ff(v===3?'#ffffff':'#d8ffe0')}}

/* Anvil (brute): a heavy chaser the comet bounces off. A big lit hexagon. v 1 below half health (a corner chipped off, a crack),
   2 below a quarter (the opposite corner too, the core goes dark) */
function poseBrute(e,look){PV=e.hp<e.maxHp*.25?2:e.hp<e.maxHp*.5?1:0;PY=1+.025*Math.sin(e.t*3+e.seed)}
function drawBrute(r,f,v,c){pN(0,0,1.08*r,6,0,.18*r);fL(c,0,0,1.08*r);
      pN(0,0,.46*r,6,0,.08*r);ff(v>1?enShade(c,-.42):enShade(c,-.16));
      if(v){cut(r,[0,-.935,.81,-.47,1.3,-.9,.3,-1.4]);pP(r,[.36,-.72,.46,-.66,.18,-.26,.12,-.32]);ff(enShade(c,-.42))}if(v>1){cut(r,[0,.935,-.81,.47,-1.3,.9,-.3,1.4]);pP(r,[-.36,.72,-.46,.66,-.18,.26,-.12,.32]);ff(enShade(c,-.42))}}

/* Bomber (bomber): explodes when it dies. A round shell with a band across it. v 1 while the comet is within
   TELL.bombNear: red-hot with a glowing yellow band, a faster pulse (pose), and drawBody marks the real blast circle */
function poseBomber(e,look){const n=nearH(e,TELL.bombNear);PV=n?1:0;PF=(gT*(n?18:7)+e.seed)%4|0;const k=1+(n?.07:.03)*Math.sin(gT*(n?30:8)+e.seed);PX=PY=k}
function drawBomber(r,f,v,c){const col=v?'#ff5f3c':c,h=(.17+[0,.02,.04,.02][f])*r;pC(0,0,r);fL(col,0,0,r);g.save();pC(0,0,r);g.clip();pR(-1.1*r,-h,2.2*r,2*h,0);ff(v?'#ffe27a':enShade(c,-.3));g.restore()}

/* Lancer (dasher): stops, aims for TELL.aim s, lunges. A lance head; the pose coils it while it aims and stretches it in the
   lunge; the aim line is drawn by drawBody */
function poseDasher(e,look){PA=e.face;if(e.st===1){const q=1-e.stT/TELL.aim;PX=1-.22*q;PY=1+.2*q+.04*Math.sin(gT*50)}else if(e.st===2){PX=1.25;PY=.8}}
function drawDasher(r,f,v,c){pP(r,[1.64,0,.2,-.58,-1.0,-.46,-1.16,0,-1.0,.46,.2,.58]);ff(c);
      pP(r,[1.64,0,.2,-.58,-1.0,-.46,-1.16,0]);ff(enShade(c,LIT));pP(r,[1.2,0,.2,-.16,-.7,0,.2,.16]);ff(enShade(c,-.3))}

/* Splitter (splitter): breaks into three Motes when it dies, so the body is a triangle of three pieces that part a little and close again. 6 frames */
function poseSplitter(e,look){PA=Math.sin(e.t*.8+e.seed)*.25;PF=(e.t*6+e.seed)%6|0}
function drawSplitter(r,f,v,c){const d=[.02,.05,.08,.1,.08,.05][f]*r,R=1.42*r;
      for(let i=0;i<3;i++){const a=i*TAU/3-Math.PI/2,b=a+Math.PI/3,e=a-Math.PI/3,ox=Math.cos(a)*d,oy=Math.sin(a)*d+.05*r,h=R/2;
        const P=[ox,oy,ox+Math.cos(e)*h,oy+Math.sin(e)*h,ox+Math.cos(a)*R*.92,oy+Math.sin(a)*R*.92,ox+Math.cos(b)*h,oy+Math.sin(b)*h];pQ(P,.12*r);fL(i?c:enShade(c,.06),ox,oy,.9*r)}}

/* Warden (warden): blocks every hit from the front (1.05 rad each side of its facing). The cream band covers exactly that arc */
function poseWarden(e,look){PA=e.face;PV=e.stun>0||e.frz>0||(stillNow&&!e.thaw)?1:e.lone?2:0}
function drawWarden(r,f,v,c){pN(0,0,r,5,0,.22*r);fL(c,0,0,r);
      g.beginPath();g.arc(0,0,1.38*r,-1.05,1.05);g.arc(0,0,1.06*r,1.05,-1.05,true);g.closePath();ff(v===1?'#bfeaff':v===2?'#ffd9a0':PAPER);
      g.beginPath();g.arc(0,0,1.38*r,-1.05,-.1);g.arc(0,0,1.27*r,-.1,-1.05,true);g.closePath();ff('#ffffff');
      /* v 1: held (frozen, stunned or in a Still Wave): the band frosts over and two cracks show it is stuck */
      if(v){g.beginPath();for(const a of [-.45,.5]){g.moveTo(Math.cos(a)*1.08*r,Math.sin(a)*1.08*r);g.lineTo(Math.cos(a+.12)*1.24*r,Math.sin(a+.12)*1.24*r);g.lineTo(Math.cos(a-.05)*1.37*r,Math.sin(a-.05)*1.37*r)}g.lineWidth=.13*r;g.strokeStyle=K('#5f9fd0');g.stroke()}
      /* v 2: the last Warden of a wave (1.2.20): the band wears amber and one long crack, its shield turns slowly */
      if(v===2){g.beginPath();g.moveTo(Math.cos(.15)*1.08*r,Math.sin(.15)*1.08*r);g.lineTo(Math.cos(.32)*1.2*r,Math.sin(.32)*1.2*r);g.lineTo(Math.cos(.2)*1.28*r,Math.sin(.2)*1.28*r);g.lineTo(Math.cos(.42)*1.37*r,Math.sin(.42)*1.37*r);g.lineWidth=.13*r;g.strokeStyle=K('#c27a2c');g.stroke()}}

/* Thorn (thorn): hitting it hurts the comet unless the hit kills. A sharp star; v 1 while the comet is within TELL.thornNear:
   longer spikes and a hotter colour. 6 frames (it turns) */
function poseThorn(e,look){PV=nearH(e,TELL.thornNear)?1:0;PF=(e.t*(PV?16:5)+e.seed)%6|0}
function drawThorn(r,f,v,c){const n=8,o=f*TAU/n/6,h=TAU/n/2,L=(v?1.62:1.28)*r,col=v?enShade(c,.22):c;g.beginPath();for(let i=0;i<n;i++){const a=o+i*TAU/n;g.lineTo(Math.cos(a)*L,Math.sin(a)*L);g.lineTo(Math.cos(a+h)*.7*r,Math.sin(a+h)*.7*r)}g.closePath();fL(col,0,0,r)}

/* Mender (shaman): heals nearby enemies every 3-4 s. A plus sign; v 1: the last TELL.heal s before a heal, it lights up
   (drawBody adds the pulse ring) */
function poseShaman(e,look){PV=e.cd<TELL.heal?1:0;PZ=Math.sin(e.t*2.6+e.seed)*1.5}
function drawShaman(r,f,v,c){const col=v?enShade(c,.5):c,a=1.14*r,b=.4*r,q=.14*r;
      pQ([-b,-a,b,-a,b,-b,a,-b,a,b,b,b,b,a,-b,a,-b,b,-a,b,-a,-b,-b,-b],q);
      fL(col,0,0,r);if(v){pR(-.22*r,-.22*r,.44*r,.44*r,.08*r);ff('#ffffff')}}

/* Pylon (totem): does not move, fires a ring of shots. An octagon with eight ports around a hub; v 1: the last TELL.totem s before it fires,
   every port lights (drawBody adds the closing ring) */
function poseTotem(e,look){PV=e.cd<TELL.totem?1:0;PY=1+.02*Math.sin(e.t*2.2+e.seed)}
function drawTotem(r,f,v,c){pN(0,0,1.06*r,8,Math.PI/8,.16*r);fL(c,0,0,1.06*r);pN(0,0,.5*r,8,Math.PI/8,.08*r);ff(v?'#ffffff':enShade(c,-.22));
      g.beginPath();for(let i=0;i<8;i++){const a=i*TAU/8;g.moveTo(Math.cos(a)*.79*r+.12*r,Math.sin(a)*.79*r);g.arc(Math.cos(a)*.79*r,Math.sin(a)*.79*r,.12*r,0,TAU)}ff(v?'#ffffff':enShade(c,-.36))}

/* Seer (seer): charges a beam that hurts even a fast comet. An upright crystal; v 1 while charging, it brightens and its core burns white
   (the warning line is shared code) */
function poseSeer(e,look){PV=e.chg>0?1:0;PZ=Math.sin(e.t*3+e.seed)*1.6}
function drawSeer(r,f,v,c){const col=v?enShade(c,.4):c;pP(r,[0,-1.38,.92,0,0,1.38,-.92,0]);fL(col,0,0,r);pP(r,[0,0,.92,0,0,1.38]);ff(enShade(col,-.1));
      if(v){const k=.62;pP(r,[0,-1.38*k,.92*k,0,0,1.38*k,-.92*k,0]);ff('#ffffff')}}

/* Orbiter (orbiter): circles the comet and fires bursts inward; faces the comet. A thick crescent, round side to the comet;
   liveOrbiter marks the muzzle during a burst */
function poseOrbiter(e,look){PA=look}
function drawOrbiter(r,f,v,c){g.beginPath();g.arc(0,0,1.1*r,-2.248,2.248);g.arc(-.62*r,0,.86*r,1.651,-1.651,true);g.closePath();fL(c,0,0,1.1*r)}
function liveOrbiter(e,look,r){if(e.bn>0){cx.fillStyle='#fbffd9';disc(1.32*r,0,r*.3);cx.fill()}}

/* Drain (leech): a fast chaser that steals a flick charge from a slow comet and dies. A ring with a spinning bright segment. 6 frames */
function poseLeech(e,look){PF=(e.t*12+e.seed)%6|0}
function drawLeech(r,f,v,c){pA(0,0,r,.5*r);fL(c,0,0,r);const a=f*TAU/6;g.beginPath();g.arc(0,0,r,a,a+.9);g.arc(0,0,.5*r,a+.9,a,true);g.closePath();ff(enShade(c,.55))}

/* Phantom (phantom): every few seconds cannot be hit and cannot hurt for 1.3 s. A four-point star that turns; v 1 while faded:
   only a dashed outline over a faint fill (drawBody also draws it at about 60%). 6 frames */
function posePhantom(e,look){PF=(e.t*7+e.seed)%6|0;PV=e.eth?1:0;PZ=Math.sin(e.t*2.4+e.seed)*1.8}
function drawPhantom(r,f,v,c){const o=f*Math.PI/12,a=1.34*r,k=.42*r,cs=Math.cos(o),sn=Math.sin(o),X=(x,y)=>x*cs-y*sn,Y=(x,y)=>x*sn+y*cs;
      g.beginPath();g.moveTo(X(a,0),Y(a,0));for(let i=1;i<=4;i++){const p=[[a,0],[0,a],[-a,0],[0,-a]][i%4],m=[[k,k],[-k,k],[-k,-k],[k,-k]][i-1];g.quadraticCurveTo(X(m[0],m[1]),Y(m[0],m[1]),X(p[0],p[1]),Y(p[0],p[1]))}g.closePath();
      if(v){g.fillStyle=K(hexA(c,.2));g.fill();g.setLineDash([3.5,3]);g.strokeStyle=K(c);g.lineWidth=2.2;g.stroke();g.setLineDash([]);g.strokeStyle=INK;return}
      fL(c,0,0,r);const q=.36*r;g.beginPath();g.moveTo(X(q,0),Y(q,0));g.lineTo(X(0,q),Y(0,q));g.lineTo(X(-q,0),Y(-q,0));g.lineTo(X(0,-q),Y(0,-q));g.closePath();ff(enShade(c,.5))}

/* Bounty (golden): runs away, pays a lot of gold, escapes after 9 s. A cut gem that hops. Mirrored by direction */
function poseGolden(e,look){PX=e.vx<-4?-1:1;PZ=Math.abs(Math.sin(e.t*7+e.seed))*1.6;PA=.12}
function drawGolden(r,f,v,c){pP(r,[-.56,-.9,.56,-.9,1.06,-.34,0,1.04,-1.06,-.34]);ff(c);
      pP(r,[-.56,-.9,.56,-.9,1.06,-.34,-1.06,-.34]);ff(enShade(c,.3));pP(r,[0,-.34,1.06,-.34,0,1.04]);ff(enShade(c,-.14))}

/* Convoy (crawler): one segment of a line of linked segments, each one an enemy. v 0 the leading segment (an arrowhead that points
   where the line goes), 1 a middle link (a hollow square), 2 the last (a smaller, darker link) */
function poseCrawler(e,look){PA=e.face;PV=!e.ld?0:e.fl&&!e.fl.dead?1:2}
function drawCrawler(r,f,v,c){
      if(v===0){pQ([1.2*r,0,-.55*r,-1.0*r,-.9*r,-.62*r,-.9*r,.62*r,-.55*r,1.0*r],.18*r);fL(c,0,0,r)}
      else{const a=v===2?.64:.76,q=.18*r,col=v===2?enShade(c,-.12):c;g.beginPath();g.rect(-a*r,-a*r,2*a*r,2*a*r);g.moveTo(-.3*r,-.3*r);g.lineTo(-.3*r,.3*r);g.lineTo(.3*r,.3*r);g.lineTo(.3*r,-.3*r);g.closePath();fL(col,0,0,a*r)}}

/* Foundry (nest): a stationary source of Motes. A square tray holding a Mote; v 1: the TELL.hatch s before a
   release, the Mote grows (the pose also swells and shakes it) */
function poseNest(e,look){PV=e.go?1:0;if(PV){const k=1.1+.05*Math.sin(gT*38);PX=k;PY=2.2-k}}
function drawNest(r,f,v,c){pR(-1.0*r,-1.0*r,2*r,2*r,.3*r);fL(c,0,0,r);pR(-.66*r,-.66*r,1.32*r,1.32*r,.2*r);ff(enShade(c,-.22));const q=(v?.62:.46)*r;pC(0,0,q);fL(EN.mite.col,0,0,q)}

/* Lander (hopper): jumps to a marked spot. v 0 on the ground, 1 crouched (TELL.crouch s, squat with a bright band), 2 in the air
   (TELL.air s; the pose lifts and enlarges it, out of reach: a paler body with a glowing base) */
function poseHopper(e,look){const st=e.st|0;if(st===2){const q=clamp(1-e.stT/TELL.air,0,1),h=Math.sin(q*Math.PI);PV=2;PZ=h*46;PX=PY=1+.22*h}else if(st===1){PV=1;PX=1+.05*Math.sin(gT*46)}else{const q=e.t-(e.lsT||-9);if(q<.2){PY=.78+q*1.1;PX=1.16-q*.8}}}
function drawHopper(r,f,v,c){const t=v===1?-.2:-.88,tw=v===1?.8:.6,bw=v===1?1.24:1.05,by=v===1?.88:.74,col=v===2?enShade(c,.3):c;
      if(v!==2){pR(-bw*r,(by-.04)*r,2*bw*r,.2*r,.1*r);ff(enShade(c,-.4))}
      const P=[-tw*r,t*r,tw*r,t*r,bw*r,by*r,-bw*r,by*r];pQ(P,.24*r);fL(col,0,0,r,.14);
      g.save();pQ(P,.24*r);g.clip();pR(-1.3*r,(by-(v===1?.46:.36))*r,2.6*r,(v===1?.32:.18)*r,0);ff(v===1?'#e8fffb':v===2?'#ffffff':enShade(c,.4));if(v===2){pR(-1.2*r,(by-.12)*r,2.4*r,.2*r,0);ff('#d9fff8')}g.restore()}

/* Sentry (lurker): inert while the comet is fast (v 0: a dark stone block), awake when it is slow or aiming (v 1: a plain red
   diamond); shakes for TELL.wake s before it runs */
function poseLurker(e,look){const w=e.wk>0;PV=w?1:0;if(w){if(e.wk<TELL.wake)PX=1+.07*Math.sin(gT*70);else PA=clamp(e.vx/120,-1,1)*.16}}
function drawLurker(r,f,v,c){if(!v){pR(-.88*r,-.88*r,1.76*r,1.76*r,.24*r);fL(enShade(c,-.55),0,0,.88*r,.1);pR(-.48*r,-.48*r,.96*r,.96*r,.12*r);ff(enShade(c,-.62));return}
      pN(0,0,1.22*r,4,0,.2*r);fL('#ff5a4d',0,0,1.1*r,.18)}

/* Bastion (bastion): walks with the pack; others inside its area take 35% damage. A small fort seen from above with a white
   square core. The area and the mark on protected enemies are shared code */
function poseBastion(e,look){PF=(e.t*5+e.seed)%4|0;PZ=Math.abs(Math.sin(e.t*5+e.seed))*.8}
function drawBastion(r,f,v,c){const a=.92,i=.2,d=.68;pP(r,[-a,-a,-i,-a,-i,-d,i,-d,i,-a,a,-a,a,-i,d,-i,d,i,a,i,a,a,i,a,i,d,-i,d,-i,a,-a,a,-a,i,-d,i,-d,-i,-a,-i]);fL(c,0,0,r);
      pR(-.5*r,-.5*r,r,r,.12*r);ff(enShade(c,-.3));const q=(.2+[0,.03,.05,.03][f])*r;pR(-q,-q,2*q,2*q,.05*r);ff('#ffffff')}

/* Mortar (mortar): stays back and lobs shells at marked circles. A squat base with a thick tube; v 1: the last TELL.lob s before a shot
   (the tube draws in and its mouth glows); recoil for .25 s after one; mirrored toward the comet */
function poseMortar(e,look){PV=e.cd<TELL.lob?1:0;PX=hero.x<e.x?-1:1;const q=e.t-(e.lsT||-9);if(q<.25){PY=.8+q*.8;PX*=1.14-q*.56}else if(PV){PY=.9+.04*Math.sin(gT*40);PX*=1.08}}
function drawMortar(r,f,v,c){const len=(v?.98:1.28)*r;
      g.save();g.translate(0,.2*r);g.rotate(-1.0);pR(0,-.4*r,len,.8*r,.12*r);ff(enShade(c,.25));pR(len-.24*r,-.48*r,.3*r,.96*r,.1*r);ff(v?'#ffd23c':enShade(c,-.32));g.restore();
      pQ([-1.08*r,.96*r,1.08*r,.96*r,.62*r,-.12*r,-.62*r,-.12*r],.14*r);fL(c,0,.42*r,r)}

const CR={
  mite:     {x:1.1,n:1,sh:[.98,0],p:poseMite,d:drawMite},
  runner:   {x:1.5,n:1,sh:[.78,-.1],p:poseRunner,d:drawRunner},
  spitter:  {x:1.6,n:1,p:poseSpitter,d:drawSpitter},
  brute:    {x:1.25,n:1,p:poseBrute,d:drawBrute},
  bomber:   {x:1.05,c:'#f5b83d',p:poseBomber,d:drawBomber},
  dasher:   {x:1.6,n:1,c:'#46aef5',p:poseDasher,d:drawDasher},
  splitter: {n:6,x:1.45,p:poseSplitter,d:drawSplitter},
  warden:   {x:1.55,n:1,p:poseWarden,d:drawWarden},
  thorn:    {n:6,x:1.6,p:poseThorn,d:drawThorn},
  shaman:   {x:1.25,n:1,p:poseShaman,d:drawShaman},
  totem:    {x:1.2,n:1,p:poseTotem,d:drawTotem},
  seer:     {x:1.5,n:1,p:poseSeer,d:drawSeer},
  orbiter:  {x:1.3,n:1,p:poseOrbiter,d:drawOrbiter,l:liveOrbiter},
  leech:    {n:6,x:1.1,sh:[.98,0],p:poseLeech,d:drawLeech},
  phantom:  {n:6,x:1.45,c:'#c3cbff',p:posePhantom,d:drawPhantom},
  golden:   {x:1.2,n:1,c:YEL,p:poseGolden,d:drawGolden},
  crawler:  {x:1.15,n:1,sh:[.95,0],p:poseCrawler,d:drawCrawler},
  nest:     {n:1,x:1.25,p:poseNest,d:drawNest},
  hopper:   {x:1.3,n:1,p:poseHopper,d:drawHopper},
  lurker:   {x:1.35,n:1,p:poseLurker,d:drawLurker},
  bastion:  {x:1.1,p:poseBastion,d:drawBastion},
  mortar:   {x:1.6,n:1,p:poseMortar,d:drawMortar},
};
/* one enemy as a picture (How to play): a data URL, cached */
const ENI={};
function enIcon(t,px){const k=t+px;if(ENI[k])return ENI[k];const C=CR[t],d=EN[t];if(!C||!d)return'';const q=Math.min(3,Math.max(2,window.devicePixelRatio||1)),c=document.createElement('canvas');c.width=c.height=Math.round(px*q);
  const r=Math.min(d.r,px/2/(C.x*.86)),o=g;g=c.getContext('2d');g.setTransform(q,0,0,q,px*q/2,px*q/2);g.strokeStyle=INK;
  try{if(t==='orbiter'||t==='spitter'||t==='dasher'||t==='runner')g.rotate(-.5);C.d(r,0,0,C.c||d.col);ENI[k]=c.toDataURL()}catch(err){ENI[k]=''}g=o;return ENI[k]}

function drawShadows(){baseT();sprT++;cx.fillStyle='rgba(6,8,13,.3)';cx.beginPath();
  for(const b of OBS){if(b.t<.2)continue;cx.moveTo(b.x+3+b.r,b.y+4);cx.arc(b.x+3,b.y+4,b.r,0,TAU)}
  for(const c of COM){if(c===hero&&hero.gone)continue;cx.moveTo(c.x+2.5+c.r,c.y+3.5);cx.arc(c.x+2.5,c.y+3.5,c.r,0,TAU)}
  /* bosses and the small swarm kinds: a plain shape, all in this one fill */
  let big=0;
  for(const e of E){if(e.spawnT>0)continue;if(e.boss){cx.moveTo(e.x+2.5+e.r,e.y+6.5);cx.arc(e.x+2.5,e.y+6.5,e.r,0,TAU);continue}
    const C=CR[e.type];if(!C)continue;pose(e,C);const h=C.sh;if(!h){big++;continue}
    const q=h[0]*e.r,x=e.x+2.5+Math.cos(PA)*h[1]*e.r,y=e.y+3.5+Math.sin(PA)*h[1]*e.r;cx.moveTo(x+q,y);cx.arc(x,y,q,0,TAU)}
  cx.fill();
  /* every other kind: a soft copy of its own outline (blurred once, when the sprite is made), dropped down and right */
  if(big){cx.globalAlpha=.42;
    for(const e of E){if(e.spawnT>0||e.boss)continue;const C=CR[e.type];if(!C||C.sh)continue;pose(e,C);const air=!!e.air;if(e.eth&&!air)continue;
      const s=spr(e.type,C,e.r,0,PV===1&&e.type==='phantom'?0:PV,2),k=BK*(air?1-PZ/110:1),c=Math.cos(PA)*k,sn=Math.sin(PA)*k,ax=PX<0?-1:1;
      cx.setTransform(c*ax,sn*ax,-sn,c,BK*(e.x+2.5+(air?PZ*.12:0))+BX,BK*(e.y+3.5+(air?PZ*.1:0))+BY);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah)}
    cx.globalAlpha=1;cx.setTransform(BK,0,0,BK,BX,BY)}}
/* under everything that stands: Bastion domes and marked ground (a Hopper's landing ring, a Mortar shell's target) */
function drawGround(){
  for(const e of E){if(e.type!=='bastion'||e.spawnT>0||e.dead)continue;const q=e.dr||78;cx.fillStyle=hexA(e.col,.06);disc(e.x,e.y,q);cx.fill();cx.strokeStyle=hexA(e.col,.6);cx.lineWidth=2;cx.stroke();
    cx.strokeStyle=hexA(e.col,.3);cx.lineWidth=1.6;cx.setLineDash([3,9]);cx.lineDashOffset=-gT*14;disc(e.x,e.y,q-6);cx.stroke();cx.setLineDash([])}
  for(const m of MRK){if(m.t<0)continue;const p=clamp(m.t/m.life,0,1);cx.fillStyle='rgba(240,82,75,.13)';disc(m.x,m.y,m.r);cx.fill();cx.fillStyle='rgba(240,82,75,.3)';disc(m.x,m.y,m.r*p);cx.fill();
    cx.strokeStyle=`rgba(240,82,75,${.55+.45*p})`;cx.lineWidth=2.4;cx.setLineDash([7,5]);cx.lineDashOffset=-gT*30;disc(m.x,m.y,m.r);cx.stroke();cx.setLineDash([]);
    if(m.k===1){const x=lerp(m.sx,m.x,p),y=lerp(m.sy,m.y,p);cx.fillStyle='rgba(6,8,13,.3)';cx.beginPath();cx.ellipse(x+2,y+3,5,3.4,0,0,TAU);cx.fill()}}
}
/* above the crowd: Mortar shells in flight, and the stones of a Comet Shower (they fall straight, speeding up) */
function drawAir(){for(const m of MRK){if(m.k===2&&m.t>=0){const p=clamp(m.t/m.life,0,1),e=p*p,x=lerp(m.sx,m.x,e),y=lerp(m.sy,m.y,e),q=7,dx=m.x-m.sx,dy=m.y-m.sy,dl=Math.hypot(dx,dy)||1,tl=18+40*p;
    cx.strokeStyle='rgba(255,231,168,.5)';cx.lineWidth=5;cx.lineCap='round';cx.beginPath();cx.moveTo(x-dx/dl*tl,y-dy/dl*tl);cx.lineTo(x,y);cx.stroke();
    cx.fillStyle='#8a7652';disc(x,y,q);cx.fill();cx.fillStyle='#e9d9b0';disc(x-q*.28,y-q*.3,q*.62);cx.fill();continue}
  if(m.k!==1||m.t<0)continue;const p=clamp(m.t/m.life,0,1),x=lerp(m.sx,m.x,p),y=lerp(m.sy,m.y,p)-Math.sin(p*Math.PI)*78,q=5.5+2.5*Math.sin(p*Math.PI);
  cx.fillStyle='#4a2b26';disc(x,y,q);cx.fill();cx.fillStyle='#7a4a3e';disc(x-q*.3,y-q*.34,q*.6);cx.fill();cx.fillStyle='#ffb15a';disc(x+q*.2,y+q*.2,q*.3);cx.fill()}}
function drawEnemies(){baseT();let sk=null;for(const e of E){if(e.spawnT>0)drawPortal(e);else{drawBody(e);if(e.spk&&!e.dead)sk=e}}sprT++;
  /* the Spark's marks go over the whole crowd, so a neighbour never hides them */
  if(sk){cx.setTransform(BK,0,0,BK,BK*sk.x+BX,BK*sk.y+BY);drawSpark(sk,sk.r);cx.setTransform(BK,0,0,BK,BX,BY)}}
function drawSpark(e,r){const p=(gT*1.3)%1,a0=gT*1.6,q=Math.min(1,(e.spkT||0)/.25),R1=r+6+(1-q)*14;
  cx.strokeStyle=hexA(YEL,.85*(1-p));cx.lineWidth=2.5;disc(0,0,R1+4+p*18);cx.stroke();cx.strokeStyle=hexA(YEL,.5);cx.lineWidth=1.5;disc(0,0,R1+1);cx.stroke();
  for(let i=0;i<4;i++){const a=a0+i*TAU/4,c=Math.cos(a),s=Math.sin(a),x=c*R1,y=s*R1;cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+c*12-s*6,y+s*12+c*6);cx.lineTo(x+c*12+s*6,y+s*12-c*6);cx.closePath();cx.fillStyle='rgba(5,8,20,.4)';cx.save();cx.translate(.8,1.6);cx.fill();cx.restore();cx.fillStyle=YEL;cx.fill()}
  const sy=-r-(e.elite?33:17)-Math.abs(Math.sin(gT*4))*2.5;cx.fillStyle='rgba(5,8,20,.45)';star(.8,sy+1.6,4,10,3.4);cx.fill();cx.fillStyle=YEL;star(0,sy,4,10,3.4);cx.fill();cx.fillStyle='#fff6d0';star(0,sy,4,4.2,1.5);cx.fill()}
function drawPortal(e){const p=clamp(1-e.spawnT/.75,0,1),r=e.r*(.4+1.1*p);cx.save();cx.translate(e.x,e.y);cx.rotate(gT*5);cx.globalAlpha=.35+.6*p;
  cx.fillStyle=hexA(e.col,.18*p);disc(0,0,r*.8);cx.fill();cx.strokeStyle=e.col;cx.lineWidth=2.4;cx.lineCap='round';
  for(let i=0;i<3;i++){cx.beginPath();cx.arc(0,0,r,i*TAU/3,i*TAU/3+1.3);cx.stroke()}cx.lineCap='butt';cx.restore();cx.globalAlpha=1}
function eyes(e,r,look){const a=look,ex=Math.cos(a)*r*.22,ey=Math.sin(a)*r*.22,px=-Math.sin(a),py=Math.cos(a),o=r*.34,er=Math.max(2,r*.25);
  cx.lineWidth=1.3;cx.strokeStyle=INK;
  for(const s of [-1,1]){const x=ex+px*o*s,y=ey+py*o*s;cx.fillStyle='#fff';disc(x,y,er);cx.fill();cx.stroke();cx.fillStyle=INK;disc(x+Math.cos(a)*er*.38,y+Math.sin(a)*er*.38,er*.55);cx.fill()}}
function shine(r){cx.fillStyle='rgba(255,255,255,.3)';cx.beginPath();cx.ellipse(-r*.36,-r*.42,r*.3,r*.16,-.7,0,TAU);cx.fill()}
function drawBody(e){
  const r=e.r,fl=e.flash>0,look=Math.atan2(hero.y-e.y,hero.x-e.x);
  if(e.boss){cx.save();cx.translate(e.x,e.y);if(e.sq>0){const k=1+.05*Math.sin(e.sq*Math.PI);cx.scale(k,k)}cx.lineJoin='round';cx.lineWidth=4;cx.strokeStyle=INK;cx.fillStyle=fl?'#ffffff':e.col;drawBoss(e,look);if(e.wu>0){const p=1-e.wu/BT_T;cx.strokeStyle=hexA(e.wuD&&!e.wuR?'#ff3c3c':'#ff5d8f',.55+.45*Math.sin(gT*26));cx.lineWidth=3+4*p;disc(0,0,e.r+8+5*Math.sin(gT*26));cx.stroke()}cx.restore();return}
  const C=CR[e.type]||CR.mite;pose(e,C);
  const x=BK*e.x+BX,y=BK*(e.y-PZ)+BY,eth=e.eth&&!e.air;let sx=PX,sy=PY;if(e.sq>0){const k=1+.2*Math.sin(e.sq*Math.PI);sx*=k;sy*=k}
  if(PA){const c=Math.cos(PA)*BK,sn=Math.sin(PA)*BK;cx.setTransform(c*sx,sn*sx,-sn*sy,c*sy,x,y)}else cx.setTransform(BK*sx,0,0,BK*sy,x,y);
  if(eth)cx.globalAlpha=.62+.12*Math.sin(gT*12);else if(e.echo)cx.globalAlpha=.55+.1*Math.sin(gT*8+e.seed);
  const s=spr(e.type,C,r,fl?0:PF,PV,fl?1:0);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah);
  if(C.l)C.l(e,look,r,fl);
  cx.setTransform(BK,0,0,BK,x,y);cx.lineJoin='round';
  if(e.type==='bomber'&&PV===1){cx.fillStyle='rgba(255,95,60,.08)';disc(0,0,72);cx.fill();cx.strokeStyle='rgba(255,95,60,.6)';cx.lineWidth=1.8;cx.setLineDash([6,5]);cx.lineDashOffset=-gT*24;cx.stroke();cx.setLineDash([])}
  if(e.echo){cx.globalAlpha=1;cx.strokeStyle=hexA('#8fe3ff',.75);cx.lineWidth=1.6;cx.setLineDash([3,3]);cx.lineDashOffset=-gT*14;disc(0,0,r+3.5);cx.stroke();cx.setLineDash([])}
  if(WV&&WV.ev==='blast'&&e.type!=='bomber'&&e.type!=='golden'){cx.strokeStyle=hexA('#ffa53c',.68+.2*Math.sin(gT*6+e.x*.05));cx.lineWidth=1.9;cx.setLineDash([4,4]);cx.lineDashOffset=gT*16;disc(0,0,r+4);cx.stroke();cx.setLineDash([])}
  if(e.type==='totem'&&e.cd<TELL.totem){cx.strokeStyle=e.col;cx.lineWidth=2;disc(0,0,r*(1.2+(TELL.totem-e.cd)));cx.stroke()}
  if(e.type==='shaman'&&e.cd<TELL.heal){cx.strokeStyle=hexA(e.col,.8);cx.lineWidth=2;disc(0,0,r*1.3+(TELL.heal-e.cd)*30);cx.stroke()}
  if(e.slowT>0||e.frz>0||(stillNow&&!e.thaw)){cx.strokeStyle=e.frz>0?'#e6fbff':'rgba(160,225,255,.8)';cx.lineWidth=(e.frz>0?3:1.6)*(e.ld?.6:1);disc(0,0,r+(e.ld?1:2.5));cx.stroke()}
  if(e.wardT>gT){cx.strokeStyle='#cdd8ff';cx.lineWidth=2.6;cx.lineCap='round';cx.beginPath();cx.arc(0,0,r+5,-2.3,-.84);cx.stroke();cx.lineCap='butt'}
  if(e.psn>0){cx.fillStyle='#93dc4f';for(let i=0;i<e.psnS;i++){const a=e.t*3+i*2.1;disc(Math.cos(a)*(r+4),Math.sin(a)*(r+4),2.2);cx.fill()}}
  if(e.stun>0&&!e.frz){cx.fillStyle=YEL;for(let i=0;i<3;i++){const a=gT*6+i*TAU/3;star(Math.cos(a)*r*.7,-r-6+Math.sin(a)*2,4,3.2,1.3);cx.fill()}}
  if(hasA(e,'spiked')){cx.save();cx.rotate(e.t*1.2);cx.strokeStyle=REDC;cx.lineWidth=2.2;star(0,0,12,r+9,r+3);cx.stroke();cx.restore()}
  if(e.shield>0){cx.strokeStyle=`rgba(143,216,255,${.6+.25*Math.sin(gT*5)})`;cx.lineWidth=3;disc(0,0,r+11);cx.stroke()}
  if(e.afx){cx.font='800 9px '+FT;cx.textAlign='center';cx.textBaseline='middle';const tl=e.afx.map(k=>AFX[k].n.toUpperCase()).join(' · '),hw=cx.measureText(tl).width/2,dx=clamp(e.x,hw+4,AW-hw-4)-e.x;if(aflF!==lastT){aflF=lastT;AFL.length=0}const lx=e.x+dx,ly=e.y-r-27;if(!AFL.some(q=>Math.abs(q[0]-lx)<hw+q[2]+4&&Math.abs(q[1]-ly)<12)){AFL.push([lx,ly,hw]);otext(tl,dx,-r-27,AFX[e.afx[0]].col,3)}}
  if(e.elite){cx.strokeStyle=YEL;cx.lineWidth=2;cx.setLineDash([5,5]);cx.lineDashOffset=-gT*20;disc(0,0,r+7);cx.stroke();cx.setLineDash([]);drawIco(cx,'crown',.8,-r-12.6,15,'rgba(5,8,20,.45)');drawIco(cx,'crown',0,-r-14,15,YEL)}
  cx.setTransform(BK,0,0,BK,BX,BY);if(eth)cx.globalAlpha=1;
  if(e.bkW>0){cx.strokeStyle='rgba(179,136,255,.9)';cx.lineWidth=2;cx.setLineDash([5,5]);disc(e.bx,e.by,e.r*(1.6-e.bkW*.6));cx.stroke();cx.setLineDash([])}
  if(e.ai==='dash'&&e.st===1){cx.strokeStyle=`rgba(92,225,255,${.35+.5*(1-e.stT/TELL.aim)})`;cx.lineWidth=2;cx.setLineDash([6,6]);cx.beginPath();cx.moveTo(e.x,e.y);cx.lineTo(e.x+Math.cos(e.da)*240,e.y+Math.sin(e.da)*240);cx.stroke();cx.setLineDash([])}
  if(e.hp<e.maxHp&&(e.r>=12||e.elite)){const w=e.r*2,f=clamp(e.hp/e.maxHp,0,1);cx.fillStyle='#0e1222';rrect(e.x-w/2-1,e.y-e.r-9.5,w+2,5,2.5);cx.fill();cx.fillStyle=f>.5?'#93dc4f':f>.25?YEL:REDC;if(f>0){rrect(e.x-w/2-1,e.y-e.r-9.5,Math.max(5,(w+2)*f),5,2.5);cx.fill()}}
}
/* the four bosses, one function each. Drawn straight to the screen every frame around (0,0), not as sprites, in the same flat
   look as the kinds (no outlines, no faces). Inputs: r hit radius, look the angle to the comet, e.t age, fl the hit flash (every
   fill white); prism: e.spin and e.crys (the orbiting crystals are part of the fight and must stay where they are); maw: e.inh>0
   while pulling; eclipse: e.tp>0 while it teleports (fades out; the dashed ring at e.tpx,e.tpy marks where it reappears).
   Enraged (below half health, e.rage) now also shows on the body (a warmer hub, triangle or dark side). */
const BOSSDRAW={queen:drawQueen,prism:drawPrism,maw:drawMaw,eclipse:drawEclipse};
function drawBoss(e,look){(BOSSDRAW[e.bid]||drawEclipse)(e,look,e.r,e.flash>0||(e.wu>0&&Math.sin(gT*26)>.35))}/* blinks white during a Boss Tell (1.2.17) */
/* a lit disc for the bosses: the facet is the part of the disc that a slightly smaller copy, moved up and left, also covers */
function bossDisc(x,y,R,col,lit){disc(x,y,R);cx.fillStyle=col;cx.fill();if(!lit)return;cx.save();disc(x,y,R);cx.clip();cx.fillStyle=lit;disc(x-.5*R,y-.56*R,R*.98);cx.fill();cx.restore()}
/* Carrier (queen): launches Motes and fires rings. A disc inside a turning notched collar, around a hexagonal hub (pink when enraged) */
function drawQueen(e,look,r,fl){const c=e.col;
  cx.fillStyle=fl?'#fff':shade(c,-.25);cx.beginPath();for(let i=0;i<8;i++){const a=i*TAU/8+e.t*.4,w=TAU/8-.12;cx.moveTo(Math.cos(a)*r,Math.sin(a)*r);cx.arc(0,0,r,a,a+w);cx.arc(0,0,r*.7,a+w,a,true);cx.closePath()}cx.fill();
  bossDisc(0,0,r*.82,fl?'#fff':c,fl?0:shade(c,.25));
  cx.fillStyle=fl?'#fff':e.rage?'#ff7aa8':shade(c,-.3);poly(6,r*.42,e.t*-.3);cx.fill()}
/* Prism Warden (prism): drawn icy lilac-white so it never matches the comet's cyan. A turning hexagon with a counter-turning triangle (pink when enraged); crystals orbit it */
function drawPrism(e,look,r,fl){const c='#c9cfff';
  cx.save();cx.rotate(e.t*.6);poly(6,r,0);cx.fillStyle=fl?'#fff':c;cx.fill();if(!fl){cx.save();cx.clip();cx.rotate(-e.t*.6);cx.fillStyle=shade(c,.25);disc(-.5*r,-.56*r,r*.98);cx.fill();cx.restore()}
  cx.rotate(-e.t*1.2);cx.fillStyle=fl?'#fff':e.rage?'#ff7f95':shade(c,-.3);poly(3,r*.62,0);cx.fill();cx.restore();
  const R0=e.r+34;for(const k of e.crys){const a=e.spin+k.a,x=Math.cos(a)*R0,y=Math.sin(a)*R0;cx.save();cx.translate(x,y);cx.rotate(a);
    cx.fillStyle='#b4b9f2';cx.beginPath();cx.moveTo(18,0);cx.lineTo(0,11);cx.lineTo(-18,0);cx.lineTo(0,-11);cx.closePath();cx.fill();
    cx.fillStyle='#eef0ff';cx.beginPath();cx.moveTo(18,0);cx.lineTo(-18,0);cx.lineTo(0,-11);cx.closePath();cx.fill();cx.restore()}
}
/* The Vortex (maw): a disc with five dark spiral arms that meet in the middle, a storm seen from above. While it pulls
   (e.inh) rings run inward and the arms spin fast */
function drawMaw(e,look,r,fl){const op=e.inh>0?1:0,c=e.col;
  if(op){cx.strokeStyle='rgba(255,140,120,.4)';cx.lineWidth=2;for(let i=0;i<4;i++){const q=r*(3.4-((gT*1.6+i/4)%1)*2.3);disc(0,0,q);cx.stroke()}}
  bossDisc(0,0,r,fl?'#fff':c,fl?0:shade(c,.25));if(fl)return;
  const s=e.t*(op?2.6:.5);cx.fillStyle=e.rage?'#3a0c0c':shade(c,-.62);cx.beginPath();
  for(let i=0;i<5;i++){const a=s+i*TAU/5;cx.moveTo(Math.cos(a)*r*.96,Math.sin(a)*r*.96);cx.quadraticCurveTo(Math.cos(a+.7)*r*.7,Math.sin(a+.7)*r*.7,Math.cos(a+1.9)*r*.06,Math.sin(a+1.9)*r*.06);cx.quadraticCurveTo(Math.cos(a+.95)*r*.5,Math.sin(a+.95)*r*.5,Math.cos(a+.5)*r*.96,Math.sin(a+.5)*r*.96);cx.arc(0,0,r*.96,a+.5,a,true);cx.closePath()}cx.fill()}
/* Eclipse (eclipse): a dark disc covering all but a lit rim, inside a turning corona; enraged, the dark part warms */
function drawEclipse(e,look,r,fl){const c=e.col;
  const tpA=e.tp>0?Math.max(.15,e.tp/.8):1;cx.globalAlpha=tpA;
  cx.fillStyle=fl?'#fff':shade(c,-.15);cx.beginPath();for(let i=0;i<12;i++){const a=i*TAU/12+e.t,q=1.32+.1*Math.sin(gT*5+i);cx.moveTo(Math.cos(a-.13)*r*.95,Math.sin(a-.13)*r*.95);cx.lineTo(Math.cos(a)*r*q,Math.sin(a)*r*q);cx.lineTo(Math.cos(a+.13)*r*.95,Math.sin(a+.13)*r*.95);cx.closePath()}cx.fill();
  bossDisc(0,0,r,fl?'#fff':c,fl?0:shade(c,.25));
  if(!fl){cx.save();disc(0,0,r);cx.clip();cx.fillStyle=e.rage?'#3a0c1c':'#1d0a12';disc(r*.06,-r*.05,r*.8);cx.fill();cx.restore()}
  cx.globalAlpha=1;
  if(e.tp>0){cx.restore();cx.save();cx.strokeStyle='rgba(240,82,75,.8)';cx.lineWidth=2;cx.setLineDash([6,6]);disc(e.tpx,e.tpy,e.r*(1.5-e.tp/.8*.5));cx.stroke();cx.setLineDash([]);return}
}
function drawBullets(){if(!BUL.length)return;
  /* enemy shots: a soft halo in their colour first (all of them), then the bodies, so a crowd of shots stays readable */
  for(const [dk,col] of [[false,'255,107,129'],[true,'224,82,240']])for(const [k,al] of [[1.65,.24]]){cx.beginPath();let n=0;for(const b of BUL)if(!!b.dark===dk){const g=b.r*k;cx.moveTo(b.x+g,b.y);cx.arc(b.x,b.y,g,0,TAU);n++}if(n){cx.fillStyle=`rgba(${col},${al})`;cx.fill()}}
  for(const b of BUL){if(b.dark){if(b.sk!=null){const sp=Math.hypot(b.vx,b.vy)||1,tl=b.r*3.4;cx.lineCap='round';cx.strokeStyle=b.sk>0?'rgba(224,82,240,.55)':'rgba(224,82,240,.3)';cx.lineWidth=b.r*1.2;cx.beginPath();cx.moveTo(b.x,b.y);cx.lineTo(b.x-b.vx/sp*tl,b.y-b.vy/sp*tl);cx.stroke();cx.lineCap='butt'}
    cx.fillStyle='#1a0a24';disc(b.x,b.y,b.r*.9);cx.fill();cx.strokeStyle='#e052f0';cx.lineWidth=2.2;cx.stroke();const pr=b.r*(1.45+.25*Math.sin(gT*10+b.x));cx.strokeStyle='rgba(224,82,240,.5)';cx.lineWidth=1.4;disc(b.x,b.y,pr);cx.stroke();if(b.sk>0){cx.fillStyle='#f6c2ff';disc(b.x,b.y,b.r*.32);cx.fill()}}
    else{cx.fillStyle='#ff6b81';disc(b.x,b.y,b.r*.8);cx.fill();cx.fillStyle='#ffe3e8';disc(b.x-b.r*.2,b.y-b.r*.22,b.r*.36);cx.fill()}}
}
function drawShards(){if(!SHD.length)return;cx.lineCap='round';cx.beginPath();for(const s of SHD){cx.moveTo(s.x,s.y);cx.lineTo(s.x-s.vx*.025,s.y-s.vy*.025)}cx.strokeStyle='rgba(200,225,255,.3)';cx.lineWidth=4.6;cx.stroke();cx.strokeStyle='#f2f8ff';cx.lineWidth=2.2;cx.stroke();cx.lineCap='butt'}

/* ---------- comets ---------- */
/* the tail is one flat ribbon that tapers to a point */
function ribbon(tr,w0,col,a){const n=tr.length/2;if(n<3)return;cx.beginPath();const L=[],Rr=[];
  for(let i=0;i<n;i++){const x=tr[i*2],y=tr[i*2+1],j=Math.min(n-1,i+1),h=Math.max(0,i-1);let dx=tr[j*2]-tr[h*2],dy=tr[j*2+1]-tr[h*2+1];const d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;const w=w0*(i/(n-1));L.push(x-dy*w,y+dx*w);Rr.push(x+dy*w,y-dx*w)}
  cx.moveTo(L[0],L[1]);for(let i=2;i<L.length;i+=2)cx.lineTo(L[i],L[i+1]);for(let i=Rr.length-2;i>=0;i-=2)cx.lineTo(Rr[i],Rr[i+1]);cx.closePath();
  /* the tail fades out toward its end */
  const g=cx.createLinearGradient(tr[0],tr[1],tr[n*2-2],tr[n*2-1]);g.addColorStop(0,hexA(col,0));g.addColorStop(.45,hexA(col,a*.55));g.addColorStop(1,hexA(col,a));cx.fillStyle=g;cx.fill()}
/* each hero's small mark on its comet, in a darker tone of its colour (Nova, the plain comet, has none) */
function heroMark(id,r,col){const m=r*.34;cx.fillStyle=cx.strokeStyle=shade(col,-.5);cx.globalAlpha*=.8;
  switch(id){
    case 'ember':cx.beginPath();cx.moveTo(m*.15,-m*1.4);cx.bezierCurveTo(m*1.2,-m*.3,m*1.05,m*1,0,m*1.05);cx.bezierCurveTo(-m*.95,m*1,-m*1.05,0,-m*.55,-m*.55);cx.quadraticCurveTo(-m*.35,0,-m*.05,m*.05);cx.quadraticCurveTo(-m*.2,-m*.75,m*.15,-m*1.4);cx.closePath();cx.fill();break;
    case 'volt':{const P=[[.3,-1.25],[-.62,.18],[-.04,.18],[-.3,1.25],[.62,-.2],[.04,-.2]];cx.beginPath();P.forEach(([x,y],i)=>i?cx.lineTo(x*m,y*m):cx.moveTo(x*m,y*m));cx.closePath();cx.fill();break}
    case 'titan':cx.beginPath();for(let i=0;i<6;i++){const a=i*TAU/6;cx.lineTo(Math.cos(a)*m*1.25,Math.sin(a)*m*1.25)}cx.closePath();cx.fill();break;
    case 'rico':cx.beginPath();for(let i=-1;i<2;i++){const x=i*m*.95,y=-i*m*.95;cx.moveTo(x+m*.4,y);cx.arc(x,y,m*.4,0,TAU)}cx.fill();break;
    case 'sage':cx.beginPath();cx.moveTo(0,-m*1.25);cx.lineTo(m*.85,0);cx.lineTo(0,m*1.25);cx.lineTo(-m*.85,0);cx.closePath();cx.fill();break;
    case 'jinx':star(0,0,4,m*1.35,m*.4);cx.fill();break;
  }
  cx.globalAlpha/=.8}

function drawComets(){
  for(const c of COM){
    const col=heroCol(),sp=Math.hypot(c.vx,c.vy),tr=c.trail;
    if(tr.length>=6){ribbon(tr,c.r*(c.ghost?.6:c.blaze?.98:.6),col,c.ghost?.16:c.blaze?.88:.3);if(c.blaze&&!c.ghost){const fl=fusList();ribbon(tr,c.r*.42,fl.length?fuseCol(fl[fl.length-1]):'#ffffff',fl.length?.85:.6)}}
    if(c===hero&&hero.gone)continue;
    if(!c.ghost&&hero.inv>0&&Math.sin(gT*40)>0)continue;
    /* the glow: the comet is always the easiest thing on screen to find */
    if(!c.ghost)glow(c.x,c.y,c.r*(c.blaze?3.1:2.6),col,c.blaze?.55:.4);
    cx.save();cx.translate(c.x,c.y);cx.rotate(c.face);const st=Math.min(.32,sp/S.vmax*.32);cx.scale(1+st,1-st*.6);cx.rotate(-c.face);
    if(c.ghost){cx.globalAlpha=.42;disc(0,0,c.r);cx.fillStyle=col;cx.fill()}
    else litDisc(0,0,c.r,col,shade(col,.6));
    if(!c.ghost&&R)heroMark(R.hero,c.r,col);
    cx.restore();
    if(!c.ghost&&R){const fl=fusList();if(fl.length)fuseMarks(c,fl);if(R.fS&&hero.blaze){const a=-gT*3.2,x=c.x+Math.cos(a)*(c.r+12),y=c.y+Math.sin(a)*(c.r+12);cx.fillStyle='rgba(5,8,20,.45)';star(x+.8,y+1.6,4,7,2.5);cx.fill();cx.fillStyle=YEL;star(x,y,4,7,2.5);cx.fill()}if(hero.ocT>0){const f=hero.ocT/OC_T,rr2=c.r+7,a0=-Math.PI/2;cx.lineCap='round';cx.strokeStyle='rgba(5,8,20,.45)';cx.lineWidth=4;cx.beginPath();cx.arc(c.x+.8,c.y+1.6,rr2,a0,a0+TAU*f);cx.stroke();cx.strokeStyle=hero.ocT<1.5&&Math.sin(gT*24)<0?'#ffffff':OC_COL;cx.lineWidth=3.5;cx.beginPath();cx.arc(c.x,c.y,rr2,a0,a0+TAU*f);cx.stroke();cx.lineCap='butt'}if(hero.splN>0){const rr3=c.r+13,a1=gT*2.4;for(let i=0;i<hero.splN;i++){const a=a1+i*TAU/3,x=c.x+Math.cos(a)*rr3,y=c.y+Math.sin(a)*rr3;cx.fillStyle='rgba(5,8,20,.45)';cx.beginPath();cx.moveTo(x+.8,y-4.4);cx.lineTo(x+4.8,y+1.6);cx.lineTo(x+.8,y+5.6);cx.lineTo(x-3.2,y+1.6);cx.closePath();cx.fill();cx.fillStyle=SPL_COL;cx.beginPath();cx.moveTo(x,y-6);cx.lineTo(x+4,y);cx.lineTo(x,y+4);cx.lineTo(x-4,y);cx.closePath();cx.fill()}}}
    if(!c.ghost){
      if(R.aegis){cx.strokeStyle=`rgba(130,225,255,${.75+.25*Math.sin(gT*4)})`;cx.lineWidth=2.6;disc(c.x,c.y,c.r+7);cx.stroke()}
      // charge pips
      const nC=S.charges,y=c.y+c.r+11;for(let i=0;i<nC;i++){const x=c.x+(i-(nC-1)/2)*9.5;
        if(i<hero.charges){cx.fillStyle='rgba(5,8,20,.45)';disc(x+.4,y+1.2,3.2);cx.fill();cx.fillStyle=YEL;disc(x,y,3.2);cx.fill()}
        else{cx.fillStyle='rgba(8,11,24,.78)';disc(x,y,3.2);cx.fill();cx.strokeStyle=hero.emptyT>0?REDC:'rgba(255,207,63,.5)';cx.lineWidth=1.2;cx.stroke();if(i===hero.charges){cx.fillStyle='rgba(255,207,63,.8)';cx.beginPath();cx.moveTo(x,y);cx.arc(x,y,3.2,-Math.PI/2,-Math.PI/2+TAU*hero.chargeT);cx.closePath();cx.fill()}}}
      if(aim||hero.focus<S.focus-.01){cx.strokeStyle=hero.focus>0?TEAL:REDC;cx.lineWidth=3;cx.lineCap='round';cx.beginPath();cx.arc(c.x,c.y,c.r+16,-Math.PI/2,-Math.PI/2+TAU*Math.max(.001,hero.focus/S.focus));cx.stroke();cx.lineCap='butt'}
      if(hero.blaze&&R.stormT<=0&&R.chain>=1&&hero.charges>=1){const s0=Math.hypot(hero.vx,hero.vy),th=S.vmax*S.blazeFrac;if(s0<th*1.45){cx.strokeStyle=`rgba(255,255,255,${.6+.4*Math.sin(gT*30)})`;cx.lineWidth=2.4;disc(c.x,c.y,c.r+9);cx.stroke()}}
      if(!hero.blaze&&state==='play'){let near=false;for(const e of E)if(!e.dead&&e.spawnT<=0&&e.dmg>0&&d2(e,hero)<(e.r+70)**2){near=true;break}
        if(near){cx.strokeStyle=`rgba(240,82,75,${.5+.4*Math.sin(gT*14)})`;cx.lineWidth=2.4;cx.setLineDash([4,4]);cx.lineDashOffset=gT*30;disc(c.x,c.y,c.r+5);cx.stroke();cx.setLineDash([])}}
    }
  }
}
/* Fusion Core: a spinning flat prism in the fusion's colour with the fusion's icon, a pulse ring and a bobbing pointer */
function drawCore(){const k=R.core,col=fuseCol(k.id),t=k.t||0,q=Math.min(1,t/.35),pop=1+2.2*(q-1)**3+1.2*(q-1)**2,r=CORE_R*Math.max(.2,pop),y=k.y+Math.sin(gT*3)*2.5;
  const pr=(gT*1.6)%1;cx.strokeStyle=hexA(col,.55*(1-pr));cx.lineWidth=3;disc(k.x,y,r+6+pr*22);cx.stroke();
  cx.fillStyle='rgba(5,8,20,.34)';cx.beginPath();cx.ellipse(k.x,k.y+r+6,r*.9,4,0,0,TAU);cx.fill();
  cx.save();cx.translate(k.x,y);const a=gT*1.8;
  cx.fillStyle='rgba(5,8,20,.4)';poly(6,r,a);cx.save();cx.translate(1.5,2.5);cx.fill();cx.restore();
  poly(6,r,a);cx.fillStyle=col;cx.fill();
  cx.beginPath();cx.moveTo(0,0);for(let i=0;i<2;i++){const b=a+i*TAU/6;cx.lineTo(Math.cos(b)*r,Math.sin(b)*r)}cx.closePath();cx.fillStyle=shade(col,.55);cx.fill();
  cx.beginPath();cx.moveTo(0,0);for(let i=3;i<5;i++){const b=a+i*TAU/6;cx.lineTo(Math.cos(b)*r,Math.sin(b)*r)}cx.closePath();cx.fillStyle=shade(col,-.25);cx.fill();
  cx.fillStyle=INK;disc(0,0,r*.56);cx.fill();drawIco(cx,CARDS[k.id].i||k.id,0,0,r*.82,col);
  cx.restore();
  const ay=y-r-16-Math.abs(Math.sin(gT*5))*4;cx.fillStyle='rgba(5,8,20,.4)';cx.beginPath();cx.moveTo(k.x-4.5,ay-2.5);cx.lineTo(k.x+5.5,ay-2.5);cx.lineTo(k.x+.5,ay+5.5);cx.closePath();cx.fill();cx.fillStyle=col;cx.beginPath();cx.moveTo(k.x-5,ay-4);cx.lineTo(k.x+5,ay-4);cx.lineTo(k.x,ay+4);cx.closePath();cx.fill()}
/* Overclock Cell: a lime diamond with a bolt, a pulse ring and a bobbing arrow; it blinks in its last 2 s */
function drawOc(){const k=ocCell,t=k.t,q=Math.min(1,t/.3),r=OC_R*Math.max(.2,1+2.2*(q-1)**3+1.2*(q-1)**2),y=k.y+Math.sin(gT*3.4)*2.5,col=OC_COL;
  if(t>OC_LIFE-2&&Math.sin(gT*22)<0)return;
  const pr=(gT*1.8)%1;cx.strokeStyle=hexA(col,.6*(1-pr));cx.lineWidth=3;disc(k.x,y,r+6+pr*20);cx.stroke();
  cx.fillStyle='rgba(5,8,20,.34)';cx.beginPath();cx.ellipse(k.x,k.y+r+7,r*.85,4,0,0,TAU);cx.fill();
  cx.save();cx.translate(k.x,y);const a=Math.PI/4+Math.sin(gT*2)*.15;
  cx.fillStyle='rgba(5,8,20,.4)';cx.save();cx.translate(1.5,2.5);poly(4,r*1.15,a);cx.fill();cx.restore();
  poly(4,r*1.15,a);cx.fillStyle=col;cx.fill();
  cx.beginPath();cx.moveTo(0,0);cx.lineTo(Math.cos(a+Math.PI)*r*1.15,Math.sin(a+Math.PI)*r*1.15);cx.lineTo(Math.cos(a+Math.PI*1.5)*r*1.15,Math.sin(a+Math.PI*1.5)*r*1.15);cx.closePath();cx.fillStyle=shade(col,.5);cx.fill();
  cx.fillStyle=INK;disc(0,0,r*.58);cx.fill();drawIco(cx,'bolt',0,0,r*.85,col);
  cx.restore();
  const ay=y-r-18-Math.abs(Math.sin(gT*5))*4;cx.fillStyle='rgba(5,8,20,.4)';cx.beginPath();cx.moveTo(k.x-4.5,ay-2.5);cx.lineTo(k.x+5.5,ay-2.5);cx.lineTo(k.x+.5,ay+5.5);cx.closePath();cx.fill();cx.fillStyle=col;cx.beginPath();cx.moveTo(k.x-5,ay-4);cx.lineTo(k.x+5,ay-4);cx.lineTo(k.x,ay+4);cx.closePath();cx.fill()}
/* Lodestone (1.2.16): the stone is a round lavender core with the magnet icon; once opened, three arcs spin inward, rings fall toward
   the centre and a rim arc shows the time left */
function drawLs(){const k=lsCell,t=k.t,q=Math.min(1,t/.3),r=LS_R*Math.max(.2,1+2.2*(q-1)**3+1.2*(q-1)**2),y=k.y+Math.sin(gT*3.1)*2.5,col=LS_COL;
  if(t>LS_LIFE-2&&Math.sin(gT*22)<0)return;
  const pr=(gT*1.6)%1;cx.strokeStyle=hexA(col,.6*pr);cx.lineWidth=3;disc(k.x,y,r+26-pr*20);cx.stroke();
  cx.fillStyle='rgba(5,8,20,.34)';cx.beginPath();cx.ellipse(k.x,k.y+r+7,r*.85,4,0,0,TAU);cx.fill();
  cx.fillStyle='rgba(5,8,20,.4)';disc(k.x+1.5,y+2.5,r*1.05);cx.fill();cx.fillStyle=col;disc(k.x,y,r*1.05);cx.fill();
  cx.fillStyle=shade(col,.5);cx.beginPath();cx.arc(k.x,y,r*1.05,Math.PI*.25,Math.PI*1.25);cx.closePath();cx.fill();
  cx.fillStyle=INK;disc(k.x,y,r*.62);cx.fill();drawIco(cx,'magnet',k.x,y,r*.85,col);
  const ay=y-r-18-Math.abs(Math.sin(gT*5))*4;cx.fillStyle='rgba(5,8,20,.4)';cx.beginPath();cx.moveTo(k.x-4.5,ay-2.5);cx.lineTo(k.x+5.5,ay-2.5);cx.lineTo(k.x+.5,ay+5.5);cx.closePath();cx.fill();cx.fillStyle=col;cx.beginPath();cx.moveTo(k.x-5,ay-4);cx.lineTo(k.x+5,ay-4);cx.lineTo(k.x,ay+4);cx.closePath();cx.fill()}
/* Splitter (1.2.18): a teal prism (a diamond split down the middle) with the twin icon; it pulses and blinks out in its last 2 s */
function drawSpl(){const k=splCell,t=k.t,q=Math.min(1,t/.3),r=SPL_R*Math.max(.2,1+2.2*(q-1)**3+1.2*(q-1)**2),y=k.y+Math.sin(gT*3.4)*2.5,col=SPL_COL;
  if(t>SPL_LIFE-2&&Math.sin(gT*22)<0)return;
  const pr=(gT*1.6)%1;cx.strokeStyle=hexA(col,.6*pr);cx.lineWidth=3;disc(k.x,y,r+26-pr*20);cx.stroke();
  cx.fillStyle='rgba(5,8,20,.34)';cx.beginPath();cx.ellipse(k.x,k.y+r+9,r*.85,4,0,0,TAU);cx.fill();
  const R2=r*1.3,dia=(ox,oy)=>{cx.beginPath();cx.moveTo(k.x+ox,y+oy-R2);cx.lineTo(k.x+ox+R2,y+oy);cx.lineTo(k.x+ox,y+oy+R2);cx.lineTo(k.x+ox-R2,y+oy);cx.closePath()};
  cx.fillStyle='rgba(5,8,20,.4)';dia(1.5,2.5);cx.fill();cx.fillStyle=col;dia(0,0);cx.fill();
  cx.fillStyle=shade(col,.5);cx.beginPath();cx.moveTo(k.x,y-R2);cx.lineTo(k.x+R2,y);cx.lineTo(k.x,y+R2);cx.closePath();cx.fill();
  cx.fillStyle=INK;disc(k.x,y,r*.6);cx.fill();drawIco(cx,'twin',k.x,y,r*.82,col);
  const ay=y-R2-16-Math.abs(Math.sin(gT*5))*4;cx.fillStyle='rgba(5,8,20,.4)';cx.beginPath();cx.moveTo(k.x-4.5,ay-2.5);cx.lineTo(k.x+5.5,ay-2.5);cx.lineTo(k.x+.5,ay+5.5);cx.closePath();cx.fill();cx.fillStyle=col;cx.beginPath();cx.moveTo(k.x-5,ay-4);cx.lineTo(k.x+5,ay-4);cx.lineTo(k.x,ay+4);cx.closePath();cx.fill()}
function drawLsOpen(){const o=lsOpen,f=1-o.t/LS_T,col=LS_COL,a0=-gT*4.2;
  cx.fillStyle=hexA(col,.07);disc(o.x,o.y,LS_RAD);cx.fill();
  cx.lineWidth=2;for(let i=0;i<3;i++){const p=((gT*1.4)+i/3)%1,rr2=LS_RAD*(1-p)+10;cx.strokeStyle=hexA(col,.45*p);disc(o.x,o.y,rr2);cx.stroke()}
  cx.lineCap='round';cx.lineWidth=4;cx.strokeStyle=col;for(let i=0;i<3;i++){const a=a0+i*TAU/3;cx.beginPath();cx.arc(o.x,o.y,30,a,a+1.3);cx.stroke()}
  cx.fillStyle='rgba(5,8,20,.45)';disc(o.x+1,o.y+2,13);cx.fill();cx.fillStyle=INK;disc(o.x,o.y,13);cx.fill();cx.strokeStyle=o.t>LS_T-1&&Math.sin(gT*24)<0?'#ffffff':col;cx.lineWidth=3.5;cx.beginPath();cx.arc(o.x,o.y,19,-Math.PI/2,-Math.PI/2+TAU*f);cx.stroke();cx.lineCap='butt'}
/* the smash: the two ability icons slide together, then the fusion's icon pops and fades (real time, so hit-stop does not stall it) */
function drawFuseFx(rdt){const f=FUSEFX[0];f.t+=rdt;if(f.t>1.5){FUSEFX.length=0;return}const C=CARDS[f.id],col=fuseCol(f.id),y=f.y-46;
  const chip=(ic,x,yy,sz,c2,al)=>{cx.globalAlpha=al;cx.fillStyle='rgba(5,8,20,.5)';disc(x+1,yy+2,sz*.72);cx.fill();cx.fillStyle=INK;disc(x,yy,sz*.72);cx.fill();cx.strokeStyle=c2;cx.lineWidth=2.5;cx.stroke();drawIco(cx,ic,x,yy,sz,c2);cx.globalAlpha=1};
  if(f.t<.45){const p=f.t/.45,e=p*p,d=46*(1-e);chip(CARDS[C.req[0]].i||C.req[0],f.x-d,y,20,'#ffffff',1);chip(CARDS[C.req[1]].i||C.req[1],f.x+d,y,20,'#ffffff',1)}
  else{const p=(f.t-.45)/1.05,sz=26+12*Math.min(1,p*3),al=p<.6?1:Math.max(0,1-(p-.6)/.4),yy=y-p*10;chip(C.i||f.id,f.x,yy,sz,col,al);
    cx.globalAlpha=al;cx.textAlign='center';cx.textBaseline='middle';const s1=1+.25*Math.max(0,1-p*5);cx.font=`800 ${Math.round(20*s1)}px Rubik`;otext(f.hd||'FUSION!',f.x,yy-sz*.72-16,col,4);cx.font='800 15px Rubik';otext(f.nm||'',f.x,yy+sz*.72+14,'#ffffff',3.5);cx.globalAlpha=1}}
function fuseMarks(c,fl){const n=Math.min(4,fl.length),rad=c.r+9;for(let i=0;i<n;i++){const id=fl[fl.length-1-i],a=gT*2.4+i*TAU/n,x=c.x+Math.cos(a)*rad,y=c.y+Math.sin(a)*rad;
  cx.save();cx.translate(x,y);cx.rotate(a+Math.PI/2);cx.fillStyle='rgba(5,8,20,.5)';cx.beginPath();cx.moveTo(6.6,1.2);cx.lineTo(.6,5.4);cx.lineTo(-5.4,1.2);cx.lineTo(.6,-3);cx.closePath();cx.fill();
  cx.fillStyle=fuseCol(id);cx.beginPath();cx.moveTo(6,0);cx.lineTo(0,4.2);cx.lineTo(-6,0);cx.lineTo(0,-4.2);cx.closePath();cx.fill();cx.fillStyle=shade(fuseCol(id),.6);cx.beginPath();cx.moveTo(6,0);cx.lineTo(0,-4.2);cx.lineTo(0,0);cx.closePath();cx.fill();cx.restore()}}
function drawMoons(){const n=moonCount();if(!n||hero.gone)return;const rad=hero.r+26;
  cx.beginPath();for(let i=0;i<n;i++){const a=gT*3.4+i*TAU/n,x=hero.x+Math.cos(a)*rad+.6,y=hero.y+Math.sin(a)*rad+1.6;cx.moveTo(x+5.2,y);cx.arc(x,y,5.2,0,TAU)}cx.fillStyle='rgba(5,8,20,.4)';cx.fill();
  for(let i=0;i<n;i++){const a=gT*3.4+i*TAU/n;litDisc(hero.x+Math.cos(a)*rad,hero.y+Math.sin(a)*rad,5.2,'#d9cfb8',PAPER)}}

/* a Vault: each locked chest is tied to its Pylon by a dashed line and ringed */
function drawVault(){cx.lineWidth=2.4;cx.setLineDash([6,6]);cx.lineDashOffset=-gT*20;for(const p of PK){const e=p.lock;if(!e||e.dead)continue;const a=e.spawnT>0?.25:.75;
  cx.strokeStyle=`rgba(201,167,255,${a})`;cx.beginPath();cx.moveTo(e.x,e.y);cx.lineTo(p.x,p.y);cx.stroke();disc(p.x,p.y,24+1.5*Math.sin(gT*4));cx.stroke()}cx.setLineDash([])}
function drawRings(){for(const r of RING){if(r.t<0)continue;const p=r.t/r.life,rad=lerp(r.r0,r.r1,1-Math.pow(1-p,3));cx.strokeStyle=hexA(r.col,1-p);cx.lineWidth=r.w*(1-p)+1;disc(r.x,r.y,rad);cx.stroke()}}
function drawBolts(){if(!BOLT.length)return;cx.lineJoin='round';cx.lineCap='round';for(const b of BOLT){const a=1-b.t/b.life;cx.globalAlpha=a;
    if(b.heal){cx.strokeStyle='#7cffd9';cx.lineWidth=2.4;cx.setLineDash([5,5]);cx.lineDashOffset=-b.t*90;cx.beginPath();cx.moveTo(b.ax,b.ay);cx.lineTo(b.bx,b.by);cx.stroke();cx.setLineDash([]);continue}
    cx.beginPath();cx.moveTo(b.ax,b.ay);const n=5;for(let i=1;i<n;i++){const f=i/n;cx.lineTo(lerp(b.ax,b.bx,f)+rr(-8,8),lerp(b.ay,b.by,f)+rr(-8,8))}cx.lineTo(b.bx,b.by);cx.strokeStyle='rgba(255,233,120,.3)';cx.lineWidth=6.5;cx.stroke();cx.strokeStyle='#fff3a8';cx.lineWidth=2.4;cx.stroke()}cx.lineCap='butt';cx.globalAlpha=1}

function drawParticles(){for(const p of PT){const a=clamp(p.life/p.max,0,1);cx.globalAlpha=a;if(p.k===0){cx.strokeStyle=p.col;cx.lineWidth=p.sz;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(p.x-p.vx*.03,p.y-p.vy*.03);cx.stroke()}else if(p.k===2){const c=Math.cos(p.rot)*p.sz,d=Math.sin(p.rot)*p.sz;cx.fillStyle=p.col;cx.beginPath();cx.moveTo(p.x+c,p.y+d);cx.lineTo(p.x-d*.6,p.y+c*.6);cx.lineTo(p.x-c*.7,p.y-d*.7);cx.closePath();cx.fill()}else{cx.fillStyle=p.col;cx.fillRect(p.x-p.sz/2,p.y-p.sz/2,p.sz,p.sz)}}cx.globalAlpha=1}
function drawTexts(){cx.textAlign='center';cx.textBaseline='middle';const hx=hero?hero.x:-999,hy=hero?hero.y:-999;for(const t of TX){const a=clamp((t.life-t.t)/Math.min(.16,t.life*.4),0,1),sc=(t.t<.08?1+(.08-t.t)*6:1)*(.75+.25*a),dh=(t.x-hx)**2+(t.y-hy)**2;cx.globalAlpha=a*(dh<1600?.4+.6*dh/1600:1);cx.font=`800 ${Math.round(t.size*sc*(t.n?1.06:1)*10)/10}px ${FT}`;stext(String(t.s).toUpperCase(),t.x,t.y,t.col,t.n?1.1:1.4)}cx.globalAlpha=1}

/* ---------- aiming ---------- */
function aimPath(v){let x=hero.x,y=hero.y,dx=v.dx,dy=v.dy,left=110+440*v.pow;const pts=[[x,y]],r=hero.r;
  for(let b=0;b<6&&left>0;b++){const tx=dx>0?(AW-r-x)/dx:dx<0?(r-x)/dx:1e9,ty=dy>0?(AH-r-y)/dy:dy<0?(r-y)/dy:1e9;let t=Math.max(0,Math.min(tx,ty,left)),hb=null;
    for(const o of OBS){if(o.t<.3)continue;const R2=o.r+r,fx=x-o.x,fy=y-o.y,bb=fx*dx+fy*dy,cc=fx*fx+fy*fy-R2*R2;if(cc<0)continue;const disc2=bb*bb-cc;if(disc2<=0)continue;const tt=-bb-Math.sqrt(disc2);if(tt>.5&&tt<t){t=tt;hb=o}}
    let hp=null;for(const o of HAZ){if(o.k!=='portal'||o.t<.4)continue;const fx=x-o.x,fy=y-o.y,bb=fx*dx+fy*dy,cc=fx*fx+fy*fy-o.r*o.r;let tt;if(cc<0){if(b>0)continue;tt=0}else{const disc2=bb*bb-cc;if(disc2<=0)continue;tt=-bb-Math.sqrt(disc2);if(tt<=.5)continue}if(tt<t){t=tt;hp=o;hb=null}}
    x+=dx*t;y+=dy*t;left-=t;pts.push([x,y]);if(left<=0)break;
    if(hp){const o=hp.link;x=o.x+dx*(o.r+r+2);y=o.y+dy*(o.r+r+2);pts.push([x,y,1]);continue}
    if(hb){const R2=hb.r+r,nx=(x-hb.x)/R2,ny=(y-hb.y)/R2,vn=dx*nx+dy*ny;dx-=2*vn*nx;dy-=2*vn*ny;left*=1.08}else if(tx<=ty)dx=-dx;else dy=-dy}
  return pts}
function drawAim(){const v=aimVec(aim);if(!v){return}
  const pts=aimPath(v),total=110+440*v.pow,ok=hero.charges>=1,col=ok?PAPER:REDC;let acc=0;
  cx.fillStyle=col;
  for(let i=1;i<pts.length;i++){if(pts[i][2])continue;const [ax,ay]=pts[i-1],[bx,by]=pts[i],L=Math.hypot(bx-ax,by-ay)||1;
    for(let s=(13-acc%13)%13;s<L;s+=13){const f=(acc+s)/total;cx.globalAlpha=Math.max(0,1-f)*.95;disc(ax+(bx-ax)*s/L,ay+(by-ay)*s/L,3.1*(1-f*.5));cx.fill()}
    acc+=L;if(i<pts.length-1){cx.globalAlpha=.85*(1-acc/total);cx.strokeStyle=col;cx.lineWidth=1.8;disc(bx,by,6.5);cx.stroke()}}
  cx.globalAlpha=1;
  if(lv('twin')){cx.strokeStyle='rgba(169,198,245,.35)';cx.lineWidth=1.2;const base=Math.atan2(v.dy,v.dx);for(const o of [-1,1]){cx.beginPath();cx.moveTo(hero.x,hero.y);cx.lineTo(hero.x+Math.cos(base+o*.24)*90,hero.y+Math.sin(base+o*.24)*90);cx.stroke()}}
  cx.font='800 11px '+FT;cx.textAlign='center';cx.textBaseline='middle';stext(ok?(v.pow>=1?T('MAX'):Math.round(v.pow*100)+'%'):T('NO CHARGE'),hero.x,hero.y-hero.r-26,col,1.1);
}
function drawDrag(){const a=aim;if(a.pad)return;const z=WIDE?1:UIZ,R0=22*z,d=Math.hypot(a.x-a.sx,a.y-a.sy);cx.save();cx.lineCap='round';
  cx.globalAlpha=.07;cx.fillStyle=PAPER;cx.beginPath();cx.arc(a.sx,a.sy,R0,0,TAU);cx.fill();
  cx.globalAlpha=.5;cx.strokeStyle=PAPER;cx.lineWidth=2.2*z;cx.beginPath();cx.arc(a.sx,a.sy,R0,0,TAU);cx.stroke();if(d>R0+2){const ux=(a.x-a.sx)/d,uy=(a.y-a.sy)/d;cx.beginPath();cx.moveTo(a.sx+ux*R0,a.sy+uy*R0);cx.lineTo(a.x,a.y);cx.stroke()}
  cx.globalAlpha=.4;cx.fillStyle='rgb(5,8,20)';cx.beginPath();cx.arc(a.x+.6*z,a.y+2*z,7*z,0,TAU);cx.fill();
  cx.globalAlpha=.8;cx.fillStyle=PAPER;cx.beginPath();cx.arc(a.x,a.y,7*z,0,TAU);cx.fill();cx.restore()}

/* ---------- arena overlays: boss bar, chain, banners, hints ---------- */
function drawBossBar(){const b=WV&&WV.boss0;if(!b||b.dead||b.spawnT>0)return;const w=AW-60,f=clamp(b.hp/b.maxHp,0,1);
  cx.fillStyle='rgba(10,13,28,.85)';rrect(28,10,w+4,14,7);cx.fill();cx.fillStyle=b.rage?REDC:b.col;rrect(30,12,Math.max(10,w*f),10,5);cx.fill();
  cx.fillStyle='rgba(255,255,255,.24)';if(w*f>12){rrect(33,13,w*f-6,3,1.5);cx.fill()}
  cx.fillStyle='rgba(10,13,28,.6)';for(const q of [.25,.5,.75])cx.fillRect(30+w*q-.75,12,1.5,10);
  cx.font='800 11px '+FT;cx.textAlign='center';cx.textBaseline='top';cx.letterSpacing='1.2px';stext(T(b.name).toUpperCase()+(b.rage?' · '+T('ENRAGED'):''),AW/2+.6,28,b.rage?'#ffb3ad':PAPER,1.1);cx.letterSpacing='0px'}

function drawChain(){
  if(R.chain>=3&&hero.blaze){const n=R.chain,col=R.fS?YEL:n<10?PAPER:n<25?YEL:n<50?'#ff9b54':STORMC[Math.floor(gT*10)%8],sc=1+chainPulse*.35;
    cx.save();cx.translate(AW/2,WV&&WV.boss0&&!WV.boss0.dead?80:64);cx.scale(sc,sc);cx.textAlign='center';cx.textBaseline='middle';cx.font='800 44px '+FT;gtext('×'+n,0,0,col,5,2.5);if(R.fS){const sx=-cx.measureText('×'+n).width/2-14,a=gT*2;cx.save();cx.translate(sx,0);cx.rotate(a);cx.fillStyle='rgba(5,8,20,.45)';star(.8,1.6,4,10,3.5);cx.fill();cx.fillStyle=YEL;star(0,0,4,10,3.5);cx.fill();cx.restore()}
    cx.font='700 10.5px '+FT;cx.letterSpacing='1.4px';cx.globalAlpha=.95;gtext(T('CHAIN  ·  ×{0} LOOT',(1+Math.min(n,100)*.03).toFixed(2)),.7,28,PAPER,3,1);cx.restore()}
  /* the Flight Tally: one number that climbs step by step (kills, x banks, x re-flicks), its step named under it, then the total and its pay */
  if(chainPop){const c=chainPop;if(!c.steps){c.steps=[{v:c.n||0,l:T('KILLS')}];c.tot=c.n||0;c.xp=c.xp||0;c.life=c.life||.8}const t=c.t,ns=c.steps.length,tf=ns*TSTEP,a=t<c.life-.15?1:Math.max(0,(c.life-t)/.15),live=R.chain>=3&&hero.blaze,y=(WV&&WV.boss0&&!WV.boss0.dead?16:0)+(live?134:112);
    const fin=t>=tf,si=Math.min(ns-1,Math.floor(t/TSTEP)),st=c.steps[si],p0=si?c.steps[si-1].v:0,q=clamp((t-si*TSTEP)/.1,0,1),v=fin?c.tot:Math.round(lerp(p0,st.v,q)),ps=fin?Math.max(0,1-(t-tf)/.12):1-q;
    cx.save();cx.globalAlpha=a;cx.translate(AW/2,y);cx.textAlign='center';cx.textBaseline='middle';
    const gold=c.spk&&(fin||st.spk);
    if(fin&&(c.tot>=25||c.spk)){cx.fillStyle=c.spk?'rgba(255,207,63,.3)':'rgba(11,14,20,.55)';star(0,0,c.spk?4:10,40*(1+.2*ps),(c.spk?14:28)*(1+.2*ps));cx.fill()}
    const sc=1+(fin||gold?.35:.2)*ps;cx.scale(sc,sc);cx.font='800 26px '+FT;gtext(fin?'= '+v:String(v),0,0,gold?YEL:fin?(c.tot>=25?YEL:PAPER):PAPER,4,2);
    cx.font='700 11px '+FT;cx.letterSpacing='1.2px';gtext(fin?T('+{0} XP · +STORM',c.xp):st.l,0,21,fin?'#7ff6ff':gold?YEL:PAPER,3,1);cx.restore()}
}
function drawCallout(){if(!callout)return;const t=callout.t,a=t<.92?1:Math.max(0,1-(t-.92)/.16),sc=(t<.12?.6+t/.12*.6:1.2-Math.min(.2,(t-.12)*.4))*(.8+.2*a);const cy=((R&&R.chain>=3&&hero&&hero.blaze)||chainPop?AH*.29:AH*.22)+(WV&&WV.boss0&&!WV.boss0.dead?16:0);cx.save();/* never over the comet: the text fades while the comet is behind it */cx.globalAlpha=a*(hero&&Math.abs(hero.y-cy)<40&&Math.abs(hero.x-AW/2)<150?.35:1);/* below the chain counter and its gold line, so the three never overlap */cx.translate(AW/2,cy);const lz=1+.05*Math.min(Math.max((callout.lv|0)-1,0),4);cx.scale(sc*lz,sc*lz);cx.textAlign='center';cx.textBaseline='middle';cx.font='800 34px '+FT;cx.letterSpacing='.5px';const ct=String(T(callout.txt)).toUpperCase(),cw=cx.measureText(ct).width*1.2;if(cw>AW-20)cx.scale((AW-20)/cw,(AW-20)/cw);/* a long translation is scaled to fit the arena */gtext(ct,0,0,callout.col==='#ffffff'?STORMC[Math.floor(gT*10)%8]:callout.col,6,3);cx.restore()}
function drawBanner(){if(!banner)return;const L=banner.life||2.3,t=banner.t,a=t<.25?t/.25:t>L-.5?Math.max(0,1-(t-(L-.5))/.5):1,sc=t<.25?1.4-.4*(t/.25):1;cx.save();cx.globalAlpha=a;cx.translate(AW/2,AH*.36);cx.scale(sc,sc);cx.textAlign='center';cx.textBaseline='middle';
  const F1='800 40px '+FT,F2='700 14.5px '+FT,F3='700 12px '+FT,T1=String(banner.txt).toUpperCase();cx.font=F1;{let mw=cx.measureText(T1).width;cx.font=F2;for(const s of [banner.sub,banner.sub2])if(s)mw=Math.max(mw,cx.measureText(s).width);if(banner.tag){cx.font=F3;mw=Math.max(mw,cx.measureText(banner.tag).width*1.15)}if(banner.rec){cx.font=F2;mw=Math.max(mw,cx.measureText(banner.rec).width*1.2)}if(mw*1.1>AW-24){const k=(AW-24)/(mw*1.1);cx.scale(k,k)}}
  /* a surprise wave: a small tag line above the name, and its reward under the rule */
  if(banner.tag){cx.font=F3;cx.letterSpacing='2px';gtext(banner.tag,0,-36,banner.col,3,1.2);cx.letterSpacing='0px'}
  /* record chase: a gold line above the name (above the tag when there is one); a NEW RECORD pulses in */
  if(banner.rec){const y=banner.tag?-60:-38,p=banner.recHot?1+.18*Math.max(0,1-t/.5)*Math.abs(Math.sin(t*14)):1;cx.save();cx.translate(0,y);cx.scale(p,p);cx.font=banner.recHot?'800 17px '+FT:F2;cx.letterSpacing='1.5px';gtext(banner.rec,0,0,YEL,4,1.5);cx.restore()}
  cx.font=F1;gtext(T1,0,0,banner.col,7,3);
  if(banner.sub){cx.font=F2;cx.letterSpacing='.4px';gtext(banner.sub,0,37,PAPER,4,1.5)}
  if(banner.sub2){cx.font=F2;cx.letterSpacing='.4px';gtext(banner.sub2,0,60,YEL,4,1.5)}cx.restore()}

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
  cx.save();cx.globalAlpha=Math.min(1,it*3)*(p<1.1?1:Math.max(0,1-(p-1.1)*3));cx.strokeStyle=PAPER;cx.lineWidth=2;cx.setLineDash([4,5]);cx.beginPath();cx.moveTo(hero.x,hero.y);cx.lineTo(hero.x+ux*Math.min(bd,Math.max(L,40)*1.6),hero.y+uy*Math.min(bd,Math.max(L,40)*1.6));cx.stroke();cx.setLineDash([]);
  cx.fillStyle='rgba(5,8,20,.4)';disc(hx+.6,hy+2,10);cx.fill();cx.fillStyle=PAPER;disc(hx,hy,10);cx.fill();
  cx.globalAlpha=Math.min(1,it*3)*.85;cx.lineWidth=2.5;disc(tg.x,tg.y,tg.r+7+3*Math.sin(it*7));cx.stroke();cx.restore()}

function drawHints(){
  let msg=null,sub=null;
  if(!G.hints.flick&&R.wave<=1){msg=COARSE?T('Drag back anywhere, then release'):T('Click, drag back, then release');sub=T('Hold to slow time while you aim');
    if(!aim){const p=(gT*.8)%1.6,f=Math.min(1,p/1.1);cx.save();cx.globalAlpha=p<1.1?1:Math.max(0,1-(p-1.1)*3);const hx=hero.x+30,hy=hero.y+40+f*70;cx.strokeStyle=PAPER;cx.lineWidth=2;cx.setLineDash([4,5]);cx.beginPath();cx.moveTo(hero.x,hero.y);cx.lineTo(hero.x-(hx-hero.x)*1.6,hero.y-(hy-hero.y)*1.6);cx.stroke();cx.setLineDash([]);cx.fillStyle='rgba(5,8,20,.4)';disc(hx+.6,hy+2,10);cx.fill();cx.fillStyle=PAPER;disc(hx,hy,10);cx.fill();cx.restore()}}
  else if(!G.hints.fast&&R.wave<=2){msg=T('Fast = you smash. Slow = you get hurt.');sub=T('Flick again before you stop to keep your chain going');if(R.bestChain>=6){G.hints.fast=1;save()}else nudgeHint()}
  else if(!G.hints.charge&&R.wave<=3&&hero.charges===0){msg=T('Out of charges. The yellow dots refill.');sub=null;G.hints.charge=1}
  if(!msg)return;cx.textAlign='center';cx.textBaseline='middle';const fit=(s,wt,px)=>{cx.font=wt+' '+px+'px '+FT;const w=cx.measureText(s).width;if(w>AW-16)cx.font=wt+' '+(px*(AW-16)/w).toFixed(2)+'px '+FT};/* a long translation is set a little smaller instead of leaving the arena */
  fit(msg,800,15.5);const y=AH-58;stext(msg,AW/2,y,'#fff',1.5);if(sub){fit(sub,700,12.5);stext(sub,AW/2,y+22,'#bfe9e4',1.3)}
}

/* ---------- title screen backdrop ---------- */
const DECO=[];
function homeTick(dt){
  const r=clamp(Math.min(W,H)*.03,13,30),v=Math.max(W,H)*.4;
  if(DECO.length<3)DECO.push({x:rr(r,W-r),y:rr(r,H-r),a:rnd()*TAU,col:pick(['#ff6b81','#ff8a3c','#b388ff','#ffcf3f']),tr:[]});
  for(const d of DECO){let vx=Math.cos(d.a)*v,vy=Math.sin(d.a)*v;d.x+=vx*dt;d.y+=vy*dt;if(d.x<r||d.x>W-r){vx=-vx;d.x=clamp(d.x,r,W-r)}if(d.y<r||d.y>H-r){vy=-vy;d.y=clamp(d.y,r,H-r)}d.a=Math.atan2(vy,vx);d.tr.push(d.x,d.y);if(d.tr.length>34)d.tr.splice(0,2)}
  gT+=dt;
}
function renderHome(){
  const s=Math.max(W/AW,H/AH),ox=(W-AW*s)/2,oy=(H-AH*s)/2,r=clamp(Math.min(W,H)*.03,13,30);
  if(bgC){cx.imageSmoothingEnabled=true;cx.drawImage(bgC,ox*DPR,oy*DPR,AW*s*DPR,AH*s*DPR)}
  cx.setTransform(1,0,0,1,0,0);cx.fillStyle='rgba(20,26,44,.55)';cx.fillRect(0,0,cv.width,cv.height);
  cx.setTransform(DPR,0,0,DPR,0,0);
  for(const d of DECO){if(d.x>W+r||d.y>H+r){d.x=W/2;d.y=H/2;d.tr.length=0}ribbon(d.tr,r*.95,d.col,.6);
    cx.fillStyle='rgba(5,8,20,.34)';disc(d.x+r*.1,d.y+r*.24,r);cx.fill();
    litDisc(d.x,d.y,r,d.col,shade(d.col,.45))}
  cx.setTransform(1,0,0,1,0,0);
}

/* ---------- test hooks ---------- */
if(TEST){window.__fs={get G(){return G},get R(){return R},get S(){return S},get E(){return E},get WV(){return WV},get hero(){return hero},get state(){return state},newRun,flick,startWave,addCard,computeStats,gainXp,hurt,
  setSpeed:v=>{TSPD=v},HURTLOG,activateStorm,get OBS(){return OBS},get HAZ(){return HAZ},get LAS(){return LAS},get BUL(){return BUL},get MRK(){return MRK},mkCrawler,mkEnemy,addAffix,aimPath,killAll:()=>{for(const e of E)if(!e.dead)dmgEnemy(e,1e9,false,null,'test')},save,CARDS,EN,
  get view(){return{OX,OY,SC,W,H,WIDE}},get nudge(){return nudge}}}
