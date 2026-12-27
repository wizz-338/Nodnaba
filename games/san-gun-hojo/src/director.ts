// S01, as script 0.2 has it (Hojo_Opus_v02_KO.md) and Astra's S01 handoff
// stages it (assets/hojo/s01: the reference frame is the moment the king has
// stopped past the line and 원령 has gone one step further and looks back).
// Scene names, timings and notes are never shown. Left is the way walked,
// right the way on.
//
// Only the poses Astra drew are used: 호조 idle / walk_key, the king's
// standing figure, 원령's walking figure looking back. Where the script asks
// for a gesture no picture exists for (a nod, a raised finger, the sleeve
// pulled with two fingers, a smile, looking round), the staging (distance,
// pauses, sound, camera) carries it and the picture stays as drawn; the
// list of missing pictures is in ASTRA_NOTES.md.
import { Stage, FLOOR, PERIOD, PILLARS_IN, BG_H, type Body } from './stage'
import type { Input } from './input'
import * as A from './audio'

export const STEP = 184             // one of 호조's steps (reference: 3 steps 363 → 915)
const WALK = 300                    // 호조's ordinary pace (px/s in the painting)
const OUTER = 816, MID = FLOOR, INNER = 848 // rows on the boards: by the eaves … nearer us

export interface Hooks {
  hint(k: 'move' | null): void
  ending(): void
  scene(id: string): void
}

export class Director {
  run = 0
  control = false
  idle = 0
  dialogOpen = false
  swallow = 0
  cur = 'S01'
  flags = new Set<string>()
  private waits: { t: number; res: () => void; run: number }[] = []
  private untils: { f: () => boolean; res: () => void; run: number }[] = []
  private tickers: { f: (dt: number) => boolean | void; run: number }[] = []
  private sayRes: (() => void) | null = null
  private shown = 0
  private auto = 0
  private box = document.getElementById('say')!
  private who = document.getElementById('say-who')!
  private text = document.getElementById('say-text')!

  constructor(public s: Stage, public input: Input, public h: Hooks) {}

  // ---- time the script waits on ------------------------------------------
  wait(t: number) { return new Promise<void>((res) => this.waits.push({ t, res, run: this.run })) }
  until(f: () => boolean) { return new Promise<void>((res) => this.untils.push({ f, res, run: this.run })) }
  every(f: (dt: number) => boolean | void) { this.tickers.push({ f, run: this.run }) }
  stop() {
    this.run++
    this.waits = []; this.untils = []; this.tickers = []
    this.sayRes = null; this.box.classList.remove('on'); this.dialogOpen = false
    this.control = false
    this.h.hint(null)
  }

  say(who: string, line: string, o: { auto?: number } = {}) {
    this.who.textContent = who
    this.text.textContent = line
    this.box.classList.add('on')
    this.dialogOpen = true
    this.shown = 0
    this.auto = o.auto ?? 0
    A.uiTick()
    const run = this.run
    return new Promise<void>((res) => {
      this.sayRes = () => {
        if (run !== this.run) return
        this.box.classList.remove('on')
        this.dialogOpen = false
        this.sayRes = null
        // the press that closed a line never carries into the next thing
        this.input.clear()
        this.swallow = 0.2
        res()
      }
    })
  }
  // a line is on screen at least 0.35 s: a double tap never skips one unseen
  read() { if (this.sayRes && this.shown > 0.35) this.sayRes() }

