// DEV 0.0.8: looking back on the day (EPISODE 07). Read-only: it makes nothing true. Every
// moment here is only there when the save says it really happened today; nothing is added,
// scored or counted (no "how much of the day was found"), and an older save simply has less.
//
// moments(story): [{ id, title, rank, image }], in the day's order
//   rank: where it falls in the day. The day goes one way (the room, the street, the shop,
//   the bus, the office, the evening, home), so a moment from a later part is always later.
//   Moments of the same part are equal unless their order is plain (the evening's walk).
// memoriesByPart(story): the memories had today, by the part of the day they were had in
// (their own time, as kept with each memory: "2026년 12월 18일 08:13")
// checkOrder(ids): are these moments in the day's order? (equal ranks: either way is right)
import { START } from '../data/gameConfig.js'

const ev = (story, id, states) => {
  const s = story.progress.events?.[id]?.state
  return Array.isArray(states) ? states.includes(s) : s === states
}
const mem = (story, id) => story.memories.has(id)
const flag = (story, f) => !!story.progress.flags?.[f]

// the moments that can be recalled, each only when it happened (image: a picture already in the game)
export const MOMENTS = [
  { id: 'alarm', title: '아침 알람', rank: 1.0, image: 'ui/photo-window', did: (s) => s.progress.stage !== 'intro' },
  { id: 'mom-message', title: '엄마의 메시지', rank: 1.1, image: null, did: (s) => !!s.progress.messages?.read?.mom },
  { id: 'drawing', title: '어린 시절 그림', rank: 1.2, image: 'items/mother-letter', did: (s) => mem(s, 'small-laughs') },
  { id: 'family-photo', title: '가족사진', rank: 1.2, image: 'ui/photo-sketchbook', did: (s) => s.clues.has('photo-date') },
  { id: 'grandma', title: '할머니 사진', rank: 2, image: 'album/yellow-umbrella', did: (s) => ev(s, 'event_grandmother_photo_2026', 'completed') },
  { id: 'radio', title: '라디오 수리', rank: 3, image: 'inspect/radio-front-on', did: (s) => !!s.progress.objects?.radio?.fixed },
  { id: 'ledger', title: '장부 오류', rank: 3, image: 'inspect/ledger', did: (s) => ev(s, 'event_store_ledger_2026', 'completed') },
  { id: 'bus-wait', title: '버스 기다리기', rank: 4.0, image: 'ui/memory-stop-bench', did: (s) => ev(s, 'event_bus_route_2026', ['boarded', 'arrived']) },
  { id: 'wallet', title: '지갑 반환', rank: 4.0, image: 'inspect/wallet', did: (s) => ev(s, 'event_lost_wallet_2026', 'returned') },
  { id: 'office-work', title: '회사 업무', rank: 5.0, image: 'ui/memory-office-pc', did: (s) => flag(s, 'office:done') },
  { id: 'coworkers', title: '동료와의 대화', rank: 5.0, image: 'ui/memory-office-desk', did: (s) => mem(s, 'memory_bad_joke') || mem(s, 'memory_broken_again') },
  { id: 'lunch', title: '점심', rank: 5.2, image: 'ui/memory-office-lunch', did: (s) => mem(s, 'memory_what_to_eat') || ev(s, 'event_office_lunch_2026', ['together', 'alone']) },
  { id: 'coffee', title: '커피', rank: 5.3, image: 'ui/memory-office-coffee', did: (s) => mem(s, 'memory_two_coffees') },
  { id: 'roof', title: '회사 옥상', rank: 5.3, image: 'ui/memory-office-roof', did: (s) => mem(s, 'memory_rooftop_break') },
  { id: 'minseok', title: '민석과의 만남', rank: 6.1, image: 'ui/memory-shops', did: (s) => flag(s, 'minseok:met') },
  { id: 'old-photo', title: '어린 시절 사진', rank: 6.2, image: 'inspect/old-photo-2010', did: (s) => mem(s, 'memory_old_photo') },
  { id: 'walk', title: '산책', rank: 6.3, image: 'ui/memory-river', did: (s) => mem(s, 'memory_take_long_way') },
  { id: 'sunset', title: '노을', rank: 6.4, image: 'ui/memory-hill', did: (s) => ev(s, 'event_just_beautiful_2026', ['arrived', 'watched', 'left']) },
  { id: 'farewell', title: '작별 인사', rank: 6.5, image: 'ui/memory-shops', did: (s) => ev(s, 'event_see_you_again_2026', 'said') },
  { id: 'store-night', title: '문 닫기 전의 편의점', rank: 7.0, image: 'ui/memory-night-store', did: (s) => mem(s, 'memory_store_before_closing') },
  { id: 'call', title: '엄마와의 전화', rank: 7.1, image: 'ui/memory-night-call', did: (s) => ev(s, 'event_mother_call_night_2026', 'talked') },
]

