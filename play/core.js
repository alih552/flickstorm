'use strict';
/* Flickstorm: shared helpers, save data, canvas sizing, audio shim. */
const BUILD=158;
const VERSION='2.0.21';
const TEST=/[?&]test\b/.test(location.search);
/* desktop build: the Electron shell exposes window.fsDesktop (file saves, fullscreen, quit, Steam achievements) */
const FSD=window.fsDesktop||null;
const DESK=!!FSD||/[?&]desktop\b/.test(location.search);
/* phone build: the Capacitor shell from the App Store / Google Play (native haptics, a second copy of the save, back button) */
const NAT=(()=>{try{return !!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())}catch(e){return false}})();
function nat(p,m,o){try{const C=window.Capacitor,q=C.Plugins&&C.Plugins[p];if(q&&typeof q[m]==='function')return Promise.resolve(q[m](o||{}));return C.nativePromise(p,m,o||{})}catch(e){return Promise.reject(e)}}
const COARSE=(()=>{try{return matchMedia('(pointer:coarse)').matches}catch(e){return false}})();
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
const rnd=Math.random;
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rr=(a,b)=>a+(b-a)*rnd();
const ri=(a,b)=>Math.floor(a+(b-a+1)*rnd());
const pick=a=>a[Math.floor(rnd()*a.length)];
function wpick(a,wf){let t=0;for(const x of a)t+=Math.max(0,wf(x));let v=rnd()*t;for(const x of a){v-=Math.max(0,wf(x));if(v<=0)return x}return a[a.length-1]}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));const t=a[i];a[i]=a[j];a[j]=t}return a}
const fmt=n=>{n=Math.floor(n||0);return n>=1e9?(n/1e9).toFixed(1)+'B':n>=1e6?(n/1e6).toFixed(n>=1e7?0:1)+'M':n>=1e4?(n/1e3).toFixed(n>=1e5?0:1)+'K':n.toLocaleString('en-US')};
const pc=v=>Math.round(v*100)+'%';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* gold amount with the coin icon, for HTML */
const gd=(n,pre)=>'<span class="g">'+(pre||'')+ico('gold')+' '+(typeof n==='number'?fmt(n):n)+'</span>';
/* canvas font stacks (the same faces the CSS loads): "Toy" = Lilita One for Latin, Rubik 800 for Cyrillic (index.html @font-face);
   glyphs Lilita lacks (an arrow) fall through to Rubik */
const FD='"Toy","Rubik",system-ui,sans-serif',FT='"Toy","Rubik",system-ui,sans-serif';

/* ---------- languages ----------
   English is the source text: it is written in the code and doubles as the lookup key. Each lang-xx.js adds one
   table to FSL, and an entry missing from a table shows the English. T(key,a,b) fills {0} {1}. TN(key,n,a) is for
   a count next to a noun: the forms are split by | and picked by n, and {n} is the count (Russian has three forms,
   Indonesian one). A key may end in ##note to tell two uses of the same English apart; the note is never shown.
   N_ only marks a text that is stored first and translated where it is shown. Tq translates a text if the table
   has it and says nothing otherwise. ?lang=xx forces a language and wins over the setting. */
const LANGS=['en','pt','es','id','ru'],LNAME={en:'English',pt:'Português',es:'Español',id:'Indonesia',ru:'Русский'},LTAG={en:'en',pt:'pt-BR',es:'es-419',id:'id',ru:'ru'};
const FSL={},N_=s=>s;
/* ---------- update log (Settings and the scroll button on the title screen) ----------
   Newest first. Every release adds one entry at the top: v = VERSION, at = when it was made (ISO with offset), t = a short
   title, b = 1-4 short bullets in player words. Titles and bullets are N_ keys: add them to the four language tables. */
