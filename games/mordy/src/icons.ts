// The game's own icons: stats and signs drawn as SVG (no emoji), and the
// toys' icons rendered from their real 3D models, so an icon always matches.
import * as THREE from 'three'
import { WeaponId, WEAPON_ORDER } from './config'
import { buildWeapon } from './models'

const O = 'stroke="#2a1824" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"'
const SV = (body: string) => `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">${body}</svg>`

export const SVG: Record<string, string> = {
  maxHp: SV(`<path d="M32 55C14 42 6 32 6 21 6 12 13 6 21 6c5 0 9 3 11 7 2-4 6-7 11-7 8 0 15 6 15 15 0 11-8 21-26 34z" fill="#ff4f6a" ${O}/><path d="M15 20c1-5 4-7 8-7" fill="none" stroke="#ffb3c0" stroke-width="5" stroke-linecap="round"/>`),
  regen: SV(`<circle cx="32" cy="32" r="25" fill="#3fcf72" ${O}/><path d="M32 18v28M18 32h28" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M18 22c3-5 7-7 12-8" fill="none" stroke="#a6f5c0" stroke-width="4" stroke-linecap="round"/>`),
  atk: SV(`<path d="M10 54 44 14l8-4-3 9-34 39z" fill="#e7ecf5" ${O}/><path d="M54 54 20 14l-8-4 3 9 34 39z" fill="#e7ecf5" ${O}/><path d="M10 42l12 12M54 42 42 54" ${O} fill="none"/><circle cx="12" cy="54" r="5" fill="#ffb340" ${O}/><circle cx="52" cy="54" r="5" fill="#ffb340" ${O}/>`),
  def: SV(`<path d="M32 6 54 14v16c0 14-9 23-22 28C19 53 10 44 10 30V14z" fill="#4aa8ff" ${O}/><path d="M32 13 47 18v12c0 10-6 17-15 21z" fill="#9fd4ff"/><path d="M32 13v38" stroke="#2a1824" stroke-width="3"/>`),
  aspd: SV(`<path d="M37 4 12 36h16l-5 24 29-34H35z" fill="#ffd82a" ${O}/><path d="M33 12 21 30" stroke="#fff6b0" stroke-width="4" stroke-linecap="round"/>`),
  shards: SV(`<path d="M32 58 6 26l10-16h32l10 16z" fill="#b57bff" ${O}/><path d="M6 26h52M16 10l6 16 10 32 10-32 6-16M22 26l10-16 10 16" fill="none" stroke="#2a1824" stroke-width="3" stroke-linejoin="round"/><path d="M16 26 32 54" stroke="#e5ccff" stroke-width="3"/>`),
  lock: SV(`<path d="M20 28v-8a12 12 0 0 1 24 0v8" fill="none" stroke="#2a1824" stroke-width="10"/><path d="M20 28v-8a12 12 0 0 1 24 0v8" fill="none" stroke="#c9ced8" stroke-width="5"/><rect x="12" y="27" width="40" height="30" rx="7" fill="#ffc23a" ${O}/><circle cx="32" cy="40" r="5" fill="#2a1824"/><path d="M32 42v8" stroke="#2a1824" stroke-width="4"/>`),
  skull: SV(`<path d="M32 6C17 6 8 16 8 29c0 8 4 13 9 16v9h30v-9c5-3 9-8 9-16C56 16 47 6 32 6z" fill="#f3eee0" ${O}/><circle cx="22" cy="30" r="7" fill="#2a1824"/><circle cx="42" cy="30" r="7" fill="#2a1824"/><path d="M32 37l-4 7h8z" fill="#2a1824"/><path d="M25 54v-6M32 54v-6M39 54v-6" stroke="#2a1824" stroke-width="3"/>`),
  seal: SV(`<path d="M32 4 56 32 32 60 8 32z" fill="#b57bff" ${O}/><path d="M32 16 44 32 32 48 20 32z" fill="#f2e0ff" stroke="#2a1824" stroke-width="3"/><circle cx="32" cy="32" r="4" fill="#7a3acc"/>`),
  sealOff: SV(`<path d="M32 4 56 32 32 60 8 32z" fill="#4a3f66" ${O}/><path d="M32 16 44 32 32 48 20 32z" fill="#6a5f88" stroke="#2a1824" stroke-width="3"/>`),
  gear: SV(`<path d="M27 4h10l2 8 6 3 7-4 7 7-4 7 3 6 8 2v10l-8 2-3 6 4 7-7 7-7-4-6 3-2 8H27l-2-8-6-3-7 4-7-7 4-7-3-6-8-2V27l8-2 3-6-4-7 7-7 7 4 6-3z" fill="#eef1f8" ${O}/><circle cx="32" cy="32" r="9" fill="#7a86a8" stroke="#2a1824" stroke-width="4"/>`),
  close: SV(`<path d="M16 16l32 32M48 16 16 48" stroke="#2a1824" stroke-width="12" stroke-linecap="round"/><path d="M16 16l32 32M48 16 16 48" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`),
  up: SV(`<path d="M32 6 56 32H42v24H22V32H8z" fill="#5fe08a" ${O}/><path d="M32 14 46 28" stroke="#c8ffd8" stroke-width="4" stroke-linecap="round"/>`),
  temple: SV(`<path d="M6 22 32 6l26 16z" fill="#e8dcb4" ${O}/><path d="M12 26h40v4H12z" fill="#c8bc94" ${O}/><path d="M16 30v20M28 30v20M36 30v20M48 30v20" stroke="#2a1824" stroke-width="9"/><path d="M16 30v20M28 30v20M36 30v20M48 30v20" stroke="#f0e6c4" stroke-width="4"/><path d="M8 52h48v6H8z" fill="#c8bc94" ${O}/>`),
  gate: SV(`<path d="M8 58V30C8 16 18 8 32 8s24 8 24 22v28z" fill="#9d9474" ${O}/><path d="M18 58V32c0-8 6-13 14-13s14 5 14 13v26z" fill="#3a2a2a" stroke="#2a1824" stroke-width="3"/><path d="M25 34h14M25 42h14M25 50h14" stroke="#8a6a4a" stroke-width="3"/>`),
  star: SV(`<path d="M32 4l8 18 20 2-15 13 4 20-17-10-17 10 4-20L4 24l20-2z" fill="#ffd34a" ${O}/>`),
  hand: SV(`<path d="M24 58c-7-6-14-14-14-22 0-4 4-5 7-2l5 5V12a4 4 0 0 1 8 0v16-20a4 4 0 0 1 8 0v20-16a4 4 0 0 1 8 0v18-12a4 4 0 0 1 8 0v24c0 9-5 15-11 18z" fill="#fff" ${O}/>`),
}

