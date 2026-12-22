// What is said and thought, by id. A script is a list of lines:
//   { text, kind: 'thought' | 'note' | 'narration' | 'speech', speaker? }
//   npc + act: the person saying it, and what they do meanwhile (idle | look | talk | act)
//   pause: a silence of so many seconds; it goes on by itself
//   if: only said when it holds; do: effects as the line begins (game/Story.js)
// The last line may end in choices: [{ id, text, next?: script id, do?: effects, if? }].
// `do` runs once the talk is over. A script `id@2033` replaces `id` in that era.
export const INTRO = ['2026년 12월 18일.', '별다를 것 없는 금요일이었다.']

const thought = (...lines) => lines.map((text) => ({ kind: 'thought', text }))
// someone speaking: say('grandma', '할머니')('line', ['line', 'look'], ...)
const say =
  (npc, speaker) =>
  (...lines) =>
    lines.map((l) => (typeof l === 'string' ? { kind: 'speech', npc, speaker, text: l, act: 'talk' } : { kind: 'speech', npc, speaker, act: 'talk', ...l }))
const me = (text, extra) => ({ kind: 'thought', text, ...extra })
const grandma = say('grandma', '할머니')
const owner = say('owner', '편의점 사장님')
const worker = say('worker', '회사원')
const walker = say('walker', '동네 아저씨')
const child = say('child', '아이')
const guardian = say('guardian', '아이 엄마')

const EVENT = 'event_grandmother_photo_2026'
const HELP = { id: 'help', text: '제가 한번 볼게요.', do: [{ event: [EVENT, 'accepted'] }, { talk: 'grandma-hints', then: [{ clue: 'grandma-photo' }, { album: 'grandma' }] }] }
const NOT_NOW = { id: 'decline', text: '죄송해요. 지금 출근해야 해서요.', do: [{ event: [EVENT, 'declined'] }, { talk: 'grandma-declined' }] }

