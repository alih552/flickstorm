'use strict';
/* Flickstorm 2.0q "Curtain Call" (lanes QH + QV, PLAN-2.0 7e "P9 extended to every death"). Words and drawing only.
   1. The rule line for every death: when a run ends to anything but a living boss (voice.js keeps those: its 'overRule' handler
      is registered first and wins), the run-over screen (ui.js 'overRule') names the rule of the enemy family or hazard that
      dealt the final blow and its counterplay (CCR: 19 kinds, the Bricklayer (2.0.8) + 9 hit sources: dark orbs, Storm Eye, Storm Sweep, Spiked and
      Volatile elites, Chain Reaction, lava vents, Storm Front, Comet Shower). Always, not only in the first 25 runs. When the
      old kill tip says the same thing (CCR[k].d: 1 = any hit, or the hit sources that repeat it) only the rule line shows.
   2. The Curtain Call: between gameOver() and the run-over screen (ui.js 'overHold'; 2.2 s in all, the old 650 ms gap
      included), the arena dims to a warm desk-lamp pool centred where the comet broke, the toy that landed the final hit glides
      in at 2x (the game's own enemy drawing, CR / sprBox, baked once per kind into a small canvas; hazards get a toy disc),
      "KNOCKED OUT BY · MORTAR" pops in above it, three counters tick up under it (toys smashed R.kills, forts toppled R.ftN,
      best chain R.bestChain) and a heap of at most 10 glossy chunks in its colour settles at its feet (none on lowFx). One tap,
      click, plain key or Back (desk.js 'back') opens the run-over screen at after 650 ms have passed (earlier input is ignored;
      the tap that skips is swallowed). Everything is drawn in one centre column of the arena and clipped to it. No curtain on a win, a cash-out,
      a death to a living boss (its speech bubble and rule line are the staging), in the Daily Rift or with the flag off.
   3. R.lastHitBy: the kind of the enemy (EN key) or hazard ('vent', 'front', 'stone', 'dark') that dealt the last hit, recorded
      at hurt() (wrapped: the kind is read from the hit's own object; orbs carry their shooter, tagged when shoot() fires them).
      Run-only: a non-enumerable field, so snapshot() (JSON) never saves it. Without one (a resumed run's first hit is always
      recorded, so only as a guard) the kind comes from R.lastHit. R.ftN counts forts that fell this run (FORT.done; saved with
      the run like R.blkN so Continue keeps it).
   Rules: gated by v2r('curtain') (off in the Daily Rift; ?test pages see it only with &v2 or &curtain). Never rnd(), rr() or
   Math.random: the chunks come from a hash of the kind, the motion from the clock. No sim state written (b.ccBy on enemy orbs
   and the two R fields are read by nothing else). Hooks: runEnd, newRun, reset, leave, update, drawScreen (bus); overRule,
   overHold (ui.js gameOver), back (desk.js backAction). */

