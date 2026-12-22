'use strict';
/* Flickstorm 2.0q "The Call" (lane QV, PLAN-2.0 7e P9 addition, flag call). Words and drawing only.
   1. The Call: the first time a boss phase starts on this profile, a 2-4 word imperative (CALLS[bid][ph], the phase's rule as
      one order: VO's rule lines and B2OD's OVERDRIVE lines say the same at length) slams in at the top third of the arena
      (AH*.25, or the first of AH*.17/.33/.42 clear of every boss, every crusher lane and every live danger tell, picked once;
      none clear: it waits up to 3 s, then takes a slot clear of bosses and crusher lanes) for 1.2 s on the 2.0a ribbon band
      (the name card's INK band with the boss's colour stripes, without its sweep): scale 1.3 -> 1 in 0.12 s with a back ease, a hold, a 0.25 s fade. The phases: base (the entrance ends), ENRAGED,
      DESPERATION and OVERDRIVE, each when it really starts (after its tell). One key per boss and phase in G.seen
      ('call_queen_rage'), set when the Call shows and saved; after that it never shows again on this profile.
      Queue: one Call at a time, in the order the phases start; it waits while a boss entrance, its name card, the OVERDRIVE
      plate, the Collapse or SMASHED! is up. A queued Call of a boss that dies first is dropped (not seen; it comes at the next
      meeting); a Call up when its boss dies fades out in 0.12 s (never over the Collapse). While a danger tell lies under the band
      (a laser or its warning line, a REFRACT beam, a crusher lane, a falling-brick mark, a floor marker) it fades to 30%, eased.
      voice.js bubbles keep clear of the band (its zone list, vZones, gets the band while a Call is up).
   2. The move chip: when a boss winds up a named big move, a small INK chip with the move's name drops in at the top rim (over
      the boss bar's name line, which it covers whole) 0.8 s before the move lands, every time, stays 0.45 s after and folds up. The moves and their existing
      tells: the ENRAGED tell's ring of 12 orbs (bossBreak; not in Boss Rush, where it never fires), the DESPERATION tell's move
      (The Carrier RING OF 20, Prism Warden SIX LASERS, Eclipse LONG SPIRAL, The Vortex LONG PULL), each 0.8 s before the 1 s
      tell ends; and in OVERDRIVE HANGAR DROP (each volley: its marks show 0.8 s before the first brick lands), CRUSHERS (each
      slab's red rail line, 0.8 s before it slides), REFRACT (0.8 s before the beams first go live, and before a broken
      crystal grows back and closes its side) and TOTAL (0.8 s before each dark after the first; the first is the
      OVERDRIVE plate's own). One chip at a time (a newer one replaces it); its clock is world time (slow motion and hitstop
      keep it in step with the move) and it goes when its boss dies. It fades to 30% over the same danger tells as the band.
   Rules: gated by v2r('call') (off in the Daily Rift; ?test pages see it only with &v2 or &call). Information only: the
   bosses' fields are only read, no rnd()/rr()/Math.random, no sim state written, no analytics. lowFx: flat (no drop shadow,
   gtext skips its drop). No flash and no sound (nothing for Screen flashes to soften).
   Hooks: update, newRun, reset, leave, runEnd, drawTop (bus). Saved: only G.seen['call_'+bid+'_'+phase]. */

