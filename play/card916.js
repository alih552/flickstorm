'use strict';
/* Flickstorm share card (BACKLOG G4 and "Next" item 9; flag card916): a 1080x1920 picture of the run, made on the device.
   1. The moment. While a run is played, one offscreen canvas keeps a clean copy of the arena (floor, toys, comet and walls, taken
      right after the walls are drawn, so no numbers, banners or aim line are in it). It is overwritten when the run has a better
      moment: a longer best chain (worth its length; within one flight the frame with the most toys around it wins, so the picture is
      the thick of it and not the empty floor after it) or a boss kill (worth 35 plus 10 per boss, so a long chain can beat it). At most twice a second, one canvas a run, never stored. A run with neither keeps its first kill.
   2. The card (c9Draw): the FLICKSTORM blocks, the moment in a toy frame with a ribbon that names it, the wave (metres in the
      Climb, bosses in the Boss Rush), hero and mode, three numbers, "Can you beat it?" and the plain address of the game.
      Only the run's own numbers: no title, no name, no ids, no device data; a canvas PNG carries no metadata.
   3. The sheet (c9Open, from the Share button of both run-over panels): the picture first, so you see what you send, then the ways this
      device really has: the share sheet with the file (web and iOS: navigator.canShare; the apps: the small CardFile plugin,
      which writes the PNG to the app's cache and hands back its address for the Share plugin), Save picture (web, desktop), Copy
      picture (where the clipboard takes PNG), and Text only (the old share). With no way to pass a picture on, c9Open
      returns 0 and the Share button does what it always did.
   Sends one event name, share_card, without properties, when a picture is shared, saved or copied; never for a Climb.
   No rnd()/rr()/Math.random; no timers during play; the snapshot sits in the drawing code, so a bot without drawing never runs it. */

const C9={r0:0,bk:null,id:0,cv:null,has:0,v:0,c:0,fl:0,sfl:-1,lc:0,kind:'',boss:'',fx:200,fy:350,hy:350,n:0,q:1,best:0,bn:0,want:null,t:-1e9,log:0,url:'',blob:null,busy:0,late:null,txt:0};
const C9_X=-5,C9_Y=-9,C9_W=410,C9_H=740,C9_GAP=500;
const c9On=()=>v2('card916');
function c9Reset(){C9.has=C9.v=C9.c=C9.bn=C9.best=C9.fl=C9.lc=0;C9.sfl=-1;C9.kind=C9.boss='';C9.want=null;C9.t=-1e9}
FSH.on('newRun',()=>{c9Reset();C9.bk=null;if(R){C9.r0=R.bestChain|0;C9.bn=R.bosses|0}});/* r0: the best chain a resumed run brings along; its picture is gone */
FSH.on('kill',e=>{if(e&&e.boss)C9.bk={n:e.name||'',x:e.x,y:e.y}});/* WV.boss0 is already the other one when the first of a Twin Finale falls */
/* copy the arena as it stands on the game canvas */
function c9Snap(w,now){const k=SC*DPR,q=k<=3.05&&!lowFx()?k:Math.min(k,lowFx()?1.5:2.9),cw=Math.round(C9_W*q),ch=Math.round(C9_H*q);
  if(!C9.cv)C9.cv=document.createElement('canvas');if(C9.cv.width!==cw||C9.cv.height!==ch){C9.cv.width=cw;C9.cv.height=ch}
  const c=C9.cv.getContext('2d');c.imageSmoothingQuality='high';c.fillStyle=PAGE;c.fillRect(0,0,cw,ch);c.drawImage(cv,Math.round((OX+C9_X*SC)*DPR),Math.round((OY+C9_Y*SC)*DPR),q===k?cw:C9_W*k,q===k?ch:C9_H*k,0,0,cw,ch);
  C9.has=1;C9.v=w.v;C9.kind=w.k;C9.boss=w.b||'';C9.q=q;C9.t=now;C9.log++;
  C9.c=w.c||0;C9.sfl=C9.fl;
  /* where to look: the boss, or the comet leaning toward the toys near it; n toys in view decide how close the card zooms */
  C9.hy=w.y!=null?w.y:hero?hero.y:AH/2;C9.fx=w.x!=null?w.x:hero?hero.x:AW/2;C9.fy=C9.hy;C9.n=0;
  if(w.k!=='boss'){const Y=E.filter(e=>!e.dead&&Math.hypot(e.x-C9.fx,e.y-C9.hy)<260);C9.n=Y.length;if(Y.length){C9.fx=C9.fx*.6+.4*Y.reduce((a,e)=>a+e.x,0)/Y.length;C9.fy=C9.fy*.6+.4*Y.reduce((a,e)=>a+e.y,0)/Y.length}}}
