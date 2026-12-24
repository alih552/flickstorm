'use strict';
/* Flickstorm content: enemies, bosses, heroes, workshop, cards, missions, regions. Icons are keys into icons.js. */

const BIOMES=[
  {name:'Night Shallows',bg:'#182038',bg2:'#222c4c',acc:'#7c9cff',dust:'#aab8ff'},
  {name:'Frozen Rift',   bg:'#12303a',bg2:'#1b414d',acc:'#6fd6e8',dust:'#d6f6ff'},
  {name:'Ember Wastes',  bg:'#33191a',bg2:'#452224',acc:'#ff8552',dust:'#ffb347'},
  {name:'Void Garden',   bg:'#15301f',bg2:'#1e422b',acc:'#7ddc74',dust:'#c8ffd0'},
];
/* lands (cycle 84): land 4, a route land after a first win (lane W; its floor is toy.js FLOOR[4]) */
BIOMES[4]={name:'Bumper Works',  bg:'#172a38',bg2:'#213a4c',acc:'#ffc21a',dust:'#fff2b8'};

/* enemy archetypes; hp is at wave 1 and scales with hpMul(wave) */
const EN={
  mite:    {name:'Mote',     r:9, hp:6,  spd:70, cost:1,   xp:1,  gold:.22,col:'#9b5cff',w0:1, wt:6,  ai:'chase',dmg:1,mass:1,  d:'Comes in crowds. One clean hit pops it.'},
  runner:  {name:'Dart',     r:8, hp:5,  spd:122,cost:1.2, xp:1,  gold:.25,col:'#ff4aa6',w0:3, wt:3,  ai:'zig',  dmg:1,mass:.8, d:'Fast. Zig-zags at you.'},
  spitter: {name:'Gunner',   r:12,hp:14, spd:52, cost:3,   xp:3,  gold:.7, col:'#ffc21a',w0:2, wt:2,  ai:'kite', dmg:1,mass:1.4,d:'Keeps its distance and fires slow orbs. Smash orbs while you are fast.'},
  brute:   {name:'Anvil',    r:22,hp:46, spd:36, cost:5,   xp:6,  gold:2,  col:'#ff8a1e',w0:4, wt:1.4,ai:'chase',dmg:1,mass:4,  d:'Heavy. You bounce off it until it breaks.'},
  bomber:  {name:'Bomber',   r:13,hp:10, spd:56, cost:2.2, xp:2,  gold:.6, col:'#ff3d4a',w0:5, wt:1.6,ai:'chase',dmg:1,mass:1.2,d:'Explodes when it dies, hurting nearby enemies, and you if you are slow.'},
  dasher:  {name:'Lancer',   r:12,hp:16, spd:46, cost:3,   xp:3,  gold:.8, col:'#29a3ff',w0:6, wt:1.4,ai:'dash', dmg:1,mass:1.3,d:'Aims a line, then lunges along it.'},
  splitter:{name:'Splitter', r:16,hp:22, spd:48, cost:4,   xp:3,  gold:1,  col:'#d94dff',w0:7, wt:1.2,ai:'chase',dmg:1,mass:2,  d:'Splits into three Motes.'},
  warden:  {name:'Warden',   r:15,hp:28, spd:40, cost:4,   xp:4,  gold:1.2,col:'#4a5cff',w0:9, wt:1.1,ai:'chase',dmg:1,mass:2.5,shield:1,d:'Its shield always faces you. Bank a shot off a wall, or freeze or stun it, to hit it from behind.'},
  thorn:   {name:'Thorn',    r:13,hp:18, spd:24, cost:3,   xp:3,  gold:1,  col:'#ff3046',w0:11,wt:.9, ai:'drift',dmg:1,mass:3,  thorn:1,d:'Spiky. Hitting it hurts you unless your hit kills it.'},
  shaman:  {name:'Mender',   r:12,hp:18, spd:44, cost:4,   xp:4,  gold:1.3,col:'#2ee6b0',w0:12,wt:.7, ai:'kite', dmg:1,mass:1.3,heal:1,d:'Heals nearby enemies. Kill it first.'},
  totem:   {name:'Pylon',    r:16,hp:40, spd:0,  cost:5,   xp:5,  gold:1.5,col:'#b08cff',w0:14,wt:.6, ai:'still',dmg:1,mass:99,ring:1,d:'Fires rings of orbs.'},
  seer:    {name:'Seer',     r:13,hp:22, spd:40, cost:4,   xp:4,  gold:1.2,col:'#ff8ad8',w0:14,wt:.8, ai:'kite', dmg:1,mass:1.4,d:'Charges a laser at you. Beams hurt even when you are fast, so dodge the line.'},
  orbiter: {name:'Orbiter',  r:12,hp:22, spd:95, cost:4,   xp:4,  gold:1.2,col:'#ff6f1a',w0:16,wt:.8, ai:'orbit',dmg:1,mass:1.4,d:'Circles you and fires bursts inward. Cut across its orbit.'},
  leech:   {name:'Drain',    r:9, hp:9,  spd:138,cost:2,   xp:2,  gold:.5, col:'#4a5270',w0:17,wt:1.1,ai:'chase',dmg:0,mass:.8, leech:1,d:'Fast. If it touches you while you are slow, it steals a flick charge.'},
  phantom: {name:'Phantom',  r:13,hp:26, spd:62, cost:4,   xp:4,  gold:1.3,col:'#a9b8ff',w0:19,wt:.8, ai:'chase',dmg:1,mass:1.6,d:'Fades out every few seconds. While faded it cannot be hit or hurt you. Time your shot.'},
  golden:  {name:'Bounty',   r:10,hp:22, spd:150,cost:0,   xp:8,  gold:22, col:'#ffd030',w0:2, wt:0,  ai:'flee', dmg:0,mass:1,  d:'Quick and shy. Catch it before it escapes for a pile of gold.'},
};
/* six more kinds. intro: the first meeting shows the description as a toast. mx: the most that arrive in one group. A crawler's cost is for its whole chain (see crawlLen in game.js) */
Object.assign(EN,{
  crawler:{name:'Convoy',  r:9,intro:1, hp:7,  spd:66, cost:6.6,xp:1,  gold:.22,col:'#ffa21a',w0:8, wt:.9, ai:'snake', dmg:1,mass:1.2,mx:2,d:'A line of linked segments that follows its lead piece. Break it in the middle and the back part carries on by itself.'},
  nest:   {name:'Foundry', r:17,intro:1,hp:34, spd:0,  cost:5.5,xp:5,  gold:1.5,col:'#d98c3f',w0:10,wt:.75,ai:'nest',  dmg:0,mass:99, mx:1,d:'Releases a Mote every few seconds until you break it. It swells before each one.'},
  hopper: {name:'Lander',  r:13,intro:1,hp:20, spd:60, cost:3.5,xp:3,  gold:.9, col:'#17b3a0',w0:13,wt:.9, ai:'hop',   dmg:1,mass:1.6,mx:3,d:'Launches itself at the ring it marks on the ground. You cannot hit it in the air. Its landing hurts a slow comet inside the ring.'},
  lurker: {name:'Sentry',  r:14,intro:1,hp:30, spd:150,cost:4,  xp:4,  gold:1.2,col:'#6b7388',w0:15,wt:.8, ai:'lurk',  dmg:1,mass:3,  mx:3,d:'Stands still while you are fast. It rushes at you the moment you slow down or aim.'},
  bastion:{name:'Bastion', r:14,intro:1,hp:34, spd:34, cost:5,  xp:5,  gold:1.5,col:'#5a74b0',w0:18,wt:.7, ai:'escort',dmg:1,mass:3,  mx:1,d:'Its dome shields every other enemy inside it. Break the Bastion first.'},
  mortar: {name:'Mortar',  r:13,intro:1,hp:20, spd:38, cost:4.5,xp:4,  gold:1.3,col:'#d2553a',w0:20,wt:.7, ai:'mortar',dmg:1,mass:1.8,mx:2,d:'Lobs shells at marked circles. A shell burst hurts a slow comet, and any enemy inside it.'},
});
const hpMul=w=>(1+.13*(w-1)+.0055*(w-1)*(w-1)+.00015*Math.pow(w-1,3))*(w>30?Math.pow(1.075,w-30):1);
/* visible power (1.2.1): the small crowd kinds grow far more slowly (about x3.9 by wave 30 instead of x13), so a strong build visibly
   mows them down. The spawner sends more of them for the same budget (fodCost), each worth less XP and gold, so a wave pays the same */
