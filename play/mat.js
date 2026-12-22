/* Flickstorm 2.0q P7c "Every toy sounds like what it's made of" (PLAN-2.0 7e P7 (c), with BACKLOG 20 Dec item 5 Part A;
   flag mat). Each enemy family has a material (MAT_OF, picked from how the toy is drawn); a comet hit and a kill on that toy
   play the material's voice (audio.js matV) in one of 4 variants, never the same variant twice in a row for a material and
   sound (a counter and a hash in audio.js, no rnd()), pitched by the toy's size (small toys higher). The impact voices also get a body layer so
   hits keep their weight on a phone speaker (FXA.body, audio.js IMPACT). Sound only: no game state, no rnd(), no timing.
   ?v2off=mat (and a ?test page without &v2 or &mat) plays exactly the sound before 2.0q. Bosses keep their own sounds. */
const MAT_OF={mite:'plastic',splitter:'plastic',warden:'plastic',
  runner:'rubber',bomber:'rubber',hopper:'rubber',
  crawler:'wood',bastion:'wood',mortar:'wood',mason:'wood',
  spitter:'tin',brute:'tin',thorn:'tin',orbiter:'tin',leech:'tin',nest:'tin',dasher:'tin',totem:'tin',
  seer:'crystal',golden:'crystal',lurker:'crystal',
  shaman:'felt',phantom:'felt'};
/* size 0 (radius 8, a Dart) .. 1 (radius 22, an Anvil); the material layer's pitch 1.3 for the smallest toys down to 0.75 */
const matSz=e=>Math.max(0,Math.min(1,((e.r||12)-8)/14));
const matP=s=>1.3-.55*s;
/* game.js cometHit/killEnemy and mason.js emit 'mat' with the toy and the sfx options just before they play hit, kill or
   bigkill; this adds the material, its size pitch (opts.mp: only the material layer reads it, so the chain pop and the big
   kill's bell stay on the biome's key and the hit keeps its own pitch) and the size (an elite's bigkill keeps size 1, so its
   body stays big). audio.js picks the variant when the sound really plays. With the flag off it returns at once and the
   options stay exactly as they were. */
FSH.on('mat',(e,o)=>{if(!v2('mat')||!e||e.boss||!o)return;
  const m=MAT_OF[e.type];
  if(!m)return;
  const s=matSz(e);
  o.mat=m;
  o.mp=matP(s);
  o.size=Math.max(o.size||0,s)});
if(v2('mat'))try{if(window.FXA)FXA.body=true}catch(er){}