const CALLS={
  queen:{base:N_('KEEP FLICKING!'),rage:N_('POP A BOMBER!'),desp:N_('MOVE BEFORE THE RING!'),od:N_('STAY FAST!')},
  prism:{base:N_('LEAVE THE LINE!'),rage:N_('CROSS THE LINES!'),desp:N_('FIND THE GAP!'),od:N_('BREAK A CRYSTAL!')},
  eclipse:{base:N_('KEEP YOUR DISTANCE!'),rage:N_('USE THE WIDE GAPS!'),desp:N_('SLIP THROUGH A GAP!'),od:N_('TRUST THE WARNINGS!')},
  maw:{base:N_('HIT IT DURING PULL!'),rage:N_('USE EVERY PULL!'),desp:N_('STAY FAST, HIT BACK!'),od:N_('STAY FAST!')},
};
const C_PH=['base','rage','desp','od'];
/* the tell moves (OVERDRIVE moves use B2OD[bid].n, already in the tables) */
const C_MV={ring12:N_('RING OF 12'),desp:{queen:N_('RING OF 20'),prism:N_('SIX LASERS'),eclipse:N_('LONG SPIRAL'),maw:N_('LONG PULL')}};
const C_LIFE=1.2,C_IN=.12,C_OUT=.25,C_Y=.25,C_YS=[.25,.17,.33,.42],C_PX=30,C_LEAD=.8,C_AFTER=.45,C_CY=38,C_CH=22,C_FA=.3,C_WAIT=3,C_KILL=.12;
const CL={q:[],cur:null,chip:null,trk:[],n:0,cn:0,drawn:0,cdrawn:0,log:[],clog:[],last:null,lastChip:null};
const cOn=()=>typeof v2r==='function'&&v2r('call');
const cBack=t=>{if(t<=0)return 0;if(t>=1)return 1;const c=1.70158,u=t-1;return 1+(c+1)*u*u*u+c*u*u};
const cKey=(bid,ph)=>'call_'+bid+'_'+ph;
const cCol=e=>/^#[0-9a-f]{6}$/i.test(e.col)?e.col:'#ff5d8f';

/* ---------- the danger tells a Call or a chip must never hide ---------- */
/* segment (ax,ay)-(bx,by) widened by p against the rect x0..x1, y0..y1 (Liang-Barsky on the grown rect, no allocation) */
function cSegRect(ax,ay,bx,by,p,x0,y0,x1,y1){x0-=p;y0-=p;x1+=p;y1+=p;let t0=0,t1=1;const dx=bx-ax,dy=by-ay;
  for(let k=0;k<4;k++){const q=k===0?ax-x0:k===1?x1-ax:k===2?ay-y0:y1-ay,d=k===0?-dx:k===1?dx:k===2?-dy:dy;
    if(d===0){if(q<0)return false}else{const t=q/d;if(d<0){if(t>t1)return false;if(t>t0)t0=t}else{if(t<t0)return false;if(t<t1)t1=t}}}
  return t0<=t1}
const cCircRect=(px,py,r,x0,y0,x1,y1)=>{const qx=clamp(px,x0,x1),qy=clamp(py,y0,y1);return (px-qx)**2+(py-qy)**2<r*r};
/* a crusher lane (its rails and the slab's path) crosses the rows y0..y1 */
function cLane(y0,y1){if(typeof B2!=='object'||typeof B2_SH!=='number')return false;for(const s of B2.crush)if(y1>s.y-B2_SH/2-2&&y0<s.y+B2_SH/2+2)return true;return false}
/* any live danger tell under the rect: a laser or its warning line, a REFRACT beam (from the spread on), a crusher lane, a falling-brick
   mark, a floor marker (Lander, Storm Front, hopper landing) */
function cThreat(x0,y0,x1,y1){
  for(const l of LAS){if(l.t>=l.warn+l.act)continue;if(cSegRect(l.x,l.y,l.x+Math.cos(l.a)*l.len,l.y+Math.sin(l.a)*l.len,(l.w||14)*.9+3,x0,y0,x1,y1))return true}
  for(const m of MRK)if(cCircRect(m.x,m.y,(m.r||40)+4,x0,y0,x1,y1))return true;
  if(typeof B2!=='object')return false;
  for(const d of B2.drops)if(cCircRect(d.x,d.y,26,x0,y0,x1,y1))return true;
  if(cLane(y0,y1))return true;
  if(typeof b2crys==='function'&&typeof B2_RW==='number')for(const e of E){if(!e.boss||e.dead||!e.odc||!(e.odw>=B2_RW))continue;
    for(let i=0;i<3;i++){const a=b2crys(e,i),c=b2crys(e,(i+1)%3);if(a.k.hp<=0||c.k.hp<=0)continue;if(cSegRect(a.x,a.y,c.x,c.y,B2_BW,x0,y0,x1,y1))return true}}
  return false}
