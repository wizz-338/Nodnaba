// Hints, asked for one at a time. The first entry whose `done` is not true yet
// is the one that is offered, so they fit any order of play. levels: from a
// vague nudge to the exact step.
const boxOpen = { is: ['box', 'state', 'open'] }

export const HINTS = [
  { id: 'yesterday', done: { any: [{ item: 'brass-key' }, boxOpen] }, levels: ['어제의 대화를 다시 확인해 볼까?', '친구가 책상에 대해 이야기했던 것 같다.', '책상 위의 책을 들어 올려 보자.'] },
  { id: 'drawer', done: { any: [{ is: ['desk', 'drawer', 'open'] }, boxOpen] }, levels: ['작은 열쇠가 맞을 만한 곳이 가까이에 있을 것 같다.', '책상 서랍에 열쇠 구멍이 있었다.', '소지품에서 작은 황동 열쇠를 손에 들고 책상 서랍에 써 보자.'] },
  { id: 'photo', done: { any: [{ clue: 'photo-date' }, boxOpen] }, levels: ['서랍 안에 오래된 물건이 남아 있다.', '사진은 앞면만 있는 게 아니다.', '서랍 속 가족사진을 뒤집어 보자.'] },
  { id: 'sketchbook', done: { any: [{ clue: 'box-number' }, boxOpen] }, levels: ['그림을 그리던 때에는 무엇이든 거기에 적어 두곤 했다.', '스케치북을 끝까지 넘겨 본 적이 있었나?', '책상 위 스케치북의 마지막 장을 펼쳐 보자.'] },
  { id: 'link', done: { any: [{ deduction: 'box-code' }, boxOpen] }, levels: ['적어 둔 단서들을 나란히 놓고 보면 어떨까.', '사진의 날짜와 스케치북의 메모가 서로 이어질 것 같다.', '기억 수첩(N)에서 ‘가족사진의 날짜’와 ‘보관함 비밀번호에 관한 메모’를 골라 이어 보자.'] },
  { id: 'box', done: boxOpen, levels: ['잠겨 있는 것이 하나 더 있다.', '창문 옆 보관함에 숫자 자물쇠가 달려 있다.', '보관함에 0905를 입력해 보자.'] },
  { id: 'door-key', done: { item: 'door-key' }, levels: ['보관함 안을 다 살펴봤던가?', '보관함 안에 익숙한 열쇠가 있다.', '보관함을 다시 열고 현관문 열쇠를 챙기자.'] },
  { id: 'going-out', done: { puzzle: 'going-out' }, levels: ['이제 나갈 준비가 된 것 같다.', '열쇠가 있으니 문을 잠그고 나갈 수 있다.', '방 오른쪽 끝 현관문에서 E를 누르자.'] },
  { id: 'stairs', done: { flag: 'episode1:end' }, levels: ['복도 끝까지 걸어가 보자.', '계단은 창문을 지나 오른쪽에 있다.', '오른쪽 끝 계단까지 걸어가자.'] },
]