/* how much is going on: toys on the field, pieces and sparks in the air */
const c9Crowd=()=>{let k=0;for(const e of E)if(!e.dead&&!(e.spawnT>0))k++;return Math.min(16,k)+Math.min(8,PT.length/16)}
/* a copy is due: not through a white flash, at most one per C9_GAP */
const c9Due=now=>{const w=C9.want;return!!w&&now>=w.at&&now-C9.t>=C9_GAP&&!(flashA>.12&&now<w.at+400)};
/* words drawn in the arena (voice.js bubbles) ask here: 1 = a copy is due this frame, so f draws them after it, on the same place */
function c9Late(f){if(!c9On()||state!=='play')return 0;if(!c9Due(performance.now())){C9.txt=1;return 0}C9.late={f,m:cx.getTransform()};return 1}
function c9Words(){const l=C9.late;C9.late=null;C9.txt=0;if(!l)return;cx.save();cx.beginPath();cx.rect(0,0,AW,AH);cx.clip();cx.setTransform(l.m);try{l.f()}finally{cx.restore()}}
/* once a frame, after the walls: is there a better moment? */
function c9Tick(){if(!R||!hero||state!=='play'||(typeof TBX==='object'&&TBX.on))return;const now=performance.now(),b=R.chain|0,n=R.bosses|0;
  if((R.chain|0)<C9.lc)C9.fl++;C9.lc=R.chain|0;
  if(n>C9.bn){C9.bn=n;const v=35+10*n,e=C9.bk;if(v>=C9.v)C9.want={k:'boss',v,b:e?e.n:'',x:e?e.x:null,y:e?e.y:null,at:now+c9BossMs()}}
  else if(b>C9.best){C9.best=b;if(!(C9.want&&C9.want.k==='boss')&&b>=C9.v){const c=c9Crowd();if(C9.kind!=='chain'||C9.sfl!==C9.fl||c>=C9.c)C9.want={k:'chain',v:b,c,at:Math.max(now+40,C9.want?C9.want.at:0)}}}
  else if(!C9.has&&!C9.want&&(R.kills|0)>0)C9.want={k:'kill',v:.5,at:now+60};
  const w=C9.want;if(!c9Due(now)||C9.txt)return;/* txt: words were drawn into this frame; the next one leaves them out */
  C9.want=null;c9Snap(w,now)}
/* a boss kill is best a moment after it breaks apart: the Collapse slows time first (boss2.js) */
const c9BossMs=()=>{const c=typeof B2==='object'&&B2.col;return c&&!c.q?Math.max(150,((c.bl||0)-(c.t||0))*1000+620):300};

/* ---------- the card ---------- */
const C9W=1080,C9H=1920;
/* text on the card: INK outline and drop like gtext, on its own context, shrunk to maxW; returns the width drawn */
function c9Txt(c,s,x,y,px,maxW,col,b,oy,al){s=String(s);c.font='400 '+px+'px '+FT;const w=c.measureText(s).width;if(w>maxW){px*=maxW/w;c.font='400 '+px+'px '+FT}
  c.textAlign=al||'center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle=TC.ink;c.lineWidth=b==null?px*.2:b;const d=oy==null?px*.07:oy;
  if(c.lineWidth>0){if(d){c.fillStyle=TC.ink;c.strokeText(s,x,y+d);c.fillText(s,x,y+d)}c.strokeText(s,x,y)}c.fillStyle=col;c.fillText(s,x,y);return Math.min(w,maxW)}
