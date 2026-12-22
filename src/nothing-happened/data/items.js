// What can be carried, by id. What never changes is here; where and when it was
// found and whether it has done its work are in the save (InventorySystem).
//   usable      can be taken in hand and used on something
//   combinable  can be part of a recipe (RECIPES)
//   clues       clue ids it belongs to
//   inspect     what looking at it closely opens (data/inspections.js)
//   opens       other item ids it can stand in for, e.g. a bunch of keys
// Nothing can be thrown away, and using an item never takes it away.
const item = (id, o) => ({ id, image: `items/${id}`, usable: false, combinable: false, clues: [], ...o })

export const ITEMS = Object.fromEntries(
  [
    item('brass-key', { name: '작은 황동 열쇠', desc: '손가락 한 마디만 한 열쇠. 현관문 열쇠는 아니다.', usable: true, clues: ['friend-message'], inspect: 'brass-key' }),
    item('family-photo', { name: '오래된 가족사진', desc: '노을 지는 언덕. 누군가의 손을 잡고 있다.', clues: ['photo-date'], inspect: 'photo' }),
    item('hand-note', { name: '손글씨 메모', desc: '어제의 내가 남긴 메모.', clues: ['drawer-note'], inspect: 'note' }),
    item('pocket-notebook', { name: '작은 수첩', desc: '군데군데 사진이 붙어 있다.', inspect: 'pocket-notebook' }),
    item('door-key', { name: '현관문 열쇠', desc: '매일 쓰는 열쇠. 오늘은 조금 반갑다.', usable: true, clues: ['missing-key'], inspect: 'door-key' }),
    item('childhood-drawing', { name: '어린 시절 그린 그림', desc: '해가 집보다 크다.', inspect: 'drawing' }),
    item('mother-letter', { name: '어머니의 오래된 편지', desc: '여러 번 접었다 편 자국이 있다.', inspect: 'letter' }),
  ].map((i) => [i.id, i]),
)

// { needs: [item ids], gives: item id, keep?: [ids that stay], say } - this
// version's puzzles need none, so there is none yet (how to add one: README).
export const RECIPES = []
