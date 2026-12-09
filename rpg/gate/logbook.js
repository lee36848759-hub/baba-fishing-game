(()=>{
 const pages={
  fishing:['주인 없는 낚싯대','낚시터 끝자리에는 손잡이가 반질반질한 낚싯대가 있습니다. “우리 영감 거예요. 삼 년째 저 장어한테 지고 있지.” 매점 할머니가 국수를 마는 사이, 방울이 딸랑 울렸습니다. 옆자리 어르신들이 약속이라도 한 듯 뜰채를 듭니다. 발판 아래 대왕뱀장어의 누런 배가 뒤집힙니다.','방울이 울리면 챔질할 때입니다. 입질을 기다려 보세요.'],
  rocks:['반쪽짜리 돌돔 탁본','출조점 벽에는 꼬리가 잘린 돌돔 탁본이 있습니다. “종이는 남았어요. 이놈이 한 번 더 뛸 줄을 몰랐지.” 썰물에 따개비가 하얗게 벗겨진 자리가 드러났습니다. 그 위를 대왕돌돔이 훑고 지나갑니다. 오늘 짐에는 먹 한 병과 유난히 긴 종이 한 장이 들어 있습니다.','돌진할 때 드랙을 풀어 줄과 낚싯대를 지키세요.'],
  deep:['줄의 끝에서 온 대답','선장은 이 바다에 들어서면 시동을 끕니다. 릴에서 줄 풀리는 소리만 들립니다. 추가 바닥에 닿아 한 바퀴 감았을 뿐인데 초릿대가 물에 잠겼습니다. 걸렸다던 바닥이 배 밑을 지나 반대편으로 옮겨 갑니다. 대왕돗돔의 얼굴을 본 사람은 아직 선장 한 명뿐입니다.','물고기가 쉬는 사이 줄을 감아 거리를 좁히세요.'],
  windmill:['바람보다 먼저 오는 손님','“은색 날치가 뛰면 망치, 파란 돛이 보이면 밧줄을 다오.” 풍차지기의 말에 막내가 밧줄을 들고 뛰어왔습니다. 깃발은 축 늘어졌는데 폭풍돛새치가 방파제를 가로지릅니다. 물보라가 선착장에 닿자 풍차가 첫 바퀴를 돌았습니다.','짧은 휴식에 파워후킹을 맞혀 보세요.'],
  mystery:['닻을 돌려주는 섬','해 질 무렵 뱃전에 쿵 소리가 났습니다. 어제 잃어버린 닻이 갑판 위에 있었습니다. 닻줄은 여덟 가닥으로 곱게 땋여 있었습니다. 오늘 가져온 줄도 벌써 200미터가 풀렸습니다. 빨판 하나가 뱃전을 두드립니다. 선장이 모자를 벗습니다. “지난번엔 고마웠습니다.”','챔질 뒤 200미터에서 시작합니다. 남은 거리를 살펴보세요.'],
  scylla:['붉은 등과 푸른 등','절벽 아래 루비처럼 붉은 불빛이, 맞은편 깊은 물에는 지팡이 끝처럼 푸른 불빛이 뜹니다. 붉은 물살이 바위 여섯 곳을 때리면 스킬라가 움직이는 밤입니다. 푸른빛이 배 밑을 지나면 글라우코스가 해협을 건넙니다. 뱃사공의 일지에는 두 빛이 나란히 뜬 날이 딱 한 번 있습니다. 그날 조과란만 비어 있습니다.','두 보스에게서 서로 다른 보물을 발견할 수 있습니다.', ['ruby','staffUpper','staffLower']],
  egghead:['수리 번호 0001','기계 물고기의 배에는 “고장 시 부두로 돌아올 것”이라고 새겨져 있습니다. 부두는 무너졌지만 녀석들은 저녁마다 줄을 섭니다. 오늘 맨 앞의 물고기가 붉은 릴 부품을 뱉었습니다. 수리 번호 0001. 동아Inc. 주인이 작업대를 비웠습니다. “이걸 아직도 물고 다녔네.”','기계 장비 부품을 모아 동아Inc.에서 조립하세요. 이곳부터 흑기사 장비도 발견할 수 있습니다.', ['blackKnightRod','blackKnightReel']],
  kingdom:['기사가 남긴 왼손 자국','왕국의 마지막 배에 오른 아이는 기사가 황금 릴로 피란선의 밧줄을 건져 올리는 모습을 보았습니다. 세월이 흐른 뒤, 왕좌의 백철갑상어가 지나간 자리에서 녹슨 릴이 올라왔습니다. 손잡이 왼쪽만은 매끈했습니다. 도면 귀퉁이에 다른 필체로 적혀 있습니다. “내 릴을 찾으신 분, 로드는 성문에 두었습니다.”','보스의 종소리를 들으면 드랙을 준비하세요.', ['secretScroll','bladeNecklace']],
  lighthouse:['불이 꺼진 일곱 밤','숙소 장부에는 손님 이름 대신 포기한 날짜가 적혀 있습니다. 사흘, 닷새, 일주일. 마지막 줄에는 날짜가 없습니다. “빛이 돌아왔을 때 한 번 더 감을 것.” 등대지기 대왕곰치가 어둠 속으로 파고듭니다. 벽에 걸린 잔광 낚싯대도 꼭 이만큼 휘었던 자리에 흠집이 남아 있습니다.','보스가 발밑에 다가왔어도 마지막 돌진을 경계하세요.', ['afterglowRod']],
  sunkenGate:['마지막 배가 지나간 자리','끊어진 돌다리에서 릴을 감자 성문 너머에서 같은 소리가 돌아왔습니다. 백각일각고래의 흰 뿔에는 오래된 밧줄 자국이 나선 모양으로 남아 있습니다. 마지막 피란선을 끌어낸 건 기사 혼자가 아니었습니다. 고래가 꼬리를 치자 깊고 투명한 푸른 눈에 새벽빛이 닿았습니다. 왕실 세공사가 왜 목걸이에 그 이름을 붙였는지 알 것 같습니다. 썰물에 드러난 성문 가장자리에는 이런 글이 새겨져 있습니다. “지금의 성문으로는 이걸 막을 수 없다. 너무 강하다. 대체 무엇일까.” 옆에 희미하게 그려진 괴어의 등에는 줄무늬가 있습니다. 일행이 손을 멈춥니다. “이거…… 몽환의 섬에서 본 것 같은데요.”','흰 뿔이 남아 있으면 두 번째 돌진입니다. 꼬리가 수면을 친 뒤 줄을 감으세요. 백각은 보스 랜딩 시 반드시 획득합니다.', ['whiteHorn','sapphireGem','whaleEye','rodScroll']],
  dreamIsland:['무지개 폭포 아래의 심해','무지개 나무 사이로 일곱 빛깔의 폭포가 흘러내립니다. 폭포를 마주 보고 채비를 내리자, 빛이 닿지 않는 뱃전 아래에서 길게 이어진 청백색 등지느러미가 돌아눕습니다. 일행이 성문에서 베낀 그림을 폅니다. “여기 봐요. 줄무늬가 똑같아요.”','몽환섬지기를 포함한 모든 해왕류가 챔피언으로 등장합니다. 이곳에서는 아이템 드롭 확률이 2배입니다. 이곳의 모든 어종에서 보석 5종과 몽환의 섬 전용 장비인 심해의낚시대와 무지개 릴을 발견할 수 있습니다. 섬의 무지개 나무로 만든 무지개 지그도 이곳에서 발견됩니다. 몽환섬지기에게서 송곳니 또는 비늘을 발견할 수 있습니다.', ['keeperFang','keeperScale','deepSeaRod','rainbowReel','rainbowJig']]
 };
 const spot=document.getElementById('location'),book=document.createElement('dialog');
 book.id='voyageLog';book.setAttribute('aria-labelledby','voyageTitle');
 book.innerHTML='<form method="dialog"><button autofocus>닫기</button></form><label>항해일지 <select></select></label><h2 id="voyageTitle"></h2><img class="logScene" alt=""><p class="entry"></p><p class="pencil"></p><div class="keepsakes"></div><details><summary>공통 낚시 조작</summary><p>입질에 맞춰 챔질하세요. 릴링으로 거리를 줄이고, 돌진할 때는 드랙을 풀어 장력을 낮추세요. 조작을 놓으면 버티기에 들어갑니다. 장력이 100%에 닿으면 줄이 끊어집니다. 장비 내구도는 동아Inc.에서 수리할 수 있습니다.</p></details>';
 const style=document.createElement('style');
 style.textContent='#voyageLog{width:min(94vw,560px);max-height:88dvh;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;background:linear-gradient(95deg,#dbc39b,#fff2d3 7%,#f4e4bd 96%,#d2b286);color:#3a2a20;border:4px double #9b784d;border-radius:7px;padding:clamp(16px,4vw,28px);font:16px/1.75 Georgia,serif;text-align:left}#voyageLog::backdrop{background:#121519bb}#voyageLog form{float:right}#voyageLog button,#voyageLog select{font:inherit;padding:5px 9px;height:auto;color:#372c25;background:#f3dfb7;border:1px solid #987448;border-radius:5px;box-shadow:none}#voyageLog h2{clear:both;margin:.6em 0}#voyageLog .logScene{display:block;width:100%;border-radius:4px}#voyageLog .pencil{color:#63533f;border-left:2px solid #917856;padding-left:12px}#voyageLog .keepsakes img{width:48px;height:48px;object-fit:contain;vertical-align:middle}';
 document.head.append(style);document.body.append(book);
 const select=book.querySelector('select');
 for(const opt of spot.options)if(pages[opt.value])select.add(new Option(opt.textContent,opt.value));
 function render(){
  const key=select.value,[title,story,hint,items=[]]=pages[key];
  book.querySelector('h2').textContent=title;book.querySelector('.entry').textContent=story;book.querySelector('.pencil').textContent=hint;
  const art=book.querySelector('.logScene');art.src=key==='dreamIsland'?'rpg/scene-hd/dreamIsland.webp':'rpg/gate/journal'+Object.keys(pages).indexOf(key)+'.webp';art.alt=title+' 삽화';
  const keepsakes=book.querySelector('.keepsakes');keepsakes.replaceChildren();
  for(const id of items)if(BABA.hero()?.bag?.[id]>0){
   const img=new Image();img.src=BABA.shopImage(id);img.alt='';keepsakes.append(img,document.createTextNode(RPG.goods[id].name+' '));
  }
 }
 select.onchange=render;
 document.getElementById('openLogbook').onclick=()=>{select.value=spot.value;render();book.showModal();book.scrollTop=0};
})();
