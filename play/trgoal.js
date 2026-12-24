'use strict';
/* Flickstorm 2.0 Trial kind GOALS (lane T kinds, PLAN-2.0 7a, flag trials; cycle 80, shipped cycle 82). Registers TRIAL.tr_goals on the framework in
   trials.js (read its API header). A toy ball (r 20, mass 2.5, friction 0.6/s) and a 110 u goal mouth in the top wall: score 2 goals
   in 40 s of fight time (trLeft countdown, trFail('time') at 0). Prize: a chest (as POCKETS).
   - Cycle 82 (the cycle 80 build read easier on 128 seeds): the prize is a chest, not a bonus card pick, and the clear no longer
     waits for the Trial: once the wave is spent and every enemy is down the Trial has a GL_GR (3 s) grace (the countdown shows the
     shorter of the two), then it ends MISSED and the wave clears as usual. No farming gems or hearts while the wave waits. Need 3 -> 2 goals: without
     the held clear the bot met 3 goals on 4% of forced GOALS waves (2 goals: 10%, natural read 19%).
   - The ball is this file's own entity (module state GB, cleared in reset()): not a comet, not an enemy. It moves only when a comet
     (the hero or a ghost) hits it: an impulse along the contact line by mass (comet 1, ball 2.5, restitution .85), so a fast comet
     kicks it hard and keeps going slower. Its own wall logic (the mouth is open for it, two posts at the mouth's ends), bumpers
     (circle vs circle) and fort blocks (blkNear), enemies body-block it (it pushes them out a little, never hurts them; a boss
     pushes it), and it stops enemy orbs (dark orbs pass through, as through blocks).
   - Each goal: the ball sinks into the net, a shockwave r 140 at the mouth (crowd kinds die, the others take 2 x power, both through
     dmgEnemy so kills pay as normal kills; bosses none), a GOAL! stamp, trStep, then a kick-off: the ball pops in at the centre-low
     spot, never on an enemy or the hero.
   - Never stuck: a ball inside geometry with no motion for 1 s is nudged to the nearest free spot; a ball outside the arena (or NaN)
     is re-placed at the kick-off spot.
   - When the Trial is met or missed the ball pops away (no more blocking or orb stopping).
   No rnd()/rr()/pick()/Math.random: the set-up uses trR(), the looks use gT. Every effect has a lowFx() path (no stripe spin, a
   plain shadow, one shockwave ring). No gradients per frame (the ball is a toy-atlas stamp). */

const GL_R=20,GL_M=2.5,GL_F=.6,GL_W=110,GL_D=14,GL_T=40,GL_N=2,GL_SR=140,GL_SK=2,GL_E=.85,GL_VMAX=1100,GL_PR=6,GL_GR=3,GL_COL='#3d8bff';
/* the ball's colour per land (STYLE: a land-colour toy, never white, never red), each clearly apart from the blue net:
   Night Shallows amber, Frozen Rift lemon, Ember Wastes sun yellow, Void Garden orange (its floor is pink and its bumpers purple) */
const GL_BALLC=['#ffb43c','#ffe066','#ffd84a','#ff9d2e'];
const glCol=()=>GL_BALLC[Math.max(0,R&&R.biome|0)%GL_BALLC.length];
const GB={hint:0,on:0,x:0,y:0,vx:0,vy:0,gx:AW/2,rot:0,ang:0,pop:0,sink:0,out:0,stk:0,hitT:-9,n:0,kick:0,gr:0};
/* kick-off spots, tried in order from the centre-low spot */
const GL_SPOT=[[0,0],[-60,0],[60,0],[0,-60],[0,60],[-110,-20],[110,-20],[-110,50],[110,50],[0,-130],[-60,-110],[60,-110],[-140,110],[140,110]];
const glFree=(x,y,pad)=>{
  if(x<GL_R+4||x>AW-GL_R-4||y<GL_R+GL_D+20||y>AH-GL_R-4)return false;
  if(hero&&Math.hypot(hero.x-x,hero.y-y)<hero.r+GL_R+30)return false;
  for(const e of E)if(!e.dead&&Math.hypot(e.x-x,e.y-y)<e.r+GL_R+pad)return false;
  for(const b of OBS)if(Math.hypot(b.x-x,b.y-y)<b.r+GL_R+6)return false;
  if(BLK.length)for(const b of BLK){if(b.dead||b.fall)continue;if(Math.abs(b.x-x)>bRad(b)+GL_R+6||Math.abs(b.y-y)>bRad(b)+GL_R+6)continue;if(blkNear(b,x,y).d<GL_R+6)return false}
  return true};
