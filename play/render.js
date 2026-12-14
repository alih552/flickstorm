'use strict';
/* Flickstorm: drawing. Flat fills, ink outlines and hard offset shadows; no blur or glow sprites. */
const INK='#0b0e14',PAPER='#f4ecdc',YEL='#ffcf3f',REDC='#f0524b',TEAL='#39cfc0',PAGE='#10141d';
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

/* ---------- playfield: flat colour, a printed pattern per region, court markings ---------- */
function buildBg(){
  const bi=(state==='home'||!R)?homeBiome:Math.max(0,R.biome),b=BIOMES[bi];
  const w=Math.max(2,Math.round(AW*SC*DPR)),h=Math.max(2,Math.round(AH*SC*DPR)),k=w/AW;
  bgC=bgC||document.createElement('canvas');bgC.width=w;bgC.height=h;
  const c=bgC.getContext('2d');c.setTransform(k,0,0,k,0,0);
  c.fillStyle=b.bg;c.fillRect(0,0,AW,AH);
  c.fillStyle=b.bg2;c.strokeStyle=b.bg2;c.lineWidth=1.2;
  if(bi===0){for(let y=12.5;y<AH;y+=25)for(let x=12.5;x<AW;x+=25){c.beginPath();c.arc(x,y,1.3,0,TAU);c.fill()}}
  else if(bi===1){c.beginPath();for(let d=-AH;d<AW;d+=20){c.moveTo(d,0);c.lineTo(d+AH,AH)}c.stroke()}
  else if(bi===2){for(let y=14,r=0;y<AH;y+=28,r++)for(let x=(r%2?28:14);x<AW;x+=28){c.beginPath();c.moveTo(x,y-4);c.lineTo(x+4.5,y+3.5);c.lineTo(x-4.5,y+3.5);c.closePath();c.fill()}}
  else{c.lineWidth=1.6;c.beginPath();for(let y=15;y<AH;y+=30)for(let x=15;x<AW;x+=30){c.moveTo(x-3.5,y);c.lineTo(x+3.5,y);c.moveTo(x,y-3.5);c.lineTo(x,y+3.5)}c.stroke()}
  /* court markings */
  c.lineWidth=3;c.strokeStyle=b.bg2;c.fillStyle=b.bg;
  c.beginPath();c.moveTo(0,AH/2);c.lineTo(AW,AH/2);c.stroke();
  c.beginPath();c.arc(AW/2,AH/2,72,0,TAU);c.fill();c.stroke();
  c.fillStyle=b.bg2;c.beginPath();c.arc(AW/2,AH/2,7,0,TAU);c.fill();
  for(const y of [0,AH]){c.beginPath();c.arc(AW/2,y,96,0,TAU);c.stroke()}
  for(const [x,y] of [[0,0],[AW,0],[0,AH],[AW,AH]]){c.beginPath();c.arc(x,y,40,0,TAU);c.stroke()}
  bgDirty=false;
}

function render(rdt){
  if(bgDirty||!bgC)buildBg();
  cx.setTransform(1,0,0,1,0,0);cx.globalAlpha=1;cx.globalCompositeOperation='source-over';
  cx.fillStyle=PAGE;cx.fillRect(0,0,cv.width,cv.height);
  if(state==='home'||state==='boot'||!R||!hero){renderHome(rdt);return}
  shakeA*=Math.exp(-rdt*10);let sx=0,sy=0;if(shakeA>.3&&G.set.shake){sx=rr(-1,1)*shakeA;sy=rr(-1,1)*shakeA}
  const k=SC*DPR;cx.setTransform(k,0,0,k,(OX+sx*SC)*DPR,(OY+sy*SC)*DPR);
  /* table: hard shadow, ink frame, then the printed field */
  cx.fillStyle='#07090e';rrect(-7,-1,AW+14,AH+14,7);cx.fill();cx.fillStyle=INK;rrect(-7,-7,AW+14,AH+14,7);cx.fill();
  cx.setTransform(1,0,0,1,0,0);cx.drawImage(bgC,Math.round((OX+sx*SC)*DPR),Math.round((OY+sy*SC)*DPR));
  cx.setTransform(k,0,0,k,(OX+sx*SC)*DPR,(OY+sy*SC)*DPR);
  cx.save();cx.beginPath();cx.rect(0,0,AW,AH);cx.clip();
  try{if(PTMAX>=650)drawDust(state==='play'?rdt*ts:0);drawHaz();drawFire();drawHoles();drawShadows();drawObs();drawLasers();drawPickups();drawEnemies();drawBullets();drawShards();drawComets();drawMoons();drawRings();drawBolts();drawParticles()}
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
function drawBorder(){const b=BIOMES[Math.max(0,R.biome)];cx.strokeStyle=b.acc;cx.lineWidth=2.5;cx.strokeRect(1.25,1.25,AW-2.5,AH-2.5)}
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
      cx.fillStyle='#1c0b07';disc(h.x,h.y,h.r*.5);cx.fill();cx.strokeStyle=INK;cx.lineWidth=5;cx.stroke();cx.strokeStyle=hot>0?shade('#ff7a2a',hot*.4):'#a34a22';cx.lineWidth=2.5;cx.stroke();
      if(h.ph===2){const j=.9+.1*Math.sin(gT*34);cx.fillStyle='rgba(255,122,42,.62)';disc(h.x,h.y,h.r*j);cx.fill();cx.fillStyle='rgba(255,207,63,.8)';disc(h.x,h.y,h.r*.62*j);cx.fill();cx.fillStyle='rgba(255,250,230,.9)';disc(h.x,h.y,h.r*.3*j);cx.fill()}
      else{cx.fillStyle=hexA('#ff7a2a',.3+.6*hot);disc(h.x,h.y,h.r*.26);cx.fill()}cx.globalAlpha=1}
    else{const col=h===HAZ.find(o=>o.k==='portal')?'#c58bff':'#9dff7a',fl=Math.max(0,h.hit/.3);cx.globalAlpha=s;
      cx.fillStyle=fl>0?shade(col,.5*fl):INK;disc(h.x,h.y,h.r);cx.fill();cx.strokeStyle=INK;cx.lineWidth=6;cx.stroke();cx.strokeStyle=col;cx.lineWidth=3;cx.lineCap='round';
      for(let i=0;i<3;i++){cx.beginPath();cx.arc(h.x,h.y,h.r*(1-.27*i),gT*(3+i)+i*2,gT*(3+i)+i*2+3.6);cx.stroke()}cx.lineCap='butt';cx.globalAlpha=1}}}
