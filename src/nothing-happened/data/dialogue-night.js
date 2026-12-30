// DEV 0.0.8: EPISODE 07 "별다를 것 없는 하루". The way home, the street and the shop at
// night, the room, a call from mother, the end of the day (CHAPTER 01's end).
// The same script language as data/dialogue.js (it spreads this into DIALOGUE).
// Nothing here explains anything: someone goes home, says goodnight, sleeps.
// What is said depends only on what was really done today (the morning's records).
// (a line can be just its text, or { text, if, do, ... })
const me = (text, extra) => (typeof text === 'object' ? { kind: 'thought', ...text } : { kind: 'thought', text, ...extra })
const I = (text, extra) => (typeof text === 'object' ? { kind: 'speech', speaker: '나', ...text } : { kind: 'speech', speaker: '나', text, ...extra })
const say =
  (npc, speaker) =>
  (...lines) =>
    lines.map((l) => (typeof l === 'string' ? { kind: 'speech', npc, speaker, text: l, act: 'talk' } : { kind: 'speech', npc, speaker, act: 'talk', ...l }))
const gm = say('grandma', '할머니')
const ow = say('owner', '편의점 사장님')
const wk = say('worker', '회사원')
const wa = say('walker', '동네 아저씨')
// mother is on the phone: no one stands there
const mom = (...lines) => lines.map((l) => (typeof l === 'string' ? { kind: 'speech', speaker: '엄마', text: l, phone: true } : { kind: 'speech', speaker: '엄마', phone: true, ...l }))

export const STORE_NIGHT = 'event_night_store_2026'
export const CALL = 'event_mother_call_night_2026'
export const ROUTINE = 'event_evening_routine_2026'
export const VIEW = 'event_bedroom_night_view_2026'
export const SLEEP = 'event_sleep_2026'

const radioFixed = { radio: 'fixed' }
const ledgerDone = { event: ['event_store_ledger_2026', 'completed'] }
const storeBye = (what) => [{ event: [STORE_NIGHT, what] }, { record: [STORE_NIGHT, 'choice', what] }, { talk: 'owner-night-bye' }]
const storeTalk = (id, what) => [{ talk: id, then: storeBye(what) }]
// the topics of the call: each only if it really happened today
const topic = (id, text, iff, next) => ({ id, text, if: iff, do: [{ record: [CALL, 'topic', id] }, { talk: next, then: [{ talk: 'mom-call-end' }] }] })

