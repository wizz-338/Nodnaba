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
    // DEV 0.0.4: the shop's radio. Nothing here can be lost or thrown away:
    // the shelf and the toolbox give each thing again if it is somehow missing.
    item('aa-battery-1', { name: '새 AA 건전지', desc: '진열대에서 꺼낸 새 건전지. 포장에 ‘오래가는 별표 건전지’라고 적혀 있다.', combinable: true }),
    item('aa-battery-2', { name: '새 AA 건전지 하나 더', desc: '같은 건전지가 하나 더. 라디오에는 두 개가 들어간다.', combinable: true }),
    item('battery-set', { name: '새 건전지 두 개', desc: '라디오에 넣을 건전지 두 개를 한 손에 모아 쥐었다.', usable: true }),
    item('dry-cloth', { name: '마른 천', desc: '난로 옆에 걸려 있던 깨끗한 행주.', combinable: true }),
    item('cotton-swab', { name: '면봉', desc: '공구함 구석에 있던 면봉 몇 개.', combinable: true }),
    item('cleaning-kit', { name: '접촉부 청소 도구', desc: '면봉 끝에 마른 천을 감았다. 좁은 곳까지 닦을 수 있다.', usable: true }),
    item('screwdriver', { name: '작은 드라이버', desc: '사장님의 공구함에서 빌린 작은 십자 드라이버.', usable: true }),
    // DEV 0.0.5: found under the bus stop's bench (never opened further than it needs)
    item('wallet', { name: '갈색 지갑', desc: '정류장 벤치 아래에 떨어져 있던 오래된 갈색 가죽 지갑. 누구 걸까.', inspect: 'wallet' }),
    // DEV 0.0.7: the photo Minseok sent (a copy on the phone, kept in the bag to look at)
    item('old-photo', { name: '오래된 사진', desc: '민석이 보내 준 2010년 사진. 어릴 때 자주 가던 언덕 아래.', inspect: 'old-photo' }),
  ].map((i) => [i.id, i]),
)

// What goes together: { needs: [item ids, any order], gives: item id,
// keep?: [ids that stay], say }. A wrong pair takes nothing away; a pair made
// once is not made again (systems/InventorySystem.js). Other puzzles can add theirs.
export const RECIPES = [
  { id: 'cleaning-kit', needs: ['dry-cloth', 'cotton-swab'], gives: 'cleaning-kit', say: '면봉 끝에 천을 감았다. 접촉부를 닦기에 딱 좋겠다.' },
  { id: 'battery-set', needs: ['aa-battery-1', 'aa-battery-2'], gives: 'battery-set', say: '건전지 두 개를 한 손에 모아 쥐었다. 이제 넣기만 하면 된다.' },
]
