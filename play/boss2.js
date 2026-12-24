'use strict';
/* Flickstorm 2.0 BOSS SHOW (lane B, PLAN-2.0 section 5; contract FOUNDATION-A.md).
   1. Entrances: every boss arrives as a scene inside its spawn time (1.4 s; 3.0 s the first time you meet it; Boss Rush
      always 1.4 s), with a name card on an INK ribbon from the right edge. A tap skips. INTRO[bid] holds the scenes.
   2. OVERDRIVE: a third tell at 15% health (25% for a boss later than its home slot), after DESPERATION, then one rule that
      changes the arena: The Carrier HANGAR DROP, Prism Warden REFRACT, Eclipse TOTAL, The Vortex CRUSHERS. Harder, never
      easier; every heart lost here is hitN(). Not in Boss Rush (records) and not in the Daily Rift (1.2.60 rules).
   3. The Collapse: the FX half of every boss kill. Impact frame, x0.15 slow motion for 1.2 s real time with a 1.12 zoom, five
      pops along the hull, the big blast, the boss breaking into its toy parts (they stay as rubble through the Victory Lap),
      the other enemies popping in a ring, then SMASHED!. The rules half of bossDeath (drops, relic, the clear) is untouched.
   Sim randomness goes through rnd() (seeded runs stay deterministic); drawing and FX never call rnd() (mulberry / gT only).
   Every handler is guarded: off on 1.2.60 test pages, in the Daily Rift, and (OVERDRIVE) in Boss Rush. */

const B2={pOut:-1,pB:-1,ent:[],card:null,col:null,parts:[],vic:[],vicN:0,stamp:null,odc:null,dk:0,ban:null,banRef:null,musCut:0,drops:[],crush:[],blast:null,lay:{},dkS:null,seq:1};
/* the four bosses of 1.2.60; P's Flipper Engine brings its own phases and entrance */
const B2OLD={queen:1,prism:1,eclipse:1,maw:1};
/* OVERDRIVE rules: n = the name the warning shows, d = the boss-sheet line (How to play) */
const B2OD={
  queen:{n:'HANGAR DROP',d:'Drops bricks on marked spots. A landing hurts a slow comet, and the brick stays where it lands.'},
  prism:{n:'REFRACT',d:'Its crystals spread into a laser triangle that hurts at any speed. Three fast hits break a crystal and open that side.'},
  eclipse:{n:'TOTAL',d:'The arena goes dark for 8 seconds, then light for 4. Your comet carries a light, and dangers always show.'},
  maw:{n:'CRUSHERS',d:'Crushers slide in from the walls. Caught slow between one and a wall costs hearts; a fast comet smashes them.'},
};
const B2_SLOW=1.2,B2_K=.15,B2_Z=1.12,B2_RIP=400,B2_DROP=3.5,B2_DT=.8,B2_DMAX=12,B2_TOT=[8,4],B2_CP=4;
const b2on=()=>v2r('boss');
const b2odOn=()=>v2r('boss')&&!(R&&R.rush);
/* lane W's blocks are live (wreck.js filled): W draws BLK and runs comet/orb/laser/enemy contacts. Until then (this branch on
   its own) boss2 draws its own OVERDRIVE blocks and runs a small contact pass, so HANGAR DROP and CRUSHERS work either way */
const b2W=()=>typeof BLKK!=='undefined';
const b2ease=t=>t<=0?0:t>=1?1:1-Math.pow(1-t,3);
const b2back=t=>{if(t<=0)return 0;if(t>=1)return 1;const c=1.70158,u=t-1;return 1+(c+1)*u*u*u+c*u*u};
const b2cl=t=>t<0?0:t>1?1:t;

/* ---------- sounds (FXA.def; render offline; the recorder's stub accepts them) ---------- */
sfxDef('b2od',[.8,1,0,0],(t,q,K)=>{const P=q.P,g=q.g;/* OVERDRIVE: an engine revs up through three gears and catches */
  K.tone(t,'sawtooth',55*P,.05*g,.05,.95,220*P,1,0,900);K.tone(t,'sawtooth',56*P,.04*g,.05,.95,224*P,1,0,1200);
  for(let i=0;i<3;i++){const ti=t+.12+i*.26;K.tone(ti,'square',(110+i*55)*P,.022*g,.004,.18,(220+i*90)*P,.2,0,1800);K.noise(ti,.05*g,.002,.12,'bandpass',600*P,2400*P,1.2,1)}
  K.tone(t+.92,'sine',90*P,.16*g,.003,.3,40*P,.26);K.noise(t+.92,.12*g,.002,.3,'lowpass',2400*P,200,.8,.8)});
sfxDef('b2door',[.2,1,0,2],(t,q,K)=>{const P=q.P,g=q.g;/* hangar doors: a slide, then a clunk */
  K.noise(t,.07*g,.05,.32,'bandpass',500*P,1600*P,2,1);K.tone(t+.36,'sine',120*P,.12*g,.003,.16,55*P,.14);K.noise(t+.36,.08*g,.001,.08,'lowpass',2000*P,300,.8,1)});
sfxDef('b2clack',[.03,1,.05,3],(t,q,K)=>{const P=q.P,g=q.g,o=K.rpan();/* a plastic block clicking into place */
  K.tone(t,'triangle',620*P,.05*g,.001,.05,300*P,.04,o);K.noise(t,.07*g,.0005,.03,'bandpass',2600*P,1200*P,1.4,1,o);K.tone(t,'sine',180*P,.06*g,.002,.06,90*P,.05,o)});
sfxDef('b2chime',[.05,1,0,4],(t,q,K)=>{const P=q.P,g=q.g;/* a crystal locking into orbit */
  K.bell(t,1047*P,.05*g,.45);K.bell(t,2093*P,.018*g,.3);K.shard(t+.01,3136*P,.01*g,.2)});
sfxDef('b2swell',[.5,1,0,1],(t,q,K)=>{const P=q.P,g=q.g;/* the light drains away */
  K.fmv(t,330*P,110*P,4,20*P,6*P,.035*g,.25,.7);K.tone(t,'sine',65*P,.09*g,.4,.5,45*P,.9);K.noise(t,.03*g,.5,.4,'lowpass',900*P,200*P,.9,.8)});
sfxDef('b2tick',[.03,1,.04,4],(t,q,K)=>{const P=q.P,g=q.g;/* a corona spike punching out */
  K.tone(t,'square',880*P,.022*g,.001,.04,440*P,.03,0,3000);K.noise(t,.05*g,.0005,.025,'highpass',3000,0,.7,1.2)});
sfxDef('b2swirl',[.5,1,0,0],(t,q,K)=>{const P=q.P,g=q.g;/* floor tiles spiral into the drain, then a gulp */
  K.noise(t,.07*g,.3,.8,'bandpass',300*P,1800*P,2.4,.9);K.tone(t,'sawtooth',90*P,.03*g,.4,.6,45*P,1,0,700);K.tone(t+1.05,'sine',140*P,.12*g,.003,.2,48*P,.18)});
sfxDef('b2rise',[.3,1,0,2],(t,q,K)=>{const P=q.P,g=q.g;/* a boss rising into place */
  K.tone(t,'triangle',110*P,.05*g,.25,.2,330*P,.45,0,1500);K.noise(t,.04*g,.3,.15,'bandpass',400*P,2000*P,1.6,1);K.tone(t+.46,'sine',98*P,.12*g,.003,.2,50*P,.18)});
sfxDef('b2pop',[.04,1,0,0],(t,q,K)=>{const P=q.P,g=q.g,o=K.rpan();/* a pop along the hull; the caller raises it a semitone each time */
  K.tone(t,'sine',220*P,.14*g,.002,.14,70*P,.12,o);K.noise(t,.12*g,.001,.1,'bandpass',1500*P,500*P,1,1,o);K.bell(t+.01,1320*P,.02*g,.12,o)});
sfxDef('b2boom',[.8,1,0,-1],(t,q,K)=>{const P=q.P,g=q.g,fs=[523,659,784,1047,1319];/* the Collapse: the big blast */
  K.tone(t,'sine',110*P,.3*g,.004,1.2,26*P,1);K.tone(t,'triangle',220*P,.07*g,.003,.4,55*P,.35);
  K.noise(t,.25*g,.003,1.1,'lowpass',4800*P,140,.7,.7);K.noise(t,.08*g,.002,.6,'highpass',2600,0,.7,1);
  for(let i=0;i<5;i++)K.bell(t+.2+i*.07,fs[i]*P,.026*g,i===4?.7:.2,K.rpan())});
sfxDef('b2smash',[.8,1,0,1],(t,q,K)=>{const P=q.P,g=q.g;/* SMASHED! stamps down */
  K.tone(t,'sine',150*P,.2*g,.002,.22,50*P,.2);K.noise(t,.14*g,.001,.12,'lowpass',3000*P,400,.8,1);
  K.bell(t+.04,784*P,.03*g,.5);K.bell(t+.04,988*P,.026*g,.5);K.bell(t+.04,1175*P,.03*g,.6)});
sfxDef('b2fall',[.1,1,.1,4],(t,q,K)=>{const P=q.P,g=q.g;/* a brick whistling down */
  K.tone(t,'sine',1400*P,.028*g,.05,.7,500*P,.75,0,4000)});
sfxDef('b2thud',[.05,1,.1,1],(t,q,K)=>{const P=q.P,g=q.g,o=K.rpan();/* a brick lands */
  K.tone(t,'sine',130*P,.17*g,.002,.16,48*P,.14,o);K.noise(t,.12*g,.001,.12,'lowpass',2200*P,300,.8,.9,o);K.tone(t,'triangle',420*P,.03*g,.001,.05,200*P,.04,o)});
sfxDef('b2crush',[.15,1,.05,0],(t,q,K)=>{const P=q.P,g=q.g;/* a crusher slab slams home */
  K.noise(t,.09*g,.02,.25,'bandpass',220*P,900*P,1.4,.8);K.tone(t+.2,'sine',70*P,.2*g,.003,.25,34*P,.22);K.noise(t+.2,.12*g,.001,.15,'lowpass',1600*P,200,.8,.9)});
sfxDef('b2glass',[.05,1,.05,2],(t,q,K)=>{const P=q.P,g=q.g,o=K.rpan();/* a crystal breaks */
  for(let i=0;i<5;i++)K.shard(t+i*.018,(2400+i*520)*P,.02*g,.12+i*.02,o);K.noise(t,.08*g,.001,.08,'highpass',4000,0,.7,1.2,o)});

/* ---------- OVERDRIVE as a phase row (notches on the intro bar, the run-over bar and the bar in Records follow it) ---------- */
FSH.on('phases',(l,b,sd)=>{if(!b2odOn()||b&&!B2OLD[b.id])return;l.push({at:sd>0?75:85,k:'od',n:'OVERDRIVE'})});
FSH.on('bossPhase',(e,k)=>{if(k==='od'&&b2odOn()&&!e.od&&!e.wuO)e.b2p=1});

/* the third tell: the 1.2.17 tell's look and length (1 s, a ring closes in, "!", its voice lower), but the boss keeps fighting
   through it: a 1 s freeze at 15% health would be a free window 1.2.60 never gave (harder, never easier) */