const UPDLOG=[
{v:'2.0.21',at:'2026-12-23T21:35:30+03:00',t:N_('Your Top 10 and a picture to share'),b:[N_('Your Top 10: best runs, Daily Rifts, Boss Rushes, Daily and Weekly Climbs, kept on this device. Tap the gold chip after a run.'),N_('Share now makes a picture of your best moment, with your wave, kills and score, ready to send, save or copy.'),N_('Toy Box Week comes 15-28 January: finish any run then for a new comet colour, Peppermint. Until then, try "Practice the week" under PLAY.'),N_('Your progress is safer: a damaged save, full storage or a second browser tab no longer costs it, and ending a run early never loses a win.')]},
{v:'2.0.20',at:'2026-12-23T18:24:10+03:00',t:N_('Daily and Weekly Climb'),b:[N_('Daily Climb and Weekly Climb: the same tower for everyone, today and this week, with a set hero and land order.'),N_('One counted run a day and a week pays a gold bonus by height (Weekly at Heat 3); later runs are practice. Strips in Records.'),N_('The Climb has its own music now: it builds floor by floor, a high line plays once you pass your best, and the flood hums as it nears.')]},
{v:'2.0.19',at:'2026-12-23T15:29:00+03:00',t:N_('The Climb: a new way to play'),b:[N_('The Climb opens after your first boss: a tower, floor by floor. Knock out most of a floor and fly up through the trapdoor.'),N_('A red flood rises on every floor. Slow in it, you lose a heart; fast, you are safe. Every 10 floors a boss waits.'),N_('Calm Landings every 3 floors open your cards. Your best height in metres is kept in Records, with a pace ruler on the wall.')]},
{v:'2.0.18',at:'2026-12-23T12:56:41+03:00',t:N_('Bumper Works and The Flipper Engine'),b:[N_('A new land, Bumper Works: flippers bat a slow comet back up, a drain between them costs a heart, and the bumpers sink toward it.'),N_('Its boss, The Flipper Engine: knock down its 3 targets to open the core, dodge its sliding pucks, then fight on with TRIPLE COMET.'),N_('After a first win, the first Land Gate offers Bumper Works next to Frozen Rift or Ember Wastes. Void Garden now always ends the road.')]},
{v:'2.0.17',at:'2026-12-23T10:15:20+03:00',t:N_('Roads: choose your next land'),b:[N_('After your first win, lands stop coming in a fixed order: after the wave-10 and wave-20 bosses, a LAND GATE lets you pick where to go next.'),N_('The first gate offers Frozen Rift or Ember Wastes. Void Garden waits for the second gate or the end of the road.'),N_('A boss met away from its home land adapts: more health later in the run, faster moves, and it turns desperate sooner.'),N_('The run-over screen shows the road you took, and boss records count each boss per place on the road.')]},
{v:'2.0.16',at:'2026-12-23T07:17:00+03:00',t:N_('Goals and Second Supers'),b:[N_('New Trial: GOALS. Knock the toy ball into the goal in the top wall twice in 40 s for a chest. Every goal blasts the toys near it.'),N_('Be quick: once the last toy of a GOALS wave falls, you have 3 seconds left to score.'),N_('New: Second Supers. Nova, Ember, Volt, Titan and Jinx can learn STAR CHAIN, FIRE RING, STORM CAGE, AFTERQUAKE and DOUBLE TAKE.'),N_('Unlock one on the Heroes screen for 2,500 gold, or free with that hero\'s Heat 10 mark, then switch between the two whenever you like.')]},
{v:'2.0.15',at:'2026-12-22T07:18:04+03:00',t:N_('Trials: waves with a goal'),b:[N_('New: Trials. Now and then a wave comes with a goal. Meet it for a prize in place of the door; miss it and you get nothing.'),N_('POCKETS: knock toys into the four corner holes for a chest. Roll into a hole slowly yourself and it costs a heart.'),N_('GATES: fly fast through six rings in order before the clock runs out, and gain a full level.')]},
{v:'2.0.14',at:'2026-12-22T01:14:37+03:00',t:N_('Heroes with weight, arenas with intent'),b:[N_('Every hero hits like itself: Titan lands heavy thuds and big shakes, Volt quick light ticks, Rico bounces with a rubber boing.'),N_('Every hero plays the melody on its own instrument, an octave higher during a Super. Tap a hero on the Heroes sheet to hear it.'),N_('Arenas build up piece by piece in front of you, vents, ice and portals light the floor, and a fort bumper guards its nearest tower.')]},
{v:'2.0.13',at:'2026-12-21T21:33:00+03:00',t:N_('Hits fly, two new ways to play'),b:[N_('Smash a toy at speed and it flies off your hit like a pool ball, popping where it meets the wall. Sparks follow your flick.'),N_('New omen, Bank First: hits before you bank off a wall deal half damage, banked hits +10%. Your comet rims up once it has banked.'),N_('Stock comet: after your first win, turn the Workshop off for a factory-fresh comet. Your best Stock wave is kept for each hero.')]},
{v:'2.0.12',at:'2026-12-21T19:05:45+03:00',t:N_('Bosses wind up, rematches bite back'),b:[N_('Bosses wind up before every attack: the Carrier lights its bays, Prism Warden and the Vortex coil toward you. The volleys hit harder.'),N_('During a phase warning a boss crouches low, then springs up as the new phase begins.'),N_('From wave 50, returning bosses bring their OVERDRIVE rule from the start: a REMATCH. From wave 90 it runs at full strength.'),N_('Quick Start now starts at a higher Pressure if your record is high (up to 10), so wave 11 is no longer a breather.')]},
{v:'2.0.11',at:'2026-12-21T15:44:52+03:00',t:N_('Comets come apart, bosses build up'),b:[N_('When a run ends, your comet cracks apart: its build pieces fly away from the hit and land around the toy that got you.'),N_('In STORM and Supers your comet keeps its own colour instead of flashing. The rainbow rides on its flames, its trail and a slow ring.'),N_('Boss music now follows the fight: it goes quiet at each warning, then turns bolder at ENRAGED, sparser at DESPERATION, higher at OVERDRIVE.')]},
{v:'2.0.10',at:'2026-12-21T12:40:57+03:00',t:N_('Bosses open up, toys squash'),b:[N_('Bosses shrug off most hits. After a boss moves, a bank shot or a falling tower, a white ring shrinks around it: hit it then for big damage.'),N_('Toys squash flat along the line of your hit and spring back. A knocked-out toy flashes white for a moment before it pops.'),N_('Your comet squashes against the walls, bumpers and toys it bounces off.'),N_('Rewards now sound like a warm toy knock and a chord.')]},
{v:'2.0.9',at:'2026-12-21T09:43:16+03:00',t:N_('Toys you can hear, and winter lights'),b:[N_('Every toy now sounds like what it is made of: plastic clicks, rubber thumps, wood knocks, tin clanks, crystal rings and felt puffs.'),N_('Hits and knockouts carry more weight, so they still land on a phone speaker.'),N_('Winter lights: until 6 January a string of small lights glows around the arena and the forts wear snow. You can turn it off in Settings.')]},
{v:'2.0.8',at:'2026-12-21T07:23:27+03:00',t:N_('A new toy: the Bricklayer'),b:[N_('New from wave 8: the Bricklayer, a little crane cart that puts broken bricks back into a fort, one every second and a half.'),N_('Break the cart first, or knock the whole fort flat in one flight so it has nothing left to build.'),N_('How to play lists it once you have met it.')]},
{v:'2.0.7',at:'2026-12-21T00:41:56+03:00',t:N_('Every wave, a fresh arena'),b:[N_('From wave 3, every wave gets a fresh bumper layout built from its land\'s own pieces, so no two waves play the same.'),N_('There is always a clear lane for your first flick, and no corner where your comet can sit safe.'),N_('The fight leaves its marks: broken toys leave flecks in their colour, fast bounces scuff the floor and forts leave dust.'),N_('Rubble at rest goes dark, so the toys that can still hit you stand out. The arena wipes clean at each clear.')]},
{v:'2.0.6',at:'2026-12-20T21:35:15+03:00',t:N_('Every knockout tells you why'),b:[N_('When a run ends, the toy that knocked you out glides in under a lamp, with your toys smashed, forts toppled and best chain. Tap to skip.'),N_('The run-over screen now names the rule of whatever knocked you out, for every enemy and hazard, and how to beat it next time.'),N_('The first time a boss starts a new phase, a short call tells you what to do, like STAY FAST! or BREAK A CRYSTAL!'),N_('Before a boss lands a big move, its name slides in over the boss bar, every time.')]},
{v:'2.0.5',at:'2026-12-20T18:30:05+03:00',t:N_('Enemies now come in squads'),b:[N_('From wave 12, some enemies arrive as a squad: a named team that works together, like a Mender behind two Wardens.'),N_('Each squad has one answer, shown the first time you meet it. Break the whole team for bonus score.'),N_('Six squads to find. How to play lists the ones you have met.')]},
{v:'2.0.4',at:'2026-12-20T15:28:46+03:00',t:N_('Every land has its own look'),b:[N_('Every land has its own bumpers: bottle caps, ice pucks, hex nuts and glass marbles.'),N_('Every land has its own lamp light, so you can tell where you are at a glance.')]},
{v:'2.0.3',at:'2026-12-20T09:32:42+03:00',t:N_('Bosses with a voice'),b:[N_('Every boss now has a title on its entrance card and says what it thinks: when it arrives, when it gets angry, and when it goes down.'),N_('Fall to a boss and the run-over screen names its rule for the phase you fell in, and how to beat it next time.'),N_('Pressure steps have names now, from Light Drizzle up to Supercell. The wave-clear banner calls out each new one.')]},
{v:'2.0.2',at:'2026-12-20T07:25:29+03:00',t:N_('The Flood before the boss'),b:[N_('On waves 19 and 29, and before every boss in endless, THE FLOOD hits once the wave is out: a tide of small enemies pours in.'),N_('The light dims and a red clock counts down. Hold out until it runs dry and the arena is clear, then the boss arrives.'),N_('Flood kills count double for your score, but they drop no XP, gold or STORM: you face the boss with what you earned.')]},
{v:'2.0.1',at:'2026-12-20T03:20:00+03:00',t:N_('Your build shows on your comet'),b:[N_('Every card you hold adds a part to your comet: spikes, studs, rings, fins, nuts on an orbit and a cog for each fusion.'),N_('Parts grow with each level, so a late run looks like your own build. Looks only: your comet plays exactly the same.'),N_('The card you just took floats over your comet with its level when play resumes.')]},
{v:'2.0.0',at:'2026-12-19T01:10:00+03:00',t:N_('Flickstorm 2.0: Smash'),b:[N_('Wave 1 has a fort now: smash its toy blocks, topple towers onto enemies, and break a whole fort in one flight for LEVELED!'),N_('Every hero has a Super: STARFALL, METEOR DROP, MIRROR MAZE and more. Time stops, the move runs, then a RELEASE blasts out.'),N_('Bosses make an entrance and go into OVERDRIVE at 15% health. Every boss kill slows time, breaks the boss apart and stamps SMASHED!'),N_('The title is a toy: flick your comet into the FLICKSTORM letters to dive into a run. One PLAY button and one mode chip hold every mode.')]},
{v:'1.2.60',at:'2026-12-18T11:42:00+03:00',t:N_('Coin Flip: plainer result'),b:[N_('Coin Flip now says GOLD DOUBLED or THE RIFT KEEPS IT, and a lost toss shows a grey coin instead of a red cross.'),N_('Same coin and the same odds: only the words and the coin changed.')]},
{v:'1.2.59',at:'2026-12-18T11:40:00+03:00',t:N_('Final Strike: impact frame'),b:[N_('When a Final Strike lands, the arena flashes a two-frame comic impact: white with ink rays, then ink with white rays.'),N_('With Screen flashes set to Soft you get only the rays, with no flash.')]},
{v:'1.2.58',at:'2026-12-18T11:05:00+03:00',t:N_('New fusion: Full Blast'),b:[N_('Get Capacitor and Impact Wave to level 2 for a new fusion: Full Blast.'),N_('Flick with all your charges full and an Impact Wave goes off where you launch. Worth the wait before a big flick.')]},
{v:'1.2.57',at:'2026-12-18T10:35:00+03:00',t:N_('Chests: cards flip in'),b:[N_('A chest now shows how many cards you get first, then your cards flip over one by one.'),N_('The Daily Cache works the same way: its size first, then the gold flips in. Same rewards as before.')]},
{v:'1.2.56',at:'2026-12-18T09:55:00+03:00',t:N_('Boss best bar'),b:[N_('When a boss arrives, a small gold bar under its name shows how much of it you took on your best try.'),N_('Notches on the bar mark where the boss changes phase, so you can see what you are up against.')]},
{v:'1.2.55',at:'2026-12-18T09:30:00+03:00',t:N_('Final Strike: near misses'),b:[N_('Miss a Final Strike and time eases back instead of snapping, with a soft two-note sigh.'),N_('When the strike can no longer land, it lets go at once, so a miss never holds you up.')]},
{v:'1.2.54',at:'2026-12-18T08:55:00+03:00',t:N_('Boss record bar'),b:[N_('Fall to a boss and the run-over screen draws its health bar: how much you took, with a gold mark at your best.'),N_('Notches show where the boss turned ENRAGED and DESPERATION, so you can see which phase beat you.')]},
{v:'1.2.53',at:'2026-12-18T08:30:00+03:00',t:N_('Final Strike'),b:[N_('When your comet is about to land the last hit of a wave, time slows just before it lands.'),N_('The slow motion after a clear is shorter, so waves end just as fast as before.')]},
{v:'1.2.52',at:'2026-12-18T08:00:00+03:00',t:N_('Your run, wave by wave'),b:[N_('The run-over screen shows your run as a strip: green for a clean wave, amber or red for hearts lost, gold for a boss.'),N_('Share a run and the strip goes with it, so your friends can see where it went wrong.')]},
{v:'1.2.51',at:'2026-12-18T07:30:00+03:00',t:N_('New fusion: Shooting Star'),b:[N_('Get Lucky Star and Splinters to level 2 for a new fusion: Shooting Star.'),N_('Lucky Star bursts come twice as often, and every star you pick up fires a ring of splinters around you.')]},
{v:'1.2.50',at:'2026-12-18T07:00:00+03:00',t:N_('Near misses you can hear'),b:[N_('A GRAZE now comes with a quick whoosh on the side the orb flew past, higher for faster orbs.')]},
{v:'1.2.49',at:'2026-12-18T06:30:00+03:00',t:N_('Calm first waves'),b:[N_('In your very first run, level-up cards wait until the wave is clear, so the first waves are all about flicking.')]},
{v:'1.2.48',at:'2026-12-18T06:00:00+03:00',t:N_('New fusion: Piercer'),b:[N_('Get Phase Core and Ricochet to level 2 for a new fusion: Piercer.'),N_('Your comet slips through enemies more often, and every enemy it passes through powers up Ricochet like a wall bounce.')]},
{v:'1.2.47',at:'2026-12-18T05:30:00+03:00',t:N_('Skip that waits'),b:[N_('Skip on the level-up screen wakes up after a moment, so a stray tap mid-flick no longer throws away your card.')]},
{v:'1.2.46',at:'2026-12-18T04:50:00+03:00',t:N_('Near misses'),b:[N_('When an orb that could hurt you only just misses, GRAZE flashes over your comet with a light tick, so a close dodge feels like a win.')]},
{v:'1.2.45',at:'2026-12-18T04:30:00+03:00',t:N_('Clearer Fusion Cores'),b:[N_('The Inferno core now shows a solid flame and the Plague Reaper core a solid spiked ball, so you can tell them apart at a glance.')]},
{v:'1.2.44',at:'2026-12-18T04:05:00+03:00',t:N_('Music that builds with Pressure'),b:[N_('At higher Pressure the battle music gets fuller too: the bass and lead come in sooner, the hi-hats double up and the melody gets brighter.'),N_('From Pressure 16 a drum fill rolls in every few bars. Below Pressure 5 the music is the same as before.')]},
{v:'1.2.43',at:'2026-12-18T03:35:00+03:00',t:N_('Flash Fuel card'),b:[N_('New card, Flash Fuel: +2 flick charges for 4 waves, but your charges refill 30% slower while you hold it.'),N_('Like Afterburner, it turns up more often in the waves just before a boss.')]},
{v:'1.2.42',at:'2026-12-18T02:20:00+03:00',t:N_('Last heart: a fading trail'),b:[N_('At your last heart, your trail loses its colour. Heal up and the colour comes back.')]},
{v:'1.2.41',at:'2026-12-18T01:26:00+03:00',t:N_('A whole new look'),b:[N_('Every enemy, boss, hero and arena now has a glossy toy look, with bold outlines and bright colours.'),N_('The menus, cards and screens got the same new style.'),N_('Nothing about gameplay changed: the same waves, cards and records.')]},
{v:'1.2.40',at:'2026-12-18T00:55:00+03:00',t:N_('Last Light card'),b:[N_('New card, Last Light: every kill fills STORM faster until the next boss falls, but that boss has 25% more health.'),N_('Take it early in a stretch of ten waves to get the most from it. It is never offered during a boss fight.')]},
{v:'1.2.39',at:'2026-12-17T23:50:00+03:00',t:N_('Music that follows Pressure'),b:[N_('The battle music now speeds up a gear with every point of Pressure: the hotter your run, the faster it plays.'),N_('Lose a heart and the music drops a gear at once. Clear a wave clean and it shifts back up.')]},
{v:'1.2.38',at:'2026-12-17T23:20:00+03:00',t:N_('Afterburner card'),b:[N_('New card, Afterburner: +60% damage for 1 max heart. The damage fades by 10 each wave you clear, then it burns out.'),N_('It turns up more often in the waves just before a boss: take it to crush the boss, or pick something that lasts.')]},
{v:'1.2.37',at:'2026-12-17T22:45:00+03:00',t:N_('Race your best run'),b:[N_('From wave 5, every wave clear shows how far ahead of or behind your best run you are at that wave.'),N_('Close to your best wave, the clear counts the waves left to reach it.'),N_('The wave where your last run ended says so, and clearing it stamps AVENGED.')]},
{v:'1.2.36',at:'2026-12-17T22:06:00+03:00',t:N_('Last heart'),b:[N_('Down to your last heart, the music goes muffled and a soft heartbeat keeps time with it.'),N_('Heal back up and you hear a breath in as the music opens again.')]},
{v:'1.2.35',at:'2026-12-17T21:33:32+03:00',t:N_('Boss records'),b:[N_('Fall to a boss and the run-over screen shows how much of its health you took, and your best.'),N_('The boss intro shows your best, and PAST YOUR BEST flashes when you beat it mid-fight.')]},
{v:'1.2.34',at:'2026-12-17T20:34:49+03:00',t:N_('Named shots'),b:[N_('Kills made in style now get a name: OFF THE WALL, LONG SHOT, POINT BLANK and REVERSAL, each with its own sound.'),N_('The stamp shows how the kill was made, so the angle of a flick matters, not only aiming into the crowd.')]},
{v:'1.2.33',at:'2026-12-17T20:05:19+03:00',t:N_('Plainer words for chests'),b:[N_('Chests and the Daily Cache now name what you get in plain words: MATCH, FULL CHEST and BIG CACHE.'),N_('After wave 30 the button now reads Finish run, and the shop, the doors and one badge use clearer words.')]},
{v:'1.2.32',at:'2026-12-17T19:33:33+03:00',t:N_('A tighter slingshot'),b:[N_('Pull all the way back and the slingshot clicks: your aim now reads MAX at full power.'),N_('Let go of a full pull and your comet launches with a deep boom, a ring and a little kick.')]},
{v:'1.2.31',at:'2026-12-17T19:11:46+03:00',t:N_('New fusion: Backlash'),b:[N_('Get Aegis and Siphon to level 2 for a new fusion: Backlash.'),N_('Every kill brings your shield bubble back sooner, and when a hit breaks it, the bubble bursts and stuns everything around you.')]},
{v:'1.2.30',at:'2026-12-17T18:04:07+03:00',t:N_('A hand for your next flick'),b:[N_('New to the game? When your comet stops in the first waves, a hand shows how to flick it at the closest enemy.'),N_('It goes away once you keep your comet moving and chaining.')]},
{v:'1.2.29',at:'2026-12-17T17:34:04+03:00',t:N_('Boss warnings you can hear'),b:[N_('Each boss now winds up with its own sound before it turns ENRAGED, and plays it deeper before DESPERATION.'),N_('Echoes rise with a soft sound, so you can hear them come back.')]},
{v:'1.2.28',at:'2026-12-17T16:34:37+03:00',t:N_('New dangerous door: Echoes'),b:[N_('A new dangerous path from wave 6: every enemy you break rises once more as a faint echo.'),N_('Echoes are weaker and drop no gold, but every one you break keeps your combo going.')]},
{v:'1.2.27',at:'2026-12-17T15:44:19+03:00',t:N_('Cleaner icons and names'),b:[N_('The SWARM door and Endless Swarm now show a crowd of dots for their icon.'),N_('Venom is now called Toxin, and Phoenix Feather is now Last Ember with an ember icon. Both work exactly as before.')]},
{v:'1.2.26',at:'2026-12-17T14:34:48+03:00',t:N_('Daring paths'),b:[N_('Take the dangerous path three times in a row and the third one pays a second big reward when you clear it.'),N_('The door cards show your Daring count. A calm path ends the streak, and a ??? door keeps it going.')]},
{v:'1.2.25',at:'2026-12-17T13:34:11+03:00',t:N_('Cascade record'),b:[N_('Your biggest Chain Reaction cascade is now kept in Records. Beat it in a run and NEW BEST pops up under the count.'),N_('New trophy: set off a cascade of 10 blasts to earn the title Chain Reactor.')]},
{v:'1.2.24',at:'2026-12-17T12:35:04+03:00',t:N_('Bigger cascades'),b:[N_('Chain Reaction blasts now go off one after another with rising booms, so you can watch a cascade rip through a pack.'),N_('Set off 3 or more blasts at once to see CASCADE and the count. Six or more shake the whole arena.')]},
{v:'1.2.23',at:'2026-12-17T11:34:25+03:00',t:N_('Chain Reaction'),b:[N_('New dangerous door: Chain Reaction. Every enemy bursts when it falls, so one good flick can set off a whole pack.'),N_('The blasts hurt you too while you are slow. Stay fast until they die down.'),N_('The browser game now has a Privacy policy button in Settings.')]},
{v:'1.2.22',at:'2026-12-17T10:33:12+03:00',t:N_('Progress you can keep'),b:[N_('If the browser game cannot keep your progress in a window, the title screen now says so and links to the game in its own tab.'),N_('Anonymous play statistics now tell a real first tap apart from automated page visits, so we can improve the first minute.')]},
{v:'1.2.21',at:'2026-12-17T08:33:14+03:00',t:N_('A cleaner first screen on the web'),b:[N_('In the browser, the title screen before your first run now has one clear thing to do: play.'),N_('The browser game now looks the same on game sites as on our own page, with its version number.'),N_('Links to the browser game now show a full preview card in chats and on social sites.')]},
{v:'1.2.20',at:'2026-12-17T06:33:17+03:00',t:N_('Last Warden wavers'),b:[N_('When a Warden is the last enemy left in a wave, its shield wavers and turns slowly.'),N_('Its shield band turns amber and cracks. Fly around it and hit it from behind to end the wave.'),N_('A worn-out Warden also stops healing itself, so a wave never ends in a long standoff.')]},
{v:'1.2.19',at:'2026-12-17T05:46:48+03:00',t:N_('Bargain'),b:[N_('From wave 6, a wave cleared without losing a heart can call a bargain: two relics to choose from.'),N_('Take one for the rest of the run, but it costs 1 max heart and raises your Pressure by 2. Or walk away.'),N_('It comes at most once every 8 waves and twice a run, never on boss waves or in the Daily Rift.')]},
{v:'1.2.18',at:'2026-12-17T04:52:00+03:00',t:N_('Splitter'),b:[N_('From wave 7, a Splitter prism drops in the waves without a Lodestone. Fly through it fast to split your comet.'),N_('Your next 3 flicks each fire two extra comets in a fan. Little diamonds around your comet count the flicks left.'),N_('The Lodestone now drops every other wave, so the two take turns.')]},
{v:'1.2.17',at:'2026-12-17T03:34:09+03:00',t:N_('Boss Tells'),b:[N_('Bosses now warn you before they change: they stop, blink and a ring closes in for a second.'),N_('At half health a boss turns Enraged and fires a ring of orbs, one aimed right at you. Dodge it!'),N_('Its Desperation attack also waits for the warning, so you can get clear or land free hits.')]},
{v:'1.2.16',at:'2026-12-17T02:34:14+03:00',t:N_('Lodestone'),b:[N_('From wave 6, a Lodestone drops late in most waves. Fly through it fast to open it.'),N_('For a few seconds it drags nearby enemies into a pile. Flick through the pile for a big chain.'),N_('Heavy enemies are pulled more slowly, and bosses not at all.')]},
{v:'1.2.15',at:'2026-12-17T01:33:04+03:00',t:N_('Frozen means frozen'),b:[N_('A frozen or stunned Warden can no longer turn its shield. Fly around it and hit it from behind.'),N_('A held Warden\'s shield frosts over and cracks, and a hit in its back shows OPEN!'),N_('Slowed Wardens turn more slowly, and in a Still Wave they hold their shields still while you fly fast.')]},
{v:'1.2.14',at:'2026-12-17T00:34:45+03:00',t:N_('Overclock Cell'),b:[N_('From wave 4, an Overclock Cell drops once in most waves. Fly through it fast to refill every charge.'),N_('For 6 seconds after, your charges come back three times faster. A ring around your comet shows the time left.'),N_('Boss waves, the Daily Rift and Boss Rush stay as they were.')]},
{v:'1.2.13',at:'2026-12-16T23:32:43+03:00',t:N_('Storm Sweep'),b:[N_('At Pressure 20, the top of the storm, a Seer\'s beam stays lit for a moment and turns after you.'),N_('Sweeping beams are edged in violet. Keep flying ahead of one; resting or doubling back gets you caught.'),N_('Boss waves and Boss Rush stay as they were.')]},
{v:'1.2.12',at:'2026-12-16T22:32:42+03:00',t:N_('Pressure trophies'),b:[N_('Three new trophies for climbing Pressure: reach 10, 15 and 20.'),N_('Pressure 10 and 15 each give a title. Pressure 20, the top of the storm, gives a new comet skin: Supercell.'),N_('Already climbed that high? They are yours as soon as you open the game.')]},
{v:'1.2.11',at:'2026-12-16T21:32:50+03:00',t:N_('Storm Eye'),b:[N_('From Pressure 18, the Storm Eye opens: dark orbs bend toward you for a moment after they are fired.'),N_('Seeking orbs trail a violet tail. Turn hard across their path to slip them, because flying fast alone no longer keeps you safe.'),N_('Boss waves and Boss Rush stay as they were.')]},
{v:'1.2.10',at:'2026-12-16T20:32:52+03:00',t:N_('Still Wave thaw'),b:[N_('In a Still Wave, the last enemy left now thaws and comes for you, so a wave can no longer stall in a corner.'),N_('Frozen enemies in a Still Wave now wear a frost ring, so you can see at a glance who is frozen.')]},
{v:'1.2.9',at:'2026-12-16T19:33:23+03:00',t:N_('Storm Tempo'),b:[N_('From Pressure 8, level-up and chest picks wait until the wave is clear, so the fight never stops.'),N_('At high Pressure the next wave comes sooner: a shorter pause after each clear.'),N_('Your level label shows how many picks are waiting for you.')]},
{v:'1.2.8',at:'2026-12-16T18:32:51+03:00',t:N_('Storm Front'),b:[N_('From Pressure 15, a Storm Front rolls in: every few seconds a marked stone falls where you are.'),N_('Keep moving, or be fast when it lands. The stones smash enemies too, so lead them in.'),N_('It gets faster as your Pressure climbs. Boss waves stay clear of it.')]},
{v:'1.2.7',at:'2026-12-16T17:39:18+03:00',t:N_('Pressure at the top'),b:[N_('From Pressure 12, healing is halved (Thin Mending) until your Pressure drops below 12. A small heart by the wave number shows it.'),N_('Bigger crowds at high Pressure no longer drop more hearts.'),N_('Your highest Pressure is now a record, with new goals: reach Pressure 10, 15 and 20.')]},
{v:'1.2.6',at:'2026-12-16T16:44:00+03:00',t:N_('Pressure'),b:[N_('New: Pressure. Clear a wave without losing a heart and it rises by 1; every heart you lose drops it by 2.'),N_('Each level brings more enemies, faster and attacking more often, plus more score. The small ones still pop in one hit.'),N_('Strong players now play at their own edge instead of cruising, and veterans start a few levels up.'),N_('Your Pressure shows next to the wave number, and your peak is on the run-over screen.')]},
{v:'1.2.5',at:'2026-12-16T16:19:00+03:00',t:N_('The update log'),b:[N_('New: this update log. Tap the scroll at the top of the title screen to see what changed and when.'),N_('A red dot on the scroll means there is something new since you last looked.')]},
{v:'1.2.4',at:'2026-12-16T15:44:00+03:00',t:N_('Chase your record'),b:[N_('The wave that ties your best wave now says so in its banner.'),N_('Beat it for a gold NEW RECORD moment and a STORM boost.'),N_('Fall just short and the run-over screen tells you how close you came.')]},
{v:'1.2.3',at:'2026-12-16T12:39:00+03:00',t:N_('The Spark'),b:[N_('From wave 3, one enemy carries a gold Spark.'),N_('Hit it with a fast comet for a sure critical hit.'),N_("That whole flick's tally counts double, kills before the hit included.")]},
{v:'1.2.2',at:'2026-12-16T09:27:00+03:00',t:N_('Fusion Cores'),b:[N_('When two abilities are ready to fuse, the next elite or boss drops a Fusion Core.'),N_('Smash it with a fast comet to fuse them.'),N_("Your comet wears the fusion's colours for the rest of the run.")]},
{v:'1.2.1',at:'2026-12-16T06:21:00+03:00',t:N_('Feel your power grow'),b:[N_('Small enemies no longer soak up hits late in a run.'),N_('They come in bigger crowds and pop in one clean hit as your build gets stronger.'),N_('After each boss, a Victory Lap: a huge crowd of weak enemies to mow down.')]},
{v:'1.2.0',at:'2026-12-16T03:01:00+03:00',t:N_('The big run update'),b:[N_('Pick an Omen before each run: an upside, a downside and a score bonus.'),N_('Quick Start: after your first win, skip ahead to wave 11.'),N_('Faster, more varied opening waves, and the odd surprise wave with real rewards.'),N_('Every flick ends with a tally that pays XP and STORM, and the last kill of a wave gets a slow-motion finish.')]},
{v:'1.1.1',at:'2026-12-16T01:05:00+03:00',t:N_('A cleaner title screen'),b:[N_('One big PLAY button, with Boss Rush and Daily Rift side by side.'),N_('The rest is grouped under Profile and Upgrades.'),N_('Missions, Daily Cache and Settings sit in the top corner.')]},
{v:'1.1.0',at:'2026-12-15T12:00:00+03:00',t:N_('Deeper runs, more languages'),b:[N_('Play in Portuguese, Spanish, Indonesian and Russian.'),N_('Heat goes up to 10, and the new Records screen keeps your best runs.'),N_('New enemy shapes and a sharper look.')]},
];
const LANGQ=(()=>{const m=/[?&]lang=([a-z]{2})(&|$)/.exec(location.search);return m&&LANGS.includes(m[1])?m[1]:''})();
let LANG='en',LT=null;
/* Auto follows the device's first language only: pt, es, id (or the old code "in") and ru; anything else is English */
function langAuto(){let l='';try{l=String((navigator.languages&&navigator.languages[0])||navigator.language||'')}catch(e){}l=l.toLowerCase().split(/[-_]/)[0];return l==='pt'||l==='es'||l==='ru'?l:l==='id'||l==='in'?'id':'en'}
function langWant(){const s=G.set&&G.set.lang;return LANGQ||(LANGS.includes(s)?s:langAuto())}
const plural=(l,n)=>{n=Math.abs(+n)||0;if(l==='id')return 0;if(l!=='ru')return n===1?0:1;if(n%1)return 1;const a=n%10,b=n%100;return a===1&&b!==11?0:a>=2&&a<=4&&(b<12||b>14)?1:2};
const tfill=(s,a)=>a.length?s.replace(/\{(\d)\}/g,(m,i)=>a[i]===undefined?m:a[i]):s;
function T(k,...a){let s=LT?LT[k]:undefined;if(s===undefined){if(LT&&k&&window.__i18nMiss)window.__i18nMiss[k]=1;const i=k.indexOf('##');s=i<0?k:k.slice(0,i)}return tfill(s,a)}
function TN(k,n,...a){const own=!!LT&&LT[k]!==undefined,f=T(k).split('|');return tfill(f[Math.min(plural(own?LANG:'en',n),f.length-1)].replace(/\{n\}/g,n),a)}
const Tq=s=>LT&&LT[s]!==undefined?LT[s]:s;
function setLang(){let l=langWant();if(l!=='en'&&!FSL[l])l='en';LANG=l;LT=l==='en'?null:FSL[l];
  try{document.documentElement.lang=LTAG[l]}catch(e){}
  /* Russian: the Cyrillic Rubik files load only when Cyrillic text is drawn, and canvas text does not wait for them, so fetch them now and redraw */
  if(l==='ru')try{for(const f of ['800 20px Rubik','700 14px Rubik','500 14px Rubik','400 14px Rubik','400 14px Toy'])document.fonts.load(f,'Жя').then(()=>{bgDirty=true})}catch(e){}
  /* elite affix names are drawn straight from AFX by the enemy drawing code, so their n reads through T */
  if(typeof AFX!=='undefined')for(const k in AFX){const o=AFX[k],d=Object.getOwnPropertyDescriptor(o,'n');if(d&&!d.get){const en=d.value;Object.defineProperty(o,'n',{get:()=>T(en),enumerable:true,configurable:true})}}
  /* text that sits in index.html (the Records title buttons use data-t for their id, so the sheet is left alone) */
  document.querySelectorAll('[data-t]').forEach(e=>{if(!e.closest('#shB'))e.textContent=T(e.dataset.t)});document.querySelectorAll('[data-ta]').forEach(e=>e.setAttribute('aria-label',T(e.dataset.ta)))}