function drawObs(){if(!OBS.length)return;const col=BIOMES[Math.max(0,R.biome)].acc;
  for(const b of OBS){const s=Math.min(1,b.t/.35),h=Math.max(0,b.hit/.3),r=b.r*(s<1?s*(1.3-.3*s):1)*(1+.14*h);if(r<=0)continue;
    cx.lineWidth=2.6;cx.strokeStyle=INK;cx.fillStyle=PAPER;disc(b.x,b.y,r);cx.fill();cx.stroke();
    cx.fillStyle=h>0?YEL:col;cx.lineWidth=2;disc(b.x,b.y,r*.66);cx.fill();cx.stroke();
    cx.fillStyle=h>0?'#fff':PAPER;disc(b.x,b.y,r*.24);cx.fill();cx.stroke()}}
function drawFire(){if(!FIRE.length)return;
  /* each layer is one path filled once, so overlapping patches read as a single flat shape; patches shrink as they burn out */
  const layer=(col,al,k,j)=>{cx.fillStyle=col;cx.globalAlpha=al;cx.beginPath();for(const f of FIRE){const a=1-f.t/f.life,r=f.r*k*(.35+.65*Math.min(1,a*1.6))*(1+j*Math.sin(gT*22+f.x*.7+f.y));if(r<1)continue;cx.moveTo(f.x+r,f.y);cx.arc(f.x,f.y,r,0,TAU)}cx.fill()};
  layer('#e8591c',.5,1,.08);layer('#ffb020',.65,.62,.12);layer('#fff1b8',.7,.28,.16);cx.globalAlpha=1}
function drawHoles(){for(const h of HOLE){const a=Math.min(1,h.t*4,(h.life-h.t)*3);cx.globalAlpha=a;
  cx.fillStyle='rgba(120,80,200,.16)';disc(h.x,h.y,h.r);cx.fill();cx.fillStyle=INK;disc(h.x,h.y,16);cx.fill();
  cx.strokeStyle='#b388ff';cx.lineWidth=2.5;cx.lineCap='round';for(let i=0;i<3;i++){cx.beginPath();cx.arc(h.x,h.y,20+i*10,h.t*6+i,h.t*6+i+2);cx.stroke()}cx.lineCap='butt';cx.globalAlpha=1}}
function drawLasers(){for(const l of LAS){const ex=l.x+Math.cos(l.a)*l.len,ey=l.y+Math.sin(l.a)*l.len;
  if(l.t<l.warn){const p=l.t/l.warn;cx.strokeStyle=`rgba(240,82,75,${.35+.5*p})`;cx.lineWidth=1.5+p*2;cx.setLineDash([10,8]);cx.lineDashOffset=-gT*60;cx.beginPath();cx.moveTo(l.x,l.y);cx.lineTo(ex,ey);cx.stroke();cx.setLineDash([])}
  else{const a=1-(l.t-l.warn)/l.act;cx.globalAlpha=a;cx.strokeStyle=INK;cx.lineWidth=l.w*1.5+4;cx.beginPath();cx.moveTo(l.x,l.y);cx.lineTo(ex,ey);cx.stroke();cx.strokeStyle=REDC;cx.lineWidth=l.w*1.5;cx.stroke();cx.strokeStyle='#fff3ee';cx.lineWidth=l.w*.45;cx.stroke();cx.globalAlpha=1}}}
function drawPickups(){
  for(const p of PK){
    if(p.t==='xp'){const s=2.8+Math.min(3,p.v*.4);cx.fillStyle='#62e0d4';cx.strokeStyle=INK;cx.lineWidth=1.2;cx.beginPath();cx.moveTo(p.x,p.y-s*1.4);cx.lineTo(p.x+s,p.y);cx.lineTo(p.x,p.y+s*1.4);cx.lineTo(p.x-s,p.y);cx.closePath();cx.fill();cx.stroke()}
    else if(p.t==='gold'){const w=4*Math.abs(Math.cos(gT*6+p.x));cx.fillStyle=YEL;cx.strokeStyle=INK;cx.lineWidth=1.2;cx.beginPath();cx.ellipse(p.x,p.y,Math.max(1,w),4,0,0,TAU);cx.fill();cx.stroke()}
    else if(p.t==='heart')icoO('heart',p.x,p.y+Math.sin(gT*5)*2,18,REDC);
    else if(p.t==='star'){cx.save();cx.translate(p.x,p.y);cx.rotate(gT*3);cx.fillStyle=YEL;cx.strokeStyle=INK;cx.lineWidth=2;cx.lineJoin='round';star(0,0,5,11,5);cx.fill();cx.stroke();cx.restore()}
    else if(p.t==='chest'){const bob=Math.sin(gT*4)*3,y=p.y+bob;cx.fillStyle='rgba(6,8,13,.3)';cx.beginPath();cx.ellipse(p.x,p.y+14,13,4,0,0,TAU);cx.fill();
      cx.lineJoin='round';cx.fillStyle='#9a6428';cx.strokeStyle=INK;cx.lineWidth=2.4;rrect(p.x-13,y-10,26,20,4);cx.fill();cx.stroke();cx.fillStyle=YEL;cx.fillRect(p.x-13,y-3.5,26,3.5);cx.strokeRect(p.x-3,y-5.5,6,8);cx.fillRect(p.x-3,y-5.5,6,8);
      cx.save();cx.translate(p.x,y-22-Math.abs(Math.sin(gT*5))*4);cx.fillStyle=YEL;cx.strokeStyle=INK;cx.lineWidth=1.6;cx.beginPath();cx.moveTo(-5,-4);cx.lineTo(5,-4);cx.lineTo(0,4);cx.closePath();cx.fill();cx.stroke();cx.restore()}
  }
}

