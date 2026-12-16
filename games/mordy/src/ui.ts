// The screen around the game: stats on top, minimap top right, toy slots at
// the bottom, labels over targets, toasts, the boss bar, settings.
import { Game, Target, fmt, statText } from './game'
import { STAT_INFO, StatKey, WEAPONS, WEAPON_ORDER, WeaponId, MAX_SLOTS, MAX_WEAPON_LV, upgradeCost, TARGETS, ZONES, SEALS_NEEDED } from './config'
import { World, X0, Z0, W, H, GATES } from './world'
import { Settings, writeSettings, clearSave } from './save'
import { setSound, sfx } from './audio'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

const WEAPON_FROM: Record<WeaponId, string> = {
  glove: '처음부터', hammer: '킹 슬라임', rod: '반짝이는 바위', yarn: '늑대 우두머리', bell: '버섯왕', ghost: '수정 망령',
}
const SLOT_FROM = ['', '킹 슬라임', '버섯왕', '협곡 거인']
const STAT_ORDER: StatKey[] = ['maxHp', 'atk', 'def', 'aspd', 'regen', 'shards']

export class UI {
  g: Game
  settings: Settings
  labels: { el: HTMLDivElement; bar: HTMLElement; num: HTMLElement; t: Target | null; key: string }[] = []
  mapImg: HTMLCanvasElement
  mapT = 0
  panelSlot = -1
  toastQ: { text: string; kind: string }[] = []
  toastT = 0
  bossT: Target | null = null
  hpBar: HTMLElement
  hpNum: HTMLElement

  constructor(g: Game, settings: Settings) {
    this.g = g
    this.settings = settings
    // labels pool
    const lroot = $('labels')
    for (let i = 0; i < 10; i++) {
      const el = document.createElement('div')
      el.className = 'lb'
      el.style.display = 'none'
      el.innerHTML = '<div class="lb-top"></div><div class="lb-bar"><i></i><b></b></div><div class="lb-rew"></div>'
      lroot.appendChild(el)
      this.labels.push({ el, bar: el.querySelector('i')!, num: el.querySelector('b')!, t: null, key: '' })
    }
    // Mordy's own bar
    const me = document.createElement('div')
    me.className = 'me'
    me.innerHTML = '<div class="me-bar"><i></i><b></b></div>'
    lroot.appendChild(me)
    this.hpBar = me.querySelector('i')!
    this.hpNum = me.querySelector('b')!
    ;(this as any).me = me

    this.mapImg = this.renderMap(g.world)
    this.buildSettings()
    $('gear').addEventListener('click', () => this.openSettings(true))
    $('slots').addEventListener('pointerdown', (e) => e.stopPropagation())
    $('panel').addEventListener('pointerdown', (e) => e.stopPropagation())
    g.input.onKey = (code) => this.key(code)
    this.slots()
    this.stats()
  }

  key(code: string) {
    if (code === 'Escape') {
      if (this.panelSlot >= 0) this.closePanel()
      else this.openSettings($('settings').classList.contains('open') ? false : true)
      return
    }
    const m = /^Digit([1-6])$/.exec(code)
    if (!m) return
    const n = Number(m[1])
    if (this.panelSlot >= 0) {
      // in the panel: number = toy in the list
      const id = WEAPON_ORDER[n - 1]
      if (this.g.save.weapons[id]) { this.g.equip(this.panelSlot, id); sfx.click(); this.openPanel(this.panelSlot) }
    } else if (n <= MAX_SLOTS) this.openPanel(n - 1)
  }

  // ── top: stats
  stats() {
    const s = this.g.save.stats
    $('stats').innerHTML = STAT_ORDER.map((k) => {
      const v = k === 'maxHp' ? fmt(s.maxHp) : k === 'aspd' ? `+${Math.round(s.aspd * 100)}%` : k === 'regen' ? (Math.round(s.regen * 10) / 10).toString() : fmt(s[k])
      return `<span class="chip" id="st-${k}" style="--c:${STAT_INFO[k].color}" title="${STAT_INFO[k].label}"><em>${STAT_INFO[k].icon}</em>${v}</span>`
    }).join('')
    const seals = this.g.save.seals.length
    $('seals').textContent = seals ? '◆'.repeat(seals) + '◇'.repeat(SEALS_NEEDED.length - seals) : ''
  }
  pulse(k: StatKey) {
    const el = $(`st-${k}`)
    if (!el) return
    el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse')
  }

