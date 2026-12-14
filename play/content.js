'use strict';
/* Flickstorm content: enemies, bosses, heroes, workshop, cards, missions, regions. Icons are keys into icons.js. */

const BIOMES=[
  {name:'Night Shallows',bg:'#182038',bg2:'#222c4c',acc:'#7c9cff',dust:'#aab8ff'},
  {name:'Frozen Rift',   bg:'#12303a',bg2:'#1b414d',acc:'#6fd6e8',dust:'#d6f6ff'},
  {name:'Ember Wastes',  bg:'#33191a',bg2:'#452224',acc:'#ff8552',dust:'#ffb347'},
  {name:'Void Garden',   bg:'#15301f',bg2:'#1e422b',acc:'#7ddc74',dust:'#c8ffd0'},
];

/* enemy archetypes; hp is at wave 1 and scales with hpMul(wave) */
const EN={
  mite:    {name:'Mite',     r:9, hp:6,  spd:70, cost:1,   xp:1,  gold:.22,col:'#b48cff',w0:1, wt:6,  ai:'chase',dmg:1,mass:1,  d:'Swarms you. One clean hit pops it.'},
  runner:  {name:'Skitter',  r:8, hp:5,  spd:122,cost:1.2, xp:1,  gold:.25,col:'#ff6ec7',w0:3, wt:3,  ai:'zig',  dmg:1,mass:.8, d:'Fast and twitchy. Zig-zags at you.'},
  spitter: {name:'Spitter',  r:12,hp:14, spd:52, cost:3,   xp:3,  gold:.7, col:'#7dff8a',w0:2, wt:2,  ai:'kite', dmg:1,mass:1.4,d:'Keeps its distance and spits slow orbs. Smash orbs while you are fast.'},
  brute:   {name:'Brute',    r:22,hp:46, spd:36, cost:5,   xp:6,  gold:2,  col:'#ff8a4c',w0:4, wt:1.4,ai:'chase',dmg:1,mass:4,  d:'Heavy. You bounce off it until it breaks.'},
  bomber:  {name:'Bomber',   r:13,hp:10, spd:56, cost:2.2, xp:2,  gold:.6, col:'#ffd23c',w0:5, wt:1.6,ai:'chase',dmg:1,mass:1.2,d:'Explodes when it dies, hurting nearby enemies, and you if you are slow.'},
  dasher:  {name:'Lancer',   r:12,hp:16, spd:46, cost:3,   xp:3,  gold:.8, col:'#5ce1ff',w0:6, wt:1.4,ai:'dash', dmg:1,mass:1.3,d:'Aims a line, then lunges along it.'},
  splitter:{name:'Splitter', r:16,hp:22, spd:48, cost:4,   xp:3,  gold:1,  col:'#e45cff',w0:7, wt:1.2,ai:'chase',dmg:1,mass:2,  d:'Splits into three mites.'},
  warden:  {name:'Warden',   r:15,hp:28, spd:40, cost:4,   xp:4,  gold:1.2,col:'#8fb3ff',w0:9, wt:1.1,ai:'chase',dmg:1,mass:2.5,shield:1,d:'Its shield always faces you. Bank a shot off a wall to hit it from behind.'},
  thorn:   {name:'Thorn',    r:13,hp:18, spd:24, cost:3,   xp:3,  gold:1,  col:'#ff4d5e',w0:11,wt:.9, ai:'drift',dmg:1,mass:3,  thorn:1,d:'Spiky. Hitting it hurts you unless your hit kills it.'},
  shaman:  {name:'Mender',   r:12,hp:18, spd:44, cost:4,   xp:4,  gold:1.3,col:'#7cffd9',w0:12,wt:.7, ai:'kite', dmg:1,mass:1.3,heal:1,d:'Heals nearby enemies. Kill it first.'},
  totem:   {name:'Totem',    r:16,hp:40, spd:0,  cost:5,   xp:5,  gold:1.5,col:'#c9a7ff',w0:14,wt:.6, ai:'still',dmg:1,mass:99,ring:1,d:'Fires rings of orbs.'},
  seer:    {name:'Seer',     r:13,hp:22, spd:40, cost:4,   xp:4,  gold:1.2,col:'#ff9ee8',w0:14,wt:.8, ai:'kite', dmg:1,mass:1.4,d:'Charges a laser at you. Beams hurt even when you are fast, so dodge the line.'},
  orbiter: {name:'Orbiter',  r:12,hp:22, spd:95, cost:4,   xp:4,  gold:1.2,col:'#c8ff3c',w0:16,wt:.8, ai:'orbit',dmg:1,mass:1.4,d:'Circles you and fires bursts inward. Cut across its orbit.'},
  leech:   {name:'Leech',    r:9, hp:9,  spd:138,cost:2,   xp:2,  gold:.5, col:'#ff3fa4',w0:17,wt:1.1,ai:'chase',dmg:0,mass:.8, leech:1,d:'Fast. If it touches you while you are slow, it steals a flick charge.'},
  phantom: {name:'Phantom',  r:13,hp:26, spd:62, cost:4,   xp:4,  gold:1.3,col:'#9fb8ff',w0:19,wt:.8, ai:'chase',dmg:1,mass:1.6,d:'Fades out every few seconds. While faded it cannot be hit or hurt you. Time your shot.'},
  golden:  {name:'Goldimp',  r:10,hp:22, spd:150,cost:0,   xp:8,  gold:22, col:'#ffd700',w0:2, wt:0,  ai:'flee', dmg:0,mass:1,  d:'Rare and shy. Catch it before it escapes for a pile of gold.'},
};
const hpMul=w=>(1+.13*(w-1)+.0055*(w-1)*(w-1)+.00015*Math.pow(w-1,3))*(w>30?Math.pow(1.075,w-30):1);

