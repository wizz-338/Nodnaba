// 서진아's own pay only (the business's sales are never hers)
export class Economy {
  constructor(S, items) { this.S = S; this.items = items; this.shown = S.cash }
  slip(boxes) {
    const due = boxes.filter((b) => !b.paid), base = due.reduce((n, b) => n + b.base, 0), bonus = due.reduce((n, b) => n + this.bonus(b), 0)
    return { n: due.length, base, bonus, exact: due.filter((b) => b.grade === 'exact').length, total: base + bonus }
  }
  bonus(b) { return b.bonusWon ?? this.items.bonus[b.grade] ?? 0 }
  pay(boxes) { const s = this.slip(boxes); this.S.cash += s.total; this.S.earned += s.total; for (const b of boxes) b.paid = true; return s }
  spend(n) { if (this.S.cash < n) return false; this.S.cash -= n; return true }
  update(dt) { const d = this.S.cash - this.shown; if (!d) return false; const s = Math.max(1, Math.ceil(Math.abs(d) * Math.min(1, dt * 7))); this.shown += Math.sign(d) * Math.min(s, Math.abs(d)); return true }
}