/* eased toward 30% while a danger tell lies under it (0.15 s, like voice.js's bubbles) */
function cFade(o,thr,rdt){const g=thr?C_FA:1,dt=rdt>0?Math.min(rdt,.1):0;o.fa+=(g-o.fa)*Math.min(1,dt/.15*2.3);if(Math.abs(g-o.fa)<.01)o.fa=g}

/* ---------- the Call ---------- */
function cQueue(e,ph){const s=CALLS[e.bid]&&CALLS[e.bid][ph],k=cKey(e.bid,ph);if(!s||(G.seen&&G.seen[k])||CL.q.some(c=>c.k===k))return;CL.q.push({e,ph,k,s,wt:0})}
/* something big is on screen: a boss still arriving, its name card, the OVERDRIVE plate, the Collapse or SMASHED! */
function cBlocked(){if(E.some(e=>e.boss&&!e.dead&&e.spawnT>0))return true;
  return typeof B2==='object'&&!!(B2.card||B2.odc||B2.col||B2.stamp)}
function cShow(c,y){if(!G.seen)G.seen={};G.seen[c.k]=1;try{save()}catch(x){}
  CL.cur={s:c.s,e:c.e,col:cCol(c.e),bid:c.e.bid,ph:c.ph,t:0,y,fa:1,k:0};CL.n++;if(CL.log.length<40)CL.log.push(c.e.bid+':'+c.ph)}
/* the band's height (C_YS, in order): the first slot clear of every boss and of every danger tell; none clear: the Call waits (up to
   C_WAIT s), then takes the first slot clear of bosses and crusher lanes (it fades over the rest), else AH*.25. Picked once when
   the Call starts, so the band never jumps */
function cSlot(c){const M=cMeasure(c),B=E.filter(e=>e.boss&&!e.dead),x0=AW/2-M.w/2,x1=AW/2+M.w/2;
  const free=y=>!B.some(e=>Math.abs(e.y-y)<M.h/2+(e.r||40)+6)&&!cLane(y-M.h/2,y+M.h/2);
  for(const k of C_YS){const y=AH*k;if(free(y)&&!cThreat(x0,y-M.h/2,x1,y+M.h/2))return y}
  if(c.wt<C_WAIT)return null;
  for(const k of C_YS){const y=AH*k;if(free(y))return y}return AH*C_Y}
/* the band's rect (arena units) at rest: for voice.js's zone list and the checks */
function cBand(){const c=CL.cur;if(!c)return null;const M=cMeasure(c),y=c.y||AH*C_Y;return[AW/2-M.w/2,y-M.h/2,AW/2+M.w/2,y+M.h/2]}
function cMeasure(c){if(c.M&&c.M.lang===LANG)return c.M;const s=T(c.s);cx.save();cx.letterSpacing='0px';const m=fitText(cx,s,0,0,AW-76,C_PX,FT,{draw:false});cx.font='400 '+m.px+'px '+FT;
  let tw=0;for(const l of m.lines)tw=Math.max(tw,cx.measureText(l).width);cx.restore();
  return c.M={lang:LANG,s,lines:m.lines,px:m.px,lh:m.lh,tw,w:Math.min(AW-16,Math.ceil(tw)+76),h:Math.round(50+(m.lines.length-1)*m.lh)}}