/* ---------- enemies ---------- */
function drawShadows(){cx.fillStyle='rgba(6,8,13,.3)';cx.beginPath();
  for(const b of OBS){if(b.t<.2)continue;cx.moveTo(b.x+3+b.r,b.y+4);cx.arc(b.x+3,b.y+4,b.r,0,TAU)}
  for(const e of E){if(e.spawnT>0||e.eth)continue;const r=e.r*(e.type==='thorn'?1.15:1);cx.moveTo(e.x+2.5+r,e.y+3.5+(e.boss?3:0));cx.arc(e.x+2.5,e.y+3.5+(e.boss?3:0),r,0,TAU)}
  for(const c of COM){if(c===hero&&hero.gone)continue;cx.moveTo(c.x+2.5+c.r,c.y+3.5);cx.arc(c.x+2.5,c.y+3.5,c.r,0,TAU)}
  cx.fill()}
function drawEnemies(){for(const e of E){if(e.spawnT>0)drawPortal(e);else drawBody(e)}}
function drawPortal(e){const p=clamp(1-e.spawnT/.75,0,1),r=e.r*(.4+1.1*p);cx.save();cx.translate(e.x,e.y);cx.rotate(gT*5);cx.globalAlpha=.35+.6*p;
  cx.fillStyle=hexA(e.col,.18*p);disc(0,0,r*.8);cx.fill();cx.strokeStyle=e.col;cx.lineWidth=2.4;cx.lineCap='round';
  for(let i=0;i<3;i++){cx.beginPath();cx.arc(0,0,r,i*TAU/3,i*TAU/3+1.3);cx.stroke()}cx.lineCap='butt';cx.restore();cx.globalAlpha=1}
function eyes(e,r,look){const a=look,ex=Math.cos(a)*r*.22,ey=Math.sin(a)*r*.22,px=-Math.sin(a),py=Math.cos(a),o=r*.34,er=Math.max(2,r*.25);
  cx.lineWidth=1.3;cx.strokeStyle=INK;
  for(const s of [-1,1]){const x=ex+px*o*s,y=ey+py*o*s;cx.fillStyle='#fff';disc(x,y,er);cx.fill();cx.stroke();cx.fillStyle=INK;disc(x+Math.cos(a)*er*.38,y+Math.sin(a)*er*.38,er*.55);cx.fill()}}
