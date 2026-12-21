// Connecting clues. Which ones belong together is data (data/deductions.js).
export default class DeductionSystem {
  constructor(made, list, clues, check = () => true) {
    Object.assign(this, { made, all: list, clues, check })
  }

  has(id) {
    return !!this.made[id]
  }

  // { ok, say, deduction }. A miss costs nothing.
  connect(ids, when) {
    const picked = [...new Set(ids)].filter((id) => this.clues.has(id))
    if (picked.length < 2) return { ok: false, say: '단서를 두 개 이상 골라야 한다.' }
    const d = this.all.find((x) => x.needs.length === picked.length && x.needs.every((id) => picked.includes(id)))
    if (!d || !this.check(d.if)) return { ok: false, say: '아직은 이어지지 않는다. 다르게 놓아 보자.' }
    if (this.made[d.id]) return { ok: false, say: '이미 이어 본 단서들이다.', deduction: d }
    this.made[d.id] = when
    return { ok: true, say: d.text, deduction: d }
  }

  // every deduction with whether it has been made
  get list() {
    return this.all.map((d) => ({ ...d, solved: this.has(d.id), when: this.made[d.id] || null }))
  }
}
