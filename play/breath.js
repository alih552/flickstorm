'use strict';
/* Flickstorm 2.0 P9 "bosses that ask for the attack": Every volley breathes in + Hard toy crouch (flag breath; PLAN-2.0 7e,
   "Additions (video study 2026-12-21)", 28s1Hv3Zqlo idea 1 and 1kFRU_xBZnE idea 4).
   Wind-ups: every routine boss volley gets a body wind-up shaped like the attack over the last BR_W s (BR_W9 at Heat 9+) of
   its existing cooldown, measured in world time at the cooldown's own drain rate (read from the cooldown's change each
   frame, so slow, freeze, DESPERATION x1.3 and OVERDRIVE's e.cdk are all counted). The volley fires exactly when it did:
     The Carrier (queen), its Mote ring (cd2): the hull swells +8% (ease-in) and lights its 8 bays one by one around the rim
       toward the angle the ring starts at (game.js draws that angle as the wind-up starts: still one rnd() per ring); the ring
       fires as the swell releases.
     Prism Warden (prism), its 5-shot fan (cd3) and The Vortex (maw), its fan (cd2): the body coils toward the comet (pulls back,
       squashes along the aim line), then snaps forward as the fan fires.
     The Vortex, PULL (cd): its arms run backwards (e.brA, read by drawMaw) before PULL starts.
     Eclipse: none (its teleport already has its 0.8 s tell, and the spiral follows the landing).
   Paid for (game.js, v2('breath'), in every mode bosses fight in): the Carrier's ring +2 orbs, both fans +8% speed, PULL +0.3 s
   (its x1.5 and its Open Moment window keep the old length: e.inhX is the tail that does not count).
   Crouch: inside the 1 s phase tell (e.wu) the hull squats to Y .93 of its height from its base (ease-in cubic), rises to 1.06
   in the tell's last 0.09 s, then settles critically damped (no second overshoot). Shadows, bars and rings are not scaled:
   drawBody applies the 'bossPose' matrix to the hull only, under squash.js's boss squash.
   Sound: one quiet rising voice brIn as a wind-up starts (droppable, far under the bt_* tells).
   The wind-up runs only on frames where its cooldown drained (in a phase tell, a stun or a freeze it holds and the pose
   eases out). Prism Warden poses its hull only (drawPrism), so its crystals and REFRACT lines draw where they collide.
   lowFx: the wind-up still shows (it is a tell): the swell and a plain lean, no bay lights and no squash.
   Never: a cooldown, tell length, damage or firing moment change from the drawing; no rnd()/rr()/Math.random here. */
