import * as Snd from '../core/Audio.js'
import { isOn, toggle } from '../core/Audio.js'
const $ = (id) => document.getElementById(id)
const set = (e, s) => { if (e.textContent !== s) e.textContent = s }

// the little there is on the screen: pay, the way to use the thing at hand, menus
export class Hud {
  constructor(G) {
    this.G = G; this.noteT = 0; this.slipT = 0
    $('action').onclick = () => G.act(); $('mapBtn').onclick = () => G.toggleMap(); $('boards').onclick = () => G.toggleEdit()
    $('sound').onclick = () => { toggle(); this.sound() }; $('slip').onclick = () => this.closeSlip(); this.sound()
    for (const b of document.querySelectorAll('button')) b.addEventListener('keydown', (e) => { if (['Space', 'Enter'].includes(e.code)) e.preventDefault() })
  }
  sound() { set($('sound'), isOn() ? '소리 끄기' : '소리 켜기') }
  say(s, d = 2) { set($('note'), s); $('note').classList.add('on'); this.noteT = d }
  slip(s, n) {
    $('slip').innerHTML = ''; const row = (a, b, c = '') => { const d = document.createElement('div'); d.className = c; const x = document.createElement('span'), y = document.createElement('span'); x.textContent = a; y.textContent = b; d.append(x, y); $('slip').append(d) }
    row(n === 1 ? '첫 입고 급여' : `${n}번째 입고 급여`, '', 'head'); row(`기본 급여 · 상자 ${s.n}`, `${s.base.toLocaleString()}원`); row(`검수 수당${s.exact ? ' · 정확 ' + s.exact : ''}`, `${s.bonus.toLocaleString()}원`); row('합계', `${s.total.toLocaleString()}원`, 'sum')
    $('slip').classList.add('on'); this.slipT = 6; for (let i = 0; i < 4; i++) setTimeout(() => Snd.sfx.coin(i), 260 + i * 90)
  }
  closeSlip() { if (!this.slipT) return false; this.slipT = 0; $('slip').classList.remove('on'); return true }
  update(dt) {
    const G = this.G, S = G.S, W = S.work, left = G.delivery.left(), all = W.boxes.length
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) $('note').classList.remove('on')
    if (this.slipT > 0 && (this.slipT -= dt) <= 0) { this.slipT = 0; $('slip').classList.remove('on') }
    const name = W.n === 1 ? '첫 입고' : `${W.n}번째 입고`
    set($('job'), W.phase === 'road' ? '다음 트럭 오는 중' : W.phase === 'waiting' ? `${name} 도착` : W.phase === 'leaving' ? `${name} 완료` : `${name}  ${all - left}/${all}`)
    set($('cash'), `${G.economy.shown.toLocaleString()}원`)
    $('boards').hidden = !(S.done >= 2) || G.map || !!G.game || S.order === 'held'; set($('boards'), G.edit ? '배치 완료' : '바닥 꾸미기')
    set($('mapBtn'), G.map ? '닫기' : '지도'); $('mapBtn').hidden = !!G.game
    const o = G.focus || G.main; $('action').hidden = !o || G.map || G.edit || !!G.game || !!G.active; if (o) set($('action'), o.label)
    const T = G.touch, first = !S.events.first
    const h = G.map ? '가고 싶은 곳을 선택' : G.edit ? `남은 판자 ${16 - S.panels.length}장  ·  바닥을 눌러 설치 / 회수` : G.game ? 'ESC  나중에 하기' : S.order === 'held' ? '이동해서 매트 놓을 자리 선택' : first ? (T ? '바닥 터치로 이동  ·  길게 끌어 걷기' : 'WASD · 클릭  이동     Shift  달리기     E  상호작용     M  지도') : ''
    set($('help'), G.game && T ? '' : h); $('help').hidden = !$('help').textContent
  }
}
