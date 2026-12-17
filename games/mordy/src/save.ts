// The save lives in this browser's localStorage (no server, no login).
import { PLAYER, StatKey, WeaponId, START } from './save-types'

export const SAVE_KEY = 'nodnaba:mordy:save'
export const SETTINGS_KEY = 'nodnaba:mordy:settings'

export interface SaveData {
  v: 1
  stats: Record<StatKey, number>
  weapons: Partial<Record<WeaponId, number>> // owned → level
  equipped: (WeaponId | null)[]
  slots: number
  gates: string[] // broken gates
  seals: string[]
  firstKills: string[]
  kills: Record<string, number>
  x: number
  z: number
  time: number // seconds played
  cleared: boolean
}

export interface Settings { zoom: number; sound: boolean; volume: number; shake: number; shadows: boolean; quality: 'low' | 'high' }

export function freshSave(): SaveData {
  return {
    v: 1,
    stats: { maxHp: PLAYER.maxHp, regen: PLAYER.regen, atk: PLAYER.atk, def: PLAYER.def, aspd: PLAYER.aspd, shards: 0 },
    weapons: { glove: 1 },
    equipped: ['glove', null, null, null],
    slots: 1,
    gates: [], seals: [], firstKills: [], kills: {},
    x: START.x, z: START.z, time: 0, cleared: false,
  }
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    const d = JSON.parse(raw)
    if (!d || d.v !== 1) return null
    const f = freshSave()
    return { ...f, ...d, stats: { ...f.stats, ...d.stats } }
  } catch { return null }
}
export function writeSave(d: SaveData) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)) } catch { /* storage off: play on */ }
}
export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY) } catch { /* nothing */ }
}

export function loadSettings(): Settings {
  const mobile = matchMedia('(pointer: coarse)').matches
  const def: Settings = { zoom: 1.5, sound: true, volume: 0.7, shake: 1, shadows: !mobile, quality: mobile ? 'low' : 'high' }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? { ...def, ...JSON.parse(raw) } : def
  } catch { return def }
}
export function writeSettings(s: Settings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)) } catch { /* nothing */ }
}