export const NIGHT = {
  // ---- going home (from the shopping street, or straight from the company's stop)
  'home-ride': [me('버스 창밖으로 불빛이 천천히 지나갔다.'), me('꽃잎빌라 앞 정류장에서 내렸다.')],

  // ---- the street at night (the same street, from the bus stop's end)
  'night-street-first': [me('아침에 지나온 골목이다.'), me('가게 몇 곳은 벌써 불을 껐다.')],
  'night-bus-stop': [me('정류장은 방금 지나왔다.'), me('오늘은 이만 들어가자.')],
  'night-alley': [me('안쪽 골목은 벌써 조용하다.')],
  'night-car': [me('차 유리에 서리가 다시 앉고 있다.')],
  'night-swing': [me('그네가 바람에 아주 조금 흔들린다.'), me('아이들은 벌써 다 들어갔다.')],
  'night-bench': [me('벤치가 차갑다. 앉지는 않았다.')],
  'night-umbrella': [me('누군가 두고 간 우산이 아침 그대로 걸려 있다.')],
  'night-store-front': [me('편의점에는 아직 불이 켜져 있다.')],
  'night-laundry': [me('세탁소는 셔터를 내렸다.')],
  'night-sky-line': [me('별이 몇 개 보인다.')],

  // ---- grandma, on her way in: by what happened this morning (nothing is held against anyone)
  'grandma-night-thanks': gm('어머, 이제 들어오는 거야?', '아침에는 고마웠어.', '날이 추우니까 얼른 들어가.'),
  'grandma-night-hello': gm('이제 들어오는구나.', '날이 많이 춥지?'),
  'grandma-night-stranger': [...gm('늦었네. 이 동네 살아요?'), I('네, 저기 꽃잎빌라요.'), ...gm('그래요. 추운데 조심히 들어가요.')],
  'grandma-night-again': gm('감기 조심해.'),
  'worker-night': wk('아, 네. 수고하셨어요.'),
  'walker-night': wa('어, 이제 들어가나 보네.', '오늘 꽤 춥지.'),

  // ---- the shop at closing time (event_night_store_2026)
  'owner-night': [
    // he has been listening all day, if it works again
    ...ow({ text: '왔어?', if: radioFixed }),
    ...ow({ text: '덕분에 오늘 하루 종일 라디오 잘 들었어.', if: radioFixed }),
    ...ow({ text: '어, 왔어?', if: { not: radioFixed } }),
    ...ow('퇴근했나 보네.'),
    // the ledger: done this morning, or still open on the counter (never pressed on anyone)
    ...ow({ text: '아까 장부도 정리해 놨어.', if: ledgerDone }),
    ...ow({ text: '이제 마감만 하면 되겠네.', if: ledgerDone }),
    ...ow({ text: '장부 좀 보던 참이야. 이건 내일 마저 보지 뭐.', if: { not: ledgerDone } }),
    ...ow({
      text: '뭐 하나 줄까?',
      choices: [
        { id: 'drink', text: '따뜻한 음료를 마신다.', do: storeTalk('owner-night-drink', 'drink') },
        { id: 'snack', text: '간단한 간식을 고른다.', do: storeTalk('owner-night-snack', 'snack') },
        { id: 'radio', text: '라디오를 잠깐 듣는다.', if: radioFixed, do: storeTalk('owner-night-radio', 'radio') },
        { id: 'bye', text: '인사만 하고 나간다.', do: storeTalk('owner-night-greet', 'greet') },
      ],
    }),
  ],
  'owner-night-drink': [...ow('유자차 하나 데워 줄게. 이건 그냥 마셔.'), me('종이컵이 손을 금방 데웠다.')],
  'owner-night-snack': [me('과자 하나를 골랐다.'), ...ow('그거 오늘 마지막 남은 거야.')],
  'owner-night-radio': [me('라디오에서 낮은 음악이 흘러나왔다.'), ...ow('이 시간엔 노래만 나와.'), me('노래 한 곡이 끝날 때까지 서 있었다.')],
  'owner-night-greet': [I('오늘은 그냥 인사만 하려고요.'), ...ow('그래, 그래.')],
  'owner-night-bye': [...ow('오늘도 수고했어.'), ...ow({ text: '조심해서 들어가.', do: [{ memory: 'memory_store_before_closing' }] })],
  'owner-night-again': ow('조심해서 들어가.'),
  'owner-night-leave': ow('들어가.'),
  // things in the shop at night: the morning's puzzles are left as they are (solved or not)
  'radio-night-on': [me('라디오에서 노래가 작게 흘러나온다.')],
  'radio-night-off': [me('라디오는 선반 위에 조용히 놓여 있다.')],
  'ledger-night-done': [me('장부가 가지런히 덮여 있다.')],
  'ledger-night-open': [me('장부가 펼쳐져 있다. 사장님이 보던 중이다.')],
  'night-store-window': [me('유리창 밖 골목이 어둡다. 가로등 아래만 밝다.')],
  'store-rack-night': [me('건전지 진열대. 몇 칸이 비어 있다.')],
  'store-shelf-night': [me('과자 진열대가 반쯤 정리되어 있다.')],
  'store-corner-night': [me('난로 옆 탁자가 깨끗이 닦여 있다.')],
  'store-mop': [me('물기가 덜 마른 대걸레. 바닥 청소를 막 끝낸 것 같다.')],

  // ---- home
  'night-hall-window': [me('복도 창밖으로 건너편 집 불빛이 보인다.')],
  'night-neighbour': [me('이웃집에서 텔레비전 소리가 작게 들린다.')],
  'home-arrive': [I('다녀왔습니다.'), me('방은 아침 그대로다.')],

  // ---- the room at night (all optional; none is needed to sleep)
  'night-desk': [
    me('책상.', {
      choices: [
        { id: 'lamp-on', text: '책상 조명을 켠다.', if: { not: { is: ['room', 'lamp', 'on'] } }, do: [{ act: ['lamp', 'on'] }] },
        { id: 'lamp-off', text: '책상 조명을 끈다.', if: { is: ['room', 'lamp', 'on'] }, do: [{ act: ['lamp', 'off'] }] },
        { id: 'drawer', text: '서랍을 본다.', do: [{ inspect: 'desk' }] },
        { id: 'leave', text: '그만둔다.' },
      ],
    }),
  ],
  'night-sketchbook': [
    me('스케치북.', {
      choices: [
        { id: 'record', text: '오늘을 적어 둔다.', if: { not: { is: ['sketchbook', 'today', 'kept'] } }, do: [{ act: ['sketch-ready'] }, { talk: 'sketch-record' }] },
        { id: 'trace', text: '오늘 하루를 차례로 떠올려 본다.', do: [{ act: ['day-trace'] }] },
        { id: 'today', text: '오늘 적은 페이지를 본다.', if: { is: ['sketchbook', 'today', 'kept'] }, do: [{ act: ['sketch-page'] }] },
        { id: 'pages', text: '지난 페이지를 넘겨 본다.', do: [{ inspect: 'sketchbook' }] },
        { id: 'leave', text: '그만둔다.' },
      ],
    }),
  ],
  // the record: only of what was really seen and met today (data checks in the scene)
  'sketch-record': [
    me('오늘은 무엇을 적을까.', {
      choices: [
        { id: 'view', text: '오늘 본 풍경을 그려 둔다.', if: { flag: 'today:saw' }, do: [{ act: ['sketch', 'view'] }] },
        { id: 'people', text: '오늘 만난 사람들을 적어 둔다.', if: { flag: 'today:met' }, do: [{ act: ['sketch', 'people'] }] },
        { id: 'nothing', text: '특별한 일은 없었다고 적는다.', do: [{ act: ['sketch', 'nothing'] }] },
        { id: 'none', text: '아무것도 적지 않는다.' },
      ],
    }),
  ],
  'night-window': [
    me('창밖이 어둡다.', {
      choices: [
        { id: 'look', text: '창밖을 바라본다.', do: [{ act: ['night-view'] }] },
        { id: 'close', text: '커튼을 친다.', if: { not: { is: ['room', 'curtain', 'closed'] } }, do: [{ act: ['curtain', 'closed'] }] },
        { id: 'open', text: '커튼을 걷는다.', if: { is: ['room', 'curtain', 'closed'] }, do: [{ act: ['curtain', 'open'] }] },
        { id: 'leave', text: '그만둔다.' },
      ],
    }),
  ],
  'night-fridge': [
    me('냉장고.', {
      choices: [
        { id: 'drink', text: '물을 마신다.', do: [{ act: ['drink'] }] },
        { id: 'note', text: '붙여 둔 메모를 본다.', do: [{ inspect: 'fridge' }] },
        { id: 'leave', text: '그만둔다.' },
      ],
    }),
  ],
  'night-drink': [me('찬물 한 잔을 마셨다.')],
  'night-bag': [me('가방을 책상 옆에 내려놓았다.')],
  'night-coat': [me('외투를 의자에 걸어 두었다.')],
  'night-phone': [
    me('휴대폰.', {
      choices: [
        { id: 'call', text: '엄마에게 전화한다.', if: { all: [{ not: { event: [CALL, 'talked'] } }, { not: { event: [CALL, 'not_started'] } }] }, do: [{ act: ['call-mother'] }] },
        { id: 'open', text: '휴대폰을 본다.', do: [{ act: ['phone-look'] }, { phone: true }] },
        { id: 'leave', text: '그만둔다.' },
      ],
    }),
  ],
  'night-called': [me('엄마랑은 아까 통화했다.')],
  'night-bed': [
    me('침대.', {
      choices: [
        { id: 'sit', text: '잠깐 앉는다.', do: [{ act: ['bed-sit'] }] },
        { id: 'sleep', text: '이제 잔다.', do: [{ act: ['sleep-ask'] }] },
        { id: 'leave', text: '그만둔다.' },
      ],
    }),
  ],
  'night-bed-sat': [me('침대에 잠깐 앉았다.')],
  'night-view-line': [me('불이 켜진 창이 몇 개 남아 있다.')],

  // ---- mother's call (event_mother_call_night_2026): once; never a wrong answer
  'mom-call': [
    ...mom('집에 들어갔어?'),
    I('응. 방금.'),
    // the morning's message: answered, or not (and nothing is made of it)
    ...mom({ text: '아침에 답장해 줘서 좋더라.', if: { choice: ['mom-morning', ['awake', 'warm-too']] } }),
    ...mom({ text: '아침에 보낸 문자는 봤어?', if: { not: { choice: ['mom-morning', ['awake', 'warm-too']] } } }),
    I({ text: '응. 봤어.', if: { not: { choice: ['mom-morning', ['awake', 'warm-too']] } } }),
    ...mom('밥은 먹었고?'),
    I('먹었지.'),
    ...mom({
      text: '오늘은 어땠어?',
      choices: [
        topic('grandma', '골목 할머니 사진을 찾아 드렸어.', { event: ['event_grandmother_photo_2026', 'completed'] }, 'mom-topic-grandma'),
        topic('radio', '편의점 라디오를 고쳤어.', radioFixed, 'mom-topic-radio'),
        topic('office', '회사에서 보고서 숫자 틀린 걸 찾았어.', { all: [{ flag: 'office:done' }, { not: { flag: 'office:missed' } }] }, 'mom-topic-office'),
        topic('roof', '회사 옥상에서 잠깐 하늘 봤어.', { event: ['event_office_rooftop_2026', 'visited'] }, 'mom-topic-roof'),
        topic('sky', '오늘 민석이랑 하늘 보러 갔어.', { event: ['event_just_beautiful_2026', ['watched', 'left']] }, 'mom-topic-minseok'),
        topic('minseok', '민석이 만났어.', { all: [{ flag: 'minseok:met' }, { not: { event: ['event_just_beautiful_2026', ['watched', 'left']] } }] }, 'mom-topic-minseok'),
        topic('hill', '퇴근하고 언덕에 잠깐 올라갔었어.', { all: [{ event: ['event_just_beautiful_2026', ['arrived', 'watched', 'left']] }, { not: { flag: 'minseok:met' } }] }, 'mom-topic-hill'),
        topic('nothing', '그냥. 별일 없었어.', null, 'mom-topic-nothing'),
      ],
    }),
  ],
  'mom-topic-grandma': mom('잘했네. 할머니가 좋아하셨겠다.'),
  'mom-topic-radio': [...mom('네가 그런 것도 고치니?'), I('건전지만 바꿨어.'), ...mom('그래도.')],
  'mom-topic-office': [...mom('회사 일은 안 힘들고?'), I('응. 괜찮아.')],
  'mom-topic-roof': [...mom('옥상에? 안 추웠어?'), I('잠깐이었어.')],
  'mom-topic-minseok': mom('민석이? 오랜만에 만났네.', '그래, 가끔 그렇게 좀 만나.'),
  'mom-topic-hill': [...mom('혼자? 추운데.'), I('금방 내려왔어.')],
  'mom-topic-nothing': mom({ text: '그래, 그럼 됐지.', do: [{ flag: 'call:nothing' }] }),
  'mom-call-end': [
    ...mom({ text: '그래. 별일 없었지?', if: { not: { flag: 'call:nothing' } } }),
    I({ text: '응. 별일 없었어.', if: { not: { flag: 'call:nothing' } } }),
    ...mom('그래. 얼른 자.'),
    ...mom({
      text: '사랑한다.',
      choices: [
        { id: 'love', text: '나도 사랑해.', do: [{ act: ['call-done', 'love'] }] },
        { id: 'night', text: '응. 엄마도 잘 자.', do: [{ act: ['call-done', 'night'] }] },
        { id: 'tomorrow', text: '알겠어. 내일 연락할게.', do: [{ act: ['call-done', 'tomorrow'] }] },
      ],
    }),
  ],
  'mom-call-over': [me('전화가 끊겼다.')],
  // calling her back (after "later" or not answering)
  'mom-call-back': [...mom('어, 전화했네.'), I('응. 아까 못 받았어.')],

  // ---- sleep
  'night-sleep-cancel': [me('조금 더 있다가 자자.')],
}