const FOD={mite:1,runner:1,crawler:1},FOD_K=.53,fodHp=w=>Math.pow(hpMul(w),FOD_K),fodCost=w=>Math.sqrt(fodHp(w)/hpMul(w));

const BOSSES=[
  {id:'queen',  name:'The Carrier', hp:380,r:46,col:'#c77dff',spd:34,d:'Launches Motes and fires rings. Bank shots off walls deal bonus damage to bosses.'},
  {id:'prism',  name:'Prism Warden',hp:480,r:38,col:'#7ff6ff',spd:24,d:'Crystal shields orbit it. Laser beams hurt even when you are fast.'},
  {id:'eclipse',name:'Eclipse',     hp:640,r:42,col:'#ff5d8f',spd:30,d:'Teleports and fires spirals.'},
  {id:'maw',    name:'The Vortex',  hp:780,r:50,col:'#ff4a3c',spd:22,d:'Endless mode. Pulls you in, then crushes slow comets. Takes +50% damage while pulling.'},
  /* lane E (cycle 84): the Bumper Works boss, home slot 1 (engine.js); index 4 = its land; never in Boss Rush (MAIN_BOSSES stays 4) */
  {id:'engine', name:'The Flipper Engine',hp:480,r:26,col:'#3d8bff',spd:0,home:1,d:'A toy machine behind shutters. Knock down its 3 targets with fast hits to open the core, smash its pucks, and use the triple comet.'},
];

const HEROES={
  nova: {name:'Nova', col:'#7ff6ff',d:'Balanced comet. Steady and reliable.',cost:0,unlock:'',ach:()=>true},
  ember:{name:'Ember',col:'#ff8a3c',d:'Starts with Wildfire. Fire burns 50% hotter. −1 heart.',cost:400,unlock:'Reach wave 10',ach:g=>g.best>=10,start:['fire'],f:s=>{s.maxHp-=1;s.fireMul*=1.5}},
  volt: {name:'Volt', col:'#ffe95c',d:'Starts with Arc Coil and +1 flick charge. −15% damage.',cost:900,unlock:'Make a 30 chain',ach:g=>g.bestChain>=30,start:['arc'],f:s=>{s.power*=.85;s.charges+=1}},
  titan:{name:'Titan',col:'#ff6b8a',d:'Huge and heavy: +45% damage, +1 heart, bigger body. −1 charge, −12% speed.',cost:1600,unlock:'Beat the wave 20 boss',ach:g=>g.best>20,f:s=>{s.power*=1.45;s.maxHp+=1;s.r=19;s.charges-=1;s.vmax*=.88}},
  rico: {name:'Rico', col:'#9dff7a',d:'Pinball pro. Every normal wave has bumpers, plus 2 extra. Banked hits deal +30% damage. −1 heart.',cost:2000,unlock:'Bounce 1,500 times',ach:g=>g.tot.bounces>=1500,f:s=>{s.maxHp-=1;s.bankMul=1.3}},
  sage: {name:'Sage', col:'#fff0b0',d:'Starts with a random relic. Relic choices show one extra option. −1 flick charge.',cost:3000,unlock:'Pick 5 relics',ach:g=>(g.tot.relics||0)>=5,start:['randrelic'],f:s=>{s.charges-=1}},
  jinx: {name:'Jinx', col:'#c58bff',d:'+25 luck and +12% crit. Starts with a Mystery card. −1 heart.',cost:2600,unlock:'Open 12 chests',ach:g=>g.tot.chests>=12,start:['mystery'],f:s=>{s.luck+=25;s.crit+=.12;s.maxHp-=1}},
};

