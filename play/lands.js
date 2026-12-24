'use strict';
/* Flickstorm 2.0b "Roads" (cycle 83, lane R; PLAN-2.0 6 "Route rules (foundation)"): the route of lands a run plays.
   R.route: null = the identity route (Night Shallows, Frozen Rift, Ember Wastes, Void Garden, exactly 2.0.16); otherwise 4
   land indexes per slot (0-based, slot s = waves 10s+1..10s+10), unpicked slots -1. A normal run of a player with a win
   (G.wins >= 1) under v2r('lands') starts on [0,-1,-1,-1]: slot 0 is always Night Shallows. Cycle 84 (lane W, Bumper Works):
   the Land Gate after the wave-10 boss offers Bumper Works 4 and one of Frozen Rift 1 / Ember Wastes 2 (R.gateO: which one and
   the arch order are hashed at the run start), the gate after the wave-20 boss the two of {1,2,4} still unvisited, and slot 3
   is always Void Garden 3 (The Vortex stays the deepest boss). So a won run plays 4 of the 5 lands; the reachable routes are
   0,4,1,3 / 0,4,2,3 / 0,1,4,3 / 0,2,4,3 / 0,1,2,3 / 0,2,1,3. A run saved by 2.0.17 (R.gateO without 4) keeps its 2.0.17 rule
   (the gates offer {1,2,3}, slot 3 the last one), so a saved [0,1,3,2] plays on as saved. Never in the Daily Rift, Boss Rush,
   practice or the Climb.
   The draw uses NO rnd(): a mulberry hash of run-start values, so waves 1-10 play out the same per seed with the route on.
   Helpers in game.js: MAIN_BOSSES, SLOT_HP, slotOf, landOf, bossIdx, landHas (slot scaling lives in spawnBoss/buildHaz).
   API for the Land Gate screen (lane G, landgate.js): lnGateDue(), lnGateOpts(), lnGatePick(land), lnRouteLine().
   Test hooks: ?test&lands (or &v2) turns the route on for the profile rules; &route=0,a,b,c forces the whole route. */
const LN_LANDS=[1,2,3],LN_LANDS84=[1,2,4];
/* the lands the gates choose from: the cycle-84 rule, or 2.0.17's for a run that was saved with it */
const lnPool=()=>Array.isArray(R.gateO)&&R.gateO.indexOf(4)<0&&R.route.indexOf(4)<0&&R.route[3]!==3?LN_LANDS:LN_LANDS84;
/* the routes &route= accepts: the 6 cycle-84 roads, and every 2.0.17 shape (1,2,3 once each after 0) */
const LN_ROUTES=['0,4,1,3','0,4,2,3','0,1,4,3','0,2,4,3','0,1,2,3','0,2,1,3'];
/* the route is on for this run: a plain normal run (the forced &route needs no win, the profile rule does) */
function lnOn(force){if(!R||R.daily||R.rush||R.prac||rMode()!=='normal'||!v2r('lands'))return false;return force||(G.wins|0)>=1}
/* &route=0,a,b,c on a ?test page: one of the 6 cycle-84 roads, or a 2.0.17 one (starts with 0, holds 1,2,3 once each) */
function lnForced(){if(!TEST)return null;const m=location.search.match(/[?&]route=([0-9,]+)/);if(!m)return null;
  const r=m[1].split(',').map(Number);if(r.length!==4||r[0]!==0)return null;
  if(LN_ROUTES.indexOf(r.join(','))>=0||[1,2,3].every(l=>r.indexOf(l)>=1))return r;return null}
