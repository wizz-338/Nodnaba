import bgUrl from '../art/s01/corridor.png?url'
import heroUrl from '../art/pixel/hojo.webp?url'
import courtUrl from '../art/pixel/court.webp?url'
export interface Art {
  bg: HTMLImageElement
  actors: HTMLCanvasElement[]
}
async function load(src: string) {
  const i = new Image()
  i.src = src
  await i.decode()
  return i
}
// One source pixel grid for every pose, including the low kick and seated king.
// Keep the space above lowered heads so that the feet never change baseline.
export async function loadArt(): Promise<Art> {
  const [bg, hero, court] = await Promise.all([bgUrl, heroUrl, courtUrl].map(load))
  const actors = Array.from({ length: 16 }, (_, i) => {
    const c = document.createElement('canvas')
    c.width = 112
    c.height = 112
    const ctx = c.getContext('2d')!
    const row = i % 8 >= 4,
      col = i % 4
    const l = [0, 440, 884, 1330, 1774]
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(i < 8 ? hero : court, l[col], row ? 445 : 0, l[col + 1] - l[col], 443, 0, 0, 112, 112)
    const data = ctx.getImageData(0, 0, 112, 112)
    for (let a = 3; a < data.data.length; a += 4) data.data[a] = data.data[a] > 138 ? 255 : 0
    ctx.putImageData(data, 0, 0)
    return c
  })
  return { bg, actors }
}