const WS=[
  {id:'pow',   name:'Core Power', i:'power',max:10,base:40,  gr:1.42,d:l=>T('+{0} damage',8*l+'%')},
  {id:'dyn',   name:'Dynamo',     i:'regen',max:5, base:70,  gr:1.6, d:l=>T('+{0}% charge refill speed',10*l)},
  {id:'lens',  name:'Time Lens',  i:'focus',max:4, base:60,  gr:1.7, d:l=>T('+{0}% slow-mo time',20*l)},
  {id:'luck',  name:'Fortune',    i:'luck',max:6, base:90,  gr:1.55,d:l=>T('+{0} luck (better cards, crits, drops)',5*l)},
  {id:'mag',   name:'Magnetism',  i:'magnet',max:4, base:50,  gr:1.6, d:l=>T('+{0} pickup range',15*l+'%')},
  {id:'greed', name:'Greed',      i:'greed',max:8, base:60,  gr:1.48,d:l=>T('+{0} gold',10*l+'%')},
  {id:'hull',  name:'Hull',       i:'hull',max:3, base:320, gr:2.5, d:l=>TN('+{n} max heart|+{n} max hearts',l)},
  {id:'cap',   name:'Capacitor',  i:'cap',max:2, base:550, gr:3,   d:l=>TN('+{n} flick charge|+{n} flick charges',l)},
  {id:'reroll',name:'Reroll',     i:'reroll',max:3, base:150, gr:2,   d:l=>TN('{n} free card reroll per run|{n} free card rerolls per run',l)},
  {id:'start', name:'Head Start', i:'start',max:2, base:260, gr:3,   d:l=>TN('Start each run with {n} random card|Start each run with {n} random cards',l)},
  {id:'path',  name:'Pathfinder', i:'path',max:3, base:140, gr:1.9, d:l=>T('+{0}% chance of a ??? door, +{1}% door gold',10*l,15*l)},
  {id:'relic', name:'Relic Sense',i:'relicsense',max:1, base:900, gr:1,   d:()=>T('Boss relic choices show 4 options instead of 3')},
  {id:'revive',name:'Second Wind',i:'revive',max:1, base:1400,gr:1,   d:()=>T('Once per run, revive with 2 hearts')},
];
const wsCost=(w,l)=>Math.round(w.base*Math.pow(w.gr,l));

/* ---------- cards ----------
   k: s = stat (a hidden size tier is rolled, magnitude x TM), a = ability (levels), c = curse, f = fusion, h = heal, m = mystery
   r: how often an ability is offered (1 common, 2 scarce). Players never see a rarity: no label, colour or sound ranks one card above another. */