const BOSSES=[
  {id:'queen',  name:'Brood Queen', hp:380,r:46,col:'#c77dff',spd:34,d:'Spawns swarms and fires rings. Bank shots off walls deal bonus damage to bosses.'},
  {id:'prism',  name:'Prism Warden',hp:480,r:38,col:'#7ff6ff',spd:24,d:'Crystal shields orbit it. Laser beams hurt even when you are fast.'},
  {id:'eclipse',name:'Eclipse',     hp:640,r:42,col:'#ff5d8f',spd:30,d:'Teleports and fires spirals.'},
  {id:'maw',    name:'The Maw',     hp:780,r:50,col:'#ff4a3c',spd:22,d:'Endless mode. Inhales and drags you in, then bites slow comets. Takes +50% damage while inhaling.'},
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
  {id:'pow',   name:'Core Power', i:'power',max:10,base:40,  gr:1.42,d:l=>`+${8*l}% damage`},
  {id:'dyn',   name:'Dynamo',     i:'regen',max:5, base:70,  gr:1.6, d:l=>`+${10*l}% charge refill speed`},
  {id:'lens',  name:'Time Lens',  i:'focus',max:4, base:60,  gr:1.7, d:l=>`+${20*l}% slow-mo time`},
  {id:'luck',  name:'Fortune',    i:'luck',max:6, base:90,  gr:1.55,d:l=>`+${5*l} luck (better cards, crits, drops)`},
  {id:'mag',   name:'Magnetism',  i:'magnet',max:4, base:50,  gr:1.6, d:l=>`+${15*l}% pickup range`},
  {id:'greed', name:'Greed',      i:'greed',max:8, base:60,  gr:1.48,d:l=>`+${10*l}% gold`},
  {id:'hull',  name:'Hull',       i:'hull',max:3, base:320, gr:2.5, d:l=>`+${l} max heart${l>1?'s':''}`},
  {id:'cap',   name:'Capacitor',  i:'cap',max:2, base:550, gr:3,   d:l=>`+${l} flick charge${l>1?'s':''}`},
  {id:'reroll',name:'Reroll',     i:'reroll',max:3, base:150, gr:2,   d:l=>`${l} free card reroll${l>1?'s':''} per run`},
  {id:'start', name:'Head Start', i:'start',max:2, base:260, gr:3,   d:l=>`Start each run with ${l} random card${l>1?'s':''}`},
  {id:'path',  name:'Pathfinder', i:'path',max:3, base:140, gr:1.9, d:l=>`+${10*l}% chance of a ??? door, +${15*l}% door gold`},
  {id:'relic', name:'Relic Sense',i:'relicsense',max:1, base:900, gr:1,   d:()=>`Boss relic choices show 4 options instead of 3`},
  {id:'revive',name:'Second Wind',i:'revive',max:1, base:1400,gr:1,   d:()=>`Once per run, revive with 2 hearts`},
];
const wsCost=(w,l)=>Math.round(w.base*Math.pow(w.gr,l));

