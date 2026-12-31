// DEV 0.0.7: EPISODE 06 "그냥 예뻐서". The evening after work, with Minseok.
// The same script language as data/dialogue.js (it spreads this into DIALOGUE).
// Nothing here explains what it is about: two friends meet, walk, look at the sky, part.
const me = (text, extra) => ({ kind: 'thought', text, ...extra })
const I = (text, extra) => ({ kind: 'speech', speaker: '나', text, ...extra })
const say =
  (npc, speaker) =>
  (...lines) =>
    lines.map((l) => (typeof l === 'string' ? { kind: 'speech', npc, speaker, text: l, act: 'talk' } : { kind: 'speech', npc, speaker, act: 'talk', ...l }))
const ms = say('friend_minseok', '민석')
const sg = say('shop-grandma', '분식집 할머니')
const cm = say('crossing-man', '동네 아저씨')

const MEET = 'event_minseok_meet_2026'
const FOOD = 'event_street_food_2026'
const PHOTO = 'event_old_photo_2026'
const PLACE = 'event_childhood_place_2026'
const LONG = 'event_take_long_way_2026'
const TALK = 'event_casual_conversation_2026'
const HILL = 'event_just_beautiful_2026'
const BYE = 'event_see_you_again_2026'
const food = (what) => [{ record: [FOOD, 'food', what] }]

// after the food (or none): on with the evening; he shows the photo a little further on
const FOOD_CHOICES = [
  { id: 'together', text: '같이 먹는다.', do: [{ event: [FOOD, 'together'] }, { talk: 'food-pick' }] },
  { id: 'his', text: '너만 먹어.', do: [{ event: [FOOD, 'his-only'] }, ...food('his-fishcake'), { act: ['eat', 'his'] }, { talk: 'food-his' }] },
  { id: 'walk', text: '그냥 걸어가자.', do: [{ event: [FOOD, 'passed'] }, ...food('none'), { talk: 'food-pass' }] },
]

