import { FEATURES } from './gameConfig.js'

// The phone's apps. One that names a feature stays out of sight until the
// feature is on (the story brings AI ON in later).
export const APPS = [
  { id: 'messages', name: '메시지', icon: 'message' },
  { id: 'photos', name: '사진첩', icon: 'photo' },
  { id: 'calendar', name: '일정', icon: 'calendar' },
  { id: 'settings', name: '설정', icon: 'settings' },
  { id: 'ai-on', name: 'AI ON', icon: 'ai', feature: 'aiOn' },
  { id: 'assets', name: '자산 관리', icon: 'assets', feature: 'assets' },
  { id: 'memories', name: '기억 기록', icon: 'memory', feature: 'memories' },
]
export const visibleApps = (features = FEATURES) => APPS.filter((a) => !a.feature || features[a.feature])

// Written the way these people type: the spelling is meant.
// onRead: effects (game/Story.js) of reading it. reply.options: sends null = nothing is sent, and it can be answered later.
export const THREADS = [
  {
    id: 'mom',
    name: '엄마',
    messages: ['일어낫니', '오늘 춥대', '옷좀 두껍게입어라'],
    reply: {
      id: 'mom-morning',
      options: [
        { id: 'awake', text: '응 일어났어.', sends: '응 일어났어.' },
        { id: 'warm-too', text: '알았어. 엄마도 따뜻하게 입어.', sends: '알았어. 엄마도 따뜻하게 입어.' },
        { id: 'later', text: '나중에 답장한다.', sends: null },
      ],
    },
  },
  { id: 'minseok', name: '친구 민석', messages: ['야 오늘 시간되냐ㅋㅋ', '어제 네가 그 작은 열쇠 책상에 올려놨잖아ㅋㅋ'], onRead: [{ clue: 'friend-message' }] },
  { id: 'work', name: '회사 단체 채팅', group: true, messages: ['오늘 오전 회의 예정입니다.'] },
  // DEV 0.0.5: where the company is (a made-up company and address)
  // DEV 0.0.7: after work. An answer may have Minseok's own after it (says), and one more
  // reply to make (next). Whatever is answered, or not, the evening goes on.
  {
    id: 'minseok-evening',
    name: '친구 민석',
    after: 'evening:start',
    messages: ['야 끝났냐ㅋㅋ', '오늘 시간 되면 잠깐 볼래?', '그냥 얼굴이나 보자.'],
    reply: {
      id: 'minseok-evening',
      options: [
        { id: 'meet', text: '좋아. 어디야?', sends: '좋아. 어디야?', says: ['상점거리 어묵집 앞ㅋㅋ', '천천히 와'], do: [{ event: ['event_minseok_meet_2026', 'answered'] }, { record: ['event_minseok_meet_2026', 'reply', 'meet'] }] },
        { id: 'wait', text: '잠깐만, 정리하고 갈게.', sends: '잠깐만, 정리하고 갈게.', says: ['ㅇㅋ 나 근처에서 기다릴게', '상점거리 들어오는 데 있음'], do: [{ event: ['event_minseok_meet_2026', 'answered'] }, { record: ['event_minseok_meet_2026', 'reply', 'wait'] }] },
        {
          id: 'tired',
          text: '오늘은 좀 피곤해.',
          sends: '오늘은 좀 피곤해.',
          says: ['ㅇㅋ. 나 근처에 있으니까 보고 싶으면 연락해.'],
          do: [{ event: ['event_minseok_meet_2026', 'answered'] }, { record: ['event_minseok_meet_2026', 'reply', 'tired'] }],
          next: {
            id: 'minseok-evening-2',
            options: [
              { id: 'now', text: '역시 잠깐 볼래?', sends: '역시 잠깐 볼래?', says: ['ㅋㅋ ㅇㅋ', '어묵집 앞으로 와'], do: [{ record: ['event_minseok_meet_2026', 'changedMind', true] }, { act: ['minseok-comes'] }] },
              { id: 'later', text: '나중에 답장한다.', sends: null },
            ],
          },
        },
        { id: 'later', text: '나중에 답장한다.', sends: null },
      ],
    },
  },
  { id: 'office', name: '온결테크 총무팀', group: true, messages: ['[안내] 오늘 오전 회의는 본관 3층 회의실에서 진행됩니다.', '본관 위치: 한빛산업단지 3로 12', '정류장: 한빛산업단지 하차 후 도보 2분'], after: 'stop:been', onRead: [{ clue: 'company-address' }] },
]

export const PHOTOS = [
  { id: 'sky', art: 'ui/photo-sky', alt: '큰 구름이 뜬 하늘' },
  { id: 'evening', art: 'ui/photo-evening', alt: '노을 지는 동네' },
  { id: 'sketchbook', art: 'ui/photo-sketchbook', alt: '펼쳐 둔 스케치북' },
  { id: 'window', art: 'ui/photo-window', alt: '창가의 화분' },
]

export const EVENTS = [{ day: 18, time: '오전', text: '회의' }]

// a thread with `after` comes in only once that flag is set (DEV 0.0.5: the company
// writes when one reaches the bus stop, so the morning phone is as it was)
export const shownThreads = (progress) => THREADS.filter((t) => !t.after || progress?.flags?.[t.after])
export const unreadCount = (progress) => shownThreads(progress).filter((t) => !progress?.messages?.read?.[t.id]).length
export const replyTo = (progress, thread) => (thread.reply && progress?.choices?.[thread.reply.id]) || null

// DEV 0.0.7: a thread's replies, the follow-up ones included: [{ reply, chosen option or null }]
// in order, up to the first one not answered yet (or put off with "later")
export function replyChain(progress, thread) {
  const out = []
  let r = thread.reply
  while (r) {
    const got = progress?.choices?.[r.id]
    const o = got && r.options.find((x) => x.id === got.id)
    out.push({ reply: r, option: o?.sends ? o : null })
    if (!o?.sends) break
    r = o.next
  }
  return out
}
// the reply (any level) with this id
export function findReply(thread, id) {
  const walk = (r) => r && (r.id === id ? r : r.options.map((o) => walk(o.next)).find(Boolean))
  return walk(thread.reply) || null
}
