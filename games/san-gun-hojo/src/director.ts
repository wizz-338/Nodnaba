import type { Actor } from './stage'
import * as A from './audio'
import { Sim, type Ent, type Intent } from './sim'
import { KING, S03, S04 } from './fights'
import { C } from './config'
export type Mode = 'title' | 'walk' | 'line' | 'fight' | 'cut' | 'lost' | 'end'
type Line = [string, string, (() => void)?]
function actor(role: Actor['role'], x: number, id: number, face: 1 | -1 = 1, y = 105): Actor {
  return { role, x, id, y, face, st: 'idle', t: 0, flash: 0 }
}
export class Director {
  scene = 0
  mode: Mode = 'title'
  time = 0
  phase = 0
  cam = 840
  sim: Sim | null = null
  party: Actor[] = []
  line: Line | null = null
  private lines: Line[] = []
  private next = () => {}
  private timer = 0
  private dest = 0
  private last = new Map<number, { x: number; y: number; d: number }>()
  sparks: { x: number; y: number; t: number; color: string }[] = []
  message = ''
  until = 0
  constructor() {
    this.reset(0)
  }
  reset(id: number) {
    this.scene = id
    this.phase = 0
    this.line = null
    this.lines = []
    this.sim = null
    this.last.clear()
    this.sparks = []
    this.until = 0
    this.message = ''
    A.rain(id ? 0.32 : 0)
    switch (id) {
      case 0:
        this.cam = 840
        this.party = [actor('hojo', 1010, 20)]
        this.mode = 'title'
        break
      case 1:
        this.party = [actor('hojo', 535, 20), actor('king', 755, 21), actor('prince', 844, 22, -1)]
        this.cam = 696
        this.walk(701, () => {
          const [h, k, p] = this.party
          k.face = -1
          this.talk(
            [
              ['왕', '호조야. 이리 좀 와 봐.'],
              ['호조', '예, 전하.'],
              [
                '왕',
                '이쪽으로 걷게. 어깨가 다 젖었어.',
                () => {
                  h.x += 19
                  k.st = 'parry'
                  A.sleeve()
                },
              ],
              [
                '원령',
                '아버지도요. 여기 보세요.',
                () => {
                  A.waterDrop()
                  k.st = 'idle'
                  k.face = 1
                },
              ],
              ['왕', '……그러네.'],
              ['원령', '호조, 오늘은 안까지 같이 가요.'],
              ['호조', '문 앞까지만 모시겠습니다.'],
            ],
            () => {
              p.face = 1
              this.phase = 1
              this.walk(1050, () => this.reset(2))
            },
          )
        })
        break
      case 2:
        this.cam = 1120
        this.party = [
          actor('hojo', 988, 20),
          actor('king', 1060, 21),
          actor('prince', 1130, 22),
          actor('commander', 1280, 23, -1),
        ]
        A.doorSlam()
        this.talk(
          [
            ['지휘관', '빗장 걸어. 아무도 들이지 마라.'],
            ['왕', '누구의 명이냐.'],
            ['지휘관', '이제 전하의 명을 받는 자는 없습니다.'],
            ['호조', '누구의 명이냐고 물으셨다.'],
            [
              '원령',
              '아버지?',
              () => {
                A.bigImpact()
                this.party[1].st = 'hurt'
                this.party[1].x = 1090
                this.party[2].face = -1
              },
            ],
            ['왕', '원령아. 저 문으로. 어서.'],
            [
              '호조',
              '왕자님을 모셔라!',
              () => {
                this.party[2].face = 1
                this.party[3].x = 1190
                this.party[3].y = 175
              },
            ],
          ],
          () => this.cut(0.85, () => this.reset(3)),
        )
        break
      case 3:
      case 4: {
        this.mode = 'fight'
        this.cam = id === 3 ? 1140 : 1160
        this.party = [{ ...actor('king', KING.x, 21, -1, KING.y), st: 'hurt' }]
        const s = (this.sim = new Sim(id === 3 ? S03 : S04))
        // Short public chapter. Every successful redirect makes progress.
        for (const e of s.foes()) {
          if (e.role === 'blocker') e.max = e.hp = 3
          if (e.role === 'commander') e.max = e.hp = 5
        }
        s.hojo.face = id === 3 ? 1 : -1
        break
      }
      case 5:
        this.cam = 940
        this.party = [actor('hojo', 820, 20), actor('stranger', 966, 23, -1)]
        A.rain(0.09)
        A.slideDoor()
        this.talk(
          [
            ['낯선 이', '왕은 죽었어.'],
            ['호조', '……왕자님은 어디 계시지?'],
            ['낯선 이', '건너편에 있어.'],
            ['호조', '문 열어.'],
            [
              '원령',
              '호조?',
              () => {
                A.slideDoor()
                this.party[1].x = 915
                this.party.push(actor('prince', 1130, 22, -1))
              },
            ],
            ['호조', '예. 잠시만 기다리십시오.'],
            ['호조', '아까 왜 날 막았지?'],
            ['낯선 이', '널 데리러 왔으니까.'],
            ['호조', '어디로.'],
            ['낯선 이', '무화비즘.'],
            ['호조', '넌 누구지?'],
            ['스루이', '스루이.'],
            ['호조', '내가 가면 왕자님은 누가 지키지?'],
            ['스루이', '내가.'],
            ['호조', '내가 저 문을 나서면 네가 곁에 있어야 해.'],
            ['스루이', '약속하지.'],
            ['호조', '그럼 가자. 왕자님부터 모셔다 드리고.'],
          ],
          () => this.reset(6),
        )
        break
      case 6:
        this.party = [actor('hojo', 535, 20), actor('prince', 755, 22), actor('stranger', 454, 23)]
        this.cam = 650
        this.walk(701, () => {
          this.phase = 1
          this.walk(940, () =>
            this.talk(
              [
                [
                  '원령',
                  '오늘도 문 앞까지예요?',
                  () => {
                    this.party[1].face = -1
                  },
                ],
                [
                  '호조',
                  '예.',
                  () => {
                    this.party[2].face = 1
                  },
                ],
              ],
              () => {
                this.phase = 2
                this.party[0].face = -1
                this.cut(4.6, () => {
                  this.mode = 'end'
                  A.rain(0)
                })
              },
            ),
          )
        })
    }
  }
  private walk(x: number, done: () => void) {
    this.mode = 'walk'
    this.dest = x
    this.next = done
  }
  private cut(t: number, done: () => void) {
    this.mode = 'cut'
    this.timer = t
    this.next = done
  }
  private talk(lines: Line[], done: () => void) {
    this.mode = 'line'
    this.lines = lines
    this.next = done
    this.read()
  }
  read() {
    if (this.mode !== 'line') return
    this.line = this.lines.shift() ?? null
    if (!this.line) this.next()
    else this.line[2]?.()
  }
  get actors(): Actor[] {
    return [...this.party, ...(this.sim?.ents ?? [])]
  }
  get enemy() {
    return this.sim
      ?.foes()
      .find((e) => e.hp > 0 && ['blocker', 'commander', 'stranger'].includes(e.role) && e.st !== 'post')
  }
  remaining(e: Ent) {
    if (e.kind === 'hojo' || e.st !== 'windup') return Infinity
    const w = C.kinds[e.kind].windup
    return w[e.combo % w.length] - e.t
  }
  get ready() {
    const e = this.enemy
    return !!e && this.remaining(e) < 0.24
  }
  goal() {
    const s = this.sim
    if (this.mode === 'walk')
      return this.phase
        ? '문 앞까지 동행하라'
        : this.scene === 1
          ? '왕 곁으로 이동하라'
          : '원령 곁으로 이동하라'
    if (this.mode !== 'fight' || !s) return ''
    if (s.result === 'open') return '왕에게 다가가라'
    if (s.choose) return '밀어낼 방향을 골라라'
    if (this.scene === 4) return '낯선 이의 저지를 뚫어라　' + s.duel.exchanges + '/2'
    return s.stats.yields ? '지휘관을 물리쳐라' : '왕에게 가는 길을 열어라'
  }
  hint(touch: boolean) {
    const s = this.sim
    const move = touch ? '왼쪽 원을 오른쪽으로 밀기' : 'D 또는 → 로 이동'
    if (this.mode === 'walk') return move
    if (!s || this.mode !== 'fight') return ''
    if (s.result === 'open') return s.hojo.x > KING.x ? '← 왕 곁으로' : '왕 곁으로 →'
    if (s.choose) return touch ? '원하는 방향으로 밀기' : '방향키로 밀기 · ↑ ↓ 벽 충돌'
    if (this.ready) return touch ? '지금 반격!' : '지금 J 또는 Space!'
    if (this.until > this.time) return this.message
    if (this.enemy && ['down', 'recover', 'skid'].includes(this.enemy.st))
      return touch ? '다가가서 타격' : '접근 후 K 타격'
    return touch ? '타격 두 번 · 금빛에 반격' : 'WASD 이동 · K 두 번 연타 · 금빛에 J 반격'
  }
  update(dt: number, input: Intent) {
    this.time += dt
    const [h, k, p] = this.party
    if (this.mode === 'cut') {
      if (this.scene === 2) {
        p.x += dt * 510
        k.x += dt * 80
        h.x += dt * 42
      }
      if (this.scene === 6) {
        // The same interval behind Wonryeong that Hojo kept in the corridor.
        if (this.timer < 4) h.x -= dt * 158
        if (this.timer < 3.45) {
          k.face = 1
          k.x += dt * 115
        }
        if (this.timer < 3.2) {
          p.x = Math.min(k.x - 70, p.x + dt * 230)
          this.cam += (k.x - 80 - this.cam) * dt * 2
        }
      }
      if ((this.timer -= dt) <= 0) this.next()
    } else if (this.mode === 'walk') {
      const dx = Math.max(490 - h.x, Math.min(this.dest - h.x, input.mx * 166 * dt))
      if (dx) h.face = dx < 0 ? -1 : 1
      h.x += dx
      if (this.phase) {
        k.x += dx
        if (this.scene === 1) p.x += dx
        else p.x += dx * 0.88
      }
      this.cam += (h.x + (this.phase ? 56 : 110) - this.cam) * dt * 5
      if (h.x >= this.dest) this.next()
    } else if (this.mode === 'fight' && this.sim) this.fight(this.sim, dt, input)
    for (const e of this.actors) {
      const old = this.last.get(e.id)
      const dist = old ? Math.hypot(old.x - e.x, old.y - e.y) : 0
      const moving = dist > 0.03 && dist < 12 && ['move', 'idle', 'aside', 'return', 'yield'].includes(e.st)
      const d = moving ? (old?.d ?? 0) + dist : 0
      e.stride = moving ? d / 9 : undefined
      if ((e.role === 'hojo' || e.role === 'stranger') && Math.floor(d / 36) > Math.floor((old?.d ?? 0) / 36))
        A.step(e.role === 'hojo' ? 'hojo' : 'boot')
      this.last.set(e.id, { x: e.x, y: e.y, d })
    }
    this.sparks = this.sparks.filter((q) => this.time - q.t < 0.3)
  }
  private fight(s: Sim, dt: number, inp: Intent) {
    const h = s.hojo,
      foe = this.enemy
    if (foe && !inp.mx && h.st === 'idle') h.face = foe.x > h.x ? 1 : -1
    if (s.result === 'open' && Math.abs(inp.mx) > 0.08)
      inp.my = Math.max(-1, Math.min(1, (KING.y - h.y) / 32))
    if (s.choose && !inp.aim && s.choose.t === s.choose.max) s.choose.aim = { x: 0, y: -1 }
    // Slow the cue rather than tying the input window to display frame rate.
    if (this.ready && s.lesson !== 1) dt *= 0.52
    if (inp.parry && this.ready) inp.touch = true
    s.update(dt, inp)
    if (this.scene === 4 && !s.result && s.t >= 45) s.result = 'done'
    this.cam +=
      (h.x +
        (s.result === 'open'
          ? 55
          : this.scene === 3
            ? Math.min(158, Math.max(42, (KING.x - h.x) * 0.38))
            : -48) -
        this.cam) *
      dt *
      6
    for (const v of s.events) {
      const type = v.type
      if (type === 'windup') A.windup()
      if (type === 'block') A.block()
      if (type === 'guard') A.guard()
      if (type === 'parry') A.parry()
      if (type === 'push') {
        A.push()
        const e = s.byId(v.id!)
        if (e && e.role !== 'stranger') e.hp = Math.max(0, e.hp - 1)
      }
      if (type === 'wall') A.wallHit()
      if (type === 'hurt') A.hurt()
      if (type === 'hit' || type === 'domino') A.hit()
      if (['hurt', 'wall', 'hit', 'parry', 'domino', 'block'].includes(type)) {
        this.sparks.push({
          x: v.x,
          y: v.y,
          t: this.time,
          color: type === 'parry' ? '#5bfff2' : type === 'hurt' ? '#ff623f' : '#ffdc85',
        })
        this.message = (
          {
            wall: '벽 충돌',
            domino: '연쇄 충돌',
            block: '막힘 · 한 번 더',
            hurt: '피격',
            hit: '적중',
            parry: '반격',
          } as Record<string, string>
        )[type]
        this.until = this.time + 0.6
      }
    }
    s.events.length = 0
    if (s.result === 'lose') {
      this.mode = 'lost'
      return
    }
    if (s.result === 'open' && Math.hypot(h.x - KING.x, h.y - KING.y) < 75) {
      this.sim = null
      this.cam = 1290
      this.party.push(actor('hojo', 1324, 20, 1, 63))
      this.talk(
        [
          ['왕', '……누구냐.'],
          ['호조', '접니다, 전하.'],
          [
            '왕',
            '호조야.',
            () => {
              this.party[0].st = 'parry'
              A.sleeve()
            },
          ],
          ['호조', '예. 제 어깨에 기대십시오.'],
          [
            '낯선 이',
            '그쪽 문은 닫혔어.',
            () => {
              this.party.push(actor('stranger', 1110, 23))
              this.party[1].face = -1
            },
          ],
          ['호조', '그럼 비켜.'],
        ],
        () => this.reset(4),
      )
    } else if (s.result === 'done') {
      this.sim = null
      this.cam = 1260
      this.party.push(actor('hojo', 1300, 20), actor('stranger', 1080, 23))
      this.party[0].st = 'dead'
      A.handFloor()
      this.cut(1.4, () => this.talk([['호조', '전하.']], () => this.reset(5)))
    }
  }
}