function shine(r){cx.fillStyle='rgba(255,255,255,.3)';cx.beginPath();cx.ellipse(-r*.36,-r*.42,r*.3,r*.16,-.7,0,TAU);cx.fill()}
function drawBody(e){
  const r=e.r,fl=e.flash>0;
  cx.save();cx.translate(e.x,e.y);if(e.eth)cx.globalAlpha=.22+.08*Math.sin(gT*12);if(e.sq>0){const k=1+(e.boss?.05:.2)*Math.sin(e.sq*Math.PI);cx.scale(k,k)}
  const look=Math.atan2(hero.y-e.y,hero.x-e.x);
  cx.lineJoin='round';cx.lineWidth=e.boss?4:2.6;cx.strokeStyle=INK;cx.fillStyle=fl?'#ffffff':e.col;
  if(e.boss){drawBoss(e,look);cx.restore();return}
  let round=false;
  switch(e.type){
    case 'runner':cx.save();cx.rotate(e.face);cx.beginPath();cx.moveTo(r*1.3,0);cx.lineTo(-r*.9,r*.95);cx.lineTo(-r*.45,0);cx.lineTo(-r*.9,-r*.95);cx.closePath();cx.fill();cx.stroke();cx.restore();break;
    case 'brute':poly(6,r,e.t*.3);cx.fill();cx.stroke();break;
    case 'leech':cx.save();cx.rotate(e.face);cx.beginPath();cx.moveTo(r*1.5,0);cx.quadraticCurveTo(r*.2,r*1.1,-r,0);cx.quadraticCurveTo(r*.2,-r*1.1,r*1.5,0);cx.closePath();cx.fill();cx.stroke();cx.restore();break;
    case 'phantom':cx.beginPath();cx.moveTo(-r,r*.9);cx.lineTo(-r,0);cx.arc(0,0,r,Math.PI,0);cx.lineTo(r,r*.9);for(let i=0;i<4;i++){cx.lineTo(r-(i+.5)*r/2,r*(.55+.3*Math.sin(gT*8+i)));cx.lineTo(r-(i+1)*r/2,r*.9)}cx.closePath();cx.fill();cx.stroke();break;
    case 'dasher':cx.save();cx.rotate(e.face);cx.beginPath();cx.moveTo(r*1.4,0);cx.lineTo(0,r*.8);cx.lineTo(-r,0);cx.lineTo(0,-r*.8);cx.closePath();cx.fill();cx.stroke();cx.restore();break;
    case 'thorn':cx.save();cx.rotate(e.t*1.5);star(0,0,9,r*1.25,r*.7);cx.fill();cx.stroke();cx.fillStyle=fl?'#fff':shade(e.col,-.35);disc(0,0,r*.38);cx.fill();cx.restore();break;
    case 'totem':cx.save();cx.rotate(Math.PI/4);rrect(-r*.8,-r*.8,r*1.6,r*1.6,4);cx.fill();cx.stroke();cx.fillStyle=fl?'#fff':shade(e.col,-.35);rrect(-r*.36,-r*.36,r*.72,r*.72,2);cx.fill();cx.restore();
      if(e.cd<.6){cx.strokeStyle=e.col;cx.lineWidth=2;disc(0,0,r*(1.2+(.6-e.cd)));cx.stroke()}break;
    case 'golden':cx.fillStyle=fl?'#fff':YEL;disc(0,0,r);cx.fill();cx.stroke();shine(r);drawIco(cx,'gold',0,0,r*1.25,'#7a5a00');cx.restore();return;
    default:round=true;disc(0,0,r);cx.fill();cx.stroke();
  }
  if(round&&!fl)shine(r);
  if(e.type==='orbiter'){cx.strokeStyle=INK;cx.lineWidth=3.4;cx.beginPath();cx.ellipse(0,0,r*1.7,r*.5,e.t*2,0,TAU);cx.stroke();cx.strokeStyle=shade(e.col,.25);cx.lineWidth=1.6;cx.stroke();if(e.bn>0){cx.fillStyle='#fbffd9';disc(0,0,r*.45);cx.fill()}}
  if(e.type==='splitter'){cx.strokeStyle=INK;cx.lineWidth=1.8;cx.beginPath();for(let i=0;i<3;i++){const a=i*TAU/3+e.t;cx.moveTo(0,0);cx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}cx.stroke()}
  if(e.type==='bomber'){const near=Math.hypot(hero.x-e.x,hero.y-e.y)<90;const bl=near?(Math.sin(gT*30)>0):(Math.sin(gT*8)>0);cx.strokeStyle=INK;cx.lineWidth=2.4;cx.beginPath();cx.moveTo(0,-r);cx.lineTo(0,-r-4);cx.stroke();cx.fillStyle=bl?REDC:'#ffb020';cx.lineWidth=1.4;disc(0,-r-5,3.4);cx.fill();cx.stroke()}
  if(e.type==='spitter'&&e.cd<.45){cx.fillStyle=hexA('#f0fff0',.5+.5*(1-e.cd/.45));disc(Math.cos(look)*r*.7,Math.sin(look)*r*.7,r*.4*(1-e.cd/.45)+1);cx.fill()}
  if(e.type==='seer'){cx.fillStyle=fl?'#fff':'#fff0fa';cx.strokeStyle=INK;cx.lineWidth=1.4;cx.save();cx.rotate(look);cx.beginPath();cx.moveTo(r*1.25,0);cx.lineTo(r*.6,-r*.4);cx.lineTo(r*.6,r*.4);cx.closePath();cx.fill();cx.stroke();cx.restore()}
  if(e.type==='shaman'){cx.strokeStyle=hexA(e.col,.7);cx.lineWidth=1.8;cx.setLineDash([4,4]);disc(0,0,r+5+Math.sin(e.t*4)*2);cx.stroke();cx.setLineDash([])}
  if(e.type==='warden'){cx.lineCap='round';cx.strokeStyle=INK;cx.lineWidth=8;cx.beginPath();cx.arc(0,0,r+5,e.face-1.05,e.face+1.05);cx.stroke();cx.strokeStyle=fl?'#fff':PAPER;cx.lineWidth=4.5;cx.stroke();cx.lineCap='butt'}
  if(e.type!=='thorn'&&e.type!=='totem')eyes(e,e.type==='runner'?r*.85:r,look);
  if(e.type==='brute'){cx.strokeStyle=INK;cx.lineWidth=2.8;cx.lineCap='round';const a=look,px=-Math.sin(a),py=Math.cos(a);for(const s of [-1,1]){cx.beginPath();cx.moveTo(Math.cos(a)*r*.42+px*r*.1*s,Math.sin(a)*r*.42+py*r*.1*s);cx.lineTo(Math.cos(a)*r*.2+px*r*.62*s,Math.sin(a)*r*.2+py*r*.62*s);cx.stroke()}cx.lineCap='butt'}
  if(e.slowT>0||e.frz>0){cx.strokeStyle=e.frz>0?'#e6fbff':'rgba(160,225,255,.8)';cx.lineWidth=e.frz>0?3:1.6;disc(0,0,r+2.5);cx.stroke()}
  if(e.psn>0){cx.fillStyle='#93dc4f';cx.strokeStyle=INK;cx.lineWidth=1;for(let i=0;i<e.psnS;i++){const a=e.t*3+i*2.1;disc(Math.cos(a)*(r+4),Math.sin(a)*(r+4),2.2);cx.fill();cx.stroke()}}
  if(e.stun>0&&!e.frz){cx.fillStyle=YEL;for(let i=0;i<3;i++){const a=gT*6+i*TAU/3;star(Math.cos(a)*r*.7,-r-6+Math.sin(a)*2,4,3.2,1.3);cx.fill()}}
  if(hasA(e,'spiked')){cx.save();cx.rotate(e.t*1.2);cx.strokeStyle=REDC;cx.lineWidth=2.2;star(0,0,12,r+9,r+3);cx.stroke();cx.restore()}
  if(e.shield>0){cx.strokeStyle=`rgba(143,216,255,${.6+.25*Math.sin(gT*5)})`;cx.lineWidth=3;disc(0,0,r+11);cx.stroke()}
  if(e.afx){cx.font='800 9px '+FT;cx.textAlign='center';cx.textBaseline='middle';const tl=e.afx.map(k=>AFX[k].n.toUpperCase()).join(' · '),hw=cx.measureText(tl).width/2,dx=clamp(e.x,hw+4,AW-hw-4)-e.x;if(aflF!==lastT){aflF=lastT;AFL.length=0}const lx=e.x+dx,ly=e.y-r-27;if(!AFL.some(q=>Math.abs(q[0]-lx)<hw+q[2]+4&&Math.abs(q[1]-ly)<12)){AFL.push([lx,ly,hw]);otext(tl,dx,-r-27,AFX[e.afx[0]].col,3)}}
  if(e.elite){cx.strokeStyle=YEL;cx.lineWidth=2;cx.setLineDash([5,5]);cx.lineDashOffset=-gT*20;disc(0,0,r+7);cx.stroke();cx.setLineDash([]);icoO('crown',0,-r-14,15,YEL)}
  cx.restore();
  if(e.bkW>0){cx.strokeStyle='rgba(179,136,255,.9)';cx.lineWidth=2;cx.setLineDash([5,5]);disc(e.bx,e.by,e.r*(1.6-e.bkW*.6));cx.stroke();cx.setLineDash([])}
  if(e.ai==='dash'&&e.st===1){cx.strokeStyle=`rgba(92,225,255,${.35+.5*(1-e.stT/.65)})`;cx.lineWidth=2;cx.setLineDash([6,6]);cx.beginPath();cx.moveTo(e.x,e.y);cx.lineTo(e.x+Math.cos(e.da)*240,e.y+Math.sin(e.da)*240);cx.stroke();cx.setLineDash([])}
  if(e.hp<e.maxHp&&(e.r>=12||e.elite)){const w=e.r*2,f=clamp(e.hp/e.maxHp,0,1);cx.fillStyle=INK;cx.fillRect(e.x-w/2-1,e.y-e.r-9.5,w+2,5.5);cx.fillStyle=f>.5?'#93dc4f':f>.25?YEL:REDC;cx.fillRect(e.x-w/2,e.y-e.r-8.5,w*f,3.5)}
}
function drawBoss(e,look){
  const r=e.r,fl=e.flash>0;
  if(e.bid==='queen'){
    cx.save();cx.rotate(e.t*.4);cx.fillStyle=fl?'#fff':shade(e.col,-.22);for(let i=0;i<8;i++){const a=i*TAU/8;cx.beginPath();cx.ellipse(Math.cos(a)*r*.85,Math.sin(a)*r*.85,r*.38,r*.2,a,0,TAU);cx.fill();cx.stroke()}cx.restore();
    cx.fillStyle=fl?'#fff':e.col;disc(0,0,r*.8);cx.fill();cx.stroke();if(!fl)shine(r*.8);
    icoO('crown',0,-r*.98,r*.62,fl?'#fff':YEL);
    eyes(e,r*.9,look);
  }else if(e.bid==='prism'){
    cx.save();cx.rotate(e.t*.6);poly(6,r,0);cx.fill();cx.stroke();cx.rotate(-e.t*1.2);cx.fillStyle=fl?'#fff':shade(e.col,.45);cx.lineWidth=2.5;poly(3,r*.62,0);cx.fill();cx.stroke();cx.restore();
    eyes(e,r*.75,look);
    const R0=e.r+34;for(const k of e.crys){const a=e.spin+k.a,x=Math.cos(a)*R0,y=Math.sin(a)*R0;cx.save();cx.translate(x,y);cx.rotate(a);cx.fillStyle='#d9fbff';cx.strokeStyle=INK;cx.lineWidth=2.5;cx.beginPath();cx.moveTo(18,0);cx.lineTo(0,11);cx.lineTo(-18,0);cx.lineTo(0,-11);cx.closePath();cx.fill();cx.stroke();cx.strokeStyle='#8fdcec';cx.lineWidth=1.5;cx.beginPath();cx.moveTo(-18,0);cx.lineTo(18,0);cx.stroke();cx.restore()}
  }else if(e.bid==='maw'){
    const op=e.inh>0?1:0;
    if(op){cx.strokeStyle='rgba(255,140,120,.4)';cx.lineWidth=2;for(let i=0;i<4;i++){const q=r*(3.4-((gT*1.6+i/4)%1)*2.3);disc(0,0,q);cx.stroke()}}
    cx.fillStyle=fl?'#fff':e.col;cx.strokeStyle=INK;cx.lineWidth=4;disc(0,0,r);cx.fill();cx.stroke();
    cx.fillStyle=fl?'#fff':'#240a0a';disc(0,0,r*.74);cx.fill();cx.lineWidth=3;cx.stroke();
    cx.fillStyle='#fff0dc';cx.lineWidth=1.5;for(let i=0;i<14;i++){const a=i*TAU/14+e.t*.5;cx.save();cx.rotate(a);cx.beginPath();cx.moveTo(r*.74,-5.5);cx.lineTo(r*(.42-.14*op),0);cx.lineTo(r*.74,5.5);cx.closePath();cx.fill();cx.stroke();cx.restore()}
    cx.fillStyle='#000';disc(0,0,r*(.26+.14*op+.03*Math.sin(gT*8)));cx.fill();
    cx.fillStyle='#fff';cx.lineWidth=1.3;for(const sx of [-1,1]){disc(sx*r*.42,-r*.86,4.2);cx.fill();cx.stroke();cx.fillStyle=INK;disc(sx*r*.42,-r*.86,1.8);cx.fill();cx.fillStyle='#fff'}
  }else{
    const tpA=e.tp>0?Math.max(.15,e.tp/.8):1;cx.globalAlpha=tpA;
    cx.lineCap='round';for(let i=0;i<12;i++){const a=i*TAU/12+e.t,q=1.3+.1*Math.sin(gT*5+i);cx.strokeStyle=INK;cx.lineWidth=6;cx.beginPath();cx.moveTo(Math.cos(a)*r,Math.sin(a)*r);cx.lineTo(Math.cos(a)*r*q,Math.sin(a)*r*q);cx.stroke();cx.strokeStyle=fl?'#fff':e.col;cx.lineWidth=3;cx.stroke()}cx.lineCap='butt';
    cx.fillStyle=fl?'#fff':e.col;cx.strokeStyle=INK;cx.lineWidth=4;disc(0,0,r);cx.fill();cx.stroke();
    cx.fillStyle=fl?'#fff':'#1d0a12';disc(r*.16,-r*.12,r*.8);cx.fill();
    eyes(e,r*.8,look);cx.globalAlpha=1;
    if(e.tp>0){cx.restore();cx.save();cx.strokeStyle='rgba(240,82,75,.8)';cx.lineWidth=2;cx.setLineDash([6,6]);disc(e.tpx,e.tpy,e.r*(1.5-e.tp/.8*.5));cx.stroke();cx.setLineDash([]);return}
  }
}
function drawBullets(){
  cx.strokeStyle=INK;
  for(const b of BUL){if(b.dark){cx.fillStyle='#1a0a24';cx.lineWidth=4.6;disc(b.x,b.y,b.r*.9);cx.stroke();cx.fill();cx.strokeStyle='#e052f0';cx.lineWidth=2.2;cx.stroke();const pr=b.r*(1.45+.25*Math.sin(gT*10+b.x));cx.strokeStyle='rgba(224,82,240,.5)';cx.lineWidth=1.4;disc(b.x,b.y,pr);cx.stroke();cx.strokeStyle=INK}
    else{cx.fillStyle='#ff6b81';cx.lineWidth=1.8;disc(b.x,b.y,b.r*.78);cx.fill();cx.stroke();cx.fillStyle='#ffe3e8';disc(b.x-b.r*.2,b.y-b.r*.22,b.r*.26);cx.fill()}}
}
function drawShards(){if(!SHD.length)return;cx.lineCap='round';cx.strokeStyle=INK;cx.lineWidth=4.4;cx.beginPath();for(const s of SHD){cx.moveTo(s.x,s.y);cx.lineTo(s.x-s.vx*.025,s.y-s.vy*.025)}cx.stroke();cx.strokeStyle='#f2f8ff';cx.lineWidth=2.2;cx.stroke();cx.lineCap='butt'}