/* ---------- save ---------- */
const SKEY='flickstorm-v1';
function defG(){return{v:1,gold:0,best:0,runs:0,wins:0,bestChain:0,bestLevel:0,hero:'nova',heroes:{nova:1},ws:{},forge:{lvl:0,t:Date.now()},heat:0,heatMax:0,missions:[],mdone:0,
  set:{sfx:1,music:.7,aim:'pull',shake:1,nums:1,haptics:1,storm:'R',gfx:'auto',flash:1,stats:1,remind:0,lang:'auto',supI:'auto',mode:'normal',wlights:1},run:null,hints:{},tot:{kills:0,bounces:0,crits:0,gold:0,chests:0,bosses:0,time:0,runs:0,fusions:0,relics:0,risky:0,perfects:0,rt:0,blk:0,lvl:0},ach:{},skins:{hero:1},skin:'hero',seen:{},
  /* depth update: save schema 2 (records per hero and Heat, marks, titles, badges, Daily Rift history) */
  sv:2,wb:{},bw:{},rec:{},mk:{},titles:{},title:'',bdg:{},rh:[],dtry:''}}
let G=defG(),LOADED=false;
/* the desktop file and localStorage normally agree; if they differ (a cloud copy from another PC, a failed write) the one with more play time wins.
   Anything that is not a version 1 save is ignored; markup characters are never part of a save (saveText drops them), so they are dropped here too */
