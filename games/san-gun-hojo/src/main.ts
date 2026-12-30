import { Input } from './input'
import { loadArt } from './art'
import { Stage } from './stage'
import { Director } from './director'
import * as A from './audio'
import { C } from './config'
const el = (id: string) => document.getElementById(id)!
const show = (id: string, on: boolean) => {
  el(id).hidden = !on
}
const label = (node: Element, text: string) => {
  if (node.textContent !== text) node.textContent = text
}
const input = new Input(el('game'), el('b-parry'), el('b-strike'), el('stick'), el('knob'))
input.enabled = false
const d = new Director()
let stage: Stage,
  paused = false,
  last = 0,
  acc = 0
let touch = matchMedia('(any-pointer:coarse)').matches
document.body.classList.toggle('touch', touch)
const chapters = ['', '회랑', '폐위', '왕에게 닿기', '낯선 이', '거래', '문 앞까지']
const buttons = ['go', 'quick'] as const
const canPause = () => !['title', 'lost', 'end'].includes(d.mode)
function sync() {
  const fighting = d.mode === 'fight',
    walking = d.mode === 'walk'
  const open = d.sim?.result === 'open'
  const playable = (walking || fighting) && !paused
  if (input.enabled !== playable) {
    input.clear()
    input.enabled = playable
  }
  input.setChoosing(!!d.sim?.choose)
  show('start', d.mode === 'title')
  show('pad', playable)
  show('pause', paused)
  show('pauseBtn', canPause() && !paused)
  show('end', d.mode === 'lost' || d.mode === 'end')
  show('say', !!d.line && !paused)
  show('hint', playable)
  label(el('chain'), playable && d.sim?.chain === 2 && d.sim.t < d.sim.chainUntil ? '2연타' : '')
  el('pad').classList.toggle('walk', walking || open)
  document.body.classList.toggle('prompt', d.ready)
  document.querySelector('header')!.hidden = !canPause() || paused
  label(el('chapter'), '0' + d.scene + '　/　' + chapters[d.scene])
  label(el('goal'), d.goal())
  label(
    el('hp'),
    d.sim && !open
      ? '호조　' + '◆'.repeat(Math.max(0, d.sim.hojo.hp)) + '◇'.repeat(Math.max(0, 6 - d.sim.hojo.hp))
      : '',
  )
  label(el('hint'), d.hint(touch))
  el('hint').classList.toggle('ready', d.ready)
  if (d.line) {
    label(el('say').querySelector('b')!, d.line[0])
    label(el('say').querySelector('span')!, d.line[1])
  }
  if (d.mode === 'lost' || d.mode === 'end') {
    const lost = d.mode === 'lost'
    label(document.querySelector('#end h2')!, lost ? '다시 일어서기' : '제일장  끝')
    label(
      document.querySelector('#end p')!,
      lost
        ? '금빛 신호가 뜨면 반격하고, 방향을 골라 밀어내세요.'
        : '무화비즘에 합류한 세 번째 사람, 산군 호조.',
    )
    label(el('again'), lost ? '전투 재시작' : '처음부터')
  }
}
function start(id: number) {
  if (!stage) return
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  A.initAudio()
  paused = false
  input.clear()
  d.reset(id)
  sync()
}
function pause(on: boolean) {
  if (!canPause()) return
  paused = on
  input.clear()
  A.suspendAudio(on)
  sync()
}
el('pauseBtn').onpointerdown = (ev) => {
  if (ev.pointerType === 'mouse') return
  ev.preventDefault()
  ev.stopPropagation()
  pause(true)
}
el('pauseBtn').onclick = () => pause(true)
el('resume').onclick = () => {
  el('resume').blur()
  pause(false)
}
el('retry').onclick = () => start(d.scene)
el('go').onclick = () => start(1)
el('quick').onclick = () => start(3)
el('again').onclick = () => start(d.mode === 'lost' ? d.scene : 1)
el('sound').onclick = () => {
  A.setMuted(!A.isMuted())
  label(el('sound'), A.isMuted() ? '소리 켜기' : '소리 끄기')
}
document.querySelectorAll<HTMLButtonElement>('.home').forEach((b) => (b.onclick = () => start(0)))
addEventListener('keydown', (e) => {
  if (e.repeat || ((e.target as HTMLElement).closest('button') && e.code === 'Enter')) return
  if (e.code === 'Escape' || e.code === 'KeyP') pause(!paused)
  if (paused || !['Space', 'Enter', 'NumpadEnter'].includes(e.code)) return
  e.preventDefault()
  if (d.mode === 'title') start(1)
  else if (d.mode === 'line') {
    d.read()
    sync()
  } else if (d.mode === 'lost' || d.mode === 'end') el('again').click()
})
el('wide').onclick = async () => {
  try {
    if (document.fullscreenElement) {
      screen.orientation.unlock?.()
      await document.exitFullscreen()
      return
    }
    await document.documentElement.requestFullscreen()
    const orientation = screen.orientation as ScreenOrientation & { lock?: (s: string) => Promise<void> }
    await orientation?.lock?.('landscape')
  } catch {
    /* inline portrait and landscape both remain playable */
  }
}
if (!document.fullscreenEnabled) el('wide').hidden = true
document.addEventListener('fullscreenchange', () =>
  label(el('wide'), document.fullscreenElement ? '전체화면 종료' : '가로 전체화면'),
)
el('game').addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' && !touch) {
    touch = true
    document.body.classList.add('touch')
  }
  if (!paused && d.mode === 'line' && !(e.target as HTMLElement).closest('#pauseBtn, .panel')) {
    e.preventDefault()
    d.read()
    sync()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(true)
})
addEventListener('resize', () => {
  stage?.resize()
  input.clear()
})
function draw() {
  const st = stage,
    g = st.g,
    s = d.sim
  st.background(d.time, d.cam, d.scene >= 2 && d.scene < 6)
  st.door(d.scene, d.party.length > 2)
  const target = d.enemy
  const actors = d.actors.sort((a, b) => a.y - b.y)
  for (const actor of actors) {
    st.actor(actor, d.time, actor === target, !!s && !s.result, s?.kick)
    const x = st.sx(actor.x),
      y = st.sy(actor.y) - 93
    if (actor === target && target) {
      if (target.role !== 'stranger') {
        st.rect(x - 13, y, 26, 4, '#121223')
        st.rect(x - 12, y + 1, (24 * target.hp) / target.max, 2, '#fa8758')
      }
      if (target.st === 'windup') {
        const c = d.ready ? '#ffda67' : '#ff653a'
        st.rect(x - 2, y - 13, 4, 7, c)
        st.rect(x - 2, y - 5, 4, 3, c)
        st.rect(x - 13, y + 3, 26 * Math.max(0, 1 - d.remaining(target) / 0.8), 1, c)
      }
    }
    if ((actor.role === 'king' && s?.result === 'open') || (d.mode === 'walk' && actor === d.party[1])) {
      for (let i = 0; i < 4; i++)
        st.rect(x - 4 + i, y - 5 + i + Math.sin(d.time * 5) * 2, 9 - 2 * i, 1, '#ffdf82')
    }
  }
  if (d.scene === 1 && d.phase === 0 && d.mode === 'line' && d.party[0].x > 705) {
    const x = st.sx(746)
    st.rect(x, (d.time * 128) % st.floor, 2, 10, '#b8f9fc')
    st.rect(x - 4, st.floor, 9, 1, '#b8f9fc')
  }
  if (s?.choose) {
    const x = st.sx(s.hojo.x),
      y = st.sy(s.hojo.y) - 54
    st.rect(x - 20, y - 54, (40 * s.choose.t) / s.choose.max, 2, '#79ffe4')
    for (let i = 1; i < 8; i++)
      st.rect(x + i * 5 * s.choose.aim.x, y + i * 5 * s.choose.aim.y, 3, 3, '#99ffed')
  }
  // A brief pair of cobalt stripes traces each successful counter.
  if (s?.choose || s?.hojo.st === 'push') {
    const x = st.sx(s.hojo.x),
      y = st.sy(s.hojo.y)
    const side = s.hojo.face
    for (let j = 0; j < 3; j++)
      for (let i = 1; i <= 23; i++) {
        const t = i / 23,
          offset = side * (i - 24)
        st.rect(
          x + offset,
          y - 62 + j * 7 - 6 * Math.sin(t * 2.6),
          1,
          1 + 2 * t,
          j === 1 ? '#2561e6' : '#59e7ff',
        )
      }
  }
  for (const q of d.sparks) {
    const a = (d.time - q.t) / 0.3
    for (let i = 0; i < 16; i++) {
      const r = (16 + (i % 4) * 8) * a
      st.rect(
        st.sx(q.x) + Math.cos(i * 2.4) * r,
        st.sy(q.y) - 51 + Math.sin(i * 2.4) * r,
        4 - 3 * a,
        2 - a,
        q.color,
      )
    }
  }
  if (s?.hojo.st === 'hurt') {
    g.fillStyle = '#ff321620'
    g.fillRect(0, 0, st.w, st.h)
  }
}
function frame(now: number) {
  acc += Math.min(0.08, (now - last) / 1000)
  last = now
  while (acc >= C.step) {
    if (!paused) {
      d.update(C.step, input.intent(C.step))
      input.setChoosing(!!d.sim?.choose)
    }
    acc -= C.step
  }
  sync()
  draw()
  requestAnimationFrame(frame)
}
sync()
loadArt()
  .then((art) => {
    stage = new Stage(el('cv') as HTMLCanvasElement, art)
    for (const id of buttons) (el(id) as HTMLButtonElement).disabled = false
    label(el('go'), '이야기 시작')
    Object.assign(window, {
      __hojo: {
        dir: d,
        stage,
        get scene() {
          return d.scene
        },
        get paused() {
          return paused
        },
      },
    })
    requestAnimationFrame(frame)
  })
  .catch((err) => {
    label(el('go'), '불러오기 실패 · 새로고침')
    console.error(err)
  })