/* ---------- comets ---------- */
/* the tail is one flat ribbon that tapers to a point */
function ribbon(tr,w0,col,a){const n=tr.length/2;if(n<3)return;cx.beginPath();const L=[],Rr=[];
  for(let i=0;i<n;i++){const x=tr[i*2],y=tr[i*2+1],j=Math.min(n-1,i+1),h=Math.max(0,i-1);let dx=tr[j*2]-tr[h*2],dy=tr[j*2+1]-tr[h*2+1];const d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;const w=w0*(i/(n-1));L.push(x-dy*w,y+dx*w);Rr.push(x+dy*w,y-dx*w)}
  cx.moveTo(L[0],L[1]);for(let i=2;i<L.length;i+=2)cx.lineTo(L[i],L[i+1]);for(let i=Rr.length-2;i>=0;i-=2)cx.lineTo(Rr[i],Rr[i+1]);cx.closePath();cx.globalAlpha=a;cx.fillStyle=col;cx.fill();cx.globalAlpha=1}
function drawComets(){
  for(const c of COM){
    const col=c.ghost?'#a9c6f5':heroCol(),sp=Math.hypot(c.vx,c.vy),tr=c.trail;
    if(tr.length>=6){ribbon(tr,c.r*(c.blaze?.98:.6),col,c.ghost?.3:c.blaze?.8:.28);if(c.blaze&&!c.ghost)ribbon(tr,c.r*.42,'#ffffff',.55)}
    if(c===hero&&hero.gone)continue;
    if(!c.ghost&&hero.inv>0&&Math.sin(gT*40)>0)continue;
    cx.save();cx.translate(c.x,c.y);cx.rotate(c.face);const st=Math.min(.32,sp/S.vmax*.32);cx.scale(1+st,1-st*.6);
    if(c.ghost)cx.globalAlpha=.6;
    cx.fillStyle=c.blaze&&!c.ghost?shade(col,.3):col;cx.strokeStyle=INK;cx.lineWidth=2.6;disc(0,0,c.r);cx.fill();cx.stroke();
    cx.rotate(-c.face);shine(c.r);
    cx.restore();
    if(!c.ghost){
      const la=aim?(()=>{const v=aimVec(aim);return v?Math.atan2(v.dy,v.dx):c.face})():sp>30?c.face:Math.atan2(Math.sin(gT*.7),Math.cos(gT*.5));
      cx.save();cx.translate(c.x,c.y);const r=c.r,px=-Math.sin(la),py=Math.cos(la),ex=Math.cos(la)*r*.3,ey=Math.sin(la)*r*.3;
      for(const s of [-1,1]){const x=ex+px*r*.32*s,y=ey+py*r*.32*s;cx.fillStyle=INK;cx.beginPath();cx.ellipse(x,y,r*.14,r*(hero.blaze?.17:.22),la,0,TAU);cx.fill()}
      cx.restore();
      if(R.aegis){cx.strokeStyle=INK;cx.lineWidth=4.5;disc(c.x,c.y,c.r+7);cx.stroke();cx.strokeStyle=`rgba(130,225,255,${.75+.25*Math.sin(gT*4)})`;cx.lineWidth=2.2;cx.stroke()}
      // charge pips
      const nC=S.charges,y=c.y+c.r+11;cx.lineWidth=1.3;for(let i=0;i<nC;i++){const x=c.x+(i-(nC-1)/2)*9.5;disc(x,y,3.2);
        if(i<hero.charges){cx.fillStyle=YEL;cx.strokeStyle=INK;cx.fill();cx.stroke()}else{cx.fillStyle=INK;cx.fill();cx.strokeStyle=hero.emptyT>0?REDC:'#8a7a3a';cx.stroke();if(i===hero.charges){cx.fillStyle='rgba(255,207,63,.75)';cx.beginPath();cx.moveTo(x,y);cx.arc(x,y,3.2,-Math.PI/2,-Math.PI/2+TAU*hero.chargeT);cx.closePath();cx.fill()}}}
      if(aim||hero.focus<S.focus-.01){cx.strokeStyle=hero.focus>0?TEAL:REDC;cx.lineWidth=3;cx.lineCap='round';cx.beginPath();cx.arc(c.x,c.y,c.r+16,-Math.PI/2,-Math.PI/2+TAU*Math.max(.001,hero.focus/S.focus));cx.stroke();cx.lineCap='butt'}
      if(hero.blaze&&R.stormT<=0&&R.chain>=1&&hero.charges>=1){const s0=Math.hypot(hero.vx,hero.vy),th=S.vmax*S.blazeFrac;if(s0<th*1.45){cx.strokeStyle=`rgba(255,255,255,${.6+.4*Math.sin(gT*30)})`;cx.lineWidth=2.4;disc(c.x,c.y,c.r+9);cx.stroke()}}
      if(!hero.blaze&&state==='play'){let near=false;for(const e of E)if(!e.dead&&e.spawnT<=0&&e.dmg>0&&d2(e,hero)<(e.r+70)**2){near=true;break}
        if(near){cx.strokeStyle=`rgba(240,82,75,${.5+.4*Math.sin(gT*14)})`;cx.lineWidth=2.4;cx.setLineDash([4,4]);cx.lineDashOffset=gT*30;disc(c.x,c.y,c.r+5);cx.stroke();cx.setLineDash([])}}
    }
  }
}
function drawMoons(){const n=moonCount();if(!n||hero.gone)return;const rad=hero.r+26;cx.fillStyle=PAPER;cx.strokeStyle=INK;cx.lineWidth=1.8;for(let i=0;i<n;i++){const a=gT*3.4+i*TAU/n;disc(hero.x+Math.cos(a)*rad,hero.y+Math.sin(a)*rad,5.2);cx.fill();cx.stroke()}}
function drawRings(){for(const r of RING){if(r.t<0)continue;const p=r.t/r.life,rad=lerp(r.r0,r.r1,1-Math.pow(1-p,3));cx.strokeStyle=hexA(r.col,1-p);cx.lineWidth=r.w*(1-p)+1;disc(r.x,r.y,rad);cx.stroke()}}
function drawBolts(){if(!BOLT.length)return;cx.lineJoin='round';for(const b of BOLT){const a=1-b.t/b.life;cx.globalAlpha=a;cx.beginPath();cx.moveTo(b.ax,b.ay);const n=5;for(let i=1;i<n;i++){const f=i/n;cx.lineTo(lerp(b.ax,b.bx,f)+rr(-8,8),lerp(b.ay,b.by,f)+rr(-8,8))}cx.lineTo(b.bx,b.by);cx.strokeStyle=INK;cx.lineWidth=5.5;cx.stroke();cx.strokeStyle='#fff3a8';cx.lineWidth=2.6;cx.stroke()}cx.globalAlpha=1}
function drawParticles(){for(const p of PT){const a=clamp(p.life/p.max,0,1);cx.globalAlpha=a;if(p.k===0){cx.strokeStyle=p.col;cx.lineWidth=p.sz;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(p.x-p.vx*.03,p.y-p.vy*.03);cx.stroke()}else if(p.k===2){const c=Math.cos(p.rot)*p.sz,d=Math.sin(p.rot)*p.sz;cx.fillStyle=p.col;cx.beginPath();cx.moveTo(p.x+c,p.y+d);cx.lineTo(p.x-d*.6,p.y+c*.6);cx.lineTo(p.x-c*.7,p.y-d*.7);cx.closePath();cx.fill()}else{cx.fillStyle=p.col;cx.fillRect(p.x-p.sz/2,p.y-p.sz/2,p.sz,p.sz)}}cx.globalAlpha=1}
function drawTexts(){cx.textAlign='center';cx.textBaseline='middle';for(const t of TX){const a=clamp((t.life-t.t)/(t.life*.4),0,1),sc=t.t<.08?1+(.08-t.t)*6:1;cx.globalAlpha=a;cx.font=`${Math.round(t.size*sc*(t.n?1:.92)*10)/10}px ${FD}`;otext(t.s,t.x,t.y,t.col,t.n?2.6:3.4)}cx.globalAlpha=1}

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
  cx.fillStyle=col;cx.strokeStyle=INK;cx.lineWidth=1;
  for(let i=1;i<pts.length;i++){if(pts[i][2])continue;const [ax,ay]=pts[i-1],[bx,by]=pts[i],L=Math.hypot(bx-ax,by-ay)||1;
    for(let s=(13-acc%13)%13;s<L;s+=13){const f=(acc+s)/total;cx.globalAlpha=Math.max(0,1-f)*.95;disc(ax+(bx-ax)*s/L,ay+(by-ay)*s/L,3*(1-f*.5));cx.fill();cx.stroke()}
    acc+=L;if(i<pts.length-1){cx.globalAlpha=.85*(1-acc/total);cx.strokeStyle=col;cx.lineWidth=1.8;disc(bx,by,6.5);cx.stroke();cx.strokeStyle=INK;cx.lineWidth=1}}
  cx.globalAlpha=1;
  if(lv('twin')){cx.strokeStyle='rgba(169,198,245,.35)';cx.lineWidth=1.2;const base=Math.atan2(v.dy,v.dx);for(const o of [-1,1]){cx.beginPath();cx.moveTo(hero.x,hero.y);cx.lineTo(hero.x+Math.cos(base+o*.24)*90,hero.y+Math.sin(base+o*.24)*90);cx.stroke()}}
  cx.font='10px '+FD;cx.textAlign='center';cx.textBaseline='middle';otext(ok?Math.round(v.pow*100)+'%':'NO CHARGE',hero.x,hero.y-hero.r-26,col,3);
}
function drawDrag(){const a=aim;if(a.pad)return;const z=WIDE?1:UIZ,R0=22*z,d=Math.hypot(a.x-a.sx,a.y-a.sy);cx.save();cx.lineCap='round';cx.globalAlpha=.5;
  for(const p of [[INK,5*z],[PAPER,2.2*z]]){cx.strokeStyle=p[0];cx.lineWidth=p[1];cx.beginPath();cx.arc(a.sx,a.sy,R0,0,TAU);cx.stroke();if(d>R0+2){const ux=(a.x-a.sx)/d,uy=(a.y-a.sy)/d;cx.beginPath();cx.moveTo(a.sx+ux*R0,a.sy+uy*R0);cx.lineTo(a.x,a.y);cx.stroke()}}
  cx.globalAlpha=.75;cx.fillStyle=PAPER;cx.strokeStyle=INK;cx.lineWidth=2.5*z;cx.beginPath();cx.arc(a.x,a.y,7*z,0,TAU);cx.fill();cx.stroke();cx.restore()}