// DEV 0.0.3: the street, its people, grandma's photo
const STREET = {
  'stairs-down': thought('계단 아래에서 찬 공기가 올라온다.'),
  'street-first': thought('오늘은 하늘이 맑네.'),
  'building-door': thought('다시 들어갈까.'),
  alley: thought('안쪽 골목이다. 지름길이긴 한데, 오늘은 큰길로 가자.'),
  'store-door': [me('딸랑, 하고 문이 열렸다 닫힌다.'), me('지금은 살 게 없다. 이따 퇴근길에 들르자.')],
  'bus-stop': thought('이제 슬슬 가야겠다.'),
  car: thought('앞 유리에 하얗게 성에가 앉았다. 주인은 아침부터 고생 좀 하겠네.'),

  // ---- grandma: EPISODE 02
  'grandma-ask': [
    ...grandma({ text: '총각, 잠깐만.', act: 'idle' }, { text: '이거 사진이 어디로 갔는지 모르겠네.', act: 'act' }, '우리 손녀 사진인데...'),
    {
      ...grandma('어제까지는 분명히 있었는데.')[0],
      choices: [HELP, { id: 'what', text: '무슨 사진인데요?', next: 'grandma-what' }, NOT_NOW],
    },
  ],
  'grandma-what': [
    ...grandma('우리 손녀. 이제 여섯 살.', { text: '놀이터에서 찍은 건데, 아무리 넘겨도 안 나와. 이게 손가락이 말을 안 들어서...', act: 'act' }),
    { ...grandma('바쁘면 그냥 가요. 내가 이따 딸한테 물어보지 뭐.')[0], choices: [HELP, NOT_NOW] },
  ],
  'grandma-declined': [...grandma({ text: '아이고, 바쁜데 미안해요.', act: 'idle' }), me('...마음이 조금 걸린다.')],
  'grandma-again': [
    ...grandma('어, 아직 안 갔네. 늦겠어요.'),
    { ...grandma({ text: '나는 괜찮아요. 천천히 찾아보지 뭐.', act: 'act' })[0], choices: [{ ...HELP, text: '지금 볼게요. 잠깐이면 돼요.' }, { id: 'later', text: '다음에 봐 드릴게요.', do: [{ talk: 'grandma-later' }] }] },
  ],
  'grandma-later': grandma('그래요. 조심히 가요.'),
  'grandma-hints': [
    ...grandma({ text: '아이고, 고마워요. 눈이 침침해서 원.', act: 'idle' }),
    ...grandma('그날 비가 왔었어.', '노란 우산을 들고 있었지.', { text: '저기 놀이터에서 찍었는데...', act: 'look' }),
    me('비 오는 날, 노란 우산, 놀이터.'),
  ],
  'grandma-waiting': [
    ...grandma('찾았어요? 비 오는 날이었어. 노란 우산.'),
    { ...grandma({ text: '천천히 봐요. 나는 안 바빠.', act: 'act' })[0], choices: [{ id: 'look', text: '다시 볼게요.', do: [{ album: 'grandma' }] }, { id: 'wait', text: '잠깐만요.' }] },
  ],
  'grandma-found': [
    ...grandma({ text: '아, 맞다. 이거다.', act: 'act' }),
    ...grandma('얘가 그날 집에 안 가겠다고 얼마나 울던지.', '비는 오는데 놀이터에서 계속 놀겠다고...'),
    ...grandma({ text: '벌써 이렇게 컸네.', act: 'act' }),
    { kind: 'silence', text: '……', pause: 1.6, npc: 'grandma', act: 'act' },
    ...grandma({ text: '고마워요, 총각.', act: 'idle' }),
  ],
  'grandma-done': [...grandma('고마워요, 아까. 덕분에 오늘 하루 종일 볼 거야.'), ...grandma({ text: '얼른 가 봐요. 늦겠다.', act: 'idle' })],
  'grandma-done-2': grandma({ text: '날이 차요. 목도리라도 하고 다니지.', act: 'idle' }),

  // ---- the shop's owner: busy, kind, talks while working
  'owner-first': [...owner({ text: '어서 와요. 아, 출근하는 길이구나.', act: 'idle' }), ...owner({ text: '오늘 춥죠? 이따 따뜻한 거 하나 사 가요. 히터 켜 놨어.', act: 'act' })],
  'owner-grandma': [
    ...owner({ text: '저 할머니?', act: 'look' }),
    ...owner('매일 이 시간쯤 나와 계셔. 손녀 사진 보여 주시는 게 낙이라.', { text: '나도 한 백 번은 봤을걸. 허허.', act: 'act' }),
  ],
  'owner-grandma-happy': owner({ text: '할머니가 아까부터 계속 웃으시네. 뭐 좋은 일 있었나 봐.', act: 'look' }),
  'owner-again': owner({ text: '이게 다 컵라면이야. 겨울엔 이게 제일 잘 나가요.', act: 'act' }),
  'owner-busy': owner({ text: '어이구, 허리야... 아, 아니에요. 들어가요, 들어가.', act: 'act' }),

  // ---- the office worker: in a hurry, not unkind
  'worker-first': [...worker({ text: '아, 네?', act: 'idle' }), ...worker({ text: '...아, 죄송해요. 버스 시간이 좀 빠듯해서.', act: 'act' }), me('나도 남들 눈에는 저렇게 보이려나.')],
  'worker-again': worker({ text: '3분... 아니, 2분.', act: 'act' }),

  // ---- the man out for his walk: slow, likes to talk about the weather
  'walker-first': [...walker('좋은 아침이에요.', { text: '날이 차도 하늘은 맑네. 이런 날은 좀 걸어 줘야 돼.', act: 'look' })],
  'walker-tree': [
    ...walker({ text: '저 나무 말이야.', act: 'look' }),
    ...walker('지금은 영 볼품없어도, 봄 되면 꽃이 제법 펴요.', '사람들이 그 앞에서 사진 찍고 그래. 그때 또 와 봐요.'),
  ],
  'walker-again': walker('어디 가는 길이에요? ...아, 출근. 수고가 많아요.'),

  // ---- the child and her mum by the playground
  'child-first': [
    ...child({ text: '아저씨, 저기 구름 봐요.', act: 'look' }),
    {
      ...child({ text: '고래 같아요.', act: 'look' })[0],
      choices: [
        { id: 'whale', text: '진짜네. 고래다.', next: 'child-whale' },
        { id: 'bread', text: '나는 빵 같은데.', next: 'child-bread' },
      ],
    },
  ],
  'child-whale': [...child({ text: '그쵸! 꼬리도 있어요.', act: 'look' }), me('하늘을 이렇게 오래 본 게 얼마 만이지.')],
  'child-bread': [...child({ text: '빵은 아니에요!', act: 'idle' }), ...guardian({ text: '얘가 요즘 구름만 보면 그래요. 죄송해요.', act: 'idle' })],
  'child-again': child({ text: '고래가 아까보다 더 커졌어요.', act: 'look' }),
  'guardian-first': [...guardian('추운데 얘가 놀이터 가자고 해서요.', { text: '오 분만 있다가 가려고요.', act: 'look' })],
  'guardian-again': guardian({ text: '벌써 십 분째네요. 하하...', act: 'look' }),
}

export const DIALOGUE = {
  window: thought('오늘은 하늘이 맑다.'),
  bed: thought('이불이 아직 따뜻하다.'),
  door: thought('아직 나갈 준비가 되지 않았다.', '집 열쇠가 보이지 않는다. 문을 잠그지 않고 나갈 수는 없다.', '어제 어디에 뒀더라...'),
  'door-again': thought('집 열쇠부터 찾자. 문을 잠그고 나가야 한다.'),
  'door-found': thought('아, 여기 있었구나.'),
  'wrong-item': thought('이건 여기에 쓰는 게 아닌 것 같다.'),
  neighbour: thought('옆집은 벌써 나간 모양이다.'),
  'hall-window': thought('구름이 아까보다 조금 더 멀리 갔다.'),
  stairs: thought('오늘도 별다를 것 없는 하루가 시작된다.'),
  ...STREET,
}