function b2odTell(e){e.b2p=0;e.wuO=1;e.odW=BT_T;R.btN=(R.btN|0)+1;if(!B2.ent.some(q=>q.spawnT>0&&!q.dead))B2.card=null;/* no half-faded name card behind the plate */
  sfx(BT_SND[e.bid]||'bt_queen',{vol:.95,pitch:.7});sfx('b2od',{vol:.85});shake(5);haptic(35);
  RING.push({x:e.x,y:e.y,r0:e.r+190,r1:e.r+6,t:0,life:BT_T,col:'#ffc21a',w:8},{x:e.x,y:e.y,r0:e.r+120,r1:e.r+6,t:-.3,life:BT_T-.3,col:'#ff3d4a',w:5});
  txt(e.x,e.y-e.r-18,'!','#ffc21a',30,BT_T);
  B2.odc={t:0,n:(B2OD[e.bid]||{}).n||''}}
/* the rule starts when the tell ends */
function b2odGo(e){e.wuO=0;e.od=1;e.odT=0;e.odGo=gT;
  sfx('bossIntro',{vol:.7,pitch:.7});flash('255,61,74',.3);shake(10);haptic(40);
  RING.push({x:e.x,y:e.y,r0:e.r,r1:e.r+150,t:0,life:.45,col:'#ffc21a',w:9});
  if(e.bid==='queen'){e.cdk=1.3;e.b2h=1.1}/* Mote launches 30% faster (updBoss reads e.cdk); the first drop soon */
  else if(e.bid==='prism'){e.crys=[];e.odc=[0,1,2].map(i=>({a:i*TAU/3,hp:3,lh:-9,br:0}));e.odr=e.r+34;e.oda=e.spin;e.odw=0}
  else if(e.bid==='maw'){if(!B2.crush.length){B2.crush=[{s:0,y:AH*.42,o:0,b:null,gone:0,f:0,v:0,ph:-1},{s:1,y:AH*.7,o:B2_CP/2,b:null,gone:0,f:0,v:0,ph:-1}];B2.cT=0}
    else for(const s of B2.crush)if(s.P&&s.P!==B2_CP||s.dl&&B2.cT<s.dl)s.sw=1}/* a REMATCH pair (rematch.js) goes to the full beat, each slab at rest */
}
/* 2.0 REMATCH (rematch.js, flag rematch): a returning boss in endless runs its rule from the entrance, e.rm = .5 (half rate, the
   second cycle) or 1 (full rate, the third cycle on), until its OVERDRIVE notch sets e.od as today. Nothing here runs while e.rm is unset */
const b2half=e=>e.rm===.5&&!e.od;
/* TOTAL: full 8 s dark / 4 s light from the start; half 8 s light first, then 4 s dark */
function b2dark(e){const m=e.odT%(B2_TOT[0]+B2_TOT[1]);return b2half(e)?m>=B2_TOT[0]:m<B2_TOT[0]}
/* REFRACT's beams: -1 none, 0..1 the warning line, 1 live. Half rate: 2 s live, 2 s off (the warning in the last 0.6 s off) */
function b2beam(e){const w=e.odw-B2_RW;if(w<0)return -1;if(w<.6)return w/.6;if(!b2half(e))return 1;const m=(w-.6)%4;return m<2?1:m>=3.4?(m-3.4)/.6:-1}
/* the rule from the entrance, without the OVERDRIVE fanfare; its drops take their spots from a seeded hash, never rnd() */
function b2rmGo(e,h){e.rm=h?.5:1;e.odT=0;e.rmM=mulberry(((R.wave|0)*7919+(h?1:2))|0);
  if(e.bid==='queen'){e.b2h=h?2.5:1.6;if(!h)e.cdk=1.3}/* full rate: Mote launches 30% faster, as at the notch */
  else if(e.bid==='prism'){e.odc=[0,1,2].map(i=>({a:i*TAU/3,hp:3,lh:-9,br:0}));e.odr=e.r+34;e.oda=e.spin+TAU/6;e.odw=0}/* the orbit shields stay (harder only) until the notch's REFRACT takes them; the triangle starts between them */
  else if(e.bid==='maw'){/* half: one side at a time (each slab every 8 s, 4 s apart); full: today's pair, the second slab's first push 2 s in */
    B2.crush=[{s:0,y:AH*.42,o:0,P:h?2*B2_CP:0,dl:0,b:null,gone:0,f:0,v:0,ph:-1},{s:1,y:AH*.7,o:h?B2_CP:B2_CP/2,P:h?2*B2_CP:0,dl:h?0:B2_CP/2,b:null,gone:0,f:0,v:0,ph:-1}];B2.cT=0}}

/* ---------- HANGAR DROP (The Carrier): 3 bricks every 3.5 s onto marked spots; a landing hurts a slow comet; the brick stays ---------- */
function b2drop(e,M){M=M||rnd;
  const sp=[];
  for(let i=0;i<3;i++){let x,y;
    if(i===0){x=hero.x+hero.vx*.35;y=hero.y+hero.vy*.35}
    else{const a=M()*TAU,d=70+M()*70;x=hero.x+Math.cos(a)*d;y=hero.y+Math.sin(a)*d}
    x=clamp(x,30,AW-30);y=clamp(y,70,AH-36);
    if(Math.hypot(x-e.x,y-e.y)<e.r+36){const a=Math.atan2(y-e.y,x-e.x);x=clamp(e.x+Math.cos(a)*(e.r+40),30,AW-30);y=clamp(e.y+Math.sin(a)*(e.r+40),70,AH-36)}
    /* crates never stack: a spot on a brick that is down, falling or in this volley moves one crate width off it (no rnd()) */
    for(let k=0;k<4;k++){const q=b2dropHit(x,y,sp);if(!q)break;const dx=x-q.x,dy=y-q.y,ax=Math.abs(dx)>=Math.abs(dy);
      const tries=ax?[[dx<0?-1:1,0],[dx<0?1:-1,0],[0,dy<0?-1:1],[0,dy<0?1:-1]]:[[0,dy<0?-1:1],[0,dy<0?1:-1],[dx<0?-1:1,0],[dx<0?1:-1,0]];
      let nx=x,ny=y;for(const t of tries){const cx2=clamp(t[0]?q.x+t[0]*B2_DGAP:x,30,AW-30),cy2=clamp(t[1]?q.y+t[1]*B2_DGAP:y,70,AH-36);nx=cx2;ny=cy2;if(!b2dropHit(cx2,cy2,sp))break}
      x=nx;y=ny}
    if(Math.hypot(x-e.x,y-e.y)<e.r+20){const a=Math.atan2(y-e.y,x-e.x);x=clamp(e.x+Math.cos(a)*(e.r+40),30,AW-30);y=clamp(e.y+Math.sin(a)*(e.r+40),70,AH-36)}
    sp.push({x,y})}
  for(let i=0;i<3;i++)B2.drops.push({x:sp[i].x,y:sp[i].y,sx:e.x,sy:e.y-e.r*.4,t:-i*.12,T:B2_DT,s:B2.seq++});
  sfx('b2fall',{vol:.6});sfx('spawn',{vol:.5,pitch:.8})}
/* the first crate (down, falling, or already picked in this volley) that a crate at x,y would overlap */
const B2_DGAP=34;
function b2dropHit(x,y,sp){const g=B2_DGAP-.5;
  for(const b of BLK)if(b.od&&b.k==='brick'&&Math.abs(b.x-x)<g&&Math.abs(b.y-y)<g)return b;
  for(const d of B2.drops)if(Math.abs(d.x-x)<g&&Math.abs(d.y-y)<g)return d;
  for(const q of sp)if(Math.abs(q.x-x)<g&&Math.abs(q.y-y)<g)return q;return null}
function b2land(d){
  const k=hero.r*.6+18;
  if(!hero.blaze&&hero.inv<=0&&Math.hypot(hero.x-d.x,hero.y-d.y)<k)hurt(hitN(),d.x,d.y,'drop');
  let n=0;for(const b of BLK)if(b.od&&b.k==='brick')n++;
  if(n>=B2_DMAX){const i=BLK.findIndex(b=>b.od&&b.k==='brick');if(i>=0){const o=BLK[i];BLK.splice(i,1);b2chips(o.x,o.y,'#ffc21a',4)}}
  blkAdd('brick',d.x,d.y,{od:1,w:26,h:26,hp:1,b2:1});
  RING.push({x:d.x,y:d.y,r0:8,r1:30,t:0,life:.25,col:'#ffe08a',w:4});
  shake(3);sfx('b2thud',{vol:.8})}

/* ---------- REFRACT (Prism Warden): the crystals leave orbit to a triangle at r 150 turning 40 deg/s, joined by laser beams ---------- */
const B2_RR=150,B2_RW=.6,B2_BW=10;
/* a crystal's place: on the triangle round the boss, held inside the field so every side can always be reached and broken */
function b2crys(e,i){const k=e.odc[i],a=e.oda+k.a;return{x:clamp(e.x+Math.cos(a)*e.odr,20,AW-20),y:clamp(e.y+Math.sin(a)*e.odr,20,AH-20),k}}
function b2refract(e,wdt){
  e.oda+=(b2half(e)?.349:.698)*wdt;e.odr=Math.min(B2_RR,e.odr+wdt*(B2_RR-e.r-34)/.6);e.odw+=wdt;
  for(const k of e.odc)if(k.hp<=0){k.br-=wdt;if(k.br<=0){k.hp=3;k.lh=gT;const p=b2crys(e,e.odc.indexOf(k));RING.push({x:p.x,y:p.y,r0:30,r1:12,t:0,life:.3,col:'#dfe3ff',w:4});sfx('b2chime',{vol:.5,pitch:.8})}}
  /* comets bounce off the crystals; a fast hit chips one (3 to break it, then it grows back after 8 s) */
  for(const c of COM){if(c.dead)continue;
    for(let i=0;i<3;i++){const p=b2crys(e,i);if(p.k.hp<=0)continue;const dx=c.x-p.x,dy=c.y-p.y,rs=c.r+15;
      if(dx*dx+dy*dy<rs*rs){const dd=Math.hypot(dx,dy)||1,nx=dx/dd,ny=dy/dd;bounceOff(c,p.x,p.y,nx,ny,15,.92);
        if(c.blaze&&gT-p.k.lh>.12){p.k.lh=gT;p.k.hp--;
          if(p.k.hp<=0){p.k.br=8;sfx('b2glass',{vol:.9});shake(5);RING.push({x:p.x,y:p.y,r0:8,r1:46,t:0,life:.3,col:'#dfe3ff',w:6});b2chips(p.x,p.y,'#dfe3ff',6);txt(p.x,p.y-24,'OPEN','#dfe3ff',13,.7)}
          else{sfx('shield',{vol:.5,pitch:1+.15*(3-p.k.hp)});RING.push({x:p.x,y:p.y,r0:10,r1:26,t:0,life:.18,col:'#dfe3ff',w:3})}}}}}
  /* beams join each pair of whole crystals and hurt at any speed, after a short warning once the triangle has spread */
  if(b2beam(e)<1||hero.inv>0)return;
  for(let i=0;i<3;i++){const a=b2crys(e,i),b=b2crys(e,(i+1)%3);if(a.k.hp<=0||b.k.hp<=0)continue;
    if(segDist(hero.x,hero.y,a.x,a.y,b.x,b.y)<B2_BW/2+hero.r*.45){hurt(hitN(),(a.x+b.x)/2,(a.y+b.y)/2,'laser');break}}
}

