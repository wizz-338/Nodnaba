// The shop's old radio (DEV 0.0.4): what state it is in and what each thing
// done to it does. A safe, simplified puzzle, not a repair guide: no leaking
// batteries, no live wires, nothing that can break or burn.
//
// Its state lives in the save as progress.objects.radio, so a refresh in the
// middle of the repair finds it as it was, and conditions can read it with
// { is: ['radio', key, value] }:
//   cover    'closed' | 'open'          old       'in' | 'out' (the flat batteries)
//   contacts 'dirty' | 'clean'          slot1, slot2  null | 'L' | 'R' (the side the + end is on)
//   power    true | false               antenna   'down' | 'up', length 1-3, angle -2..2
//   freq     tenths of a MHz, 880-1080 (98.7 MHz is 987: integers, so no float can miss it)
//   volume   0-10                       fixed     true once it has played the morning music
//   steps    what was done, in order (for the event record)
export const RADIO = {
  min: 880,
  max: 1080,
  answer: 987,
  // where each battery's + end must go, as the marks in the bay show it
  wants: { slot1: 'R', slot2: 'L' },
  // the fictional stations of the schedule on the wall (data/inspections.js: schedule)
  stations: { 915: '아침 뉴스', 943: '생활 정보', 987: '아침의 음악', 1031: '교통 안내' },
  start: { cover: 'closed', old: 'in', contacts: 'dirty', slot1: null, slot2: null, power: false, antenna: 'down', length: 1, angle: 0, freq: 1012, volume: 5, fixed: false, steps: [] },
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const mhz = (tenths) => `${Math.floor(tenths / 10)}.${tenths % 10}`

export default class RadioSystem {
  constructor(progress, bag) {
    this.progress = progress
    this.bag = bag
  }

  // the state, created the first time it is needed; anything odd in a save is put right
  get s() {
    const o = (this.progress.objects.radio ||= {})
    const one = (k, ok) => ok.includes(o[k]) || (o[k] = RADIO.start[k])
    one('cover', ['closed', 'open'])
    one('old', ['in', 'out'])
    one('contacts', ['dirty', 'clean'])
    one('antenna', ['down', 'up'])
    for (const k of ['slot1', 'slot2']) if (!['L', 'R'].includes(o[k])) o[k] = null
    for (const k of ['power', 'fixed']) o[k] = o[k] === true
    const n = (k, a, b) => (o[k] = clamp(Math.round(Number.isFinite(Number(o[k])) ? Number(o[k]) : RADIO.start[k]), a, b))
    n('freq', RADIO.min, RADIO.max)
    n('length', 1, 3)
    n('angle', -2, 2)
    n('volume', 0, 10)
    if (!Array.isArray(o.steps)) o.steps = []
    return o
  }

  step(name) {
    const st = this.s.steps
    if (!st.includes(name)) st.push(name)
  }

  // everything it needs to make a sound
  get works() {
    const s = this.s
    return s.cover === 'closed' && s.old === 'out' && s.contacts === 'clean' && s.slot1 === RADIO.wants.slot1 && s.slot2 === RADIO.wants.slot2
  }

  get playing() {
    return this.s.power && this.works
  }

  // 0..1: how well the antenna does. Down, a little gets through; up, it is
  // clear whatever its length and angle (a little better long and straight):
  // no exact setting is ever needed.
  get aerial() {
    const s = this.s
    return s.antenna === 'up' ? 0.8 + 0.06 * (s.length - 1) + 0.02 * (2 - Math.abs(s.angle)) : 0.3
  }

  // the station nearest, how near (0..1) and how clear the sound is (0..1)
  get reception() {
    const s = this.s
    if (!this.playing) return { station: null, near: 0, clarity: 0, bars: 0 }
    let best = null
    for (const f of Object.keys(RADIO.stations).map(Number)) if (!best || Math.abs(f - s.freq) < Math.abs(best - s.freq)) best = f
    const near = Math.max(0, 1 - Math.abs(best - s.freq) / 8) // within 0.8 MHz something comes through
    const clarity = near * this.aerial
    return { station: near > 0 ? best : null, near, clarity, bars: Math.round(clarity * 4) }
  }

  // what the little display shows (words, so the dial works without sound)
  get display() {
    const s = this.s
    if (!s.power) return ''
    if (!this.works) return ''
    const r = this.reception
    const name = r.station && r.near >= 0.99 ? RADIO.stations[r.station] : r.near > 0 ? '……' : '잡음'
    return `${mhz(s.freq)} MHz  ${'▮'.repeat(r.bars)}${'▯'.repeat(4 - r.bars)}  ${name}`
  }

  // ---- what can be done; each returns the line to think, if any
  power() {
    const s = this.s
    s.power = !s.power
    if (!s.power) return '딸깍. 라디오를 껐다.'
    this.step('power')
    if (this.works) return this.reception.near > 0 ? '지지직 하는 소리 사이로 무언가 들린다.' : '전원이 들어왔다. 잡음만 들린다.'
    s.power = false // nothing happens: it stays off
    if (s.cover === 'open') return '딸깍. 뒤 뚜껑이 열려 있어서인지 아무 반응이 없다.'
    if (s.old === 'in') return ['딸깍. 아무 반응이 없다.', s.seenOld ? '건전지가 다 된 것 같다.' : '뒤쪽을 한번 열어 봐야겠다.']
    if (!s.slot1 || !s.slot2) return '딸깍. 건전지가 다 들어 있지 않다.'
    if (s.contacts !== 'clean') return ['딸깍. 새 건전지인데도 반응이 없다.', '접촉부가 지저분해서 전기가 잘 안 통하는 걸까.']
    return ['딸깍. 아무 반응이 없다.', '건전지 방향을 다시 확인해 봐야겠다.']
  }

  openCover() {
    const s = this.s
    if (s.cover === 'open') return null
    if (!this.bag.owns('screwdriver')) return ['뚜껑이 작은 나사로 고정되어 있다.', '드라이버가 있으면 열 수 있겠다.']
    s.cover = 'open'
    s.power = false
    s.seenOld = true
    this.step('cover')
    return s.old === 'in' ? ['나사를 풀고 뚜껑을 열었다. 오래된 건전지 두 개가 들어 있다.', '건전지가 다 된 것 같다.', '접촉부도 상태가 좋지 않네.'] : '나사를 풀고 뚜껑을 열었다.'
  }

  closeCover() {
    const s = this.s
    if (s.cover === 'closed') return null
    s.cover = 'closed'
    this.step('close')
    return '뚜껑을 닫고 나사를 다시 조였다.'
  }

  removeOld() {
    const s = this.s
    if (s.cover !== 'open' || s.old === 'out') return null
    s.old = 'out'
    this.step('remove-old')
    return ['다 쓴 건전지를 꺼내 계산대 옆 수거함에 넣었다.', s.contacts === 'clean' ? null : '접촉부에 먼지가 끼어 있다.'].filter(Boolean)
  }

  clean() {
    const s = this.s
    if (s.cover !== 'open') return '뚜껑부터 열어야 한다.'
    if (s.contacts === 'clean') return '접촉부는 이미 깨끗하다.'
    if (s.old === 'in') return '건전지를 먼저 꺼내야 닦을 수 있다.'
    if (this.bag.owns('cleaning-kit')) {
      s.contacts = 'clean'
      this.bag.markUsed('cleaning-kit')
      this.step('clean')
      return '면봉으로 접촉부를 꼼꼼히 닦았다. 반짝인다.'
    }
    if (this.bag.owns('dry-cloth') || this.bag.owns('cotton-swab')) return ['이것만으로는 구석까지 닿지 않는다.', '천과 면봉을 같이 쓰면 될 것 같다.']
    return '닦을 만한 게 있으면 좋겠다. 천이나 면봉 같은 것.'
  }

  // put a new battery in a slot (it goes in with + to the right; turn it with flip)
  insert(slot) {
    const s = this.s
    if (s.cover !== 'open' || s[slot]) return null
    if (s.old === 'in') return '오래된 건전지부터 꺼내야 한다.'
    if (!this.bag.owns('battery-set')) {
      if (this.bag.owns('aa-battery-1') || this.bag.owns('aa-battery-2')) return '건전지 두 개를 같이 챙겨 들고 넣는 게 편하겠다.'
      return '새 건전지가 있어야 한다.'
    }
    s[slot] = 'R'
    this.step(`insert-${slot}`)
    return null
  }

  flip(slot) {
    const s = this.s
    if (s.cover !== 'open' || !s[slot]) return null
    s[slot] = s[slot] === 'R' ? 'L' : 'R'
    return null
  }

  take(slot) {
    const s = this.s
    if (s.cover !== 'open' || !s[slot]) return null
    s[slot] = null
    return null
  }

  antenna(how) {
    const s = this.s
    if (how === 'toggle') {
      s.antenna = s.antenna === 'up' ? 'down' : 'up'
      if (s.antenna === 'up') this.step('antenna')
    } else if (s.antenna !== 'up') return '안테나부터 펴야 한다.'
    else if (how === 'longer') s.length = clamp(s.length + 1, 1, 3)
    else if (how === 'shorter') s.length = clamp(s.length - 1, 1, 3)
    else if (how === 'left') s.angle = clamp(s.angle - 1, -2, 2)
    else if (how === 'right') s.angle = clamp(s.angle + 1, -2, 2)
    return null
  }

  tune(delta) {
    const s = this.s
    s.freq = clamp(s.freq + Math.round(delta), RADIO.min, RADIO.max)
    if (this.playing) this.step('tune')
  }

  // straight to a frequency, given in MHz or in tenths
  setFreq(value) {
    const t = value < 200 ? Math.round(value * 10) : Math.round(value)
    this.s.freq = clamp(t, RADIO.min, RADIO.max)
  }

  volume(delta) {
    const s = this.s
    s.volume = clamp(s.volume + delta, 0, 10)
  }

  // the morning music comes through clearly: the repair is done (once)
  get tunedIn() {
    const s = this.s
    return this.playing && s.freq === RADIO.answer && s.antenna === 'up'
  }

  finish() {
    const s = this.s
    if (s.fixed || !this.tunedIn) return false
    s.fixed = true
    this.step('fixed')
    return true
  }
}