const TM=[1,1.6,2.4,3.6];
const fuelW=()=>{const c=R&&R.cards&&R.cards.fuel;return c&&c.w!=null?c.w:4};
const burnB=()=>{const c=R&&R.cards&&R.cards.burn;return c&&c.b!=null?c.b:60};
const CARDS={
  power: {k:'s',n:'Heavy Core', d:m=>T('+{0} damage',pc(.18*m)),f:(s,c)=>{s.power*=1+.18*c.m}},
  speed: {k:'s',n:'Overdrive',  d:m=>T('+{0} flick speed and +{1} damage',pc(.07*m),pc(.04*m)),f:(s,c)=>{s.vmax*=1+.07*c.m;s.power*=1+.04*c.m}},
  crit:  {k:'s',n:'Keen Edge',  d:m=>T('+{0} critical hit chance',pc(.05*m)),f:(s,c)=>{s.crit+=.05*c.m}},
  critx: {k:'s',n:'Lethality',  d:m=>T('Critical hits deal +{0} more damage',pc(.35*m)),f:(s,c)=>{s.critx+=.35*c.m}},
  regen: {k:'s',n:'Dynamo',     d:m=>T('Flick charges refill {0} faster',pc(.15*m)),f:(s,c)=>{s.regen*=1+.15*c.m}},
  focus: {k:'s',n:'Time Lens',  d:m=>T('+{0} slow-mo time and refill',pc(.3*m)),f:(s,c)=>{s.focus*=1+.3*c.m;s.focusRegen*=1+.3*c.m}},
  magnet:{k:'s',n:'Attractor',  d:m=>T('+{0} pickup range',pc(.35*m)),f:(s,c)=>{s.magnet*=1+.35*c.m}},
  luck:  {k:'s',n:'Clover',     d:m=>T('+{0} luck: better cards, more crits and drops',Math.round(7*m)),f:(s,c)=>{s.luck+=7*c.m}},
  greed: {k:'s',n:'Midas',      d:m=>T('+{0} gold',pc(.2*m)),f:(s,c)=>{s.gold*=1+.2*c.m}},
  xp:    {k:'s',n:'Insight',    d:m=>T('+{0} XP',pc(.12*m)),f:(s,c)=>{s.xp*=1+.12*c.m}},
  glide: {k:'s',n:'Slipstream', d:m=>T('You glide {0} farther and stay fast longer',pc(.1*m)),f:(s,c)=>{s.drag*=1/(1+.1*c.m)}},
  size:  {k:'s',n:'Mass',       d:m=>T('+{0} comet size and +{1} damage',pc(.08*m),pc(.05*m)),f:(s,c)=>{s.r*=1+.08*c.m;s.power*=1+.05*c.m}},

  cap:      {k:'a',r:1,max:3,n:'Capacitor',  d:()=>T('+1 flick charge (up to 8 in all)'),f:(s,c)=>{s.charges+=c.n}},
  hull:     {k:'a',r:1,max:3,n:'Hull Plating',d:()=>T('+1 max heart and heal 1'),f:(s,c)=>{s.maxHp+=c.n}},
  ricochet: {k:'a',r:1,max:5,n:'Ricochet',   d:l=>T('Each wall or bumper bounce adds +{0}% damage until your next flick (up to 8 bounces)',12*l)},
  momentum: {k:'a',r:1,max:5,n:'Momentum',   d:l=>T('+{0}% damage per kill in your current chain (up to 60 kills)',2*l)},
  arc:      {k:'a',r:1,max:5,n:'Arc Coil',   d:l=>TN('Hits zap {n} nearby enemy for {0}% damage|Hits zap {n} nearby enemies for {0}% damage',1+Math.floor(l/2),30+8*l)},
  fire:     {k:'a',r:1,max:5,n:'Wildfire',   d:l=>T('While fast you leave fire that burns for {0}% damage per second',35+15*l)},
  shards:   {k:'a',r:1,max:5,n:'Splinters',  d:l=>TN('Kills fire {n} splinters for 45% damage',l+1)},
  moons:    {k:'a',r:1,max:5,n:'Moons',      d:l=>TN('{n} moon orbits you for 50% damage, even while you are slow|{n} moons orbit you for 50% damage, even while you are slow',l)},
  shock:    {k:'a',r:1,max:5,n:'Impact Wave',d:l=>T('When you slow down, a shockwave deals {0}% damage and stuns',60+20*l)},
  frost:    {k:'a',r:1,max:4,n:'Frostbite',  d:l=>T('Hits chill enemies (−40% speed). Chilled enemies take +{0}% damage from comet hits',10*l)},
  venom:    {k:'a',r:1,max:5,n:'Toxin',      d:l=>T('Hits poison for {0}% damage per second for 3s (stacks 3×)',20*l)},
  twin:     {k:'a',r:2,max:3,n:'Twin Comet', d:l=>l<2?T('A ghost comet flies beside you (60% damage)'):l<3?T('Two ghost comets (80% damage)'):T('Ghost comets deal 100% damage')},
  detonate: {k:'a',r:2,max:4,n:'Detonator',  d:l=>T('Wall and bumper bounces explode for {0}% damage',50+25*l)},
  reaper:   {k:'a',r:2,max:3,n:'Reaper',     d:l=>T('Hits execute non-boss enemies below {0}% HP',10+5*l)},
  aegis:    {k:'a',r:2,max:3,n:'Aegis',      d:l=>T('A bubble blocks one hit. Recharges in {0}s',25-5*l)},
  siphon:   {k:'a',r:2,max:3,n:'Siphon',     d:l=>TN('Heal 1 heart every {n} kills',[0,45,35,25][l])},
  phase:    {k:'a',r:2,max:3,n:'Phase Core', d:l=>T('{0}% chance to pierce an enemy that survives instead of bouncing off',20*l)},
  kcharge:  {k:'a',r:2,max:3,n:'Perpetual',  d:l=>TN('Every {n} kills in one chain refund a flick charge',[0,7,5,3][l])},
  star:     {k:'a',r:2,max:3,n:'Lucky Star', d:l=>T('Kills have a {0}% chance to burst into a shower of gold and XP (luck raises it)',l)},
  hole:     {k:'a',r:2,max:3,n:'Singularity',d:l=>TN('Every {n} chain kills opens a black hole that pulls and shreds enemies',[0,10,7,5][l])},

  mend:     {k:'a',r:1,max:3,n:'Rejuvenate', d:l=>[0,T('Clearing every 4th wave heals 1 heart'),T('Clearing every 3rd wave heals 1 heart'),T('Clearing every 2nd wave heals 1 heart')][l]},
  boom:     {k:'a',r:2,max:3,n:'Boomerang',  d:l=>T('Once per flick, when you slow down you snap back toward your launch point at {0}% speed',[0,60,80,100][l])},
  /* Afterburner (1.2.38): costs 1 max heart while held (it comes back, unhealed, when the card burns out); +60% damage that loses 10 points after each wave you clear and burns out at 0 (burnTick in game.js); one held at a time */
  burn:     {k:'a',r:1,max:1,n:'Afterburner',d:()=>T('+{0}% damage but 1 less max heart. 10 less damage after each wave you clear. Burns out at 0',burnB()),f:(s,c)=>{s.power*=1+(c.b==null?60:c.b)/100;s.maxHp-=1}},
  /* Flash Fuel (1.2.43): +2 flick charges for 4 waves (fuelTick in game.js counts the clears); the price: charges refill 30% slower while held; one held at a time */
  fuel:     {k:'a',r:1,max:1,n:'Flash Fuel',d:()=>T('+2 flick charges, but they refill 30% slower. Burns out in {0} waves',fuelW()),f:s=>{s.charges+=2;s.regen*=.7}},
  magnetar: {k:'a',r:1,max:4,n:'Magnetar',   d:l=>T('While fast, you pull nearby enemies toward you (range {0})',70+20*l)},

  icewalk:  {k:'a',r:1,max:2,haz:'ice', n:'Frostwalker',d:l=>T('Enemies inside ice fields take +{0}% damage and are chilled',30*l)},
  lavaborn: {k:'a',r:1,max:1,haz:'vent',n:'Lavaborn',  d:()=>T('Lava vents never hurt you and their eruptions deal triple damage')},
  warpcore: {k:'a',r:2,max:1,haz:'portal',n:'Warp Core',d:()=>T('Flying through a portal refunds a flick charge and fires 5 splinters')},
  slingshot:{k:'f',r:3,max:1,n:'Gravity Sling',req:['boom','magnetar'],d:()=>T('Boomerang snaps back at 130% speed and refunds a charge. Magnetar range doubles')},
  storm:    {k:'f',r:3,max:1,n:'Thunderstorm', req:['arc','momentum'],d:()=>T('Zaps jump 3 more times and grow stronger with your chain')},
  /* Last Light (1.2.40): +2 STORM per kill until the next boss falls; that boss spawns with 25% more health (spawnBoss); the card goes when it falls (lightOut in game.js); one held; never offered on a boss wave or in Boss Rush */
  light:    {k:'a',r:1,max:1,n:'Last Light',d:()=>T('+2 STORM per kill until the next boss falls. That boss has 25% more health')},
  inferno:  {k:'f',r:3,max:1,n:'Inferno',      req:['fire','detonate'],d:()=>T('Fire burns twice as hot. Wall explosions leave big fire pools')},
  constel:  {k:'f',r:3,max:1,n:'Constellation',req:['twin','shards'],d:()=>T('+1 ghost comet. Ghost kills fire splinters too')},
  horizon:  {k:'f',r:3,max:1,n:'Event Horizon',req:['moons','hole'],d:()=>T('Double moons. Moons drag in gold and XP. Black holes every 3 chain kills')},
  plague:   {k:'f',r:3,max:1,n:'Plague Reaper',req:['venom','reaper'],d:()=>T('Poisoned enemies are executed below 30% HP and spread poison when they die')},
  perpetuum:{k:'f',r:3,max:1,n:'Perpetuum',    req:['kcharge','ricochet'],d:()=>T('Each wall or bumper bounce has a 30% chance to refund a flick charge')},
  glacier:  {k:'f',r:3,max:1,n:'Glacier',      req:['frost','shock'],d:()=>T('Shockwaves freeze enemies for 2s. Frozen enemies take +50% damage from comet hits')},
  /* Piercer (1.2.48): Phase Core + Ricochet. Phase Core pierces 20 points more often; each pierce counts as a bounce for Ricochet (pierceHit in game.js) */
  pierce:   {k:'f',r:3,max:1,n:'Piercer',      req:['phase','ricochet'],d:()=>T('Phase Core pierces 20% more often. Each enemy you pierce counts as a bounce for Ricochet')},
  /* Shooting Star (1.2.51): Lucky Star + Splinters. Lucky Star bursts come twice as often (STAR_X in game.js); picking up a star fires STAR_SHD splinters in a ring */
  sstar:    {k:'f',r:3,max:1,n:'Shooting Star',req:['star','shards'],d:()=>T('Lucky Star bursts come twice as often. Picking up a star fires 8 splinters all around you')},
  /* Full Blast (1.2.58): Capacitor + Impact Wave. A flick made with every charge full fires the Impact Wave where you launch (fullBlast in game.js); not during STORM */
  fblast:   {k:'f',r:3,max:1,n:'Full Blast',   req:['cap','shock'],d:()=>T('A flick made with all your charges full fires an Impact Wave where you launch')},
  backlash: {k:'f',r:3,max:1,n:'Backlash',     i:'shield',req:['aegis','siphon'],d:()=>T('Every kill recharges your Aegis bubble 1s sooner. When the bubble breaks it bursts for 250% damage and stuns enemies around you')},

  glass:    {k:'c',max:1,n:'Glass Cannon',d:()=>T('+60% damage. Max hearts −2'),f:s=>{s.power*=1.6;s.maxHp-=2}},
  fools:    {k:'c',max:1,n:"Fool's Gold", d:()=>T('+80% gold and +15 luck. Enemies have +25% HP'),f:s=>{s.gold*=1.8;s.luck+=15;s.enemyHp*=1.25}},
  reckless: {k:'c',max:1,n:'Reckless',    d:()=>T('+25% speed and damage. Slow-mo time −50%'),f:s=>{s.vmax*=1.25;s.power*=1.25;s.focus*=.5}},
  pact:     {k:'c',max:1,n:'Blood Pact',  d:()=>T('+2 flick charges. Max hearts −1'),f:s=>{s.charges+=2;s.maxHp-=1}},
  hunted:   {k:'c',max:1,n:'Hunted',      d:()=>T('+50% XP and +30% gold. Non-boss enemies move 15% faster'),f:s=>{s.xp*=1.5;s.gold*=1.3;s.enemySpd*=1.15}},

  patch:    {k:'h',n:'Patch Kit',d:()=>T('Heal 2 hearts')},
  mystery:  {k:'m',n:'Mystery',  d:()=>T('A face-down card. Usually great, sometimes cursed.')},
};