/* ---------- cards ----------
   k: s = stat (a hidden size tier is rolled, magnitude x TM), a = ability (levels), c = curse, f = fusion, h = heal, m = mystery
   r: how often an ability is offered (1 common, 2 scarce). Players never see a rarity: no label, colour or sound ranks one card above another. */
const TM=[1,1.6,2.4,3.6];
const CARDS={
  power: {k:'s',n:'Heavy Core', d:m=>`+${pc(.18*m)} damage`,f:(s,c)=>{s.power*=1+.18*c.m}},
  speed: {k:'s',n:'Overdrive',  d:m=>`+${pc(.07*m)} flick speed and +${pc(.04*m)} damage`,f:(s,c)=>{s.vmax*=1+.07*c.m;s.power*=1+.04*c.m}},
  crit:  {k:'s',n:'Keen Edge',  d:m=>`+${pc(.05*m)} critical hit chance`,f:(s,c)=>{s.crit+=.05*c.m}},
  critx: {k:'s',n:'Lethality',  d:m=>`Critical hits deal +${pc(.35*m)} more damage`,f:(s,c)=>{s.critx+=.35*c.m}},
  regen: {k:'s',n:'Dynamo',     d:m=>`Flick charges refill ${pc(.15*m)} faster`,f:(s,c)=>{s.regen*=1+.15*c.m}},
  focus: {k:'s',n:'Time Lens',  d:m=>`+${pc(.3*m)} slow-mo time and refill`,f:(s,c)=>{s.focus*=1+.3*c.m;s.focusRegen*=1+.3*c.m}},
  magnet:{k:'s',n:'Attractor',  d:m=>`+${pc(.35*m)} pickup range`,f:(s,c)=>{s.magnet*=1+.35*c.m}},
  luck:  {k:'s',n:'Clover',     d:m=>`+${Math.round(7*m)} luck: better cards, more crits and drops`,f:(s,c)=>{s.luck+=7*c.m}},
  greed: {k:'s',n:'Midas',      d:m=>`+${pc(.2*m)} gold`,f:(s,c)=>{s.gold*=1+.2*c.m}},
  xp:    {k:'s',n:'Insight',    d:m=>`+${pc(.12*m)} XP`,f:(s,c)=>{s.xp*=1+.12*c.m}},
  glide: {k:'s',n:'Slipstream', d:m=>`You glide ${pc(.1*m)} farther and stay fast longer`,f:(s,c)=>{s.drag*=1/(1+.1*c.m)}},
  size:  {k:'s',n:'Mass',       d:m=>`+${pc(.08*m)} comet size and +${pc(.05*m)} damage`,f:(s,c)=>{s.r*=1+.08*c.m;s.power*=1+.05*c.m}},

  cap:      {k:'a',r:1,max:3,n:'Capacitor',  d:l=>`+1 flick charge (up to 8 in all)`,f:(s,c)=>{s.charges+=c.n}},
  hull:     {k:'a',r:1,max:3,n:'Hull Plating',d:()=>`+1 max heart and heal 1`,f:(s,c)=>{s.maxHp+=c.n}},
  ricochet: {k:'a',r:1,max:5,n:'Ricochet',   d:l=>`Each wall or bumper bounce adds +${12*l}% damage until your next flick (up to 8 bounces)`},
  momentum: {k:'a',r:1,max:5,n:'Momentum',   d:l=>`+${2*l}% damage per kill in your current chain (up to 60 kills)`},
  arc:      {k:'a',r:1,max:5,n:'Arc Coil',   d:l=>`Hits zap ${1+Math.floor(l/2)} nearby enem${l>1?'ies':'y'} for ${30+8*l}% damage`},
  fire:     {k:'a',r:1,max:5,n:'Wildfire',   d:l=>`While fast you leave fire that burns for ${35+15*l}% damage per second`},
  shards:   {k:'a',r:1,max:5,n:'Splinters',  d:l=>`Kills fire ${l+1} splinters for 45% damage`},
  moons:    {k:'a',r:1,max:5,n:'Moons',      d:l=>`${l} moon${l>1?'s orbit':' orbits'} you for 50% damage, even while you are slow`},
  shock:    {k:'a',r:1,max:5,n:'Impact Wave',d:l=>`When you slow down, a shockwave deals ${60+20*l}% damage and stuns`},
  frost:    {k:'a',r:1,max:4,n:'Frostbite',  d:l=>`Hits chill enemies (−40% speed). Chilled enemies take +${10*l}% damage from comet hits`},
  venom:    {k:'a',r:1,max:5,n:'Venom',      d:l=>`Hits poison for ${20*l}% damage per second for 3s (stacks 3×)`},
  twin:     {k:'a',r:2,max:3,n:'Twin Comet', d:l=>l<2?'A ghost comet flies beside you (60% damage)':l<3?'Two ghost comets (80% damage)':'Ghost comets deal 100% damage'},
  detonate: {k:'a',r:2,max:4,n:'Detonator',  d:l=>`Wall and bumper bounces explode for ${50+25*l}% damage`},
  reaper:   {k:'a',r:2,max:3,n:'Reaper',     d:l=>`Hits execute non-boss enemies below ${10+5*l}% HP`},
  aegis:    {k:'a',r:2,max:3,n:'Aegis',      d:l=>`A bubble blocks one hit. Recharges in ${25-5*l}s`},
  siphon:   {k:'a',r:2,max:3,n:'Siphon',     d:l=>`Heal 1 heart every ${[0,45,35,25][l]} kills`},
  phase:    {k:'a',r:2,max:3,n:'Phase Core', d:l=>`${20*l}% chance to pierce an enemy that survives instead of bouncing off`},
  kcharge:  {k:'a',r:2,max:3,n:'Perpetual',  d:l=>`Every ${[0,7,5,3][l]} kills in one chain refund a flick charge`},
  star:     {k:'a',r:2,max:3,n:'Lucky Star', d:l=>`Kills have a ${l}% chance to burst into a jackpot of gold and XP (luck raises it)`},
  hole:     {k:'a',r:2,max:3,n:'Singularity',d:l=>`Every ${[0,10,7,5][l]} chain kills opens a black hole that pulls and shreds enemies`},

  mend:     {k:'a',r:1,max:3,n:'Rejuvenate', d:l=>`Clearing ${['','every 4th wave','every 3rd wave','every 2nd wave'][l]} heals 1 heart`},
  boom:     {k:'a',r:2,max:3,n:'Boomerang',  d:l=>`Once per flick, when you slow down you snap back toward your launch point at ${[0,60,80,100][l]}% speed`},
  magnetar: {k:'a',r:1,max:4,n:'Magnetar',   d:l=>`While fast, you pull nearby enemies toward you (range ${70+20*l})`},

  icewalk:  {k:'a',r:1,max:2,haz:'ice', n:'Frostwalker',d:l=>`Enemies inside ice fields take +${30*l}% damage and are chilled`},
  lavaborn: {k:'a',r:1,max:1,haz:'vent',n:'Lavaborn',  d:()=>`Lava vents never hurt you and their eruptions deal triple damage`},
  warpcore: {k:'a',r:2,max:1,haz:'portal',n:'Warp Core',d:()=>`Flying through a portal refunds a flick charge and fires 5 splinters`},
  slingshot:{k:'f',r:3,max:1,n:'Gravity Sling',req:['boom','magnetar'],d:()=>`Boomerang snaps back at 130% speed and refunds a charge. Magnetar range doubles`},
  storm:    {k:'f',r:3,max:1,n:'Thunderstorm', req:['arc','momentum'],d:()=>`Zaps jump 3 more times and grow stronger with your chain`},
  inferno:  {k:'f',r:3,max:1,n:'Inferno',      req:['fire','detonate'],d:()=>`Fire burns twice as hot. Wall explosions leave big fire pools`},
  constel:  {k:'f',r:3,max:1,n:'Constellation',req:['twin','shards'],d:()=>`+1 ghost comet. Ghost kills fire splinters too`},
  horizon:  {k:'f',r:3,max:1,n:'Event Horizon',req:['moons','hole'],d:()=>`Double moons. Moons drag in gold and XP. Black holes every 3 chain kills`},
  plague:   {k:'f',r:3,max:1,n:'Plague Reaper',req:['venom','reaper'],d:()=>`Poisoned enemies are executed below 30% HP and spread poison when they die`},
  perpetuum:{k:'f',r:3,max:1,n:'Perpetuum',    req:['kcharge','ricochet'],d:()=>`Each wall or bumper bounce has a 30% chance to refund a flick charge`},
  glacier:  {k:'f',r:3,max:1,n:'Glacier',      req:['frost','shock'],d:()=>`Shockwaves freeze enemies for 2s. Frozen enemies take +50% damage from comet hits`},

  glass:    {k:'c',max:1,n:'Glass Cannon',d:()=>`+60% damage. Max hearts −2`,f:s=>{s.power*=1.6;s.maxHp-=2}},
  fools:    {k:'c',max:1,n:"Fool's Gold", d:()=>`+80% gold and +15 luck. Enemies have +25% HP`,f:s=>{s.gold*=1.8;s.luck+=15;s.enemyHp*=1.25}},
  reckless: {k:'c',max:1,n:'Reckless',    d:()=>`+25% speed and damage. Slow-mo time −50%`,f:s=>{s.vmax*=1.25;s.power*=1.25;s.focus*=.5}},
  pact:     {k:'c',max:1,n:'Blood Pact',  d:()=>`+2 flick charges. Max hearts −1`,f:s=>{s.charges+=2;s.maxHp-=1}},
  hunted:   {k:'c',max:1,n:'Hunted',      d:()=>`+50% XP and +30% gold. Non-boss enemies move 15% faster`,f:s=>{s.xp*=1.5;s.gold*=1.3;s.enemySpd*=1.15}},

  patch:    {k:'h',n:'Patch Kit',d:()=>`Heal 2 hearts`},
  mystery:  {k:'m',n:'Mystery',  d:()=>`A face-down card. Usually great, sometimes cursed.`},
};