function glPlace(){
  const x0=AW/2,y0=AH*.68;let x=x0,y=y0;
  for(const pad of [14,4]){let hit=0;for(const s of GL_SPOT){if(glFree(x0+s[0],y0+s[1],pad)){x=x0+s[0];y=y0+s[1];hit=1;break}}if(hit)break}
  GB.x=x;GB.y=y;GB.vx=GB.vy=0;GB.pop=.3;GB.sink=0;GB.stk=0;GB.hitT=-9;
  for(const c of COM){c.glx=c.x;c.gly=c.y}
  RING.push({x,y,r0:4,r1:GL_R+16,t:0,life:.3,col:BIOMES[Math.max(0,R.biome|0)].acc,w:4})}
/* the nearest free spot (rings of 8 points), for the unstuck rule */
function glNudge(){
  for(let d=24;d<=240;d+=24)for(let k=0;k<8;k++){const a=k*Math.PI/4+d*.01,x=GB.x+Math.cos(a)*d,y=GB.y+Math.sin(a)*d;if(glFree(x,y,4)){GB.x=x;GB.y=y;GB.vx=GB.vy=0;GB.stk=0;RING.push({x,y,r0:4,r1:GL_R+10,t:0,life:.25,col:GL_COL,w:3});return}}
  glPlace()}
/* the comet c against the ball over this frame's path (from c.glx,c.gly to c.x,c.y): impulse by mass along the contact line */
function glComet(c,dt){
  const ax=c.glx==null?c.x:c.glx,ay=c.gly==null?c.y:c.gly,rs=c.r+GL_R;
  const dx=c.x-ax,dy=c.y-ay,L2=dx*dx+dy*dy;
  let px=c.x,py=c.y;
  /* a jump longer than the comet could fly this frame (a portal, a Super slam) is no flight path: end point only (cycle 82 review) */
  const jm=Math.hypot(c.vx,c.vy)*(dt||1/60)*2+rs,tp=L2>jm*jm;
  if(L2>1&&!tp){/* the first point of the path at distance rs from the ball */
    const fx=ax-GB.x,fy=ay-GB.y,b=fx*dx+fy*dy,cc=fx*fx+fy*fy-rs*rs,D=b*b-L2*cc;
    if(cc>0){if(D<0)return;const t=(-b-Math.sqrt(D))/L2;if(t<0||t>1)return;px=ax+dx*t;py=ay+dy*t}
  }else if((c.x-GB.x)**2+(c.y-GB.y)**2>=rs*rs)return;
  let nx=GB.x-px,ny=GB.y-py;const q=Math.hypot(nx,ny)||.01;nx/=q;ny/=q;
  const vn=(c.vx-GB.vx)*nx+(c.vy-GB.vy)*ny;
  if(vn<=0)return;
  c.x=GB.x-nx*(rs+.5);c.y=GB.y-ny*(rs+.5);
  const j=(1+GL_E)*vn/(1+1/GL_M);
  GB.vx+=j/GL_M*nx;GB.vy+=j/GL_M*ny;c.vx-=j*nx;c.vy-=j*ny;
  const s=Math.hypot(GB.vx,GB.vy);if(s>GL_VMAX){GB.vx*=GL_VMAX/s;GB.vy*=GL_VMAX/s}
  FSH.emit('contact',c,-nx,-ny,-vn);
  if(gT-GB.hitT>.06){GB.hitT=gT;GB.kick++;
    const k=clamp(vn/900,.2,1);
    RING.push({x:GB.x-nx*GL_R,y:GB.y-ny*GL_R,r0:4,r1:14+22*k,t:0,life:.22,col:GL_COL,w:3});
    sfx('bumper',{pitch:.62+.25*k,vol:c.ghost?.3:.45+.35*k});
    if(!c.ghost){haptic(8+Math.round(10*k));if(k>.5)shake(1.5)}}}