const okSave=raw=>{if(!raw)return null;try{const s=JSON.parse(String(raw).replace(/[<>]/g,''));return s&&typeof s==='object'&&s.v===1?s:null}catch(e){return null}};
const saveTime=s=>+((s&&s.tot||{}).time)||0;
/* the newer of two saves: more play time, or as much and written later (sn counts the writes; saves from before it have none) */
const newerSave=(a,b)=>{const d=saveTime(a)-saveTime(b);return d>0||d===0&&(a.sn|0)>(b.sn|0)};
/* save safety (big push, 23 Dec): SBAK keeps the text of the last save that was read well at a start. A save that is there but cannot be read
   (cut off, damaged) is put aside in SBAD and SBAK is used; before, the game started blank and wrote the blank save over it, and in the phone
   app over the good copy in the app's preferences too. SBROKE tells the boot code (ui.js) to look at that copy. SRAW is the text this page
   last read or wrote: another text in storage means another tab of the game has played since (web) */
const SBAK=SKEY+'-bak',SBAD=SKEY+'-bad';let SBROKE=false,SRAW='';
function readSave(){let a=null,b=null,raw=null;if(FSD){try{a=okSave(FSD.loadSave())}catch(e){}}try{raw=localStorage.getItem(SKEY)}catch(e){}b=okSave(raw);
  if(b){SRAW=raw;try{if(localStorage.getItem(SBAK)!==raw)localStorage.setItem(SBAK,raw)}catch(e){}}
  else if(raw){SBROKE=true;try{localStorage.setItem(SBAD,raw)}catch(e){}try{b=okSave(localStorage.getItem(SBAK))}catch(e){}}
  if(a&&b)return newerSave(b,a)?b:a;return a||b}