/* ---------- missions ---------- */
const MT=[
  {k:'kills', t:n=>`Destroy ${fmt(n)} enemies`,       n:[150,400,900,2000,4000],stat:'kills'},
  {k:'chain', t:n=>`Make a ${n} chain`,               n:[12,20,30,45,70],best:1},
  {k:'wave',  t:n=>`Reach wave ${n}`,                 n:[6,10,15,21,28,35],best:1},
  {k:'chests',t:n=>`Open ${n} chests`,                n:[1,3,6,12],stat:'chests'},
  {k:'bounce',t:n=>`Bounce off walls ${fmt(n)} times`,n:[80,250,600,1500],stat:'bounces'},
  {k:'gold',  t:n=>`Collect ${fmt(n)} gold`,          n:[200,600,1500,4000],stat:'gold'},
  {k:'crits', t:n=>`Land ${fmt(n)} critical hits`,    n:[40,150,400,1000],stat:'crits'},
  {k:'boss',  t:n=>`Defeat ${n} boss${n>1?'es':''}`,  n:[1,2,4,8],stat:'bosses'},
  {k:'level', t:n=>`Reach level ${n} in one run`,     n:[6,10,14,18,24],best:1},
  {k:'risky', t:n=>`Clear ${n} dangerous or ??? paths`,n:[3,6,10,16],stat:'risky'},
  {k:'perfect',t:n=>`Land ${fmt(n)} PERFECT re-flicks`,n:[10,30,70,150],stat:'perfects'},
  {k:'nohit', t:n=>`Clear ${n} waves in a row without getting hit`,n:[2,4,6,9],best:1},
];