const CCR={
  mite:{s:N_('Motes come in crowds and only hurt a slow comet. Keep flicking through them.'),d:1},
  runner:{s:N_('Darts zig-zag in fast, but only hurt a slow comet. Flick again before you stop.'),d:1},
  spitter:{s:N_('Gunners keep their distance and fire slow orbs. A fast comet smashes orbs, so keep moving.'),d:['bullet']},
  brute:{s:N_('Anvils are heavy: you bounce off until they break. Fly clear before you slow down.'),d:1},
  bomber:{s:N_('Bombers blow up when they touch a slow comet. Pop them while you are fast.'),d:1},
  dasher:{s:N_('Lancers stop, aim a line, then lunge along it. Step out of the line before they go.'),d:0},
  splitter:{s:N_('Splitters break into three Motes. Stay fast after the hit, or the Motes catch you slow.'),d:1},
  warden:{s:N_("A Warden's shield always faces you. Bank off a wall to hit it from behind."),d:0},
  thorn:{s:N_('Thorns hurt you when your hit does not break them. Hit them at full power, or let abilities finish them.'),d:['thorn']},
  shaman:{s:N_('Menders hang back and heal the enemies near them. Break the Mender first.'),d:0},
  totem:{s:N_('Pylons stand still and fire rings of orbs. A fast comet smashes orbs, so go through at speed.'),d:['bullet']},
  seer:{s:N_('Seers charge a laser that hurts even at full speed. Flick out of the thin warning line.'),d:['laser']},
  orbiter:{s:N_('Orbiters circle you and fire bursts inward. Cut across their circle instead of riding it.'),d:['bullet']},
  phantom:{s:N_('Phantoms fade out every few seconds and cannot be hit while faded. Flick when they turn solid.'),d:0},
  crawler:{s:N_('Every Convoy segment can be smashed. Flick along the line while you are fast.'),d:1},
  hopper:{s:N_('Landers mark a ring, then come down on it. Leave the ring, or be fast when they land.'),d:1},
  lurker:{s:N_('Sentries stand still while you are fast and rush you when you slow down or aim. Keep moving.'),d:1},
  bastion:{s:N_("A Bastion's dome shields every enemy inside it. Break the Bastion first."),d:1},
  mortar:{s:N_('Mortars lob shells at marked circles. Leave the circle, or be fast when it bursts.'),d:1},
  mason:{s:N_('Bricklayers rebuild broken forts and hurt a slow comet that bumps them. Break the cart first, or knock the fort flat.'),d:1},
  dark:{s:N_('Purple dark orbs cannot be smashed and hurt even at full speed. Steer around them.'),d:1},
  eye:{s:N_('From Pressure 18, dark orbs bend toward you for a moment. Turn hard across their path.'),d:1},
  sweep:{s:N_("At Pressure 20, a Seer's beam stays lit and turns after you. Keep flying ahead of it."),d:1},
  spiked:{s:N_('A Spiked elite hurts you when your hit does not break it. Hit harder, or let abilities finish it.'),d:1},
  volatile:{s:N_('A Volatile elite bursts when it breaks, and the blast hurts a slow comet nearby. Be fast when it breaks, or keep away.'),d:1},
  blast:{s:N_('In a Chain Reaction every enemy bursts when it falls. Stay fast until the blasts die down.'),d:1},
  vent:{s:N_('Lava vents glow before they erupt. Never stop on a glowing vent.'),d:1},
  front:{s:N_('From Pressure 15, a stone falls where you are every few seconds. Keep moving, or be fast when it lands.'),d:1},
  stone:{s:N_('In a Comet Shower, stones fall on the marks. Stay off the marks, or be fast when one lands.'),d:1},
};
/* the hazards that can land a final blow: their name and toy colour (enemy kinds use EN) */
const CCHZ={vent:{n:N_('Lava vent'),col:'#ff8a3c'},front:{n:'Storm Front',col:'#c9b48c'},stone:{n:'COMET SHOWER',col:'#c9b48c'},dark:{n:N_('Dark orb'),col:'#8f4dff'}};
const CC_T=['TOYS SMASHED','FORTS TOPPLED','BEST CHAIN'];N_('KNOCKED OUT BY · {0}');N_('TOYS SMASHED');N_('FORTS TOPPLED');N_('BEST CHAIN');
const CC_MS=2200,CC_CHUNKS=10,CC_ARM=650;/* skip input is ignored for the first 650 ms (the old gap): a frantic tap at the break never reaches the panel */
const CC={over:null,go:null,tm:0,t0:0,n:0,drawn:0,last:null,fort:null,swallow:0};
const ccOn=()=>typeof v2r==='function'&&v2r('curtain');

/* ---------- R.lastHitBy: who landed the hit (run-only, never saved) ---------- */
const ccSetBy=k=>{if(R)Object.defineProperty(R,'lastHitBy',{value:k,writable:true,configurable:true,enumerable:false})};
const ccAt=(x,y)=>{for(const e of E)if(e.x===x&&e.y===y)return e;return null};
const ccKind=e=>!e?'':e.boss?'boss':e.type||'';
function ccWho(src,x,y){src=String(src||'');
  if(src.startsWith('touch:'))return src.slice(6);
  switch(src){
    case 'thorn':return 'thorn';
    case 'stomp':return ccKind(ccAt(x,y))||'hopper';
    case 'shell':return 'mortar';
    case 'spiked':case 'blast':return ccKind(ccAt(x,y));
    case 'bomb':return ccKind(ccAt(x,y))||'bomber';
    case 'laser':case 'sweep':{for(const l of LAS)if(l.x+Math.cos(l.a)*40===x&&l.y+Math.sin(l.a)*40===y)return l.src?ccKind(l.src):'boss';return ''}
    case 'bullet':case 'dark':case 'eye':{for(const b of BUL)if(b.x===x&&b.y===y)return b.ccBy||(src==='bullet'?'':'dark');return src==='bullet'?'':'dark'}
    case 'vent':case 'front':case 'stone':return src}
  return ''}