/* ---------- CRUSHERS (The Vortex): two basalt slabs ride rails in from the walls and back, period 4 s ---------- */
const B2_SW=30,B2_SH=58;
function b2face(c){/* how far the slab's leading face has come in from its own wall, by the time in the cycle */
  const L=AW-4;if(c<.8)return 0;if(c<1.7){const u=(c-.8)/.9;return L*u*u}if(c<2.2)return L;if(c<3.4){const u=(c-2.2)/1.2;return L*(1-u*u*(3-2*u))}return 0}
function b2crush(wdt){
  B2.cT=(B2.cT||0)+wdt;
  for(const s of B2.crush){
    if(s.dl&&B2.cT<s.dl&&!s.sw)continue;
    let c=(B2.cT+s.o)%(s.P||B2_CP);
    if(s.sw&&(c>=3.4||s.dl&&B2.cT<s.dl)){/* REMATCH -> full beat at rest: 2 s after the other slab when it already beats full, else now */
      const q=B2.crush.find(t=>t!==s&&!t.sw&&!t.P&&!(t.dl&&B2.cT<t.dl)),tc=q?((B2.cT+q.o)%B2_CP+2)%B2_CP:3.4;
      if(!q||tc>=3.4&&tc<3.7){s.sw=0;s.P=0;s.dl=0;s.o=((tc-B2.cT)%B2_CP+B2_CP)%B2_CP;c=tc}else if(s.dl&&B2.cT<s.dl)continue}
    const ph=c<.8?0:c<1.7?1:c<2.2?2:c<3.4?3:4,f0=s.f;
    if(ph===0&&s.ph!==0){s.gone=0;s.hit=0}/* a smashed slab comes back for the next push */
    if(ph===1&&s.ph===0)sfx('b2crush',{vol:.55,pitch:1.3});
    if(ph===2&&s.ph===1&&!s.gone){sfx('b2crush',{vol:.8});shake(5)}
    s.ph=ph;s.f=b2face(c);s.v=wdt>0?(s.f-f0)/wdt:0;
    const dir=s.s?-1:1,face=s.s?AW-s.f:s.f,x0=s.s?face:face-B2_SW,x1=x0+B2_SW,y0=s.y-B2_SH/2,y1=s.y+B2_SH/2;
    if(s.gone){if(s.b){const i=BLK.indexOf(s.b);if(i>=0)BLK.splice(i,1);s.b=null}continue}
    if(s.b&&BLK.indexOf(s.b)<0){s.b=null;s.gone=1;continue}/* W broke it */
    if(!s.b)s.b=blkAdd('slab',(x0+x1)/2,s.y,{od:1,rail:1,w:B2_SW,h:B2_SH,hp:1,b2:1});
    s.b.x=(x0+x1)/2;s.b.y=s.y;
    if(s.f<=0)continue;
    const th=S.vmax*S.blazeFrac;
    for(const cm of COM){if(cm.dead)continue;
      const qx=clamp(cm.x,x0,x1),qy=clamp(cm.y,y0,y1),dx=cm.x-qx,dy=cm.y-qy;if(dx*dx+dy*dy>=cm.r*cm.r)continue;
      /* carried by this slab in the last few frames: the carry is position only, so riding the face never makes a comet fast,
         and a carried comet smashes its slab only when it is launched back into the face (moving against the push) */
      const car=cm.b2c===s&&B2.cT-cm.b2cT>=0&&B2.cT-cm.b2cT<.1;
      if(cm.blaze&&(!car||cm.vx*dir<0)){/* a fast comet smashes the slab */
        s.gone=1;cm.b2c=null;cm.vx*=.9;cm.vy*=.9;sfx('b2crush',{vol:.7,pitch:1.5});sfx('explode',{size:.5,vol:.5});shake(6);b2chips((x0+x1)/2,s.y,'#7d5a52',7);
        RING.push({x:(x0+x1)/2,y:s.y,r0:12,r1:56,t:0,life:.3,col:'#ffb347',w:6});break}
      if(cm.ghost)continue;
      if(s.v*dir>0&&(cm.x-(x0+x1)/2)*dir>0){/* in front of the moving face: carried along; against the far wall it is pinned */
        cm.b2c=s;cm.b2cT=B2.cT;cm.x=face+dir*(cm.r+.5);
        if(!cm.blaze){/* the face outruns a slow comet's own speed: its velocity stays under the blaze line (no free launch) */
          const k=th*.9;if(cm.vx*dir<Math.min(s.v*dir,k))cm.vx=dir*Math.min(s.v*dir,k);const sp=Math.hypot(cm.vx,cm.vy);if(sp>k){cm.vx*=k/sp;cm.vy*=k/sp}}
        if(dir>0?cm.x>AW-cm.r-1:cm.x<cm.r+1){
          if(cm===hero&&!s.hit){s.hit=1;hurt(hitN(),cm.x,cm.y,'crush');sfx('b2crush',{vol:.9,pitch:.8});shake(9)}
          /* squeezed out of the lane with the vertical push only */
          cm.y=cm.y<s.y?y0-cm.r-2:y1+cm.r+2;cm.vx=0;cm.vy=(cm.y<s.y?-1:1)*220;cm.x=clamp(cm.x,cm.r,AW-cm.r);cm.b2c=null}}
      else{/* a slow comet against a still slab: pushed out and reflected, like a wall */
        const d=Math.hypot(dx,dy);let nx,ny;if(d>.01){nx=dx/d;ny=dy/d}else{const l=cm.x-x0,r=x1-cm.x,t=cm.y-y0,b=y1-cm.y,m=Math.min(l,r,t,b);nx=m===l?-1:m===r?1:0;ny=m===t?-1:m===b?1:0}
        cm.x=qx+nx*(cm.r+.5);cm.y=qy+ny*(cm.r+.5);const vn=cm.vx*nx+cm.vy*ny;if(vn<0){cm.vx-=2*vn*nx*.85;cm.vy-=2*vn*ny*.85}}}
    if(!b2W())for(const e of E){if(e.dead||e.boss||e.spawnT>0||e.air)continue;/* W's blkPush does this once wreck.js is live */
      if(e.y+e.r<y0||e.y-e.r>y1)continue;const qx=clamp(e.x,x0,x1);if(Math.abs(e.x-qx)<e.r){e.x=s.s?Math.min(e.x,x0-e.r):Math.max(e.x,x1+e.r);e.x=clamp(e.x,e.r,AW-e.r)}}
  }
}
function b2odClear(){for(const s of B2.crush)if(s.b){const i=BLK.indexOf(s.b);if(i>=0)BLK.splice(i,1)}B2.crush.length=0}

/* the fallback contact pass for boss2's own blocks while wreck.js is a stub: a fast comet breaks a brick, a slow one bounces */
function b2blkFall(){
  for(let i=BLK.length-1;i>=0;i--){const b=BLK[i];if(!b.b2||b.rail)continue;const h=b.w/2;
    for(const c of COM){if(c.dead)continue;const qx=clamp(c.x,b.x-h,b.x+h),qy=clamp(c.y,b.y-h,b.y+h),dx=c.x-qx,dy=c.y-qy;if(dx*dx+dy*dy>=c.r*c.r)continue;
      if(c.blaze){BLK.splice(i,1);b2chips(b.x,b.y,'#ffc21a',5);sfx('b2clack',{vol:.8,pitch:.7});c.vx*=.94;c.vy*=.94;break}
      if(c.ghost)continue;const d=Math.hypot(dx,dy)||1,nx=d>.01?dx/d:0,ny=d>.01?dy/d:-1;c.x=qx+nx*(c.r+.5);c.y=qy+ny*(c.r+.5);const vn=c.vx*nx+c.vy*ny;if(vn<0){c.vx-=2*vn*nx*.85;c.vy-=2*vn*ny*.85}}}}

/* ---------- toy parts and chips (FX only: never touch the sim, never rnd()) ---------- */
function b2poly(pts){return c=>{c.beginPath();for(let i=0;i<pts.length;i++){const p=pts[i];i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])}c.closePath()}}
function b2wedge(ri,ro,hw){/* an arc block along +x, centred on its middle */const P=[],m=(ri+ro)/2;
  for(let i=0;i<=4;i++){const a=-hw+i*hw/2;P.push([Math.cos(a)*ro-m,Math.sin(a)*ro])}for(let i=4;i>=0;i--){const a=-hw+i*hw/2;P.push([Math.cos(a)*ri-m,Math.sin(a)*ri])}return P}
function b2ngon(R,n,r0){const P=[];for(let i=0;i<n;i++){const a=(r0||0)+i*TAU/n;P.push([Math.cos(a)*R,Math.sin(a)*R])}return P}
const B2PC={queen:{col:'#a674ff',dark:'#7b3fd0',side:'#4a1f8c'},hub:{col:'#9b5cff',dark:'#6a2bd0',side:'#3a1280'},
  qhull:{col:'#b86bff',dark:'#8a4ad0',side:'#5a2a9c'},facet:{col:'#eef0ff',dark:'#c9cfff',side:'#6f74b8'},crys:{col:'#f4f2ff',dark:'#a9b0e6',side:'#7f86c8'},
  spike:{col:'#ffb03a',dark:'#ff7a1a',side:'#a8380e'},ehull:{col:'#ff5d8f',dark:'#d8406e',side:'#9c1e4a'},moon:{col:'#3a1a3a',dark:'#2a0f2a',side:'#14061f'},
  arm:{col:'#7a1a14',dark:'#5a0f0c',side:'#2a0606'},mhull:{col:'#ff4a3c',dark:'#d8352a',side:'#8c1a14'}};
function b2part(P,e,M,pts,pal,lx,ly,a,o){const d=Math.hypot(lx,ly)||1,ux=lx/d,uy=ly/d,sp=160+M()*160;
  P.push(Object.assign({pts,pal,x:e.x+lx,y:e.y+ly,z:6,vx:ux*sp+(M()-.5)*60,vy:uy*sp+(M()-.5)*60,vz:260+M()*200,a,va:(M()<.5?-1:1)*(3+M()*4),g:0,rs:0,sz:pts?Math.max(10,Math.hypot(pts[0][0],pts[0][1])):10},o||{}))}
