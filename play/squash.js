'use strict';
/* Flickstorm "Squash on contact" (BACKLOG 21 Dec 2026 item 4; flag squash). Drawing only.
   Toys: dmgEnemy sets e.sq=1 (as before) and e.sqa, the line of the blow (from the comet, else from explode's centre sqB, else
   null: the uniform pulse of old). e.sq now decays in 0.22 s (dt*4.5, updEnemy). 'sqToy' gives drawBody the squash matrix:
   u=1-e.sq, a=A(1-u)^2 cos(2.6 pi u) (full squash on the contact frame that hit-stop holds, one small stretch near u=.38, a
   tail under .1A), scale 1-a along e.sqa and 1/(1-a) across (area kept), about the centre on the hit circle. A: crowd .18
   (r < 10: .22); Anvil, Bastion, Warden, Foundry and elites x.6; giants x.5; bosses .06 (instead of the uniform 5% swell).
   drawBody's sqPre stamps the contact shadow live and unsquashed; bars, rings and tells are drawn after the body, unsquashed.
   Kill pose: killEnemy asks 'killPose' instead of calling pop() (non-boss; the Flood claims its own kills earlier). The toy is
   drawn as its white flash sprite at full squash along the blow for max(the kill's hit-stop, 50 ms r <= 10, 70 ms, 90 ms
   elites) of real time, then pop() starts there. At most 8 (the oldest pops at once). Strobe guard: past 4 poses started in
   0.25 s, or the Soft flash setting, the toy colour lightened 40% instead of white. lowFx: 40 ms, no squash.
   Comet: onWall, bumpers and bounceOff emit 'contact' (c, the surface normal nx,ny, vn the speed into it before the
   reflection): c.cq=1, c.cn its angle, c.ck=|vn|/(.6 vmax) (0..1); updComet decays c.cq in 0.11 s. 'sqBall' gives drawComets
   the ball's matrix: squash a=.26 ck cq^2 (ghost twins x.6) along c.cn, the flight stretch weighted by 1-cq along an axis
   eased to c.face (1-exp(-30 dt)), across scale 1/(1+st); the drawn centre moves toward the surface by min(r a, 3.4 u; Titan
   4.9 u). Smash-through kills do not bounce, so they do not squash. The hero mark is drawn after the ball with 30% of the
   ball's deformation and its outline at 1.2 u (render.js MKT). While squashed the flame takes the contact squash too (only
   the squash, not the stretch), so its round front stays around the flattened ball.
   Never: a hit circle, position, hit-stop, damage, knockback or timing change; no game logic reads e.sqa, c.cq, c.cn or c.ck;
   no random draws (rule 2). v2off=squash draws exactly as master. */
const SQ_HV={brute:1,bastion:1,warden:1,nest:1},SQ_Q=[1,0,1];
/* the hit squash's size A for a toy (see above); giants: grown past 1.2x their kind's radius (elites' 1.35 aside) */
function sqA(e){if(e.boss)return .06;const d=EN[e.type],r0=(d&&d.r||e.r)*(e.elite?1.35:1),g=e.r>r0*1.2;
  return (e.r<10?.22:.18)*(g?.5:SQ_HV[e.type]||e.elite?.6:1)}
/* the area-kept squash matrix [q11,q12,q22]: 1-a along angle t, 1/(1-a) across (shared array, used at once) */
function sqQ(t,a){const c=Math.cos(t),s=Math.sin(t),s1=1-a,s2=1/s1;SQ_Q[0]=s1*c*c+s2*s*s;SQ_Q[1]=(s1-s2)*c*s;SQ_Q[2]=s1*s*s+s2*c*c;return SQ_Q}
const sqCurve=(A,sq)=>{const u=1-sq;return A*(1-u)*(1-u)*Math.cos(2.6*Math.PI*u)};
FSH.on('sqToy',e=>{if(!v2('squash')||e.sqa==null||!(e.sq>0))return 0;return sqQ(e.sqa,sqCurve(sqA(e),e.sq))});