/* the ball's own step: walls (the mouth open), posts, bumpers, blocks, enemies, orbs; returns 1 on a goal */
function glMove(h){
  GB.x+=GB.vx*h;GB.y+=GB.vy*h;
  const r=GL_R,mo=Math.abs(GB.x-GB.gx)<GL_W/2-2;
  if(GB.x<r){GB.x=r;GB.vx=Math.abs(GB.vx)*.8}else if(GB.x>AW-r){GB.x=AW-r;GB.vx=-Math.abs(GB.vx)*.8}
  if(GB.y>AH-r){GB.y=AH-r;GB.vy=-Math.abs(GB.vy)*.8}
  else if(GB.y<r&&!mo){GB.y=r;GB.vy=Math.abs(GB.vy)*.8}
  if(mo&&GB.y<GL_D)return 1;
  for(let s=-1;s<=1;s+=2){const px=GB.gx+s*GL_W/2,dx=GB.x-px,dy=GB.y-GL_D*.5,rs=r+GL_PR;
    if(dx*dx+dy*dy<rs*rs){const d=Math.hypot(dx,dy)||.01,nx=dx/d,ny=dy/d,vn=GB.vx*nx+GB.vy*ny;GB.x=px+nx*rs;GB.y=GL_D*.5+ny*rs;if(vn<0){GB.vx-=1.75*vn*nx;GB.vy-=1.75*vn*ny}}}
  for(const b of OBS){if(b.t<.3)continue;const dx=GB.x-b.x,dy=GB.y-b.y,rs=r+b.r;if(dx*dx+dy*dy>=rs*rs)continue;
    const d=Math.sqrt(dx*dx+dy*dy)||.01,nx=dx/d,ny=dy/d,vn=GB.vx*nx+GB.vy*ny;GB.x=b.x+nx*(rs+.3);GB.y=b.y+ny*(rs+.3);
    if(vn<0){GB.vx-=1.85*vn*nx;GB.vy-=1.85*vn*ny;if(gT-b.lh>.1&&vn<-120){b.lh=gT;b.hit=.3;sfx('bumper',{pitch:.8,vol:.35})}}}
  if(BLK.length)for(const b of BLK){if(b.dead||b.fall)continue;const R0=bRad(b)+r;if(Math.abs(GB.x-b.x)>R0||Math.abs(GB.y-b.y)>R0)continue;
    const q=blkNear(b,GB.x,GB.y);if(q.d>=r)continue;
    GB.x=q.px+q.nx*(r+.2);GB.y=q.py+q.ny*(r+.2);const vn=GB.vx*q.nx+GB.vy*q.ny;if(vn<0){GB.vx-=1.7*vn*q.nx;GB.vy-=1.7*vn*q.ny}}
  for(const e of E){if(e.dead||e.spawnT>0||e.eth)continue;const dx=e.x-GB.x,dy=e.y-GB.y,rs=r+e.r;
    if(dx>rs||dx<-rs||dy>rs||dy<-rs||dx*dx+dy*dy>=rs*rs)continue;
    const d=Math.sqrt(dx*dx+dy*dy)||.01,nx=dx/d,ny=dy/d,vn=GB.vx*nx+GB.vy*ny,ov=rs-d;
    if(e.boss){GB.x-=nx*ov;GB.y-=ny*ov}else{e.x+=nx*ov;e.y+=ny*ov}
    if(vn>0){GB.vx-=1.3*vn*nx;GB.vy-=1.3*vn*ny;if(!e.boss){const k=Math.min(vn,500)*.35/(e.mass||1);e.kx+=nx*k;e.ky+=ny*k}}}
  for(const b of BUL){if(b.life<=0||b.dark)continue;const dx=b.x-GB.x,dy=b.y-GB.y,rs=r+b.r;if(dx*dx+dy*dy>=rs*rs)continue;
    b.life=0;RING.push({x:b.x,y:b.y,r0:2,r1:12,t:0,life:.18,col:'#ffd0e0',w:2})}
  return 0}