/* a guard for a run without a recorded hitter: the kind R.lastHit names on its own */
function ccFromHit(h){h=String(h||'');if(h.startsWith('touch:'))return h.slice(6);return{thorn:'thorn',stomp:'hopper',shell:'mortar',bomb:'bomber',laser:'seer',sweep:'seer',dark:'dark',eye:'dark',vent:'vent',front:'front',stone:'stone'}[h]||''}
if(typeof hurt==='function'){const h0=hurt;hurt=function(n,x,y,src){if(!R||!ccOn())return h0.apply(this,arguments);
  const was=R.lastHitBy,hn=R.hitN|0;ccSetBy(ccWho(src,x,y));/* set before the hit: a run-ending hit reaches gameOver inside it */
  try{return h0.apply(this,arguments)}finally{if(R&&(R.hitN|0)===hn)ccSetBy(was)}}}
if(typeof shoot==='function'){const s0=shoot;shoot=function(x,y){const n=BUL.length,r=s0.apply(this,arguments);
  if(BUL.length>n&&ccOn()){const e=ccAt(x,y);if(e)BUL[BUL.length-1].ccBy=ccKind(e)}return r}}

/* ---------- forts toppled this run ---------- */
function ccFort(){if(typeof FORT==='undefined'||!FORT||!R)return;if(FORT.done&&CC.fort!==FORT){CC.fort=FORT;R.ftN=(R.ftN|0)+1}}
FSH.on('update',()=>{if(ccOn())ccFort()});

/* ---------- the death: rule key, name, colour ---------- */
function ccRuleKey(src,k){if(src==='dark'||src==='eye'||src==='sweep'||src==='spiked'||src==='blast')return src;if(src==='bomb'&&k!=='bomber')return 'volatile';return CCR[k]?k:''}
const ccName=k=>CCHZ[k]?T(CCHZ[k].n):EN[k]?T(EN[k].name):'';
/* the title: an elite rule names the elite (the toy is still its base kind) */
const CCEL={spiked:N_('Spiked elite'),volatile:N_('Volatile elite')};
const ccTitle=o=>CCEL[o.rk]?T(CCEL[o.rk]):ccName(o.k);
const ccCol=k=>CCHZ[k]?CCHZ[k].col:EN[k]?EN[k].col:'#ffcf3f';
FSH.on('runEnd',()=>{CC.over=null;if(!ccOn()||!R||R.hp>0)return;ccFort();
  if(typeof VC==='object'&&VC&&VC.over)return;/* a living boss: voice.js's rule line and bubble */
  const src=String(R.lastHit||''),k=R.lastHitBy||ccFromHit(src);if(!k||k==='boss'||!ccName(k))return;
  const rk=ccRuleKey(src,k);
  CC.over={k,rk,src,x:hero?hero.x:AW/2,y:hero?hero.y:AH/2,c:[R.kills|0,R.ftN|0,R.bestChain|0],seed:ccH(k+'|'+src)}});

/* ---------- the run-over rule line ({h, dup}: the old kill tip is dropped when it says the same) ---------- */
FSH.on('overRule',()=>{const o=CC.over;if(!o||!o.rk||!ccOn())return 0;const r=CCR[o.rk];if(!r)return 0;
  const h='<br><span class="crl" style="border-left:3px solid '+ccTxtCol(o.k)+'">'+esc(T(r.s))+'</span>';/* the line names its family itself: no name prefix; the bar takes the toy's colour */
  return{h,dup:r.d===1||Array.isArray(r.d)&&r.d.includes(o.src)}});
/* the name on the dark run-over card: a dark toy colour is lifted so it reads */
function ccTxtCol(k){const c=ccCol(k),n=parseInt(c.slice(1),16),l=.299*(n>>16&255)+.587*(n>>8&255)+.114*(n&255);return l<120?shade(c,.5):c}
(()=>{try{const s=document.createElement('style');s.textContent='.ovS .crl{display:inline-block;font-size:12.5px;line-height:1.35;margin-top:6px;padding-left:7px;text-align:left;max-width:100%;box-sizing:border-box}';document.head.appendChild(s)}catch(e){}})();

