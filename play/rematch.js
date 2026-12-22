'use strict';
/* Flickstorm 2.0 "Returning Boss Rule" (PLAN-2.0 7e P9 addition, video study 2026-12-21; flag rematch). Harder only.
   Endless runs on past the win at wave 30: Victory Laps, The Vortex at 40, and the four bosses again in BOSSES order every
   ten waves (spawnBoss: k = (w/10-1) % 4, cycle = floor((w/10-1) / 4)). Cycle 1 = waves 10-40, cycle 2 = 50 The Carrier,
   60 Prism Warden, 70 Eclipse, 80 The Vortex, cycle 3 = 90-120, and so on.
   From the second cycle a returning boss runs its OVERDRIVE rule (boss2.js) from the end of its entrance, without the
   OVERDRIVE warning; boss2's b2rmGo sets e.rm and the rule loops read it:
     second cycle (waves 50-80): half rate (e.rm = .5) until its OVERDRIVE notch, where the 1.2.60-and-2.0 tell and rule start
       as today (full rate). Half rate: HANGAR DROP a volley every 7 s (3.5 s), REFRACT turning 20 deg/s (40) with its beams
       2 s live / 2 s off (always live) and the orbit shields kept until the notch (OVERDRIVE takes them), TOTAL 8 s light then 4 s dark (8 dark / 4 light), CRUSHERS one side at a time (each
       slab every 8 s, 4 s apart; full: every 4 s, 2 s apart).
     third cycle on (wave 90+): full rate from the entrance (e.rm = 1), the notch's tell and rule as today.
   The name card's sub line reads "WAVE 50 BOSS · REMATCH" (REMATCH in gold; alone if both do not fit), once per wave; the
   rule's name pops over the boss in gold when it starts. Off: Boss Rush, the Daily Rift (and its practice), the Climb, a
   normal run before the win (it never reaches wave 50), v2off=rematch, and without boss2's OVERDRIVE (v2off=boss).
   No rnd(): HANGAR DROP's rematch volleys take their spots from a mulberry seeded by the wave (sim-deterministic); drawing
   and sound use no random numbers. The check: flickstorm-steam/tools/rematchchk.cjs. */
const RM={n:0,go:0,log:[]},RM_GOLD='#ffc21a';
const rmOn=()=>v2r('rematch')&&typeof b2odOn==='function'&&b2odOn()&&typeof b2rmGo==='function'&&!!R&&!!R.endless&&!R.rush&&!R.daily&&rMode()==='normal';
/* the boss cycle of boss wave w: 0 = the first meeting (waves 10-40), 1 = the first return (50-80), 2+ = later */
const rmCyc=w=>w>0&&w%10===0?Math.floor((w/10-1)/BOSSES.length):0;
FSH.on('bossSpawn',(e,w)=>{if(!rmOn()||!B2OLD[e.bid])return;const c=rmCyc(w);if(c<1)return;
  e.rmC=c;
  if(B2.card&&B2.card.w===w&&!B2.card.rm){B2.card.rm=T('REMATCH');RM.n++;if(RM.log.length<40)RM.log.push(w+':'+e.bid+':'+c)}});
FSH.on('update',()=>{
  for(const e of E){
    /* a rematch Prism Warden keeps its orbit shields, 3, and 4 from ENRAGED as in master (game.js grows them only while !e.odc) */
    if(e.rm&&!e.od&&e.bid==='prism'&&e.crys&&!e.dead){const nc=e.rage?4:3;if(e.crys.length!==nc)e.crys=Array.from({length:nc},(_,i)=>({a:i*TAU/nc,lh:0}))}
    if(!e.boss||e.dead||!e.rmC||e.rm||e.od||e.spawnT>0)continue;
    b2rmGo(e,e.rmC===1);RM.go++;
    const o=B2OD[e.bid],s=o?T(o.n):'';if(s)txt(e.x,e.y-e.r-22,s,RM_GOLD,15,1.4);
    sfx('b2od',{vol:.4,pitch:e.rmC===1?1.25:1.1})}});
/* How to play: one line after the OVERDRIVE rules */
FSH.on('howPages',(hp,hw)=>{if(!v2('rematch')||!v2('boss'))return;
  hp.push(hw('warn',T('<b>REMATCH.</b> In endless, from wave 50 a boss you meet again runs its OVERDRIVE rule from its entrance at half rate, and at full rate from its OVERDRIVE notch. From wave 90 it runs at full rate from the start.')))});