function c9Grad(c,y0,y1,a,b,d){const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,a);g.addColorStop(.5,b);g.addColorStop(1,d||b);return g}
/* a fat bevelled plate: ink border, darker lip, a light top edge */
function c9Plate(c,x,y,w,h,r,a,b,lip){rrectC(c,x,y+7,w,h,r);c.fillStyle=TC.ink;c.fill();c.lineWidth=12;c.strokeStyle=TC.ink;c.lineJoin='round';c.stroke();rrectC(c,x,y,w,h,r);c.stroke();c.fillStyle=lip;c.fill();
  rrectC(c,x,y,w,h-12,r);c.fillStyle=c9Grad(c,y,y+h,a,b);c.fill();c.save();rrectC(c,x,y,w,h-12,r);c.clip();c.fillStyle='rgba(255,255,255,.28)';c.fillRect(x,y,w,5);c.restore()}
function c9Num(n){n=Math.max(0,Math.floor(+n||0));try{return n.toLocaleString(LTAG[LANG]||'en')}catch(e){return String(n)}}
/* the calendar date of a Daily Rift key in the player's language */
function c9Date(k){const p=String(k).split('-').map(Number),d=new Date(p[0],p[1]-1,p[2],12);try{return d.toLocaleDateString(LTAG[LANG]||'en',{day:'numeric',month:'long',year:'numeric'})}catch(e){return k}}
/* what the card says about this run */
function c9Info(){const cl=climbRun()&&R.climb,o={head:'',sub:[(HEROES[R.hero]||HEROES.nova).name],line:'',rib:'',rib0:'',tiles:[]};
  if(cl){o.head=T('{0} m',c9Num(R.climb.m));o.sub.push(T(R.mode==='dclimb'?'Daily Climb':R.mode==='wclimb'?'Weekly Climb':'The Climb'));o.line=T('Floor {0} · {1}',R.climb.n,T((BIOMES[R.climb.land]||BIOMES[0]).name))}
  else if(R.rush){o.head='BOSS RUSH';o.sub.push(R.rushDone?T('RUSH CLEARED'):T('bosses beaten: {0}/4',R.bosses|0))}
  else o.head=T('WAVE {0}',c9Num(R.wave));
  if(R.daily){o.sub.push('Daily Rift'+(R.prac?' '+T('(practice)'):''));o.sub.push(c9Date(R.daily));o.line=riftName({mod:R.dmod,mod2:R.dmod2})}
  else if(!cl&&!R.rush&&R.won)o.sub.push(T('VICTORY'));
  if((R.heat|0)>0)o.sub.push('Heat '+R.heat);
  const ch=R.bestChain|0,cn=ch>C9.r0?ch:C9.best;/* cn: the chain in the picture */
  if(C9.kind==='boss'){o.rib0=C9.boss?T(C9.boss).toUpperCase():'';o.rib=T('SMASHED!')}
  else if(C9.kind==='chain'&&cn>=5)o.rib=T('CHAIN ×{0}',c9Num(cn));
  o.tiles=[[c9Num(R.kills),T('kills')],C9.kind==='boss'||!o.rib||cn<ch?['×'+c9Num(ch),T('chain')]:(R.bosses|0)>0&&!R.rush?[c9Num(R.bosses),T('bosses##card')]:[c9Num(R.level),T('level')],[c9Num(runScore()),T('SCORE').toLowerCase()]];
  return o}