/* inside geometry (for the unstuck rule) */
function glInside(){
  if(GB.x<GL_R-2||GB.x>AW-GL_R+2||GB.y>AH-GL_R+2)return true;
  for(const b of OBS)if(Math.hypot(b.x-GB.x,b.y-GB.y)<b.r+GL_R-2)return true;
  if(BLK.length)for(const b of BLK){if(b.dead||b.fall)continue;if(Math.abs(b.x-GB.x)>bRad(b)+GL_R||Math.abs(b.y-GB.y)>bRad(b)+GL_R)continue;if(blkNear(b,GB.x,GB.y).d<GL_R-2)return true}
  return false}
function glGoal(v){
  const x=GB.gx,y=0,lo=lowFx(),col=GL_COL;
  GB.sink=.35;GB.vx=0;GB.vy=-60;GB.n++;
  RING.push({x,y,r0:10,r1:GL_SR,t:0,life:.45,col,w:9});
  if(!lo){RING.push({x,y,r0:6,r1:GL_SR*.62,t:0,life:.32,col:'#bfe0ff',w:4});RING.push({x,y:GL_D,r0:GL_W*.3,r1:GL_W*.75,t:0,life:.26,col:BIOMES[Math.max(0,R.biome|0)].acc,w:5})}
  sfx('shockwave',{vol:.8});shake(6);haptic(30);flash('61,139,255',.12);
  for(let i=0;i<E.length;i++){const e=E[i];if(e.dead||e.spawnT>0||e.boss)continue;const d=Math.hypot(e.x-x,e.y-y);if(d>=GL_SR+e.r)continue;
    const crowd=FOD[e.type]&&!e.elite;
    dmgEnemy(e,crowd?Math.max(e.hp,e.maxHp)+1:GL_SK*S.power,false,null,'goal');
    if(!e.dead){const k=240/(e.mass||1);e.kx+=(e.x-x)/(d||1)*k;e.ky+=(e.y-y)/(d||1)*k}}
  const t=v.tr;if(t&&t.n+1<t.need)trStamp(T('GOAL!'),col);/* the last goal's stamp is the framework's MET */
  trStep(x,GL_D+24)}
