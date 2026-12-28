// Keep the player's BGM and effect controls in the game closure.
function installQuestAudio({getAudio,getMusicGain,enabled,bgmSlider}){
 const lines=[
  {
    "id": "q001",
    "selector": "#templeWords",
    "text": "어리석은 인간들이여."
  },
  {
    "id": "q005",
    "selector": "#queenGreeting strong,#courtSpeech",
    "text": "여기는 허락된 자만 들어올 수 있습니다…"
  },
  {
    "id": "q006",
    "selector": "#queenGreeting strong,#courtSpeech",
    "text": "우리 기사들이…"
  },
  {
    "id": "q007",
    "selector": "#queenGreeting strong,#courtSpeech",
    "text": "일단 들어오세요."
  },
  {
    "id": "q008",
    "selector": "#courtSpeech",
    "text": "어서 오세요, 먼 바다에서 오신 손님들. 저는 이 성의 여왕입니다. 그런데… 그런 옷차림은 처음 보는군요. 어디서 오셨나요?"
  },
  {
    "id": "q009",
    "selector": "#courtSpeech",
    "text": "잠깐만요. 옷깃의 그 무늬, 우리 도서관에 있는 오래된 책에서 본 것 같아요. 작은 항구에서 아이들이 낚싯대를 들고 있던 그림이었어요."
  },
  {
    "id": "q010",
    "selector": "#courtSpeech",
    "text": "그 그림 옆에 돌아가는 길도 적혀 있었지요. 해가 지거든 이 성에서 북쪽을 바라보세요. 북극성을 찾아 그 별을 따라가면 집에 닿을 거예요."
  },
  {
    "id": "q011",
    "selector": "#courtSpeech",
    "text": "항해에 도움이 필요하면 언제든 제게 말씀하세요. 이 바다에서 건진 수정으로 여러분의 로드와 릴을 만들어 드릴게요."
  },
  {
    "id": "q012",
    "selector": "#knightCall",
    "text": "도와줘, 뮤즈!"
  },
  {
    "id": "q014",
    "selector": ".snowIntro",
    "text": "고래가죽과 고래수염을 하나씩 가져오면 원하는 부위부터 만들어 드리지요."
  },
  {
    "id": "q015",
    "selector": "#kuwaVillage",
    "text": "우리 마을 사람들만 입질이 온다고?"
  },
  {
    "id": "q017",
    "selector": "#scienceStory",
    "text": "배를 돌려! 놈들이 돌아온다!"
  },
  {
    "id": "q018",
    "selector": "#scienceStory",
    "text": "잠깐, 그 손에 든 건 낚싯대 아닌가? 제발 우리를 좀 도와주게."
  },
  {
    "id": "q021",
    "selector": "#scienceHeartLine",
    "text": "이건 모비돈의 기계 심장! 아직도 뛰고 있군. 이걸 릴에 연결하면 돌진의 힘으로 줄을 감을 수 있겠어."
  },
  {
    "id": "q022",
    "selector": "#catchTreasureEffect",
    "text": "내가 두드린 소리, 들었구나! 그 녀석은 날 가두고 계속 불을 뿜게 했어. 이젠 너희랑 같이 여행하고 싶어!"
  },
  {
    "id": "q023",
    "selector": "#catchTreasureEffect",
    "text": "난 이 등불 속에 있을게. 이그니온의 비늘로 만든 모자랑 옷, 신발을 다 갖춰 입으면 내가 보일 거야."
  },
  {
    "id": "q024",
    "selector": "#harborWords",
    "text": "고향으로 가는 길을 찾는다고? 우리 선원 셋을 이기고 와라. 그리고 나를 이기면 알려 주지!"
  },
  {
    "id": "q026",
    "selector": "#harborWords",
    "text": "내 낚싯줄과 네 줄을 묶자. 먼저 물에 빠지는 쪽이 지는 거야!"
  },
  {
    "id": "q027",
    "selector": "#harborWords",
    "text": "제법이구나! 이제 나를 바다에 빠뜨려 봐라!"
  },
  {
    "id": "q028",
    "selector": "#captainSpeech",
    "text": "하하, 이번엔 내가 이겼군! 몸을 좀 녹이고 다시 도전해 보게."
  },
  {
    "id": "q029",
    "selector": "#captainSpeech",
    "text": "내가 졌군! 약속대로 고향으로 가는 길을 알려 주지."
  },
  {
    "id": "q032",
    "selector": "#captainSpeech",
    "text": "오 대단한데!"
  },
  {
    "id": "q034",
    "selector": "#volcanoTapping",
    "text": "이젠 내가 가고 싶은 곳에 갈 거야. 너희랑 같이 여행할래!"
  },
  {
    "id": "q035",
    "selector": "#volcanoTapping",
    "text": "여기야! 날 꺼내 줘!"
  },
  {
    "id": "q038",
    "selector": "#zodSpeech",
    "text": "어이, 거기 멈춰! 이 수로를 지나려면 통행료를 내야지. 딱 1억 코인만 내면 보내 주겠다."
  },
  {
    "id": "q039",
    "selector": "#zodSpeech",
    "text": "으하하하하! 돈도 없는 녀석들이 해협을 건너겠다고? 그럼 못 지나가지!"
  },
  {
    "id": "q040",
    "selector": "#zodSpeech",
    "text": "뭐… 방법이 하나 있긴 하지. 수로 깊은 곳에 커다란 바다뱀 한 놈이 살고 있어. 그놈 때문에 우리도 마음 편히 낚시를 못 한다고."
  },
  {
    "id": "q041",
    "selector": "#zodSpeech",
    "text": "네놈들이 그 녀석을 없애 준다면 통행료 없이 보내 주마. 물론 살아 돌아올 수 있다면 말이지. 하하하!"
  },
  {
    "id": "q042",
    "selector": "#zodSpeech",
    "text": "가죽조각 다섯 개면 튼튼한 벨트 한 줄은 나오지. 솜씨야 늘 좋지만 가죽마다 성질이 달라."
  },
  {
    "id": "q043",
    "selector": "#zodSpeech",
    "text": "뭐야… 정말 그놈을 잡았다고? 믿을 수가 없군. 좋다. 약속은 약속이니 길을 열어 주지. 어이! 저 녀석들 배가 지나갈 수 있게 문을 열어라!"
  },
  {
    "id": "q044",
    "selector": "#zodSpeech",
    "text": "아참, 바다뱀의 가죽조각은 버리지 마라. 다섯 조각만 가져오면 내가 쓸 만한 벨트 하나 만들어 주지."
  },
  {
    "id": "q045",
    "selector": "#zodSpeech",
    "text": "자, 허리에 한번 둘러 봐. 이 정도면 놈이 몸을 감아 와도 버틸 만할 거다."
  },
  {
    "id": "q047",
    "selector": "#nasrWords",
    "text": "죽은 선원과 승객이 벌써 몇 명인지… 이대로라면 더는 배를 띄울 수 없네. 현상금으로 2천만 코인을 걸었지만, 괴물을 잡으러 간 사람도 한 명도 돌아오지 않았어."
  },
  {
    "id": "q048",
    "selector": "#nasrWords",
    "text": "정말 가 주겠나? 내 무역선을 내어 주지. 괴물을 잡아 돌아오면 약속대로 2천만 코인을 주겠네. 부디 다들 무사히 돌아와 주게."
  },
  {
    "id": "q049",
    "selector": "#nasrWords",
    "text": "항구에 돛이 보일 때까지 한숨도 못 잤다네. 모두 살아 돌아왔구나! 약속한 현상금일세. 이 목걸이도 받아 주게."
  },
  {
    "id": "q050",
    "selector": "#nasrWords",
    "text": "저기 보이는 배가 오늘 돌아온 세 번째 배라네. 자네들 덕에 선원들이 다시 가족을 만날 수 있게 됐어."
  },
  {
    "id": "q051",
    "selector": "#nasrWords",
    "text": "이 목걸이가 먼바다에서도 자네를 지켜 주길."
  },
  {
    "id": "q054",
    "selector": "#soulLine",
    "text": "구름 속에 천사의 묵주를 떨어뜨렸어요. 아무리 찾아도 보이질 않아요."
  },
  {
    "id": "q055",
    "selector": "#soulLine",
    "text": "찾아오셨군요! 그 빛은 틀림없이 제 묵주예요. 여러분이 돌아갈 곳을 알 수 있게 지도와 나침반도 보여 주시겠어요?"
  },
  {
    "id": "q056",
    "selector": "#soulLine",
    "text": "안전하게 집으로 보내 드리고 싶어요. 돌아갈 곳을 알려 줄 지도와 나침반이 필요합니다."
  },
  {
    "id": "q058",
    "selector": "#soulLine",
    "text": "고마워요. 이제 여러분을 집으로 보내 드릴게요."
  },
  {
    "id": "q059",
    "selector": "#soulLine",
    "text": "여기군요. 저 풍차가 보이나요?"
  },
  {
    "id": "q060",
    "selector": "#soulLine",
    "text": "구름 속에서도 물고기를 낚았다고? 그럼 우리한테도 한번 보여 줘!"
  }
];


 let current='',serial=0,source=null,request=null,hidden=false,ducked=false;
 const groups=new Map();
 document.addEventListener('close',event=>{
  if(event.target.matches?.('dialog')&&!event.target.open)scan();
 },true);
 for(const item of lines){
  if(!groups.has(item.selector))groups.set(item.selector,[]);
  groups.get(item.selector).push(item);
 }
 function duck(on){
  const audio=getAudio(), musicGain=getMusicGain();
  if(!musicGain||!audio)return;
  const param=musicGain.gain,now=audio.currentTime;
  param.cancelScheduledValues(now);
  param.setTargetAtTime(Number(bgmSlider.value)/100*(on?.25:1),now,on?.04:.09);
  ducked=on;
 }
 function stop(){
  serial++;
  request?.abort();request=null;
  if(source){source.onended=null;source.stop();source.disconnect();source=null}
  if(ducked)duck(false);
 }
 async function play(queue,version){
  const audio=getAudio();
  if(!queue.length||version!==serial){if(version===serial&&ducked)duck(false);return}
  try{
   request=new AbortController();
   const res=await fetch('rpg/voices/'+queue.shift().id+'.ogg',{signal:request.signal});
   if(!res.ok)throw Error('unavailable');
   const buffer=await audio.decodeAudioData(await res.arrayBuffer());
   if(version!==serial)return;
   if(!enabled()||document.hidden||audio.state!=='running'){stop();current='';return}
   const voice=audio.createBufferSource();
   voice.buffer=buffer;voice.connect(audio.destination);
   voice.onended=()=>{voice.disconnect();if(version===serial){source=null;play(queue,version)}};
   source=voice;duck(true);voice.start();
  }catch{if(version===serial)stop()}
 }
 function scan(){
  const audio=getAudio();
  const queue=[];
  if(!hidden&&!document.hidden&&enabled()){
   const dialog=document.activeElement?.closest('dialog[open]')||[...document.querySelectorAll('dialog[open]')].at(-1);
   for(const [selector,items] of groups){
    for(const node of document.querySelectorAll(selector)){
     if(node.closest('dialog')!==(dialog||null)||!node.getClientRects().length||node.closest('[hidden]'))continue;
     const words=node.textContent.replace(/\s+/g,' ').trim();
     queue.push(...items.filter(item=>words.includes(item.text)).sort((a,b)=>words.indexOf(a.text)-words.indexOf(b.text)));
    }
   }
  }
  const key=queue.map(x=>x.id).join();
  if(key===current)return;
  if(key&&audio?.state!=='running'){stop();current='';return}
  stop();current=key;
  if(key)play(queue,serial);
 }
 const observer=new MutationObserver(records=>{
  if(records.some(r=>r.target.matches?.('dialog,[id="soundToggle"],body')||r.target.closest?.('dialog[open],#queenGreeting,#knightCall,#templeStage')||r.target.matches?.('#queenGreeting,#knightCall,#templeStage')))scan();
 });
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','aria-pressed','data-phase']});
 document.addEventListener('visibilitychange',scan);
 document.addEventListener('click',()=>{
  const audio=getAudio();
  if(audio?.state==='suspended')audio.addEventListener('statechange',scan,{once:true});
  setTimeout(scan,60);
 });
 window.addEventListener('pagehide',()=>{hidden=true;scan()});
 window.addEventListener('pageshow',()=>{hidden=false;scan()});
 bgmSlider.addEventListener('input',()=>{if(ducked)duck(true)});
 scan();
}