function b2parts(e){const r=e.r,P=[],M=mulberry(((e.x*7+e.y*13)|0)+(R.wave|0)*101+B2.seq++),t=e.t||0;
  const hull=(pal,R0,n)=>{for(let i=0;i<n;i++){const a=.4+i*TAU/n;b2part(P,e,M,b2wedge(R0*.2,R0,TAU/n/2-.08),pal,Math.cos(a)*R0*.55,Math.sin(a)*R0*.55,a)}};
  if(e.bid==='queen'){const rot=t*.4;for(let i=0;i<8;i++){const a=rot+i*TAU/8;b2part(P,e,M,b2wedge(r*.8,r*1.06,.275),B2PC.queen,Math.cos(a)*r*.93,Math.sin(a)*r*.93,a)}
    b2part(P,e,M,b2ngon(r*.42,6,-t*.3),B2PC.hub,0,-1,0,{vx:0,vy:-30,vz:520});hull(B2PC.qhull,r*.84,3)}
  else if(e.bid==='prism'){const rot=t*.6;for(let i=0;i<6;i++){const a0=rot+i*TAU/6,a1=a0+TAU/6,m=(a0+a1)/2,cxp=(Math.cos(a0)+Math.cos(a1))*r/3,cyp=(Math.sin(a0)+Math.sin(a1))*r/3;
      b2part(P,e,M,[[-cxp,-cyp],[Math.cos(a0)*r-cxp,Math.sin(a0)*r-cyp],[Math.cos(a1)*r-cxp,Math.sin(a1)*r-cyp]],B2PC.facet,cxp,cyp,0)}
    const cs=e.odc?e.odc.map((k,i)=>k.hp>0?b2crys(e,i):null).filter(Boolean).map(p=>[p.x-e.x,p.y-e.y]):(e.crys||[]).map(k=>{const a=e.spin+k.a;return[Math.cos(a)*(r+34),Math.sin(a)*(r+34)]});
    for(const q of cs)b2part(P,e,M,[[18,0],[0,11],[-18,0],[0,-11]],B2PC.crys,q[0],q[1],Math.atan2(q[1],q[0]))}
  else if(e.bid==='eclipse'){for(let i=0;i<12;i++){const a=t+i*TAU/12;b2part(P,e,M,[[-.2*r,-.17*r],[.2*r,0],[-.2*r,.17*r]],B2PC.spike,Math.cos(a)*r*1.15,Math.sin(a)*r*1.15,a)}
    hull(B2PC.ehull,r,3);
    const mv=(hero.x<e.x?1:-1)*280;b2part(P,e,M,null,B2PC.moon,.42*r,-.3*r,0,{moon:.8*r,vx:mv,vy:60,vz:200,va:0,sz:.8*r})}
  else{const s=t*.5,R0=r*.9;for(let i=0;i<5;i++){const a=s+i*TAU/5;
      b2part(P,e,M,[[R0*.55,0],[R0*.25,R0*.3],[-R0*.3,R0*.12],[-R0*.05,-.05*R0],[R0*.3,-R0*.22]],B2PC.arm,Math.cos(a+.6)*R0*.5,Math.sin(a+.6)*R0*.5,a)}
    hull(B2PC.mhull,r,4)}
  return P}
function b2updParts(dt){
  if(B2.pOut>=0){B2.pOut+=dt;if(B2.pOut>.75){B2.parts.length=0;B2.pOut=-1}}
  for(const p of B2.parts){if(p.rs)continue;const s=p.sz||10;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.va*dt;
    if(!p.g){p.vz-=900*dt;p.z+=p.vz*dt;if(p.z<=0){p.z=0;if(p.vz<-90){p.vz=-p.vz*.35;p.vx*=.7;p.vy*=.7;if(p.moon&&!p.th){p.th=1;sfx('b2thud',{vol:.5,pitch:.6})}}else{p.vz=0;p.g=1}}}
    else{const k=Math.exp(-(p.moon?.45:4)*dt);p.vx*=k;p.vy*=k;p.va*=Math.exp(-3*dt);if(p.moon)p.va=p.vx/(p.moon||1)}
    if(p.x<s){p.x=s;p.vx=Math.abs(p.vx)*.8;if(p.moon){sfx('b2clack',{pitch:.5,vol:.6});shake(2)}}else if(p.x>AW-s){p.x=AW-s;p.vx=-Math.abs(p.vx)*.8;if(p.moon){sfx('b2clack',{pitch:.5,vol:.6});shake(2)}}
    if(p.y<s){p.y=s;p.vy=Math.abs(p.vy)*.8}else if(p.y>AH-s){p.y=AH-s;p.vy=-Math.abs(p.vy)*.8}
    if(p.g&&Math.abs(p.vx)+Math.abs(p.vy)<6){p.rs=1;p.vx=p.vy=0}}
  for(let i=B2.chips.length-1;i>=0;i--){const q=B2.chips[i];q.t+=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vz-=900*dt;q.z+=q.vz*dt;if(q.z<0){q.z=0;q.vz=-q.vz*.3;q.vx*=.6;q.vy*=.6}if(q.t>1.1)B2.chips.splice(i,1)}
}
B2.chips=[];
/* small toy chips (FX): a hashed fan, so no rnd() */
function b2chips(x,y,col,n){const M=mulberry(((x*31+y*17)|0)+B2.seq++);for(let i=0;i<n;i++){if(B2.chips.length>40)B2.chips.shift();const a=M()*TAU,s=60+M()*140;B2.chips.push({x,y,z:4,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz:120+M()*160,t:0,col,s:3+M()*3,a:M()*TAU})}}

/* ---------- entrances ---------- */
/* each scene: floor(e,p,ib) under everything that stands, draw(e,p,ib) the boss itself (it replaces the spawn portal), top(e,p,ib)
   over the walls, snd(e,tt,ib) its sounds. p = 0..1 through the spawn time, tt = seconds into it */
function b2rise(e,s,dy,al){const sh=Math.max(0,Math.min(1,s));shadowAt(cx,e.x+.1*e.r,e.y+.62*e.r+3.5,1.15*e.r*sh,.5*e.r*sh,.42*sh);b2bossAt(e,e.x,e.y+(dy||0),Math.max(.05,s),al)}
function b2bossAt(e,x,y,s,al,tt){const ga=cx.globalAlpha,t0=e.t;if(tt!=null)e.t=tt;cx.save();cx.translate(x,y);if(s!==1)cx.scale(s,s);cx.globalAlpha=ga*(al==null?1:al);cx.setLineDash([]);
  cx.lineJoin='round';cx.lineWidth=4;cx.strokeStyle=INK;cx.fillStyle=e.col;try{drawBoss(e,Math.atan2(hero.y-y,hero.x-x))}finally{cx.restore();cx.globalAlpha=ga;e.t=t0}}
const B2CRK=(()=>{const M=mulberry(4711),L=[];for(let i=0;i<6;i++){const a=i*TAU/6+.3,P=[[Math.cos(a)*14,Math.sin(a)*14]];let r=14;
    while(r<112){r+=14+M()*10;const j=(M()-.5)*.35;P.push([Math.cos(a+j)*r,Math.sin(a+j)*r])}L.push(P)}return L})();
INTRO._={draw(e,p){b2rise(e,.2+.8*b2back(b2cl((p-.15)/.6)))},snd(e,tt,ib){if(b2at(ib,0,0))sfx('b2rise',{vol:.7})}};
INTRO.queen={
  top(e,p,ib){const D=ib.dur,tt=p*D,o=tt<.25*D?b2ease(tt/(.25*D)):tt<.7*D?1:1-b2ease((tt-.7*D)/(.15*D)),ww=wallW();if(ww<2||o<=0)return;
    /* one striped shutter slides aside from the hangar mouth (a single panel: two equal doors across a gap would be a pair) */
    const hw=68,y0=-ww-1,h=ww+1,x=e.x-hw/2+o*(hw-4);cx.save();cx.setLineDash([]);cx.lineJoin='round';
    cx.fillStyle=INK;cx.fillRect(e.x-hw/2,y0,hw,h);
    cx.fillStyle='#7d88a6';cx.fillRect(x,y0,hw,h);
    cx.save();cx.beginPath();cx.rect(x,y0,hw,h);cx.clip();cx.beginPath();for(let k=-2;k<11;k++){const sx=x+k*9;cx.moveTo(sx,y0+h);cx.lineTo(sx+4.5,y0+h);cx.lineTo(sx+4.5+h,y0);cx.lineTo(sx+h,y0)}cx.fillStyle='#ffc21a';cx.fill();cx.restore();
    cx.strokeStyle=INK;cx.lineWidth=1.6;cx.strokeRect(x,y0,hw,h);
    cx.restore()},
  draw(e,p,ib){const D=ib.dur,tt=p*D,g=b2ease(b2cl((tt-.12*D)/(.5*D))),y=lerp(-e.r*1.3,e.y,g),f0=.5*D;
    e.ibq=Math.max(0,Math.min(8,(tt-f0)/.08));
    shadowAt(cx,e.x+.1*e.r,y+.62*e.r+3.5+(e.y-y)*.15,1.15*e.r*(.4+.6*g),.5*e.r*(.4+.6*g),.42*g);
    b2bossAt(e,e.x,y,1,1,tt*.9);e.ibq=null},
  snd(e,tt,ib){const D=ib.dur;if(b2at(ib,0,0))sfx('b2door',{vol:.8});if(b2at(ib,1,.12*D))sfx('b2rise',{vol:.6,pitch:.8});
    for(let i=0;i<8;i++)if(b2at(ib,2+i,.5*D+i*.08))sfx('b2clack',{vol:.75,pitch:.9+i*.06});if(b2at(ib,10,.7*D))sfx('b2door',{vol:.55,pitch:.8})}};
INTRO.prism={
  floor(e,p,ib){const D=ib.dur,tt=p*D,k=b2ease(b2cl(tt/(.3*D))),a=p>.85?(1-p)/.15:1;if(k<=0)return;
    cx.save();cx.translate(e.x,e.y);cx.globalAlpha=a;cx.lineJoin=cx.lineCap='round';cx.setLineDash([]);cx.beginPath();
    for(const L of B2CRK){const n=Math.max(1,Math.round(L.length*k));for(let i=0;i<n;i++){const q=L[i];i?cx.lineTo(q[0],q[1]):cx.moveTo(q[0],q[1])}}
    const hr=46*k;for(let i=0;i<=6;i++){const a2=.3+i*TAU/6;i?cx.lineTo(Math.cos(a2)*hr,Math.sin(a2)*hr):cx.moveTo(Math.cos(a2)*hr,Math.sin(a2)*hr)}
    cx.strokeStyle=INK;cx.lineWidth=3;cx.stroke();cx.strokeStyle='rgba(201,207,255,.8)';cx.lineWidth=1.2;cx.stroke();cx.restore()},
  draw(e,p,ib){const D=ib.dur,tt=p*D,s=.2+.8*b2back(b2cl((tt-.2*D)/(.45*D)));e.ibc=[];b2rise(e,s,-(1-s)*10);e.ibc=null;
    const C=[[14,14],[AW-14,14],[AW-14,AH-14]];
    for(let j=0;j<e.crys.length&&j<3;j++){const tA=(.6+.12*j)*D,fl=.35*D,k=b2ease(b2cl((tt-(tA-fl))/fl));if(tt<tA-fl)continue;
      const a=e.spin+e.crys[j].a,tx=e.x+Math.cos(a)*(e.r+34),ty=e.y+Math.sin(a)*(e.r+34),x=lerp(C[j][0],tx,k),y=lerp(C[j][1],ty,k)-Math.sin(Math.PI*k)*40,ca=Math.cos(a+k*6),sa=Math.sin(a+k*6);
      shadowAt(cx,x,y+16+Math.sin(Math.PI*k)*40,12,5,.3);
      cx.save();cx.setLineDash([]);gemFacets([[x+ca*18,y+sa*18],[x-sa*11,y+ca*11],[x-ca*18,y-sa*18],[x+sa*11,y-ca*11]],x,y,['#a9b0e6','#dfe3ff','#f4f2ff'],'#7f86c8',2.4,2,false);cx.restore()}},
  snd(e,tt,ib){const D=ib.dur;if(b2at(ib,0,0))sfx('b2glass',{vol:.5,pitch:.6});if(b2at(ib,1,.2*D))sfx('b2rise',{vol:.6,pitch:1.2});
    for(let j=0;j<3;j++)if(b2at(ib,2+j,(.6+.12*j)*D))sfx('b2chime',{vol:.8,pitch:[1,1.26,1.5][j]})}};
