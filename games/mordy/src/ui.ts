// The screen around the game: stats on top, minimap top right, toy slots at
// the bottom, labels over targets, toasts, the boss bar, settings.
import { Game, Target, fmt, statText } from './game'
import { STAT_INFO, StatKey, WEAPONS, WEAPON_ORDER, WeaponId, MAX_SLOTS, MAX_WEAPON_LV, upgradeCost, TARGETS, ZONES, SEALS_NEEDED, RARITY } from './config'
import { World, X0, Z0, W, H, GATES, PATHS, CLIFF, WATER, CHASM, PROP } from './world'
import { ico, wIcon, svgImage, SVG } from './icons'
import { Settings, writeSettings, clearSave } from './save'
import { setSound, sfx } from './audio'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

const WEAPON_FROM: Record<WeaponId, string> = {
  glove: '처음부터', hammer: '알파봇', rod: '금고', yarn: '팽', bell: '블룸', ghost: '팬텀',
}
const SLOT_FROM = ['', '알파봇', '블룸', '타이탄']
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
  slotGot = -1
  getQ: { id: WeaponId; kind: 'new' | 'up'; lv: number; note: string }[] = []
  getT = 0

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
    $('gear').innerHTML = SVG.gear
    $('title-set').innerHTML = SVG.gear
    $('hint').innerHTML = matchMedia('(pointer: coarse)').matches
      ? `${ico('hand')} 드래그로 이동 · 자동 공격 · 대시로 회피`
      : `${ico('hand')} 이동 WASD · 드래그　 자동 공격　 대시 SPACE`
    $('set-help').innerHTML = `<b>조작</b> 화면을 누르고 끌면 이동 (PC: WASD · 방향키 · 마우스 드래그)<br />
      무기는 가까운 대상을 자동으로 공격 · 슬롯을 눌러 무기 교체 (PC: 숫자 1~4)<br />
      <b>대시</b> 스페이스·Shift 또는 대시 버튼으로 잠깐 무적이 된다. 4초 안에 연속으로 3마리를 잡을 때마다 대시가 충전된다.<br />
      <b>성장</b> 사냥한 대상의 능력이 모르디에게 흡수된다. 머리 위 아이콘이 보상<br />
      이름 색: <span class="g">초록</span> 쉬움 · <span class="y">노랑</span> 할 만함 · <span class="r">빨강</span> 어려움 · ${ico('skull')} 지금은 무리`
    this.buildSettings()
    $('gear').addEventListener('click', () => this.openSettings(true))
    // the stick takes every press on the game; the buttons keep theirs
    $('top').addEventListener('pointerdown', (e) => e.stopPropagation())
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
    if (!this.g.input.enabled || this.g.paused) return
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
      return `<span class="chip" id="st-${k}" style="--c:${STAT_INFO[k].color}" title="${STAT_INFO[k].label}">${ico(k)}<b>${v}</b></span>`
    }).join('')
    const n = this.g.save.seals.length
    $('seals').innerHTML = n ? SEALS_NEEDED.map((_, i) => ico(i < n ? 'seal' : 'sealOff')).join('') : ''
  }
  pulse(k: StatKey) {
    const el = $(`st-${k}`)
    if (!el) return
    el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse')
  }

  // ── bottom: toy slots, framed by rarity
  slots() {
    const s = this.g.save
    let html = ''
    for (let i = 0; i < MAX_SLOTS; i++) {
      const got = i === this.slotGot ? ' got' : ''
      if (i >= s.slots) {
        html += `<button class="slot locked" data-i="${i}">${ico('lock')}<small>${SLOT_FROM[i]}</small></button>`
        continue
      }
      const id = s.equipped[i]
      html += id
        ? `<button class="slot${got}" data-i="${i}" style="--r:${RARITY[WEAPONS[id].rarity].color}">${wIcon(id, s.weapons[id])}<span class="lv">${s.weapons[id]}</span><span class="key">${i + 1}</span><i class="cd"></i></button>`
        : `<button class="slot empty${got}" data-i="${i}"><span class="plus">+</span><span class="key">${i + 1}</span></button>`
    }
    this.slotGot = -1
    $('slots').innerHTML = html
    $('slots').querySelectorAll<HTMLButtonElement>('.slot').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.i)
        sfx.click()
        if (i >= s.slots) { this.toast(`${ico('lock')} 슬롯 ${i + 1}: ${SLOT_FROM[i]} 처치 시 개방`, 'hint'); return }
        this.panelSlot === i ? this.closePanel() : this.openPanel(i)
      })
    })
    if (this.panelSlot >= 0) this.openPanel(this.panelSlot)
  }
  openPanel(i: number) {
    const s = this.g.save
    if (i >= s.slots) { this.toast(`${ico('lock')} 슬롯 ${i + 1}: ${SLOT_FROM[i]} 처치 시 개방`, 'hint'); return }
    this.panelSlot = i
    const cur = s.equipped[i]
    const p = $('panel')
    let head = `<div class="pn-head"><span>슬롯 ${i + 1}</span><button class="pn-x" id="pn-x" aria-label="닫기">${SVG.close}</button></div>`
    if (cur) {
      const lv = s.weapons[cur]!
      const cost = upgradeCost(lv)
      const can = lv < MAX_WEAPON_LV && s.stats.shards >= cost
      const r = RARITY[WEAPONS[cur].rarity]
      const pips = Array.from({ length: MAX_WEAPON_LV }, (_, k) => `<i class="${k < lv ? 'on' : ''}"></i>`).join('')
      head += `<div class="pn-cur" style="--r:${r.color}"><div class="pic">${wIcon(cur, lv)}</div><div><span class="nm">${WEAPONS[cur].name}</span><span class="tag">${r.name}</span><p>${WEAPONS[cur].desc}</p><div class="pips">${pips}</div></div></div>`
      head += lv < MAX_WEAPON_LV
        ? `<button class="pn-up ${can ? '' : 'off'}" id="pn-up">${ico('shards')} ${cost} 강화 ${ico('up')} Lv.${lv + 1}</button>`
        : `<div class="pn-max">최대 레벨</div>`
    }
    const list = WEAPON_ORDER.map((id, n) => {
      const lv = s.weapons[id]
      const rc = RARITY[WEAPONS[id].rarity].color
      if (!lv) return `<button class="pn-w unknown" disabled>${wIcon(id)}<small>${WEAPON_FROM[id]}</small></button>`
      const at = s.equipped.indexOf(id)
      return `<button class="pn-w ${id === cur ? 'on' : ''}" data-w="${id}" style="--r:${rc}">${wIcon(id, lv)}<small>Lv.${lv}${at >= 0 && at !== i ? ` · ${at + 1}번` : ''}</small><em>${n + 1}</em></button>`
    }).join('')
    p.innerHTML = head + `<div class="pn-list">${list}</div>` + (cur && s.slots > 1 ? `<button class="pn-off" id="pn-off">슬롯 비우기</button>` : '')
    p.classList.add('open')
    $('pn-x').onclick = () => this.closePanel()
    const up = document.getElementById('pn-up')
    if (up) up.onclick = () => { if (!this.g.upgrade(cur!)) this.toast(`${ico('shards')} 코어 조각이 부족하다 (격자광석·데이터 볼트에서)`, 'hint') }
    const off = document.getElementById('pn-off')
    if (off) off.onclick = () => { this.g.equip(i, null); sfx.click() }
    p.querySelectorAll<HTMLButtonElement>('.pn-w[data-w]').forEach((b) => {
      b.onclick = () => { this.g.equip(i, b.dataset.w as WeaponId); sfx.click() }
    })
  }
  // a new toy or a level: a card in the middle, rays in its rarity's colour
  weaponGet(id: WeaponId, kind: 'new' | 'up', lv: number, note = '') {
    // upgrades in a row of one weapon show as one card, at the last level
    const same = this.getQ.find((q) => q.id === id && q.kind === 'up' && kind === 'up')
    if (same) same.lv = lv
    else this.getQ.push({ id, kind, lv, note })
    const slot = this.g.save.equipped.indexOf(id)
    if (slot >= 0) this.slotGot = slot
  }
  showGet() {
    const q = this.getQ.shift()
    if (!q) return
    const r = RARITY[WEAPONS[q.id].rarity]
    const el = $('get')
    if (q.kind === 'new') {
      // a new weapon: the big card in the middle
      el.innerHTML = `<div class="gc" style="--r:${r.color}"><div class="gc-rays"></div><div class="gc-pic">${wIcon(q.id, q.lv)}</div>
        <div class="gc-tag">NEW! ${r.name}</div><div class="gc-name">${WEAPONS[q.id].name}</div>
        <div class="gc-lv">Lv.${q.lv}</div><div class="gc-note">${q.note || WEAPONS[q.id].desc}</div></div>`
      el.classList.remove('low')
      this.getT = 2.4
    } else {
      // an upgrade (often in the middle of a fight): a banner over the slots
      el.innerHTML = `<div class="gc gs" style="--r:${r.color}"><div class="gs-pic">${wIcon(q.id, q.lv)}</div>
        <div class="gs-txt"><span class="gc-tag">${ico('up')}강화</span><b>${WEAPONS[q.id].name}</b><em>Lv.${q.lv}</em></div></div>`
      el.classList.add('low')
      this.getT = 1.7
    }
    el.classList.add('open')
  }
  closePanel() { this.panelSlot = -1; $('panel').classList.remove('open') }

  toast(text: string, kind = '') {
    if (this.toastQ.length > 4) this.toastQ.shift()
    this.toastQ.push({ text, kind })
  }
  boss(t: Target | null) {
    this.bossT = t
    $('boss').classList.toggle('open', !!t)
    if (t) $('boss-name').innerHTML = `${ico('skull')}${t.def.name}`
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
    if (this.getT > 0) {
      this.getT -= dt
      if (this.getT < 0.35 && !$('get').firstElementChild?.classList.contains('out')) $('get').firstElementChild?.classList.add('out')
      if (this.getT <= 0) { $('get').classList.remove('open'); $('get').innerHTML = '' }
    } else if (this.getQ.length) this.showGet()
    // toasts: one at a time, quick
    this.toastT -= dt
    if (this.toastT <= 0 && this.toastQ.length) {
      const t = this.toastQ.shift()!
      const el = document.createElement('div')
      el.className = 'toast ' + t.kind
      el.innerHTML = t.text
      $('toasts').appendChild(el)
      setTimeout(() => el.classList.add('out'), t.kind === 'big' ? 2600 : 2000)
      setTimeout(() => el.remove(), t.kind === 'big' ? 3000 : 2400)
      this.toastT = 0.45
      while ($('toasts').children.length > 3) $('toasts').firstElementChild!.remove()
    }
    // Mordy's bar
    const p = g.p
    const [mx, my, ok] = g.project(p.x, 3.05, p.z)
    const me = (this as any).me as HTMLElement
    me.style.display = ok && !p.dead ? '' : 'none'
    me.style.transform = `translate(${mx}px,${my}px) translate(-50%,-100%)`
    this.hpBar.style.width = `${Math.max(0, (p.hp / g.stats.maxHp) * 100)}%`
    this.hpNum.textContent = fmt(Math.max(0, p.hp))
    $('stat-hp-live')?.replaceChildren(document.createTextNode(`${fmt(p.hp)}`))
    const dash = $('dash')
    dash.classList.toggle('charging', g.dash.cooldown > 0)
    dash.style.setProperty('--wait', (100 * g.dash.cooldown / 1.65) + '%')
    const dashText = g.dash.cooldown > 0 ? g.dash.cooldown.toFixed(1) : '대시'
    if (dash.lastElementChild!.textContent !== dashText) dash.lastElementChild!.textContent = dashText
    const chain = $('chain')
    chain.hidden = g.chain < 2
    if (!chain.hidden) {
      chain.textContent = g.chain + (g.chain % 3 || g.dash.cooldown > 0 ? ' 연속 처치' : ' 연속 처치 · 대시 충전')
      chain.style.setProperty('--time', (25*g.chainTime) + '%')
    }
    // cooldown sweeps
    document.querySelectorAll<HTMLElement>('#slots .slot .cd').forEach((el) => {
      const i = Number((el.parentElement as HTMLElement).dataset.i)
      const w = g.weapons.find((v) => v.slot === i)
      el.style.setProperty('--p', `${w ? Math.max(0, Math.min(1, w.cd / g.cdOf(w))) * 100 : 0}%`)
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
      if (d < (big ? 20 : 6.5) && (big || d < 4.7 || t.hp < t.def.hp)) near.push([d - (big ? 8 : 0), t])
    }
    near.sort((a, b) => a[0] - b[0])
    const shown: [number, number][] = []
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
          def.armor ? `<span class="arm">${ico('def')}${def.armor}</span>` : '',
          ...(def.weak ?? []).map((w) => `<span class="wk" title="약점">${wIcon(w)}</span>`),
          ...(def.resist ?? []).map((w) => `<span class="rs" title="저항">${wIcon(w)}</span>`),
        ].join('')
        const rew = Object.entries(def.reward).map(([k, v]) => `<span style="color:${STAT_INFO[k as StatKey].color}">${ico(k)}+${statText(k as StatKey, v as number)}</span>`)
        for (const d of def.drops ?? []) {
          const first = !g.save.firstKills.includes(def.id)
          if (d.weapon && (first ? d.first : d.later) > 0) rew.push(`<span class="drop">${wIcon(d.weapon)}${first ? '' : `${Math.round(d.later * 100)}%`}</span>`)
          if (d.slot && first && g.save.slots < MAX_SLOTS) rew.push(`<span class="drop">${ico('star')}슬롯</span>`)
          if (d.seal && !g.save.seals.includes(d.seal)) rew.push(`<span class="drop">${ico('seal')}인증 키</span>`)
        }
        const lock = def.id === 'sealGate' && !SEALS_NEEDED.every((s) => g.save.seals.includes(s)) ? `<span class="arm">${ico('lock')}${ico('seal')}${g.save.seals.length}/2</span>` : ''
        ;(L.el.firstElementChild as HTMLElement).innerHTML = `<span class="nm">${diff === 'no' ? ico('skull') : ''}${def.name}</span>${lock}${icons}`
        ;(L.el.lastElementChild as HTMLElement).innerHTML = rew.join(' ')
        L.el.className = `lb ${diff} ${def.boss || def.kind === 'elite' || def.kind === 'gate' ? 'big' : ''}`
      }
      L.el.style.display = ''
      const important = t.def.boss || t.def.kind === 'elite' || t.def.kind === 'gate'
      const crowded = shown.some(([x,y]) => Math.abs(x-sx)<100 && Math.abs(y-sy)<58)
      const compact = !important && (i >= (innerWidth < 640 ? 1 : 2) || near[i][0] > 4.3 || crowded)
      if (!compact) shown.push([sx,sy])
      L.el.classList.toggle('compact', compact)
      L.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`
      L.bar.style.width = `${(t.hp / t.def.hp) * 100}%`
      L.num.textContent = fmt(t.hp)
    }
  }

  // ── minimap: the real ground drawn once (rock by height, paths, water,
  // the edge of the walkable land), then a window round Mordy with targets,
  // bosses, gates and the goal
  renderMap(w: World) {
    const S = 2 // pixels a cell
    const c = document.createElement('canvas')
    c.width = W * S; c.height = H * S
    const x = c.getContext('2d')!
    const img = x.createImageData(W, H)
    const hex = (n: number) => [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      const i = iz * W + ix
      const z = ZONES[w.zoneIds[w.zone[i]]]
      const d = w.dist[i], gv = w.grid[i]
      let col: number[]
      if (gv === WATER) col = [70, 160, 230]
      else if (gv === CHASM) col = [26, 21, 40]
      else if (gv === CLIFF) col = d < 1.6 ? hex(0x4486a0).map((v) => v * 0.62) : hex(0x080d25).map((v) => v * Math.min(1, 0.6 + d * 0.03))
      else if (gv === PROP) col = hex(0x10162e).map((v) => v * 0.8)
      else col = hex(z.ground)
      img.data[i * 4] = col[0]; img.data[i * 4 + 1] = col[1]; img.data[i * 4 + 2] = col[2]; img.data[i * 4 + 3] = 255
    }
    const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H
    tmp.getContext('2d')!.putImageData(img, 0, 0)
    x.imageSmoothingEnabled = false
    x.drawImage(tmp, 0, 0, W * S, H * S)
    x.lineCap = 'round'; x.lineJoin = 'round'
    for (const p of PATHS) {
      x.strokeStyle = '#6394b3'
      x.lineWidth = p.w * 2 * S
      x.beginPath()
      p.pts.forEach(([px, pz], k) => { const fx = (px - X0) * S, fz = (pz - Z0) * S; k ? x.lineTo(fx, fz) : x.moveTo(fx, fz) })
      x.stroke()
    }
    x.fillStyle = '#3485a5'
    for (let iz = 1; iz < H - 1; iz++) for (let ix = 1; ix < W - 1; ix++) {
      const i = iz * W + ix
      if (w.grid[i] !== CLIFF) continue
      if (w.grid[i - 1] !== CLIFF || w.grid[i + 1] !== CLIFF || w.grid[i - W] !== CLIFF || w.grid[i + W] !== CLIFF) x.fillRect(ix * S, iz * S, S, S)
    }
    return c
  }
  drawMap() {
    const cv = $<HTMLCanvasElement>('minimap')
    const size = cv.width
    const ctx = cv.getContext('2d')!
    const g = this.g, p = g.p
    const R = 40 // units from the centre to the edge
    const k = size / (R * 2)
    ctx.save()
    ctx.clearRect(0, 0, size, size)
    ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.clip()
    ctx.fillStyle = '#081126'; ctx.fillRect(0, 0, size, size)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(this.mapImg, (p.x - X0 - R) * 2, (p.z - Z0 - R) * 2, R * 4, R * 4, 0, 0, size, size)
    const to = (x: number, z: number): [number, number] => [(x - p.x) * k + size / 2, (z - p.z) * k + size / 2]
    const icon = (name: string, x: number, y: number, s: number) => { const im = svgImage(name); if (im.complete) ctx.drawImage(im, x - s / 2, y - s / 2, s, s) }
    ctx.strokeStyle = '#2a1824'; ctx.lineWidth = 1.5
    for (const t of g.targets) {
      if (!t.alive || t.gone) continue
      const [sx, sy] = to(t.x, t.z)
      if (sx < -20 || sy < -20 || sx > size + 20 || sy > size + 20) continue
      if (t.def.kind === 'gate') { icon(t.def.id === 'sealGate' ? 'lock' : 'gate', sx, sy, size * 0.12); continue }
      if (t.def.boss || t.def.kind === 'elite') { icon('skull', sx, sy, size * (t.def.boss ? 0.14 : 0.11)); continue }
      ctx.fillStyle = t.def.kind === 'env' ? '#ffffff' : t.def.atk ? '#ff4d5e' : '#ffd84a'
      ctx.beginPath(); ctx.arc(sx, sy, t.def.kind === 'env' ? 2.2 : 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    // Compass towards the central tower
    const [ox, oy] = to(0, -138)
    const cx = size / 2, cy = size / 2
    const od = Math.hypot(ox - cx, oy - cy)
    if (od < size / 2 - 14) icon('temple', ox, oy, size * 0.13)
    else icon('temple', cx + ((ox - cx) / od) * (size / 2 - 16), cy + ((oy - cy) / od) * (size / 2 - 16), size * 0.11)
    // Mordy: an arrow the way she faces
    ctx.translate(cx, cy)
    ctx.rotate(-p.angle + Math.PI)
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2d6ee8'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 8); ctx.lineTo(0, 3); ctx.lineTo(-8, 8); ctx.closePath(); ctx.stroke(); ctx.fill()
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
    const zoom = $<HTMLInputElement>('set-zoom')
    zoom.value = String(s.zoom)
    $('zoom-value').textContent = s.zoom.toFixed(1) + '×'
    zoom.oninput = () => {
      s.zoom = Number(zoom.value)
      $('zoom-value').textContent = s.zoom.toFixed(1) + '×'
      save()
      this.g.updateCamera(0)
      this.g.render()
    }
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
    this.g.paused = open || $('win').classList.contains('open')
    this.g.input.enabled = !this.g.paused && !$('loading').classList.contains('open')
    if (open) { this.g.input.release(); this.g.persist(); $('set-reset').textContent = '저장 초기화' }
    if (!open && $('loading').classList.contains('open')) this.g.paused = false
    const s = this.g.save
    $('set-info').textContent = `플레이 ${Math.floor(s.time / 60)}분 · 처치 ${Object.values(s.kills).reduce((a, b) => a + b, 0)}`
  }
}

export { GATES, TARGETS }