/* ---------- missions ---------- */
const MT=[
  {k:'kills', t:n=>TN('Destroy {0} enemies',n,fmt(n)),       n:[150,400,900,2000,4000],stat:'kills'},
  {k:'chain', t:n=>T('Make a {0} chain',n),               n:[12,20,30,45,70],best:1},
  {k:'wave',  t:n=>T('Reach wave {0}',n),                 n:[6,10,15,21,28,35],best:1},
  {k:'chests',t:n=>TN('Open {n} chest|Open {n} chests',n),                n:[1,3,6,12],stat:'chests'},
  {k:'bounce',t:n=>TN('Bounce off walls {0} times',n,fmt(n)),n:[80,250,600,1500],stat:'bounces'},
  {k:'gold',  t:n=>T('Collect {0} gold',fmt(n)),          n:[200,600,1500,4000],stat:'gold'},
  {k:'crits', t:n=>TN('Land {0} critical hits',n,fmt(n)),    n:[40,150,400,1000],stat:'crits'},
  {k:'boss',  t:n=>TN('Defeat {n} boss|Defeat {n} bosses',n),  n:[1,2,4,8],stat:'bosses'},
  {k:'level', t:n=>T('Reach level {0} in one run',n),     n:[6,10,14,18,24],best:1},
  {k:'risky', t:n=>TN('Clear {n} dangerous or ??? paths',n),n:[3,6,10,16],stat:'risky'},
  {k:'perfect',t:n=>TN('Land {0} PERFECT re-flicks',n,fmt(n)),n:[10,30,70,150],stat:'perfects'},
  {k:'nohit', t:n=>TN('Clear {n} waves in a row without getting hit',n),n:[2,4,6,9],best:1},
];