/* ---------- the comet ---------- */
FSH.on('contact',(c,nx,ny,vn)=>{if(!v2('squash')||!c)return;c.cq=1;c.cn=Math.atan2(ny,nx);c.ck=clamp(Math.abs(vn)/(S.vmax*.6),0,1)});
let SQT=0;/* the squash clock: real seconds of drawn frames (render's rdt), for the axis easing and the kill poses */
FSH.on('sqBall',(c,st0)=>{if(!v2('squash'))return 0;
  const o=c.sqo||(c.sqo={}),dt=clamp(SQT-(o.t==null?SQT:o.t),0,.1);o.t=SQT;
  const fc=c.face||0;if(o.f==null)o.f=fc;else o.f+=angDiff(fc,o.f)*(1-Math.exp(-30*dt));
  const hq=FSH.claim('heftSq',c),cq=hq?hq.q:c.cq>0?c.cq:0,st=st0*(1-cq),a=hq?.26*(c.ck||0)*hq.a:cq>0?.26*(c.ck||0)*cq*cq*(c.ghost?.6:1):0;/* hq: the hero's weight curve (heft.js) */
  /* flight stretch M1 (along o.f) then the contact squash M2 (along c.cn): M = M2 M1 */
  const fcs=Math.cos(o.f),fsn=Math.sin(o.f),p1=1+st,p2=1/p1,A11=p1*fcs*fcs+p2*fsn*fsn,A12=(p1-p2)*fcs*fsn,A22=p1*fsn*fsn+p2*fcs*fcs;
  let B11=1,B12=0,B22=1,sh=0;const ncs=Math.cos(c.cn||0),nsn=Math.sin(c.cn||0);
  if(a!==0){const s1=1-a,s2=1/s1;B11=s1*ncs*ncs+s2*nsn*nsn;B12=(s1-s2)*ncs*nsn;B22=s1*nsn*nsn+s2*ncs*ncs;sh=Math.max(0,Math.min(c.r*a,R&&R.hero==='titan'?4.9:3.4))}
  const M11=B11*A11+B12*A12,M12=B11*A12+B12*A22,M21=B12*A11+B22*A12,M22=B12*A12+B22*A22;
  o.ba=B11;o.bb=B12;o.bd=B22;o.st=st;o.a=M11;o.b=M21;o.c=M12;o.d=M22;o.x=c.x-ncs*sh;o.y=c.y-nsn*sh;o.sq=a;
  /* the mark: 30% of the ball's deformation */
  o.ma=1+.3*(M11-1);o.mb=.3*M21;o.mc=.3*M12;o.md=1+.3*(M22-1);return o});

/* ---------- the kill pose ---------- */
const KP=[],KPT=[];/* KPT: the start times of the last poses (the strobe guard counts these, ended or not) */
FSH.on('killPose',(e,c)=>{if(!v2('squash')||!e||e.boss||!CR[e.type])return 0;
  const lf=lowFx();let ang=null;
  if(!lf){if(c&&c.x!=null)ang=Math.atan2(e.y-c.y,e.x-c.x);else if(e.sq===1&&e.sqa!=null)ang=e.sqa}
  let n=0;for(const t of KPT)if(SQT-t<.25)n++;KPT.push(SQT);if(KPT.length>8)KPT.shift();
  if(KP.length>=8){const o=KP.shift();pop(o.x,o.y,o.r)}
  KP.push({e,type:e.type,x:e.x,y:e.y,r:e.r,col:e.col,angle:ang,t0:SQT,d:lf?.04:e.elite?.09:e.r<=10?.05:.07,hs:lf,lf,tint:n>=4||!G.set.flash,A:sqA(e)});
  return 1});
function sqPoseDraw(p){const e=p.e,C=CR[p.type],r=p.r;pose(e,C);
  const x=BK*p.x+BX,y=BK*(p.y-PZ)+BY,look=hero?Math.atan2(hero.y-p.y,hero.x-p.x):0;
  if(PA){const c=Math.cos(PA)*BK,sn=Math.sin(PA)*BK;cx.setTransform(c*PX,sn*PX,-sn*PY,c*PY,x,y)}else cx.setTransform(BK*PX,0,0,BK*PY,x,y);
  const sm=p.angle!=null?sqPre(C,r,sqQ(p.angle,p.A),C.a?-(((Math.round(PA/A16)%16)+16)%16)*A16:0):0,ga=cx.globalAlpha;
  const one=m=>{if(C.a){const af=((Math.round(PA/A16)%16)+16)%16,qa=af*A16;cx.rotate(-qa);const s=spr(p.type,C,r,af+16*PF,PV,m|sm);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah);cx.rotate(qa)}
    else{const s=spr(p.type,C,r,PF,PV,m|sm);cx.drawImage(s.c,s.x,s.y,s.w,s.h,s.ox,s.oy,s.aw,s.ah)}};
  if(!C.a&&C.u)C.u(e,r,!p.tint);
  if(p.tint){one(0);cx.globalAlpha=ga*.4;one(1);cx.globalAlpha=ga}else one(1);
  if(C.l)C.l(e,look,r,!p.tint)}
FSH.on('drawAirFx',rdt=>{SQT+=rdt>0?Math.min(rdt,.1):1/60;if(!KP.length)return;
  if(!v2('squash')){KP.length=0;return}
  const m0=cx.getTransform(),ga=cx.globalAlpha;baseT();
  for(let i=0;i<KP.length;i++){const p=KP[i],el=SQT-p.t0;
    if(!p.hs){p.hs=1;p.d=Math.max(p.d,hitstop)}/* the kill's hit-stop, still to run on its first drawn frame */
    if(el>=p.d){KP.splice(i--,1);if(el<p.d+.25)pop(p.x,p.y,p.r);continue}/* its pop plays even if the pose ends under a pause or card screen (it shows when play resumes); a stale pose just goes */
    cx.globalAlpha=ga;cx.save();sqPoseDraw(p);cx.restore()}
  cx.setTransform(m0);cx.globalAlpha=ga});
/* poses never carry into another run, a reset or the home screen */
for(const n of ['newRun','reset','leave'])FSH.on(n,()=>{KP.length=0;KPT.length=0});