function c9Draw(){const C=document.createElement('canvas');C.width=C9W;C.height=C9H;const c=C.getContext('2d'),I=c9Info(),M=44;c.lineCap=c.lineJoin='round';
  /* the page: the game's blue with its bolt print */
  c.fillStyle=c9Grad(c,0,C9H,TC.pageA,TC.page,TC.pageC);c.fillRect(0,0,C9W,C9H);
  c.save();c.globalAlpha=.09;c.fillStyle='#ffffff';for(let j=0;j*200<C9H+100;j++)for(let i=-1;i*196<C9W+100;i++){polyAt(c,i*196+(j%2?98:0),j*200+30,47,-.35,BOLTP);c.fill()}c.restore();
  /* the FLICKSTORM blocks, as on the title */
  {const B=86,g=(C9W-2*M-B)/9;for(let i=0;i<10;i++){c.save();c.translate(M+B/2+i*g,92+HGY[i]);c.rotate(HGA[i]*.8);c.scale(B/48,B/48);toyBody(c,q=>rrectC(q,-24,-24,48,48,11),{r:24,col:HGC[i],d:6,lw:2.4,fl:false,y:0});c.textAlign='center';c.textBaseline='middle';c9Txt(c,HGL[i],0,-4,34,40,'#ffffff',5.5,2.6);c.restore()}}
  /* the moment, cropped around the comet (or the boss) and framed */
  const px=M,py=176,pw=C9W-2*M,ph=I.line?960:1010,r=46;
  rrectC(c,px,py+12,pw,ph,r);c.fillStyle=TC.ink;c.fill();c.lineWidth=20;c.strokeStyle=TC.ink;c.stroke();rrectC(c,px,py,pw,ph,r);c.stroke();
  c.save();rrectC(c,px,py,pw,ph,r);c.clip();
  if(C9.has&&C9.cv){const q=C9.q,zu=C9.kind==='boss'?350:C9.n<4?300:C9.n<9?340:C9_W,sw=Math.min(C9.cv.width,zu*q),sh=Math.min(C9.cv.height,sw*ph/pw),hy=(C9.hy-C9_Y)*q;
    /* the comet stays clear of the frame's top and of the ribbon */
    const sx=clamp((C9.fx-C9_X)*q-sw/2,0,C9.cv.width-sw),sy=clamp(clamp((C9.fy-C9_Y)*q-sh*.45,hy-sh*.68,hy-sh*.2),0,C9.cv.height-sh);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(C9.cv,sx,sy,sw,sh,px,py,pw,ph)}
  else{c.fillStyle='#86dc56';c.fillRect(px,py,pw,ph)}
  {const g=c.createLinearGradient(0,py+ph-260,0,py+ph);g.addColorStop(0,'rgba(28,20,51,0)');g.addColorStop(1,'rgba(28,20,51,.55)');c.fillStyle=g;c.fillRect(px,py+ph-260,pw,260)}
  c.restore();rrectC(c,px+5,py+5,pw-10,ph-10,r-5);c.lineWidth=6;c.strokeStyle='rgba(255,255,255,.85)';c.stroke();
  /* the ribbon that names the moment, over the frame's lower edge */
  let y=py+ph;
  if(I.rib){const boss=C9.kind==='boss';c.save();c.translate(C9W/2,y-18);c.rotate(-.045);c.font='400 124px '+FT;const tw=Math.min(860,c.measureText(I.rib).width),w=tw+190,h=150,n=38,path=dy=>{c.beginPath();c.moveTo(-w/2,-h/2+dy);c.lineTo(w/2,-h/2+dy);c.lineTo(w/2-n,dy);c.lineTo(w/2,h/2+dy);c.lineTo(-w/2,h/2+dy);c.lineTo(-w/2+n,dy);c.closePath()};
    path(12);c.fillStyle=TC.ink;c.fill();c.lineWidth=14;c.strokeStyle=TC.ink;c.stroke();path(0);c.stroke();c.fillStyle=boss?c9Grad(c,-h/2,h/2,'#ffe066','#ffc21a','#ff9e0a'):c9Grad(c,-h/2,h/2,'#ff7ab8','#ff5aa8','#d8207a');c.fill();
    c.save();path(0);c.clip();c.fillStyle='rgba(255,255,255,.25)';c.fillRect(-w/2,-h/2,w,h*.36);c.restore();
    c9Txt(c,I.rib,0,3,124,860,'#ffffff',22,8);if(I.rib0)c9Txt(c,I.rib0,0,-h/2-34,54,820,'#ffffff',13,4);c.restore();y+=88}else y+=34;
  /* wave, hero and mode */
  const yH=y+84;c9Txt(c,I.head,C9W/2,yH,156,C9W-2*M-20,c9Grad(c,yH-66,yH+60,'#fff27a','#ffc21a','#ff9e0a'),26,10);
  let y2=yH+116;c9Txt(c,I.sub.join('  ·  '),C9W/2,y2,46,C9W-2*M,'#ffffff',11,3);
  if(I.line){y2+=60;c9Txt(c,I.line,C9W/2,y2,46,C9W-2*M,'#ffe45a',11,3)}
  /* three numbers */
  const yF=C9H-58,bh=108,yB=yF-54-bh,th=132,yT=y2+40+Math.max(0,(yB-26-(y2+40)-th)/2),gw=(C9W-2*M-2*24)/3;
  I.tiles.forEach((t,i)=>{const x=M+i*(gw+24);c9Plate(c,x,yT,gw,th,26,'#2a56c0','#17378a','#0c2163');c9Txt(c,t[0],x+gw/2,yT+44,62,gw-36,'#ffffff',13,4);c9Txt(c,t[1],x+gw/2,yT+96,34,gw-30,'#a9c4ff',8,2)});
  /* the challenge and the address */
  c.font='400 62px '+FT;const cta=T('Can you beat it?'),cw=Math.min(C9W-2*M,Math.max(620,c.measureText(cta).width+130));c9Plate(c,(C9W-cw)/2,yB,cw,bh,34,'#a4f860','#4cc21e','#2a7a12');c9Txt(c,cta,C9W/2,yB+49,62,cw-80,'#ffffff',14,5);
  c9Txt(c,C9_LINK,C9W/2,yF,44,C9W-2*M,'#ffffff',11,3);
  return C}