/* ---------- rift events (random wave modifiers) ---------- */
const EVT={
  gold:  {n:'GOLD RUSH',  d:'double gold, and a Bounty to catch',col:'#ffd25a'},
  swarm: {n:'SWARM',      d:'way more enemies, but fragile',col:'#b48cff'},
  frenzy:{n:'FRENZY',     d:'faster enemies, +60% XP and gold',col:'#ff5d8f'},
  giant: {n:'GIANTS',     d:'huge enemies and an extra elite',col:'#ff8a4c'},
  static:{n:'STATIC',     d:'STORM charges 3× faster',col:'#ffe95c'},
  lucky: {n:'LUCKY STARS',d:'+40 luck this wave',col:'#9dff7a'},
};

/* ---------- Daily Rift twists ---------- */
const DMODS=[
  {id:'events',n:'Rift Storm',   d:'Every wave from wave 2 has a rift event'},
  {id:'elites',n:'Royal Court',  d:'Extra elites every wave from wave 3: chests galore'},
  {id:'glass', n:'Glass Comet',  d:'Only 2 hearts, but +80% damage'},
  {id:'speed', n:'Overclock',    d:'Non-boss enemies 25% faster, +50% gold'},
  {id:'luck',  n:'Fortune Rift', d:'+50 luck, but enemies have +40% HP'},
  {id:'swarm', n:'Endless Swarm',d:'Every wave is a swarm'},
  {id:'pinball',n:'Pinball Rift',d:'Extra bumpers every wave, +40% bank shot damage'},
  {id:'warp',  n:'Warp Rift',    d:'Portals in every wave'},
  {id:'lava',  n:'Lava Rift',    d:'Lava vents in every wave, +30% gold'},
];

/* ---------- Rift Paths: pick the next wave's door (threat + reward) ---------- */
EVT.royal={n:'ROYAL COURT',d:'two extra elites, each drops a chest',col:'#ffd25a'};
EVT.hunt ={n:'HUNTERS',   d:'Lancers and Seers everywhere',col:'#5ce1ff'};
/* Chain Reaction (1.2.23): dangerous and ??? doors only, from wave 4, never in the Daily Rift. Every enemy bursts when it falls */
EVT.blast={n:'CHAIN REACTION',d:'every enemy bursts when it falls. Stay fast near the blasts',col:'#ffa53c'};
const BLAST_R=62,blastOk=n=>n>=4&&!(R&&(R.daily||R.rush));
/* Echoes (1.2.28): dangerous and ??? doors only, from wave 6, never in the Daily Rift or Boss Rush. A fallen enemy (not a boss, Bounty,
   Bomber, small spawn or an echo) rises once more 0.45 s later as a faint echo: Mote-sized, 35% of its health, no gold, 30% of its XP.
   More to break (harder), but every echo is another chain link. At most ECHO_MAX alive at once */
EVT.echo={n:'ECHOES',d:'every fallen enemy rises once more as a faint echo. Break those too',col:'#8fe3ff'};
const ECHO_MAX=24,echoOk=n=>n>=6&&!(R&&(R.daily||R.rush));
/* Daring (1.2.26): every 3rd dangerous path in a row pays a second big reward when its wave is cleared. A ??? door keeps the streak
   going (it neither adds to it nor ends it), a calm path ends it. R.dare = dangerous paths taken in the current streak (0-2).
   Not in the Daily Rift, Boss Rush or under the Open Doors omen (every door is dangerous there) */
const DARE_N=3,dareOk=()=>!!R&&!R.daily&&!R.rush&&!om('doors');
const DOOR_LO=['purse','spring','fate','insight'],DOOR_HI=['chest','card','mystery','hoard','storm'];
const DOOR_REW={
  purse:  {n:'Purse',     i:'purse',d:w=>T('+{0} gold',Math.round((12+w*2.5)*(S?S.gold:1)*(1+.15*(wsR().path||0))))},
  spring: {n:'Spring',    i:'heart',d:()=>T('Heal 2 hearts')},
  fate:   {n:'Fate',      i:'reroll',d:()=>T('+2 card rerolls')},
  insight:{n:'Insight',   i:'xp',d:()=>T('Half a level of XP')},
  chest:  {n:'Chest',     i:'chest',d:()=>T('A chest to open')},
  card:   {n:'Bonus card',i:'card',d:()=>T('An extra card pick')},
  mystery:{n:'Mystery',   i:'mystery',d:()=>T('A mystery card')},
  hoard:  {n:'Hoard',     i:'greed',d:w=>T('+{0} gold',Math.round((35+w*6)*(S?S.gold:1)*(1+.15*(wsR().path||0))))},
  storm:  {n:'Storm',     i:'bolt',d:()=>T('A full STORM meter')},
  /* paid by a surprise wave only (no door offers it) */
  lvl:    {n:'Level up',  i:'xp',d:()=>T('One full level')},
};

/* ---------- surprise waves: rare waves that break one rule and say so in their banner. Never in the Daily Rift or Boss Rush.
   rw: the reward paid when the wave is cleared (a DOOR_REW id; the Vault pays with its own chests) ---------- */