  // ── bottom: toy slots
  slots() {
    const s = this.g.save
    let html = ''
    for (let i = 0; i < MAX_SLOTS; i++) {
      if (i >= s.slots) {
        html += `<button class="slot locked" data-i="${i}"><span class="lock">🔒</span><small>${SLOT_FROM[i]}</small></button>`
        continue
      }
      const id = s.equipped[i]
      html += id
        ? `<button class="slot" data-i="${i}" style="--c:#${WEAPONS[id].color.toString(16).padStart(6, '0')}"><span class="ic">${WEAPONS[id].icon}</span><span class="lv">${s.weapons[id]}</span><span class="key">${i + 1}</span><i class="cd"></i></button>`
        : `<button class="slot empty" data-i="${i}"><span class="ic">＋</span><span class="key">${i + 1}</span></button>`
    }
    $('slots').innerHTML = html
    $('slots').querySelectorAll<HTMLButtonElement>('.slot').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.i)
        sfx.click()
        if (i >= s.slots) { this.toast(`🔒 슬롯 ${i + 1}: ${SLOT_FROM[i]}을(를) 처치하면 열린다`, 'hint'); return }
        this.panelSlot === i ? this.closePanel() : this.openPanel(i)
      })
    })
    if (this.panelSlot >= 0) this.openPanel(this.panelSlot)
  }
  openPanel(i: number) {
    const s = this.g.save
    if (i >= s.slots) { this.toast(`🔒 슬롯 ${i + 1}: ${SLOT_FROM[i]}을(를) 처치하면 열린다`, 'hint'); return }
    this.panelSlot = i
    const cur = s.equipped[i]
    const p = $('panel')
    let head = `<div class="pn-head"><b>슬롯 ${i + 1}</b><button class="pn-x" id="pn-x">✕</button></div>`
    if (cur) {
      const lv = s.weapons[cur]!
      const cost = upgradeCost(lv)
      const can = lv < MAX_WEAPON_LV && s.stats.shards >= cost
      head += `<div class="pn-cur"><span class="ic">${WEAPONS[cur].icon}</span><div><b>${WEAPONS[cur].name} Lv.${lv}</b><p>${WEAPONS[cur].desc}</p></div></div>`
      head += lv < MAX_WEAPON_LV
        ? `<button class="pn-up ${can ? '' : 'off'}" id="pn-up">💎 ${cost} 강화 → Lv.${lv + 1}</button>`
        : `<div class="pn-max">최대 레벨</div>`
    }
    const list = WEAPON_ORDER.map((id, n) => {
      const lv = s.weapons[id]
      if (!lv) return `<button class="pn-w unknown" disabled><span class="ic">${WEAPONS[id].icon}</span><small>${WEAPON_FROM[id]}</small></button>`
      const at = s.equipped.indexOf(id)
      return `<button class="pn-w ${id === cur ? 'on' : ''}" data-w="${id}"><span class="ic">${WEAPONS[id].icon}</span><small>Lv.${lv}${at >= 0 && at !== i ? ` · ${at + 1}번` : ''}</small><em>${n + 1}</em></button>`
    }).join('')
    p.innerHTML = head + `<div class="pn-list">${list}</div>` + (cur && s.slots > 1 ? `<button class="pn-off" id="pn-off">비우기</button>` : '')
    p.classList.add('open')
    $('pn-x').onclick = () => this.closePanel()
    const up = document.getElementById('pn-up')
    if (up) up.onclick = () => { if (!this.g.upgrade(cur!)) this.toast(`💎 수정 조각이 부족하다 (수정 원석·수정 동굴에서)`, 'hint') }
    const off = document.getElementById('pn-off')
    if (off) off.onclick = () => { this.g.equip(i, null); sfx.click() }
    p.querySelectorAll<HTMLButtonElement>('.pn-w[data-w]').forEach((b) => {
      b.onclick = () => { this.g.equip(i, b.dataset.w as WeaponId); sfx.click() }
    })
  }
  closePanel() { this.panelSlot = -1; $('panel').classList.remove('open') }

  toast(text: string, kind = '') {
    if (this.toastQ.length > 4) this.toastQ.shift()
    this.toastQ.push({ text, kind })
  }
  boss(t: Target | null) {
    this.bossT = t
    $('boss').classList.toggle('open', !!t)
    if (t) $('boss-name').textContent = t.def.name
  }
  death(on: boolean) { $('dead').classList.toggle('open', on) }
  victory() {
    const m = Math.floor(this.g.save.time / 60)
    $('win-time').textContent = `플레이 시간 ${m}분`
    $('win').classList.add('open')
    this.g.paused = true
  }

  // ── every frame
  frame(dt: number) {
    const g = this.g
    // toasts: one at a time, quick
    this.toastT -= dt
    if (this.toastT <= 0 && this.toastQ.length) {
      const t = this.toastQ.shift()!
      const el = document.createElement('div')
      el.className = 'toast ' + t.kind
      el.textContent = t.text
      $('toasts').appendChild(el)
      setTimeout(() => el.classList.add('out'), t.kind === 'big' ? 2600 : 2000)
      setTimeout(() => el.remove(), t.kind === 'big' ? 3000 : 2400)
      this.toastT = 0.45
      while ($('toasts').children.length > 3) $('toasts').firstElementChild!.remove()
    }
    // Mordy's bar
    const p = g.p
    const [mx, my, ok] = g.project(p.x, 2.75, p.z)
    const me = (this as any).me as HTMLElement
    me.style.display = ok && !p.dead ? '' : 'none'
    me.style.transform = `translate(${mx}px,${my}px) translate(-50%,-100%)`
    this.hpBar.style.width = `${Math.max(0, (p.hp / g.stats.maxHp) * 100)}%`
    this.hpNum.textContent = fmt(Math.max(0, p.hp))
    $('stat-hp-live')?.replaceChildren(document.createTextNode(`${fmt(p.hp)}`))
    // cooldown sweeps
    document.querySelectorAll<HTMLElement>('#slots .slot .cd').forEach((el) => {
      const i = Number((el.parentElement as HTMLElement).dataset.i)
      const w = g.weapons.find((v) => v.slot === i)
      el.style.transform = `scaleY(${w ? Math.max(0, Math.min(1, w.cd / g.cdOf(w))) : 0})`
    })
    this.updateLabels()
    if (this.bossT) {
      const t = this.bossT
      $('boss-fill').style.width = `${(t.hp / t.def.hp) * 100}%`
      $('boss-num').textContent = `${fmt(t.hp)} / ${fmt(t.def.hp)}`
    }
    this.mapT -= dt
    if (this.mapT <= 0) { this.mapT = 0.1; this.drawMap() }
  }

  updateLabels() {
    const g = this.g, p = g.p
    const near: [number, Target][] = []
    for (const t of g.targets) {
      if (!t.alive || !t.model.group.visible || t.gone) continue
      const d = Math.hypot(t.x - p.x, t.z - p.z)
      const big = t.def.boss || t.def.kind === 'elite' || t.def.kind === 'gate'
      if (d < (big ? 20 : 9.5)) near.push([d - (big ? 8 : 0), t])
    }
    near.sort((a, b) => a[0] - b[0])
    for (let i = 0; i < this.labels.length; i++) {
      const L = this.labels[i]
      const t = near[i]?.[1]
      if (!t) { if (L.t) { L.el.style.display = 'none'; L.t = null } continue }
      const [sx, sy, ok] = g.project(t.x, t.baseY + t.model.height * t.model.group.scale.y + 0.35, t.z)
      if (!ok) { L.el.style.display = 'none'; continue }
      const ttk = g.ttk(t)
      const diff = ttk === Infinity ? 'no' : ttk < 4 ? 'easy' : ttk < 15 ? 'mid' : 'hard'
      const key = `${t.def.id}|${diff}|${g.save.firstKills.length}|${g.save.seals.length}|${g.save.slots}`
      if (L.t !== t || L.key !== key) {
        L.t = t
        L.key = key
        const def = t.def
        const icons = [
          def.armor ? `<span class="arm">🛡${def.armor}</span>` : '',
          ...(def.weak ?? []).map((w) => `<span class="wk" title="약점">${WEAPONS[w].icon}</span>`),
          ...(def.resist ?? []).map((w) => `<span class="rs" title="저항">${WEAPONS[w].icon}</span>`),
        ].join('')
        const rew = Object.entries(def.reward).map(([k, v]) => `<span style="color:${STAT_INFO[k as StatKey].color}">${STAT_INFO[k as StatKey].icon}+${statText(k as StatKey, v as number)}</span>`)
        for (const d of def.drops ?? []) {
          const first = !g.save.firstKills.includes(def.id)
          if (d.weapon && (first ? d.first : d.later) > 0) rew.push(`<span class="drop">${WEAPONS[d.weapon].icon}${first ? '' : `${Math.round(d.later * 100)}%`}</span>`)
          if (d.slot && first && g.save.slots < MAX_SLOTS) rew.push('<span class="drop">🔓슬롯</span>')
          if (d.seal && !g.save.seals.includes(d.seal)) rew.push('<span class="drop">◆봉인</span>')
        }
        const lock = def.id === 'sealGate' && !SEALS_NEEDED.every((s) => g.save.seals.includes(s)) ? `<span class="arm">🔒◆${g.save.seals.length}/2</span>` : ''
        ;(L.el.firstElementChild as HTMLElement).innerHTML = `<span class="nm">${diff === 'no' ? '💀 ' : ''}${def.name}</span>${lock}${icons}`
        ;(L.el.lastElementChild as HTMLElement).innerHTML = rew.join(' ')
        L.el.className = `lb ${diff} ${def.boss || def.kind === 'elite' || def.kind === 'gate' ? 'big' : ''}`
      }
      L.el.style.display = ''
      L.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`
      L.bar.style.width = `${(t.hp / t.def.hp) * 100}%`
      L.num.textContent = fmt(t.hp)
    }
  }

  // ── minimap: the whole map drawn once, then a window round Mordy
  renderMap(w: World) {
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const x = c.getContext('2d')!
    const img = x.createImageData(W, H)
    const hex = (n: number) => [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      const i = iz * W + ix
      const z = ZONES[w.zoneIds[w.zone[i]]]
      const d = w.dist[i]
      const [r, g, b] = w.grid[i] === 3 ? hex(z.ground2).map((v) => v * 0.6) : w.grid[i] === 1 ? hex(z.cliff).map((v) => v * (d > 3 ? 0.55 : 0.75)) : hex(z.ground)
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255
    }
    x.putImageData(img, 0, 0)
    return c
  }
  drawMap() {
    const cv = $<HTMLCanvasElement>('minimap')
    const size = cv.width
    const ctx = cv.getContext('2d')!
    const g = this.g, p = g.p
    const R = 42 // units shown from the centre to the edge
    const k = size / (R * 2)
    ctx.save()
    ctx.clearRect(0, 0, size, size)
    ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.clip()
    ctx.fillStyle = '#2a2a3a'; ctx.fillRect(0, 0, size, size)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(this.mapImg, p.x - X0 - R, p.z - Z0 - R, R * 2, R * 2, 0, 0, size, size)
    const to = (x: number, z: number): [number, number] => [(x - p.x) * k + size / 2, (z - p.z) * k + size / 2]
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (const t of g.targets) {
      if (!t.alive || t.gone) continue
      const [sx, sy] = to(t.x, t.z)
      const big = t.def.boss || t.def.kind === 'elite'
      if (sx < -10 || sy < -10 || sx > size + 10 || sy > size + 10) continue
      if (t.def.kind === 'gate') { ctx.font = `${size * 0.11}px sans-serif`; ctx.fillText(t.def.id === 'sealGate' ? '🔒' : '⛔', sx, sy); continue }
      if (big) { ctx.font = `${size * (t.def.boss ? 0.13 : 0.1)}px sans-serif`; ctx.fillText('💀', sx, sy); continue }
      ctx.fillStyle = t.def.kind === 'env' ? 'rgba(255,255,255,.55)' : t.def.atk ? '#ff4d5e' : '#ffe14a'
      ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3)
    }
    // the ruins' tower, always pointed at when off the map
    const [ox, oy] = to(0, -138)
    const cx = size / 2, cy = size / 2
    const od = Math.hypot(ox - cx, oy - cy)
    ctx.font = `${size * 0.1}px sans-serif`
    if (od < size / 2 - 8) ctx.fillText('🏛', ox, oy)
    else ctx.fillText('🏛', cx + ((ox - cx) / od) * (size / 2 - 10), cy + ((oy - cy) / od) * (size / 2 - 10))
    // Mordy
    ctx.translate(cx, cy)
    ctx.rotate(-p.angle + Math.PI)
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2f6fe0'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.restore()
    $('zone').textContent = ZONES[g.zone].name
  }

  // ── settings (opening it pauses the game)
  buildSettings() {
    const s = this.settings
    const set = $('settings')
    set.querySelector<HTMLInputElement>('#set-sound')!.checked = s.sound
    set.querySelector<HTMLInputElement>('#set-vol')!.value = String(s.volume)
    set.querySelector<HTMLInputElement>('#set-shake')!.value = String(s.shake)
    set.querySelector<HTMLInputElement>('#set-shadow')!.checked = s.shadows
    set.querySelector<HTMLInputElement>('#set-hq')!.checked = s.quality === 'high'
    const save = () => { writeSettings(s); setSound(s.sound, s.volume) }
    set.querySelector<HTMLInputElement>('#set-sound')!.onchange = (e) => { s.sound = (e.target as HTMLInputElement).checked; save() }
    set.querySelector<HTMLInputElement>('#set-vol')!.oninput = (e) => { s.volume = Number((e.target as HTMLInputElement).value); save() }
    set.querySelector<HTMLInputElement>('#set-shake')!.oninput = (e) => { s.shake = Number((e.target as HTMLInputElement).value); save() }
    set.querySelector<HTMLInputElement>('#set-shadow')!.onchange = (e) => {
      s.shadows = (e.target as HTMLInputElement).checked; save()
      this.g.renderer.shadowMap.enabled = s.shadows
      this.g.scene.traverse((o: any) => { if (o.material) o.material.needsUpdate = true })
    }
    set.querySelector<HTMLInputElement>('#set-hq')!.onchange = (e) => {
      s.quality = (e.target as HTMLInputElement).checked ? 'high' : 'low'; save()
      this.g.applyQuality(); this.g.resize(innerWidth, innerHeight)
    }
    $('set-close').onclick = () => this.openSettings(false)
    let armed = 0
    $('set-reset').onclick = () => {
      const now = Date.now()
      if (now - armed > 4000) { armed = now; $('set-reset').textContent = '정말 초기화? 한 번 더 누르면 처음부터'; return }
      this.g.paused = true
      ;(window as any).__mordyNoSave = true
      clearSave()
      location.reload()
    }
    $('win-go').onclick = () => { $('win').classList.remove('open'); this.g.paused = false }
  }
  openSettings(open: boolean) {
    $('settings').classList.toggle('open', open)
    this.g.paused = open
    if (open) { this.g.input.release(); this.g.persist(); $('set-reset').textContent = '저장 초기화' }
    const s = this.g.save
    $('set-info').textContent = `플레이 ${Math.floor(s.time / 60)}분 · 처치 ${Object.values(s.kills).reduce((a, b) => a + b, 0)}`
  }
}

export { GATES, TARGETS }
