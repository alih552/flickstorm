'use strict';
/* Flickstorm "Smooth Storm: the comet keeps its owner, the bolts hold still" (BACKLOG 21 Dec 2026 item 3; flag smooth).
   Drawing only. During STORM and every Super (R.stormT>0) heroCol() returns the hero's (or skin's) colour, so the ball, its deep
   band, the flick ring, wall sparks and the ally ring no longer strobe through the 8 STORMC hues 14 times a second. STORM shows
   in a layer that moves smoothly instead:
   - the three flame tongues each take a colour drifting through STORMC at 2 colours per second (u=gT*2+i*8/3), a lerp between
     neighbours quantised to 4 steps per pair (smCol: 32 colours, cached, so heroPal's cache grows 32 -> 48). The lerp is linear
     in RGB: a smoothstep at 4 steps puts .34 of a pair into one step (36 deg of hue on green -> cyan), linear stays <= 25 deg;
   - the fast ribbon's core band (widened .28r -> .45r) is 4 hard-edged colour bands ordered by trail index (smCore: head
     STORMC[0], then 2, 4, tail STORMC[6]), so the rainbow trails behind the comet and moves with it, not with time; flat
     fills, no gradient (4, not the spec's 8, for the fill count: review fix). With a fusion colour on the core, the bands go
     on the mid ribbon and the fusion core stays;
   - a halo of 8 hard-edged STORMC arcs at r+8 on INK, turning 0.3 times a second, at every speed and on lowFx (smHalo), so a
     resting or aiming comet still reads as STORM;
   - the HUD chain counter's 50+ fill and white callouts drift at 1 colour per second (smDrift: 16 steps per pair, 128 colours,
     steps of at most ~7 deg, reads as a lerp and keeps glossFill's gradient cache bounded); the rainbow skin drifts at 1 colour
     per second through smCol (heroCol, hgPal; toy.js's ball-cell cap grows 32 -> 80 so the 32 drift balls, twice with Titan's own and the hangar's, never flush the atlas).
   Zap bolts (smBolts, called by drawBolts): no random draws. Each bolt has 5 segments whose perpendicular offsets come from a
   hash of (ax, ay, bx, by), fixed for its life, with one designed swap to a second hashed zigzag at 40% of its life. Appear,
   hold, retract: the head travels source -> target in the first 20% of the life, the tail retracts toward the target in the
   last 40%; the light core (2.4 u wide, 1.2 u each side) retracts 2 frames earlier, taken as a fixed 1/30 s (2 frames at 60 Hz;
   on 120 Hz that is 4 frames, the same time). The heal link (dashed) is unchanged.
   Never: STORM or Super rules, lengths, STORMC data, any game state, any rnd() draw (heroCol makes none either way).
   v2off=smooth draws exactly as master. */
const SMC=[],SMD=[];
(()=>{for(let p=0;p<8;p++){const a=tRgb(STORMC[p]),b=tRgb(STORMC[(p+1)%8]);
  for(let q=0;q<4;q++){const t=q/4;SMC.push(tHex(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t))}
  for(let q=0;q<16;q++){const t=q/16;SMD.push(tHex(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t))}}})();
/* u in colours (STORMC index, fractional, any sign): the 4-steps-per-pair colour and the 16-steps-per-pair one */
function smCol(u){const k=Math.floor(u*4)%32;return SMC[k<0?k+32:k]}
function smDrift(u){const k=Math.floor(u*16)%128;return SMD[k<0?k+128:k]}
/* the three tongues' bands, same paths and order as master's loop (all deep, then all mid, then all core): the deep band (the
   largest) one fill per tongue in its drifting colour, the mid and core one fill each in the hero's own: 5 fills (master 3) */
const SMF=[[19,76,0],[15,58,2],[10.5,40,4]],SMP=[null,null,null];
function smFlame(fx,fy,s,f,bx,by,nT,ph,P){
  for(let i=0;i<nT;i++)SMP[i]=heroPal(smCol(gT*2+i*8/3));
  for(let k=0;k<3;k++){const B=SMF[k],fr=B[0],fl2=B[1],o=B[2];
    if(!k){for(let i=0;i<nT;i++){const T=FLT[i];cx.beginPath();flameT(fx+bx*o*s,fy+by*o*s,fr*s*T[2],f-T[0],fl2*s*T[1],.12,i*2+ph);cx.fillStyle=SMP[i].mid;cx.fill()}continue}
    cx.beginPath();for(let i=0;i<nT;i++){const T=FLT[i];flameT(fx+bx*o*s,fy+by*o*s,fr*s*T[2],f-T[0],fl2*s*T[1],.12,i*2+ph)}cx.fillStyle=k===1?P.mid:P.core;cx.fill()}}
/* the steady STORM sign at any speed: 8 hard-edged STORMC arcs on an INK ring at r+8, baked once (tSpr), stamped rotated at
   0.3 turns per second (one drawImage; lowFx too) */
const SMHR=22;
function smHalo(x,y,r){const e=2*(SMHR+5),cell=tSpr('smHalo',e,e,c=>{c.lineCap='butt';c.lineWidth=6.4;c.strokeStyle=INK;c.beginPath();c.arc(0,0,SMHR,0,TAU);c.stroke();
    c.lineWidth=3.6;for(let k=0;k<8;k++){c.beginPath();c.arc(0,0,SMHR,k*TAU/8,(k+1)*TAU/8);c.strokeStyle=STORMC[k];c.stroke()}});
  cx.save();cx.translate(x,y);cx.rotate(gT*.3*TAU);tStamp(cell,0,0,(r+8)/SMHR);cx.restore()}