/* ---------- the curtain: holds the run-over screen up to CC_MS after gameOver(); a tap opens it at once ---------- */
FSH.on('overHold',go=>{if(!CC.over||!ccOn()||state!=='over')return 0;ccStop();
  CC.go=go;CC.t0=performance.now();CC.n++;CC.last=null;CC.tm=setTimeout(ccEnd,CC_MS);
  addEventListener('pointerdown',ccTap,true);addEventListener('keydown',ccKey,true);return 1});
function ccEnd(){const go=CC.go;ccStop();if(go&&state==='over')go()}
function ccStop(){CC.go=null;clearTimeout(CC.tm);removeEventListener('pointerdown',ccTap,true);removeEventListener('keydown',ccKey,true)}
const ccArmed=()=>performance.now()-CC.t0>=CC_ARM;
function ccTap(e){if(!CC.go||!ccArmed())return;e.preventDefault();e.stopPropagation();CC.swallow=performance.now();CC.skip=performance.now()-CC.t0;ccEnd()}
/* a plain key (Enter, Space, Escape, Backspace or a character key), never a Ctrl/Meta/Alt combo or an F-key */
function ccKey(e){if(!CC.go||e.repeat||e.ctrlKey||e.metaKey||e.altKey||!(e.key.length===1||['Enter','Escape','Backspace'].includes(e.key))||!ccArmed())return;e.preventDefault();e.stopImmediatePropagation();CC.skip=performance.now()-CC.t0;ccEnd()}
/* the click that follows the skipping tap lands on the fresh run-over screen: swallowed */
addEventListener('click',e=>{if(CC.swallow&&performance.now()-CC.swallow<500){CC.swallow=0;e.preventDefault();e.stopPropagation()}},true);
/* Android Back, Escape and the pad's B button (desk.js backAction): skip once armed; consumed either way, so the app never minimizes */
FSH.on('back',()=>{if(!CC.go)return 0;if(ccArmed()){CC.skip=performance.now()-CC.t0;ccEnd()}return 1});
const ccClear=()=>{ccStop();CC.over=null;CC.fort=null};
FSH.on('newRun',ccClear);FSH.on('reset',ccClear);FSH.on('leave',ccClear);