/* ---------- arena overlays: boss bar, chain, banners, hints ---------- */
function drawBossBar(){const b=WV&&WV.boss0;if(!b||b.dead||b.spawnT>0)return;const w=AW-60,f=clamp(b.hp/b.maxHp,0,1);
  cx.fillStyle=INK;rrect(28,10,w+4,14,4);cx.fill();cx.fillStyle='#2a3142';rrect(30,12,w,10,3);cx.fill();cx.fillStyle=b.rage?REDC:b.col;rrect(30,12,Math.max(8,w*f),10,3);cx.fill();
  cx.fillStyle=INK;for(const q of [.25,.5,.75])cx.fillRect(30+w*q-.75,12,1.5,10);
  cx.font='11px '+FD;cx.textAlign='center';cx.textBaseline='top';otext(b.name.toUpperCase()+(b.rage?' · ENRAGED':''),AW/2,27,b.rage?'#ffb3ad':PAPER,3)}
function drawChain(){
  if(R.chain>=3&&hero.blaze){const n=R.chain,col=n<10?PAPER:n<25?YEL:n<50?'#ff8d3f':STORMC[Math.floor(gT*10)%8],sc=1+chainPulse*.35;
    cx.save();cx.translate(AW/2,WV&&WV.boss0&&!WV.boss0.dead?80:64);cx.scale(sc,sc);cx.rotate(-.04);cx.textAlign='center';cx.textBaseline='middle';cx.font='38px '+FD;btext('×'+n,0,0,col,6,2.5);
    cx.font='800 10.5px '+FT;cx.globalAlpha=.95;otext('CHAIN  ·  ×'+(1+Math.min(n,100)*.03).toFixed(2)+' LOOT',0,27,PAPER,3);cx.restore()}
  if(chainPop){const p=chainPop.t/1.6,a=p<.75?1:1-(p-.75)/.25;cx.globalAlpha=a;cx.textAlign='center';cx.textBaseline='middle';cx.font='20px '+FD;const live=R.chain>=3&&hero.blaze,y0=(WV&&WV.boss0&&!WV.boss0.dead?16:0)+(live?134:112),y=y0-p*(live?14:30),t=chainPop.n+' CHAIN  +'+chainPop.bonus+' GOLD';otext(t,AW/2,y,chainPop.n>=25?YEL:PAPER,4.5);cx.globalAlpha=1}
}
function drawCallout(){if(!callout)return;const t=callout.t,a=t<.8?1:Math.max(0,1-(t-.8)/.3),sc=t<.12?.6+t/.12*.6:1.2-Math.min(.2,(t-.12)*.4);cx.save();cx.globalAlpha=a;cx.translate(AW/2,AH*.22);cx.rotate(-.07);cx.scale(sc,sc);cx.textAlign='center';cx.textBaseline='middle';cx.font='32px '+FD;btext(callout.txt,0,0,callout.col==='#ffffff'?STORMC[Math.floor(gT*10)%8]:callout.col,7,3);cx.restore()}
function drawBanner(){if(!banner)return;const t=banner.t,a=t<.25?t/.25:t>1.8?Math.max(0,1-(t-1.8)/.5):1,sc=t<.25?1.4-.4*(t/.25):1;cx.save();cx.globalAlpha=a;cx.translate(AW/2,AH*.36);cx.scale(sc,sc);cx.textAlign='center';cx.textBaseline='middle';
  const F1='38px '+FD,F2='800 14.5px '+FT;cx.font=F1;{const mw=Math.max(cx.measureText(banner.txt).width,banner.sub?(cx.font=F2,cx.measureText(banner.sub).width):0);if(mw*1.1>AW-24){const k=(AW-24)/(mw*1.1);cx.scale(k,k)}}
  cx.font=F1;btext(banner.txt,0,0,banner.col,7,3);
  if(banner.sub){cx.font=F2;otext(banner.sub,0,36,PAPER,4)}cx.restore()}