  update(dt: number) {
    const s = this.s
    this.swallow = Math.max(0, this.swallow - dt)
    if (this.dialogOpen) { this.shown += dt; if (this.auto && this.shown >= this.auto) this.sayRes?.() }
    // the player
    const hb = s.bodies.find((b) => b.id === 'hojo')
    if (hb) hb.manual = this.control && hb.tx === null && hb.ty === null
    if (hb && this.control) {
      const it = this.input.intent(dt)
      let mx = it.mx, my = it.my
      if (this.swallow > 0) { mx = 0; my = 0 }
      const m = Math.hypot(mx, my)
      if (m > 0.15) {
        hb.tx = hb.ty = null
        const k = Math.min(1, m)
        // forward at his pace; backward only a hesitant half step at a time
        // (there is no picture of him turned round)
        const vx = (mx / m) * k * WALK * (mx < 0 ? 0.4 : 1)
        const vy = (my / m) * k * WALK * 0.35
        const ox = hb.x, oy = hb.y
        hb.x = Math.min(this.lead() + 2 * STEP, Math.max(s.cam.x - s.viewW / 2 + 120, hb.x + vx * dt))
        hb.y = Math.max(OUTER - 6, Math.min(INNER + 14, hb.y + vy * dt))
        s.moved(hb, Math.hypot(hb.x - ox, hb.y - oy))
        this.idle = 0
      } else { s.moved(hb, 0); this.idle += dt }
    } else { this.idle = 0; this.input.intent(dt) }
    for (const w of this.waits) w.t -= dt
    const due = this.waits.filter((w) => w.run === this.run && w.t <= 0)
    this.waits = this.waits.filter((w) => w.run === this.run && w.t > 0)
    due.forEach((w) => w.res())
    const ok = this.untils.filter((u) => u.run === this.run && u.f())
    this.untils = this.untils.filter((u) => u.run === this.run && !ok.includes(u))
    ok.forEach((u) => u.res())
    this.tickers = this.tickers.filter((k) => k.run === this.run && !k.f(dt))
  }
  private lead() { return Math.max(...this.s.bodies.filter((b) => b.id !== 'hojo').map((b) => b.x), 0) }

  // ---- helpers ---------------------------------------------------------------
  private go(b: Body, x: number, y = b.y, speed = WALK) { b.tx = x; b.ty = y; b.speed = speed }
  private arrive(b: Body) { return this.until(() => b.tx === null && b.ty === null) }
  private tween(t: number, f: (k: number) => void) {
    let e = 0
    this.every((dt) => { e += dt; const k = Math.min(1, e / t); f(k); return k >= 1 })
    return this.wait(t)
  }
  fadeTo(v: number, t: number) { const a = this.s.fade; return this.tween(t, (k) => { this.s.fade = a + (v - a) * k }) }
  // keep `b` walking `gap` ahead of `of`, never further; stop when told
  private pace(b: Body, of: Body, gap: number, y?: number, max = 1.15) {
    const key = {}
    ;(b as any).paceKey = key
    this.every(() => {
      if ((b as any).paceKey !== key) return true
      const target = of.x + gap
      if (b.x < target - 3) { b.tx = target; if (y !== undefined) b.ty = y; b.speed = Math.max(WALK * 0.4, Math.min(WALK * max, (target - b.x) * 2.4)) }
      else if (b.tx !== null && b.x >= target - 3) { b.tx = null; if (b.ty === null) this.s.stand(b) }
      if (b.tx === null && b.ty === null) this.s.stand(b)
    })
  }
  private unpace(b: Body) { (b as any).paceKey = null; b.tx = null; b.ty = null }
  private idleHint() {
    let on = true
    this.every(() => { if (!on) { this.h.hint(null); return true } this.h.hint(this.control && this.idle > 3 && !this.dialogOpen ? 'move' : null) })
    return () => { on = false; this.h.hint(null) }
  }
  private follow(f: () => number) { const key = {}; (this as any).camKey = key; this.every(() => { if ((this as any).camKey !== key) return true; this.s.camT.x = f() }) }
  private unfollow() { (this as any).camKey = null }