/* a saved run this version cannot play (its hero, wave, hearts or cards are gone or broken, a Climb without its tower) is put aside at the start,
   so Continue never opens a dead run; door rows this version does not know (a run saved by a newer version) are drawn again */
function runOk(r){const ob=v=>!!v&&typeof v==='object'&&!Array.isArray(v),num=v=>typeof v==='number'&&isFinite(v)&&v>=0;
  if(!ob(r)||!HEROES[r.hero]||!num(r.wave)||!num(r.hp)||r.hp<=0||!ob(r.cards)||/climb$/.test(r.mode||'')&&!ob(r.climb))return false;
  const bad=d=>!d||typeof d!=='object'||!!(d.ev&&!EVT[d.ev]||d.rew&&!DOOR_REW[d.rew]||d.rew2&&!DOOR_REW[d.rew2]);
  if(r.doors&&(!Array.isArray(r.doors)||!r.doors.length||r.doors.some(bad)))r.doors=null;if(r.door&&bad(r.door))r.door=null;return true}
function load(){try{const s=readSave();if(s&&s.v===1){const d=defG();G=Object.assign(d,s);G.set=Object.assign(defG().set,s.set||{});G.tot=Object.assign(defG().tot,s.tot||{});G.forge=Object.assign(defG().forge,s.forge||{});G.heroes=Object.assign({nova:1},s.heroes||{});G.ws=s.ws||{};G.hints=s.hints||{};G.ach=s.ach||{};G.seen=s.seen||{};if(!s.seen&&typeof EN!=='undefined'){const b=s.best|0;for(const k in EN)if(EN[k].wt&&EN[k].w0<=b)G.seen[k]=1;BOSSES.forEach((x,i)=>{if((i+1)*10<=b)G.seen['boss_'+x.id]=1})}G.skins=Object.assign({hero:1},s.skins||{});const d0=defG();for(const k in d0){const a=d0[k],b=G[k];if(a===null)continue;if(Array.isArray(a)?!Array.isArray(b):(typeof b!==typeof a||b===null||Array.isArray(b)||(typeof a==='number'&&!isFinite(b))))G[k]=a}
    if(typeof depthMigrate==='function')depthMigrate(s)}}catch(e){}}