TRIAL.tr_goals={
  id:'goals',
  n:N_('GOALS'),
  d:N_('Knock the ball into the goal at the top: 2 goals in 40 s.'),
  tip:N_('Hit the ball with your comet to knock it into the goal in the top wall. Every goal blasts the enemies near it.'),
  how:N_('A ball and a goal in the top wall. Hit the ball with your comet and score 2 goals in 40 s. Once the last enemy falls you have 3 s left. Each goal sends out a blast.'),
  col:GL_COL,
  prize:'chest',
  need:()=>GL_N,
  begin(){GB.on=0;GB.n=0;GB.kick=0;GB.gr=0},
  arena(){
    const k=Math.floor(trR()*3);GB.gx=[AW/2,AW*.34,AW*.66][k];
    GB.on=1;GB.out=0;GB.rot=0;GB.ang=-Math.PI/2;glPlace()},
  update(dt,wdt,v){
    const t=v.tr;
    /* the grace: the wave is spent and every enemy is down (the clear's own test), so GL_GR s are left, then MISSED */
    const open=!t.done&&!t.fail,emp=open&&v.spent>=v.budget&&!E.some(e=>!e.dead&&e.type!=='golden');
    if(!emp)GB.gr=0;else if(!(GB.sink>0||GB.pop>.15))GB.gr+=wdt;/* the grace does not run while the ball is away after a goal (cycle 82 review) */
    if(open){const L=Math.min(GL_T-t.t,emp?GL_GR-GB.gr:GL_T);trLeft(L);if(L<=0){trFail('time');trLeft(null)}}
    if(!GB.on){if(!t.done&&!t.fail)glPlace();else return}/* never a Trial without its ball */
    GB.on=1;
    /* the grace's one-line hint over the ball, at its start */
    if(emp&&!t.fail){GB.hint-=wdt;if(GB.hint<=0){GB.hint=9;txt(GB.x,GB.y-GL_R-22,'Score the ball!',glCol(),15,1.6)}}else GB.hint=0;
    if((t.done||t.fail)&&!GB.out&&!GB.sink){GB.out=.3;RING.push({x:GB.x,y:GB.y,r0:GL_R,r1:GL_R+22,t:0,life:.3,col:BIOMES[Math.max(0,R.biome|0)].acc,w:3})}
    if(GB.out){GB.out-=wdt;if(GB.out<=0){GB.on=0;GB.out=0}for(const c of COM){c.glx=c.x;c.gly=c.y}return}
    if(GB.pop>0)GB.pop=Math.max(0,GB.pop-wdt);
    if(GB.sink>0){GB.sink-=wdt;GB.y+=GB.vy*wdt;if(GB.sink<=0){GB.sink=0;if(!t.done&&!t.fail)glPlace();else{GB.on=0}}for(const c of COM){c.glx=c.x;c.gly=c.y}return}
    if(GB.pop<.15)for(const c of COM)if(!c.dead)glComet(c,dt);
    for(const c of COM){c.glx=c.x;c.gly=c.y}
    const sp=Math.hypot(GB.vx,GB.vy),n=clamp(Math.ceil(sp*wdt/6),1,10),h=wdt/n;
    let goal=0;for(let i=0;i<n&&!goal;i++)goal=glMove(h);
    if(goal){glGoal(v);return}
    const f=Math.exp(-GL_F*wdt);GB.vx*=f;GB.vy*=f;
    const s2=Math.hypot(GB.vx,GB.vy);if(s2<5){GB.vx=GB.vy=0}
    if(s2>2){GB.rot+=s2*wdt/GL_R;GB.ang=Math.atan2(GB.vy,GB.vx)}
    if(!isFinite(GB.x)||!isFinite(GB.y)||GB.x<-GL_R||GB.x>AW+GL_R||GB.y<-GL_R*2||GB.y>AH+GL_R){glPlace();return}
    if(s2<15&&glInside()){GB.stk+=wdt;if(GB.stk>=1)glNudge()}else GB.stk=0},
  draw(c,v){
    if(!v||v.phase!=='fight')return;
    glDrawNet(c);
    if(GB.on)glDrawBall(c)},
  hud(v){return T('GOALS {0}/{1}',v.tr.n,v.tr.need)},
  reset(){GB.hint=0;GB.gr=0;GB.on=0;GB.vx=GB.vy=0;GB.pop=GB.sink=GB.out=GB.stk=0;GB.n=0;GB.kick=0;GB.hitT=-9}
};
/* the goal mouth: a blue toy frame (two posts, a crossbar) with an INK outline set into the top wall, a net inside */
function glNetPath(c,x,y,w,h){rrectC(c,x,y,w,h,3)}
function glDrawNet(c){
  const gx=GB.gx,hw=GL_W/2,top=-12,lo=lowFx();
  c.save();
  c.beginPath();c.rect(gx-hw,top,GL_W,GL_D-top);c.fillStyle='rgba(20,16,51,.55)';c.fill();
  /* the net: a diamond mesh, a slow sway (gT) */
  c.save();c.beginPath();c.rect(gx-hw,top,GL_W,GL_D-top);c.clip();
  c.beginPath();const sw=lo?0:Math.sin(gT*2.2)*1.5;
  for(let k=-hw-40;k<=hw+40;k+=11){c.moveTo(gx+k,top);c.lineTo(gx+k+(GL_D-top)+sw,GL_D);c.moveTo(gx+k,top);c.lineTo(gx+k-(GL_D-top)+sw,GL_D)}
  c.strokeStyle='rgba(191,224,255,.7)';c.lineWidth=1.4;c.stroke();c.restore();
  /* the goal line */
  c.beginPath();c.moveTo(gx-hw,GL_D);c.lineTo(gx+hw,GL_D);c.setLineDash([6,5]);c.strokeStyle='rgba(191,224,255,.85)';c.lineWidth=2;c.stroke();c.setLineDash([]);
  /* posts and crossbar */
  const P=(x,y,w,h)=>{c.save();c.translate(x,y);toyFlat(c,cc=>glNetPath(cc,-w/2,-h/2,w,h),{col:GL_COL,lw:2,drop:lo?0:2,side:'#1f5fd0'});c.restore()};
  P(gx,1,GL_W+GL_PR*2,6);
  P(gx-hw,(top+GL_D+GL_PR)/2,GL_PR*2,GL_D-top+GL_PR);
  P(gx+hw,(top+GL_D+GL_PR)/2,GL_PR*2,GL_D-top+GL_PR);
  c.restore()}