INTRO.eclipse={
  dim(e,p){return p<.15?.7*b2ease(p/.15):p<.85?.7:.7*(1-b2ease((p-.85)/.15))},
  draw(e,p,ib){const D=ib.dur,tt=p*D;e.ibm=1-b2ease(b2cl((tt-.1*D)/(.35*D)));e.ibs=Math.max(0,Math.min(12,(tt-.45*D)/.06));
    b2rise(e,1,0,b2cl(p/.08));e.ibm=e.ibs=null},
  snd(e,tt,ib){const D=ib.dur;if(b2at(ib,0,0))sfx('b2swell',{vol:.8});for(let i=0;i<12;i++)if(b2at(ib,1+i,.45*D+i*.06))sfx('b2tick',{vol:.6,pitch:1+i*.05});if(b2at(ib,13,.85*D))sfx('b2rise',{vol:.5,pitch:1.3})}};
INTRO.maw={
  floor(e,p,ib){const D=ib.dur,tt=p*D,S=Math.min(1.2,.6*D),t0=.05*D,lo=lowFx(),n=lo?12:24,F=FLOOR[Math.max(0,R.biome|0)%FLOOR.length]||FLOOR[0],M=mulberry(977);
    let hole=0;cx.save();cx.setLineDash([]);cx.lineJoin='round';
    const T=[];for(let i=0;i<24;i++){const a=M()*TAU,r=48+M()*92,s=11+M()*7;if(i>=n)continue;T.push([a,r,s,i])}
    for(const [a,r,s,i] of T){const k=b2cl((tt-t0-i*S*.012)/(S*.7));hole+=k/T.length;if(k>=1)continue;
      const rr2=r*(1-Math.pow(k,1.4)),aa=a+k*3.6,x=e.x+Math.cos(aa)*rr2,y=e.y+Math.sin(aa)*rr2,z=Math.sin(Math.PI*k)*22,sc=1-.55*k;
      if(k>0)shadowAt(cx,x,y+2,s*.6*sc,s*.3*sc,.3);
      const w=s*sc;cx.fillStyle=INK;cx.fillRect(x-w/2-1.2,y-z-w/2-1.2,w+2.4,w+2.4+(k>0?3:0));cx.fillStyle=i%2?F.b||'#78d24c':F.a||'#86dc56';cx.fillRect(x-w/2,y-z-w/2,w,w);
      if(k>0){cx.fillStyle='rgba(28,20,51,.3)';cx.fillRect(x-w/2,y-z+w/2,w,2.2)}}
    const hr=e.r*.62*b2cl(hole*1.3)*(p>.5?1-b2cl((p-.5)/.4):1);
    if(hr>1){/* the drain: an INK pit with three turning swirl strokes (a whirlpool, no rings, no glint) */
      cx.beginPath();cx.arc(e.x,e.y+1.5,hr+2,0,TAU);cx.fillStyle='rgba(28,20,51,.35)';cx.fill();cx.beginPath();cx.arc(e.x,e.y,hr,0,TAU);cx.fillStyle=INK;cx.fill();
      if(hr>8){cx.beginPath();const w=gT*4;for(let i=0;i<3;i++){const a=w+i*TAU/3;cx.moveTo(e.x+Math.cos(a)*hr*.88,e.y+Math.sin(a)*hr*.88);cx.quadraticCurveTo(e.x+Math.cos(a+.9)*hr*.6,e.y+Math.sin(a+.9)*hr*.6,e.x+Math.cos(a+1.9)*hr*.18,e.y+Math.sin(a+1.9)*hr*.18)}
        cx.lineCap='round';cx.strokeStyle='#6a3fb0';cx.lineWidth=Math.max(1.2,hr*.09);cx.stroke()}}
    cx.restore()},
  draw(e,p,ib){const D=ib.dur,tt=p*D;if(tt<.5*D)return;b2rise(e,.2+.8*b2back(b2cl((tt-.5*D)/(.4*D))),0,b2cl((tt-.5*D)/(.08*D)))},
  snd(e,tt,ib){const D=ib.dur;if(b2at(ib,0,0))sfx('b2swirl',{vol:.8});if(b2at(ib,1,.5*D))sfx('b2rise',{vol:.7,pitch:.7})}};
/* once-per-scene cue i at tt seconds */
function b2at(ib,i,t){if(ib.cue&1<<i||ib.tt<t)return false;ib.cue|=1<<i;return true}

FSH.on('bossSpawn',(e,w,first)=>{if(!b2on())return;
  const dur=R.rush?1.4:first?3:1.4;e.spawnT=dur;e.ib={dur,first,p:0,tt:0,cue:0};
  if(!B2.ent.length){const tw=hr(10)&&w===30&&!R.endless&&!R.rush;
    B2.card={t:0,out:0,w,col:e.col,txt:T(e.name).toUpperCase(),sub:tw?T('TWIN FINALE · WAVE 30'):T('WAVE {0} BOSS',w)}}
  else if(B2.card){B2.card.txt=T(e.name).toUpperCase()+' + '+B2.card.txt}
  B2.ent.push(e)});
/* the rubble stays through the Victory Lap only on the land it fell on; when the next wave opens on another floor (or is not a
   lap) the parts hop and shrink away in a quick stagger instead of lying on a floor they never fell on */
FSH.on('waveStart',w=>{if(!b2on())return;B2.banRef=B2.ent.length?banner:null;
  if(B2.parts.length&&B2.pOut<0&&(!(WV&&WV.lap)||R.biome!==B2.pB)){B2.pOut=0;B2.parts.forEach((p,i)=>{p.dl=(i%14)*.025;p.rs=0;p.g=1;p.vx*=.2;p.vy*=.2})}});
/* a tap skips an entrance (to the last quarter second, where the boss is in place); the Collapse has no skip: the next aim
   touch after a kill must not cut its slow motion */
function b2skip(){if(state!=='play')return;for(const e of B2.ent)if(e.spawnT>.25)e.spawnT=.25}
addEventListener('pointerdown',b2skip,true);
addEventListener('keydown',ev=>{if(ev.key==='Enter')b2skip()},true);

/* ---------- the Collapse (bossDeath's FX half; the rules half is untouched) ---------- */
FSH.on('bossFx',(e,twin)=>{if(!b2on())return 0;
  const quick=!!R.rush,half=twin===1,c={e,x:e.x,y:e.y,t:0,q:quick,h:half,slow:quick?.3:half?.6:B2_SLOW,pop:0,bl:quick?0:half?.3:.6,blown:0,end:quick?1:half?1.2:2.6};
  if(B2.col)b2colEnd();
  B2.col=c;collapsing=1;e.flash=1;if(!B2.ent.some(q=>q.spawnT>0&&!q.dead))B2.card=null;/* no half-faded name card over the Collapse */
  if(!half)ifrGo(e.x,e.y);
  if(!half){B2.vic=[];for(const o of E)if(!o.dead&&!o.boss)B2.vic.push({e:o,d:Math.hypot(o.x-e.x,o.y-e.y)});B2.vic.sort((a,b)=>a.d-b.d);B2.vicN=0}
  if((e.od||e.rm)&&(e.bid==='maw'||e.bid==='queen')){/* its arena rule goes with it: the bricks crumble, the crushers sink */
    const mw=e.bid==='maw';for(let i=BLK.length-1;i>=0;i--){const b=BLK[i];if(b.b2&&!!b.rail===mw){BLK.splice(i,1);b2chips(b.x,b.y,mw?'#7d5a52':'#ffc21a',3)}}
    if(mw)B2.crush.length=0;else B2.drops.length=0}
  sfx('b2pop',{vol:.9});haptic(30);
  return 1});
function b2blast(c){c.blown=1;const e=c.e,big=!c.h;
  B2.blast={x:c.x,y:c.y,t0:c.t,r:big?120:80};
  shake(big?26:16);flash('255,255,255',big?.75:.4);haptic(big?70:40);sfx('b2boom',{vol:big?1:.7});
  if(!c.q){if(B2.pOut>=0){B2.parts.length=0;B2.pOut=-1}B2.parts.push(...b2parts(e));B2.pB=R.biome;e.gone=1}
  if(big&&!c.q&&G.set.music>0&&window.FXA&&FXA.setVolumes){FXA.setVolumes(G.set.sfx?1:0,0);B2.musCut=1}/* the music cuts on this frame */
  if(!c.h)B2.stamp={t:-(c.q?.02:.15),life:c.q?1.8:2.4,sub:''};
  RING.push({x:c.x,y:c.y,r0:e.r*.4,r1:e.r*3.2,t:0,life:.5,col:'#ffffff',w:9},{x:c.x,y:c.y,r0:e.r*.4,r1:e.r*2.2,t:-.08,life:.45,col:e.col,w:7})}
function b2colEnd(){const c=B2.col;if(!c)return;if(!c.blown)b2blast(c);B2.col=null;collapsing=0;zoomReq=null;
  for(const v of B2.vic)if(!v.p){v.p=1;if(v.e.spawnT<=0)pop(v.e.x,v.e.y,v.e.r)}B2.vic=[]}
function b2updCol(rdt){const c=B2.col;if(!c)return;c.t+=rdt;const e=c.e;
  if(!c.q){const n=5,st=c.h?.06:.12;while(c.pop<n&&c.t>=c.pop*st){const a=(c.pop*2.4+.5),r=e.r*.75;pop(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r,c.h?12:18);sfx('b2pop',{vol:.8,pitch:Math.pow(2,c.pop/12)});shake(c.h?3:5);c.pop++}}
  if(!c.blown&&c.t>=c.bl)b2blast(c);
  /* the ripple: every enemy the kill took pops in a ring moving out at 400 u/s, at most 12 a frame, each a note on the kill ladder */
  if(c.blown&&B2.vic.length){const rad=(c.t-c.bl)*(c.q?1600:B2_RIP);let k=0;
    for(const v of B2.vic){if(v.p)continue;if(v.d>rad||k>=12)break;v.p=1;k++;if(v.e.spawnT<=0){pop(v.e.x,v.e.y,v.e.r);sfx('kill',{combo:++B2.vicN,vol:.6})}}}
  if(!c.h&&banner&&banner.txt===T('BOSS DOWN')){c.sub=banner.sub||'';banner=null}/* SMASHED! is the boss-down banner: it takes its gold line */
  if(B2.stamp&&c.sub)B2.stamp.sub=c.sub;
  const sl=c.slow;
  if(c.t>=sl&&collapsing)collapsing=0;
  if(!c.q){const z=c.t<.3?b2ease(c.t/.3):c.t<sl-.3?1:Math.max(0,1-(c.t-(sl-.3))/.3);zoomReq=z>0?{x:c.x,y:c.y,z:1+(B2_Z-1)*z}:null}
  if(B2.musCut&&c.t>1.6){B2.musCut=0;applyVol()}
  if(c.t>=c.end&&!B2.vic.some(v=>!v.p)){B2.col=null;zoomReq=null;collapsing=0;B2.vic=[]}}