function drawHints(){
  let msg=null,sub=null;
  if(!G.hints.flick&&R.wave<=1){msg=COARSE?'Drag back anywhere, then release':'Click, drag back, then release';sub='Hold to slow time while you aim';
    if(!aim){const p=(gT*.8)%1.6,f=Math.min(1,p/1.1);cx.save();cx.globalAlpha=p<1.1?1:Math.max(0,1-(p-1.1)*3);const hx=hero.x+30,hy=hero.y+40+f*70;cx.strokeStyle=PAPER;cx.lineWidth=2;cx.setLineDash([4,5]);cx.beginPath();cx.moveTo(hero.x,hero.y);cx.lineTo(hero.x-(hx-hero.x)*1.6,hero.y-(hy-hero.y)*1.6);cx.stroke();cx.setLineDash([]);cx.fillStyle=PAPER;cx.strokeStyle=INK;cx.lineWidth=2;disc(hx,hy,10);cx.fill();cx.stroke();cx.restore()}}
  else if(!G.hints.fast&&R.wave<=2){msg='Fast = you smash. Slow = you get hurt.';sub='Flick again before you stop to keep your chain going';if(R.bestChain>=6){G.hints.fast=1;save()}}
  else if(!G.hints.charge&&R.wave<=3&&hero.charges===0){msg='Out of charges. The yellow dots refill.';sub=null;G.hints.charge=1}
  if(!msg)return;cx.textAlign='center';cx.textBaseline='middle';cx.font='800 15.5px '+FT;const y=AH-58;otext(msg,AW/2,y,'#fff',4.5);if(sub){cx.font='700 12.5px '+FT;otext(sub,AW/2,y+22,'#bfe9e4',4)}
}