const SURP={
  shower:{n:'COMET SHOWER',d:'Stones fall on the marks. Knock enemies in!',col:'#ffcf3f',rw:'chest'},
  still: {n:'STILL WAVE',  d:'Enemies freeze while you are fast',col:'#9fd8ff',rw:'card'},
  vault: {n:'VAULT',       d:'Break each Pylon to free its chest',col:'#c9a7ff',rw:null},
  bumps: {n:'BUMPER FIELD',d:'Every bumper hit adds to your chain',col:'#9dff7a',rw:'storm'},
  flow:  {n:'THE CURRENT', d:'Enemies drift past. Catch them first!',col:'#5ce1ff',rw:'lvl'},
};

/* ---------- run openings: each run draws waves 1-10 from one of these. w0: the wave a kind starts (earlier than usual),
   wt: weight multipliers, fm: spawn formations. A player's first run always plays the first one ---------- */
const OPENS=[
  {id:'classic',w0:{},wt:{},fm:['pack','pack','pincer','arc']},
  {id:'darts',n:'Darts lead the way',w0:{runner:1},wt:{runner:2.2,mite:.7},fm:['pack','pincer','arc']},
  {id:'guns', n:'Gunners hold the line',w0:{spitter:1},wt:{spitter:1.8,mite:.85},fm:['arc','pack','pincer']},
  {id:'keg',  n:'Bombers in the crowd',w0:{bomber:2},wt:{bomber:2.4},fm:['pack','ring','arc']},
  {id:'anvil',n:'Anvils come early',w0:{brute:3,splitter:5},wt:{brute:1.4,splitter:1.3},fm:['pincer','pack','ring']},
];

/* ---------- relics: one pick after each boss, run-defining ---------- */
Object.assign(CARDS,{
  pinball: {k:'r',max:1,n:'Pinball Wizard', d:()=>T('Bumper hits refill half a flick charge and zap 2 nearby enemies')},
  overchg: {k:'r',max:1,n:'Overcharge',     d:()=>T('Full-power flicks (90%+) deal +50% damage until you slow down')},
  chrono:  {k:'r',max:1,n:'Chrono Anchor',  d:()=>T('Slow-mo is free while your chain is 10+. Slow-mo refills 50% faster'),f:s=>{s.focusRegen*=1.5}},
  midas:   {k:'r',max:1,n:'Midas Touch',    d:()=>T('+10% crit chance. Critical hits can drop gold'),f:s=>{s.crit+=.1}},
  echo:    {k:'r',max:1,n:'Echo Comet',     d:()=>T('Every flick also fires a ghost comet the opposite way')},
  thunder: {k:'r',max:1,n:'Thunder Heart',  d:()=>T('STORM charges 60% faster and lasts 9 seconds')},
  phoenix: {k:'r',max:1,n:'Last Ember',d:()=>T('Once per wave, a killing blow leaves you at 1 heart instead')},
  gravity: {k:'r',max:1,n:'Gravity Well',   d:()=>T('When you slow down, nearby enemies are pulled in and stunned for 1s')},
  prism:   {k:'r',max:1,n:'Prism Lens',     d:()=>T('Wall and bumper bounces fire 2 splinters')},
  clover4: {k:'r',max:1,n:'Four-Leaf',      d:()=>T('+25 luck. Chests always land at least a pair'),f:s=>{s.luck+=25}},
  titanh:  {k:'r',max:1,n:'Titan Heart',    d:()=>T('+2 max hearts and heal fully'),f:s=>{s.maxHp+=2}},
  stormc:  {k:'r',max:1,n:'Storm Caller',   d:()=>T('Every wave starts with STORM at least half charged')},
  voideat: {k:'r',max:1,n:'Void Eater',     d:()=>T('While fast, you absorb dark orbs for STORM instead of getting hurt')},
  bumpking:{k:'r',max:1,n:'Bumper King',    d:()=>T('2 extra bumpers every normal wave. Fast bumper hits explode')},
  bloodm:  {k:'r',max:1,n:'Blood Moon',     d:()=>T('Elites heal 1 heart and bosses heal 3 when they die')},

  /* == 2.0 W begin == */
  /* (W rows go here: fort cards, drop b; each row carries v2:'<feature>' so eligible() offers it only while that feature is on) */
  /* == 2.0 W end == */

  /* == 2.0 S begin == */
  /* Super cards (lane S, PLAN-2.0 4): abilities, one level each, offered from wave 6 while Supers are on (super.js reads them) */
  aftershock:{k:'a',r:1,max:1,v2:'super',ok:()=>R.wave>=6, n:'Aftershock',     d:()=>T('Your RELEASE leaves a ring of fire behind for 2 seconds')},
  quickfuse: {k:'a',r:1,max:1,v2:'super',ok:()=>R.wave>=6,n:'Quick Fuse',     d:()=>T('STORM fills 15% faster. Every Super is 25% shorter')},
  sparkcol:  {k:'a',r:1,max:1,v2:'super',ok:()=>R.wave>=6, n:'Spark Collector',d:()=>T('Every kill during a Super adds 2 sparks to your RELEASE')},
  /* == 2.0 S end == */

  /* == 2.0 P begin == */
  /* (P rows go here: Twin Flip, drop b; each row carries v2:'<feature>' so eligible() offers it only while that feature is on) */
  /* == 2.0 P end == */
});