const C9_LINK='alih552.github.io/flickstorm';

/* ---------- ways out of this device ---------- */
const c9File=b=>new File([b],'flickstorm.png',{type:'image/png'});
const c9Plug=()=>{try{return NAT&&!!(Capacitor.isPluginAvailable?Capacitor.isPluginAvailable('CardFile'):Capacitor.Plugins&&Capacitor.Plugins.CardFile)}catch(e){return false}};
let c9CS=null;/* can the system share sheet take a PNG? (asked once with a tiny file) */
function c9Can(){if(c9CS==null){try{c9CS=!!(navigator.share&&navigator.canShare&&navigator.canShare({files:[new File([new Uint8Array(8)],'flickstorm.png',{type:'image/png'})]}))}catch(e){c9CS=false}}return c9CS}
const c9Clip=()=>{try{return !NAT&&!COARSE&&typeof ClipboardItem==='function'&&!!navigator.clipboard&&!!navigator.clipboard.write}catch(e){return false}};
/* desktop shell: save and copy; browsers: also the share sheet where it takes files; apps: the share sheet only */
function c9Ways(){return{send:c9Plug()||(!DESK&&c9Can()),save:!NAT,copy:c9Clip()}}
const c9Tel=()=>{if(!climbRun())tel('share_card',{})};
const c9B64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(r.error);r.readAsDataURL(b)});
function c9Free(){if(C9.url)try{URL.revokeObjectURL(C9.url)}catch(e){}C9.url='';C9.blob=null;C9.busy=0;C9.id++}
/* the fonts of every script the card may use, before anything is measured */
function c9Fonts(){try{const s='ABCabc 0123×!?'+(LANG==='ru'?' Жя':' ãñç');return Promise.race([document.fonts.load('400 60px Toy',s),new Promise(r=>setTimeout(r,1500))]).catch(()=>{})}catch(e){return Promise.resolve()}}
function c9Send(){const b=C9.blob;if(!b||C9.busy)return;const t=shareRun(1),text=t.body+'\n'+t.url;
  const quiet=e=>{C9.busy=0;if(!/cancel|abort/i.test(String(e&&(e.name+' '+e.message)||e)))toast(T('That did not work here. Text only always does.'),2600,true)};
  const done=()=>{C9.busy=0;c9Tel()};C9.busy=1;
  if(c9Plug()){c9B64(b).then(d=>nat('CardFile','save',{name:'flickstorm.png',data:d})).then(r=>nat('Share','share',{title:'Flickstorm',text,files:[r.uri],dialogTitle:T('Share your run')})).then(done,quiet);return}
  try{navigator.share({title:'Flickstorm',text,files:[c9File(b)]}).then(done,quiet)}catch(e){quiet(e)}}
