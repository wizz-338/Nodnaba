import { loadAssets } from './core/Assets.js'
import { Game } from './core/Game.js'

const canvas = document.getElementById('screenGame')
loadAssets().then((A) => {
  const G = new Game(canvas, A); window.__wh = G          // (read by the tests)
  document.getElementById('load').remove()
  let then = performance.now(), slow = 0
  const tick = (now) => { const dt = Math.min(0.05, Math.max(0, (now - then) / 1000)); then = now; G.frame(dt); requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}).catch((e) => { console.error(e); document.getElementById('load').textContent = '불러오지 못했습니다. 새로고침해 주세요.' })