ICO.burn=ICO.burn||ICO.bolt;/* Afterburner uses the bolt shape under its own icon name */
ICO.fuel=ICO.fuel||ICO.comet;/* Flash Fuel uses the comet shape under its own icon name */
ICO.light=ICO.light||ICO.sun;/* Last Light uses the sun shape under its own icon name */
ICO.pierce=ICO.pierce||ICO.phase;/* Piercer uses the Phase Core shape under its own icon name */
ICO.sstar=ICO.sstar||ICO.star;/* Shooting Star uses the Lucky Star shape under its own icon name */
ICO.fblast=ICO.fblast||ICO.shock;/* Full Blast uses the Impact Wave shape under its own icon name */
ICO.flameS=ICO.flameS||ICO.fire.slice(0,ICO.fire.indexOf('Z')+1);/* a solid two-tongue flame (the fire icon without its inner cut) for cell-size icons */
ICO.plagueS=ICO.plagueS||ICO.plague.slice(0,ICO.plague.indexOf('M',1));/* the plague ball without its two round cut-outs (they read as eyes at cell size) */
for(const k in CARDS)CARDS[k].i=CARDS[k].i||k;

/* ---------- elite affixes ---------- */
const AFX={
  shield:  {n:'Shielded',    col:'#8fd8ff'},
  swift:   {n:'Swift',       col:'#ff6ec7'},
  regen:   {n:'Regenerating',col:'#7dff8a'},
  volatile:{n:'Volatile',    col:'#ffb020'},
  brood:   {n:'Cluster',     col:'#e45cff'},
  blink:   {n:'Blinking',    col:'#c58bff'},
  spiked:  {n:'Spiked',      col:'#ff4d5e'},
};

/* ---------- arena bumpers (pinball posts): x,y,r in arena units ---------- */
const LAYOUTS=[
  [[200,330,21]],
  [[118,310,17],[282,310,17]],
  [[200,250,17],[118,420,17],[282,420,17]],
  [[100,230,15],[300,230,15],[200,350,19],[100,470,15],[300,470,15]],
  [[200,190,15],[200,330,17],[200,470,15]],
  [[130,330,16],[270,330,16],[200,225,14],[200,435,14]],
  [[86,350,18],[314,350,18]],
  [[140,240,14],[260,240,14],[140,440,14],[260,440,14]],
  [[110,190,14],[290,190,14],[200,330,20],[110,500,14],[290,500,14]],
  [[160,290,15],[240,370,15]],
];

/* ---------- comet skins + trophies ---------- */
const SKINS={
  hero:   {n:'Hero colour',col:null},
  neon:   {n:'Neon',   col:'#ff5dd8',pt:'#ffb0ee'},
  frost:  {n:'Frost',  col:'#bff4ff',pt:'#ffffff'},
  ember:  {n:'Ember##skin',col:'#ff7a2a',pt:'#ffb347'},
  gold:   {n:'Gilded', col:'#ffd25a',pt:'#fff2a0'},
  void:   {n:'Void',   col:'#9d6bff',pt:'#5a2ab0'},
  toxic:  {n:'Toxic',  col:'#9dff7a',pt:'#e0ffb0'},
  rainbow:{n:'Prism',  col:'rainbow',pt:'#ffffff'},
  crimson:{n:'Bloodmoon',col:'#ff3c5a',pt:'#ffb0b8'},
};
const ACH=[
  {id:'first', n:'First Flight',   d:'Finish your first run',            c:g=>(g.tot.ends||0)>=1,              rw:{gold:100}},
  {id:'chain25',n:'Combo Artist',  d:'Make a 25 chain',                  c:g=>g.bestChain>=25,            rw:{skin:'neon'}},
  {id:'boss1', n:'Crownbreaker',   d:'Defeat a boss',                    c:g=>g.tot.bosses>=1,            rw:{skin:'frost'}},
  {id:'risk',  n:'Daredevil',      d:'Clear 10 dangerous or unknown paths',c:g=>(g.tot.risky||0)>=10,      rw:{gold:250}},
  {id:'fusion',n:'Alchemist',      d:'Fuse two abilities into a new one',           c:g=>(g.tot.fusions||0)>=1,      rw:{gold:200}},
  {id:'w20',   n:'Deep Rift',      d:'Reach wave 20',                    c:g=>g.best>=20,                 rw:{gold:300}},
  {id:'bounce',n:'Pinball Wizard', d:'Bounce 2,500 times',               c:g=>g.tot.bounces>=2500,        rw:{skin:'ember'}},
  {id:'chests',n:'Treasure Hunter',d:'Open 25 chests',                   c:g=>g.tot.chests>=25,           rw:{skin:'gold'}},
  {id:'chain60',n:'Stormborn',     d:'Make a 60 chain',                  c:g=>g.bestChain>=60,            rw:{gold:400}},
  {id:'relics',n:'Collector',      d:'Pick 5 relics',                    c:g=>(g.tot.relics||0)>=5,       rw:{skin:'toxic'}},
  {id:'lv25',  n:'Ascended',       d:'Reach level 25 in one run',        c:g=>g.bestLevel>=25,            rw:{gold:350}},
  {id:'kills', n:'Annihilator',    d:'Destroy 5,000 enemies',            c:g=>g.tot.kills>=5000,          rw:{skin:'void'}},
  {id:'win',   n:'Storm Conqueror',d:'Beat wave 30',                     c:g=>g.wins>=1,                  rw:{skin:'rainbow'}},
  {id:'roster',n:'Full Roster',    d:'Unlock all 7 heroes',              c:g=>Object.keys(HEROES).every(h=>g.heroes[h]),rw:{gold:500}},
  {id:'codex', n:'Seen It All',    d:'Meet every enemy type',            c:g=>Object.keys(EN).every(k=>g.seen&&g.seen[k]),rw:{gold:300}},
  {id:'rush',  n:'Boss Slayer',    d:'Clear Boss Rush',                  c:g=>(g.rushWins||0)>=1,         rw:{skin:'crimson'}},
  {id:'heat3', n:'Firewalker',     d:'Unlock Heat 3',                    c:g=>g.heatMax>=3,               rw:{gold:600}},
];