export const ico = (name: string, cls = '') => `<i class="ico ${cls}">${SVG[name] ?? ''}</i>`

// pictures of the SVGs for the minimap canvas
const imgs: Record<string, HTMLImageElement> = {}
export function svgImage(name: string) {
  let im = imgs[name]
  if (!im) {
    im = new Image()
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SVG[name])
    imgs[name] = im
  }
  return im
}

// the toys' icons: each model drawn once into a small picture, Lv1 and Lv9 looks
export const WEAPON_ICON: Record<string, string> = {}
export function renderWeaponIcons(renderer: THREE.WebGLRenderer) {
  const size = 160
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 })
  rt.texture.colorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a8, 2.2))
  const sun = new THREE.DirectionalLight(0xffffff, 2)
  sun.position.set(2, 4, 5)
  scene.add(sun)
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20)
  const pixels = new Uint8Array(size * size * 4)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const raw = document.createElement('canvas')
  raw.width = raw.height = size
  const pose: Record<WeaponId, [number, number, number]> = {
    glove: [0.5, -0.5, 0.15], hammer: [0.2, 0.5, 0.5], rod: [0.1, 0.3, 0], yarn: [0.3, 0.4, 0], bell: [0.25, 0.3, 0], ghost: [0.15, 0.5, 0],
  }
  const prevTarget = renderer.getRenderTarget()
  const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha()
  renderer.setClearColor(0x000000, 0)
  for (const id of WEAPON_ORDER) {
    for (const lv of [1, 3, 6, 9]) {
      const w = buildWeapon(id)
      w.tiers.forEach((list, k) => { for (const o of list) o.visible = lv >= [3, 6, 9][k] })
      const [rx, ry, rz] = pose[id]
      w.group.rotation.set(rx, ry, rz)
      scene.add(w.group)
      const box = new THREE.Box3().setFromObject(w.group)
      const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2
      cam.position.set(c.x, c.y + r * 0.2, c.z + r / Math.tan(THREE.MathUtils.degToRad(15)) * 1.02)
      cam.lookAt(c)
      renderer.setRenderTarget(rt)
      renderer.clear()
      renderer.render(scene, cam)
      renderer.readRenderTargetPixels(rt, 0, 0, size, size, pixels)
      const img = ctx.createImageData(size, size)
      for (let y = 0; y < size; y++) img.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4)
      // crop to what was drawn and fill the icon with it (a little margin)
      let x0 = size, y0 = size, x1 = -1, y1 = -1
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (img.data[(y * size + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      raw.getContext('2d')!.putImageData(img, 0, 0)
      ctx.clearRect(0, 0, size, size)
      if (x1 >= x0) {
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = (size * 0.9) / Math.max(bw, bh)
        ctx.drawImage(raw, x0, y0, bw, bh, (size - bw * k) / 2, (size - bh * k) / 2, bw * k, bh * k)
      }
      WEAPON_ICON[lv === 1 ? id : `${id}:${lv}`] = canvas.toDataURL('image/png')
      scene.remove(w.group)
    }
  }
  renderer.setRenderTarget(prevTarget)
  renderer.setClearColor(clear, alpha)
  rt.dispose()
}
// the picture grows with the weapon: its Lv3 / 6 / 9 parts show in the icon too
const tierKey = (id: WeaponId, lv: number) => (lv >= 9 ? id + ':9' : lv >= 6 ? id + ':6' : lv >= 3 ? id + ':3' : id)
export const wIcon = (id: WeaponId, lv = 1, cls = '') => `<img class="wic ${cls}" src="${WEAPON_ICON[tierKey(id, lv)] ?? WEAPON_ICON[id] ?? ''}" alt="" draggable="false">`
