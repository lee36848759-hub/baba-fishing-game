const BABA = (() => {
 const $=id=>document.getElementById(id), store='baba.rpg.local.1', assets={}, labels={rod:'로드',reel:'릴',jig:'지그',acc:'장신구'};
 for(const key of ['toyS','toyB','metalS','metalB',...Object.keys(RPG.goods).filter(k=>k.startsWith('reel')),...Object.keys(RPG.heroes),...Object.keys(RPG.goods).filter(id=>/^[aj]\d/.test(id))]){
  const img=new Image();img.src='rpg/art/'+key+'.webp';assets[key]=img;
 }
 let lastRevision=-1;
 let state=RPG.fresh(),section='crew',category='rod',slot=0,style='S',picker=false,busy=false;
 const local=document.documentElement.dataset.preview==='true';
 const hero=()=>RPG.current(state);
 const name=id=>RPG.goods[id]?.name||'';
 function day(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10)}
 function thumbnail(id,g){
  if(g.type==='reel')return id;
  if(g.type!=='rod')return id;
  if(assets[id])return id;
  const cv=document.createElement('canvas');cv.width=108;cv.height=134;
  const pen=cv.getContext('2d');pen.translate(17,120);pen.rotate(-.98);
  const length=114+g.rank*.8;
  function stroke(color,width,x1,y1,x2,y2){pen.strokeStyle=color;pen.lineWidth=width;pen.beginPath();pen.moveTo(x1,y1);pen.lineTo(x2,y2);pen.stroke()}
  pen.lineCap='round';stroke('#111c24',6,0,0,35,0);stroke('#b1a181',3,10,0,26,0);
  stroke('#aebfc9',3.4,30,0,length,0);stroke(g.blank,2.5*g.diameter,30,0,length,0);
  for(const wrap of [9,26,34,41,62,81,97])stroke(g.trim,1.6,wrap,-1.6,wrap,1.6);
  stroke('#232c33',4,2,0,12,0);stroke(g.trim,2.1,25,0,29,0);
  for(const x of [41,62,81,97,length-4]){const side=g.style==='B'?-1:1;pen.strokeStyle='#d1b578';pen.lineWidth=1.3;pen.beginPath();pen.ellipse(x,side*2,1.6,2.5,0,0,2*Math.PI);pen.stroke()}
  assets[id]={src:cv.toDataURL()};return id
 }
 function medals(c){return Object.keys(waters).filter(k=>waters[k].every(n=>c.seen[k+'/'+n]))}
 function localOp(action,p){
  let s=JSON.parse(localStorage.getItem(store)||'null')||RPG.fresh();
  if(s.day!==day()){s.day=day();s.used=0}
  let out={};
  if(action==='rpg')RPG.command(s,p.op,p.id,p.slot);
  if(action==='start'){
   let f=s.trips[p.playId];if(!f){if(s.used>=20)throw Error('오늘의 20회를 모두 사용했어요.');f=RPG.roll(s,p.location,waters,profiles);s.trips[p.playId]=f;s.used++;for(const key of Object.keys(s.trips).slice(0,-80))delete s.trips[key]}out={playId:p.playId,catch:f}
  }
  if(action==='saveCatch'){const f=s.trips[p.playId];if(!f)throw Error('기록을 찾을 수 없어요.');if(!f.landed){RPG.land(s,f);f.landed=true;const month=day().slice(0,7);s.history??={};const perHero=s.history[month]??={};const catches=perHero[f.hero]??={};const prev=catches[f.name];if(!prev||f.score>prev.score)catches[f.name]={species:f.name,weight_kg:f.kg,length_cm:f.cm,score:f.score,nickname:RPG.heroes[f.hero][0],hero:f.hero}}out.saved=true}
  if(action==='journal'){const c=RPG.current(s);out={nickname:c?RPG.heroes[c.hero][0]:'',caught:Object.keys(c?.seen||{}).map(k=>{const [location,species]=k.split('/');return {location,species}}),badges:c?medals(c):[],roster:Object.values(s.crew).map(h=>({nickname:RPG.heroes[h.hero][0],badges:medals(h)}))}}
  if(action==='leaderboard'){
   const rows=Object.values(s.history?.[p.month]||{}).flatMap(Object.values).sort((a,b)=>b.score-a.score);
   const mine=rows.filter(f=>f.hero===s.active);out={mine,top:rows.slice(0,10),speciesTop:rows.filter(f=>f.species===p.species).sort((a,b)=>b.weight_kg-a.weight_kg).slice(0,10),myOverall:mine.length?{...mine[0],rank:rows.indexOf(mine[0])+1}:null}
  }
  localStorage.setItem(store,JSON.stringify(s));return {...out,memberId:'device',version:5,limit:20,remaining:20-s.used,day:s.day,ok:true,rpg:s}
 }
 async function request(action,p,remote){
  const data=local?await (navigator.locks?navigator.locks.request(store,()=>localOp(action,p)):localOp(action,p)):await remote();
  if(data.rpg&&(local||data.revision>=lastRevision)){lastRevision=data.revision??-1;state=data.rpg;refresh()}return data
 }
 function refresh(){const c=hero();$('rpgCrew').textContent=c?RPG.heroes[c.hero][0]+' · Lv.'+RPG.level(c):'내 캐릭터 만들기';$('rpgShop').textContent='상점 · 미정산 '+(c?.fish.length||0)+'마리';if(!$('rpgPanel').hidden)render()}
 async function act(op,id,where){if(busy)return;busy=true;try{await BABA.api('rpg',{op,id,slot:where,requestId:crypto.randomUUID()});picker=false;$('rpgMsg').textContent=''}catch(e){$('rpgMsg').textContent=e.message}finally{busy=false;render()}}
 const button=(text,fn,disabled=false)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.onclick=fn;return b};
 function render(){
 const c=hero(),box=$('rpgRows'),tabs=$('rpgTabs');
 $('rpgPanel').dataset.section=section;
 const actor=$('cabinHero');actor.parentElement.hidden=section!=='bag'||!c;
 if(section==='bag'&&c){if(actor.parentElement.dataset.hero!==c.hero){actor.src='rpg/front/'+c.hero+'.webp';actor.parentElement.dataset.hero=c.hero}}
 box.replaceChildren();tabs.replaceChildren();box.classList.toggle('heroPicker',section==='crew'&&(!c||picker));
 $('rpgTitle').textContent=({crew:'내 캐릭터',bag:'통나무집 보관함',shop:'항구 낚시 상점'})[section];$('rpgSub').textContent=c?RPG.heroes[c.hero][0]+' · Lv.'+RPG.level(c)+' · '+c.coins.toLocaleString()+'코인':'첫 낚시꾼을 골라 주세요';
 function row(title,sub,actions=[],image){const r=document.createElement('article');if(image){const img=new Image();img.src=assets[image].src;img.alt='';r.append(img)}const d=document.createElement('div');d.className='rpgDetail';const t=document.createElement('b'),small=document.createElement('small');t.textContent=title;small.textContent=sub;d.append(t,small);r.append(d,...actions);box.append(r)}
 if(section==='crew'){
  for(const h of Object.keys(state.crew)){const x=state.crew[h];row(RPG.heroes[h][0]+' · Lv.'+RPG.level(x),x.count+'마리 · '+x.coins+'코인',[button(h===state.active?'선택됨':'선택',()=>act('select',h),h===state.active)],h)}
  if(c&&Object.keys(state.crew).length<3)tabs.append(button('＋ 빈 슬롯',()=>{picker=!picker;render()}));
  if(picker||!c){$('rpgSub').textContent='캐릭터 '+Object.keys(state.crew).length+' / 3 · 장비와 코인은 캐릭터별 보관';for(const [h,[n,k,w,t]] of Object.entries(RPG.heroes))if(!state.crew[h])row(n,'후킹 '+k+' · 릴링 '+w+' · 버티기 '+t+'초',[button('육성 시작',()=>act('create',h))],h)}
  if(c&&!picker){const points=RPG.level(c)-1-c.stats.reduce((a,b)=>a+b,0);row('성장 포인트 '+points,'후킹은 첫 감김, 릴링은 회수 거리, 버티기는 밀림 감소',[button('재분배',()=>act('reset'))]);['후킹','릴링','버티기'].forEach((n,i)=>row(n+' +'+c.stats[i],'',[button('+1',()=>act('stat',null,i),points<1)]))}
  return
 }
 if(!c){row('캐릭터를 먼저 생성해 주세요.','',[button('캐릭터 선택',()=>open('crew'))]);return}
 const groups=section==='shop'?['fish','rod','reel','jig','acc']:['status','rod','reel','jig','acc'];
 for(const k of groups){const b=button(k==='fish'?'정산':k==='status'?'상태':labels[k],()=>{category=k;render()});b.classList.toggle('chosen',category===k);tabs.append(b)}
 if(category==='status'){
  const lv=RPG.level(c), stats=RPG.stats(c);
  const expAtLevel=n=>Math.ceil((n-1)**2/3.55);
  const growth=lv===60?'최고 레벨':('다음 레벨까지 '+(expAtLevel(lv+1)-c.xp)+' 경험치');
  row('Lv.'+lv+' '+RPG.heroes[c.hero][0],growth+' · 누적 조과 '+c.count+'마리');
  if(lv<60){
   const bar=document.createElement('progress');bar.className='heroProgress';
   bar.max=expAtLevel(lv+1)-expAtLevel(lv);bar.value=c.xp-expAtLevel(lv);bar.setAttribute('aria-label','다음 레벨 진행도');box.append(bar)
  }
  row('낚시 능력','후킹 '+Math.round(stats.hook*100)+'% · 릴링 '+Math.round(stats.wind*100)+'% · 버티기 '+Number(stats.hold.toFixed(2))+'초');
  row('장착 장비',(name(c.rod)||'막대기 낚싯대')+' · '+(name(c.reel)||'장난감 릴')+' · '+name(c.jig));
  row('장신구','왼쪽 '+(name(c.slots[0])||'비어 있음')+' · 오른쪽 '+(name(c.slots[1])||'비어 있음'));
  return
 }
 if(category==='fish'){const total=c.fish.reduce((v,f)=>v+f.price,0);row('미정산 '+c.fish.length+'마리',total.toLocaleString()+'코인',[button('일괄 정산',()=>act('settle'),!total)]);for(const f of c.fish.slice().reverse())row(f.name,f.cm+'cm · '+f.kg+'kg · '+f.price+'코인');return}
 if(['rod','reel'].includes(category)){for(const v of ['S','B'])tabs.append(button(v==='S'?'스피닝':'베이트',()=>{style=v;render()},style===v));if(section==='bag')row('현재 '+labels[category],name(c[category])||(category==='rod'?'막대기 낚싯대':'장난감 릴'),c[category]?[button('해제',()=>act('unequip',c[category]))]:[])}
 if(category==='acc'&&section==='bag'){for(let i=0;i<2;i++)row((i?'오른쪽':'왼쪽')+' 슬롯',name(c.slots[i])||'비어 있음',[button(slot===i?'선택됨':'선택',()=>{slot=i;render()},slot===i),button('해제',()=>act('clear',null,i),!c.slots[i])])}
 if(category==='jig'&&section==='bag'){const base=RPG.goods[c.rod]?.value||60;row('지그 무게','현재 '+Math.round(base*(1+c.grams*.2))+'g',[-1,0,1].map(i=>button(Math.round(base*(1+i*.2))+'g',()=>act('grams',null,i),i===c.grams)))}
 for(const [id,g] of Object.entries(RPG.goods)){if(g.type!==category||g.style&&g.style!==style)continue;
 const count=c.bag[id]||0,on=RPG.equipped(c,id);if(section==='bag'&&!count)continue;
 const actions=[];if(section==='shop'){actions.push(button('구매',()=>act('buy',id),c.coins<g.price||g.type!=='acc'&&count>0));if(g.type!=='jig'&&count>Number(on))actions.push(button('판매 '+Math.floor(g.price*.4),()=>act('sell',id)))}
 else actions.push(button(on?'장착 중':'장착',()=>act('equip',id,slot),on||RPG.level(c)<g.level));
 const effect=g.type==='acc'?['큰 개체 확률 ×1.15','보스 출현 ×1.3','보물 발견 ×1.2','미등록 어종 ×1.5','정산액 +15%','후킹 거리 +10%','5마리당 성장 +1'][Number(id.slice(1))]:g.type==='jig'?['기본 범용','저층 탐색','회유어 탐색','균형 탐색','작은 먹이 선호 어종'][Number(id.slice(1))]:g.type==='rod'?g.value+'g · 후킹 +'+g.rank*3:g.value+'cm/회전 · 릴링 +'+Math.round(g.rank*2+g.value/12);
 row(g.name,(g.brand&&!g.name.startsWith(g.brand)?g.brand+' · ':'')+effect+' · 보유 '+count+(section==='shop'?' · '+g.price.toLocaleString()+'코인':'')+(g.level>1?' · Lv.'+g.level:''),actions,thumbnail(id,g))
 }
 }
 function open(v){section=v;category=v==='shop'?'fish':v==='bag'?'status':'rod';picker=false;$('rpgMsg').textContent='';$('rpgPanel').hidden=false;render()}
 return {local,assets,request,hero,open,refresh,api:null};
})();
