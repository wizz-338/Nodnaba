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
const RADIO_EV = 'event_radio_repair_2026'
const LEDGER_EV = 'event_store_ledger_2026'
const FIX = { id: 'fix', text: '제가 한번 볼까요?', do: [{ event: [RADIO_EV, 'accepted'] }, { flag: 'store:permission' }, { talk: 'owner-radio-yes' }] }
const BUSY = { id: 'busy', text: '오늘은 좀 바빠서요.', do: [{ event: [RADIO_EV, 'declined'] }, { talk: 'owner-radio-busy' }] }
const notEv = (id, states) => ({ not: { event: [id, states] } })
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

  // ---- DEV 0.0.4: the corner shop, EPISODE 03
  'store-first': thought('따뜻하다. 난로 냄새가 난다.'),
  'owner-radio-first': [
    ...owner({ text: '어, 왔어?', act: 'idle' }),
    ...owner({ text: '이게 어제까지만 해도 잘 나왔는데.', act: 'act' }, '아버지가 쓰던 건데 말이야.'),
    { ...owner({ text: '이제 보내줄 때가 됐나 봐.', act: 'act' })[0], choices: [FIX, { id: 'old', text: '오래된 라디오네요.', next: 'owner-radio-old' }, BUSY] },
  ],
  'owner-radio-old': [
    ...owner({ text: '응. 나보다 나이가 많을걸.', act: 'idle' }),
    { ...owner('괜히 안 나오니까 서운하네. 별것도 아닌데.')[0], choices: [FIX, BUSY] },
  ],
  'owner-radio-yes': [
    ...owner({ text: '진짜? 그럼 좀 봐 줄래?', act: 'idle' }),
    ...owner('필요한 건 그냥 가져다 써.', '어차피 나도 한번 고쳐 보려고 했거든.'),
    ...owner({ text: '건전지는 저기 진열대에 있고, 드라이버는 계산대 아래 공구함에 있어.', act: 'look' }),
    me('뒤쪽부터 열어 봐야겠다.'),
  ],
  'owner-radio-busy': [...owner({ text: '그래, 그래. 출근해야지.', act: 'idle' }), ...owner({ text: '괜찮아. 어차피 오래된 거야.', act: 'act' })],
  // talking to him again in the shop: what there is to talk about
  'owner-store': [
    { ...owner({ text: '음악 좋지? 아침이 좀 다르네.', act: 'idle', if: { event: [RADIO_EV, 'repaired'] } })[0] },
    { ...owner({ text: '왜, 뭐 필요해?', act: 'idle', if: notEv(RADIO_EV, 'repaired') })[0] },
    {
      ...owner({ text: '천천히 둘러봐.', act: 'act' })[0],
      choices: [
        { id: 'radio-again', text: '라디오, 제가 한번 볼게요.', if: { event: [RADIO_EV, ['not_started', 'declined']] }, do: [{ event: [RADIO_EV, 'accepted'] }, { flag: 'store:permission' }, { talk: 'owner-radio-yes' }] },
        { id: 'radio-how', text: '라디오 말인데요...', if: { event: [RADIO_EV, 'accepted'] }, do: [{ talk: 'owner-radio-help' }] },
        { id: 'ledger', text: '장부는 왜 보고 계셨어요?', if: { event: [LEDGER_EV, 'not_started'] }, do: [{ event: [LEDGER_EV, 'asked'] }, { talk: 'owner-ledger-ask', then: [{ clue: 'ledger-gap' }] }] },
        { id: 'photo', text: '벽에 걸린 사진은...', if: { all: [{ flag: 'store:photo-seen' }, { not: { memory: 'memory_fathers_things' } }] }, do: [{ talk: 'owner-photo', then: [{ memory: 'memory_fathers_things' }] }] },
        { id: 'nothing', text: '아니에요, 그냥요.' },
      ],
    },
  ],
  'owner-radio-help': [
    ...owner({ text: '드라이버랑 면봉은 계산대 아래 공구함에 있어. 행주는 난로 옆에.', act: 'look', if: notEv(RADIO_EV, 'repaired') }),
    ...owner({ text: '건전지는 진열대 맨 아래 칸. 두 개 들어가.', act: 'idle', if: notEv(RADIO_EV, 'repaired') }),
    ...owner({ text: '주파수는... 98 몇이었던 것 같은데. 벽에 붙은 안내표 보면 있을 거야.', act: 'act', if: { is: ['radio', 'contacts', 'clean'] } }),
  ],
  'owner-ledger-ask': [
    ...owner({ text: '아, 이거? 어제 오후 정산이 오백 원이 안 맞아서.', act: 'act' }),
    ...owner('우유 하나, 빵 두 개, 커피 하나였던 것 같은데.', { text: '영수증은 거기 있어. 내 눈이 문제지 뭐.', act: 'idle' }),
    me('장부와 영수증, 가격표를 같이 보면 알 수 있을 것 같다.'),
  ],
  'owner-ledger-fixed': [
    ...owner({ text: '어디 보자.', act: 'act' }),
    ...owner({ text: '아이고, 내가 잘못 적었네.', act: 'idle' }, '이래서 눈이 침침하면 안 된다니까.'),
    ...owner({ text: '허허.', act: 'talk' }),
  ],
  'owner-photo': [
    ...owner({ text: '아, 그거? 우리 아버지야. 가게 처음 열던 날.', act: 'look' }),
    ...owner('저 금전등록기도, 벽시계도 다 아버지가 쓰던 거야.', { text: '버리라는 사람도 많은데, 아직 잘 되니까.', act: 'act' }),
    ...owner({ text: '...라디오도 그렇고.', act: 'idle' }),
  ],
  'owner-radio-fixed': [
    ...owner({ text: '어.', act: 'look' }),
    ...owner({ text: '나온다.', act: 'look' }),
    { kind: 'silence', text: '……', pause: 1.8, npc: 'owner', act: 'look' },
    ...owner({ text: '이 노래도 아직 나오네.', act: 'idle' }),
    ...owner('아버지가 아침마다 이걸 틀어 놓으셨거든.', '그땐 시끄럽다고 꺼 달라고 했는데.', { text: '요즘은 조용하면 좀 이상하더라고.', act: 'act' }),
    {
      ...owner({ text: '덕분에 좀 더 쓰겠네.', act: 'idle' })[0],
      choices: [
        { id: 'useful', text: '아직 쓸 만하네요.', do: [{ talk: 'owner-fixed-useful' }] },
        { id: 'long', text: '오래 쓰셨나 봐요.', do: [{ talk: 'owner-fixed-long' }] },
        { id: 'listen', text: '(잠시 함께 음악을 듣는다.)', do: [{ record: [RADIO_EV, 'listened', true] }, { talk: 'owner-fixed-listen', then: [{ memory: 'memory_short_morning' }] }] },
      ],
    },
  ],
  'owner-fixed-useful': owner({ text: '그치? 옛날 물건이 튼튼해. 사람보다 낫다니까.', act: 'idle' }),
  'owner-fixed-long': owner({ text: '아버지가 쓰시다가 나한테 왔으니까... 한 삼십 년?', act: 'act' }, '고장 나면 또 고치면 되지 뭐.'),
  'owner-fixed-listen': [
    { kind: 'silence', text: '……', pause: 3, npc: 'owner', act: 'look' },
    ...owner({ text: '...좋다.', act: 'look' }),
    me('노래 한 곡이 끝날 때까지, 둘 다 아무 말도 하지 않았다.'),
  ],
  'owner-bye-fixed': [...owner({ text: '고마워. 조심해서 가.', act: 'idle' }), ...owner({ text: '장부도 고마웠어.', act: 'act', if: { event: [LEDGER_EV, 'completed'] } })],
  'owner-bye': [...owner({ text: '그래, 늦겠다. 얼른 가 봐.', act: 'idle' }), ...owner({ text: '장부도 고마웠어.', act: 'act', if: { event: [LEDGER_EV, 'completed'] } })],
  'owner-outside-radio': owner({ text: '가게 안에서 노래 들리지? 덕분이야.', act: 'act' }),
  'store-shelf-ask': thought('가게 물건이다. 사장님께 먼저 여쭤보자.'),
  'store-clock': thought('벽시계가 4분쯤 빠르다. 일부러 그렇게 둔 건지도 모른다.'),
  'store-heater': thought('작은 전기난로. 가까이 서 있으니 무릎이 따뜻하다.'),
  'store-register': thought('버튼을 누르면 철컥 소리가 날 것 같은 금전등록기. 아직 쓰고 있는 걸까.'),
  'store-window': thought('창밖으로 아까 걷던 골목이 보인다. 안에서 보니 조금 달라 보인다.'),
  'store-fridge': thought('냉장고가 웅웅 소리를 낸다. 우유가 앞줄에 가지런하다.'),
  'store-calendar': thought('12월 달력. 18일에 동그라미가 쳐져 있고 ‘물건 들어오는 날’이라고 적혀 있다.'),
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