/* a 32-bit hash of values the run already holds at its start (no rnd() drawn) */
function lnHash(){let h=0x2545f491;const id=String(R.hero||'');let hc=0;for(let i=0;i<id.length;i++)hc=Math.imul(hc,31)+id.charCodeAt(i)|0;
  for(const x of [G.tot.runs|0,G.tot.ends|0,G.best|0,G.wins|0,G.tot.kills|0,R.ov|0,R.spG|0,R.heat|0,R.quick|0,hc]){h=Math.imul(h^(x|0),0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16}
  return h>>>0}
/* newRun (game.js, before the arena reset): a new run draws its route; a Continue keeps the saved one (a run saved before
   the route existed has none and resumes on the identity route) */
function lnNewRun(snap){
  if(snap){if(!Array.isArray(R.route)||R.route.length!==4||R.route[0]!==0||R.route.some(l=>!(l>=-1&&l<=4)))R.route=null;return}
  R.route=null;R.gateO=null;
  const f=lnForced();
  if(!lnOn(!!f))return;
  if(f){R.route=f.slice();return}
  const m=mulberry(lnHash());m();
  /* Void Garden, the deepest land, is never offered at a gate (cycle 83: a run with Void Garden in slot 1 read easier on
     ebot, +3.2 waves over the identity route; cycle 84: it is always slot 3). The first gate: Bumper Works and one of
     Frozen Rift / Ember Wastes (hashed), in a hashed order */
  const o=[4,m()<.5?1:2];
  if(m()<.5)o.reverse();
  R.route=[0,-1,-1,-1];
  R.gateO=o
}
/* the slot the next gate fills (1 or 2), -1 when none is pending */
function lnSlotDue(){if(!R||!R.route)return -1;return R.route[1]<0?1:R.route[2]<0?2:-1}
/* the inter phase must show the Land Gate now: the next wave starts slot 1 or 2 (11 / 21) and that slot is unpicked */
function lnGateDue(){if(!R||!R.route||R.endless)return false;const nw=R.wave+1;return (nw===11||nw===21)&&R.route[slotOf(nw)]<0}
/* the two lands the pending gate offers */
function lnGateOpts(){const s=lnSlotDue();if(s<0)return [];
  if(s===1)return (Array.isArray(R.gateO)&&R.gateO.length===2?R.gateO:LN_LANDS84.slice(0,2)).slice();
  return lnPool().filter(l=>R.route.indexOf(l)<0).slice(0,2)}
/* a pick writes the slot (picking slot 2 also fills slot 3 with the last land); an invalid pick is ignored */
function lnGatePick(land){const s=lnSlotDue();land=land|0;if(s<0||lnGateOpts().indexOf(land)<0)return;
  R.route[s]=land;
  if(s===2){const P=lnPool();R.route[3]=P===LN_LANDS?P.find(l=>R.route.indexOf(l)<0):3}
  if(G.seen)G.seen['land_'+land]=1;
  FSH.emit('landPick',land,s)
}
/* startWave: a slot that is still unpicked when its first wave starts (no gate screen showed) takes the first offer */
function lnEnsure(w){if(!R||!R.route)return;const s=slotOf(w);if(R.route[s]>=0)return;
  for(let k=0;k<2&&R.route[s]<0;k++){const o=lnGateOpts();if(!o.length)break;lnGatePick(o[0])}}
/* the run-over line: the lands this run played, in order ('' on the identity route) */
function lnRouteLine(){if(!R||!R.route)return '';const n=R.wave>40?4:Math.min(4,slotOf(Math.max(1,R.wave))+1);
  return R.route.slice(0,n).filter(l=>l>=0).map(l=>T(BIOMES[l].name)).join(' > ')}
/* boss records (G.rec.bp): a boss off its home slot keys by boss and slot ('eclipse@1'), so it never compares with its
   home fight; at home (and on the identity route) the 2.0.16 key 'w20' stays. Endless waves add '/w' */
function lnBpKey(v){if(!R||!R.route||!v||!v.boss)return '';const s=slotOf(v.w),k=v.twin?landBoss(R.route[2]):bossIdx(v.w);if(k<0||k===s)return '';
  return BOSSES[k].id+'@'+s+(v.twin?'t':'')+(v.w>40?'/'+v.w:'')}
/* a boss off its home slot (earlier or later: harder only): DESPERATION at 40% health (OVERDRIVE at 25% is boss2.js's own sd rule) */
FSH.on('phases',(l,b,sd)=>{if(!(sd>0))return;for(const p of l)if(p.k==='desp')p.at=Math.min(p.at,60)});
