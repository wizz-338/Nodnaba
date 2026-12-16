// MORDY: Endless Hunt — boot, loading bar, the loop, pause and save.
import '@fontsource/jua/400.css'
import { Game } from './game'
import { renderWeaponIcons } from './icons'
import { UI } from './ui'
import { Input } from './input'
import { loadSave, freshSave, loadSettings } from './save'
import { initAudio, setSound, suspendAudio } from './audio'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const fill = $('load-fill'), text = $('load-text')
const step = (k: number, label: string) => new Promise<void>((res) => {
  fill.style.width = `${Math.round(k * 100)}%`
  text.textContent = label
  requestAnimationFrame(() => setTimeout(res, 0))
})

async function boot() {
  // nothing on the page may scroll or zoom while playing
  document.addEventListener('touchmove', (e) => { if (!(e.target as HTMLElement).closest?.('.card')) e.preventDefault() }, { passive: false })
  document.addEventListener('gesturestart', (e) => e.preventDefault())

  await step(0.05, '설정 확인…')
  const settings = loadSettings()
  const save = loadSave() ?? freshSave()
  const resumed = save.time > 1
  const input = new Input($('game'), $('joy'), $('knob'))
  input.enabled = false
  let game: Game
  try {
    game = new Game($('cv') as HTMLCanvasElement, save, settings, input, $('floats'))
  } catch (e) {
    text.textContent = '이 브라우저에서 WebGL을 쓸 수 없습니다.'
    throw e
  }
  game.resize(innerWidth, innerHeight)
  await step(0.15, '지형 만드는 중…')
  game.buildTerrain()
  await step(0.4, '숲과 바위 심는 중…')
  game.buildDecor()
  await step(0.6, '몬스터 깨우는 중…')
  game.buildTargets()
  renderWeaponIcons(game.renderer)
  const ui = new UI(game, settings)
  game.ui = ui
  await step(0.8, '그래픽 준비 중…')
  // compile every shader now, not at the first hit
  for (const t of game.targets) t.model.group.visible = true
  try { await game.renderer.compileAsync(game.scene, game.camera) } catch { game.renderer.compile(game.scene, game.camera) }
  game.update(0.016)
  game.render()
  await step(1, resumed ? `이어하기 · 플레이 ${Math.floor(save.time / 60)}분` : '준비 완료')

  const title = $('loading')
  title.classList.remove('booting')
  title.classList.add('ready')
  $('game').classList.add('titling')
  $('title-btns').hidden = false
  const start = $('start')
  start.textContent = resumed ? '이어서 사냥하기' : '사냥 시작'
  $('title-set').onclick = () => ui.openSettings(true)
  let onTitle = true
  const t0 = performance.now()
  let last = t0
  const titleTick = (now: number) => {
    if (!onTitle) return
    requestAnimationFrame(titleTick)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!document.hidden) { game.titleStep(dt, (now - t0) / 1000); game.render() }
  }
  requestAnimationFrame(titleTick)
  start.onclick = () => {
    onTitle = false
    initAudio()
    setSound(settings.sound, settings.volume)
    title.classList.remove('open')
    $('game').classList.remove('titling')
    game.paused = false
    input.enabled = true
    setTimeout(() => $('hint').classList.add('out'), 5000)
    loop(game, ui)
  }
  addEventListener('resize', () => game.resize(innerWidth, innerHeight))
  // leaving the tab: pause, save, hush
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { game.persist(); suspendAudio(true); input.release() } else suspendAudio(false)
  })
  addEventListener('pagehide', () => { if (!(window as any).__mordyNoSave) game.persist() })
  ;(window as any).__mordy = game
}

function loop(game: Game, ui: UI) {
  let last = performance.now()
  let acc = 0, frames = 0
  const tick = (now: number) => {
    requestAnimationFrame(tick)
    let dt = (now - last) / 1000
    last = now
    if (dt > 0.25) dt = 0 // back from a hidden tab: no jump
    dt = Math.min(dt, 0.05)
    if (!game.paused && !document.hidden) {
      // frame-rate independent: long frames are split in steps
      let left = dt
      while (left > 0) { const s = Math.min(left, 1 / 30); game.update(s); left -= s }
      ui.frame(dt)
    }
    game.render()
    acc += dt; frames++
    if (acc >= 1) { (window as any).__fps = Math.round(frames / acc); acc = 0; frames = 0 }
  }
  requestAnimationFrame(tick)
}

boot()