/* ---------- the move chip ---------- */
function cChip(e,s,lead){CL.chip={s,e,col:cCol(e),bid:e.bid,t:0,lead,life:lead+C_AFTER,fa:1,L:null};CL.cn++;if(CL.clog.length<60)CL.clog.push(e.bid+':'+s)}
function cMoves(q){const e=q.e;
  /* the ENRAGED / DESPERATION tell: its move lands when the 1 s tell ends (e.wu reaches 0) */
  if((e.wuR||e.wuD)&&e.wu>0&&e.wu<=C_LEAD){
    if(e.wuD&&!q.tl.desp){q.tl.desp=1;q.tl.rage=1;const s=C_MV.desp[e.bid];if(s)cChip(e,s,e.wu)}
    else if(e.wuR&&!q.tl.rage){q.tl.rage=1;if(!(R&&R.rush))cChip(e,C_MV.ring12,e.wu)}}
  if(!(e.od||e.rm)||typeof B2!=='object')return;/* e.rm: a REMATCH rule from the entrance (rematch.js), half rate while b2half(e) */
  const hf=typeof b2half==='function'&&b2half(e);
  const od=typeof B2OD==='object'&&B2OD[e.bid]?B2OD[e.bid].n:'';if(!od)return;
  if(e.bid==='queen'){/* HANGAR DROP: a new volley of marks; the first brick lands d.T after it was marked */
    let mx=q.dr,first=null;for(const d of B2.drops)if(d.s>q.dr){if(d.s>mx)mx=d.s;if(!first||d.s<first.s)first=d}
    if(first){q.dr=mx;const lead=first.T-Math.max(0,first.t);if(lead>.1)cChip(e,od,lead)}}
  else if(e.bid==='maw'&&typeof B2_CP==='number'){/* CRUSHERS: each slab's red rail line (the first 0.8 s of its cycle) */
    for(const s of B2.crush){if(s.dl&&(B2.cT||0)<s.dl)continue;const P=s.P||B2_CP,u=(B2.cT||0)+s.o,c=u%P,cy=Math.floor(u/P);/* s.P / s.dl: a REMATCH pair (rematch.js) */if(c<C_LEAD&&q.cr[s.s]!==cy){q.cr[s.s]=cy;cChip(e,od,C_LEAD-c)}}}
  else if(e.bid==='prism'&&e.odc&&typeof B2_RW==='number'){/* REFRACT: the beams go live at odw = B2_RW + 0.6; a broken crystal grows back after k.br */
    const live=B2_RW+.6;if(q.rw!=null&&e.odw<q.rw){q.rf=0;q.rc=-1}q.rw=e.odw;/* the notch re-arms a REMATCH triangle */
    if(!q.rf&&e.odw>=live-C_LEAD){q.rf=1;if(e.odw<live)cChip(e,od,live-e.odw)}
    if(hf){const w=e.odw-live;if(w>0){const m=w%4,cy=Math.floor(w/4);if(m>=4-C_LEAD&&q.rc!==cy){q.rc=cy;cChip(e,od,4-m)}}}/* half rate: the beams come back every 4 s */
    for(let i=0;i<e.odc.length;i++){const k=e.odc[i];if(k.hp<=0&&k.br>0&&k.br<=C_LEAD&&q.rk[i]!==k.lh){q.rk[i]=k.lh;cChip(e,od,k.br)}}}
  else if(e.bid==='eclipse'&&typeof B2_TOT==='object'){/* TOTAL: dark for B2_TOT[0] s, light for B2_TOT[1] s, from the start of OVERDRIVE */
    if(q.ot!=null&&e.odT<q.ot)q.tc=0;q.ot=e.odT;/* the notch restarts the clock */
    const P=B2_TOT[0]+B2_TOT[1],m=e.odT%P,cy=Math.floor(e.odT/P)+1,D=hf?B2_TOT[0]:P;/* half rate (REMATCH): the dark starts 8 s into each 12 s */
    if(m>=D-C_LEAD&&m<D&&q.tc<cy){q.tc=cy;cChip(e,od,D-m)}}}