/* ---------- title screen backdrop ---------- */
const DECO=[];
function homeTick(dt){
  const r=clamp(Math.min(W,H)*.03,13,30),v=Math.max(W,H)*.4;
  if(DECO.length<3)DECO.push({x:rr(r,W-r),y:rr(r,H-r),a:rnd()*TAU,col:pick(['#39cfc0','#ff8a3c','#ffcf3f','#b388ff','#ff6b81']),tr:[]});
  for(const d of DECO){let vx=Math.cos(d.a)*v,vy=Math.sin(d.a)*v;d.x+=vx*dt;d.y+=vy*dt;if(d.x<r||d.x>W-r){vx=-vx;d.x=clamp(d.x,r,W-r)}if(d.y<r||d.y>H-r){vy=-vy;d.y=clamp(d.y,r,H-r)}d.a=Math.atan2(vy,vx);d.tr.push(d.x,d.y);if(d.tr.length>34)d.tr.splice(0,2)}
  gT+=dt;
}
function renderHome(){
  const s=Math.max(W/AW,H/AH),ox=(W-AW*s)/2,oy=(H-AH*s)/2,r=clamp(Math.min(W,H)*.03,13,30);
  if(bgC){cx.imageSmoothingEnabled=true;cx.drawImage(bgC,ox*DPR,oy*DPR,AW*s*DPR,AH*s*DPR)}
  cx.setTransform(1,0,0,1,0,0);cx.fillStyle='rgba(16,20,29,.5)';cx.fillRect(0,0,cv.width,cv.height);
  cx.setTransform(DPR,0,0,DPR,0,0);
  for(const d of DECO){if(d.x>W+r||d.y>H+r){d.x=W/2;d.y=H/2;d.tr.length=0}ribbon(d.tr,r*.9,d.col,.55);ribbon(d.tr,r*.36,'#ffffff',.3);
    cx.fillStyle='rgba(6,8,13,.3)';disc(d.x+r*.2,d.y+r*.3,r);cx.fill();
    cx.fillStyle=d.col;cx.strokeStyle=INK;cx.lineWidth=Math.max(2.6,r*.2);disc(d.x,d.y,r);cx.fill();cx.stroke();
    cx.save();cx.translate(d.x,d.y);shine(r);const px=-Math.sin(d.a),py=Math.cos(d.a);cx.fillStyle=INK;for(const q of [-1,1]){cx.beginPath();cx.ellipse(Math.cos(d.a)*r*.3+px*r*.32*q,Math.sin(d.a)*r*.3+py*r*.32*q,r*.14,r*.2,d.a,0,TAU);cx.fill()}cx.restore()}
  cx.setTransform(1,0,0,1,0,0);
}

/* ---------- test hooks ---------- */
if(TEST){window.__fs={get G(){return G},get R(){return R},get S(){return S},get E(){return E},get WV(){return WV},get hero(){return hero},get state(){return state},newRun,flick,startWave,addCard,computeStats,gainXp,hurt,
  setSpeed:v=>{TSPD=v},HURTLOG,activateStorm,get OBS(){return OBS},get HAZ(){return HAZ},get LAS(){return LAS},get BUL(){return BUL},mkEnemy,addAffix,aimPath,killAll:()=>{for(const e of E)if(!e.dead)dmgEnemy(e,1e9,false,null,'test')},save,CARDS,EN,
  get view(){return{OX,OY,SC,W,H,WIDE}}}}
