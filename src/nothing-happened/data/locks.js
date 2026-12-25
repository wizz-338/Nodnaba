// Number locks. onOpen: effects (game/Story.js) of opening it.
export const LOCKS = {
  box: {
    title: '오래된 보관함',
    length: 4,
    code: '0905',
    say: '숫자 네 자리를 맞추는 자물쇠다.',
    wrong: '열리지 않는다. 다른 번호였던 것 같다.',
    right: '딸깍. 오래된 자물쇠가 풀렸다.',
    onOpen: [{ set: ['box', 'state', 'open'] }, { solve: 'box' }, { view: ['box', 'inside'] }],
  },
  // DEV 0.0.4: the shop's ledger. Not a lock: the right total, written in again.
  ledger: {
    title: '장부 고쳐 적기',
    aria: '장부의 오후 합계 고쳐 적기',
    kind: 'amount',
    unit: '원',
    button: '이 금액으로 고쳐 적기',
    length: 4,
    code: '6000',
    say: '어제 오후 합계를 다시 계산해서 적어 보자.',
    wrong: '그 금액은 영수증과 맞지 않는다. 가격표를 다시 보자.',
    right: '6,000원. 영수증 세 장과 딱 맞는다.',
    // the panel closes by itself after a moment; then he looks
    onOpen: [{ solve: 'puzzle_store_ledger_2026' }, { event: ['event_store_ledger_2026', 'completed'] }, { set: ['ledger', 'state', 'fixed'] }, { wait: 1.4, then: [{ close: true }, { talk: 'owner-ledger-fixed', then: [{ memory: 'memory_handwritten_ledger' }] }] }],
  },
}