FSH.on('timeK',()=>{const c=B2.col;if(!c||collapsing===0)return 1;const sl=c.slow;return c.t>sl-.15?lerp(B2_K,1,b2cl((c.t-(sl-.15))/.15)):B2_K});
/* held picks (level-up, chest) also wait until SMASHED! has landed and held (0.6 s before its fade), so the card sheet never
   covers the kill's stamp; the wave clear itself is not held ('flow' below) */
FSH.on('hold',()=>B2.col&&collapsing||B2.stamp&&B2.stamp.t<B2.stamp.life-.6?1:0);
FSH.on('flow',()=>B2.col&&collapsing?1:0);

/* ---------- the frame: scenes, OVERDRIVE rules, the Collapse, parts ---------- */
FSH.on('update',(wdt,rdt,dt)=>{if(!b2on())return;
  /* entrances (the name card is the boss's banner while it arrives: the classic one is kept aside, and shown after only if it
     carries the best-on-this-boss bar) */
  if(B2.ent.length&&banner&&banner===B2.banRef){B2.ban=banner;banner=null}
  for(let i=B2.ent.length-1;i>=0;i--){const e=B2.ent[i],ib=e.ib;
    if(!ib||e.dead||e.spawnT<=0){if(e.ib)e.ib=null;B2.ent.splice(i,1);continue}
    ib.p=b2cl(1-e.spawnT/ib.dur);ib.tt=ib.p*ib.dur;const I=INTRO[e.bid]||INTRO._;if(I.snd)I.snd(e,ib.tt,ib)}
  if(!B2.ent.length&&B2.ban){if(B2.ban.bpb>0&&!banner){banner=B2.ban;banner.t=0}B2.ban=null;B2.banRef=null}
  if(B2.card){B2.card.t+=rdt;if(!B2.ent.length)B2.card.out+=rdt;if(B2.card.out>.4)B2.card=null}
  /* OVERDRIVE */
  let dark=false,odb=false;
  for(const e of E){if(!e.boss||e.dead)continue;
    if(e.desp)e.b2d=(e.b2d||0)+wdt;
    if(e.b2p&&!e.od&&!e.wuO&&e.desp&&!(e.wu>0)&&e.b2d>=1&&e.spawnT<=0)b2odTell(e);
    if(e.wuO){e.odW-=wdt;if(e.odW<=0)b2odGo(e)}
    if(!e.od&&!e.rm)continue;odb=true;e.odT+=wdt;
    if(e.bid==='queen'&&!(e.wu>0)){e.b2h-=wdt*(e.slk||1);if(e.b2h<=0){e.b2h=b2half(e)?2*B2_DROP:B2_DROP;b2drop(e,e.od?rnd:e.rmM)}}
    else if(e.bid==='prism'&&e.odc)b2refract(e,wdt);
    else if(e.bid==='eclipse'&&b2dark(e))dark=true}
  for(let i=B2.drops.length-1;i>=0;i--){const d=B2.drops[i];d.t+=wdt;if(d.t>=d.T){B2.drops.splice(i,1);b2land(d)}}
  if(B2.crush.length){if(E.some(e=>e.boss&&!e.dead&&(e.od||e.rm)&&e.bid==='maw'))b2crush(wdt);else b2odClear()}
  if(!odb&&B2.drops.length)B2.drops.length=0;
  if(BLK.length&&!b2W())b2blkFall();
  const dk0=B2.dk;B2.dk=dark?Math.min(1,B2.dk+rdt/.35):Math.max(0,B2.dk-rdt/.35);
  if(dark&&dk0===0)sfx('b2swell',{vol:.6,pitch:.8});
  if(B2.odc){B2.odc.t+=rdt;if(B2.odc.t>1.9)B2.odc=null}
  b2updCol(rdt);
  if(B2.stamp){B2.stamp.t+=rdt;if(B2.stamp.t>B2.stamp.life)B2.stamp=null}
  if(B2.parts.length||B2.chips.length)b2updParts(wdt)});

FSH.on('reset',()=>{B2.ent.length=0;B2.card=null;B2.col=null;B2.parts.length=0;B2.pOut=-1;B2.vic=[];B2.stamp=null;B2.odc=null;B2.dk=0;B2.ban=null;B2.banRef=null;B2.drops.length=0;B2.crush.length=0;B2.blast=null;B2.chips.length=0;
  if(B2.musCut){B2.musCut=0;try{applyVol()}catch(x){}}});
/* Ia: leaving to the title in the Collapse's music cut (0.6-1.6 s) brings the music back there (the title has no update step) */
FSH.on('leave',()=>{if(B2.musCut){B2.musCut=0;try{applyVol()}catch(x){}}});FSH.on('runEnd',()=>{if(B2.musCut){B2.musCut=0;try{applyVol()}catch(x){}}});

/* ---------- drawing ---------- */
/* TOTAL's dark: one baked 512 px radial sprite (clear to 150 u, INK at its rim) round the comet and 4 fills round it */
const B2_SPOT=200;
function b2spot(){if(B2.dkS)return B2.dkS;const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),q=g.createRadialGradient(256,256,0,256,256,256);
  q.addColorStop(0,'rgba(28,20,51,0)');q.addColorStop(150/B2_SPOT,'rgba(28,20,51,0)');q.addColorStop(.9,'rgba(28,20,51,.85)');q.addColorStop(1,'rgba(28,20,51,1)');g.fillStyle=q;g.fillRect(0,0,512,512);return B2.dkS=c}
function b2darkFill(){const a=.6*B2.dk;if(a<=0)return;const x=hero.x,y=hero.y,R2=B2_SPOT,x0=x-R2,y0=y-R2,x1=x+R2,y1=y+R2;
  cx.save();cx.globalAlpha=a;cx.drawImage(b2spot(),x0,y0,2*R2,2*R2);cx.fillStyle=INK;
  cx.fillRect(-20,-20,AW+40,y0+20);cx.fillRect(-20,y1,AW+40,AH+20-y1);cx.fillRect(-20,y0-.5,x0+20,y1-y0+1);cx.fillRect(x1,y0-.5,AW+20-x1,y1-y0+1);cx.restore()}
/* boss2's own threats on the floor (drop marks, crusher rails): under the dark when it is light, above it when it is dark */
function b2threats(){
  for(const s of B2.crush){if(s.dl&&(B2.cT||0)<s.dl)continue;const c=((B2.cT||0)+s.o)%(s.P||B2_CP),y0=s.y-B2_SH/2,y1=s.y+B2_SH/2;
    cx.save();cx.setLineDash([]);cx.globalAlpha=.55;cx.fillStyle='rgba(28,20,51,.16)';cx.fillRect(0,y0,AW,B2_SH);
    cx.globalAlpha=1;cx.fillStyle=INK;cx.fillRect(0,y0-.6,AW,1.6);cx.fillRect(0,y1-1,AW,1.6);
    if(c<.8){const p=c/.8,bl=.5+.5*Math.sin(gT*TAU*5);cx.setLineDash([10,8]);cx.lineDashOffset=(s.s?1:-1)*gT*60;cx.beginPath();cx.moveTo(0,s.y);cx.lineTo(AW,s.y);
      cx.globalAlpha=.6;cx.strokeStyle=INK;cx.lineWidth=5.4+2*p;cx.stroke();cx.globalAlpha=.55+.45*bl;cx.strokeStyle=REDC;cx.lineWidth=3+2*p;cx.stroke();cx.setLineDash([])}
    cx.restore()}
  for(const d of B2.drops){if(d.t<0)continue;const p=b2cl(d.t/d.T);teleWash(d.x,d.y,22);tele(cx,d.x,d.y,22,p)}}
function b2brickCell(){return tSpr('b2brick',40,44,c=>{toyBody(c,q=>{rrectC(q,-13,-13,26,26,4)},{r:13,col:'#ffc21a',hi:'#fff27a',side:'#b77015',d:6,lw:2.4});
  c.save();c.translate(0,-3);rrectC(c,-13,-13,26,26,4);c.clip();c.beginPath();for(const o of[-16,-4,8]){c.moveTo(o-6,13);c.lineTo(o,13);c.lineTo(o+26,-13);c.lineTo(o+20,-13)}c.fillStyle='rgba(28,20,51,.85)';c.fill();c.restore()})}
function b2slabCell(s){return tSpr('b2slab'+s,B2_SW+16,B2_SH+18,c=>{toyBody(c,q=>{rrectC(q,-B2_SW/2,-B2_SH/2,B2_SW,B2_SH,5)},{r:B2_SW/2,col:'#7d5a52',hi:'#a8847a',side:'#4a2e2a',d:6,lw:2.4,spec:false});
  c.save();c.translate(0,-3);const fx=s?-B2_SW/2:B2_SW/2-9;c.beginPath();c.rect(fx,-B2_SH/2,9,B2_SH);c.clip();c.fillStyle='#ffc21a';c.fillRect(fx,-B2_SH/2,9,B2_SH);c.beginPath();
  for(let k=-2;k<8;k++){const y=-B2_SH/2+k*12;c.moveTo(fx,y);c.lineTo(fx+9,y-7);c.lineTo(fx+9,y-1);c.lineTo(fx,y+6)}c.fillStyle=INK;c.fill();c.restore();
  c.save();c.translate(0,-3);rrectC(c,-B2_SW/2,-B2_SH/2,B2_SW,B2_SH,5);c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();c.restore()})}
function b2drawBlocks(){/* only while wreck.js is a stub: boss2's own bricks and slabs */
  for(const b of BLK){if(!b.b2)continue;if(b.rail){const s=B2.crush.find(q=>q.b===b);tStamp(b2slabCell(s?s.s:0),b.x,b.y+3)}else{shadowAt(cx,b.x+1.5,b.y+12,15,5,.38);tStamp(b2brickCell(),b.x,b.y+3)}}}