/* ---------- the frame (boss state is only read) ---------- */
const cGone=e=>!e||e.dead||E.indexOf(e)<0;
FSH.on('update',(wdt,rdt)=>{if(!cOn())return;const dt=rdt>0?rdt:0,wt=wdt>0?wdt:0;
  for(const e of E)if(e.boss&&CALLS[e.bid]&&!CL.trk.some(q=>q.e===e))CL.trk.push({e,ph:{},tl:{},dr:typeof B2==='object'?B2.seq:0,cr:[-1,-1],rf:0,rk:[],tc:0});
  for(const q of CL.trk){const e=q.e;if(e.dead||e.spawnT>0)continue;
    for(const ph of C_PH){if(q.ph[ph])continue;if(ph==='base'||(ph==='rage'?e.rage:ph==='desp'?e.desp:e.od)){q.ph[ph]=1;cQueue(e,ph)}}
    cMoves(q)}
  for(let i=CL.q.length-1;i>=0;i--)if(cGone(CL.q[i].e))CL.q.splice(i,1);
  /* the Call (real time): its boss gone, it fades out fast (C_KILL s), never over the Collapse */
  const c=CL.cur;if(c){c.t+=dt;if(!c.k&&cGone(c.e))c.k=C_KILL;if(c.k){c.k-=dt;if(c.k<=0)CL.cur=null}if(CL.cur&&c.t>=C_LIFE)CL.cur=null}
  while(!CL.cur&&CL.q.length&&!cBlocked()){const q=CL.q[0];if(G.seen&&G.seen[q.k]){CL.q.shift();continue}
    const y=cSlot(q);if(y==null){q.wt+=dt;break}CL.q.shift();cShow(q,y)}
  /* the chip (world time, so slow motion and hitstop keep it in step with its move); its boss gone, it goes */
  if(CL.chip){if(cGone(CL.chip.e))CL.chip=null;else{CL.chip.t+=wt;if(CL.chip.t>=CL.chip.life)CL.chip=null}}
  for(let i=CL.trk.length-1;i>=0;i--)if(cGone(CL.trk[i].e))CL.trk.splice(i,1)});
const cClear=()=>{CL.q.length=0;CL.cur=null;CL.chip=null;CL.trk.length=0};
FSH.on('newRun',cClear);
FSH.on('reset',cClear);
FSH.on('leave',cClear);
FSH.on('runEnd',()=>{CL.q.length=0;CL.cur=null;CL.chip=null});
/* voice.js bubbles keep clear of the band and the chip (its zone list is read by name each frame) */
if(typeof vZones==='function'){const z0=vZones;vZones=function(){const Z=z0();if(cOn()){const b=cBand();if(b)Z.push([b[0]-6,b[1]-8,b[2]+6,b[3]+10]);if(CL.chip)Z.push([0,0,AW,C_CY+C_CH/2+6])}return Z}}

/* ---------- drawing (drawTop: arena units, over the world and the boss bar) ---------- */
function cDrawCall(c,rdt){const M=cMeasure(c),w=M.w,h=M.h,y=c.y||AH*C_Y,n=14;
  cFade(c,cThreat(AW/2-w/2,y-h/2,AW/2+w/2,y+h/2),rdt);
  const lo=lowFx(),t=c.t,a=c.fa*(t>C_LIFE-C_OUT?Math.max(0,(C_LIFE-t)/C_OUT):1)*(c.k?Math.max(0,c.k/C_KILL):1),sc=t<C_IN?1.3-.3*cBack(t/C_IN):1;if(a<=0)return;
  cx.save();cx.setLineDash([]);cx.globalAlpha*=a;cx.translate(AW/2,y);if(sc!==1)cx.scale(sc,sc);cx.lineJoin='round';
  if(!lo){cx.save();cx.translate(0,4);ribbonPath(w,h,n);cx.fillStyle='rgba(28,20,51,.45)';cx.fill();cx.restore()}
  ribbonPath(w,h,n);cx.fillStyle=INK;cx.fill();
  cx.save();ribbonPath(w,h,n);cx.clip();cx.fillStyle=c.col;cx.fillRect(-w/2,-h/2,w,6);cx.fillRect(-w/2,h/2-6,w,6);cx.fillStyle='rgba(255,255,255,.08)';cx.fillRect(-w/2,-h/2+6,w,16);cx.restore();
  cx.textAlign='center';cx.textBaseline='middle';cx.letterSpacing='0px';
  fitText(cx,M.s,0,1,AW-76,C_PX,FT,{col:'#ffffff',b:6,oy:2.5});
  cx.restore();CL.drawn++;CL.last={s:M.s,bid:c.bid,ph:c.ph,x:AW/2,y,w,h,px:M.px,n:M.lines.length,lo,a:+a.toFixed(3),fa:+c.fa.toFixed(3),sc:+sc.toFixed(3)}}