const BR_W=.45,BR_W9=.32,BR_PULL=.3,BR_REL=.12,BR_SW=.08;
function brW(){return R&&(R.heat|0)>=9?BR_W9:BR_W}
/* which cooldowns wind up, per boss: [field, kind] (kind: ring, coil, arms) */
const BR_V={queen:[['cd2','ring']],prism:[['cd3','coil']],maw:[['cd2','coil'],['cd','arms']]};
/* counters for checks (breathchk): wind-ups started and volleys released, by boss+field */
const BRC={st:{},rel:{},snd:0};
const brOn=()=>typeof v2==='function'&&v2('breath');
/* per boss state e.brS = {field: {k drain rate, p progress 0..1, r release timer}} */
function brState(e){return e.brS||(e.brS={})}
FSH.on('update',wdt=>{
  if(!brOn()||!WV||!WV.boss)return;
  for(const e of E){
    if(!e.boss||e.dead||e.spawnT>0)continue;
    const V=BR_V[e.bid],S=brState(e);
    /* the crouch's settle clock: from the moment a tell ends */
    if(e.wu>0)e.brC=-1;else if(e.brC<0)e.brC=0;else if(e.brC>=0)e.brC+=wdt;
    if(!V)continue;
    const W=brW();
    for(const v of V){const f=v[0],c=e[f],o=S[f]||(S[f]={k:(e.desp?1.3:1)*(f==='cd'?e.cdk||1:1),p:0,r:0,c:c,a:1,j0:null});
      /* the wind-up only runs on frames where its cooldown really drained (not in a phase tell, a stun or a freeze) */
      const drained=wdt>0&&c<o.c&&!(e.wu>0);
      if(drained&&o.c-c<5*wdt)o.k=(o.c-c)/wdt;/* its drain rate, world seconds */
      const fired=c>o.c+.3;o.c=c;
      if(fired){if(o.p>0){o.r=BR_REL;BRC.rel[e.bid+f]=(BRC.rel[e.bid+f]|0)+1}o.p=0;o.a=1;o.j0=null;continue}
      if(o.r>0)o.r=Math.max(0,o.r-wdt);
      /* held: the pose eases out (0.12 s) and the progress waits; drained again: it eases back in (0.06 s) */
      if(!drained){if(wdt>0)o.a=Math.max(0,o.a-wdt/.12);continue}
      o.a=Math.min(1,o.a+wdt/.06);
      const left=o.k>0?c/o.k:Infinity,p=left<W?clamp(1-left/W,0,1):0;
      /* in a PULL the arms do not run: no wind-up while it pulls */
      const q=v[1]==='arms'&&e.inh>0?0:p;
      if(q>0&&!(o.p>0)){BRC.st[e.bid+f]=(BRC.st[e.bid+f]|0)+1;o.t0=wT;
        BRC.snd++;sfx('brIn',{vol:.5,pitch:v[1]==='ring'?1:v[1]==='arms'?.9:1.15})}
      o.p=q;
      /* the Carrier: the bay that lights last (nearest the ring's start angle e.brO), fixed once as the wind-up starts */
      if(v[1]==='ring'&&q>0&&o.j0==null&&e.brO!=null)o.j0=Math.round((((e.brO-e.t*.4)%TAU)+TAU)%TAU/(TAU/8))%8;
      if(v[1]==='arms'&&q>0)e.brA=(e.brA||0)-wdt*(.5+6*q*q)/* net backwards: the drum's own .5 rad/s, then up to 6 rad/s the other way */
    }
  }
});
/* ease-in for the swell and the coil */
const brE=p=>p*p;
const BR_M=[1,0,0,1,0,0];
/* the pose matrix, about the boss centre (canvas order a,b,c,d,e,f): the wind-ups, then the crouch scales it from the base */
function brPose(e){
  const S=e.brS,lf=lowFx();let a=1,b=0,c=0,d=1,tx=0,ty=0,any=false;
  if(S){const V=BR_V[e.bid]||[];
    for(const v of V){const o=S[v[0]];if(!o)continue;const p=o.p>0?o.p*o.a:0,rl=o.r>0?o.r/BR_REL:0;if(!(p>0)&&!(rl>0))continue;
      if(v[1]==='ring'){/* swell, then it releases quickly as the ring fires */
        const s=1+BR_SW*(p>0?brE(p):rl*rl);a*=s;d*=s;any=true}
      else if(v[1]==='coil'){
        const th=hero?Math.atan2(hero.y-e.y,hero.x-e.x):0,cs=Math.cos(th),sn=Math.sin(th);
        /* coil: back off the aim line by up to 9% of r, squash along it 14% and widen 7%; release: snap forward 10% and stretch */
        const k=p>0?brE(p):0,sp=p>0?0:rl*rl,off=e.r*(-.09*k+.1*sp);
        tx+=cs*off;ty+=sn*off;any=true;
        if(!lf){const sa=1-.14*k+.1*sp,sc=1+.07*k-.04*sp,m11=sa*cs*cs+sc*sn*sn,m12=(sa-sc)*cs*sn,m22=sa*sn*sn+sc*cs*cs;
          const n11=a*m11+c*m12,n12=b*m11+d*m12,n21=a*m12+c*m22,n22=b*m12+d*m22;a=n11;b=n12;c=n21;d=n22}}
    }}
  /* the crouch (drawing only): y scale about the hull's base */
  let sy=1;
  if(e.wu>0){const t=clamp(1-e.wu/BT_T,0,1),t1=1-.09;
    sy=t<t1?1-.07*Math.pow(t/t1,3):.93+.13*Math.sin((t-t1)/.09*Math.PI/2)}
  else if(e.brC>=0&&e.brC<.6){const w=24,x=e.brC;sy=1+.06*(1+w*x)*Math.exp(-w*x)}
  if(sy!==1){const base=e.r*.92,sx=1+.5*(1-sy);/* a hard toy: it bulges a little as it squats */
    a*=sx;c*=sx;b*=sy;d*=sy;ty=ty*sy+base*(1-sy);tx*=sx;any=true}
  if(!any)return 0;
  BR_M[0]=a;BR_M[1]=b;BR_M[2]=c;BR_M[3]=d;BR_M[4]=tx;BR_M[5]=ty;return BR_M}
FSH.on('bossPose',e=>brOn()?brPose(e):0);
/* the Carrier's bays light one by one toward the ring's start angle e.brO (drawn in the hull's frame, like drawQueen) */
FSH.on('bossPoseFx',(e,fl)=>{
  if(e.bid!=='queen'||!brOn()||lowFx()||fl)return;const o=e.brS&&e.brS.cd2;if(!o||!(o.p>0))return;
  const r=e.r,rot=e.t*.4,hy=-3.5,j0=o.j0==null?0:o.j0;
  /* the bay nearest the ring's start lights last; the sweep runs the long way round to it. White bays (about 9 px) with an
     INK edge and a small bright core, faded with the pose while the cooldown is held */
  const lit=Math.min(8,Math.floor(o.p*9));if(!lit||!(o.a>0))return;
  const bay=(s)=>{cx.beginPath();for(let k=0;k<lit;k++){const i=(j0+1+k)%8,a=rot+i*TAU/8,q=r*.975,x=Math.cos(a)*q,y=Math.sin(a)*q,ca=Math.cos(a)*s,sa=Math.sin(a)*s;
    cx.moveTo(x+ca-sa,y+sa+ca);cx.lineTo(x-ca-sa,y-sa+ca);cx.lineTo(x-ca+sa,y-sa-ca);cx.lineTo(x+ca+sa,y+sa-ca);cx.closePath()}};
  const ga=cx.globalAlpha;cx.save();cx.globalAlpha=ga*o.a;cx.translate(0,hy+1.5);
  bay(r*.1);cx.fillStyle='#ffffff';cx.fill();cx.strokeStyle=INK;cx.lineWidth=2;cx.stroke();
  bay(r*.042);cx.fillStyle='#ffe24a';cx.fill();cx.restore()});
for(const n of ['newRun','reset'])FSH.on(n,()=>{for(const k in BRC.st)delete BRC.st[k];for(const k in BRC.rel)delete BRC.rel[k];BRC.snd=0});