/* ---------- rift events (random wave modifiers) ---------- */
const EVT={
  gold:  {n:'GOLD RUSH',  d:'double gold, and a golden Goldimp to catch',col:'#ffd25a'},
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
const DOOR_LO=['purse','spring','fate','insight'],DOOR_HI=['chest','card','mystery','hoard','storm'];
const DOOR_REW={
  purse:  {n:'Purse',     i:'purse',d:w=>`+${Math.round((12+w*2.5)*(S?S.gold:1)*(1+.15*(G.ws.path||0)))} gold`},
  spring: {n:'Spring',    i:'heart',d:()=>`Heal 2 hearts`},
  fate:   {n:'Fate',      i:'reroll',d:()=>`+2 card rerolls`},
  insight:{n:'Insight',   i:'xp',d:()=>`Half a level of XP`},
  chest:  {n:'Chest',     i:'chest',d:()=>`A chest to spin`},
  card:   {n:'Bonus card',i:'card',d:()=>`An extra card pick`},
  mystery:{n:'Mystery',   i:'mystery',d:()=>`A mystery card`},
  hoard:  {n:'Hoard',     i:'greed',d:w=>`+${Math.round((35+w*6)*(S?S.gold:1)*(1+.15*(G.ws.path||0)))} gold`},
  storm:  {n:'Storm',     i:'bolt',d:()=>`A full STORM meter`},
};

/* ---------- relics: one pick after each boss, run-defining ---------- */
Object.assign(CARDS,{
  pinball: {k:'r',max:1,n:'Pinball Wizard', d:()=>`Bumper hits refill half a flick charge and zap 2 nearby enemies`},
  overchg: {k:'r',max:1,n:'Overcharge',     d:()=>`Full-power flicks (90%+) deal +50% damage until you slow down`},
  chrono:  {k:'r',max:1,n:'Chrono Anchor',  d:()=>`Slow-mo is free while your chain is 10+. Slow-mo refills 50% faster`,f:s=>{s.focusRegen*=1.5}},
  midas:   {k:'r',max:1,n:'Midas Touch',    d:()=>`+10% crit chance. Critical hits can drop gold`,f:s=>{s.crit+=.1}},
  echo:    {k:'r',max:1,n:'Echo Comet',     d:()=>`Every flick also fires a ghost comet the opposite way`},
  thunder: {k:'r',max:1,n:'Thunder Heart',  d:()=>`STORM charges 60% faster and lasts 9 seconds`},
  phoenix: {k:'r',max:1,n:'Phoenix Feather',d:()=>`Once per wave, a killing blow leaves you at 1 heart instead`},
  gravity: {k:'r',max:1,n:'Gravity Well',   d:()=>`When you slow down, nearby enemies are pulled in and stunned for 1s`},
  prism:   {k:'r',max:1,n:'Prism Lens',     d:()=>`Wall and bumper bounces fire 2 splinters`},
  clover4: {k:'r',max:1,n:'Four-Leaf',      d:()=>`+25 luck. Chests always land at least a pair`,f:s=>{s.luck+=25}},
  titanh:  {k:'r',max:1,n:'Titan Heart',    d:()=>`+2 max hearts and heal fully`,f:s=>{s.maxHp+=2}},
  stormc:  {k:'r',max:1,n:'Storm Caller',   d:()=>`Every wave starts with STORM at least half charged`},
  voideat: {k:'r',max:1,n:'Void Eater',     d:()=>`While fast, you absorb dark orbs for STORM instead of getting hurt`},
  bumpking:{k:'r',max:1,n:'Bumper King',    d:()=>`2 extra bumpers every normal wave. Fast bumper hits explode`},
  bloodm:  {k:'r',max:1,n:'Blood Moon',     d:()=>`Elites heal 1 heart and bosses heal 3 when they die`},
});

for(const k in CARDS)CARDS[k].i=k;

/* ---------- elite affixes ---------- */
const AFX={
  shield:  {n:'Shielded',    col:'#8fd8ff'},
  swift:   {n:'Swift',       col:'#ff6ec7'},
  regen:   {n:'Regenerating',col:'#7dff8a'},
  volatile:{n:'Volatile',    col:'#ffb020'},
  brood:   {n:'Brood',       col:'#e45cff'},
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
  ember:  {n:'Ember',  col:'#ff7a2a',pt:'#ffb347'},
  gold:   {n:'Gilded', col:'#ffd25a',pt:'#fff2a0'},
  void:   {n:'Void',   col:'#9d6bff',pt:'#5a2ab0'},
  toxic:  {n:'Toxic',  col:'#9dff7a',pt:'#e0ffb0'},
  rainbow:{n:'Prism',  col:'rainbow',pt:'#ffffff'},
  crimson:{n:'Bloodmoon',col:'#ff3c5a',pt:'#ffb0b8'},
};
const ACH=[
  {id:'first', n:'First Flight',   d:'Finish your first run',            c:g=>(g.tot.ends||0)>=1,              rw:{gold:100}},
  {id:'chain25',n:'Combo Artist',  d:'Make a 25 chain',                  c:g=>g.bestChain>=25,            rw:{skin:'neon'}},
  {id:'boss1', n:'Queenslayer',    d:'Defeat a boss',                    c:g=>g.tot.bosses>=1,            rw:{skin:'frost'}},
  {id:'risk',  n:'Daredevil',      d:'Clear 10 dangerous or unknown paths',c:g=>(g.tot.risky||0)>=10,      rw:{gold:250}},
  {id:'fusion',n:'Alchemist',      d:'Fuse two abilities into a new one',           c:g=>(g.tot.fusions||0)>=1,      rw:{gold:200}},
  {id:'w20',   n:'Deep Rift',      d:'Reach wave 20',                    c:g=>g.best>=20,                 rw:{gold:300}},
  {id:'bounce',n:'Pinball Wizard', d:'Bounce 2,500 times',               c:g=>g.tot.bounces>=2500,        rw:{skin:'ember'}},
  {id:'chests',n:'Treasure Hunter',d:'Open 25 chests',                   c:g=>g.tot.chests>=25,           rw:{skin:'gold'}},
  {id:'chain60',n:'Stormborn',     d:'Make a 60 chain',                  c:g=>g.bestChain>=60,            rw:{gold:400}},
  {id:'relics',n:'Collector',      d:'Pick 5 relics',                    c:g=>(g.tot.relics||0)>=5,       rw:{skin:'toxic'}},
  {id:'lv25',  n:'Ascended',       d:'Reach level 25 in one run',        c:g=>g.bestLevel>=25,            rw:{gold:350}},
  {id:'kills', n:'Exterminator',   d:'Destroy 5,000 enemies',            c:g=>g.tot.kills>=5000,          rw:{skin:'void'}},
  {id:'win',   n:'Storm Conqueror',d:'Beat wave 30',                     c:g=>g.wins>=1,                  rw:{skin:'rainbow'}},
  {id:'roster',n:'Full Roster',    d:'Unlock all 7 heroes',              c:g=>Object.keys(HEROES).every(h=>g.heroes[h]),rw:{gold:500}},
  {id:'codex', n:'Naturalist',     d:'Meet every enemy type',            c:g=>Object.keys(EN).every(k=>g.seen&&g.seen[k]),rw:{gold:300}},
  {id:'rush',  n:'Boss Slayer',    d:'Clear Boss Rush',                  c:g=>(g.rushWins||0)>=1,         rw:{skin:'crimson'}},
  {id:'heat3', n:'Firewalker',     d:'Unlock Heat 3',                    c:g=>g.heatMax>=3,               rw:{gold:600}},
];