/* the fast ribbon's core band as hard-edged STORMC bands along the trail (ribbon()'s widths and its alpha profile, sampled
   at each band's middle: 0 at the tail, .55 at 45%, 1 at the head) */
function smRib(tr,n,i0,i1,w0){
  for(let i=i0;i<=i1;i++){const x=tr[i*2],y=tr[i*2+1],j=Math.min(n-1,i+1),h=Math.max(0,i-1);let dx=tr[j*2]-tr[h*2],dy=tr[j*2+1]-tr[h*2+1];const d=Math.hypot(dx,dy)||1,w=w0*(i/(n-1));
    if(i===i0)cx.moveTo(x-dy/d*w,y+dx/d*w);else cx.lineTo(x-dy/d*w,y+dx/d*w)}
  for(let i=i1;i>=i0;i--){const x=tr[i*2],y=tr[i*2+1],j=Math.min(n-1,i+1),h=Math.max(0,i-1);let dx=tr[j*2]-tr[h*2],dy=tr[j*2+1]-tr[h*2+1];const d=Math.hypot(dx,dy)||1,w=w0*(i/(n-1));
    cx.lineTo(x+dy/d*w,y-dx/d*w)}
  cx.closePath()}
function smCore(tr,w0,a,lk){const n=tr.length/2;if(n<3)return;const nb=4,ga=cx.globalAlpha;
  for(let k=0;k<nb;k++){const i0=Math.round(k*(n-1)/nb),i1=Math.round((k+1)*(n-1)/nb);if(i1<=i0)continue;
    const m=(i0+i1)/2/(n-1),pr=m<.45?.55*m/.45:.55+.45*(m-.45)/.55;
    cx.beginPath();smRib(tr,n,i0,i1,w0);cx.globalAlpha=ga*a*pr;cx.fillStyle=drain(STORMC[(nb-1-k)*(8/nb)],lk);cx.fill()}
  cx.globalAlpha=ga}
/* zap bolts: the 6 vertices (12 numbers) of a bolt's zigzag, zigzag k (0 before 40% of the life, 1 after); shared array */
const SMB=new Float64Array(12);
function smHash(a,b,c,d,i){let h=Math.imul(Math.round(a*8)|0,73856093)^Math.imul(Math.round(b*8)|0,19349663)^Math.imul(Math.round(c*8)|0,83492791)^Math.imul(Math.round(d*8)|0,2654435761|0)^Math.imul(i+1,668265263);
  h=Math.imul(h^h>>>15,2246822519|0);h=Math.imul(h^h>>>13,3266489917|0);return((h^h>>>16)>>>0)/4294967296}
function smBoltPts(b,k){const dx=b.bx-b.ax,dy=b.by-b.ay,d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d,sg=smHash(b.ax,b.ay,b.bx,b.by,k*16+9)<.5?1:-1;
  SMB[0]=b.ax;SMB[1]=b.ay;SMB[10]=b.bx;SMB[11]=b.by;
  for(let i=1;i<5;i++){const f=i/5,j=(smHash(b.ax,b.ay,b.bx,b.by,k*16+i)-.5)*.16,o=(3.5+4.5*smHash(b.by,b.bx,b.ay,b.ax,k*16+i))*(i%2?sg:-sg);
    SMB[i*2]=b.ax+dx*(f+j)+nx*o;SMB[i*2+1]=b.ay+dy*(f+j)+ny*o}
  return SMB}
/* the polyline from path parameter s0 to s1 (0..1 over the 5 equal segments) */
function smSeg(P,s0,s1){if(s1<=s0)return false;const a=s0*5,z=s1*5,i0=Math.min(4,Math.floor(a)),i1=Math.min(4,Math.floor(z-1e-9)),fa=a-i0,fz=z-i1;
  cx.moveTo(P[i0*2]+(P[i0*2+2]-P[i0*2])*fa,P[i0*2+1]+(P[i0*2+3]-P[i0*2+1])*fa);
  for(let i=i0+1;i<=i1;i++)cx.lineTo(P[i*2],P[i*2+1]);
  cx.lineTo(P[i1*2]+(P[i1*2+2]-P[i1*2])*fz,P[i1*2+1]+(P[i1*2+3]-P[i1*2+1])*fz);return true}
function smBolts(){cx.lineJoin='round';cx.lineCap='round';const F2=2/60;
  for(const b of BOLT){const a=1-b.t/b.life;
    if(b.heal){cx.setLineDash([5,5]);cx.lineDashOffset=-b.t*90;cx.beginPath();cx.moveTo(b.ax,b.ay);cx.lineTo(b.bx,b.by);cx.globalAlpha=a*.5;cx.strokeStyle=INK;cx.lineWidth=4.4;cx.stroke();cx.globalAlpha=a;cx.strokeStyle='#2ee6b0';cx.lineWidth=2.4;cx.stroke();cx.setLineDash([]);continue}
    const L=b.life,P=smBoltPts(b,b.t<.4*L?0:1),hd=clamp(b.t/(.2*L),0,1),tl=clamp((b.t-.6*L)/(.4*L),0,1),tc=clamp((b.t+F2-.6*L)/(.4*L),0,1);
    cx.globalAlpha=1;cx.beginPath();if(smSeg(P,tl,hd)){cx.strokeStyle=INK;cx.lineWidth=5.5;cx.stroke()}
    cx.beginPath();if(smSeg(P,tc,hd)){cx.strokeStyle='#fff27a';cx.lineWidth=2.4;cx.stroke()}}
  cx.lineCap='butt';cx.globalAlpha=1}