function saveText(){return JSON.stringify(G).replace(/[<>]/g,'')}
/* a full storage: the queue of play statistics and the spare copy make room for the save. The progress another tab or window has made since is never written over */
function save(){if(!LOADED)return;if(otherTab(document.hidden?1:2))return;let j;G.sn=(G.sn|0)+1;try{j=saveText()}catch(e){return}
  for(const k of ['',TELQ,SBAK,SBAD]){try{if(k)localStorage.removeItem(k);localStorage.setItem(SKEY,j);SRAW=j;break}catch(e){}}
  if(FSD){try{FSD.writeSave(j)}catch(e){}}if(NAT)natSave(j)}
/* web: has another tab or window saved since this page last read or wrote the save? m 1: at all, 2: with more play time than here */
function otherTab(m){if(NAT||FSD||!SRAW)return false;try{const c=localStorage.getItem(SKEY);if(!c||c===SRAW)return false;const s=okSave(c);return !!s&&(m===1||saveTime(s)>saveTime(G))}catch(e){return false}}
/* back on this tab or window: newer progress is loaded; on the title any other save is (a purchase made there); in a run this tab goes on and its saves count again
   (a Climb would be lost by a reload, and opening a second tab already writes a save) */
function tabBack(){if(!LOADED||document.hidden||!otherTab(1))return false;if(otherTab(2)||state==='home'||typeof TBX==='object'&&TBX.on/* a Toy Box practice counts play time it gives back: never compare with it (toybox.js) */){LOADED=false;location.reload();return true}try{SRAW=localStorage.getItem(SKEY)}catch(e){}return false}
/* a web copy that cannot write localStorage (sandboxed iframe, blocked third-party storage) plays but forgets every unlock on reload: the title screen says so (SPRINT funnel 5) */
const NOSAVE=!NAT&&!FSD&&(/[?&]nosave=1/.test(location.search)||(()=>{try{const k='flickstorm-probe';localStorage.setItem(k,'1');localStorage.removeItem(k);return false}catch(e){return true}})());
/* phone app: the save is also kept in the app's own preferences, in case the system empties the web view's storage */
/* natHold: while the boot code still waits for that copy, nothing is written over it */
let natT=0,natJ='',natHold=false;
function natFlush(){if(!NAT||!natJ||natHold)return;clearTimeout(natT);natT=0;const j=natJ;natJ='';nat('Preferences','set',{key:SKEY,value:j}).catch(()=>{})}
function natSave(j){natJ=j;if(!natT&&!natHold)natT=setTimeout(natFlush,500)}
/* never write before the real save was read: a script that failed to load must not replace the file with an empty save */
if(FSD)addEventListener('beforeunload',()=>{if(!LOADED||(typeof TBX==='object'&&TBX.on))return;/* toybox.js: a practice run is never written */try{FSD.writeSaveSync(saveText())}catch(e){}});

/* ---------- audio shim (audio.js may be missing or fail; never throw) ---------- */
function sfx(n,o){if(!G.set.sfx)return;try{window.FXA&&window.FXA.sfx(n,o)}catch(e){}}
function mus(fn,a){try{const m=window.FXA&&window.FXA.music;if(m&&typeof m[fn]==='function')m[fn](a)}catch(e){}}
function applyVol(){try{window.FXA&&window.FXA.setVolumes&&window.FXA.setVolumes(G.set.sfx?1:0,G.set.music);if(audioOn)mus(G.set.music>0?'start':'stop')}catch(e){}}
let audioOn=false;
function unlockAudio(){try{if(window.FXA){window.FXA.unlock();const ac=window.FXA.ctx;if(ac&&!ac.__fsI){ac.__fsI=1;ac.addEventListener('statechange',()=>{if(ac.state==='interrupted'&&state==='play'&&typeof openMenu==='function')openMenu()})}if(!audioOn){audioOn=true;applyVol()}if(!audChk){audChk=setTimeout(()=>{audChk=0;try{const c=window.FXA.ctx,st=c?c.state:'none';if(st!=='running'&&!document.hidden&&!audSeen[st]){audSeen[st]=1;tel('audio',{st,rb:window.FXA.rebuilds|0})}}catch(e){}},1500)}}}catch(e){}}
let audChk=0;const audSeen={};

