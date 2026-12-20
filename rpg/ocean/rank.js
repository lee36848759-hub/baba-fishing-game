// A member's best single trip belongs to the Korean month in which it ended.
function setupOceanRanking({api,member,month}){
 const el=id=>document.getElementById(id);
 const fold=el('rankDetails'),panel=el('oceanRankPanel'),leaders=el('oceanLeaders');
 const tabs=Array.from(el('oceanRankTabs').querySelectorAll('button'));
 const mass=kg=>Number(kg).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})+' kg';
 let cached,version=0;
 const key=()=>member()+'/'+month();
 const best=()=>cached?.key===key()?cached.value:0;
 function update(value){
  version++;cached={key:key(),value:Number(value)||0};
  if(fold.open&&!panel.hidden)refresh();
 }
 async function refresh(){
  const seq=++version,owner=key();
  leaders.textContent='이번 달 기록을 불러오는 중…';
  try{
   const data=await api('oceanRank');
   if(seq!==version||key()!==owner)return;
   cached={key:owner,value:Number(data.best)||0};
   const title=document.createElement('strong');
   title.textContent=data.month+' · '+(data.rank?'내 순위 '+data.rank+'위 · '+mass(data.best):'내 기록 없음');
   leaders.replaceChildren(title);
   if(!data.rows.length){
    const p=document.createElement('p');p.textContent='이달의 첫 기록에 도전하세요.';leaders.append(p);return;
   }
   const list=document.createElement('ol');
   for(const row of data.rows){
    const li=document.createElement('li');
    if(row.mine)li.className='myOceanRank';
    for(const value of [row.rank+'위',row.nickname,row.count+'마리',mass(row.totalWeight)]){
     const cell=document.createElement('span');cell.textContent=value;li.append(cell);
    }
    list.append(li);
   }
   leaders.append(list);
  }catch(e){if(seq===version)leaders.textContent='랭킹 조회 실패 · '+e.message}
 }
 tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{
  tabs.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===i)));
  el('individualRanks').hidden=i===1;panel.hidden=i===0;
  if(i===1)refresh();
 }));
 fold.addEventListener('toggle',()=>{if(fold.open&&!panel.hidden)refresh()});
 el('oceanRankRefresh').addEventListener('click',refresh);
 return {best,update};
}
