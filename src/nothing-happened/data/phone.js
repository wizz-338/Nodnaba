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
]

export const PHOTOS = [
  { id: 'sky', art: 'ui/photo-sky', alt: '큰 구름이 뜬 하늘' },
  { id: 'evening', art: 'ui/photo-evening', alt: '노을 지는 동네' },
  { id: 'sketchbook', art: 'ui/photo-sketchbook', alt: '펼쳐 둔 스케치북' },
  { id: 'window', art: 'ui/photo-window', alt: '창가의 화분' },
]

export const EVENTS = [{ day: 18, time: '오전', text: '회의' }]

export const unreadCount = (progress) => THREADS.filter((t) => !progress?.messages?.read?.[t.id]).length
export const replyTo = (progress, thread) => (thread.reply && progress?.choices?.[thread.reply.id]) || null
