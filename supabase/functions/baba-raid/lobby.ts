// @ts-nocheck
import { RPG, waters, profiles, blackRoadBosses, randomFraction } from './rules.generated.ts';
export function raidBuild(profile) {
  const state=profile?.state;
  if(!state?.crew?.[state.active])throw Error('먼저 캐릭터를 선택해 주세요.');
  RPG.upgradeExperience(state);
  const c=RPG.current(state),lv=RPG.level(c);
  if(lv<70)throw Error('흑해로 가는 길 협동 레이드는 Lv.70부터 입장할 수 있습니다.');
  if(!RPG.tackleReady(c))throw Error(RPG.tackleMessage);
  if(['rod','reel'].some(k=>(c.condition?.[k]??100)<=0))throw Error('장비를 수리하고 다시 입장해 주세요.');
  const stats=RPG.stats(c,{loc:'blackRoad'});
  return {hero:c.hero,lv,rev:profile.revision,rod:c.rod??null,reel:c.reel??null,
    vital:Math.max(80,Math.round(stats.maxHealth)),
    power:Math.min(7,Math.max(4,Math.round(2+stats.wind+stats.hook*.55)))};
}
export async function raidRequest(db,member,input){
  const op=input.op, id=String(input.id||'').slice(0,36);
  const invoke=async (operation,args)=>{
    const {data,error}=await db.rpc('baba_black_raid',{m:member.id,nick:member.nickname,op:operation,args});
    if(error)throw error;
    return data;
  };
  if(!['create','join','ready','start','leave','invite','poll','search'].includes(op))return {error:'지원하지 않는 요청입니다.'};
  if(op==='search'){
    const term=String(input.term||'').trim().slice(0,50);
    if(!term)return {names:[]};
    const {data,error}=await db.rpc('baba_market_search_buyers',{viewer:member.id,term});
    if(error)throw error;
    return {names:data.map(r=>r.nickname)};
  }
  if(op==='start'){
    const plan=await invoke('prepare',{id});
    if(!plan.members)return plan;
    const {data,error}=await db.from('baba_rpg_profiles').select('member_id,revision,state').in('member_id',plan.members);
    if(error)throw error;
    if(data.length!==3)return {error:'세 명의 캐릭터를 확인할 수 없습니다.'};
    const pick=pool=>pool[Math.floor(randomFraction()*pool.length)];
    const fish=pick(waters.blackRoad.slice(-40)),boss=pick(blackRoadBosses),entries=Object.create(null);
    for(const profile of data){
      const old=!(profile.state.xpCurveVersion>=RPG.xpCurveVersion);
      raidBuild(profile);
      const c=RPG.current(profile.state);
      // Roll independently using the exact source tables. Nothing is exposed until landing.
      const loot=[fish,boss].map((name,i)=>RPG.raidLoot(c,name,i===1,waters,profiles,randomFraction));
      entries[profile.member_id]={rev:profile.revision,loot,...(old?{upgraded:profile.state}:{})};
    }
    return invoke('start',{id,fish,boss,entries});
  }
  const args={id};
  if(op==='create'||op==='join'||(op==='ready'&&input.ready===true)){
    const {data,error}=await db.from('baba_rpg_profiles').select('state,revision').eq('member_id',member.id).maybeSingle();
    if(error)throw error;
    args.build=raidBuild(data);
  }
  if(op==='create')args.locked=input.locked===true;
  if(op==='join')args.code=String(input.code||'').trim().slice(0,10);
  if(op==='ready')args.ready=input.ready===true;
  if(op==='invite')args.name=String(input.name||'').trim().slice(0,50);
  return invoke(op,args);
}