/* ---------- canvas ---------- */
const cv=$('cv'),cx=cv.getContext('2d');
const AW=400,AH=700;
let W=0,H=0,DPR=1,SC=1,OX=0,OY=0,SAT=0,SAB=0,bgDirty=true,LOWFX=false,WIDE=false,PULL=100,UIZ=1;
const lowFx=()=>G.set.gfx==='low'||(G.set.gfx!=='high'&&LOWFX);
function readSafe(){const p=document.createElement('div');p.style.cssText='position:fixed;top:0;left:0;width:1px;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none';document.body.appendChild(p);const cs=getComputedStyle(p);SAT=parseFloat(cs.paddingTop)||0;SAB=parseFloat(cs.paddingBottom)||0;p.remove()}
/* a phone's web view reports its notch and home-bar insets a moment after the page starts, with no resize event: measure again */
function safeWatch(){let n=0;const iv=setInterval(()=>{const a=SAT,b=SAB;readSafe();if(a!==SAT||b!==SAB)resize();if(++n>12)clearInterval(iv)},250)}
let DCAP=3,SDOCK=false;
function resize(){readSafe();W=innerWidth;H=innerHeight;DPR=Math.min(lowFx()?1.5:G.set.gfx==='high'?3:DCAP,window.devicePixelRatio||1);cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
  WIDE=W>=900&&W/H>=1.25;document.body.classList.toggle('wide',WIDE);document.body.classList.toggle('keys',!COARSE);
  {const wt=$('waveT');if(wt)wt.dataset.l=''}
  if(WIDE){/* arena centred, HUD lives in the two side panels */
    const m=clamp(H*.03,16,30);SC=Math.min((H-m*2)/AH,(W-520)/AW);OX=(W-AW*SC)/2;OY=(H-AH*SC)/2;PULL=clamp(H*.2,120,210);
    /* big monitors: the HTML interface is zoomed so text keeps its size relative to the arena; lengths handed to CSS are pre-divided */
    UIZ=clamp(H/1080,1,2.4);const st=document.documentElement.style,z=UIZ;st.setProperty('--ui',z.toFixed(3));st.setProperty('--vw',(W/z/100)+'px');st.setProperty('--vh',(H/z/100)+'px');st.setProperty('--sl',((W-OX+26)/z)+'px');st.setProperty('--sr',((OX+AW*SC+26)/z)+'px');st.setProperty('--at',(OY/z)+'px');st.setProperty('--ah',(AH*SC/z)+'px');st.setProperty('--sw',clamp((OX-60)/z,190,300)+'px')}
  else{/* phones and upright tablets: the HTML interface is zoomed to the screen (designed at 390 wide), so text and buttons keep their size relative to the device */
    const st=document.documentElement.style,z=UIZ=clamp(Math.min(W/390,H/790),.9,2.2);st.setProperty('--ui',z.toFixed(3));st.setProperty('--vw',(W/z/100)+'px');st.setProperty('--vh',(H/z/100)+'px');const top=SAT+84*z,bot=Math.max(SAB,8)+10;SC=Math.min((W-10)/AW,(H-top-bot)/AH);OX=(W-AW*SC)/2;const slack=Math.max(0,(H-top-bot)-AH*SC),sb=64*z,dockH=sb+14*z;SDOCK=slack>=dockH;OY=top+(SDOCK?(slack-dockH)*.3:slack*.15);PULL=Math.min(W,H)*.26;
    st.setProperty('--hx',(Math.max(0,OX-10*z)/z)+'px');st.setProperty('--hp',Math.min(10,OX/z).toFixed(2)+'px');
    {const below=H-(OY+AH*SC);st.setProperty('--sbb',((SDOCK?Math.max(SAB,8)+Math.max(0,(below-Math.max(SAB,8)-sb)/2):below+10*z)/z).toFixed(1)+'px');st.setProperty('--sbx',((OX+(SDOCK?2:10*z))/z).toFixed(1)+'px')}}
  {const st=document.documentElement.style;st.setProperty('--sat',(SAT/UIZ)+'px');st.setProperty('--sab',(SAB/UIZ)+'px');if(WIDE){st.setProperty('--hx','0px');st.removeProperty('--sbb');st.removeProperty('--sbx');st.removeProperty('--hp');SDOCK=false}}
  if(typeof layoutHud==='function')layoutHud();bgDirty=true}
addEventListener('resize',()=>setTimeout(resize,60));
addEventListener('load',safeWatch);document.addEventListener('visibilitychange',()=>{if(!document.hidden)safeWatch()});
addEventListener('orientationchange',()=>setTimeout(resize,250));
document.addEventListener('touchmove',e=>{if(e.target===cv)e.preventDefault()},{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('dblclick',e=>e.preventDefault());
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());
try{document.fonts.load('800 20px Rubik').then(()=>{bgDirty=true});document.fonts.load('700 14px Rubik');document.fonts.load('500 14px Rubik');document.fonts.load('400 20px Toy','AaЖя').then(()=>{bgDirty=true})}catch(e){}

function hexA(col,a){const n=parseInt(col.slice(1),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
/* mix a #rrggbb colour toward white (t>0) or black (t<0) */
const SHADE={};
function shade(col,t){t=Math.round(t*8)/8;const k=col+t;let v=SHADE[k];if(v)return v;const n=parseInt(col.slice(1),16),f=t<0?0:255,a=Math.abs(t),c=x=>Math.round(x+(f-x)*a);return SHADE[k]='rgb('+c(n>>16&255)+','+c(n>>8&255)+','+c(n&255)+')'}

/* haptics: Android vibrate, or the iOS switch-checkbox tick (works on some iOS versions, only inside a tap) */
let hapEl=null,hapT=0,hapS=0;
/* a stronger buzz is never swallowed by a light tick that came just before it */
function haptic(ms){if(!G.set.haptics||!COARSE)return;const now=performance.now(),s=ms||12;if(now-hapT<60&&s<=hapS)return;hapT=now;hapS=s;
  if(NAT){nat('Haptics','impact',{style:(ms||12)>=40?'HEAVY':(ms||12)>=20?'MEDIUM':'LIGHT'}).catch(()=>{});return}
  try{if(navigator.vibrate){navigator.vibrate(ms||12);return}
    if(!/iP(hone|ad|od)/.test(navigator.userAgent))return;
    if(!hapEl){hapEl=document.createElement('label');hapEl.setAttribute('aria-hidden','true');hapEl.style.cssText='position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';hapEl.innerHTML='<input type="checkbox" switch tabindex="-1">';document.body.appendChild(hapEl)}
    hapEl.click()}catch(e){}}
let toastT=0,toastCur=null;const TQ=[];
function hapticN(type){if(!G.set.haptics||!COARSE)return;const now=performance.now();if(now-hapT<120)return;hapT=now;hapS=30;if(NAT){nat('Haptics','notification',{type:type||'WARNING'}).catch(()=>{});return}try{if(navigator.vibrate)navigator.vibrate([10,50,10])}catch(e){}}
function toastShow(m,ms){const t=$('toast');toastCur=m;t.innerHTML=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>{t.classList.remove('on');toastT=setTimeout(toastNext,350)},ms||2200)}
function toastNext(){toastCur=null;const now=performance.now();let n;while((n=TQ.shift())&&now-n[2]>5000);if(n)toastShow(n[0],n[1])}
function toast(msg,ms,urgent){if(urgent){if(toastCur!==null&&toastCur!==msg&&$('toast').classList.contains('on')&&TQ.length<3)TQ.unshift([toastCur,2600,performance.now()]);toastShow(msg,ms);return}if(toastCur===null){toastShow(msg,ms);return}if(msg!==toastCur&&TQ.length<3&&!TQ.some(q=>q[0]===msg))TQ.push([msg,ms,performance.now()])}

/* ---------- play statistics ----------
   Anonymous numbers about how the game is played, so problems can be found and fixed: a random install id, no name,
   no account, no advertising id, no contacts or location. Nothing is sent while TEL_KEY is empty, and nothing is
   recorded when the player turns "Play statistics" off in Settings. Events wait in a small local queue, so offline
   play is counted the next time the game is online. ?teldbg=1 collects events in TEL.log without sending them. */
const TEL_HOST='https://eu.i.posthog.com',TEL_KEY='phc_mcMkrz8RjenvTJTMvoJrn9vGESsHN4Hk28hRYZ3WBFqc';
const TEL={q:[],log:/[?&]teldbg=1/.test(location.search)?[]:null,sid:Math.random().toString(36).slice(2,12),n:0,t0:Date.now(),errs:0,seen:{},busy:false,dirty:false,fc:0,run:null,wv:null};
const TELQ='flickstorm-telq';
function telAvail(){return !!TEL.log||(!!TEL_KEY&&location.protocol!=='file:'&&!/[?&]notel=1/.test(location.search))}
function telOn(){return telAvail()&&!(G.set&&+G.set.stats===0)}
const TEL_SRC=(()=>{try{const m=/[?&]src=([a-z0-9_-]{1,16})(&|$)/.exec(location.search);if(m){sessionStorage.fsSrc=m[1];return m[1]}return sessionStorage.fsSrc||''}catch(e){return''}})();
function telPlat(){try{if(NAT)return Capacitor.getPlatform()}catch(e){}return DESK?'desktop':'web'}
function telBase(){const d=G.t0?Math.floor((Date.now()-G.t0)/864e5):0;return{v:VERSION,build:BUILD,plat:telPlat(),src:TEL_SRC||undefined,sid:TEL.sid,scr:innerWidth+'x'+innerHeight,dpr:Math.round((window.devicePixelRatio||1)*10)/10,lang:(navigator.language||'').slice(0,5),ui:LANG,lowfx:lowFx()?1:0,day:d,sess:G.ns|0,runs:(G.tot&&G.tot.runs)|0,best:G.best|0}}
function tel(ev,p){try{if(!telOn())return;if(!G.tid){G.tid='i'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);G.t0=Date.now();save()}
  const o={e:ev,t:Date.now(),n:++TEL.n,u:telUid(),p:p||{}};TEL.q.push(o);if(TEL.q.length>400)TEL.q.splice(0,TEL.q.length-400);if(TEL.log)TEL.log.push(o);TEL.dirty=true}catch(e){}}
function telUid(){try{if(crypto.randomUUID)return crypto.randomUUID()}catch(e){}return'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,ch=>{const r=Math.random()*16|0;return(ch==='x'?r:r&3|8).toString(16)})}
function telStore(){if(!TEL.dirty)return;TEL.dirty=false;try{localStorage.setItem(TELQ,JSON.stringify(TEL.q.slice(-400)))}catch(e){}}
function telFlush(last){telStore();try{if(!TEL_KEY||!TEL.q.length||TEL.busy||!telOn())return;const n=Math.min(TEL.q.length,100),base=telBase(),url=TEL_HOST+'/batch/';
  const body=JSON.stringify({api_key:TEL_KEY,batch:TEL.q.slice(0,n).map(x=>({event:x.e,uuid:x.u||telUid(),timestamp:new Date(x.t).toISOString(),properties:Object.assign({distinct_id:G.tid,$process_person_profile:false,$geoip_disable:true,seq:x.n},base,x.p)}))});
  const done=()=>{TEL.q.splice(0,n);TEL.dirty=true;telStore()};
  TEL.busy=true;fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:!!last&&body.length<60000}).then(r=>{if(r.ok)done()}).catch(()=>{}).then(()=>{TEL.busy=false})}catch(e){TEL.busy=false}}