/* ---------- drawing (screen space, CSS px; only gT-free clock reads and hashes) ---------- */
function ccH(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
const ccR=(seed,i)=>{let h=Math.imul(seed^Math.imul(i+1,0x9e3779b1),0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296};
const ccE=t=>t<=0?0:t>=1?1:1-Math.pow(1-t,3);
const ccBack=t=>{if(t<=0)return 0;if(t>=1)return 1;const c=1.70158,u=t-1;return 1+(c+1)*u*u*u+c*u*u};
const ccBounce=t=>{if(t>=1)return 1;if(t<.72)return (t/.72)*(t/.72);const u=(t-.86)/.14;return 1-.12*(1-u*u)};
/* the killer at 2x: the game's own enemy drawing, baked once per kind and size (a small canvas, not a screen cache) */
const CCS={};
function ccSpr(t,px){const q=Math.min(3,Math.max(1,DPR||1)),key=t+'|'+px+'|'+q;if(key in CCS)return CCS[key];
  const C=typeof CR==='object'&&CR[t],d=EN[t];if(!C||!d)return CCS[key]=null;
  const c=document.createElement('canvas');c.width=c.height=Math.round(px*q);const o=g,fw=FLW,ow=OLW;
  try{const r=d.r*1.8,f=C.a?15:0,bb=C.ir?[-C.ir*r,-C.ir*r,C.ir*r,C.ir*r]:sprBox(t,C,Math.round(r*4),0,f),w=Math.max(bb[2]-bb[0],bb[3]-bb[1],1),z=(px-4)/w;
    g=c.getContext('2d');FLW=false;OLW=(C.o||2.6)*1.5;g.setTransform(q*z,0,0,q*z,px*q/2-(bb[0]+bb[2])/2*q*z,px*q/2-(bb[1]+bb[3])/2*q*z);
    g.lineJoin=g.lineCap='round';g.strokeStyle=INK;g.setLineDash([]);g.globalAlpha=1;
    if(C.ui&&C.u)C.ui(r,C.ia);C.d(r,f,0,C.c||d.col);if(C.ui&&!C.u)C.ui(r,C.ia);CCS[key]=c}catch(err){CCS[key]=null}
  g=o;FLW=fw;OLW=ow;return CCS[key]}
/* a hazard as a toy: a lava vent, a stone, a dark orb (flat, INK outline, one lit facet that never turns) */
const CC_ROCK=[[1,0],[.62,.78],[-.2,.98],[-.86,.52],[-.94,-.3],[-.34,-.92],[.5,-.84]];
function ccHaz(k,x,y,r){cx.save();cx.lineJoin='round';cx.strokeStyle=INK;cx.lineWidth=3.4;const col=ccCol(k);
  if(k==='front'||k==='stone'){cx.beginPath();CC_ROCK.forEach((p,i)=>{const px=x+p[0]*r,py=y+p[1]*r*.86;i?cx.lineTo(px,py):cx.moveTo(px,py)});cx.closePath();cx.fillStyle=col;cx.fill();
    cx.save();cx.clip();cx.fillStyle=shade(col,-.25);cx.fillRect(x-r,y+r*.35,r*2,r);cx.fillStyle=shade(col,.4);cx.beginPath();cx.ellipse(x-r*.3,y-r*.35,r*.42,r*.26,-.5,0,TAU);cx.fill();cx.restore();
    cx.beginPath();CC_ROCK.forEach((p,i)=>{const px=x+p[0]*r,py=y+p[1]*r*.86;i?cx.lineTo(px,py):cx.moveTo(px,py)});cx.closePath();cx.stroke()}
  else if(k==='vent'){cx.beginPath();cx.ellipse(x,y+r*.2,r,r*.62,0,0,TAU);cx.fillStyle='#7d5a52';cx.fill();cx.stroke();
    cx.beginPath();cx.ellipse(x,y+r*.1,r*.6,r*.34,0,0,TAU);cx.fillStyle=col;cx.fill();cx.stroke();
    cx.beginPath();cx.ellipse(x-r*.16,y,r*.24,r*.12,0,0,TAU);cx.fillStyle='#ffd27a';cx.fill()}
  else{litDisc(x,y,r,col,shade(col,.45));disc(x,y,r);cx.stroke()}
  cx.restore()}
function ccChunk(x,y,s,a,col){cx.save();cx.translate(x,y);cx.rotate(a);rrect(-s,-s*.8,s*2,s*1.6,s*.45);cx.restore();cx.fillStyle=col;cx.fill();cx.lineWidth=2;cx.strokeStyle=INK;cx.stroke();
  cx.fillStyle='rgba(255,255,255,.55)';cx.beginPath();cx.ellipse(x-s*.35,y-s*.35,s*.42,s*.24,-.6,0,TAU);cx.fill()}
/* the layout for the break point (CSS px): lamp centre, toy, title, counters */
function ccLay(){const o=CC.over,aw=AW*SC,ah=AH*SC,px=OX+o.x*SC,py=OY+o.y*SC,top=OY+Math.max(130,ah*.3),bot=Math.min(OY+ah*.62,OY+ah-165);
  return{px,py,x0:OX,y0:OY,aw,ah,tx:OX+aw/2,ty:clamp(py,top,Math.max(top,bot))}}
FSH.on('drawScreen',()=>{if(!CC.go||!CC.over||state!=='over')return;
  const o=CC.over,t=(performance.now()-CC.t0)/1000,lo=lowFx(),L=ccLay(),col=ccCol(o.k);
  cx.save();cx.beginPath();cx.rect(L.x0,L.y0,L.aw,L.ah);cx.clip();cx.setLineDash([]);cx.globalAlpha=1;cx.textAlign='center';cx.textBaseline='middle';cx.letterSpacing='0px';
  /* the desk lamp: the arena dims around a warm pool where the comet broke */
  const a=ccE((t-.12)/.4);if(a>0){const R0=Math.hypot(L.aw,L.ah),gr=cx.createRadialGradient(L.px,L.py,0,L.px,L.py,R0);
    gr.addColorStop(0,'rgba(255,214,150,'+(.2*a)+')');gr.addColorStop(Math.min(.9,120/R0),'rgba(255,178,96,'+(.1*a)+')');gr.addColorStop(Math.min(.95,250/R0),'rgba(22,13,32,'+(.74*a)+')');gr.addColorStop(1,'rgba(10,6,20,'+(.9*a)+')');
    cx.fillStyle=gr;cx.fillRect(L.x0,L.y0,L.aw,L.ah)}
  /* the toy glides in from the nearer side, lands with a squash, then bobs */
  const SZ=104,g0=.32,g1=.95,u=(t-g0)/(g1-g0),from=L.px<L.tx?L.x0-SZ:L.x0+L.aw+SZ;
  if(u>0){const e=ccBack(u),x=from+(L.tx-from)*e,land=t-g1,sq=land>0&&land<.3?Math.sin(land/.3*Math.PI)*.1:0,bob=land>0?Math.sin(land*3.2)*2.2:0,y=L.ty+bob;
    cx.fillStyle='rgba(12,8,22,.3)';cx.beginPath();cx.ellipse(x,L.ty+SZ*.5,SZ*.4,SZ*.08,0,0,TAU);cx.fill();
    cx.save();cx.translate(x,y+SZ*.4);cx.scale(1+sq,1-sq);cx.translate(0,-SZ*.4);
    const sp=EN[o.k]?ccSpr(o.k,SZ):null;if(sp)cx.drawImage(sp,-SZ/2,-SZ/2,SZ,SZ);else ccHaz(o.k,0,0,SZ*.34);cx.restore();
    /* the heap settles at its feet, in front of it: at most 10 chunks, a hash of the kind places them (none on lowFx) */
    let nc=0;if(!lo){const rows=[4,3,2,1];let i=0;
      for(let r=0;r<rows.length;r++)for(let j=0;j<rows[r];j++,i++){if(i>=CC_CHUNKS)break;const h1=ccR(o.seed,i*3),h2=ccR(o.seed,i*3+1),h3=ccR(o.seed,i*3+2),
        cx0=L.tx+(j-(rows[r]-1)/2)*23+(h1-.5)*7,cy0=L.ty+SZ*.5+2-r*10+(h2-.5)*4,s=6.5+h3*3,d0=.78+i*.045,k=(t-d0)/.42;if(k<=0)continue;
        const yy=cy0-(1-ccBounce(k))*(150+h1*60);ccChunk(cx0,yy,s,(h2-.5)*1.6+(k<1?(1-k)*2*(h3-.5):0),shade(col,(i%3-1)*.12));nc++}}
    CC.last=Object.assign(CC.last||{},{chunks:nc,lo,sprite:!!sp,tx:Math.round(x),ty:Math.round(y)})}
  /* KNOCKED OUT BY · MORTAR, popped in above the toy */
  const tt=(t-.5)/.22;if(tt>0){const s=.7+.3*ccBack(tt),ta=Math.min(1,tt*2),ty=L.ty-SZ*.5-34;
    cx.save();cx.globalAlpha=ta;cx.translate(L.tx,ty);cx.scale(s,s);const nm=ccTitle(o).toLocaleUpperCase(),txt=T('KNOCKED OUT BY · {0}',nm);
    const m=fitText(cx,txt,0,0,L.aw-36,26,FT,{col:'#ffe7b0',oy:3});cx.restore();CC.last=Object.assign(CC.last||{},{title:txt,lines:m.lines.length,px:m.px})}
  /* three counters tick up under the heap */
  const cw=Math.min(128,(L.aw-12)/3),cy=L.ty+SZ*.5+56,vals=[],labs=[];
  for(let i=0;i<3;i++){const k=(t-.95-i*.12)/.6;if(k<=0){vals.push(-1);continue}const v=Math.round(o.c[i]*ccE(k)),x=L.tx+(i-1)*cw,pop=k>=1&&k<1.25?1+.18*Math.sin((k-1)/.25*Math.PI):1,ca=Math.min(1,k*3);vals.push(v);
    cx.save();cx.globalAlpha=ca;cx.translate(x,cy);cx.scale(pop,pop);cx.font='400 28px '+FT;gtext(String(v),0,0,i===2?'#ffcf3f':'#ffffff',5,3);cx.restore();
    /* a label too wide for its column takes two lines at full size (fitText breaks it when given under 80% of its width) rather than shrinking */
    const lab=T(CC_T[i]),lw=cw-12;cx.save();cx.globalAlpha=ca;cx.font='400 12px '+FT;const w=cx.measureText(lab).width,mw=w>lw*1.05&&lab.includes(' ')?Math.min(lw,w*.79):lw;
    const lm=fitText(cx,lab,x,cy+30+(w>lw*1.05&&lab.includes(' ')?6:0),mw,12,FT,{col:'#ffe7b0',b:3});cx.restore();labs.push({n:lm.lines.length,px:+lm.px.toFixed(1)})}
  cx.restore();CC.drawn++;CC.last=Object.assign(CC.last||{},{t:+t.toFixed(3),vals,labs,k:o.k,cy:Math.round(cy),cw,col:Math.round(L.tx),tyL:Math.round(L.ty)})});