  // ---- S01 ----------------------------------------------------------------------
  async s01() {
    const s = this.s
    this.cur = 'S01'; this.h.scene('S01')
    this.flags.clear()
    s.bodies = []; s.drips = []
    s.rain = 1
    s.line = PILLARS_IN[1] - 80
    s.fade = 1; s.wipe = 0
    A.rain(1, 0.5); A.room(0.25, 0.4)
    const H = s.add('hojo', 'hojo_idle', 'hojo_walk_key', 220 - 3 * STEP - 260, { step: 'hojo', stepVol: 0.75, stride: STEP / 2, bob: 3, y: MID })
    const K = s.add('king', 'king', 'king', 772 - 700, { step: 'shoe', stepVol: 0.55, stride: STEP / 2, bob: 1.6, y: MID })
    const W = s.add('ward', 'wonryeong', 'wonryeong', 1017 - 700, { step: 'shoe', stepVol: 0.45, stride: STEP / 2.3, bob: 1.8, y: MID - 4 })
    // black; footsteps: two pairs of dress shoes, then a third.
    // the feet and the empty floor first
    s.camT = { x: 560, y: 790, zoom: 1.5 }; s.snap()
    s.camRate = 0.7
    this.go(K, 772, MID, 300); this.go(W, 1017, MID - 4, 300)
    await this.wait(1.2)
    this.go(H, 220, MID, WALK)
    await this.wait(0.9)
    this.fadeTo(0, 1.8)
    await this.wait(1.0)
    // then the side full shot (the reference frame)
    s.camT = { x: 693, y: BG_H / 2, zoom: 1 }
    await this.arrive(K)
    // the king stops past the line; 원령 one step further, then looks at him
    // (원령's figure is drawn looking back); the king does not look back
    await this.arrive(W)
    await this.arrive(H)
    await this.wait(0.9)
    await this.say('원령', '왜요?')
    await this.say('왕', '좀 천천히 가자꾸나.')
    // control. The camera stays where it is.
    s.camRate = 2
    this.control = true
    const hintOff = this.idleHint()
    await this.until(() => K.x - H.x <= STEP + 12)
    hintOff()
    // the king walks; 원령 waits a beat (its eyes on him, then on 호조's feet), then follows
    this.pace(K, H, 3 * STEP, MID)
    await this.wait(0.7)
    this.pace(W, K, 245, MID - 4, 1.45)
    this.follow(() => Math.max(693, (H.x + K.x) / 2 + 140))
    // ---- the second stretch: the sunlit bay between two pillars
    const bay0 = PERIOD + PILLARS_IN[1], bay1 = 2 * PERIOD
    await this.until(() => K.x >= bay0 + 90)
    // 원령 goes round to the king's outer side, its back to 호조, and whispers
    this.unpace(W)
    this.go(W, K.x + 215, OUTER, WALK * 1.5)
    await this.arrive(W)
    this.pace(W, K, 215, OUTER, 1.45)
    await this.say('원령', '저 문까지, 먼저 말 거는 쪽이 지는 거예요.', { auto: 3.2 })
    await this.say('왕', '나하고 호조가?', { auto: 2.4 })
    // 원령 nods, one finger up; the king shuts his mouth, glances at 호조 (no pictures yet: a held beat)
    await this.wait(0.9)
    // nobody speaks until the second pillar: at most 3 s
    const t0 = s.t
    await this.until(() => K.x >= bay1 || s.t - t0 >= 3)
    this.flags.add('called')
    await this.say('왕', '호조.', { auto: 1.6 })
    await this.say('호조', '예, 전하.', { auto: 1.6 })
    await this.say('원령', '아버지가 지셨어요.', { auto: 2 })
    // the king stops and turns to 원령. Control off. 호조 goes one step past and stops
    this.control = false
    this.unpace(K); this.unpace(W)
    s.stand(K); s.stand(W)
    this.unfollow()
    const past = Math.max(H.x + 40, K.x + 110)
    this.go(H, past, INNER, WALK)
    s.camT.x = K.x + 60
    await this.arrive(H)
    await this.say('왕', '이름만 불렀는데도?')
    await this.say('원령', '대답까지 들으셨잖아요.')
    await this.say('왕', '……내가 대답도 들었나?')
    // the king looks at 호조; 호조 looks the way the king was going
    await this.wait(0.8)
    await this.say('호조', '예.')
    // 원령 swallows a laugh
    A.swallowLaugh(s.pan(W.x))
    await this.wait(0.9)
    // the king walks on. Control on. 호조 speaks first when within a step
    this.go(K, K.x + 6 * STEP, MID, WALK * 0.85)
    this.pace(W, K, 215, OUTER, 1.45)
    this.control = true
    this.follow(() => Math.max(H.x, K.x) + 120)
    await this.wait(0.6)
    this.pace(K, H, 3 * STEP, MID)
    await this.until(() => Math.abs(K.x - H.x) <= STEP + 12 && H.x < K.x + 40)
    await this.say('호조', '무슨 일이십니까.', { auto: 2 })
    await this.say('왕', '응?', { auto: 1.2 })
    await this.say('호조', '부르셨잖습니까.', { auto: 2 })
    // the king smiles at last; two fingers on the sleeve, a little inward:
    // 호조 is drawn in from the eaves' side to the inner side, by the king
    this.unpace(K)
    const was = { x: H.x, y: Math.min(H.y, OUTER + 4) }
    this.control = false
    A.sleeve(s.pan(H.x))
    this.go(H, H.x + 30, INNER, WALK * 0.5)
    this.go(K, H.x + 110, MID, WALK * 0.6)
    await this.arrive(H)
    this.control = true
    // from now the king walks beside 호조, at his pace; 원령 on the other side
    this.pace(K, H, 110, MID, 1.35)
    this.pace(W, K, 215, OUTER, 1.45)
    this.follow(() => H.x + 300)
    // as they pass the side pillar, the eave's water falls where he was walking
    // the next pillar ahead (the side pillar)
    const pillars: number[] = []
    for (let k = 0; k < 12; k++) for (const p of PILLARS_IN) pillars.push(k * PERIOD + p)
    const side = pillars.find((p) => p > H.x + 420)!
    await this.until(() => H.x >= side - 60)
    if (!this.flags.has('drip')) {
      this.flags.add('drip')
      const d = { x: Math.max(was.x, H.x - 120), y: was.y, t: 0 }
      s.drips.push(d)
      setTimeout(() => A.waterDrop(s.pan(d.x)), 550)
      // the camera lags half a beat so the spot is seen
      this.unfollow()
      s.camT.x = d.x + 380
      await this.wait(1.3)
      this.follow(() => H.x + 300)
    }
    await this.say('왕', '이쪽으로 걸으라고.', { auto: 2.2 })
    await this.wait(1.0)
    await this.say('원령', '오늘도 저기까지만 가십니까?', { auto: 2.4 })
    await this.say('호조', '예. 문 앞까지입니다.', { auto: 2.2 })
    await this.until(() => H.x >= side + 520)
    // a far door slams. The three footsteps stop at different times. Control off.
    if (!this.flags.has('slam')) { this.flags.add('slam'); A.doorSlam(true, 0.95) }
    this.control = false
    this.unpace(K); this.unpace(W); this.unfollow()
    this.go(K, K.x + 40, K.y, WALK * 0.7)
    this.go(W, W.x + 90, W.y, WALK * 0.7)
    s.stand(H); H.tx = null
    await this.wait(1.2)
    // 호조 steps forward first. A near pillar covers the screen: cut.
    this.go(H, H.x + STEP, H.y, WALK)
    s.camT.x = H.x + 260
    await this.wait(0.45)
    await this.tween(0.75, (k) => { s.wipe = k })
  }

  // after S01: the review build ends here (the next scenes wait for their art)
  async afterS01() {
    this.cur = 'END'; this.h.scene('END')
    this.s.fade = 1; this.s.wipe = 0
    A.rain(0.35, 1.5)
    this.h.ending()
  }

  async play(from = 'S01') {
    void from
    await this.s01()
    await this.afterS01()
  }
}
