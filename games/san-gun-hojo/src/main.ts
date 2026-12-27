// 《무화비즘 : 산군 호조》 — the director's review build: S01 on Astra's art.
import './style.css'
import { Input } from './input'
import { loadArt } from './art'
import { Stage } from './stage'
import { Director } from './director'
import * as A from './audio'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('cv')
document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches)

const input = new Input($('game'), $('b-parry'), $('b-strike'), $('stick'), $('knob'))
let stage: Stage | null = null
let dir: Director | null = null
let paused = false
let started = false
const hint = $('hint'), pad = $('pad')
const perf = { frames: 0, slow: 0, worst: 0 }

loadArt((k) => { $('load-bar').style.width = Math.round(k * 100) + '%' }).then((art) => {
  stage = new Stage(canvas, art)
  stage.resize()
  dir = new Director(stage, input, {
    hint(k) {
      const touch = document.body.classList.contains('touch')
      hint.innerHTML = k === 'move' ? (touch ? '<span class="arrow">›</span>' : '<kbd>D</kbd><span class="arrow">›</span>') : ''
      hint.classList.toggle('on', !!k)
    },
    ending() {
      const end = $('end')
      end.classList.add('on')
      document.body.classList.remove('playing')
      setTimeout(() => end.classList.add('title'), 700)
      setTimeout(() => end.classList.add('btns'), 1800)
    },
    scene(id) { H.scene = id },
  })
  $('load').classList.add('done')
  const go = $<HTMLButtonElement>('go')
  go.disabled = false
  go.textContent = '시작'
  H.ready = true
  requestAnimationFrame(frame)
}).catch((e) => {
  $('go').textContent = '그림을 불러오지 못했습니다'
  console.error(e)
})

let last = performance.now()
function frame(now: number) {
  let dt = (now - last) / 1000
  last = now
  if (started) { perf.frames++; if (dt > 1 / 40) perf.slow++; perf.worst = Math.max(perf.worst, dt) }
  if (dt > 0.05) dt = 0.05
  if (stage && dir) {
    if (!paused && started) { dir.update(dt); stage.update(dt) }
    pad.classList.toggle('on', started && !paused && dir.control)
    stage.draw()
  }
  requestAnimationFrame(frame)
}
addEventListener('resize', () => stage?.resize())

// ---- reading lines, pausing ------------------------------------------------------
const READ = ['Enter', 'Space', 'KeyJ', 'KeyK', 'KeyZ', 'KeyX', 'NumpadEnter']
input.onAny = (code) => { if (started && !paused && dir?.dialogOpen && READ.includes(code)) dir.read() }
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (started && !$('end').classList.contains('on')) togglePause(); e.preventDefault() }
  if (!started && (e.code === 'Enter' || e.code === 'Space') && $('start').classList.contains('on')) { e.preventDefault(); begin() }
})
$('game').addEventListener('pointerdown', (e) => {
  if ((e.target as HTMLElement).closest('button')) return
  if (e.pointerType !== 'mouse') document.body.classList.add('touch')
  if (started && !paused && dir?.dialogOpen) dir.read()
})
$('pause-btn').addEventListener('click', () => togglePause())

function togglePause(on = !paused) {
  paused = on
  $('pause').classList.toggle('on', on)
  input.enabled = !on
  A.suspendAudio(on)
  if (on) input.clear()
  $('pause').querySelector('[data-a=sound]')!.textContent = A.isMuted() ? '소리 켜기' : '소리 끄기'
}
$('pause').addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest('button')?.dataset.a
  if (!a) return
  if (a === 'resume') togglePause(false)
  if (a === 'retry' || a === 'first') { togglePause(false); restart() }
  if (a === 'sound') { A.setMuted(!A.isMuted()); togglePause(true) }
  if (a === 'exit') leave()
})

function restart() {
  if (!dir) return
  dir.stop()
  $('end').classList.remove('on', 'title', 'btns')
  document.body.classList.add('playing')
  dir.play()
}
function leave() { location.href = new URL('../../', location.href).href }

function begin() {
  if (started || !dir) return
  A.initAudio()
  started = true
  $('start').classList.remove('on')
  document.body.classList.add('playing')
  dir.play()
}
$('go').addEventListener('click', begin)
$('again').addEventListener('click', () => { A.initAudio(); restart() })
$('leave').addEventListener('click', leave)

// for the tests: read-only state
const H: any = {
  scene: '', ready: false, perf,
  get stage() { return stage }, get dir() { return dir }, input,
  get paused() { return paused }, begin, restart,
}
;(window as any).__hojo = H