function b2drawParts(air){const lo=lowFx();
  for(const p of B2.parts){if(air!==(p.z>1))continue;const s=p.sz||10,k=Math.max(.3,1-p.z/160);
    /* going away (a new land): a small hop, then it shrinks to nothing */
    let sc=1,hz=0;if(B2.pOut>=0){const u=b2cl((B2.pOut-(p.dl||0))/.32);if(u>=1)continue;sc=1-u*u;hz=Math.sin(Math.min(1,u*1.6)*Math.PI)*10}
    shadowAt(cx,p.x+1,p.y+s*.55,s*1.05*k*sc,s*.45*k*sc,.38*k);
    cx.save();cx.translate(p.x,p.y-p.z-hz);if(sc<1)cx.scale(sc,sc);cx.setLineDash([]);
    if(p.moon){const r=p.moon;cx.beginPath();cx.arc(0,3,r+1.2,0,TAU);cx.fillStyle=INK;cx.fill();cx.beginPath();cx.arc(0,0,r,0,TAU);cx.fillStyle=p.pal.dark;cx.fill();
      cx.save();cx.clip();cx.beginPath();cx.arc(-2,-2.4,r,0,TAU);cx.fillStyle=p.pal.col;cx.fill();cx.restore();cx.beginPath();cx.arc(0,0,r,0,TAU);cx.strokeStyle=INK;cx.lineWidth=2.4;cx.stroke()}
    else toyFlat(cx,b2poly(p.pts),{col:p.pal.col,dark:p.pal.dark,side:p.pal.side,lw:2.4,drop:lo?0:3,rot:p.a});
    cx.restore()}
  if(air)for(const q of B2.chips){cx.save();cx.translate(q.x,q.y-q.z);cx.rotate(q.a+q.t*6);cx.fillStyle=INK;cx.fillRect(-q.s/2-1.2,-q.s/2-1.2,q.s+2.4,q.s+2.4);cx.fillStyle=q.col;cx.fillRect(-q.s/2,-q.s/2,q.s,q.s);cx.restore()}}
FSH.on('drawFloorFx',()=>{if(!b2on())return;
  for(const e of B2.ent){const I=INTRO[e.bid];if(I&&I.floor&&e.ib)I.floor(e,e.ib.p,e.ib)}
  if(!b2W())b2drawBlocks();
  if(B2.dk<=0)b2threats();
  if(B2.parts.length)b2drawParts(false)});
