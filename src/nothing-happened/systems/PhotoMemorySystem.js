// DEV 0.0.7: photos taken in the game (never the device's camera, never outside: what is
// on the game's own screen). What each photo was of goes into the save
// (progress.objects.photos.list: place, era, time of evening, camera, companion, event);
// the small picture itself is kept apart, under its own key, so a full storage can lose a
// picture but never the story. If the picture cannot be kept, the photo is still listed.
export const PHOTO_KEY = 'nodnaba:nothing-happened:photos:v1'
export const MAX_PICTURES = 12 // the oldest picture goes when a 13th comes (its record stays)
export const MAX_RECORDS = 40
export const PHOTO_SIZE = { w: 192, h: 108 }

export default class PhotoMemorySystem {
  // storage: localStorage or null; progress: the save's progress
  constructor(storage, progress) {
    this.storage = storage
    this.p = progress
    const o = (progress.objects.photos ||= { list: [] })
    if (!Array.isArray(o.list)) o.list = []
  }

  get list() {
    return this.p.objects.photos.list
  }

  pictures() {
    try {
      const v = JSON.parse(this.storage?.getItem(PHOTO_KEY) || '{}')
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
    } catch {
      return {}
    }
  }

  picture(id) {
    return this.pictures()[id] || null
  }

  // canvas: the game's screen; makeCanvas: () => a canvas; meta: what it was of.
  // -> the record ({ id, ..., image: true | false })
  take(canvas, makeCanvas, meta = {}) {
    const n = (this.p.objects.photos.taken = (this.p.objects.photos.taken || 0) + 1)
    const id = `photo-${n}`
    const rec = { id, ...meta, image: false }
    let data = null
    try {
      if (canvas && makeCanvas) {
        const c = makeCanvas()
        c.width = PHOTO_SIZE.w
        c.height = PHOTO_SIZE.h
        const g = c.getContext('2d')
        g.imageSmoothingEnabled = true
        g.drawImage(canvas, 0, 0, PHOTO_SIZE.w, PHOTO_SIZE.h)
        data = c.toDataURL('image/jpeg', 0.72)
      }
    } catch {
      data = null
    }
    if (data && this.storage) {
      const all = this.pictures()
      all[id] = data
      const keep = Object.keys(all).sort((a, b) => Number(a.split('-')[1]) - Number(b.split('-')[1])).slice(-MAX_PICTURES)
      const next = Object.fromEntries(keep.map((k) => [k, all[k]]))
      // too full: drop the oldest pictures until it fits (or there is nothing left to drop)
      for (let tries = 0; tries <= keep.length; tries++) {
        try {
          this.storage.setItem(PHOTO_KEY, JSON.stringify(next))
          rec.image = !!next[id]
          break
        } catch {
          const oldest = Object.keys(next).find((k) => k !== id)
          if (!oldest) break
          delete next[oldest]
        }
      }
    }
    this.list.push(rec)
    if (this.list.length > MAX_RECORDS) this.list.splice(0, this.list.length - MAX_RECORDS)
    return rec
  }
}
