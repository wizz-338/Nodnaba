// The game's own icons: stats and signs drawn as SVG (no emoji), and the
// toys' icons rendered from their real 3D models, so an icon always matches.
import type { WeaponId } from './config'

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
  gear: SV(`<g fill="none" stroke="#f1fbff"><circle cx="32" cy="32" r="18" stroke-width="10"/><circle cx="32" cy="32" r="23" stroke-width="10" stroke-dasharray="10 8.064"/></g>`),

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

// Four pre-rendered tiers per model avoid synchronous GPU readback at boot.
export function wIcon(id: WeaponId, lv = 1, cls = '') {
  const tier = lv >= 9 ? '-9' : lv >= 6 ? '-6' : lv >= 3 ? '-3' : ''
  const key = id + tier
  const src = new URL(`./icons/${key}.png`, import.meta.url).href
  return `<img class="wic ${cls}" src="${src}" alt="" draggable="false">`
}
