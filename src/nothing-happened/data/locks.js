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
}
