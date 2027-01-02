(()=>{
 const pages={
  fishing: {
   title: "반쪽짜리 서적",
   story: [
    "낚시 영웅 크리스토퍼를 따라 마을 낚시터에 간 날, 나는 처음으로 낚싯대를 잡았다. 그가 매듭을 묶을 때마다 금반지에 새겨진 푸른 나침반이 반짝였다. 내가 그걸 빤히 보고 있자 크리스토퍼가 웃으며 물었다. “내 반지에 입질이 오겠니?” 돌아보니 빨간 찌가 벌써 물속에 쏙 잠겨 있었다.",
    "그날 놓친 한 마리가 자꾸 생각나 이튿날엔 내가 먼저 낚시터에 나갔다. 며칠 뒤엔 친구들도 하나둘 따라나섰다.",
    "어느 날, 우리가 나란히 앉아 찌를 보고 있는데 갈대 사이로 책 한 권이 떠밀려 왔다. 뜰채로 건져 돌 위에 펼쳐 보니, 어른들 이야기 속에나 나오던 고대 왕국의 기록이었다. 책에는 우리 마을에서 본 적도 없는 정교한 기계들의 그림과 작동 원리가 적혀 있었다.",
    "장을 넘기던 손이 멈췄다. 젖어서 붙은 줄 알았던 책은 중간부터 통째로 뜯겨 있었다. “뒤쪽도 바다 어딘가에 있지 않을까?” 우리는 썰물이 되면 갯바위를 뒤져 보기로 했다."
   ],
   hint: "방울이 울리면 챔질할 때입니다. 크리스토퍼의 반지는 이곳부터 발견할 수 있어요. 28번 빈 나스르의 부탁에서는 보물이 나오지 않습니다.",
   items: ["christopherRing"]
  },
  rocks: {
   title: "갯바위에서 만난 노인",
   story: [
    "썰물이 물러간 뒤 친구들과 갯바위 틈을 하나씩 살폈다. 파도에 떠밀린 통나무와 해진 밧줄은 많았지만 책장은 한 장도 없었다. 바위에 앉아 젖은 신발을 털고 있는데 지나가던 노인이 내 손에 들린 책을 보셨다.",
    "“그렇게 오래된 물건이라면 깊은 바다에서 낚싯줄에 걸려 올라오기도 한단다.” 우리는 신발 끈을 도로 매고 항구로 달려갔다. 심해로 나가는 배부터 찾아야 했다."
   ],
   hint: "돌진할 때 드랙을 풀어 줄과 낚싯대를 지키세요."
  },
  deep: {
   title: "깊은 바다에서 빈손으로",
   story: [
    "선장님이 배를 세워 주신 곳에서 줄을 내렸다. 마을에서 쓰던 길이만큼 풀고도 낚싯줄은 한참이나 더 내려갔다. 하루 종일 건져 올린 것들을 살펴봤지만 책은 없었다.",
    "돌아오는 길에 선장님이 물으셨다. “처음에 그 책이 물 위에 떠 있었다고? 그럼 풍차 마을 앞바다도 살펴보렴. 이 근방 물살이 떠다니는 물건을 그리로 자주 밀어 주거든.”"
   ],
   hint: "물고기가 쉬는 사이 줄을 감아 거리를 좁히세요."
  },
  windmill: {
   title: "지도에 없는 섬",
   story: [
    "풍차가 보이는 앞바다에서 우리는 물 위에 뜬 종이 한 장을 건졌다. 귀퉁이부터 조심스레 펴 보니, 우리가 찾던 책장이 아니라 지도였다. 친구 하나가 마을 항구 앞에 그려진 조그만 섬을 가리켰다. “여기 원래 섬이 있었나?”",
    "항구에 걸린 지도와 포개 보았다. 해안선도 여울의 위치도 맞았는데 그 섬 하나만 달랐다. 다음 날 우리는 그 자리를 향해 배를 저었다."
   ],
   hint: "짧은 휴식에 파워후킹을 맞혀 보세요."
  },
  mystery: {
   title: "미스터리 섬의 두 번째 지도",
   story: [
    "지도에 찍힌 자리에 정말 섬이 있었다. 배를 대고 낚싯줄을 내리자 입질은 금방 왔지만, 물고기 이름을 맞히는 데는 아무도 성공하지 못했다. 마을에서 보던 모양을 한 녀석이 하나도 없었다.",
    "이 섬에서 우리는 또 다른 지도를 찾았다. 이번에는 반쪽짜리 책에서 읽었던 고대 왕국의 위치가 표시되어 있었다. 바다 건너편이었다. 마을로 돌아와 마침 그 방향으로 떠나는 배를 수소문했다. 우리는 지도를 들고 선장님을 찾아가 함께 데려가 달라고 부탁했다."
   ],
   hint: "챔질 뒤 200미터에서 시작합니다. 남은 거리를 살펴보세요."
  },
  scylla: {
   title: "해협 끝의 급류",
   story: [
    "선장님이 택한 항로는 스킬라의 해협을 통과했다. 양옆 절벽이 바짝 붙은 협곡에서 파도가 갑판까지 들이쳤다. 마침내 절벽이 멀어지자 친구가 주먹을 번쩍 들었다. “빠져나왔다!”",
    "그 말이 끝나기도 전에 뱃머리가 옆으로 홱 돌았다. 선장님이 키를 꺾어도 배는 급류에 떠밀려 갔다. 물살이 잦아든 뒤 친구가 지도를 펴 들었다. 이번에는 선장님조차 우리가 어디 있는지 짚어 내지 못하셨다."
   ],
   hint: "두 보스에게서 서로 다른 보물을 발견할 수 있습니다.",
   items: ["ruby","staffUpper","staffLower"]
  },
  kingdom: {
   title: "가라앉은 지붕들",
   story: [
    "배 밑에 바위가 있다며 친구가 몸을 숙였다. 나도 들여다보았다. 바위에는 지붕 기와가 얹혀 있었고, 그 아래로는 창문과 골목이 물속에 고스란히 남아 있었다. “여기가 그 고대 왕국일까?” 아는 사람은 없었다.",
    "고개를 들었을 때 저 멀리서 불빛 하나가 보였다. 사람을 만나면 이곳이 어디인지 물어볼 수 있을 것이다. 선장님은 빛을 놓치지 않도록 뱃머리를 천천히 돌리셨다."
   ],
   hint: "보스의 종소리를 들으면 드랙을 준비하세요.",
   items: ["secretScroll","bladeNecklace","ancientRoyalCrown"]
  },
  egghead: {
   title: "대답할 수 없는 로봇",
   story: [
    "불을 밝혀 둔 섬에 사람은 한 명도 없었다. 부두에서 우리를 맞은 일꾼들은 모두 로봇이었고, 물고기의 벌어진 아가미 안으로도 작은 톱니가 돌고 있었다. 섬 한가운데 달걀 모양 건물이 서 있었다. 입구에 걸린 황동 표지판에는 ‘로봇섬’이라고 쓰여 있었다.",
    "고대 왕국을 아느냐고 묻자 안내 로봇이 고개를 저었다. “저는 말씀드릴 수 없습니다. 동쪽 바다에 고대의 등대가 있습니다. 그곳의 등대지기라면 알지도 모릅니다.” 우리는 여기까지 데려다주신 선장님과 작별했다. 로봇이 만들어 준 배를 타고 동쪽으로 떠나는 우리에게 선장님은 부두 끝에서 오래도록 손을 흔들어 주셨다."
   ],
   hint: "로봇섬에서 부품을 모아 동아Inc.에서 전동 세트를 조립하세요. 이곳부터 흑기사 장비도 발견할 수 있습니다.",
   items: ["blackKnightRod","blackKnightReel"]
  },
  lighthouse: {
   title: "새벽빛에 드러난 글귀",
   story: [
    "등대섬에서는 밤마다 사람이 사라졌다. 우리가 왕국의 행방을 물으러 온 바로 그 등대지기가 밤이 되면 사람들을 잡아먹고 있었다. 마침내 녀석을 낚아 올렸을 때는 친구의 젖은 얼굴을 알아볼 만큼 날이 밝아 있었다.",
    "해가 비스듬히 들자 등대 벽에 새겨진 글이 보였다. “등대가 가리키는 곳에 영광이 있을 것이다.” 고개를 돌려 보니 아직 등불이 꺼지지 않았다. 우리는 남은 빛이 향하는 쪽으로 배를 몰았다."
   ],
   hint: "보스가 발밑에 다가왔어도 마지막 돌진을 경계하세요.",
   items: ["afterglowRod"]
  },
  sunkenGate: {
   title: "성문 가장자리의 경고",
   story: [
    "등대 불빛 끝에서 바다에 잠긴 성문을 발견했다. 우리는 고대 왕국의 입구를 찾았다고 생각했다. 성문을 지키던 백각고래를 잡고 문의 가장자리를 살피자 글씨가 남아 있었다. “지금의 성문으로는 이걸 막을 수 없다. 너무 강하다. 대체 무엇인가.” 옆에는 등지느러미에 줄무늬가 난 괴어가 희미하게 새겨져 있었다.",
    "친구 하나가 어릴 때 할아버지에게 들은 이야기를 떠올렸다. “몽환의 섬에 저렇게 생긴 물고기가 산댔어. 해 질 무렵 노을 아래 생기는 물결을 따라가면 거기 닿을 수 있대.” 우리는 해가 기울 때까지 성문 곁에서 기다렸다."
   ],
   hint: "흰 뿔이 남아 있으면 두 번째 돌진입니다. 꼬리가 수면을 친 뒤 줄을 감으세요. 보스를 낚으면 백각을 얻습니다.",
   items: ["whiteHorn","sapphireGem","whaleEye","rodScroll"]
  },
  dreamIsland: {
   title: "몽환섬지기의 목걸이",
   story: [
    "노을 아래 물결을 따라가자 섬 가운데로 일곱 빛깔 폭포가 흐르고, 그 둘레에는 무지개 나무가 자라고 있었다. 성문에 그려진 괴어들이 폭포 앞 깊은 물속을 헤엄쳐 다녔다. 한 번 꼬리를 휘두를 때마다 배가 옆으로 밀렸다. 사투 끝에 몽환섬지기를 잡았을 때, 그 목에 걸린 목걸이가 눈에 들어왔다.",
    "새겨진 말은 ‘흑기사 플래툰’뿐이었다. 이 기사가 괴어를 이끌고 성문을 친 걸까? 우리는 몽환섬지기의 꼬리에 긴 줄을 감아 배에 연결하고 녀석을 풀어 주었다. 줄이 팽팽해지면서 배가 움직였다. 몽환섬지기는 짙은 안개 속으로 헤엄쳐 들어갔다."
   ],
   hint: "몽환섬지기를 포함한 모든 해왕류가 챔피언으로 등장합니다. 모든 어종에서 보석 5종과 몽환의 섬 전용 장비인 심해의낚시대와 무지개 릴을 발견할 수 있습니다. 섬의 무지개 나무로 만든 무지개 지그도 이곳에서 발견됩니다. 몽환섬지기에게서 송곳니 또는 비늘을 발견할 수 있습니다. 이곳에서 몽환섬지기를 처음 잡으면 흑해로 가는 길이 열립니다.",
   items: ["keeperFang","keeperScale","deepSeaRod","rainbowReel","rainbowJig"]
  },
  blackRoad: {
   title: "흑해로 가는 길",
   story: [
    "흑해로 가는 길이 이렇게 고될 줄은 몰랐다. 몽환섬지기가 끄는 배를 뒤쫓던 무언가가 갑자기 뱃전을 들이받았다. 간신히 낚아 올리고 보니 우리 마을에서도 보던 물고기였다. 다만 친구 셋이 달라붙어야 겨우 들 수 있을 만큼 컸다.",
    "뜰채를 내려놓기도 전에 더 큰 놈이 배 밑을 파고들었다. 그날 밤엔 정체를 알 수 없는 괴생명체들이 안개 속에서 번갈아 배를 덮쳤다. 우리는 교대로 물을 퍼내고 찢어진 돛을 기웠다. 날이 밝을 무렵, 몽환섬지기에게 묶어 둔 줄이 툭 느슨해졌다. 잔잔해진 검은 물 위로 말발굽 소리가 들렸다."
   ],
   hint: "몽환의 섬에서 몽환섬지기를 한 번 잡으면 같은 계정의 Lv.85 이상 캐릭터로 낚시할 수 있습니다. 한 번의 출조에서 두 번 싸웁니다. 먼저 대어 40종 중 한 마리를 낚으면, 보스 12종 중 하나에 도전할 수 있습니다. 두 전투 모두 챔피언급 이상이며 메가급과 울트라급 출현은 전투마다 따로 판정합니다. 보물의 종류는 각 어종의 원래 서식지에 따라 달라집니다.",
   art: "rpg/black/blackRoad.webp"
  },
  blackSea: {
   title: "흑기사 플래툰의 증언",
   story: [
    "몽환섬지기가 우리를 이끈 곳은 심연의 흑해였다. 물고기들이 뱃전 가까이 지나갈 때마다 검은 갑옷이 철컥거렸다. 뱃머리마저 가린 안개 속에 기사의 윤곽과 붉은 두 눈만 떠올랐다.",
    "낚싯줄을 휘감고 솟구친 건 검은 해마였다. 군마처럼 등에 안장을 얹고 양옆에 은빛 등자를 매달고 있었다. 우리가 해마를 배 옆까지 끌어오자 친구가 외쳤다. “플래툰!” 안개 속에서 목소리가 울렸다. “내 이름을 어찌 알았느냐?” 친구가 목걸이를 들어 보이자 흑기사 플래툰은 고대 왕국의 마지막 날에 대해 입을 열었다.",
    "왕국의 기술이 신들마저 위협할 만큼 발전하자 신들은 왕국을 멸망시키기로 했다. 바다의 신 포세이돈이 바다 생물들을 이끌고 왕국을 친 것은 그 때문이었다. 반인반신인 플래툰은 그날 왕국 사람 몇 명을 구해 한 섬으로 피신시켰다고 했다. “그 섬으로 가 봐라. 내가 길을 알려 주마.”"
   ],
   hint: "보스 검은 해마는 언제나 메가급으로 등장합니다. 검은 갑옷을 두른 45종은 모두 대어 이상이며, 이곳의 물고기는 보스를 포함해 체력이 20% 높습니다. 사라진 흑기사의 로드와 릴을 함께 장착하면 이곳에서 후킹·릴링·최대 체력이 30% 오릅니다. 검은 해마를 낚으면 수호반지와 허리벨트를 얻을 수 있습니다. 반지의 파워후킹 MAX 확률 증가량과 벨트의 스턴 시간은 획득할 때 정해집니다.",
   art: "rpg/black/blackSea.webp",
   relics: ["guardianRing","knightBelt"]
  },
  descendantsSea: {
   title: "후손들의 섬, 작은 흙성의 연구소",
   story: [
    "안개를 벗어나자 바람에 익은 과일 냄새가 묻어 왔다. 언덕에는 볕에 말린 흙으로 쌓은 작은 성들이 옹기종기 모여 있었다. 부두에 걸터앉은 아이가 물속을 가리키며 물고기 이름을 하나씩 불러 주었다. 이 바다에 사는 백 가지를 다 안다며 제법 어깨를 으쓱했다.",
    "우리를 마중 나온 과학자는 내 손에 들린 반쪽짜리 책을 보자 연구소로 달려갔다. 잠시 뒤 그녀가 가져온 낡은 도면을 책에 대 보니, 찢어진 자리를 사이에 두고 톱니바퀴 한 쌍이 꼭 맞물렸다. “이걸 어디서 찾았어요?” 우리는 처음 책을 건진 날부터 흑기사 플래툰을 만난 밤까지 이야기를 들려주었다.",
    "고대 왕국의 후손들은 이 섬에 숨어 대대로 왕국의 기술을 이어 왔다고 했다. 과학자는 섬 앞바다에서 건진 트라니륨을 손바닥에 올려 보이더니, 그 돌로 완성한 로드와 릴을 우리에게 건넸다. 릴을 한 바퀴 돌리자 방금 본 톱니바퀴가 소리 없이 맞물려 돌아갔다.",
    "해 질 무렵 그녀가 바다 지도를 펼쳤다. 한참 동안 고민하던 손끝이 조그만 소용돌이 하나에 멎었다. “여기서부터는 우리도 가 보지 못했어요.” 지도 한쪽에 포세이돈의 이름이 적혀 있었다."
   ],
   hint: "보스 없이 100종이 살아갑니다. 이곳에서 보석을 발견하면 보석 5종과 트라니륨 중 무작위로 총 2~3개를 받습니다. 트라니륨은 이 섬에서 낚시로만 얻을 수 있고 상점에서 사고팔 수 없습니다. Lv.95부터 낚시 대기 화면의 과학자를 누르면 연구소에 들어갑니다."
  },
  darkSea: {
   title: "암흑의 공포, 해가 뜰 때까지",
   story: [
    "포세이돈을 찾아 후손들의 섬을 떠난 지 며칠이나 됐을까. 항해일지에 날짜를 적으려다 그만두었다. 도무지 기억이 나지 않았다. 그날 밤은 돛자락 스치는 소리조차 들리지 않을 만큼 고요했다.",
    "사각, 사각. 등 뒤에서 나는 소리에 잠이 깼다. 선실 바닥에 귀를 대 보니 배 밑에서 무언가 쉴 새 없이 움직이고 있었다. 소리가 뱃머리에서 선미까지 달려가더니, 쿵! 배가 통째로 들썩였다.",
    "친구들이 하나둘 잠에서 깨 갑판으로 뛰어나왔다. 보름달이 비친 바다를 내려다보고서야 그 소리의 정체를 알았다. 달빛을 받아 번뜩이는 작은 이빨들. 셀 수도 없이 많은 물고기 떼가 사방에서 우리 배를 향해 돌진하고 있었다.",
    "“이러다 배가 가라앉겠어!”",
    "우리는 저마다 낚싯대를 집어 들었다. 한 마리를 끌어올리면 바늘을 빼기도 전에 옆에서 또 릴이 비명을 질렀다. 손바닥이 다 까지도록 줄을 감고 또 감았다. 마지막 한 마리를 뜰채에 담을 무렵에야 뱃전을 두드리던 소리가 잦아들었다.",
    "친구 녀석의 젖은 어깨 너머로 해가 떠오르고 있었다. 나는 밤새 펴 둔 항해일지를 가져와 날짜를 비워 둔 자리에 한 줄을 적었다.",
    "‘오늘 아침, 우리 배는 아직 떠 있다.’"
   ],
   hint: "Lv.97부터 소형 포식어 50종에 도전합니다. 2분 안에 6마리 이상 잡으세요. 평균 20초에 1마리꼴입니다. 첫 거리가 길고 돌진 0.4초 전에 예고가 뜹니다. "+(typeof DarkTrial!=='undefined'?"챔피언은 "+DarkTrial.championChance*100+"%, 메가급은 "+DarkTrial.megaChance*100+"%, 울트라급은 "+DarkTrial.ultraChance*100+"% 확률로 등장합니다. ":"")+"돌진력이 1.5배이므로 돌진 예고가 뜨면 드랙을 누르고, 멈추면 릴을 감으세요. 성공하면 잡은 물고기 중 경험치가 가장 높은 한 마리만 인정합니다. 일반은 1점, 챔피언은 2점, 메가급은 5점, 울트라급은 10점입니다. 잊혀진 낚시도서를 착용하면 출조 성공 시 1마리만 누적됩니다. 일반 낚시와 합산해 5마리마다 추가 경험치를 받습니다. 5마리 이하이거나 중도 포기하면 보상이 없습니다. 6~7마리는 달빛 비늘 1개, 8~11마리는 2개, 12마리 이상은 3개를 받습니다. 보관함의 지그 탭에서 비늘 30개를 보름달의 지그로 교환할 수 있습니다. 성공하면 월식의 반지, 포식자의 목걸이, 보름달의 지그도 얻을 수 있습니다.",
   items: ["moonScale","eclipseRing","predatorNecklace","fullMoonJig"]
  },
  poseidonSea: {
   title: "포세이돈과의 조우",
   story: [
    "후손들이 지도에 짚어 준 소용돌이 한가운데로 배를 몰았다. 파도가 물러날 때마다 바다 밑으로 돌계단이 한 단씩 더 보였다. 계단 끝에는 돛대보다 높은 신전의 문이 열려 있었다.",
    "“저 안에 등불이 두 개나 켜져 있네.” 친구가 손가락으로 문 안쪽을 가리켰다. 그때 붉은 불빛 두 개가 동시에 깜빡였다. 우리를 지켜보는 눈이었다.",
    "친구가 내 낚싯줄의 매듭을 한 번 당겨 봤다. 마을 낚시터에서 젖은 책을 건지던 날에도 녀석은 꼭 그렇게 해 줬다. 이윽고 뱃전 아래로 백옥을 깎아 놓은 듯한 물고기들이 몰려들었다. 첫 입질에 낚싯대가 활처럼 휘었다.",
    "세 번째 물고기가 뜰채에 담기자 신전 안의 두 눈이 사라졌다. 뱃전 바로 앞에서 황금빛 삼지창이 물살을 가르며 솟아올랐다. 고개를 한껏 젖히고서야 다시 그 두 눈이 보였다.",
    "마침내 우리는 바다의 신 포세이돈과 마주했다."
   ],
   hint: "Lv.99부터 도전할 수 있습니다. 백옥빛 어종 60종은 모두 챔피언 이상이며, 힘차게 오래 돌진합니다. 돌진이 끝날 때까지 드랙으로 장력을 조절하세요. 서로 다른 세 마리와 연달아 싸우는 동안 내 체력과 상태가 이어집니다. 첫 번째부터 세 번째까지 한 마리씩 낚을 때마다 포세이돈의 장비를 얻을 기회가 있습니다."
  },
  ghostIsland: {
   title: "유령섬, 난파선의 종소리",
   art: "rpg/ghost/island-wide.webp",
   story: [
    "포세이돈이 삼지창으로 밀어낸 물살에 우리 배가 휩쓸렸다. 정신을 차리고 보니 사방이 안개였다. 별을 짚어 보던 친구가 고개를 저었다. 우리가 어디까지 떠밀려 왔는지 아무도 알 수 없었다.",
    "뎅, 뎅. 안개 속에서 종이 울렸다. 소리를 따라 노를 젓다 보니 어느새 낯선 섬 앞이었다. 가느다란 초승달 아래 난파선 한 척이 옆으로 기울어 반쯤 물에 잠겨 있었다.",
    "“저 배에 아직 누가 있나 봐.”",
    "선실 창으로 불빛이 하나씩 지나갔다. 난간에 기대 손을 흔들려는데 릴에서 줄이 미친 듯이 풀려 나갔다. 간신히 수면까지 끌어올린 건 조금 전 뱃전에서 본 물고기와 꼭 닮은 녀석이었다. 다만 갈비뼈 사이로 달빛이 훤히 비쳤다.",
    "다시 종이 울렸다. 이번엔 우리 발밑에서. 난파선의 종은 이미 물속 깊이 가라앉아 있었다.",
    "“선원들 다 왔나?”",
    "물에 잠긴 갑판 위로 낡은 모자를 쓴 해적선장이 모습을 드러냈다. 그의 목에 걸린 구슬 안에서 아까 그 불빛들이 빙글빙글 돌고 있었다."
   ],
   hint: "Lv.100부터 낚시할 수 있습니다. 보스를 제외하면 일반어와 유령어가 각각 50% 확률로 나타납니다. 두 무리 모두 40종이며 유령어의 돌진력은 같은 어종의 3배입니다. 메가급은 "+(RPG.ghostMegaChance*100)+"%, 울트라급은 "+(RPG.ghostUltraChance*100)+"%로 각각 평소의 5배입니다. 보스 해적선장은 항상 메가급입니다. 유령어는 상점에 팔 수 없습니다. 한 마리마다 보석주머니가 바로 열려 다이아·에메랄드·루비·텅스텐·사파이어 중 무작위로 3개를 받습니다. 같은 보석이 여러 개 나올 수 있습니다. 뼈 무게는 잡은 무게의 20%이며 1kg당 1코인을 받습니다. 1kg 미만은 버립니다."
  },
  crystalGate: {
   title: "크리스탈성 입구, 바다가 멈춘 아침",
   story: [
    "유령섬을 떠난 지 며칠째. 항해일지에 날짜만 적고 목적지는 오늘도 비워 두었다. 우리 배가 어디로 가고 있는지 아는 사람이 아무도 없었다.",
    "아침부터 바람이 좋았다. 돛은 터질 듯 부풀었는데, 아까 뱃머리에서 떨어뜨린 귤 껍질이 아직도 바로 그 자리에 둥둥 떠 있었다.",
    "“이상하다. 배가 한 뼘도 안 나가.”",
    "뱃전에 몸을 기울여 손을 뻗었다. 손끝이 차갑고 매끈한 무언가에 닿았다. 그때 구름 사이로 해가 나왔다. 눈앞에서 시작된 한 줄기 빛이 수평선 양 끝까지 번쩍이며 달려갔다. 바다를 통째로 가로막은 투명한 크리스탈 성벽이었다.",
    "벽을 따라 노를 저으니 두 탑 사이에 배 한 척이 넉넉히 지날 만한 아치가 보였다. 드디어 입구다! 그런데 안쪽 바다가 훤히 보이는 그 문도 한가운데가 빈틈없이 맞물려 있었다.",
    "문 아래를 들여다보던 친구가 다급하게 내 어깨를 쳤다. 햇살이 비늘에 닿을 때만 모습이 드러나는 물고기들. 그 아래로 거대한 고래가 몸을 돌리자 성문의 두 빗장이 덜컥 울렸다.",
    "“들었지? 저 녀석이 움직일 때마다 문이 흔들려.”",
    "우리는 닫힌 성문 앞에 닻을 내렸다. 지그가 물속으로 사라지자마자 낚싯대 끝이 뱃전 아래로 곤두박질쳤다. 두 손으로 로드를 움켜쥐었다. 첫 파이팅이 시작됐다."
   ],
   hint: "Lv.105부터 낚시할 수 있습니다. 투명한 어종 60종은 모두 챔피언 이상입니다. 상대가 카운터로 내 스턴을 반사하면 같은 시간 동안 조작할 수 없고, 즉사를 반사하면 미션에 실패합니다. 유리 고래가 수면에서 반짝이면 3초 동안 시야가 어두워집니다. 이때도 릴과 드랙은 작동합니다."
  },
  crystalCastle: {
   title: "크리스탈성 정문, 물속으로 뛰어든 기사들",
   story: [
    "유리 고래가 열어 준 문을 통과하자 햇살이 돛 위로 일곱 빛깔로 흩어졌다. 벽도 첨탑도 온통 수정으로 지은 성이었다. 성벽 아래, 우리 배가 돛을 내리지 않고도 통과할 만큼 큰 문이 보였다.",
    "정문 왼쪽에는 라울, 오른쪽에는 뮤즈. 두 기사는 물결이 무릎까지 차올라도 꼼짝하지 않았다. 그들 발치로 길고 뾰족한 뿔들이 줄지어 지나갔다.",
    "“저것 봐. 고래 뱃속으로 우리 배 그림자가 비쳐!”",
    "투명한 고래를 처음 끌어 올리자 수정이 부딪히는 듯한 맑은 소리가 울렸다. 그 소리에 두 기사가 동시에 고개를 돌렸다.",
    "다음 출조 때부터는 문지기들의 눈치를 살피게 됐다. 두 자리 중 한 곳이 비면, 물속에서 우리를 기다리는 건 고래만이 아닐 테니까."
   ],
   hint: "Lv.105 포인트에서 유리 고래를 낚아 성문을 열면 Lv.111부터 정문에서 낚시할 수 있습니다. 투명한 뿔고래 30종은 모두 챔피언 이상입니다. 한 마리라도 잡으면 이후 출조에서 문지기를 만날 수 있습니다. 뿔고래와 두 문지기 모두 내 스턴·즉사를 카운터로 반사할 수 있습니다."
  },
  kuwaIsland: {
   title: "쿠와섬의 비밀, 이장님의 새총",art:'rpg/kuwa/island.webp',
   story: [
    "극해를 빠져나온 지 얼마나 지났을까. 돛보다 몇 배는 높은 나무들이 노란 열매를 매단 채 바다를 굽어보고 있었다. 섬에 닿기도 전에 꽃잎이 갑판으로 날아들었다.",
    "배를 세우고 한참을 기다렸지만 입질 한 번 없었다. 바로 옆 선착장에서는 마을 사람들이 줄을 올릴 때마다 무지갯빛 물고기가 펄떡였다.",
    "뭍에 내려 비결을 물었더니 이장님이 손바닥을 펼쳤다. 작고 노란 지그가 놓여 있었다.",
    "“쿠와 씨앗으로 만든 거라네. 저 나무 꼭대기까지 올라갈 수 있는 건 빨강쿠와새뿐이지.”",
    "나뭇가지가 흔들리더니 작은 새 한 마리가 열매를 물고 날아올랐다. 이장님이 새총을 건네며 한 걸음 물러섰다.",
    "“꼭 열매를 문 녀석만 겨냥하게. 빈 부리인 녀석을 건드리면 온 무리가 달려들거든!”"
   ],
   hint: "Lv.130부터 새총 도전과 선착장 낚시를 즐길 수 있습니다. 출조권 1장으로 30초 안에 열매를 문 새 5마리를 맞히면 쿠와 열매 5개를 얻습니다. 이장님에게 열매 5개를 주면 쿠와 지그 2개로 교환할 수 있고, 100개를 모으면 쿠와새 팬던트를 만들 수 있습니다. 선착장에서는 출조권을 쓰지 않고 낚시할 때마다 쿠와 지그 1개를 씁니다. 낚시 보물인 ‘쿠와섬의 지그’는 지그 칸에 장착하는 강화 불가 영구 지그입니다.",
   items:['kuwaPendant','kuwaTreasure']
  },
  oceanLight: {
   title: "대양을 가르는 빛",art:'rpg/ocean/cover.webp',
   story: [
    "쿠와섬을 떠난 지 며칠째인지, 돛대에 걸린 북극성만이 우리가 가는 길을 알고 있었다.",
    "“선장님, 바다 한가운데에 길이 나 있어요!”",
    "동이 트기 직전이었다. 은빛 길 하나가 저 멀리 수평선에서 뱃머리까지 곧게 뻗어 있었다. 그런데 그 길이 통째로 오른쪽으로 휘었다.",
    "뱃전 바로 옆에서 내 키보다 큰 참치가 솟구쳤다. 뒤이어 새치가 돛처럼 커다란 등지느러미를 활짝 폈다. 수만 마리가 일제히 몸을 돌릴 때마다 비늘에 새벽빛이 부서졌다.",
    "“돛을 내려! 저 무리가 지나가기 전에 한 마리라도 더 낚아 보자고!”"
   ],
   hint: "Lv.140부터 출조권 1장으로 90초간 도전합니다. 참치와 새치 40종 중 5마리 이상 낚으면 총무게를 기록하고 등급이 가장 높은 두 마리의 경험치를 얻습니다. 잊혀진 낚시도서를 착용하면 출조 성공 시 2마리만 누적됩니다. 일반 낚시와 합산해 5마리마다 추가 경험치를 받습니다. 30초와 60초에 빛의 물결이 8초 동안 일어납니다. 릴링과 회수량이 30% 늘고 물고기의 돌진도 20% 강해집니다.",
   items:['oceanCompass']
  },
  witchIsland: {
   title: "마녀의 섬, 세리의 초대",art:'rpg/witch/island.webp',
   story: [
    "참치 떼를 보낸 뒤로 바람이 뚝 끊겼다. 돛은 축 늘어지고, 파도 한 점 없는 바다에 뜬 우리 배는 해가 질 때까지 한 뼘도 나아가지 못했다.",
    "밤이 되자 물속에 노란 불빛이 하나둘 켜졌다. 고개를 들었다. 조금 전까지 텅 비어 있던 바다에 섬이 솟아 있었다. 불빛은 섬에 옹기종기 모여 있는 집들의 창문에서 새어 나온 것이었다.",
    "부두에 발을 딛자 빗자루를 탄 마녀들이 저녁 인사를 나누며 지붕 위를 날아갔다. 그중 가장 작은 마녀가 모자를 두 손으로 꼭 붙들고 우리 앞에 사뿐히 내려앉았다.",
    "“난 세리야! 저기 보라색 지붕이 우리 집이야. 차 마시면서 바다 얘기 좀 들려줄래?”",
    "크리스토퍼의 반지를 보느라 첫 입질을 놓친 이야기부터 빙하 사이로 솟구친 고래 이야기까지, 차를 세 잔이나 마시며 떠들었다. 세리가 찻잔 사이에 동그란 구슬을 꺼내 놓았다. 그 안에서 조그만 고래 한 마리가 꼬리를 쳤다.",
    {art:'rpg/witch/house.webp',alt:'벽난로 앞에서 웃으며 고래가 헤엄치는 구슬을 보여 주는 꼬마 마녀 세리와 곁에 앉은 검은 고양이'},
    "“이번엔 내가 신기한 걸 보여 줄게. 구슬에 손을 대고 눈을 감아 봐.”",
    "손끝에 차가운 물보라가 튀었다. 눈을 뜨니 한 손에 낚싯대가 들려 있었다. 저 멀리 빨간 찌가 쏙 잠겼다.",
    "“이번엔 놓치지 마!” 귓가에서 세리가 깔깔 웃었다."
   ],
   hint: "Lv.150부터 세리의 집에서 구슬에 손을 대면 지난 항해의 보스 19종 중 하나가 무작위로 등장합니다. 낚싯줄을 던질 때 출조권 1장을 씁니다. 메가급·울트라급 출현 확률은 각 보스의 원래 포인트와 같습니다. 보스를 낚으면 영혼의 정수를 얻고, "+RPG.witchFragmentChance*100+"% 확률로 마녀의 의류 조각 1개를 추가로 얻습니다.",
   items:['soulEssence','witchFragment','seriOrb','witchHat','witchCloak']
  },
  scientistIsland: {
   title: "과학자들의 섬, 바다 밑에서 들려온 박동",art:'rpg/scientist/island.webp',
   story: [
    "마녀의 섬을 떠난 이튿날, 망원경으로 부두를 살피던 친구가 소리쳤다. “저기 흰옷 입은 사람들이 손을 흔들어!” 우리도 신이 나서 손을 흔들었다. 조금 더 가까이 가서야 그들이 두 팔로 커다란 가윗자를 그리고 있다는 걸 알았다.",
    "“배를 돌려! 놈들이 돌아온다!”",
    "뱃전 바로 옆으로 상어 한 마리가 지나갔다. 꼬리가 둘이었다. 두 꼬리가 번갈아 물을 칠 때마다 등에서 검은 실밥이 쭉 당겨졌다.",
    "부두 끝에 선 박사가 우리 쪽으로 가죽 수첩을 던졌다. 첫 장엔 물고기 그림과 함께 ‘꼬리를 하나 더 달면 두 배로 빨라질까?’라는 글이 적혀 있었다. 그 아래엔 다른 필체로 짧게 한 줄. ‘수조 벽부터 두껍게 만들 걸 그랬어.’",
    "박사들은 서로 다른 물고기의 몸을 실로 꿰매 합성어를 만들었다고 했다. 수조를 깨고 달아난 실험체들이 앞바다를 차지한 뒤로는 배 한 척 띄우지 못했다며 우리에게 도움을 청했다.",
    "그때 발밑에서 쿵, 쿵, 갑판이 울렸다. 수첩 맨 앞에 접혀 있던 큰 종이를 펼쳤다. 향유고래의 몸에 메갈로돈의 턱과 등지느러미를 단 실험체. 가슴에 그려진 톱니바퀴 위로 붉은 잉크가 번져 있었다.",
    "‘No.000 포식왕 모비돈. 심장이 뛰기 시작하면 배를 묶은 밧줄부터 풀 것.’",
    "나는 서둘러 매듭을 풀었다. 친구는 벌써 낚싯대를 양손으로 움켜쥐고 있었다."
   ],
   hint: "Lv.160부터 낚시할 수 있습니다. 합성어 60종은 모두 메가급 이상입니다. 보스 포식왕 모비돈은 항상 울트라급이며, 낚으면 "+RPG.machineHeartChance*100+"% 확률로 기계 심장 1개를 얻습니다.",
   items:['machineHeart']
  },
  volcanoIsland: {
   title: "화산섬의 비밀, 비늘 너머의 두드림",art:'rpg/volcano/island.webp',
   story: [
    "과학자들의 섬이 수평선 너머로 사라질 무렵, 저 멀리 산꼭대기에서 불기둥이 치솟았다. 용암이 강처럼 굽이쳐 바다에 닿는 자리마다 하얀 김이 피어올랐다.",
    "김이 걷히자 푸른 귤밭과 빨래가 나부끼는 지붕들이 보였다. 부두의 아이 하나가 껍질을 벗긴 귤을 우리 배로 던져 주었다.",
    "귤 한 쪽이 물에 빠졌다. 연하게 붉은 물살 속에서 새빨간 물고기 한 마리가 냉큼 받아먹었다. 그 뒤를 쫓아온 녀석들도, 돌 틈에서 머리를 내민 곰치도 죄다 붉었다.",
    "“산이 깨어나고 뜨거운 물길이 생긴 뒤로 이 바다 물고기는 모두 저 빛깔이 됐지.” 가죽 앞치마를 두른 대장장이가 빈 허리띠를 툭 쳤다.",
    "“여기 늘 차고 다니던 망치가 있었는데 말이야. 어제 화산왕 이그니온을 낚으러 나갔다가 놈이 배를 뒤흔드는 바람에 바다에 떨어뜨렸다네. 망치를 건져 주면 이 섬의 흑요석으로 낚싯대를 벼려 주지.”",
    "똑, 똑. 한 박자 쉬고 다시 똑. 배 밑을 스쳐 가는 커다란 등에서 소리가 났다. 내가 뱃전을 똑같이 두드리자 붉은 비늘 한 장이 안쪽에서부터 들썩였다.",
    "“불의 요정이 우릴 부르는 거야!” 대장장이가 몸을 내밀었다. “이그니온이 제 뜻대로 불을 쓰려고 요정을 비늘 사이에 가둬 놨다네. 저렇게 비늘을 두드려 구해 달라고 하는 거야.”",
    "나는 물에 손을 담그고 한 번 더 뱃전을 두드렸다. “들었어. 우리가 꺼내 줄게.”"
   ],
   ending: [
    "화산왕 이그니온을 낚아 올리자 들썩이던 비늘이 툭 떨어졌다. 그 틈에서 풀려난 불의 요정이 밤하늘을 한 바퀴 돌더니 내 손등에 내려앉았다.",
    "“어디로 데려다줄까?” 요정이 우리 지도를 쫙 펼쳤다. “난 너희랑 여행하고 싶어. 여기, 얼음이 바다에 떠다닌다는 데도 가 보고 싶고!”",
    "그날 밤, 등불 유리에서 똑, 똑. 한 박자 쉬고 다시 똑. 불의 요정이 심지에 불을 붙이고 그 안에 깃들었다. “이 불은 내가 켜고 싶어서 켠 거야.”"
   ],
   hint: "Lv.175부터 낚시할 수 있습니다. 붉은 어종 60종은 메가급 이상이며 울트라급 화산왕 이그니온은 단독으로 나타납니다.",
   items:['smithHammer','obsidian','ignionScale']
  },
  tradeHarbor: {
   title: "거대 무역항, 고향으로 가는 길",art:'rpg/harbor/harbor.webp',
   story: [
    "해가 중천에 떴는데도 갑판이 어두웠다. 고개를 드니 옆을 지나는 범선 한 척이 해를 가리고 있었다. 그 배에 매달린 구명정이 우리 배만 했다.",
    "부두 끝까지 그런 범선이 줄지어 있었다. 한쪽에서는 계피 자루를 내리고 다른 쪽에서는 비단을 실었다. 어디서 온 배냐고 묻는 말에 대답하고 나니 문득 우리도 물어볼 게 생각났다.",
    "“혹시 저희 고향으로 가는 길을 아세요?”",
    "물동이를 들고 있던 선원이 우리 등 뒤를 가리켰다. 선장 모자를 쓴 키 큰 사내가 하얀 수염을 쓸어내렸다. 걷어붙인 소매 아래로 굵은 팔뚝의 근육이 꿈틀거렸다. 이 항구의 주인, 미스터 로빈슨이었다.",
    "“고향으로 가는 길이라. 나를 이기면 알려 주지!”",
    "선장이 손가락을 튕기자 선원 셋이 낚싯대를 들고 나왔다. 첫 번째 선원이 내 옆에 섰다. “먼저 한 마리 낚는 사람이 이기는 거야.” 두 번째 선원이 웃었다. “내 차례엔 메가급부터 쳐 주지.”",
    "세 번째 선원은 건너편 부두에서 내 쪽으로 낚싯줄을 던졌다. “우리 둘은 줄을 서로 묶자고. 먼저 물에 빠지는 쪽이 지는 거야!”",
    "“마지막은 나랑 한판이다.” 로빈슨이 허리띠를 단단히 조였다. “나도 저 친구랑 같은 방식으로 하겠네.”"
   ],
   ending: [
    "풍덩! 선장의 모자가 물 위에 동동 떴다. 부두가 쩌렁쩌렁 울리도록 선원들이 환호했다.",
    "“푸하하! 이거 제대로 당했구먼. 약속은 지켜야지.” 부두에 올라선 로빈슨이 수염에서 물을 짜내고는 선원에게 가죽 가방을 받아 왔다.",
    "선장이 지도 한 장을 바닥에 펼치고 황동 나침반을 내 손에 쥐여 주었다. 커다란 손가락이 지도의 바닷길을 따라 쭉 미끄러지다 작은 만 하나에 멈췄다.",
    "“아마 너희 고향은 이쪽일 거야. 이 나침반과 지도를 보면서 이쪽으로 쭉 가면 돼.”",
    "손가락을 떼자 작고 익숙한 해안선이 드러났다. 어릴 적 낚시를 하던 방파제가 저기였지. 우리는 한동안 아무 말 없이 지도를 들여다보았다."
   ],
   hint: "Lv.183부터 참가할 수 있습니다. 항구의 어종 20종은 모두 챔피언급 이상입니다. 출조 1회로 네 경기에서 모두 이겨야 조과와 보상을 받습니다.\n첫 번째 선원은 "+RPG.harborRaceSeconds[1]+"초, 두 번째 선원은 "+RPG.harborRaceSeconds[2]+"초에 낚기를 마칩니다. 1차전은 챔피언급 이상, 2차전은 메가급 이상 한 마리를 선원보다 먼저 낚으세요. 입질 대기 2초와 파이팅 준비 3초도 포함됩니다.\n3차전은 일반급 선원, 결승은 챔피언급 로빈슨과의 줄다리기입니다. 릴링·드랙·버티기·파워후킹을 사용해 상대를 먼저 바다에 빠뜨리세요.",
   items:['robinsonMap','robinsonCompass']
  },
  knightCanal: {
   title: "타락한 기사들의 쉼터, 수문 앞의 흥정",art:'rpg/canal/canal.webp',
   story: [
    "바닷길이 좁아지더니 회색 벽돌을 쌓아 올린 성 한가운데로 이어졌다. 저 아치 너머에 해협이 보였다. 수문만 열리면 곧장 건너갈 수 있을 텐데.",
    "왼쪽 둑에서는 투구를 벗어 미끼통으로 쓰는 기사가 낚싯줄을 드리우고 있었다. 건너편에서 방패를 베고 누웠던 사내가 우리를 보더니 검 한 자루만 달랑 찬 친구를 발로 툭툭 깨웠다.",
    "“구경거리 왔다!” 그 한마디에 양쪽 둑에서 기사들이 우르르 고개를 내밀었다.",
    "수문을 올리는 사슬을 누군가 장화로 밟았다. “내가 여기 책임자 조드다. 해협으로 나가려면 통행료 1억 코인을 내라.”",
    "“저희한테 그런 돈이 어디 있어요?”",
    "“하! 돈이 없다고? 그럼 못 지나가지.” 조드가 코웃음을 쳤다. 양쪽에서 휘파람과 야유가 쏟아졌다.",
    "그때 투구를 미끼통 삼던 기사의 낚싯대가 뚝 부러졌다. 돌계단 위로 철썩 물이 튀었다. 방금까지 떠들던 기사들이 일제히 다리를 끌어 올렸다.",
    "“잠깐. 너희 배에도 낚싯대가 있구나.” 조드가 물 밑을 가리켰다. “이 수로에 사는 거대 바다뱀을 잡아 줘. 그러면 내가 직접 수문을 열어 주지.”"
   ],
   ending: [
    "거대 바다뱀을 뱃전으로 끌어올리자 양쪽 둑에서 박수가 터졌다. 조드는 사슬에서 장화를 떼고 혼자 낑낑대며 손잡이를 돌려 수문을 올렸다.",
    "“해협까지 쭉 가면 돼. 그리고 자네, 그 가죽 조각 버리지 마.” 조드가 허리에 찬 송곳을 툭툭 두드리며 씩 웃었다. “벨트 하나 만들어 줄 테니.”"
   ],
   hint: "Lv.188부터 낚시할 수 있습니다. 수로의 어종 30종은 모두 메가급 이상입니다. 울트라급 거대 바다뱀은 단독으로 나타납니다. 기본 출현 확률은 3%입니다.",
   items:['serpentLeather']
  },
  nasrSea: {
   title:"빈 나스르의 부탁",art:'rpg/nasr/prince.webp',
   story:[
    "수문을 지나 한참을 항해한 끝에 작은 항구에 닿았다. 밧줄을 묶자마자 일행은 고기 굽는 냄새를 따라 부둣가 식당으로 달려갔다.",
    "우리 접시가 다 비도록 옆자리 사내는 숟가락 한 번 들지 않았다. 페르시아 옷소매 끝에 수놓은 금실이 손끝을 따라 자꾸만 떨렸다. “저기, 무슨 일 있으세요?”",
    "“난 동쪽 왕국의 왕자 빈 나스르라네. 이 항구를 오가며 여러 나라와 무역을 하지. 그런데 얼마 전부터 우리 항로에 정체 모를 괴물이 나타나 배를 침몰시키고 있어.”",
    "그가 해도 위에 손을 짚었다. 같은 곳에 작은 잉크 자국이 여럿 찍혀 있었다. “이게 다 돌아오지 못한 배일세. 선원도 승객도 너무 많이 잃었어. 더는 배를 띄울 수가 없네.”",
    "“현상금으로 2천만 코인을 걸었지만, 괴물을 잡으러 나간 사람들마저 소식이 끊겼어.”",
    "“그럼 저희가 가서 잡아 오면 될까요?” 그제야 사내가 고개를 들었다. “정말인가? 내 배를 내어 주지. 그 녀석을 잡아 오면 자네들에게 2천만 코인을 주겠네. 다들 꼭 돌아와야 하네.”",
    "빈 나스르의 무역선에 올라 청록빛 난간을 짚었다. 육지가 보이지 않자 바람이 돛을 찢을 듯 잡아당겼다. 그때 선체 아래에서 누군가 손바닥으로 널빤지를 쓸어내리는 소리가 났다."
   ],
   ending:[
    "자하크를 끌어올리자 오른쪽 갑판이 통째로 가려졌다. 뱃전에 달라붙은 흡반을 하나씩 떼어 내는 데만 해가 저물었다.",
    "항구에서 우리를 기다리던 빈 나스르는 먼저 배에서 내리는 사람 수부터 세었다. 마지막 한 명이 부두에 발을 디디자 그제야 활짝 웃었다."
   ],
   hint:"Lv.191부터 출조할 수 있습니다. 챔피언급 어종 50종과 울트라급 거대 문어 ‘심해의 폭군 자하크’가 나타납니다. 자하크의 기본 출현 확률은 3%이며 단독으로 걸립니다. 이곳에서는 아이템이 드롭되지 않습니다.",
   items:['nasrNecklace']
  },
  lostSouls: {
   title:'잃어버린 영혼',art:'rpg/souls/sky.webp',
   story:[
    '빈 나스르와 작별하고 다시 북극성을 따라 돛을 올렸다. 갑자기 짙은 안개가 내려앉았다. 뱃머리조차 보이지 않는데, 멀리서 바다가 하늘로 솟구치고 있었다.',
    '“토네이도다!” 누가 외쳤을 땐 이미 늦었다. 돛대가 부러지고 배가 기울었다. 물속으로 빨려 들어가기 직전, 등 뒤에서 날개가 활짝 펴졌다. 우리는 가라앉는 배를 뒤로하고 회오리를 타고 한없이 올라갔다.',
    '구름을 뚫고 나오자 눈이 부셨다. 태양 곁에서 누군가가 구름을 헤집고 있었다. 대천사 미카엘이었다.',
    '“사람이 여길 어떻게…… 아, 날개가 있군요.” 미카엘은 잠시 웃더니 다시 고개를 숙였다. “천사의 묵주를 이 아래에 떨어뜨렸어요. 아무리 찾아도 보이지 않네요.”',
    '구름 사이로 날개 달린 물고기가 꼬리를 흔들며 사라졌다. 그 모습을 본 우리는 동시에 낚싯대를 꺼냈다. “저희가 찾아 드릴게요.”'
   ],
   ending:[
    '묵주를 받아 든 미카엘이 두 손으로 우리 손을 감쌌다. “고마워요. 이번에는 제가 여러분을 집으로 보내 드릴게요. 집이 어디죠?”',
    '로빈슨이 준 지도를 펼치고 그 위에 나침반을 놓았다. 바늘이 북쪽을 가리키자 미카엘이 손가락으로 항로를 더듬었다. “여기, 풍차 옆 작은 낚시터가 보이네요. 눈을 감아 보세요.”'
   ],
   hint:'Lv.195부터 빈 나스르의 의뢰 보상을 받고 날개를 갖춘 캐릭터로 출조할 수 있습니다. 천사어·태양어·은하어·수정어·정령어·천공어 60종은 모두 날개 달린 울트라급입니다. 보스는 없습니다.',
   items:RPG.soulGear
  },
  homecoming: {
   title:'집으로',art:'rpg/scene-hd/fishing.webp',
   story:[
    '눈을 뜨니 낡은 부두가 발밑에 있었다. 손바닥에 닿는 난간의 나뭇결까지 기억났다. “얘들아!” 누군가 달려와 우리를 꼭 끌어안았다. 집을 떠난 지 꼬박 3년 만이었다.',
    '우리는 주머니에서 보석과 장신구를 하나씩 꺼내 놓았다. 검은 바다에서 번개를 맞은 이야기며 구름 위에서 낚시한 이야기를 들려주는 사이, 마당은 어느새 사람들로 가득 찼다.',
    '“그래서 지금은 얼마나 잘 낚는데? 어디 한번 보여 줘!” 저마다 자리를 잡겠다며 낚시터로 달려갔다. 여기서 그 많은 물고기를 어떻게 보여 줄까 망설이던 참이었다.',
    '“내가 너희를 도와줄게!” 머리 위에서 세리의 목소리가 들렸다. 수면에 보랏빛 마법진이 번지더니, 지난 3년 동안 만난 물고기들의 그림자가 하나둘씩 그 안을 가로질렀다.'
   ],
   hint:'Lv.199부터 미카엘에게 묵주를 돌려준 캐릭터로 출조할 수 있습니다. 모든 포인트의 어종과 보스가 등장합니다. 아이템과 도감 기록은 각 어종의 원래 포인트를 따르며 일회성 의뢰 보상은 다시 지급되지 않습니다.'
  },
  glacierRoad: {
   title: "빙하의 길, 북극성을 따라",
   story: [
    "밤새 돛대 끝에 북극성을 걸어 두고 달렸다. 새벽녘에야 키를 친구에게 넘겨주고 눈을 붙였다.",
    "뺨을 찌르는 한기에 눈을 떴다. 아침 햇살이 눈부셨다. 내 베개였던 밧줄에는 하얗게 서리가 내려 있었다.",
    "배 옆으로 푸른 벽 하나가 소리 없이 지나갔다. 뱃전에 기대어 고개를 한껏 젖혔다. 빙하였다. 그 너머에도, 또 그 너머에도 빙하가 떠다녔다.",
    "얼음 사이로 작은 배 세 척이 보였다. 배마다 이누이트 어부 두 명이 나란히 앉아 낚싯줄을 드리우고 있었다. 가까이 다가온 어부가 내 손을 가리켰다.",
    "“물고기가 걸리면 30초, 고래가 걸리면 1분 만에 손이 꽁꽁 얼지. 그래도 줄은 감을 수 있다네. 방한복을 다 갖춰 입지 않았다면 걸린 순간부터 3분 안에 끌어올리게.”"
   ],
   hint: "Lv.123부터 낚시할 수 있습니다. 파이팅이 시작될 때마다 결빙률은 0%로 초기화되고 시간은 새로 잽니다. 성에가 번지면서 로드 버티기, 릴링과 회수량, 후킹과 파워후킹 회수 거리, MAX 확률이 시간에 비례해 줄어듭니다. 일반 어종은 30초, 보스는 60초에 능력치가 최대 60% 감소합니다. 이후에도 능력치는 원래의 40%로 유지되며 모든 조작이 가능합니다. 일반 어종과 보스 모두 파이팅 시작 후 3분이 지나면 실패합니다. 설원 방한복 네 부위를 모두 착용하면 결빙과 시간 제한이 사라집니다.",
   items:['whaleLeather','whaleBaleen']
  },
 };
 const spot=document.getElementById('location');
 const book=document.createElement('dialog');
 book.id='voyageLog';
 book.setAttribute('aria-labelledby','voyageTitle');
 book.innerHTML=`
  <div class="logHeader">
   <label>항해일지<select aria-label="항해일지 장소"></select></label>
   <form method="dialog"><button autofocus>닫기</button></form>
  </div>
  <h2 id="voyageTitle"></h2>
  <details class="logLoot" hidden>
   <summary>드랍 아이템과 보상 <span></span></summary>
   <div class="lootBody"></div>
  </details>
  <img class="logScene" alt="">
  <div class="entry"></div>
  <p class="pencil"></p>
  <div class="keepsakes"></div>
  <details class="templeTreasures" hidden>
   <summary>백옥빛 물고기에게서 얻는 장비 3종</summary>
   <p>백옥빛 물고기를 낚으면 세 장비 중 최대 한 개를 얻을 수 있습니다.</p>
   <p><b>세 장비를 함께 착용하면 녹색 아우라가 나타납니다.</b><br>${RPG.poseidonBlessing}</p>
   <div class="gearList"></div>
  </details>
  <details class="captainTreasures" hidden>
   <summary>해적선장의 의상과 선원들의 목걸이</summary>
   <p>해적선장을 잡으면 전용 장비 네 종류 중 하나를 얻을 수 있습니다. 선장 전용 장비가 나오면 같은 랜딩에서 다른 장비는 나오지 않습니다.</p>
   <p>Lv.100부터 모자, 상의, 하의, 신발을 하나씩 착용할 수 있습니다. 선장의 모자와 자켓, 부츠를 모두 착용하면 파워후킹 MAX 확률이 추가로 50% 오르고 <b>붉은 오로라가 나타납니다.</b></p>
   <div class="gearList"></div>
  </details>
  <details class="crystalTreasures" hidden>
   <summary>유리 고래의 보물 · Lv.100 장신구</summary>
   <p>유리 고래를 낚으면 티아라와 브로치 중 하나를 얻을 수 있습니다.</p>
   <p>티아라의 카운터 무효 확률은 획득할 때 5~15% 중 하나로 정해지며 강화해도 유지됩니다. 브로치의 보물 발견 수치도 획득할 때 정해집니다.</p>
   <p>카운터 무효 확률은 착용한 장비의 수치를 모두 더해 최대 ${RPG.counterGuardCapPercent}%까지 적용됩니다. 카운터 무효가 발동하면 내 스턴·즉사와 상대의 반사가 함께 취소됩니다.</p>
   <div class="gearList"></div>
  </details>
  <details class="castleRewards" hidden>
   <summary>문지기 공략과 크리스탈 연구실</summary>
   <p>메가급 라울과 뮤즈 중 한 명이 먼저 물에 뛰어듭니다. 남은 체력이 20% 이하가 되거나 거리를 80% 이상 좁히면 동료를 부릅니다. 스턴이나 즉사에도 지원 요청은 막을 수 없습니다. 내 체력은 두 번째 대결까지 이어집니다.</p>
   <p>두 기사는 처음 돌진할 때 각각 무기를 한 번씩 던집니다. 라울은 검을, 뮤즈는 창을 던집니다. 무기가 부딪히면 화면에 3초 동안 금이 가고 그동안 최대 체력의 20%가 줄어듭니다. 릴과 드랙은 계속 조작할 수 있습니다.</p>
   <p>크리스탈성에서 두 기사를 모두 잡으면 라울의 수호 반지, 뮤즈의 공명 목걸이, <b>여왕의 거울</b> 중 한 번에 최대 한 개를 얻을 수 있습니다.</p>
   <p>여왕의 거울은 Lv.115부터 착용할 수 있습니다. 카운터 무효 확률 50% (고정) · 로드·릴 내구도 손실 30% 감소 (고정). 두 효과는 강화해도 그대로입니다.</p>
   <p>뿔고래 한 마리마다 수정 2개를 받고, 50% 확률로 1개를 더 받습니다. 수정 하나마다 백수정, 흑수정, 자수정, 장미수정이 같은 확률로 나옵니다. 같은 종류가 여러 개 나올 수도 있습니다. 쌍걸이로 두 마리를 낚으면 총 4~6개를 받습니다.</p>
   <p>문지기 둘을 잡은 뒤 대기 화면에서 여왕을 누르세요. 수정 네 종류와 100,000코인으로 로드 또는 릴을 제작할 수 있습니다.</p>
   <p>반지와 목걸이를 얻거나 로드와 릴을 만들면 장비마다 카운터 무효 확률이 5~15% 중 하나로 정해집니다. 등급이나 강화 단계에 따라 달라지지 않습니다.</p>
   <p>카운터 무효 확률은 착용 장비의 수치를 더합니다. 장비 5개가 각각 15%라면 합계는 75%입니다. 여왕의 거울을 더하면 합계는 125%지만 상한인 ${RPG.counterGuardCapPercent}%만 적용됩니다.</p>
   <p>카운터 무효가 발동하면 내 스턴·즉사와 상대의 반사가 함께 취소됩니다. 상대가 카운터를 쓰지 않으면 내 스턴·즉사는 그대로 적용됩니다.</p>
   <div class="gearList"></div>
  </details>
  <details class="glacierRewards" hidden>
   <summary>울트라급 고래와 설원 방한복</summary>
   <p>극해 어종 50종은 모두 챔피언급입니다. 보스가 출현하면 범고래와 흰긴수염고래 중 한 마리만 같은 확률로 등장합니다. 유혹 지그를 사용해도 보스는 단독으로 등장합니다. 둘 다 울트라급입니다. 범고래는 10~12초간 강하게, 흰긴수염고래는 14~16초간 길게 돌진합니다. 잠깐 멈춘 뒤 3초간 다시 돌진하니 드랙을 준비하세요.</p>
   <p>범고래를 낚으면 고래가죽, 흰긴수염고래를 낚으면 고래수염을 마리당 1개씩 얻습니다. 범고래에게서는 범고래의 이빨을, 흰긴수염고래에게서는 수염고래의 날개를 추가로 얻을 수 있습니다.</p>
   <p>대기 화면 오른쪽의 이누이트 장인에게 고래가죽과 고래수염을 1개씩 건네면 원하는 부위 하나를 만들 수 있습니다. 설원 모자, 상의, 하의, 부츠를 모두 갖추면 옷이 순백색으로 변하고 <b>빙하의 가호</b>가 발동합니다.</p>
   <div class="gearList"></div>
  </details>
  <details class="harborRewards" hidden>
   <summary>로빈슨 선장의 선물과 벨트</summary>
   <p>결승에서 처음 이긴 뒤 갑판 위의 로빈슨을 눌러 대화하면 지도와 나침반을 받습니다. 최종 엔딩에서는 두 가지를 모두 소지해야 합니다. 착용할 필요 없이 보관함에 영구 보관되며 판매·거래·우편 전송·삭제가 불가능합니다.</p>
   <p>결승에서 이기면 ${RPG.harborBeltChance*100}% 확률로 로빈슨의 벨트도 얻습니다.</p>
   <div class="gearList"></div>
  </details>
  <details class="nasrRewards" hidden>
   <summary>빈 나스르의 선물 · 알라의 보살핌</summary>
   <p>자하크를 낚고 대기 화면의 ‘항구로 돌아가기’를 누르세요. 빈 나스르가 현상금 2,000만 코인과 목걸이를 직접 건넵니다. 두 보상 모두 캐릭터당 최초 1회만 받을 수 있습니다.</p>
   <div class="gearList"></div>
  </details>
  <details class="soulRewards" hidden>
   <summary>천사의 의류 4종과 의상 미리보기</summary>
   <p>각 부위의 기본 획득 확률은 ${RPG.soulRules.pieceChance*100}%이며 보물 발견 효과를 받습니다. ${RPG.soulSetEffect}. 나미와 로빈은 아이보리 드레스를, 나머지 다섯 캐릭터는 전사의 갑옷을 입습니다.</p>
   <div class="soulGallery"></div>
   <div class="gearList"></div>
  </details>
  <details class="canalRewards" hidden>
   <summary>조드의 가죽벨트와 수로의 보물</summary>
   <p>수로에서 일반 어종을 낚으면 진주목걸이와 고대기사의 반지, 패왕의 투구를 발견할 수 있습니다. 패왕의 투구는 의류의 모자 칸에, 나머지 세 장비는 장신구 칸에 착용하세요.</p>
   <p>장비를 얻거나 제작할 때마다 아래 범위 안에서 각 효과의 수치가 무작위로 정해집니다.</p>
   <div class="gearList"></div>
  </details>
  <details class="witchRewards" hidden>
   <summary>세리의 공방 · 구슬과 마녀 의상 제작</summary>
   <p>낚시에 성공할 때마다 가장 높은 등급에 따라 영혼의 정수를 받습니다. 일반 보스는 1개, 챔피언급은 2개, 메가급은 3개, 울트라급은 5개입니다.</p>
   <p><b>세리의 구슬</b>은 계정당 하나만 만들 수 있는 영구 장신구입니다. 출조권이 초기화될 때마다 한 번, 구슬을 착용하면 출조권 5장이 추가됩니다. 받은 뒤에는 다른 장신구로 바꿔도 됩니다.</p>
   <p><b>마녀의 모자와 마녀의 망토</b>를 함께 착용하면 보랏빛 오로라가 나타나고 파워후킹 MAX 확률 상한이 2%p 오릅니다. 공방에서 만든 장비는 거래할 수 없습니다.</p>
   <p><b>세리의 시간 역행</b>은 파이팅당 한 번, 장력이 100%를 초과하면 30%로 되돌리고 물고기를 2초간 멈춥니다. 전동릴을 사용 중이라면 다음 초과 때 전동릴이 발동합니다.</p>
   <div class="gearList"></div>
  </details>
  <form method="dialog" class="glacierDepart"><button value="sail">빙하의 길로 출항</button></form>
  <details class="commonControls"><summary>공통 낚시 조작</summary>
   <p>로드와 릴은 각각 내구도 50 미만부터 1이 줄 때마다 성능이 1%p씩 감소합니다. 내구도가 0이면 수리하거나 교체해야 다시 낚시할 수 있습니다.</p>
   <p>상대의 카운터 확률은 내 스턴·즉사를 반사하려는 확률입니다. 내 카운터 무효 확률은 착용 장비의 수치를 합산하며 최대 ${RPG.counterGuardCapPercent}%입니다.</p>
   <p>실제 반사 확률 = 상대의 카운터 확률 × (100% − 내 카운터 무효 확률). 크리스탈성 입구(Lv.105)부터 일반 낚시 일반어 10%, 보스 20%입니다. 보스 반사 20%와 카운터 무효 확률 ${RPG.counterGuardCapPercent}%라면 실제 반사 확률은 ${20*(100-RPG.counterGuardCapPercent)/100}%입니다. 대양 시간제 랭킹전은 별도 전투 규칙을 유지합니다.</p>
   <p>보스를 잡으면 한 번의 랜딩에서 장비는 최대 한 개만 얻을 수 있습니다. 전용 장비가 우선이며, 보석과 제작 재료는 별도로 받습니다.</p>
   <p><b>주문석</b>은 기존 전용 장비와 별도로 보스 사냥 성공 시 5% 확률로 1개 얻습니다. 출조 포인트의 레벨 범위와 캐릭터 레벨에 따라 Lv.1~200, 옵션 1~4개와 수치가 무작위로 결정됩니다. 레벨에 따라 각 옵션의 최대 수치만 증가하며, 최소 수치는 Lv.1과 같습니다. 중복 없는 옵션을 한 돌에 새기고, 보관함의 주문석 전용 슬롯 2개에 장착합니다. 두 주문석 효과는 합산되며 기존 확률 상한은 유지됩니다. 미장착 주문석은 거래 잠금을 해제한 뒤 거래게시판의 장비 분류에서 공개·지정 판매하거나 항구 낚시 상점과 피싱파파에서 개당 10,000코인에 판매할 수 있습니다. 거래 후에도 레벨과 옵션은 그대로 유지되며 강화는 불가능합니다. 시간제 순위전은 기존 규칙을 유지합니다.</p>
   <p>보석을 발견하면 한 마리당 2개를 받고, 50% 확률로 1개를 더 받습니다. 종류는 하나씩 무작위로 정해져 같은 보석이 여러 개 나올 수도 있습니다. 후손들의 섬에서는 보석 대신 트라니륨이 나올 수도 있습니다. 유령어의 보석주머니에서는 항상 보석 3개를 받습니다. 강화석은 발견할 때마다 1개씩 받습니다.</p>
   <p>파워후킹이 적중하면 등급별 기본 확률로 MAX가 발동합니다. 일반·대어·챔피언 ${RPG.hookMaxBase.normal*100}%, 보스 ${RPG.hookMaxBase.boss*100}%, 메가급 ${RPG.hookMaxBase.mega*100}%, 울트라급 ${RPG.hookMaxBase.ultra*100}%입니다. 장비와 성장 보너스를 더한 뒤 적용하는 기본 상한은 각각 40%, 35%, 30%, 25%입니다. 메가급과 울트라급은 보스여도 해당 등급을 따릅니다. 동반 펫은 레벨에 따라 모든 등급의 상한을 1레벨 +1%p부터 200레벨 +5%p까지 올립니다. 이그니온 의류 4종을 모두 입으면 펫과 별도로 상한이 3%p 오릅니다. 장비와 성장 보너스로 기본 상한을 넘을 때 이 효과를 받습니다.</p>
   <p>메가급에 파워후킹 MAX가 적중하면 장비 즉사 확률을 1.5배로 계산하고 최대 60%까지 적용합니다. 일격의 날개를 착용하면 이 확률을 2배로 계산하고 최대 75%까지 적용합니다. 메가급 보스도 같은 규칙을 따르며, 쌍걸이는 두 마리 중 더 높은 등급을 기준으로 합니다.</p>
   <p>일반 포인트에서는 메가급이 ${RPG.megaChance*100}%, 울트라급이 ${RPG.ultraChance*100}% 확률로 등장합니다. 울트라급은 한 차례 돌진한 뒤 잠시 멈췄다가 3초간 다시 돌진합니다. 기본 경험치는 10이며 같은 무게의 일반어보다 판매가가 3배입니다. 보스는 4배를 유지합니다. 특수 포인트의 별도 보상 규칙은 그대로 적용됩니다.</p><p>입질에 맞춰 챔질하세요. 돌진할 때는 드랙을 풀어 장력을 낮추세요. 릴링 능력치가 높을수록 한 번에 더 많이 감고, 돌진 중 드랙을 풀었을 때 물고기가 가져가는 줄도 줄어듭니다. 물고기와 내 체력은 매 파이팅에서 100%로 시작합니다. 돌진 중에는 양쪽 모두 체력을 더 많이 소모합니다. 릴링보다 파워후킹 한 번의 체력 소모가 조금 더 큽니다. 체력 회복 장비는 실제 파이팅 시간 동안 작동합니다. 물고기가 0%가 되면 지쳐서 돌진이 약해지고 릴로 끌어오기 쉬워집니다. 내 체력이 50% 이하로 내려가면 릴링과 파워후킹의 회수 거리가 25% 줄어듭니다. 보관함에서 체력에 성장 포인트를 배분하면 1P당 기본 최대 체력이 ${RPG.healthPerPoint} HP 늘어납니다. 장력이 100%에 닿으면 줄이 끊어집니다. 장비 내구도는 동아Inc.에서 수리할 수 있습니다.</p></details>
  <details class="islandRecipes" hidden>
   <summary>과학자의 연구 노트 · 강화와 제작</summary>
   <p><b>장비 강화</b>는 캐릭터마다 평생 한 번만 가능합니다. 50,000코인을 내고 로드·릴·장신구 중 하나를 선택하면 그 장비의 기존 능력치가 20% 오릅니다. 에픽 장비는 강화 후에도 처음 받은 등급을 유지합니다.</p>
   <p><b>제작 재료</b>는 장비 한 개당 다이아·에메랄드·루비·텅스텐·사파이어·트라니륨 각 20개와 50,000코인입니다. 조합 문서는 필요 없습니다.</p>
   <p>왕국의 집성 로드·릴과 학자의 텅스텐 지그는 Lv.95부터 후손들의 섬 연구소에서만 제작할 수 있습니다. 세 장비 모두 Lv.90부터 착용할 수 있습니다.</p>
   <div class="gearList"></div>
  </details>
  <nav class="logNav" aria-label="항해일지 페이지"><button type="button" class="prev">이전 기록</button><span></span><button type="button" class="next">다음 기록</button></nav>`;
 const style=document.createElement('style');
 style.textContent=`
  #voyageLog{box-sizing:border-box;width:min(94vw,620px);max-height:88dvh;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;background:linear-gradient(95deg,#dbc39b,#fff2d3 7%,#f4e4bd 96%,#d2b286);color:#3a2a20;border:4px double #9b784d;border-radius:7px;padding:clamp(14px,3.5vw,28px);font:16px/1.75 Georgia,serif;text-align:left}
  #voyageLog::backdrop{background:#121519bb}
  #voyageLog .logHeader,#voyageLog .logNav{display:flex;align-items:center;justify-content:space-between;gap:8px}
  #voyageLog .logHeader label{min-width:0;flex:1;display:grid;gap:2px}
  #voyageLog .logHeader form{align-self:start;margin:0}
  #voyageLog button,#voyageLog select{font:inherit;padding:5px 9px;height:auto;color:#372c25;background:#f3dfb7;border:1px solid #987448;border-radius:5px;box-shadow:none}
  #voyageLog select{min-width:0;width:100%;text-overflow:ellipsis}
  #voyageLog h2{margin:.55em 0;line-height:1.35}
  #voyageLog .logScene{display:block;width:100%;height:auto;border-radius:4px}
  #voyageLog .soulRewards{margin:.5em 0;word-break:keep-all}
  #voyageLog .soulRewards summary{font-weight:bold;cursor:pointer}
  #voyageLog .soulGallery{
   display:grid;grid-template-columns:1fr 1fr;padding:3% 5% 0;border-radius:5px;
   box-shadow:inset 0 0 22px #081e3888;border:1px solid #957548;
   background:linear-gradient(transparent 65%,#18233de8),url("rpg/souls/sky.webp") center/cover #71695f;
  }
  #voyageLog .soulGallery figure{min-width:0;margin:0;text-align:center}
  #voyageLog .soulGallery img{display:block;width:100%;height:clamp(170px,min(68vw,43dvh),350px);object-fit:contain;object-position:center bottom;filter:drop-shadow(0 4px 3px #07101894)}
  #voyageLog .soulGallery figcaption{padding:.65em 0;font:600 clamp(12px,3.5vw,16px)/1.4 "Board Body",sans-serif;color:#ffe8bb;text-shadow:0 1px 3px #13101a}
  #voyageLog .logScene:is([data-spot=lostSouls],[data-spot=homecoming])~.pencil{white-space:pre-line;word-break:keep-all}
  #voyageLog .logScene:is([data-spot=kuwaIsland],[data-spot=oceanLight]){aspect-ratio:16/9;object-fit:cover;object-position:center 12%}
  #voyageLog .logScene[data-spot=oceanLight]{object-position:center 22%}
  #voyageLog .logScene:is([data-spot=witchIsland],[data-spot=scientistIsland],[data-spot=volcanoIsland],[data-spot=tradeHarbor],[data-spot=knightCanal]){aspect-ratio:1;object-fit:cover;object-position:center top}
  #voyageLog .logScene:is([data-spot=volcanoIsland],[data-spot=tradeHarbor],[data-spot=knightCanal],[data-spot=nasrSea])~.pencil{white-space:pre-line;word-break:keep-all;overflow-wrap:anywhere}
  #voyageLog .entry p{margin:.8em 0;overflow-wrap:break-word}
  #voyageLog .pencil{color:#63533f;border-left:2px solid #917856;padding-left:12px}
  #voyageLog .logLoot{margin:0 0 1em;background:#fff7df69;border:1px solid #b08c58;border-radius:5px;overflow-wrap:anywhere;word-break:keep-all;font:14px/1.55 system-ui,sans-serif}
  #voyageLog .logLoot summary{padding:11px 10px;cursor:pointer;font-weight:750;color:#593918;background:#a778351c;min-height:44px;touch-action:manipulation}
  #voyageLog .logLoot summary span{float:right;font-size:13px;color:#704425;line-height:22px}
  #voyageLog .lootBody{padding:0 10px 10px}
  #voyageLog .logLoot h3{margin:14px 0 0;font:bold 14px/2 system-ui,sans-serif;color:#71451e;border-bottom:1px solid #bc955e}
  #voyageLog .logLoot p{margin:9px 0 4px}
  #voyageLog .lootItem{display:flex;gap:9px;padding:11px 0;align-items:flex-start}
  #voyageLog .lootItem+.lootItem{border-top:1px dotted #bf9f73}
  #voyageLog .lootItem img{width:clamp(36px,11vw,52px);aspect-ratio:1;object-fit:contain;flex:none}
  #voyageLog .lootItem>div{min-width:0}
  #voyageLog .lootItem strong{font-size:15px;color:#412a19}
  #voyageLog .lootItem small{display:inline-block;margin-left:6px;color:#79491d}
  #voyageLog .lootItem .inBag{color:#245a45}
  #voyageLog .lootSource{color:#774921;font-size:13px;margin:2px 0}
  #voyageLog .lootEffect{margin-top:3px}
  #voyageLog .lootRefs{margin-top:8px}
  #voyageLog .lootRefs button{min-height:42px;padding:6px 0;margin-top:7px;text-align:left;background:none;border:0;text-decoration:underline;text-underline-offset:3px;color:#285451;font-weight:bold;touch-action:manipulation}
  #voyageLog .lootRefs p{margin:0 0 6px;color:#56402c}
  #voyageLog.glacierIntro .lootRefs{display:none}
  #voyageLog .logLoot[open]~.keepsakes,#voyageLog .logLoot[open]~details .gearList{display:none}
  #voyageLog .keepsakes:not(:empty)::before{content:'보유 중';display:block;font:bold 13px/1.7 system-ui,sans-serif;color:#285451}
  #voyageLog .keepsakes img{width:48px;height:48px;object-fit:contain;vertical-align:middle}
  #voyageLog :is(.islandRecipes,.templeTreasures,.captainTreasures,.crystalTreasures,.castleRewards,.glacierRewards,.witchRewards,.harborRewards,.canalRewards,.nasrRewards){margin:.5em 0;word-break:keep-all;overflow-wrap:anywhere}
  #voyageLog :is(.islandRecipes,.templeTreasures,.captainTreasures,.crystalTreasures,.castleRewards,.glacierRewards,.witchRewards,.harborRewards,.canalRewards,.nasrRewards) summary{cursor:pointer;font-weight:bold}
  #voyageLog .glacierDepart,#voyageLog.glacierIntro :is(.logHeader label,.commonControls,.logNav){display:none}
  #voyageLog.glacierIntro .logHeader::before{content:'첫 항해   ·   Lv.123';font-weight:bold;color:#265475}
  #voyageLog.glacierIntro .glacierDepart{display:block;position:sticky;bottom:0;margin:1em 0 0}
  #voyageLog .glacierDepart button{width:100%;font-weight:bold;background:#174366;color:#f2fcff;border:1px solid #17324a;padding:.5em}
  #voyageLog .gearList p{display:grid;grid-template-columns:64px minmax(0,1fr);align-items:center;gap:0 12px;font-size:14px;line-height:1.55;padding:.7em 0;border-top:1px solid #bd9e72}
  #voyageLog .gearList img{grid-row:span 2;width:64px;height:64px;object-fit:contain}
  #voyageLog .gearList strong{font-size:16px;color:#674421}
  #voyageLog .logNav{margin-top:1em;padding-top:.65em;border-top:1px solid #bd9e72}
  #voyageLog .logNav button:disabled{opacity:.45}
 `;
 document.head.append(style);
 document.body.append(book);

 const select=book.querySelector('select'),art=book.querySelector('.logScene');
 const entry=book.querySelector('.entry'),hint=book.querySelector('.pencil');
 const keepsakes=book.querySelector('.keepsakes'),controls=book.querySelector('.commonControls');
 const recipes=book.querySelector('.islandRecipes'),treasures=book.querySelector('.templeTreasures');
 const captain=book.querySelector('.captainTreasures');
 const crystal=book.querySelector('.crystalTreasures');
 crystal.ontoggle=()=>showGear(crystal,RPG.crystalGear);
 const court=book.querySelector('.castleRewards');
 court.ontoggle=()=>showGear(court,[...RPG.castleAccessories,'queenMirror',...Object.keys(RPG.crystalRecipes)]);
 const glacier=book.querySelector('.glacierRewards');
 glacier.ontoggle=()=>showGear(glacier,[...RPG.glacierAccessories,...RPG.glacierRecipes]);
 const harbor=book.querySelector('.harborRewards');
 harbor.ontoggle=()=>showGear(harbor,['robinsonBelt']);
 const nasr=book.querySelector('.nasrRewards');
 nasr.ontoggle=()=>showGear(nasr,['nasrNecklace']);
 const souls=book.querySelector('.soulRewards');
 souls.ontoggle=()=>{
  if(!souls.open||souls.hidden)return;
  showGear(souls,RPG.soulGear);
  const selected=BABA.hero()?.hero,hero=Object.hasOwn(RPG.heroes,selected)?selected:'nami';
  const gallery=souls.querySelector('.soulGallery');
  gallery.replaceChildren();
  for(const front of [true,false]){
   const figure=document.createElement('figure'),caption=document.createElement('figcaption'),img=new Image();
   const src=front?'rpg/front/'+hero+'.webp?v=grip2':'rpg/art/'+hero+'.webp';
   caption.textContent=RPG.heroes[hero][0]+(front?' · 앞모습':' · 뒷모습');
   img.alt='';
   figure.append(img,caption);gallery.append(figure);
   GlacierTailor.portrait(hero,src,front,'souls').then(url=>{
    if(url===src)caption.textContent+=' (미리보기 실패)';
    else img.src=url;
   });
  }
 };
 const canal=book.querySelector('.canalRewards');
 canal.ontoggle=()=>showGear(canal,Object.keys(RPG.canalItems));
 const witch=book.querySelector('.witchRewards');
 witch.ontoggle=()=>showGear(witch,Object.keys(RPG.witchRecipes));
 function showGear(section,keys){
  const list=section.querySelector('.gearList');
  if(!section.open||section.hidden||list.childElementCount)return;
  for(const key of keys){
   const gear=section!==recipes&&!(section===court&&RPG.crystalRecipes[key]);
   const item=RPG.rolledGear[key]||(gear?RPG.goods[key]:RPG.epicEquipment[key]||RPG.goods[key]);
   const row=document.createElement('p'),name=document.createElement('strong'),effect=document.createElement('span');
   const img=new Image();img.src=section===canal?'rpg/canal/'+item.art+'.webp':section===court?'rpg/castle/'+key+'.webp':gear?BABA.shopImage(key):'rpg/island/'+key+'.webp';img.alt='';
   name.textContent=(item.previewName||item.name)+(gear||section===court?' · 착용 Lv.'+item.level:'');
   effect.textContent=section===witch?(item.type==='acc'?RPG.accessoryEffect(key):item.effect.split(' · 마녀의 모자와 망토')[0]):item.previewEffect||item.options||(item.type==='acc'?RPG.accessoryEffect(key):item.effect);
   const cost=section===witch?RPG.witchRecipes[key]:section===court&&!gear?RPG.crystalRecipes[key]:null;
   if(cost)effect.textContent+=' · '+Object.entries(cost).filter(([,n])=>n>0).map(([id,n])=>RPG.goods[id].name+' '+n+'개').join(' · ');
   row.append(img,name,effect);
   list.append(row);
  }
 }
 recipes.ontoggle=()=>showGear(recipes,['fusionRod','fusionReel','scholarJig']);
 treasures.ontoggle=()=>showGear(treasures,RPG.poseidonGear);
 captain.ontoggle=()=>showGear(captain,RPG.captainGear);
 const nav=book.querySelector('.logNav'),prev=nav.querySelector('.prev'),next=nav.querySelector('.next');
 const playable=new Map([...spot.options].map(opt=>[opt.value,opt.textContent]));
 const currentGroup=document.createElement('optgroup'),upcomingGroup=document.createElement('optgroup');
 currentGroup.label='현재 낚시 포인트';
 upcomingGroup.label='앞으로의 항해 · 출조 예정';
 // Numbered pages follow the point picker, even when new stories are added
 // out of order. Reading never marks a first trip or changes the destination.
 for(const [key,label] of playable)if(pages[key])currentGroup.append(new Option(label,key));
 for(const [key,page] of Object.entries(pages)){
  if(!playable.has(key)&&page.name)upcomingGroup.append(new Option(page.name+' · 출조 예정',key));
 }
 select.append(currentGroup);
 if(upcomingGroup.childElementCount)select.append(upcomingGroup);

 // Use the numbered sailing route, not the story object order or equip level.
 // Only the first page describes an item. Later pages point back to that page.
 const loot=book.querySelector('.logLoot'),body=loot.querySelector('.lootBody');
 // shopImage can start a download. Browsing the story alone should not
 // fetch a page of equipment art, especially on the first trip.
 const pictures=[];
 loot.ontoggle=()=>{
  if(!loot.open)return;
  for(const {item,row} of pictures.splice(0)){
   const src=item.image||BABA.shopImage(item.id);
   if(!src)continue;
   const img=new Image();img.alt='';img.loading='lazy';
   img.onerror=()=>img.remove();img.src=src;row.prepend(img);
  }
 };
 const route=[...playable.keys()].filter(key=>pages[key]);
 const guide=BABA.shopGuide;
 const rewards=new Map(route.map(key=>[key,{first:[],earlier:new Map()}]));
 const assembly={electricRod:'egghead',electricReel:'egghead',knightReel:'kingdom',royalRod:'sunkenGate'};
 const awards={robinsonMap:'첫 승리 선물',robinsonCompass:'첫 승리 선물',nasrNecklace:'첫 토벌 선물',polarSeal:'도감 완성 보상',kuwaFruit:'새총 도전 보상'};
 function indexReward(item){
  const {id,points,craft}=item;
  const other=awards[id]||(craft?'제작·조립·교환':'');
  const first=assembly[id]||(id==='polarSeal'?'homecoming':route.find(k=>points.includes(k)));
  if(!rewards.has(first))return;
  rewards.get(first).first.push({...item,other});
  if(other)return;
  for(const key of route){
   // Homecoming draws a native fish, never the Witch's own encounter rewards,
   // Robinson's duel, or another personal quest.
   const home=key==='homecoming'&&first!=='witchIsland'&&first!=='tradeHarbor'&&id!=='angelRosary'&&id!=='queenMirror';
   if(key===first||(!points.includes(key)&&!home))continue;
   const {earlier}=rewards.get(key);
   if(!earlier.has(first))earlier.set(first,[]);
   earlier.get(first).push(item.name);
  }
 }
 if(guide?.entries)for(const item of guide.entries.values())indexReward(item);
 // These are settled directly as tickets, coins or gems, outside the gear bag.
 indexReward({id:'papaPass',name:'피싱파파 사용권',group:'part',
  points:route.filter(k=>!['darkSea','oceanLight','nasrSea','homecoming'].includes(k)),
  effect:'피싱파파에서 상품을 한 번 구매할 때 1장 사용 · 장당 50코인에 판매 가능'});
 indexReward({id:'coinBag',name:'금화주머니',group:'part',points:['scylla','blackRoad','witchIsland'],
  boss:'스킬라·글라우코스',effect:'보스를 낚으면 한 마리당 기본 1,000코인을 즉시 받습니다.'});
 indexReward({id:'gemPouch',name:'보석주머니',group:'part',points:['ghostIsland'],image:'rpg/ghost/gemPouch.webp?v=paint-2',
  effect:'유령어 한 마리마다 보석 5종 중 무작위로 3개를 받습니다. 같은 보석이 여러 번 나올 수 있습니다.'});

 const sourceNotes={
  blackRoad:'대어와 보스의 원래 서식지에 따라 드랍 아이템이 달라집니다.',
  witchIsland:'소환된 보스의 원래 보물도 나올 수 있습니다. 보스 장비의 획득 확률은 원래 낚시터와 다를 수 있습니다.',
  homecoming:'낚은 어종의 원래 서식지에 따라 아이템이 달라집니다. 일회성 의뢰 보상은 다시 지급되지 않습니다.',
  nasrSea:'이곳에서는 아이템이 드랍되지 않습니다. 자하크를 처음 낚은 뒤 항구로 돌아가 선물을 받으세요.',
  darkSea:'2분 안에 6마리 이상 낚아야 아이템을 받을 수 있습니다.',
  oceanLight:'90초 안에 5마리 이상 낚아야 아이템을 받을 수 있습니다.',
  tradeHarbor:'선원 세 명과 로빈슨에게 모두 이겨야 보상을 받습니다.'
 };
 const sections=['보스 드랍','낚시 드랍','캐릭터 전용 효과','재료·기타','새총 도전 보상','첫 승리 선물','첫 토벌 선물','도감 완성 보상','제작·조립·교환'];
 function category(item){
  if(item.other)return item.other;
  if(item.boss||['soulEssence','witchFragment'].includes(item.id))return '보스 드랍';
  if(RPG.goods[item.id]?.owner)return '캐릭터 전용 효과';
  return item.group==='part'?'재료·기타':'낚시 드랍';
 }
 function recipeText(recipe,cost){
  const parts=Object.entries(recipe).map(([id,n])=>RPG.goods[id].name+' ×'+n);
  if(cost)parts.push(cost.toLocaleString('ko-KR')+'코인');
  return parts.join(' · ');
 }
 function condition(item){
  const {id,craft,boss,extra}=item;
  if(RPG.recipes[id])return craft+' · '+RPG.recipes[id].map(k=>RPG.goods[k].name).join(' · ');
  if(id==='knightReel')return craft+' · '+recipeText(RPG.kingdomRecipe,RPG.knightForgeCost);
  if(id==='royalRod')return craft+' · '+recipeText(RPG.rodRecipe,RPG.rodForgeCost);
  if(id==='mobidonReel')return craft+' · '+recipeText(RPG.mobidonRecipe,RPG.mobidonCraftCost);
  if(id==='obsidianRod')return craft+' · '+recipeText(RPG.obsidianRecipe,RPG.obsidianCraftCost);
  if(id==='christopherRing')return '28번 빈 나스르의 부탁 제외 · 시간제 도전은 성공 시에만 획득';
  if(id==='forgeStone')return '시간제 도전은 성공 시에만 획득';
  if(id==='robinsonBelt')return '로빈슨과의 줄다리기 승리 시 '+RPG.harborBeltChance*100+'%';
  if(id==='machineHeart')return '포식왕 모비돈 · '+RPG.machineHeartChance*100+'%';
  if(id==='witchFragment')return '보스 처치 시 '+RPG.witchFragmentChance*100+'%';
  if(id==='angelRosary')return '미카엘의 의뢰 · 보물 발견 효과와 별개로 '+RPG.soulRules.rosaryChance*100+'%';
  if(id==='oceanCompass'||RPG.gemNames[id]||RPG.cursedGear.includes(id)||RPG.goods[id]?.owner)return '';
  const note=extra?.replace(/(?: · )?착용 Lv\.\d+$/,'');
  return [craft,boss&&fishDisplayName(boss),note].filter(Boolean).join(' · ');
 }
 function element(tag,text,cls){
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  return node;
 }
 function itemRow(item,owned){
  const {id,group,name,effect}=item;
  const row=element('div','','lootItem'),copy=element('div'),title=element('strong',name);
  const level=item.level;
  row.dataset.item=id;
  if(level&&group!=='part')title.append(element('small','Lv.'+level));
  if(owned.has(id))title.append(element('small','보유 중','inBag'));
  copy.append(title);
  const note=condition(item);
  if(note)copy.append(element('div',note,'lootSource'));
  copy.append(element('div',effect,'lootEffect'));
  pictures.push({item,row});
  row.append(copy);
  return row;
 }
 function renderLoot(key){
  if(!guide?.entries)return;
  loot.open=false;
  pictures.length=0;
  body.replaceChildren();
  const record=rewards.get(key);
  loot.hidden=!record;
  if(!record)return;
  const {first,earlier}=record;
  const count=first.filter(item=>!item.other).length;
  loot.querySelector('summary span').textContent=count?'첫 드랍 '+count+'종':
   key==='nasrSea'?'드랍 없음':key==='homecoming'||key==='blackRoad'?'서식지별 드랍':'공통 드랍';
  if(sourceNotes[key])body.append(paragraph(sourceNotes[key]));
  const hero=BABA.hero(),owned=new Set();
  for(const [id,n] of Object.entries(hero?.bag||{}))if(n>0)owned.add(guide.lookup(id)?.id||id);
  if(hero?.papaPasses)owned.add('papaPass');
  if(hero?.soulQuest==='pending')owned.add('angelRosary');
  if(hero&&RPG.isMaster(hero))owned.add('polarSeal');
  for(const section of sections){
   const items=first.filter(item=>category(item)===section);
   if(!items.length)continue;
   body.append(element('h3',section+' · '+items.length+'종'));
   for(const item of items)body.append(itemRow(item,owned));
  }
  if(!earlier.size)return;
  const refs=element('details','','lootRefs');
  refs.open=!count;
  refs.append(element('summary','기존 드랍 아이템 · 첫 등장 포인트'));
  for(const source of route){
   if(!earlier.has(source))continue;
   const label=playable.get(source).split(' ★')[0];
   const link=element('button',label+' 보기');
   link.type='button';link.dataset.source=source;
   link.onclick=()=>{
    if(book.classList.contains('glacierIntro'))return;
    select.value=source;render();loot.open=true;
    loot.querySelector('summary').focus({preventScroll:true});
   };
   refs.append(link,paragraph(earlier.get(source).join(' · ')));
  }
  body.append(refs);
 }

 function templeArt(){
  const scene=document.createElement('canvas');
  scene.width=960;scene.height=540;
  const ctx=scene.getContext('2d');
  PoseidonSea.draw(ctx,scene.width,scene.height,1,{eyes:1});
  return scene.toDataURL('image/webp',.92);
 }
 function paragraph(text){
  if(text.art){
   const img=document.createElement('img');
   img.className='logScene';img.src=text.art;img.alt=text.alt;
   return img;
  }
  const p=document.createElement('p');p.textContent=text;return p;
 }

 function render(){
  BabaDialog.picker(select);
  const key=select.value,page=pages[key];
  book.querySelector('h2').textContent=page.title;
  art.setAttribute('data-spot',key);
  art.alt=page.title+' 삽화';
  if(key==='darkSea'&&!page.art){
   const scene=document.createElement('canvas');
   scene.width=960;scene.height=540;
   DarkSea.draw(scene.getContext('2d'),scene.width,scene.height,.2,{intensity:1});
   page.art=scene.toDataURL('image/webp',.92);
   DarkSea.prepareScene?.(.2).then(()=>{
    DarkSea.draw(scene.getContext('2d'),scene.width,scene.height,.2,{intensity:1});
    page.art=scene.toDataURL('image/webp',.92);
    if(select.value===key)art.src=page.art;
   }).catch(()=>{});
  }
  if(key==='poseidonSea'){
   art.alt='바다 위 신전의 입구에서 빛나는 붉은 두 눈';
   if(!page.art){
    page.art=templeArt();
    PoseidonSea.prepare?.().then(ready=>{
     if(!ready){delete page.art;return}
     page.art=templeArt();
     if(select.value===key)art.src=page.art;
    }).catch(()=>{delete page.art});
   }
  }
  if(key==='ghostIsland')art.alt='초승달 아래 유령섬과 바다에 반쯤 잠긴 난파선';
  witch.hidden=key!=='witchIsland';witch.open=false;
  if(key==='witchIsland')art.alt='고요한 밤바다에 나타난 마녀의 섬과 달빛 아래 불이 켜진 마을';
  if(key==='scientistIsland')art.alt='합성어가 연구소를 탈출해 점령한 과학자들의 섬 앞바다';
  harbor.hidden=key!=='tradeHarbor';harbor.open=false;
  if(key==='tradeHarbor')art.alt='대형 무역 범선들이 부두에 줄지어 정박한 거대 무역항';
  nasr.hidden=key!=='nasrSea';nasr.open=false;
  if(key==='nasrSea')art.alt='항구 식당에서 해도를 펼쳐 놓고 근심에 잠긴 빈 나스르';
  souls.hidden=key!=='lostSouls';souls.open=false;
  if(key==='lostSouls')art.alt='태양 아래 황금빛으로 물든 구름 바다';
  if(key==='homecoming')art.alt='3년 만에 돌아온 고향의 낚시터와 풍차';
  canal.hidden=key!=='knightCanal';canal.open=false;
  if(key==='knightCanal')art.alt='회색 벽돌 성 안에서 바다 수로 양쪽에 걸터앉아 낚시하는 기사들';
  if(key==='volcanoIsland')art.alt='분화하는 화산과 용암이 흐르는 산기슭의 마을, 옅게 붉은 앞바다';
  glacier.hidden=key!=='glacierRoad';glacier.open=false;
  if(key==='glacierRoad'){
   art.alt='아침 햇살을 받은 빙하 사이에서 어부 두 명씩 탄 배 세 척이 낚시하는 모습';
   page.art='rpg/glacier/voyage.webp';

  }
  const gateOpen=!!BABA.shopState().crystalGateUnlocked;
  const castleOpen=!!BABA.shopState().crystalCastleUnlocked;
  court.hidden=key!=='crystalCastle';court.open=false;
  if(key==='crystalCastle'){
   art.alt=castleOpen?'두 기사가 문을 열어 준 크리스탈성':'뿔고래가 지키는 크리스탈성 정문';
   page.art='rpg/castle/'+(castleOpen?'open':'front')+'.webp';
  }
  crystal.hidden=key!=='crystalGate';crystal.open=false;
  if(key==='crystalGate'){
   art.alt=gateOpen?'유리 고래가 떠난 뒤 활짝 열린 성문':'수평선과 파도가 비치는 투명한 크리스탈 성벽과 굳게 닫힌 성문';
   page.art='rpg/crystal/'+(gateOpen?'gate':'gate-closed')+'.webp?v=distant-1';
  }
  art.src=page.art||'rpg/voyage/'+key+'.webp';
  entry.replaceChildren(...page.story.map(paragraph));
  hint.textContent=page.hint||'';
  if(key==='lostSouls'){
   const hero=BABA.hero(),quest=hero?.soulQuest;
   if(quest==='claimed')entry.append(...page.ending.map(paragraph));
   hint.textContent+='\n천사의 묵주는 보물 발견 효과와 별개로 '+RPG.soulRules.rosaryChance*100+'% 확률로 얻습니다. 로빈슨의 지도와 나침반을 가지고 대기 화면에서 미카엘에게 묵주를 돌려주세요.';
   if(quest==='claimed')hint.textContent+='\n묵주를 돌려줬습니다. Lv.199부터 ‘집으로’에서 출조할 수 있습니다.';
   if(quest==='pending')hint.textContent+=RPG.canFinishJourney(hero)?'\n묵주를 찾았습니다. 미카엘에게 말을 걸어 보세요.':'\n묵주를 찾았습니다. 거대 무역항에서 로빈슨에게 지도와 나침반을 받으세요.';
  }
  if(key==='homecoming'){
   hint.textContent+='\nLv.200에 1~29번 어종도감을 모두 완성하면 마스터가 되고 전용 칸에 북극성의 증표가 자동으로 장착됩니다. 증표를 장착한 동안 이곳에서 ‘별의 인도’로 하루 한 번 보스를 선택해 소환할 수 있습니다. 실패해도 출조권은 소모됩니다.';
  }
  if(key==='scientistIsland'){
   const materials=Object.entries(RPG.mobidonRecipe).map(([id,n])=>RPG.goods[id].name+' '+n+'개').join(', ');
   const cost=RPG.mobidonCraftCost.toLocaleString('ko-KR')+'코인';
   hint.textContent+=' 대기 화면에서 박사의 연구실을 여세요. '+RPG.epicEquipment.mobidonReel.name+' 제작에는 '+materials+'와 '+cost+'이 필요합니다.';
  }
  if(key==='crystalGate'){
   hint.textContent+='\n일반 어종 '+RPG.counterSummary(key,false,BABA.hero())+'\n유리 고래 '+RPG.counterSummary(key,true,BABA.hero());
  }else if(key==='crystalCastle'){
   hint.textContent+='\n뿔고래 '+RPG.counterSummary(key,false,BABA.hero())+'\n문지기 '+RPG.counterSummary(key,true,BABA.hero());
  }else if(RPG.counterChance(key,false)){
   if(key!=='witchIsland')hint.textContent+='\n일반 어종 '+RPG.counterSummary(key,false,BABA.hero());
   if(!['kuwaIsland','lostSouls'].includes(key)){
    const who=key==='tradeHarbor'?'로빈슨 스턴':key==='witchIsland'?'소환된 보스':'보스';
    hint.textContent+='\n'+who+' '+RPG.counterSummary(key,true,BABA.hero());
   }
   hint.textContent+='\n카운터 무효가 발동하면 내 스턴·즉사와 상대의 반사가 함께 취소됩니다.';
  }
  if(key==='nasrSea'){
   const quest=BABA.hero()?.nasrQuest;
   if(quest==='claimed'||quest==='pending')entry.append(...page.ending.map(paragraph));
   if(quest==='claimed')entry.append(paragraph('“이 목걸이가 자네를 지켜 주길.” 약속한 현상금과 함께 내민 그의 손에 녹색 보석이 반짝였다.'));
   hint.textContent+='\n자하크는 14초간 돌진한 뒤 잠시 멈췄다가 7초간 다시 돌진합니다. 두 돌진 모두 처음 0.5초 동안 점차 강해집니다. 전조가 보이면 드랙을 준비하세요.';
   hint.textContent+='\n돌진할 때마다 한 가지 기술만 사용합니다. 먹물 분사(20%)는 4초간 시야를 가리고 촉수 속박(15%)은 5초간 릴 회수를 70% 줄이고 장력 증가량을 30% 높입니다. 선체 강타(10%)는 최대 체력의 20%를 깎습니다.';
   hint.textContent+='\n체력 50% 이하에서는 한 번만 심해로 잠항해 6초간 돌진력이 2배가 됩니다. 30% 이하에서는 침몰(8%)에 주의하세요. 침몰은 카운터 무효 확률로 막을 수 있습니다. 막지 못하면 곧바로 패배합니다.';
   hint.textContent+=quest==='claimed'?'\n의뢰 완료 · 현상금과 목걸이를 받았습니다.':quest==='pending'?'\n항구로 돌아가 빈 나스르의 선물을 받으세요.':'\n첫 토벌 보상 · 2,000만 코인과 귀속 목걸이 알라의 보살핌';
  }
  if(key==='knightCanal'){
   const unlocked=BABA.shopState().canalUnlocked===true;
   if(unlocked)entry.append(...page.ending.map(paragraph));
   hint.textContent+=unlocked?'\n해협으로 이어지는 수문이 열렸습니다.':'\n거대 바다뱀을 처음 낚으면 조드가 수문을 열어 줍니다. 통행료는 받지 않습니다.';
   hint.textContent+='\n바다뱀은 14초간 돌진한 뒤 잠시 쉬고 다시 7초간 돌진합니다. 돌진할 때마다 6% 확률로 데스, 15% 확률로 속박을 사용합니다. 데스는 카운터 무효 확률로 막을 수 있습니다.';
   hint.textContent+='\n속박에 걸리면 5초간 릴 회수 거리가 절반으로 줄고 장력 증가량이 30% 늘어납니다. 드랙과 파워후킹을 활용하세요.';
   const needed=RPG.canalRecipe.serpentLeather,owned=BABA.hero()?.bag?.serpentLeather||0;
   hint.textContent+='\n거대 바다뱀을 낚을 때마다 가죽조각 1개를 얻습니다. 조드를 눌러 바다뱀의 가죽벨트를 제작하세요. 한 번 만들 때마다 가죽조각 '+needed+'개와 '+RPG.canalCraftCost.toLocaleString('ko-KR')+'코인이 필요합니다.';
   hint.textContent+='\n보유한 가죽조각 '+owned+'개';
  }
  if(key==='tradeHarbor'){
   const {death,stun,seconds}=HarborDuel.rules;
   const {sailor,robinson}=RPG.harborDuelXp;
   hint.textContent+='\n네 경기를 모두 이기면 물고기 두 마리의 경험치에 3차전 선원 승리 +'+sailor+', 로빈슨 승리 +'+robinson+'이 더해집니다. 낚시도서에는 두 마리만 누적됩니다.';
   hint.textContent+='\n선장이 줄을 당길 때마다 스턴('+seconds+'초) '+Math.round(stun*100)+'%, 데스(즉시 패배) '+Math.round(death*100)+'%입니다. 드랙으로 피할 수 없으며 두 기술 모두 카운터 무효 확률로 막을 수 있습니다.';
   if(BABA.shopState()?.harborGiftPending)hint.textContent+='\n선장이 기다리고 있습니다. 거대 무역항의 갑판 위에서 로빈슨을 눌러 선물을 받으세요.';
   if(RPG.canFinishJourney(BABA.hero())){
    entry.append(...page.ending.map(paragraph));
    hint.textContent+='\n로빈슨의 지도와 나침반을 모두 보관 중입니다.';
   }
  }
  if(key==='volcanoIsland'){
   const {hammerChance,bossHammerChance,hammerPity,obsidianChance,bossObsidian}=RPG.volcanoRules;
   const rescued=BABA.shopState()?.fireFairyRescued===true;
   if(rescued)entry.append(...page.ending.map(paragraph));
   hint.textContent+=rescued?'\n구출한 불의 요정은 뱃머리 등불에 깃들어 함께 여행합니다.':'\n화산왕 이그니온을 처음 낚으면 비늘 속 요정의 이야기가 이어집니다.';
   const unlocked=RPG.hasSmithHammer(BABA.hero());
   const cost=RPG.obsidianCraftCost.toLocaleString('ko-KR')+'코인';
   hint.textContent+='\n'+RPG.goods.smithHammer.name+'를 얻으면 대장간이 영구 개방됩니다. 망치 획득 확률은 일반 어종을 낚으면 '+Math.round(hammerChance*100)+'%, 이그니온을 낚으면 '+Math.round(bossHammerChance*100)+'%입니다. 계속 나오지 않으면 '+hammerPity+'번째 성공 시 반드시 얻습니다.';
   hint.textContent+='\n흑요석은 처음부터 모을 수 있습니다. 일반 어종은 '+Math.round(obsidianChance*100)+'% 확률로 1개, 보스는 반드시 '+bossObsidian+'개를 줍니다. 쌍걸이도 망치와 흑요석 획득 기회는 각각 한 번입니다.';
   hint.textContent+='\n'+RPG.epicEquipment.obsidianRod.name+' 제작에는 흑요석 '+RPG.obsidianRecipe.obsidian+'개와 '+cost+'이 필요합니다. 망치는 사라지지 않습니다.';
   hint.textContent+='\n화산왕 이그니온을 낚을 때마다 비늘 1개를 얻습니다. 대장간에서 이그니온 의복을 만드는 데 필요한 비늘은 '+Object.entries(RPG.ignionRecipe).map(([id,n])=>RPG.goods[id].name.replace('이그니온의 ','')+' '+n+'개').join(' · ')+'입니다.';
   hint.textContent+='\n'+RPG.ignionSetEffect+' · 네 부위를 모두 착용한 동안에만 붉은 오로라와 불의 요정이 보입니다.';
   hint.textContent+=unlocked?'\n대장간 개방 · 대기 화면에서 대장장이를 누르세요.':'\n망치 찾는 중 · 랜딩 성공 '+RPG.smithHammerMisses(BABA.shopState())+' / '+hammerPity+'회';
  }
  if(key==='crystalCastle'&&castleOpen){
   entry.append(paragraph('두 기사를 모두 낚자 정문이 열렸다. 우리를 맞으러 나온 여왕은 옷깃의 무늬를 보더니 성의 도서관에 있는 책을 기억해 냈다. 그림 속 아이들이 우리와 똑같은 옷을 입고 있었다고 한다.'),
    paragraph('“해가 지거든 북쪽을 바라보세요. 북극성을 따라가면 집에 닿을 거예요.”'),
    paragraph('우리는 항해일지 첫머리에 오래도록 비워 두었던 목적지를 적었다. 집.'));
  }
  if(key==='crystalGate'){
   if(gateOpen)entry.append(paragraph('추신. 유리 고래를 낚은 순간 두 빗장이 풀렸다. 성문이 양옆으로 미끄러지고, 며칠 만에 처음으로 뱃머리에서 하얀 물살이 갈라졌다.'));
   hint.textContent+=gateOpen?' 성문이 열렸습니다. 크리스탈성 정문의 성문 통과 조건을 달성했습니다.':' 유리 고래를 낚아야 성문이 열리고 크리스탈성 정문에서 Lv.111부터 낚시할 수 있습니다.';
  }
  hint.hidden=!page.hint;
  controls.hidden=key==='oceanLight'||key==='darkSea'||key==='poseidonSea'||!playable.has(key);
  recipes.hidden=key!=='descendantsSea';
  recipes.open=false;
  treasures.hidden=key!=='poseidonSea';
  treasures.open=false;
  captain.hidden=key!=='ghostIsland';
  captain.open=false;
  renderLoot(key);
  keepsakes.replaceChildren();
  const bag=BABA.hero()?.bag||{};
  function keepsake(id,name){
   const img=new Image();img.src=BABA.shopImage(id);img.alt='';
   keepsakes.append(img,document.createTextNode(name+' '));
  }
  if(key==='lostSouls'&&BABA.hero()?.soulQuest==='pending')keepsake('angelRosary',RPG.goods.angelRosary.name);
  if(key==='homecoming'&&RPG.isMaster(BABA.hero()))keepsake('polarSeal',RPG.goods.polarSeal.name);
  for(const id of page.items||[]){
   if(bag[id]>0||(id==='christopherRing'&&Object.keys(bag).some(k=>bag[k]>0&&RPG.baseId(k)===id)))keepsake(id,RPG.goods[id].name);
  }
  for(const kind of page.relics||[]){
   const id=Object.keys(bag).find(id=>bag[id]>0&&RPG.goods[id]?.art===kind);
   if(id)keepsake(id,RPG.blackSeaRelics[kind].name);
  }
  prev.disabled=select.selectedIndex===0;
  next.disabled=select.selectedIndex===select.length-1;
  nav.querySelector('span').textContent=(select.selectedIndex+1)+' / '+select.length;
  book.scrollTop=0;
 }
 select.onchange=render;
 prev.onclick=()=>{select.selectedIndex--;render()};
 next.onclick=()=>{select.selectedIndex++;render()};
 // Keep the first landing and the rereadable log in sync. A cancelled
 // departure must neither start a cast nor consume the introduction.
 const visited=new Set();
 BABA.glacierIntroduction=async member=>{
  const key='baba.glacierRoad.intro.'+(member||'device');
  const storage=()=>BABA.testPlay?.storage||window.localStorage;
  if(visited.has(key))return true;
  try{if(storage().getItem(key)==='1')return true}catch{}
  if(book.open)return false;
  select.value='glacierRoad';
  render();
  book.classList.add('glacierIntro');
  book.returnValue='';
  book.showModal();
  book.scrollTop=0;
  await new Promise(done=>book.addEventListener('close',done,{once:true}));
  book.classList.remove('glacierIntro');
  if(book.returnValue!=='sail')return false;
  visited.add(key);
  try{storage().setItem(key,'1')}catch{}
  return true;
 };
 document.getElementById('openLogbook').onclick=()=>{
  select.value=spot.value;
  if(select.selectedIndex<0)select.selectedIndex=0;
  render();
  book.showModal();
  book.scrollTop=0;
 };
})();
