// The six boards use different units. Only Ocean's personal best feeds the fishing HUD.
function setupOceanRanking({api,member,month}){
 const el=id=>document.getElementById(id);
 const fold=el('rankDetails'),panel=el('oceanRankPanel'),leaders=el('oceanLeaders');
 const tabs=Array.from(el('oceanRankTabs').querySelectorAll('button'));
 const chooser=el('monthlyEvents'),title=el('monthlyTitle'),rule=el('monthlyRule');
 const mass=kg=>Number(kg).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})+' kg';
 const fish=value=>value+'마리';
 const time=ticks=>{
  const pad=n=>String(n).padStart(2,'0');
  return pad(Math.floor(ticks/1200))+':'+pad(Math.floor(ticks/20)%60)+'.'+pad(ticks%20*5);
 };
 const events={
  ocean:['대양 · 총무게','대양의 지배자','90초 동안 5마리 이상 낚은 한 판의 총무게를 겨룹니다. 동점이면 마릿수가 많은 기록, 그다음은 먼저 달성한 기록이 앞섭니다.',mass],
  kuwa:['쿠와섬 · 새총','쿠와섬의 비밀 · 새총 도전','열매를 문 쿠와새 5마리를 맞히는 데 걸린 최단 시간입니다.',ms=>(ms/1000).toFixed(3)+'초'],
  darkSix:['암흑 · 6마리','암흑의 공포 · 6마리 최단 시간','한 판에서 여섯 번째 물고기를 낚기까지 걸린 최단 시간입니다.',time],
  darkCount:['암흑 · 마릿수','암흑의 공포 · 최다 마릿수','2분 동안 6마리 이상 낚은 한 판의 최고 마릿수입니다.',fish],
  cupBingo:['바바컵 · 빙고','바바컵 · 빙고전','빙고 3줄을 완성하는 데 걸린 최단 시간입니다.',time],
  cupCount:['바바컵 · 마릿수','바바컵 · 마릿수전','2분 동안 한 경기에서 낚은 최고 마릿수입니다.',fish]
 };
 let cached,version=0,selected='ocean';
 const key=()=>member()+'/'+month();
 const best=()=>cached?.key===key()?cached.value:0;
 const visible=()=>fold.open&&!panel.hidden;
 function update(value){
  cached={key:key(),value:Number(value)||0};
  if(selected==='ocean'&&visible())refresh();
 }
 function rollover(){
  ++version;
  cached=null;
  leaders.replaceChildren();
  if(visible())return refresh();
 }
 async function refresh(){
  const seq=++version,owner=key(),event=selected;
  const [,heading,description,format]=events[event];
  title.textContent=heading;
  rule.textContent=description;
  leaders.textContent='이번 기간 기록을 불러오는 중…';
  try{
   const data=await api('miniRank',{event,rankPeriods:1});
   if(seq!==version||owner!==key())return;
   if(data.month!==month()){
    leaders.textContent='기간별 기록을 갱신 중입니다. 잠시 후 새로고침해 주세요.';
    return;
   }
   if(event==='ocean')cached={key:owner,value:Number(data.best)||0};
   const mine=document.createElement('strong');
   mine.textContent=RankCycle.label(data.month)+' · '+(data.rank?'내 순위 '+data.rank+'위 · '+format(data.best):'내 기록 없음');
   leaders.replaceChildren(mine);
   if(!data.rows.length){
    const p=document.createElement('p');p.textContent='이번 기간의 첫 기록에 도전하세요.';leaders.append(p);return;
   }
   const list=document.createElement('ol');
   list.setAttribute('aria-label',heading+' 기간별 순위');
   for(const row of data.rows){
    const li=document.createElement('li');
    if(row.mine){li.className='myOceanRank';li.setAttribute('aria-current','true')}
    const values=[row.rank+'위',row.nickname];
    if(event==='ocean'&&row.count!=null)values.push(fish(row.count));
    values.push(format(row.metric));
    for(const value of values){
     const cell=document.createElement('span');cell.textContent=value;li.append(cell);
    }
    list.append(li);
   }
   leaders.append(list);
  }catch(e){if(seq===version&&owner===key())leaders.textContent='랭킹 조회 실패 · '+e.message}
 }
 chooser.setAttribute('role','group');chooser.setAttribute('aria-label','종목별 랭킹');
 const buttons=[];
 for(const [event,[label,heading]] of Object.entries(events)){
  const button=document.createElement('button');
  button.type='button';button.textContent=label;
  button.setAttribute('aria-label',heading);
  button.setAttribute('aria-pressed',String(event===selected));
  button.addEventListener('click',()=>{
   selected=event;
   for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn===button));
   refresh();
  });
  chooser.append(button);buttons.push(button);
 }
 const note=document.createElement('small');
 note.textContent='2026년 12월 월간 · 1/1~3 첫 주 · 이후 월요일 0시 갱신(KST)';
 chooser.after(note);
 tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{
  tabs.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===i)));
  el('individualRanks').hidden=i===1;panel.hidden=i===0;
  if(i===1)refresh();else ++version;
 }));
 fold.addEventListener('toggle',()=>{if(visible())refresh();else ++version});
 el('oceanRankRefresh').addEventListener('click',refresh);
 return {best,update,rollover};
}
