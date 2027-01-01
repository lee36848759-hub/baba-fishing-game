// Both the browser and the authenticated game server use this fixed-step
// simulation. One run is one cast. Only controls are submitted for replay.
waters.darkSea=darkSpecies.map(row=>row.name);
for(const {name,minCm,maxCm} of darkSpecies){
 profiles[name]=[minCm,maxCm,Math.max(.04,minCm**3*.000016),maxCm**3*.000022];
}
// Keep every previously issued Dark Sea and Cup ticket on its original
// species, clock and RNG stream. Other timed points supply their own course.
function createFishingTrial({duration=120,drawIndex,course}={}){
 const species=course?.species??darkSpecies,loc=course?.location??'darkSea';
 // Ticket v2 saves six catches. Rules 3 added grades and stronger rushes,
 // 4 added the keeper pair, 5 the brooch stun and 6 the shared pet MAX bonus.
 // Rules 7 include pet bonuses within the normal MAX ceiling.
 // Rules 9 freeze the companion level for deterministic MAX rolls.
 // Rules 10 freeze rod durability before the casting cost. Older tickets retain full power.
 // Rules 11 add Ultra and grade-based MAX ceilings. Older rolls keep their original draw order.
 // Rules 12 raise only the MAX ceiling for an active pet.
 // Rules 13 use grade-specific MAX odds and Christopher's ring stun.
 // Rules 14 lower Mega and Ultra base MAX chances. Replay older tickets at their issued rates.
 // Rules 15 enable witch gear stats and the once-per-fight tension reset.
 // Rules 16 soften stacked reeling bonuses and cap the drag reduction from reeling.
 // Rules 17 snapshot reel condition and wear reduction. Earlier tickets have
 // no reel condition and use full reel performance throughout the run.
 // Rules 18 trigger soul absorption from the fight state instead of bit 3.
 // Rules 19 apply grade-specific instant landing limits to new fights.
 // Rules 20 triple Mega and Ultra rates. Keep the old intervals for issued tickets.
 // Rules 21 increase Mega instant landing only. Earlier tickets retain
 // their own equipment rates and caps, without consuming extra draws.
 // Rule 23 applies only to newly issued Dark Sea solo trials.
 const rules=drawIndex?21:course?22:23,rushMultiplier=course?.rushMultiplier??1.5;
 const grades=course?.grades??{mega:RPG.megaChance*2.5,champion:.30,ultra:RPG.ultraChance*2.5};
 const previousGrades=course?.previousGrades??{mega:.05,champion:.30,ultra:.0125};
 const rate=20, ticks=rate*duration, target=course?.target??6, cooldown=8*rate, legacyCooldown=110;
 function random(g){
  g.seed=(Math.imul(1664525,g.seed)+1013904223)>>>0;
  return g.seed/4294967296;
 }
 // At 20 ticks per second, higher grades cut the time to the next
 // attack by 0.15s per grade and keep pulling for another 0.20s.
 function scheduleRush(g,first){
  if(!first&&g.kit?.canal)g.kit.canal.firstRush=0;
  if(g.config.rules>=3){
   const grade=g.fish.ultra?3:g.fish.mega?2:g.fish.champion?1:0;
   g.rush=g.t+(first?28:34)+Math.floor(random(g)*(first?15:20))-3*grade;
   g.until=g.rush+24+Math.floor(random(g)*6)+4*grade;
  }else{
   g.rush=g.t+(first?45:49)+Math.floor(random(g)*(first?21:27));
   g.until=g.rush+(first?21:20)+Math.floor(random(g)*(first?6:7));
  }
 }
 function spawn(g){
  const r=()=>random(g),cfg=g.config;
  const force=cfg.rules>=3?rushMultiplier:1;
  if(cfg.v===1){
   // The original random stream is part of every outstanding v1 ticket.
   const index=darkSpeciesIndex(g,r),fish=darkSpecies[index];
   const cm=fish.minCm+Math.floor((fish.maxCm-fish.minCm+1)*Math.pow(r(),cfg.lucky?.76:1.25));
   const kg=Math.max(.04,Math.round(cm**3*(.000014+r()*.000009)*100)/100);
   const price=RPG.fishPrice({kg},cfg.price);
   g.fish={name:fish.name,kg,cm,score:Math.round(kg*100)+cm*10,price,
    coinBonus:Math.floor(price*.05*cfg.metal)+(cfg.shorts?Math.floor(price/10):0)};
   g.index=index;
  }else{
   const {index,fish}=rollDarkFish(g,r);
   g.index=index;g.fish=fish;
   // From rule 22 only the timed points carry HP and periodic recovery clocks.
   // Keep combat-only effects local to each fish and replay old tickets unchanged.
   const prior=cfg.rules>=22&&!cfg.cupRules&&!drawIndex&&g.wave>0?g.kit:null;
   g.maxHealth=cfg.maxHealth;
   g.health=prior?Math.min(g.maxHealth,Math.max(0,g.health)):g.maxHealth;
   g.kit=RPG.healthEquipment(cfg.angler);
   if(prior){
    for(const key of ['elapsed','next10','next15'])
     if(key in prior)g.kit[key]=prior[key];
   }
   const c=cfg.angler;
   if(RPG.isMobidonReel(c))
    g.kit.heartbeat={dragTicks:0,armedAt:null,turns:0,boosted:false};
   if(RPG.hasSoulNecklace(c))g.soul={attempts:2,boost:false,readyAt:0,...(cfg.rules>=18?{results:[]}:{})};
   const pairChance=RPG.doubleHitChance(c);
   if(pairChance>0&&r()<pairChance){
    fish.doubleHit=true;
    fish.secondFish=rollDarkFish(g,r).fish;
   }
   // Count each fight once, including losses. Replay uses only the issued seed and controls.
   if(cfg.championWear)g.championWear=(g.championWear||0)+RPG.championWear(fish);
   // Health and discovery are already frozen on the ticket. Rebuild the
   // other two wing bonuses with the rules in force when it was issued.
   const encounter={...cfg.context,...fish,legacyWingRates:cfg.rules<8,
    legacyInstantLand:!(cfg.rules>=19),legacyMegaInstant:!(cfg.rules>=21),legacyReeling:!(cfg.rules>=16)};
   g.fight=RPG.fightStats(c,encounter);
   g.afterMiss=RPG.fightStats(c,encounter,true).reelMiss;
   const wind=RPG.stats(c,encounter).wind;
   // Use the effective finish ratio so the necklace cannot bypass the curve.
   if(cfg.rules>=16&&g.fight.predatorFinish>1)
    g.fight.predatorFinish=RPG.stats(c,encounter,30).wind/wind;
   // Keep the timed sea's distance scale while retaining the equipment
   // multipliers, including the predator necklace's finishing boost.
   // Only tickets issued under rules 5 must replay their original pet effects.
   const legacyPet=cfg.rules===5?c.tripPet:null;
   if(legacyPet==='kkul')g.kit.heal10+=5;
   g.rushLine=legacyPet==='pair'?.85:1;
   g.fight.line*=g.rushLine;
   const reelFactor=legacyPet==='daol'?1.1:1;
   g.fight.reel*=reelFactor;
   g.speed=4.35*g.fight.predatorWind*reelFactor+1.55*wind*g.fight.reel;
   g.limit=cfg.limit;
   const rush=RPG.rushOutcome(c,fish.name,fish.kg,false,r,!!fish.doubleHit,force);
   g.rushPower=rush.peak;g.overload=rush.overload;g.needsDrag=rush.needsDrag;
   g.energy=100;g.strength=RPG.hitStrengthMultiplier(fish.doubleHit);
   g.blockUntil=g.afterRush=g.nextTurn=0;
   g.reelMiss=g.held=false;
   g.critical=null;
  }
  g.power=species[g.index].power*(g.strength??1)*force;
  if(g.fish.ultra)g.power*=1.10;
  if(course)course.prepareFight(g,species[g.index],r);
  else g.initial=g.distance=(cfg.rules>=3?65:45)+Math.round(8*r()+g.fish.cm*.15);
  g.tension=18;
  g.arrived=g.t;
  scheduleRush(g,true);
  g.reset=false;
  if(cfg.rules>=15){g.rewindUsed=false;g.rewindUntil=0}
  g.hitUntil=0;
  g.wait=0;
  g.wave++;
 }
 function create(config){
  if((course||config.context?.loc)&&config.context?.loc!==loc)throw Error('INVALID_DARK_INPUT');
  if(course&&(config.v!==2||!Number.isInteger(config.rules)||config.rules<14))throw Error('INVALID_DARK_INPUT');
  // Outstanding tickets used the v8 curve. Keep their original level on
  // replay without modifying the issued ticket or the player's profile.
  if(config.v===2&&config.angler.trialXpVersion==null)
   config={...config,angler:{...config.angler,trialXpVersion:8}};
  // An outstanding ticket may still store the captain's hat in either top
  // slot. Replay a migrated copy without changing the issued snapshot.
  if(config.v===2&&('shirt2' in config.angler||config.angler.shirt==='captainHat')){
   config={...config,angler:{...config.angler}};
   RPG.normalizeClothing(config.angler);
  }
  // Before rules 15 the same IDs denoted cosmetic clothing. Preserve the
  // original loadout (including the ordinary shirt limit) for old replays.
  if(config.v===2&&!(config.rules>=15)&&(config.angler.hat==='witchHat'||config.angler.shirt==='witchCloak')){
   config={...config,angler:{...config.angler,legacyWitch:true}};
  }
  const g={config,t:0,seed:config.seed,wave:0,caught:[],missed:0,charge:0,mode:0,flash:null};
  if(config.v===2)g.glow=0;
  spawn(g);
  return g;
 }
 function rewardConfig(c,config,bonuses){
  const {largeChance,bonus}=RPG.encounterBonuses(c,bonuses.luckyBread,bonuses.master);
  const {unseenWeight,unseenMultiplier}=RPG.speciesFactors(c);
  config.largeChance=largeChance;
  config.find=config.cursedFind=bonus;
  config.recoverWear=c.pants==='brownShorts';
  if(unseenWeight>1||unseenMultiplier>1){
   config.unseenWeight=unseenWeight;
   config.discovery=unseenMultiplier;
   config.unseen=species.flatMap(({name},i)=>c.seen?.[loc+'/'+name]?[]:[i]);
  }
 }
 function darkSpeciesIndex(g,r){
  if(drawIndex)return drawIndex(g,r);
  const cfg=g.config;
  if(cfg.unseen){
   // Only the journal at launch and fish landed during this run count.
   // Weight the unrecorded pool before applying direct discovery boosts.
   const known=[],unseen=[];
   for(let i=0;i<species.length;i++){
    if(i===g.index)continue;
    const newFish=cfg.unseen.includes(i)&&!g.caught.some(f=>f.name===species[i].name);
    (newFish?unseen:known).push(i);
   }
   const weight=unseen.length*(cfg.unseenWeight??1);
   const pool=r()<weight*cfg.discovery/(weight+known.length)?unseen:known;
   return pool[Math.floor(r()*pool.length)];
  }
  const index=Math.floor(r()*species.length);
  // Preserve the draw order for active v1 tickets.
  return index===g.index?(index+1+Math.floor(r()*(species.length-1)))%species.length:index;
 }
 function rollDarkFish(g,r){
  const cfg=g.config,index=darkSpeciesIndex(g,r);
  const {name,minCm,maxCm}=species[index];
  const large=r()<cfg.largeChance,trophy=r()<.005;
  const cm=trophy?Math.round(maxCm*(.98+.08*r())):
   Math.round(minCm+(maxCm-minCm)*(large?.78+.22*r():r()**1.6));
  const kg=course?course.mass(species[index],cm,r):Math.max(.04,Math.round(cm**3*(.000014+r()*.000009)*100)/100);
  const fish={name,kg,cm,large:large||trophy,trophy,score:Math.round(kg*100)+cm*10};
  if(cfg.rules>=3){
   // One exclusive roll per fish, including the second fish on a lure.
   const {mega,champion,ultra}=cfg.rules>=20?grades:previousGrades;
   const grade=r();
   if(grade<mega)RPG.sizeMega(fish,profiles[name],1,r);
   else if(grade<mega+champion){
    const factor=1+r()*.5;
    fish.champion=fish.large=true;
    fish.cm=Math.round(cm*factor);
    fish.kg=Math.round(kg*factor**3*100)/100;
    fish.score=Math.round(fish.kg*100)+fish.cm*10;
   }else if(cfg.rules>=11&&grade<mega+champion+ultra)RPG.sizeUltra(fish,profiles[name],1,r);
  }
  const price=RPG.fishPrice(fish,cfg.price);
  // Both timed courses replay the cast-time event, including paired catches.
  fish.price=cfg.bungman?price*2:price;
  fish.coinBonus=RPG.landingCoinBonus(cfg.angler,price,cfg.metal??0,!!cfg.shorts);
  return {index,fish};
 }
 function entry(c,rand,bonuses={}){
  // Freeze just the combat inputs. Neither a later gear change nor a meal
  // expiring when the cast is charged may change a server replay.
  const {hero,xp,rod,reel,jig,hat,shirt,pants,boots,wing}=c;
  const angler={...(RPG.hasPolarSeal(c)?{journalComplete:true}:{}),hero,xp,rod,reel,jig,hat,shirt,pants,boots,wing,stats:[...c.stats],slots:[...c.slots],
   condition:{rod:Math.max(0,c.condition?.rod??100),reel:Math.max(0,c.condition?.reel??100)},
   breadEffects:{...c.breadEffects}};
  // Serialize this combat-only copy on the same scale old tabs read.
  // Dark Sea, Ocean and both Cup modes must predict the same replay.
  angler.trialXpVersion=8;
  if(c.trialXpVersion!==8)angler.xp=RPG.legacyDisplayXp(xp,8);
  angler.tripPet=RPG.readyPet(c);
  if(angler.tripPet)angler.tripPetLevel=RPG.petLevel(c,angler.tripPet);
  const meal=c.meal?.left>0?c.meal.id:null;
  const context={loc,meal,powerBread:!!bonuses.powerBread};
  const stats=RPG.stats(angler,context),fight=RPG.fightStats(angler,context);
  const config={v:2,rules,target,seed:Math.floor(rand()*4294967296)>>>0,angler,context,championWear:!RPG.isStaff(c),
   wearMultiplier:RPG.wearMultiplier(c),
   cooldown:RPG.powerHookCooldown(angler)*rate,limit:RPG.rodLimit(angler),maxHealth:stats.maxHealth,
   electric:RPG.isElectric(angler),lucky:!!bonuses.luckyBread,
   price:bonuses.price??1,bungman:!!bonuses.bungman,metal:bonuses.metal??0,shorts:pants==='blackShorts',
   maxChance:RPG.powerHookMax(angler).chance,blockTicks:fight.rushBlockSeconds*rate,
   tension:fight.tension,hook:(5+3.3*stats.hook)*(bonuses.powerBread?1.15:1)};
  rewardConfig(c,config,bonuses);
  // The plays table reserves second_fish for ordinary casts. A lure pair
  // is replayed from the seed and credited only in the timed catch batch.
  const {doubleHit,secondFish,...first}=create(config).fish;
  return {...first,loc,hero,castRod:rod,castReel:reel,
   dark:config,book:bonuses.book,meal,powerBread:bonuses.powerBread,
   luckyBread:bonuses.luckyBread,boss:false,bungman:config.bungman};
 }
 function stage(g){
  if(g.t>=ticks)return 'end';
  if(g.wait)return 'next';
  if(g.critical)return 'critical';
  if(g.t<g.hitUntil)return 'stun';
  if(g.t<g.rewindUntil||g.t<g.blockUntil)return 'reel';
  if(g.t>=g.rush&&g.t<g.until)return 'rush';
  const warning=g.config.rules>=3?8:14;
  if(g.t>=g.rush-warning&&g.t<g.rush)return 'warning';
  return 'reel';
 }
 function signal(g,key){g.flash={key,at:g.t,name:g.fish.name,index:g.index}}
 function resolve(g,success){
  if(success&&g.fish.doubleHit){
   const {doubleHit,secondFish,...first}=g.fish;
   g.caught.push(first,secondFish);
  }else if(success)g.caught.push(g.fish);
  else g.missed++;
  // resolve runs before step advances the clock. A pair can cross the
  // six-fish mark in one step, and later landings must keep that first time.
  if(!course&&success&&g.config.v===2&&g.caught.length>=target)g.sixTicks??=g.t+1;
  signal(g,success?'caught':'lost');
  g.wait=16;
 }
 // One roll per reel turn, power hook or eligible rush. All combat randomness
 // comes from the ticket seed. Only settlement may use private server draws.
 function recover(g,hp){
  const prev=g.health;
  g.health=Math.min(g.maxHealth,g.health+hp);
  if(g.health>prev)signal(g,'heal');
 }
 function spend(g,effort){
  const k=g.kit,before=g.health,max=g.maxHealth;
  g.health=Math.max(0,before-1.54*effort*(k.snowSaver?.9:1));
  if(k.snowRecovery&&before>max*.5&&g.health<=max*.5){
   k.snowRecovery=false;recover(g,max*.3);return;
  }
  if(k.poseidonGuard&&before>max*.3&&g.health<=max*.3){
   k.poseidonGuard=false;recover(g,max*.5);return;
  }
  if(k.canal?.blessing>0&&before>max*.3&&g.health<=max*.3){
   recover(g,max*k.canal.blessing);k.canal.blessing=0;return;
  }
  if(k.nectar&&before>max*.5&&g.health<=max*.5){
   k.nectar=false;
   if(random(g)<k.nectarChance)recover(g,max*k.nectarHeal/100);
  }
  if(k.hebeAttemptsLeft>0&&before>max*.3&&g.health<=max*.3){
   k.hebeAttemptsLeft--;
   if(random(g)<k.hebeChance){recover(g,max*k.hebeHeal/100);k.maxReady=true}
  }
 }
 function tickKit(g){
  const k=g.kit;
  k.elapsed++;
  let heal=0;
  if(k.elapsed>=k.next10*rate){heal+=k.heal10;k.next10+=10}
  if(k.elapsed>=k.next15*rate){heal+=k.heal15;k.next15+=15}
  if(heal)recover(g,heal);
 }
 function fatigue(g){return g.health<=g.maxHealth*.5?.75:1}
 function exhaust(g,effort){g.energy=Math.max(0,g.energy-effort*.42/g.strength)}
 function stun(g,seconds){
  g.hitUntil=Math.max(g.hitUntil,g.t+Math.round(rate*seconds));
  g.tension=0;
 }
 function canDrain(g){
  return !!g.soul?.attempts&&g.t>=g.soul.readyAt&&g.t<ticks&&!g.wait&&!g.critical&&g.energy>0;
 }
 // Only issued manual-mode tickets can request a soul pulse from the client.
 function soulReady(g){return !(g.config.rules>=18)&&canDrain(g)}
 function validButtons(g,bits){
  const limit=g.soul&&!(g.config.rules>=18)?14:6;
  return Number.isInteger(bits)&&bits>=0&&bits<=limit&&(bits&3)!==3;
 }
 function drain(g){
  const s=g.soul;
  s.attempts--;s.readyAt=g.t+rate/4;
  s.success=random(g)<.5;
  // Two attempts may resolve within one feedback animation.
  s.results?.push(s.success);
  s.until=g.t+rate;
  if(s.success){
   const points=g.energy/2;
   g.energy-=points;
   g.health=Math.min(g.maxHealth,g.health+g.maxHealth*points/100);
   s.boost=true;
  }
  signal(g,s.success?'soul':'soulMiss');
 }
 function powerHook(g){
  const cfg=g.config,c=cfg.angler,f=g.fight,rod=RPG.goods[c.rod],r=()=>random(g);
  const blessed=g.kit.maxReady;
  g.kit.maxReady=false;g.charge=0;
  const keeper=RPG.baseId(c.rod)==='afterglowRod'?RPG.rodAfterglow(c):null;
  const glowing=keeper&&g.glow>=12*rate;
  if(glowing)g.glow=0;
  spend(g,1.25);
  if(!blessed&&r()<f.hookMiss){signal(g,'hookMiss');return}
  const maxPet=cfg.rules===5&&c.tripPet!=='bbaggu'?null:c.tripPet;
  const tier=blessed?15:RPG.hookTier(c,false,r,g.fish.large,!!g.fish.mega,g.soul?.boost,maxPet,cfg.rules,c.tripPetLevel,!!g.fish.ultra);
  const double=keeper&&tier===15&&r()<keeper.doubleChance;
  const factor=glowing?(double?keeper.combinedRecovery:keeper.chargedRecovery):double?keeper.doubleRecovery:1;
  // Retain the timed point's hook distance unit; use the ordinary range,
  // tier interpolation and equipment bonuses to scale it.
  const length=f.hookMin+(f.hookMax-f.hookMin)*tier/15;
  const keeperRecovery=cfg.rules>=4&&tier===15?f.keeperMaxRecovery:1;
  const strike=tier===15&&g.kit.canal?.strike>0&&r()<g.kit.canal.strike;
  const amount=Math.min(Math.max(0,g.distance-2),cfg.hook*length/.075*factor*keeperRecovery*fatigue(g)*(course?.wave(g.t)?1.3:1)*(strike?2:1));
  g.distance-=amount;
  g.tension=Math.max(0,g.tension-18);
  exhaust(g,tier===15?2.75:2.5);
  if(tier!==15||amount<=0){signal(g,'power');return}
  if(f.instantLandChance>0&&r()<f.instantLandChance){
   // A Cup MAX kill must not take longer than winding the remaining line.
   // Keep the original animation and replay timing for solo and older seats.
   const duration=course||cfg.cupRules>=2
    ?Math.min(rate/2,Math.max(1,Math.floor(rate*g.distance/(1.5*g.speed*f.predatorFinish))))
    :Math.round(rate*(2+3*Math.min(1,g.distance/162)));
   const total=course?duration:Math.min(ticks-g.t,duration);
   g.critical={start:g.distance,at:g.t,total};
   g.energy=0;signal(g,'critical');return;
  }
  if(cfg.blockTicks)g.blockUntil=g.t+cfg.blockTicks;
  const rodStun=rod?.stunSeconds&&r()<f.rodStunChance?rod.stunSeconds:0;
  const jig=c.jig==='rainbowJig'&&r()<.10?5:0;
  const spear=f.spearStunChance>0&&r()<f.spearStunChance?f.spearStunSeconds:0;
  const belt=f.beltStunChance>0&&r()<f.beltStunChance?f.beltStunSeconds:0;
  const brooch=cfg.rules>=5&&f.broochStunChance>0&&r()<f.broochStunChance?5+Math.floor(6*r()):0;
  const ring=f.christopherStunChance>0&&r()<f.christopherStunChance?f.christopherStunSeconds:0;
  const seconds=Math.max(rodStun,jig,spear,belt,brooch,ring)||(r()<f.powerHookStunChance?f.powerStunSeconds:0);
  if(seconds)stun(g,seconds);
  signal(g,double||strike?'doubleMax':cfg.blockTicks?'moonMax':'max');
 }
 function fightStep(g,buttons){
  const cfg=g.config,f=g.fight,pull=g.mode===1,drag=g.mode===2;
  if(!g.critical){
   g.glow=Math.min(12*rate,g.glow+1);
   // Check health again after the cooldown. A successful heal can postpone
   // the second attempt. A simultaneous hook gets the bonus on this tick.
   if(canDrain(g)&&(cfg.rules>=18
    ?RPG.autoSoulReady(g.soul.attempts,g.health,g.maxHealth)
    :buttons&8))drain(g);
   if((buttons&4)&&g.charge>=cfg.cooldown)powerHook(g);
  }
  if(g.critical){
   const {at,start,total}=g.critical,elapsed=g.t-at+1;
   const part=Math.min(1,elapsed/(course||cfg.cupRules>=2?total:Math.max(1,total-3)));
   g.distance=start*(1-part)*(1-.35*part);
   if(elapsed>=total){
    g.critical=null;resolve(g,true);
    if(cfg.cupRules>=2)signal(g,'criticalCatch');
   }
   return;
  }
  const frozen=g.t<g.rewindUntil;
  if(!frozen&&g.t===g.rush&&cfg.angler.jig==='devilJig'&&random(g)<.10){
   stun(g,5);signal(g,'stun');
  }
  if(stage(g)==='rush'&&!g.mode&&!g.held&&f.holdStunChance>0){
   g.held=true;
   if(random(g)<f.holdStunChance){stun(g,f.holdStunSeconds);signal(g,'stun')}
  }
  const mode=stage(g),rush=mode==='rush',stunned=mode==='stun';
  const wave=course?.wave(g.t),reelRate=wave?1.3:1;
  const opening=g.kit.canal?.firstRush||0,rushRate=(wave?1.2:1)*(1-opening);
  // The kit is fresh for each fish and shared by a paired catch. No extra
  // RNG calls, so old tickets without this gear retain their exact replay.
  const kit=g.kit,beat=kit.heartbeat;
  // Partial drags carry across rushes on this fish. Warnings and stuns don't count.
  if(beat&&beat.dragTicks<rate&&rush&&drag)beat.dragTicks++;
  if(kit.snowRush&&!rush){
   kit.snowRush=false;
   kit.snowSpent=true;
   if(cfg.angler.boots==='snowBoots')kit.snowUntil=g.t+5*rate;
  }
  if(rush&&(cfg.angler.shirt==='snowShirt'||cfg.angler.boots==='snowBoots'))kit.snowRush=true;
  if(g.t>=g.rush&&g.t<g.until){
   if(opening&&g.t===g.rush)g.needsDrag=g.rushPower*(1-opening)>g.limit;
   if(wave&&g.t===g.rush&&g.rushPower*rushRate>g.limit)g.needsDrag=true;
   if(!rush||drag)g.needsDrag=false;
   const overload=g.overload&&(!opening||g.rushPower*(1-opening)>g.limit*1.25);
   if(rush&&(overload||(g.needsDrag&&g.t-g.rush>=Math.round(.8*rate)))){
    resolve(g,false);signal(g,'snap');return;
   }
  }
  spend(g,((rush?2:.3)+(drag?.2:0))/rate);
  exhaust(g,(stunned||frozen?0:rush?2.4:.3)/rate);
  if(pull&&g.t>=g.nextTurn){
   g.nextTurn=g.t+Math.round(.39*rate/reelRate);
   spend(g,1);
   g.reelMiss=random(g)<(g.t<g.afterRush?g.afterMiss:f.reelMiss);
   // A turn spans multiple simulation ticks. Charge it once, only if it
   // can take in line (the Cup blocks all recovery during a rush).
   if(beat){
    beat.boosted=beat.turns>0&&!g.reelMiss&&!(rush&&cfg.cupRules>=2);
    if(beat.boosted)beat.turns--;
   }
   if(g.reelMiss)signal(g,'reelMiss');else exhaust(g,2);
  }
  const strength=g.energy===0?.6:1;
  const beforeRush=g.distance;
  if(rush){
   const snowGuard=cfg.angler.shirt==='snowShirt'&&!kit.snowSpent?.7:1;
   const pressure=(66*(cfg.rules>=3?rushMultiplier:1)+g.power*13)*(pull?1+.38*(1-.2*f.manica):1)*f.rush*f.rushTension*strength*snowGuard;
   // Preserve the electric reel's reset and give the player time to switch.
   // Winding against the rush after its first half-second adds pressure.
   const windingLoad=cfg.cupRules>=2&&g.t-g.rush>=rate/2?1.25:1;
   g.tension+=(drag?-68*f.drag:pressure*rushRate*(pull?windingLoad:f.holdTension))/rate;
   g.distance+=(drag?3.1*f.dragDistance*f.line:6.4*g.rushLine)*g.power*strength*rushRate/3.5/rate;
  }else if(drag){
   g.tension-=45*f.drag/rate;
   g.distance+=.7*f.dragDistance/rate;
  }else if(!pull&&!frozen)g.tension-=12/rate;
  if(pull&&!g.reelMiss){
   const finish=(g.energy<=30||g.distance<=g.initial*.3)?f.predatorFinish:1;
   const recovery=rush?(cfg.cupRules>=2?0:.25):stunned?1.32:1;
   // Faster turns and greater recovery per turn stack during a light wave.
   const wound=g.speed*reelRate*reelRate*finish*fatigue(g)*(g.energy===0?1.27:1)*recovery*(g.tension>83?.46:1)*(g.t<kit.snowUntil?1.3:1)*(beat?.boosted?1.2:1)/rate;
   const paidOut=g.distance-beforeRush;
   g.distance-=wound;
   // Only a clean turn with rod headroom and traction can hold the line.
   // Keep natural gains; never suppress overload, drag, fatigue or tension costs.
   if(rush&&cfg.rules>=23&&!course&&!drawIndex&&!cfg.cupRules&&g.health>0&&
      !g.overload&&!g.needsDrag&&g.rushPower*rushRate<=.9*g.limit&&
      g.tension<=80&&paidOut>0&&wound>=.12*paidOut){
    g.distance=Math.min(g.distance,beforeRush-Math.min(.4/rate,wound*.20));
   }
   if(!rush)g.tension+=5.3*f.tension*(beat?.boosted?.7:1)/rate;
  }
  tickKit(g);
  g.charge=Math.min(cfg.cooldown,g.charge+1);
  g.tension=stunned?0:Math.max(0,g.tension);
  // A paired catch shares one charge. At exactly 100 a remaining safeguard
  // can still trigger on the next rise. The next two seconds are calm, not
  // a stun: reeling works at normal speed and tension is not forced to zero.
  if(g.tension>=100&&cfg.rules>=15&&!g.rewindUsed&&RPG.witchSet(cfg.angler)){
   if(g.tension>100){
    g.rewindUsed=true;g.rewindUntil=g.t+1+2*rate;
    g.tension=30;signal(g,'rewind');
   }
  }else if(g.tension>=100&&cfg.electric&&!g.reset){
   if(g.tension>100){g.reset=true;g.tension=0;signal(g,'electric')}
  }else if(g.tension>=100){resolve(g,false);return}
  if(g.distance<=0)resolve(g,true);
  else if(g.t-g.arrived>=rate*24||g.distance>g.initial+21)resolve(g,false);
  else if(beat&&beat.armedAt===null&&beat.dragTicks>=rate&&g.t+1===g.until){
   beat.armedAt=g.t+1;
   beat.turns=3;
  }
 }
 // Bits 0/1 select hold, wind or drag. Bit 2 pulses power, bit 3 is legacy only.
 function step(g,buttons=g.mode){
  if(g.config.rules>=18&&!validButtons(g,buttons))throw Error('INVALID_DARK_INPUT');
  if(g.t>=ticks)return;
  g.mode=buttons&3;
  if(g.wait){
   g.t++;
   if(--g.wait===0&&g.t<ticks)spawn(g);
   return;
  }
  const cfg=g.config;
  if(g.t===g.until){
   if(cfg.v===2){g.afterRush=g.t+Math.round(1.4*rate);g.held=false}
   scheduleRush(g,false);
  }
  if(cfg.v===2){fightStep(g,buttons);g.t++;return}
  // Keep the legacy simulation intact for paused or in-flight v1 runs.
  if((buttons&4)&&g.charge>=(cfg.cooldown??legacyCooldown)){
   g.charge=0;
   g.distance-=cfg.hook;
   g.hitUntil=g.t+14;
   g.tension=Math.max(0,g.tension-18);
   if(cfg.blockTicks&&random(g)<cfg.maxChance){
    // Cancel the current charge as well as any charge due within the next five seconds.
    g.rush=Math.max(g.rush,g.t+cfg.blockTicks);
    g.until=g.rush+20+Math.floor(random(g)*7);
    signal(g,'moonMax');
   }else signal(g,'power');
  }
  const mode=stage(g),pull=g.mode===1,drag=g.mode===2;
  if(mode==='rush'){
   g.tension+=drag?-68*cfg.drag/rate:(66+g.power*13)*(pull?1+.38*(cfg.reelPressure??1):1)*cfg.rush*(cfg.rushTension??1)/rate;
   g.distance+=(drag?3.1*(cfg.dragDistance??1):6.4)*g.power/3.5/rate;
  }else if(drag){
   g.tension-=45*cfg.drag/rate;
   g.distance+=.7*(cfg.dragDistance??1)/rate;
  }else if(pull){
   // This encounter tracks remaining distance instead of a separate health bar.
   const finish=g.distance<=g.initial*.3?(cfg.finish??1):1;
   g.distance-=cfg.speed*finish*(mode==='stun'?1.32:1)/rate;
   g.tension+=5.3*cfg.tension/rate;
  }else g.tension-=12/rate;
  g.charge=Math.min(cfg.cooldown??legacyCooldown,g.charge+1);
  g.tension=Math.max(0,g.tension);
  if(g.tension>=100&&cfg.electric&&!g.reset){
   if(g.tension>100){g.reset=true;g.tension=0;signal(g,'electric')}
  }else if(g.tension>=100){resolve(g,false)}
  if(!g.wait){
   if(g.distance<=0)resolve(g,true);
   else if(g.t-g.arrived>=rate*24||g.distance>g.initial+21)resolve(g,false);
  }
  g.t++;
 }
 function replay(config,trace,endTick=ticks){
  if((config?.v!==1&&config?.v!==2)||!Number.isInteger(endTick)||endTick<0||endTick>ticks||
     !Array.isArray(trace)||trace.length>endTick)throw Error('INVALID_DARK_INPUT');
  const g=create(config);
  for(const input of trace){
   if(!Array.isArray(input)||input.length!==2)throw Error('INVALID_DARK_INPUT');
   const [t,buttons]=input;
   if(!Number.isInteger(t)||t<g.t||t>=endTick||!validButtons(g,buttons))
     throw Error('INVALID_DARK_INPUT');
   while(g.t<t)step(g);
   step(g,buttons);
  }
  while(g.t<endTick)step(g);
  return g;
 }
 function scaleCount(count,required=target){return count>=12?3:count>=8?2:count>=required?1:0}
 function rewardXp(caught){
  // Lure pairs are already separate catches. The score used for records can rank them differently.
  return caught.reduce((best,fish)=>Math.max(best,RPG.catchXp(fish)),0);
 }
 function settleWear(state,ticket,championWear){
  if(!championWear)return {};
  // The Ocean receipt stores the integer wave total. Scale it only once,
  // then report what each piece actually lost, including at zero durability.
  const damage=RPG.scaledWear(championWear,ticket.dark.wearMultiplier??1),charged={};
  const rodWear=RPG.applyFightWear(state,{...ticket,rodDamage:damage,reelDamage:damage},charged);
  return {championWear,rodWear,reelWear:charged.reel??0};
 }
 function settle(state,id,trace,abandoned,roll=Math.random,endTick){
  const ticket=state.trips?.[id];
  if(!ticket||ticket.loc!=='darkSea'||!state.crew[ticket.hero])throw Error('INVALID_OR_EXPIRED_PLAY');
  // Only a forfeit can use a shortened trace. Older forfeits did not save one.
  const skipLegacy=abandoned&&!ticket.dark.championWear&&!(ticket.dark.rules>=18);
  const run=skipLegacy?{}:replay(ticket.dark,trace,abandoned?(endTick??0):ticks);
  const caught=abandoned?[]:run.caught,{sixTicks,championWear=0}=run;
  const wear=settleWear(state,ticket,championWear);
  const required=ticket.dark.v===1?5:target;
  const count=caught.length,completed=!abandoned&&count>=required;
  const moonScales=completed?scaleCount(count,required):0,darkDrops=[];
  // One successful Dark Sea trip advances the book once, even for a paired catch.
  const bookXp=completed?RPG.fishingBookXp(state.crew[ticket.hero],ticket.book,1):0;
  const xp=completed?rewardXp(caught)+bookXp:0;
  let forgeStones=0;
  if(completed){
   for(const item of caught)RPG.land(state,{...item,hero:ticket.hero,loc:'darkSea',
    recoverWear:ticket.dark.recoverWear,castRod:ticket.castRod,castReel:ticket.castReel,
    rodDestroyed:ticket.rodDestroyed,reelDestroyed:ticket.reelDestroyed});
   state.crew[ticket.hero].xp+=xp;
   RPG.grantPetXp(RPG.current(state),ticket.pet??ticket.dark.angler?.tripPet,xp);
   const bag=RPG.current(state).bag;
   bag.moonScale=(bag.moonScale||0)+moonScales;
   // Use private randomness supplied by the server, never the public replay seed.
   // The receipt saves the draws in the same transaction as the fish.
   for(const [key,chance] of Object.entries(RPG.darkLoot)){
    if(roll()<chance*(ticket.dark.find??1)){
     bag[key]=(bag[key]||0)+1;
     darkDrops.push(key);
    }
   }
   // One private series draw per successful timed expedition, alongside the moon rewards.
   const piece=RPG.rollCursedGear('darkSea',ticket.dark.cursedFind??1,roll);
   if(piece){bag[piece]=(bag[piece]||0)+1;darkDrops.push(piece)}
   if(roll()<RPG.christopherRingChance('darkSea',ticket.dark.find)){
    bag.christopherRing=(bag.christopherRing||0)+1;
    darkDrops.push('christopherRing');
   }
   const chance=RPG.forgeStoneChance('darkSea');
   for(let i=0;i<count;i++)if(roll()<chance)forgeStones++;
   if(forgeStones)bag.forgeStone=(bag.forgeStone||0)+forgeStones;
  }
  delete state.trips[id];
  return {completed,count,target:required,...wear,...(completed&&ticket.dark.v===2?{sixTicks}:{}),
   catches:completed?caught.sort((a,b)=>b.score-a.score):[],xp,bookXp,abandoned,moonScales,darkDrops,forgeStones};
 }
 function sixTime(value){
  if(!Number.isInteger(value)||value<1||value>ticks)return '';
  const hundredths=Math.round(value*100/rate);
  const pad=n=>String(n).padStart(2,'0');
  return pad(Math.floor(hundredths/6000))+':'+pad(Math.floor(hundredths/100)%60)+'.'+pad(hundredths%100);
 }
 const {champion:championChance,mega:megaChance,ultra:ultraChance}=grades;
 return {rules,rewardXp,championChance,megaChance,ultraChance,rushMultiplier,rate,duration,ticks,target,cooldown,legacyCooldown,sixTime,entry,create,stage,step,soulReady,validButtons,replay,settleWear,settle,scaleCount,get loot(){return RPG.darkLoot}};
}
const DarkTrial=createFishingTrial();