function glDrawBall(c){
  const acc=glCol(),lo=lowFx();
  let s=1,x=GB.x,y=GB.y;
  if(GB.pop>0){const u=1-GB.pop/.3-1;s=Math.max(.05,1+2.70158*u*u*u+1.70158*u*u)}/* ease-out-back pop-in */
  if(GB.sink>0)s=Math.max(.2,GB.sink/.35);
  if(GB.out>0)s=Math.max(.05,GB.out/.3);
  const r=GL_R*s;
  if(lo){c.beginPath();c.ellipse(x+3,y+r*.75,r*1.05,r*.42,0,0,TAU);c.fillStyle='rgba(0,0,0,.22)';c.fill()}
  else shadowAt(c,x+3,y+r*.7,r*1.2,r*.55,.42);
  tStamp(ballCell({ball:acc,side:toneS(acc,'s'),deep:toneS(acc,'b'),hi:toneH(acc,.5),band:0,r:GL_R}),x,y,r/TREF);
  /* the one curved stripe: a band round the ball seen from above; it rolls with travel (lowFx: fixed) */
  const ph=(lo?0:GB.rot)+1.1,k=Math.cos(ph)*(Math.sin(ph)<0?-1:1);
  c.save();c.translate(x,y);c.rotate(GB.ang);
  c.beginPath();c.arc(0,0,r-1,0,TAU);c.clip();
  c.beginPath();c.ellipse(0,0,Math.max(.6,r*Math.abs(k)),r,0,-Math.PI/2,Math.PI/2,k<0);
  c.strokeStyle=toneH(acc,-.38);c.lineWidth=Math.max(2,r*.28);c.lineCap='butt';c.stroke();
  c.restore();
  c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle=TC.ink;c.lineWidth=2.4;c.stroke()}
/* the clear waits for an open GOALS Trial only through its grace (game.js updSpawner; fsPredict asks with no arguments, so Final
   Strike does not fire on the last enemy while it is open): released at 2 goals (done), when the 40 s run out or GL_GR s after the
   last enemy (both trFail('time') in update). Never claims on any other wave, with the flag off, or outside the fight. No side effects. */
FSH.on('waveHold',()=>{const v=WV,t=v&&v.tr;return t&&t.k==='tr_goals'&&!t.done&&!t.fail&&v.phase==='fight'&&!v.boss&&v2r('trials')?1:0});
