// Astra's pictures, as scripts/hojo-art.py cut them from assets/hojo/s01:
// the corridor (as delivered) and one PNG per pose, with where each stands
// (sprites.json: the sole's row, the body's centre). Loaded as files (PNG and
// JSON requests on the deployed path), nothing drawn by code in their place.
import manifestUrl from '../art/s01/sprites.json?url'
import corridorUrl from '../art/s01/corridor.png?url'
import hojoIdleUrl from '../art/s01/hojo_idle.png?url'
import hojoWalkUrl from '../art/s01/hojo_walk_key.png?url'
import hojoDashUrl from '../art/s01/hojo_dash_key.png?url'
import kingUrl from '../art/s01/king.png?url'
import wonryeongUrl from '../art/s01/wonryeong.png?url'

export interface SpriteMeta { file: string; w: number; h: number; scale: number; sole: number; cx: number; top: number; left: number; right: number }
export interface Sprite extends SpriteMeta { img: HTMLImageElement; refl: HTMLCanvasElement }
export interface Art {
  bg: HTMLImageElement
  floor: number
  sprites: Record<string, Sprite>
}

const URLS: Record<string, string> = {
  hojo_idle: hojoIdleUrl, hojo_walk_key: hojoWalkUrl, hojo_dash_key: hojoDashUrl,
  king: kingUrl, wonryeong: wonryeongUrl,
}

function load(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image()
    i.decoding = 'async'
    i.onload = () => res(i)
    i.onerror = () => rej(new Error('image failed: ' + src))
    i.src = src
  })
}

// the reflection on the wet boards: the figure upside down, fading out, a
// little cooler and softer (made once per pose)
function reflection(img: HTMLImageElement, sole: number) {
  const h = Math.min(img.height, Math.round(sole * 0.55))
  const c = document.createElement('canvas')
  c.width = img.width; c.height = h
  const g = c.getContext('2d')!
  g.save()
  g.translate(0, sole)
  g.scale(1, -1)
  g.filter = 'blur(1.5px) saturate(0.8) brightness(0.85)'
  g.drawImage(img, 0, 0)
  g.restore()
  g.globalCompositeOperation = 'destination-in'
  const fade = g.createLinearGradient(0, 0, 0, h)
  fade.addColorStop(0, 'rgba(0,0,0,0.42)')
  fade.addColorStop(0.35, 'rgba(0,0,0,0.16)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, c.width, h)
  return c
}

export async function loadArt(onProgress?: (k: number) => void): Promise<Art> {
  const meta = await (await fetch(manifestUrl)).json() as { background: { floor: number }; sprites: Record<string, SpriteMeta> }
  const names = Object.keys(meta.sprites)
  let done = 0
  const tick = () => onProgress?.(++done / (names.length + 1))
  const bgP = load(corridorUrl).then((i) => { tick(); return i })
  const sprites: Record<string, Sprite> = {}
  await Promise.all(names.map(async (n) => {
    const m = meta.sprites[n]
    const img = await load(URLS[n])
    tick()
    sprites[n] = { ...m, img, refl: reflection(img, m.sole) }
  }))
  return { bg: await bgP, floor: meta.background.floor, sprites }
}