/* the chip covers the boss bar's name line (render.js drawBossBar: 12 px, letter spacing 1, at y 30) so no half label shows beside it:
   wide enough for the name with any phase word it can take while the chip is up. Measured once per chip (again if the language changes) */
function cChipLay(c){if(c.L&&c.L.lang===LANG)return c.L;cx.save();cx.letterSpacing='1px';cx.font='400 13px '+FT;const s=T(c.s),tw=cx.measureText(s).width;let lw=0;
  const b=typeof WV==='object'&&WV&&WV.boss0;if(b){cx.font='400 12px '+FT;const nm=T(b.name).toUpperCase();for(const p of['','ENRAGED','OVERDRIVE'])lw=Math.max(lw,cx.measureText(nm+(p?' · '+T(p):'')).width);lw=Math.min(AW-68,lw)}
  cx.restore();const k=Math.min(1,(AW-90)/Math.max(1,tw)),w=Math.max(Math.ceil(tw*k)+50,Math.ceil(lw)+26);return c.L={lang:LANG,s,k,w,tw:tw*k,h:C_CH,x:AW/2,y:C_CY}}
function cDrawChip(c,rdt){const L=cChipLay(c),x0=L.x-L.w/2,y0=L.y-L.h/2;
  cFade(c,cThreat(x0,y0,x0+L.w,y0+L.h),rdt);
  /* in: a 14 u drop with a back ease; out: it folds up (no cross-fade, so the name line never shows through its text) */
  const t=c.t,u=Math.min(1,t/.15),sy=t>c.life-C_OUT?Math.max(0,(c.life-t)/C_OUT):1,a=c.fa*Math.min(1,t/.05),dy=(1-cBack(u))*-14;if(a<=0||sy<=0)return;
  const lo=lowFx();cx.save();cx.setLineDash([]);cx.globalAlpha*=a;cx.translate(L.x,L.y+dy);if(sy<1)cx.scale(1,sy*sy*(3-2*sy));cx.lineJoin='round';
  if(!lo){cx.save();cx.translate(0,3);ribbonPath(L.w,L.h,6);cx.fillStyle='rgba(28,20,51,.42)';cx.fill();cx.restore()}
  ribbonPath(L.w,L.h,6);cx.fillStyle=INK;cx.fill();
  cx.save();ribbonPath(L.w,L.h,6);cx.clip();cx.fillStyle=c.col;cx.fillRect(-L.w/2,-L.h/2,L.w,3);cx.fillRect(-L.w/2,L.h/2-3,L.w,3);cx.restore();
  /* a small caution mark on each side: the move is about to land */
  for(let i=0;i<2;i++){const mx=(i?1:-1)*(L.tw/2+13);cx.beginPath();cx.moveTo(mx,-5);cx.lineTo(mx+4.6,3.6);cx.lineTo(mx-4.6,3.6);cx.closePath();cx.fillStyle='#ffc21a';cx.fill()}
  cx.textAlign='center';cx.textBaseline='middle';cx.letterSpacing='1px';cx.font='400 '+(13*L.k).toFixed(2)+'px '+FT;gtext(L.s,0,1,'#ffffff',3,1);cx.letterSpacing='0px';
  cx.restore();CL.cdrawn++;CL.lastChip={s:L.s,bid:c.bid,x:L.x,y:L.y+dy,w:L.w,h:L.h,a:+a.toFixed(3),sy:+sy.toFixed(3),fa:+c.fa.toFixed(3),lo,lead:c.lead}}
FSH.on('drawTop',rdt=>{if(!cOn()||(!CL.cur&&!CL.chip))return;if(CL.chip)cDrawChip(CL.chip,rdt);if(CL.cur)cDrawCall(CL.cur,rdt)});