function telErr(msg,src,line,col,stack){try{if(TEL.errs>=10)return;const k=String(msg).slice(0,80)+':'+line+':'+col;if(TEL.seen[k])return;TEL.seen[k]=1;TEL.errs++;
  tel('error',{msg:String(msg).slice(0,200),src:String(src||'').split('/').pop().split('?')[0],line:line|0,col:col|0,stack:String(stack||'').replace(/https?:\/\/[^\s)]*\//g,'').slice(0,500),state:typeof state==='string'?state:'',wave:typeof R==='object'&&R?R.wave|0:0})}catch(e){}}
addEventListener('error',e=>telErr(e.message,e.filename,e.lineno,e.colno,e.error&&e.error.stack));
addEventListener('unhandledrejection',e=>{const r=e.reason;telErr('promise: '+(r&&r.message||r),'',0,0,r&&r.stack)});
function telInit(){if(!telAvail())return;try{const s=JSON.parse(localStorage.getItem(TELQ)||'[]');if(Array.isArray(s))TEL.q=s.filter(x=>x&&x.e&&x.t>Date.now()-30*864e5).slice(-400)}catch(e){}
  (function fr(){TEL.fc++;requestAnimationFrame(fr)})();setInterval(()=>telFlush(false),20000);setTimeout(()=>telFlush(false),2500);setTimeout(()=>telFlush(false),9000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){tel('app_hide',{dur:Math.round((Date.now()-TEL.t0)/1000)});telFlush(true)}else{TEL.t0=Date.now();tel('app_show',{});setTimeout(()=>telFlush(false),1500)}});
  addEventListener('pagehide',()=>telFlush(true))}

/* ---------- Flickstorm 2.0 foundation (PLAN-2.0 9.1 F1; contract: flickstorm-growth/big/FOUNDATION-A.md) ----------
   Feature flags, exactly the Pressure way (PR_ON): a feature is on when its V2 entry is 1, it is not switched off by
   v2off=<list>|all (honoured only on file: pages and on ?test pages of a dev host, so a player cannot switch 2.0 off), and a
   ?test page of a dev host asks for it with &v2 or the feature's own flag (&wreck, &super, ...); without a flag it sees 1.2.60.
   Dev host = file:, localhost/127.0.0.1/[::1], a LAN address or a trycloudflare tunnel (ui.js devHost without ?dev=1). On the
   public web and in the apps ?test does not switch 2.0 off. */
/* 2.0a integration (Ia): drop a ships wreck, super, boss and home; lands, trials and climb are drop b stubs (no-ops) */
const V2={wreck:1,super:1,boss:1,lands:1,trials:1,climb:1,home:1,quirk:1,flood:1,voice:1,arena:1,squads:1,call:1,curtain:1,marks:1,mason:1,mat:1,winter:1,open:1,squash:1,apart:1,smooth:1,bmus:1,breath:1,rematch:1,qspr:1,fly:1,bankf:1,stock:1,heft:1,hlead:1,intent:1,toybox:1,toyprac:1,card916:1,board:1,sup2:1};
const V2T=TEST&&(location.protocol==='file:'||/(^|\.)trycloudflare\.com$/.test(location.hostname)||/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)||/^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(location.hostname));
const V2OFF=(()=>{if(!V2T&&location.protocol!=='file:')return '';const m=location.search.match(/[?&]v2off=([a-z0-9,]*)/);return m?','+m[1]+',':''})();
const V2URL={};
for(const k in V2)V2URL[k]=!(V2OFF&&(V2OFF.indexOf(',all,')>=0||V2OFF.indexOf(','+k+',')>=0))&&(!V2T||new RegExp('[?&](v2|'+k+')\\b').test(location.search));
function v2(k){return !!V2[k]&&!!V2URL[k]}
/* the run's mode: R.mode once the Climb lands (drop b); until then derived from the 1.2.60 flags */
function rMode(){return !R?'':R.mode||(R.daily?'daily':R.rush?'rush':'normal')}
/* lane C (The Climb, climb.js): true while the run is a Climb ('climb'; 'dclimb'/'wclimb' reserved); a Climb banks CLIMB_GOLD of its gold */
function climbRun(){return !!R&&/climb$/.test(R.mode||'')}
const CLIMB_GOLD=.6;
/* run-aware: the Daily Rift stays on 1.2.60 rules; Boss Rush keeps classic STORM (lane B checks R.rush itself for OVERDRIVE) */
function v2r(k){if(!v2(k))return false;const m=rMode();return m!=='daily'&&!((k==='super'||k==='sup2')&&m==='rush')}
/* the hook bus: on(name,fn) registers; emit calls every handler (no result); claim calls them in order and returns the first
   truthy result (0 when none), so a later handler cannot undo an earlier one. Nothing else may be named FSH (v2chk). */
const FSH={h:{},on(n,f){(this.h[n]||(this.h[n]=[])).push(f)},
  emit(n,a,b,c,d){const l=this.h[n];if(l)for(const f of l)f(a,b,c,d)},
  claim(n,a,b,c,d){const l=this.h[n];if(l)for(const f of l){const r=f(a,b,c,d);if(r)return r}return 0}};
/* world time: frame() multiplies the step by timeK() (every 'timeK' handler's factor; 0 = frozen); WK slows only the world
   (TIME FOLD): update() passes wdt=dt*WK to every world system and advances the world clock wT, which enemy timers read */
const timeK=()=>{let k=1;const l=FSH.h.timeK;if(l)for(const f of l)k*=f();return k};
let WK=1,wT=0;
/* set by lane B while the Collapse runs, so the record clocks R.rt / R.rp stand still */
let collapsing=0;
/* a zoom request any lane can set: {x,y,z} (z > 1 zooms the arena toward x,y); the wave killcam keeps its own zoom; null = none */
let zoomReq=null;
/* tables the hot loops read live here, never in a lane file, so a lane file that fails to load leaves empty tables:
   BLK blocks (lane W; cleared in resetArena), BMOVE[bid](e,dt,sm) a boss's own update (replaces the generic tells),
   INTRO[bid] boss entrances (B, P), SUPERS[hero] (S), TRIAL[id] (T, drop b) */
const BLK=[],BMOVE={},INTRO={},SUPERS={},TRIAL={};
/* lane T (trials.js): the running Trial's wall claims, null on every other wave (set in trArena, cleared at the clear and in
   resetArena): trEE(e) an enemy touching a wall after its clamp in updEnemy; trEC(c) a comet past a wall in updComet, truthy
   = the Trial took over that bounce (the wall code is skipped for that step) */
let trEE=null,trEC=null;
/* lane T kinds: the running Trial's comet knockback multiplier (its row's kb, e.g. POCKETS 1.8), 1 on every other wave */
let trKB=1;
/* feature ghosts (Supers, TRIPLE COMET, Twin Flip): their own cap, apart from Splitter/split/echo's 6 */
const FG_MAX=4;
/* a lane's sfx (FXA.def in audio.js) and land music colour (FXA.defBiome); safe where the test recorder replaces FXA */
function sfxDef(n,cfg,voice){try{return !!(window.FXA&&FXA.def&&FXA.def(n,cfg,voice))}catch(e){return false}}
function musDef(i,row){try{return !!(window.FXA&&FXA.defBiome&&FXA.defBiome(i,row))}catch(e){return false}}