export const EVENING = {
  // ---- after work (the company's inside is still to come: DEV 0.0.6)
  'after-work': [me('하루가 지나갔다.'), me('해가 벌써 기울기 시작했다.'), me('주머니 속 휴대폰이 짧게 울렸다.', { do: [{ sound: 'tap' }] })],
  'to-shops': [me('상점거리 쪽으로 가 볼까.')],
  'go-home-ask': [
    {
      ...me('오늘은 이만 집에 갈까.'),
      choices: [
        { id: 'home', text: '집으로 간다.', do: [{ act: ['go-home'] }] },
        { id: 'stay', text: '조금 더 있다 간다.' },
      ],
    },
  ],
  'home-going': [me('버스 정류장 쪽으로 걸었다.'), me('창밖으로 불이 하나둘 켜지고 있었다.')],

  // ---- the shopping street
  'shop-restaurant': [me('소담식당. 창문 안쪽에 김이 서려 있다.'), me('혼자 앉아 밥을 먹는 사람이 보인다.')],
  'shop-stationery': [me('동네문구. 셔터가 내려져 있고, ‘임대’ 종이가 붙어 있다.'), me('둥근 간판 같은 건 없다. 창문도 네모나다.')],
  'shop-snack': [me('할매분식. 떡볶이 냄새가 길까지 나온다.')],
  'shop-pharmacy': [me('보람약국. 약사님이 계산대에서 무언가를 적고 있다.')],
  'shop-laundry': [me('맑은세탁. 돌아가는 세탁기 소리가 작게 들린다.')],
  cart: [me('어묵 가게. 국물 냄새가 따뜻하다.')],
  'cart-later': [me('어묵 국물에서 김이 오른다.'), ...ms({ text: '하나 더 먹을까?', if: { flag: 'minseok:with' } }), me('아니다, 배부르다.', { if: { flag: 'minseok:with' } })],
  'grandma-shop': [...sg('어서 와요. 추운데 떡볶이 하나 먹고 가요.'), I('다음에 올게요.'), ...sg('그래요, 다음에.')],
  'grandma-shop-photo': [
    ...sg('사진? 어디 봐요.'),
    ...sg({ text: '아이고, 이거 저기 언덕이네. 철길 건너서.', act: 'look' }),
    ...sg('저 물탱크 원래 빨간색이었어. 몇 년 전에 회색으로 칠했지.', { text: '문구점도 이제 꽃가게 됐고.', do: [{ clue: 'tank-was-red' }, { append: [PLACE, 'clueOrder', 'tank-was-red', 'once'] }] }),
  ],

  // ---- meeting him (where depends on the answer to his message)
  'minseok-meet': [
    ...ms('오, 왔네.', '퇴근했냐?'),
    I('응. 너는?'),
    ...ms('나 오늘 반차야.', { text: '뭐 좀 먹을래?', choices: FOOD_CHOICES }),
  ],
  'minseok-meet-noreply': [
    ...ms('어? 왔네.', '답장도 안 하고.', '퇴근했냐?'),
    I('응. 방금.'),
    ...ms({ text: '뭐 좀 먹을래?', choices: FOOD_CHOICES }),
  ],
  'minseok-meet-entrance': [...ms('오, 왔네.', '퇴근했냐?'), I('응. 오래 기다렸어?'), ...ms('아니. 방금 왔어.', '저기 어묵집 있는데, 가 보자.')],
  'food-offer': [...ms({ text: '야, 이거 오랜만이다.', act: 'look' }), ...ms({ text: '하나 먹고 갈래?', choices: FOOD_CHOICES })],
  'food-pick': [
    {
      ...ms('뭐 먹지.')[0],
      choices: [
        { id: 'fishcake', text: '어묵.', do: [...food('fishcake'), { act: ['eat', 'fishcake'] }, { talk: 'food-fishcake' }] },
        { id: 'tteokbokki', text: '떡볶이.', do: [...food('tteokbokki'), { act: ['eat', 'tteokbokki'] }, { talk: 'food-tteokbokki' }] },
        { id: 'bungeoppang', text: '붕어빵.', do: [...food('bungeoppang'), { act: ['eat', 'bungeoppang'] }, { talk: 'food-bungeoppang' }] },
      ],
    },
  ],
  'food-fishcake': [
    me('어묵 두 개. 종이컵에 국물을 받았다.'),
    me('손이 따뜻해졌다. 김이 얼굴까지 올라온다.'),
    ...ms('옛날에는 이거 진짜 싸지 않았냐?', '학교 끝나면 맨날 먹었는데.'),
    I('그땐 백 원짜리도 있었지.'),
    ...ms({ text: '맞다. 국물은 공짜였고.', do: [{ memory: 'memory_warm_fishcake_soup' }] }),
  ],
  'food-tteokbokki': [me('떡볶이 한 접시를 둘이 나눠 먹었다.'), ...ms('맵다.', '근데 맛있다.'), I('옛날 맛이랑 똑같네.'), ...ms('그런가? 더 매워진 것 같은데.')],
  'food-bungeoppang': [me('붕어빵 세 개. 봉투 안이 뜨겁다.'), ...ms('너 아직도 머리부터 먹냐?'), I('꼬리부터 먹는 사람이 이상한 거야.'), ...ms('하하, 그 얘기 또 하네.')],
  'food-his': [...ms('그럼 나만 하나 먹는다.'), me('민석이 종이컵에 국물을 받아 후후 분다.'), ...ms('옛날에는 이거 진짜 싸지 않았냐?')],
  'food-pass': [...ms('그래, 걷자.', '배는 아직 안 고프네.')],

  // ---- the photo, a little further on
  'minseok-photo': [
    me('민석이 휴대폰을 보다가 걸음을 멈췄다.'),
    ...ms('야, 이거 봐봐.', { text: '여기 기억나냐?', act: 'act' }, '우리 옛날에 자주 갔던 데.'),
    me('빛바랜 사진이다. 2010년 가을.'),
    ...ms('아까 사진첩 정리하다가 나왔어.', { text: '보내줄게.', do: [{ give: 'old-photo' }, { event: [PHOTO, 'shown'] }, { clue: 'old-photo' }] }),
    ...ms('여기가 어디였더라…', { text: '문구점 지나서 오른쪽이었나?', do: [{ clue: 'guess-stationery' }] }),
  ],
  // what he says when talked to on the way (the first that fits)
  'minseok-chat-found': [...ms('거기 맞는 것 같다.', '철길 건너서 계단.')],
  'minseok-chat-guess2': [...ms('아니다.', { text: '철길부터 건넜던 것 같은데.', do: [{ clue: 'guess-railway' }] }), ...ms('…아마도.')],
  'minseok-chat-guess': [...ms('문구점 지나서 오른쪽이었던 것 같은데.', '확실하진 않아.')],
  'minseok-chat': [...ms('오늘 회사는 어땠냐?'), I('그냥 그랬어.'), ...ms('다 그렇지 뭐.')],
  'minseok-chat-2': [...ms('요즘 뭐 보는 거 있냐?'), I('아니. 너는?'), ...ms('지난주에 영화 하나 봤는데, 제목이 기억이 안 나네.', '배우는 아는데…', '됐다.')],
  'minseok-chat-3': [...ms('그 애 이름 뭐였지. 맨날 줄넘기 들고 다니던 애.'), I('…모르겠다.'), ...ms('나도.')],
  'minseok-chat-hill': [...ms('춥냐?'), I('조금.'), ...ms('그래도 좋다.')],
  'found-he': [...ms('아, 맞다.', '거기다.', '철길 건너서 계단 올라가면 언덕이었어.')],

  // ---- the alley: the wrong way
  'alley-hardware': [me('대성철물. 빗자루와 양동이가 문 앞에 나와 있다.'), me('아직 장사를 한다.')],
  'alley-crate': [me('빈 나무 상자. 누가 앉아 있다 간 것처럼 먼지가 닦여 있다.')],
  'alley-sky': [me('여기서 보니 하늘이 또 다르다.')],
  'alley-wall': [me('막다른 담이다. 돌아가야 한다.')],
  'wrong-road': [
    ...ms({ text: '어? 여기 아니었나?', act: 'look' }),
    ...ms('옛날이랑 너무 달라졌네.'),
    me('빈터 위로 하늘이 넓게 열려 있다.'),
    ...ms('뭐, 온 김에 좀 걷지.', { text: '아니다. 철길부터 건넜던 것 같은데.', do: [{ clue: 'guess-railway' }] }),
  ],
  'wrong-road-alone': [me('골목 끝은 빈터였다.'), me('여기가 아닌 것 같다. 그래도 하늘은 넓다.')],

  // ---- the crossing
  'crossing-sign': [me('X자 철길 건널목 표지판. 기둥은 오래됐다.'), me('경고등은 두 개짜리 새것으로 바뀌었다.')],
  'crossing-wait': [me('차단기가 내려와 있다. 기차가 지나가기를 기다리자.')],
  'tree-look': [me('계단 아래 나무. 줄기가 오른쪽으로 기울어 있다.'), me('굵기로 보면 꽤 오래된 나무다.')],
  'stairs-look': [me('철길 너머로 언덕을 오르는 계단이 있다.'), me('난간 기둥 하나가 부러져 있다.')],
  postbox: [me('빨간 우체통. 사진 속 물탱크도 빨간색이었지만…'), me('이건 그냥 우체통이다.')],
  'crossing-man': [...cm('저녁 바람 차네.'), I('그러게요.')],
  'crossing-man-photo': [
    ...cm('사진? 어디.'),
    ...cm({ text: '여기네. 바로 앞. 저 계단이랑 언덕.', act: 'look' }),
    ...cm({ text: '저 꽃가게 자리, 옛날엔 문구점이었어. 행운문구.', do: [{ clue: 'shop-was-stationery' }, { append: [PLACE, 'clueOrder', 'shop-was-stationery', 'once'] }] }),
  ],
  'train-he': [...ms({ text: '옛날에 기차 지나가는 거 한참 보고 있었잖아.', act: 'look' })],
  'long-way': [
    ...ms('이쪽으로 가면 금방인데.'),
    ...ms({ text: '그냥 저쪽으로 돌아갈까?', act: 'look' }),
    {
      ...me('하천 쪽으로 도는 길이 있다.'),
      choices: [
        { id: 'river', text: '하천 쪽으로 돌아가자.', do: [{ event: [LONG, 'river'] }, { record: [LONG, 'route', 'river'] }, { talk: 'long-way-river' }] },
        { id: 'short', text: '지름길로 가자.', do: [{ event: [LONG, 'shortcut'] }, { record: [LONG, 'route', 'shortcut'] }, { talk: 'long-way-short', then: [{ act: ['cross', 'go'] }] }] },
      ],
    },
  ],
  'long-way-river': [...ms('그래. 천천히 가자.')],
  'long-way-short': [...ms('그래. 계단 올라가면 바로야.')],

  // ---- the river
  'river-sky': [me('물에 하늘이 그대로 비친다.')],
  'river-bench': [me('강변 벤치. 앉으면 물 위로 구름이 지나가는 게 보일 것 같다.')],
  'river-bridge': [me('작은 다리. 누군가 자전거를 끌고 건너간다.')],
  'casual-talk': [
    ...ms('우리 그때 맨날 여기서 놀았잖아.'),
    { kind: 'silence', text: '……', pause: 1.6, npc: 'friend_minseok', act: 'look' },
    ...ms('근데 왜 그렇게 재밌었는지 모르겠네.'),
    I('그냥 재밌었겠지.'),
    ...ms({ text: '그런가.', act: 'look', do: [{ event: [TALK, 'talked'] }, { memory: 'memory_casual_conversation' }] }),
  ],
  'long-way-end': [me('하천길 끝에 언덕으로 오르는 길이 있다.'), ...ms({ text: '돌아오길 잘했네.', if: { flag: 'minseok:with' } })],

  // ---- the hill
  'hill-arrive': [...ms({ text: '여기 맞네.', act: 'look' }), ...ms('생각보다 그대로다.')],
  'hill-arrive-alone': [me('언덕 위. 바람이 조금 세다.'), me('도시가 한눈에 내려다보인다.')],
  'just-beautiful': [
    ...ms({ text: '야, 하늘 봐봐.', act: 'look' }),
    I('왜?'),
    ...ms({ text: '그냥 예뻐서.', act: 'look' }),
  ],
  'hill-go': [
    {
      ...ms('슬슬 갈까?')[0],
      choices: [
        { id: 'stay', text: '조금만 더 있다 가자.', do: [{ act: ['scenic', 'again'] }] },
        { id: 'go', text: '그래, 가자.', do: [{ act: ['go-down'] }] },
      ],
    },
  ],
  'hill-tank': [me('회색으로 칠한 물탱크. 아래쪽에 칠이 벗겨진 자리로 빨간색이 보인다.')],
  'hill-song': [me('…라디오에서 들었던 그 노래다.')],
  'hill-sky-alone': [me('하늘이 넓다.')],

  // ---- parting (back down at the shopping street)
  farewell: [
    ...ms('나 이쪽으로 가면 돼.'),
    ...ms('오늘 재밌었다.'),
    {
      ...ms('다음에 또 보자.')[0],
      choices: [
        { id: 'contact', text: '그래, 연락해.', do: [{ record: [BYE, 'said', 'contact'] }, { talk: 'farewell-contact' }] },
        { id: 'careful', text: '조심해서 가.', do: [{ record: [BYE, 'said', 'careful'] }, { talk: 'farewell-careful' }] },
        { id: 'mine', text: '다음엔 내가 연락할게.', do: [{ record: [BYE, 'said', 'mine'] }, { talk: 'farewell-mine' }] },
      ],
    },
  ],
  'farewell-contact': [...ms({ text: '오케이. 들어가라.', do: [{ act: ['bye'] }] })],
  'farewell-careful': [...ms({ text: '너도.', do: [{ act: ['bye'] }] })],
  'farewell-mine': [...ms({ text: '하하, 그래. 기다린다.', do: [{ act: ['bye'] }] })],
  'after-bye': [me('민석이 골목 쪽으로 걸어갔다.')],
  'night-shops': [me('가게들 불이 환하다.')],
}