FSH.on('drawAirFx',()=>{if(!b2on())return;if(B2.parts.length||B2.chips.length)b2drawParts(true)});
FSH.on('drawOverFx',()=>{if(!b2on())return;
  for(const d of B2.drops){if(d.t<0)continue;const p=b2cl(d.t/d.T),x=lerp(d.sx,d.x,p),gy=lerp(d.sy,d.y,p),z=Math.sin(Math.PI*Math.min(1,p*1.1))*110*(1-p*.35)+(1-p)*20,s=.8+.35*Math.sin(Math.PI*p);
    shadowAt(cx,x,gy+8,12*s,5*s,.3+.3*p);cx.save();cx.translate(x,gy-z);cx.scale(s,s);tStamp(b2brickCell(),0,3);cx.restore()}
  const b=B2.blast;if(b){const t=B2.col?B2.col.t-b.t0:9,p=t/.45;if(p>=1){if(!B2.col)B2.blast=null}else if(p>=0){const k=p<.35?b2back(p/.35):1-(p-.35)/.65*.4,R0=b.r*k,ri=R0*.62;
    cx.save();cx.setLineDash([]);cx.globalAlpha=p>.7?(1-p)/.3:1;cx.translate(b.x,b.y);cx.rotate(.2);star(0,3,16,R0,ri);cx.fillStyle=INK;cx.fill();star(0,0,16,R0,ri);cx.lineJoin='round';cx.lineWidth=5;cx.strokeStyle=INK;cx.stroke();
    cx.save();cx.scale(R0,R0);cx.fillStyle=tGrad('b2star',c=>{const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#ffffff');g.addColorStop(.45,'#fff6a0');g.addColorStop(1,'#ffc21a');return g});cx.fill();cx.restore();
    if(!lowFx()){star(0,0,16,R0*.5,R0*.3);cx.fillStyle='#ffffff';cx.fill()}cx.restore()}}});
function b2drawLayer(rdt){/* after 'enemies': bosses arriving, the dying boss until its blast, and the ripple's waiting victims */
  if(!b2on())return;
  let dim=0;for(const e of B2.ent){const I=INTRO[e.bid];if(I&&I.dim&&e.ib)dim=Math.max(dim,I.dim(e,e.ib.p))}
  if(dim>0){cx.save();cx.globalAlpha=dim;cx.fillStyle=INK;cx.fillRect(-20,-20,AW+40,AH+40);cx.restore()}
  for(const e of B2.ent){if(!e.ib)continue;const I=INTRO[e.bid]||INTRO._;I.draw(e,e.ib.p,e.ib)}
  for(const e of E)if(e.wuO&&e.boss&&!e.dead){const p=1-Math.max(0,e.odW)/BT_T,s=Math.sin(gT*26);cx.save();cx.setLineDash([]);cx.beginPath();cx.arc(e.x,e.y,e.r+10+5*s,0,TAU);
    cx.globalAlpha=.6*(.55+.45*s);cx.strokeStyle=INK;cx.lineWidth=7+4*p;cx.stroke();cx.globalAlpha=.55+.45*s;cx.strokeStyle='#ffc21a';cx.lineWidth=4+4*p;cx.stroke();cx.restore()}
  const c=B2.col;
  if(B2.vic.length){baseT();for(const v of B2.vic){if(v.p||v.e.spawnT>0)continue;const q=c?(c.t-c.bl)*(c.q?1600:B2_RIP):0;v.e.flash=q>v.d-60?1:0;drawBody(v.e)}cx.setTransform(BK,0,0,BK,BX,BY);cx.globalAlpha=1}
  if(c&&!c.blown){const e=c.e,j=Math.sin(gT*90)*2.2,s=1+.05*Math.sin(c.t*40);e.flash=Math.sin(c.t*60)>0?1:0;b2bossAt(e,c.x+j,c.y,s);e.flash=0}}
function b2darkLayer(rdt){if(!b2on()||B2.dk<=0)return;/* TOTAL: the crowd under the dark, the dark, then every threat above it (each drawn once) */
  drawEnemies(e=>!e.boss);b2darkFill();const L=B2.lay;if(L.haz)L.haz(rdt);if(L.ground)L.ground(rdt);if(L.lasers)L.lasers(rdt);b2threats()}
(function(){const ix=id=>WORLD_LAYERS.findIndex(l=>l[0]===id);
  for(const id of['haz','ground','lasers']){const i=ix(id);if(i<0)continue;const f=WORLD_LAYERS[i][1];B2.lay[id]=f;WORLD_LAYERS[i]=[id,rdt=>{if(B2.dk>0&&b2on())return;f(rdt)}]}
  const i=ix('enemies');if(i<0)return;const f=WORLD_LAYERS[i][1];
  WORLD_LAYERS[i]=['enemies',rdt=>{if(B2.dk>0&&b2on())drawEnemies(e=>e.boss&&!e.ib);else if(B2.ent.length)drawEnemies(e=>!e.ib);else f(rdt)}];
  WORLD_LAYERS.splice(i,0,['dark',b2darkLayer]);
  WORLD_LAYERS.splice(ix('enemies')+1,0,['bossShow',b2drawLayer])})();

/* OVERDRIVE look: a turning caution band under the hull (render.js draw functions call this while e.od) */
function b2Ring(e,r,hy){const r0=r*1.12,r1=r*1.3,ro=gT*1.3;cx.save();cx.setLineDash([]);cx.translate(0,(hy||0)+2);
  cx.beginPath();cx.arc(0,0,r1,0,TAU);cx.arc(0,0,r0,0,TAU,true);cx.fillStyle=INK;cx.save();cx.translate(0,3);cx.fill();cx.restore();cx.fillStyle='#ffc21a';cx.fill();
  cx.save();cx.clip();cx.beginPath();const n=14;for(let i=0;i<n;i++){const a=ro+i*TAU/n,b=a+TAU/n/2;cx.moveTo(Math.cos(a)*r0*.9,Math.sin(a)*r0*.9);cx.lineTo(Math.cos(a+.18)*r1*1.1,Math.sin(a+.18)*r1*1.1);cx.lineTo(Math.cos(b+.18)*r1*1.1,Math.sin(b+.18)*r1*1.1);cx.lineTo(Math.cos(b)*r0*.9,Math.sin(b)*r0*.9);cx.closePath()}
  cx.fillStyle=INK;cx.fill();cx.restore();
  cx.beginPath();cx.arc(0,0,r1,0,TAU);cx.moveTo(r0,0);cx.arc(0,0,r0,0,TAU,true);cx.strokeStyle=INK;cx.lineWidth=2;cx.stroke();cx.restore()}
/* the Eclipse's entrance: the bare sun disc (baked once), the moon sliding in from the right (live, clipped to the hull) */
function b2Sun(e,r,d,fl){const P=BPAL.eclipse,s=2*(r+6)+d,hy=-d/2,mx=(.42+1.9*e.ibm)*r;
  tStamp(tSpr('b2sun'+r+(fl?1:0),s,s,c=>toyBody(c,q=>{q.beginPath();q.arc(0,0,r,0,TAU)},{r,col:P.col,hi:P.hi,side:P.side,d,lw:3.4,fl})),0,0);
  cx.save();cx.setLineDash([]);cx.beginPath();cx.arc(0,hy,r,0,TAU);cx.clip();cx.beginPath();cx.arc(mx,hy-.3*r,.8*r,0,TAU);cx.fillStyle=fl?'#ffffff':'#2a0f2a';cx.fill();cx.strokeStyle=INK;cx.lineWidth=2.4;cx.stroke();cx.restore();
  cx.beginPath();cx.arc(0,hy,r,0,TAU);cx.strokeStyle=INK;cx.lineWidth=3.4;cx.stroke()}
/* REFRACT inside drawPrism (local frame of the boss): beams between whole crystals, then the crystals where the rule put them */
function b2Refract(e,fl){const B=[],bm=b2beam(e),w=bm>=1;
  for(let i=0;i<3;i++)B.push(b2crys(e,i));
  cx.save();cx.setLineDash([]);cx.lineCap='round';
  if(bm>=0){for(let i=0;i<3;i++){const a=B[i],b=B[(i+1)%3];if(a.k.hp<=0||b.k.hp<=0)continue;cx.beginPath();cx.moveTo(a.x-e.x,a.y-e.y);cx.lineTo(b.x-e.x,b.y-e.y);
    if(!w){const p=bm;cx.setLineDash([10,8]);cx.lineDashOffset=-gT*40;cx.globalAlpha=.6;cx.strokeStyle=INK;cx.lineWidth=4.4+2*p;cx.stroke();cx.globalAlpha=.35+.5*p;cx.strokeStyle=REDC;cx.lineWidth=2+2*p;cx.stroke();cx.setLineDash([]);cx.globalAlpha=1}
    else{cx.strokeStyle=INK;cx.lineWidth=B2_BW*1.5+6;cx.stroke();cx.strokeStyle=REDC;cx.lineWidth=B2_BW*1.5;cx.stroke();cx.strokeStyle='#fff3ee';cx.lineWidth=B2_BW*.45;cx.stroke()}}}
  cx.restore();
  for(const p of B){const x=p.x-e.x,y=p.y-e.y;if(p.k.hp<=0){cx.save();cx.setLineDash([3,5]);cx.beginPath();cx.arc(x,y,12,0,TAU);cx.globalAlpha=.6;cx.strokeStyle=INK;cx.lineWidth=2.4;cx.stroke();cx.globalAlpha=1;cx.strokeStyle='#dfe3ff';cx.lineWidth=1.2;cx.stroke();cx.restore();continue}
    const a=Math.atan2(y,x)+gT*.8,ca=Math.cos(a),sa=Math.sin(a),dk=p.k.hp===3?'#a9b0e6':p.k.hp===2?'#ff9ab0':'#ff5a7a';
    gemFacets([[x+ca*18,y+sa*18],[x-sa*11,y+ca*11],[x-ca*18,y-sa*18],[x+sa*11,y-ca*11]],x,y,[dk,'#dfe3ff','#f4f2ff'],'#7f86c8',2.4,2,fl||gT-p.k.lh<.08)}}

/* the name card: an INK ribbon from the right edge, the boss's name up to 34 px (fitText) and WAVE {0} BOSS under it */
function b2drawCard(){const c=B2.card;if(!c)return;const ti=b2ease(b2cl(c.t/.28)),to=b2cl(c.out/.4),x0=lerp(AW+30,28,ti)-to*30,y=AH*.58,a=1-to;if(a<=0)return;
  /* Ia: a name that fitText puts on two lines (Twin Finale "A + B", long names in pt/es/ru) makes the ribbon taller, so the sub line never sits on the title */
  /* 2.0q voice: an epithet (c.ep, voice.js) is its own line between the name and the sub line; the ribbon grows by 22 */
  const m2=fitText(cx,c.txt,0,0,AW-62,34,FT,{draw:false}),ex=m2.lines.length>1?m2.lh:0,ep=c.ep?22:0,h=70+ex+ep;
  cx.save();cx.setLineDash([]);cx.globalAlpha=a;cx.lineJoin='round';
  const path=()=>{cx.beginPath();cx.moveTo(x0,y-h/2);cx.lineTo(AW+40,y-h/2);cx.lineTo(AW+40,y+h/2);cx.lineTo(x0,y+h/2);cx.lineTo(x0+16,y);cx.closePath()};
  cx.save();cx.translate(0,4);path();cx.fillStyle='rgba(28,20,51,.45)';cx.fill();cx.restore();
  path();cx.fillStyle=INK;cx.fill();
  const col=/^#[0-9a-f]{6}$/i.test(c.col)?c.col:'#ff5d8f';cx.save();path();cx.clip();cx.fillStyle=col;cx.fillRect(x0,y-h/2,AW+60,6);cx.fillRect(x0,y+h/2-6,AW+60,6);cx.fillStyle='rgba(255,255,255,.08)';cx.fillRect(x0,y-h/2+6,AW+60,22);cx.restore();
  const mid=(x0+16+AW)/2,mw=AW-x0-34;cx.textAlign='center';cx.textBaseline='middle';cx.letterSpacing='0px';
  fitText(cx,c.txt,mid,y-9-ep/2,mw,34,FT,{col:'#ffffff',b:6,oy:2.5});
  if(ep)fitText(cx,c.ep,mid,y+11+ex/2-ep/2+3,mw,17,FT,{col:'#fff3c4',b:4,oy:1.5});
  cx.font='400 13px '+FT;cx.letterSpacing='1.5px';const sy=y+20+ex/2+ep/2,sw=cx.measureText(c.sub).width;
  if(c.rm){/* 2.0 REMATCH (rematch.js): WAVE {0} BOSS · REMATCH, the word in gold; REMATCH alone when both do not fit */
    const dw=cx.measureText(' · ').width,rw=cx.measureText(c.rm).width;
    if(sw+dw+rw<=mw){const x0s=mid-(sw+dw+rw)/2;gtext(c.sub,x0s+sw/2,sy,toneH(col,.35),3.4,1);gtext(' · ',x0s+sw+dw/2,sy,toneH(col,.35),3.4,1);gtext(c.rm,x0s+sw+dw+rw/2,sy,'#ffc21a',3.4,1)}
    else if(rw<=mw)gtext(c.rm,mid,sy,'#ffc21a',3.4,1)}
  else if(sw<=mw)gtext(c.sub,mid,sy,toneH(col,.35),3.4,1);cx.letterSpacing='0px';cx.restore()}
/* the OVERDRIVE warning: a red plate with caution-tape edges, OVERDRIVE (fitText) and the rule's name */
function b2drawOdc(){const o=B2.odc;if(!o)return;const t=o.t,a=t>1.55?Math.max(0,1-(t-1.55)/.35):1,sc=t<.15?1.5-.5*b2ease(t/.15):1,y=AH*.58;if(a<=0)return;
  cx.save();cx.setLineDash([]);cx.globalAlpha=a;cx.translate(AW/2+(t<.4?Math.sin(t*80)*3*(1-t/.4):0),y);cx.scale(sc,sc);cx.textAlign='center';cx.textBaseline='middle';cx.letterSpacing='1px';
  const m=fitText(cx,T('OVERDRIVE'),0,0,AW-70,38,FT,{draw:false});cx.font='400 '+m.px+'px '+FT;const tw=Math.min(AW-24,Math.max(...m.lines.map(l=>cx.measureText(l).width))+70),h=64;
  cx.lineJoin='round';cx.fillStyle=INK;rrect(-tw/2,-h/2+4,tw,h,10);cx.fill();rrect(-tw/2,-h/2,tw,h,10);cx.fillStyle=REDC;cx.fill();
  cx.save();rrect(-tw/2,-h/2,tw,h,10);cx.clip();for(const yy of[-h/2,h/2-9]){cx.fillStyle='#ffc21a';cx.fillRect(-tw/2,yy,tw,9);cx.beginPath();for(let k=-1;k<tw/12+2;k++){const x=-tw/2+k*12-(gT*30%12);cx.moveTo(x,yy+9);cx.lineTo(x+6,yy+9);cx.lineTo(x+15,yy);cx.lineTo(x+9,yy)}cx.fillStyle=INK;cx.fill()}cx.restore();
  rrect(-tw/2,-h/2,tw,h,10);cx.strokeStyle=INK;cx.lineWidth=3;cx.stroke();
  fitText(cx,T('OVERDRIVE'),0,1,AW-70,38,FT,{col:'#fff27a',b:7,oy:2.5});
  if(o.n){cx.font='400 15px '+FT;cx.letterSpacing='1.5px';gtext(T(o.n),0,h/2+17,'#ffffff',4,1.5)}cx.letterSpacing='0px';cx.restore()}
/* SMASHED!: a stamp on a gold ribbon plate, 56 px through fitText, scaling in from 1.6 in 0.12 s; the boss-down gold line under it */
function b2drawStamp(){const s=B2.stamp;if(!s||s.t<0)return;const t=s.t,a=t>s.life-.35?Math.max(0,(s.life-t)/.35):1,sc=t<.12?1.6-.6*(t/.12):t<.24?1-.05*Math.sin((t-.12)/.12*Math.PI):1;
  cx.save();cx.setLineDash([]);cx.globalAlpha=a;cx.translate(AW/2,AH*.34);cx.rotate(-.06);cx.scale(sc,sc);cx.textAlign='center';cx.textBaseline='middle';cx.letterSpacing='0px';
  const m=fitText(cx,T('SMASHED!'),0,0,AW-130,56,FT,{draw:false});cx.font='400 '+m.px+'px '+FT;const tw=Math.min(AW-20,Math.max(...m.lines.map(l=>cx.measureText(l).width))+64),h=m.lines.length*m.lh+26;
  if(!lowFx()){cx.save();cx.rotate(gT*.6);cx.beginPath();for(let i=0;i<12;i++){const a2=i*TAU/12;cx.moveTo(Math.cos(a2-.08)*40,Math.sin(a2-.08)*40);cx.lineTo(Math.cos(a2)*(tw*.62),Math.sin(a2)*(tw*.62));cx.lineTo(Math.cos(a2+.08)*40,Math.sin(a2+.08)*40)}cx.fillStyle='rgba(255,242,122,.55)';cx.fill();cx.restore()}
  cx.save();cx.translate(0,5);ribbonPath(tw,h,14);cx.fillStyle=INK;cx.fill();cx.restore();
  ribbonPath(tw,h,14);cx.fillStyle=tGrad('b2plate',c=>{const g=c.createLinearGradient(0,-40,0,40);g.addColorStop(0,'#ffe066');g.addColorStop(.5,'#ffc21a');g.addColorStop(1,'#ff9e0a');return g});cx.fill();
  cx.save();cx.clip();cx.fillStyle='rgba(255,255,255,.25)';cx.fillRect(-tw/2,-h/2,tw,h*.38);cx.restore();cx.strokeStyle=INK;cx.lineWidth=3;cx.lineJoin='round';cx.stroke();
  fitText(cx,T('SMASHED!'),0,2,AW-130,56,FT,{col:'#ffffff',b:9,oy:4});
  if(s.sub){cx.font='400 14.5px '+FT;cx.letterSpacing='.4px';gtext(s.sub,0,h/2+20,'#ffffff',4,1.5);cx.letterSpacing='0px'}cx.restore()}
/* while a boss is in OVERDRIVE its bar fill carries moving caution stripes */
function b2drawBar(){const b=WV&&WV.boss0;if(!b||b.dead||!b.od||b.spawnT>0)return;const w=AW-60,fw=Math.max(12,(w+2)*clamp(b.hp/b.maxHp,0,1));
  cx.save();cx.setLineDash([]);rrect(29,11,fw,12,6);cx.clip();cx.beginPath();for(let k=-1;k<fw/10+2;k++){const x=29+k*10-(gT*24%10);cx.moveTo(x,23);cx.lineTo(x+4,23);cx.lineTo(x+16,11);cx.lineTo(x+12,11)}
  cx.fillStyle='rgba(28,20,51,.3)';cx.fill();cx.restore()}
FSH.on('drawTop',()=>{if(!b2on())return;
  for(const e of B2.ent){const I=INTRO[e.bid];if(I&&I.top&&e.ib)I.top(e,e.ib.p,e.ib)}
  b2drawBar();b2drawCard();b2drawOdc();b2drawStamp()});

/* the run-over screen names the new final blows and gives a tip (ui.js's tables, filled once ui.js has loaded) */
FSH.on('newRun',()=>{if(!v2('boss')||typeof KNAME!=='object'||KNAME.drop)return;
  KNAME.drop=N_('a falling brick');KNAME.crush=N_('a crusher');
  KTIP.drop=N_('Tip: in OVERDRIVE The Carrier drops bricks on marked spots. Leave the mark, or be fast when the brick lands.');
  KTIP.crush=N_('Tip: a crusher shows a red line on its rail before it slides. Leave that lane, or smash the slab while you are fast.')});
/* ---------- How to play: OVERDRIVE and the four rules (the boss sheet lines) ---------- */
FSH.on('howPages',(hp,hw)=>{if(!v2('boss'))return;
  hp.push(hw('warn',T('<b>OVERDRIVE.</b> Below 15% health, after DESPERATION, every boss changes the arena with one last rule. A warning comes first.')));
  for(const b of BOSSES){const o=B2OD[b.id];if(o)hp.push(hw('boom','<b style="color:'+b.col+'">'+esc(T(b.name))+' · '+esc(T(o.n))+'</b>'+(FSH.claim('howEpi',b.id)||'')+'<br>'+esc(T(o.d))))}});

/* the run-over boss bar: three phase labels would touch, so the third sits on a line of its own under the other two */
if(v2('boss')){try{const st=document.createElement('style');st.textContent='.bbL:has(span:nth-child(3)){height:26px}.bbL span:nth-child(3){top:13px}';document.head.appendChild(st)}catch(x){}}