export function moments(story) {
  return MOMENTS.filter((m) => m.did(story)).map(({ id, title, rank, image }) => ({ id, title, rank, image }))
}

// how many may be put in order: 2 to 4, fewer when fewer happened (one is still a day)
export function pickRange(list) {
  const n = list.length
  return { min: Math.min(2, Math.max(1, n)), max: Math.min(4, Math.max(1, n)) }
}

export function checkOrder(ids) {
  const r = ids.map((id) => MOMENTS.find((m) => m.id === id)?.rank)
  if (r.some((x) => x === undefined)) return false
  return r.every((x, i) => i === 0 || x >= r[i - 1])
}

// "2026년 12월 18일 08:13" -> 493 (minutes); anything else -> null
// (the clock as the game writes it: "오후 6시 20분", "오전 7시", or an older "08:13")
export function whenMinutes(text) {
  const t = text || ''
  const m = /(\d{1,2}):(\d{2})\s*$/.exec(t)
  if (m) return Number(m[1]) * 60 + Number(m[2])
  const k = /(오전|오후)\s*(\d{1,2})시(?:\s*(\d{1,2})분)?\s*$/.exec(t)
  if (!k) return null
  const h = (Number(k[2]) % 12) + (k[1] === '오후' ? 12 : 0)
  return h * 60 + Number(k[3] || 0)
}

export const PARTS = [
  { id: 'morning', title: '아침', until: 9 * 60 },
  { id: 'forenoon', title: '오전', until: 12 * 60 },
  { id: 'day', title: '낮', until: 17 * 60 },
  { id: 'evening', title: '저녁', until: 19 * 60 + 30 },
  { id: 'night', title: '밤', until: 24 * 60 },
]

// the memories of today, by part of the day, each in the order it was had (no empty parts)
export function memoriesByPart(story) {
  const list = story.memories.list
    .map((m) => ({ ...m, minutes: whenMinutes(story.progress.memories[m.id]) ?? START.minutes }))
    .sort((a, b) => a.minutes - b.minutes)
  return PARTS.map((p, i) => ({ ...p, entries: list.filter((m) => m.minutes < p.until && (i === 0 || m.minutes >= PARTS[i - 1].until)) })).filter((p) => p.entries.length)
}

// what can be written in the sketchbook tonight: only what was seen and met
const VIEWS = [
  { id: 'hill', title: '언덕에서 본 노을', image: 'ui/sketch-hill', did: (s) => ev(s, 'event_just_beautiful_2026', ['arrived', 'watched', 'left']) },
  { id: 'roof', title: '회사 옥상에서 본 하늘', image: 'ui/sketch-roof', did: (s) => mem(s, 'memory_rooftop_break') },
  { id: 'river', title: '하천을 따라 걸은 길', image: 'ui/sketch-river', did: (s) => ev(s, 'event_take_long_way_2026', ['river', 'walked']) || mem(s, 'memory_take_long_way') },
  { id: 'shops', title: '저녁의 상점거리', image: 'ui/sketch-shops', did: (s) => flag(s, 'minseok:met') },
  { id: 'street-sky', title: '아침 골목의 하늘', image: 'ui/sketch-street-sky', did: (s) => flag(s, 'sky:looked') },
]
const PEOPLE = [
  ['grandma', '골목 할머니'],
  ['owner', '편의점 사장님'],
  ['commuter-man', '지갑 주인 아저씨'],
  ['grandpa', '정류장 할아버지'],
  ['jihoon', '지훈'],
  ['yuna', '유나'],
  ['seojun', '서준'],
  ['team-lead', '팀장님'],
  ['friend_minseok', '민석'],
]

export function sketchSubjects(story) {
  const view = VIEWS.find((v) => v.did(story)) || null
  const people = PEOPLE.filter(([id]) => (story.progress.npcs?.[id]?.talked || 0) > 0 || (id === 'friend_minseok' && flag(story, 'minseok:met'))).map(([, name]) => name)
  return { view, people }
}

export const SKETCH = { VIEWS, nothing: { title: '특별한 일은 없었다', image: 'ui/sketch-nothing' }, people: { title: '오늘 만난 사람들', image: 'ui/sketch-people' } }