function c9Save(){if(!C9.url)return;c9Tel();const a=document.createElement('a');a.href=C9.url;a.download='flickstorm.png';document.body.appendChild(a);a.click();a.remove();if(!DESK)toast(ico('check')+' '+T('Picture saved'),2000,true)}
function c9Copy(){const b=C9.blob;if(!b)return;try{navigator.clipboard.write([new ClipboardItem({'image/png':b})]).then(()=>{c9Tel();toast(ico('check')+' '+T('Picture copied. Paste it anywhere.'),2200,true)},()=>toast(T('That did not work here. Text only always does.'),2600,true))}catch(e){toast(T('That did not work here. Text only always does.'),2600,true)}}
/* the Share button: 1 = the picture sheet is open, 0 = use the text share */
function c9Open(){if(!c9On()||!R||state!=='over')return 0;const w=c9Ways();if(!w.send&&!w.save&&!w.copy)return 0;c9Free();sfx('ui');
  const B=[];if(w.send)B.push(['c9Send','btn big',ico('share')+' '+T('Send picture')]);if(w.save)B.push(['c9Save','btn'+(B.length?'':' big'),T('Save picture')]);if(w.copy)B.push(['c9Copy','btn',T('Copy picture')]);
  openSheet('Share','<div class="c9s"><div class="c9p"><img id="c9Img" alt="'+esc(T('A picture of your run'))+'" hidden></div><div class="hbtns">'+(B[0]?'<button class="'+B[0][1]+'" id="'+B[0][0]+'" disabled>'+B[0][2]+'</button>':'')+'<div class="row">'+B.slice(1).map(x=>'<button class="'+x[1]+'" id="'+x[0]+'" disabled>'+x[2]+'</button>').join('')+'<button class="btn ghost" id="c9Text">'+T('Text only')+'</button></div></div></div>',c9Free);
  const F={c9Send,c9Save,c9Copy};for(const k in F){const e=$(k);if(e)e.onclick=()=>{unlockAudio();sfx('ui');F[k]()}}$('c9Text').onclick=()=>{unlockAudio();sfx('ui');shareRun()};
  const run=R,id=++C9.id,old=()=>R!==run||id!==C9.id||!$('c9Img')||state!=='over';c9Fonts().then(()=>{if(old())return;c9Draw().toBlob(b=>{const im=$('c9Img');if(!b||old())return;C9.blob=b;C9.url=URL.createObjectURL(b);im.src=C9.url;im.hidden=false;for(const k in F){const e=$(k);if(e)e.disabled=false}},'image/png')}).catch(e=>{console.error(e);closeSheet(true);shareRun()});
  return 1}

/* ---------- wired once, only with the flag on ---------- */
if(c9On()&&typeof drawBorder==='function'){const D0=drawBorder;drawBorder=function(){D0();try{c9Tick()}catch(e){}try{c9Words()}catch(e){}}}
