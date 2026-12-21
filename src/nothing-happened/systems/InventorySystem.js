// What is carried. The save keeps { id: { at, when, used } }; the rest is data/items.js.
// There is no way to drop or destroy an item, except a recipe that says so.
export default class InventorySystem {
  constructor(progress, items, recipes = []) {
    Object.assign(this, { progress, items, recipes })
    this.hand = null // the item taken in hand, by id
  }

  owns(id) {
    return !!this.items[id] && !!this.progress.items[id]
  }

  // owned, or something owned stands in for it (item.opens)
  has(id) {
    return this.owns(id) || Object.keys(this.progress.items).some((k) => this.items[k]?.opens?.includes(id))
  }

  // true only the first time
  give(id, at, when) {
    if (!this.items[id] || this.progress.items[id]) return false
    this.progress.items[id] = { at, when, used: false }
    return true
  }

  markUsed(id) {
    if (this.owns(id)) this.progress.items[id].used = true
    if (this.hand === id) this.hand = null
  }

  usable(id) {
    return this.owns(id) && this.items[id].usable && !this.progress.items[id].used
  }

  hold(id) {
    this.hand = id && this.usable(id) ? id : null
    return this.hand
  }

  // all the carried items, each with its data and its own story, oldest first
  get list() {
    return Object.keys(this.progress.items)
      .filter((id) => this.items[id])
      .map((id) => ({ ...this.items[id], ...this.progress.items[id], canUse: this.usable(id) }))
  }

  // { ok, say, gives }. Nothing is lost unless a recipe fits exactly.
  combine(ids, at, when) {
    const picked = [...new Set(ids)].filter((id) => this.owns(id))
    if (picked.length < 2) return { ok: false, say: '두 개 이상 골라야 한다.' }
    const r = this.recipes.find((x) => x.needs.length === picked.length && x.needs.every((id) => picked.includes(id)))
    if (!r || picked.some((id) => !this.items[id].combinable)) return { ok: false, say: '서로 맞는 물건은 아닌 것 같다.' }
    if (!this.give(r.gives, at, when)) return { ok: false, say: '이미 해 둔 일이다.' }
    for (const id of picked) {
      if (r.keep?.includes(id)) continue
      delete this.progress.items[id]
      if (this.hand === id) this.hand = null
    }
    return { ok: true, say: r.say || '잘 맞는다.', gives: r.gives }
  }
}
