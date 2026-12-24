// Hints, asked for one at a time. The first entry whose `done` is not true yet
// is the one that is offered, so they fit any order of play. levels: from a
// vague nudge to the exact step. if: only offered while it holds (optional
// things are only hinted at once the person has chosen to do them).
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
  { id: 'stairs', done: { flag: 'street:been' }, levels: ['복도 끝까지 걸어가 보자.', '계단은 창문을 지나 오른쪽에 있다.', '오른쪽 끝 계단 앞에서 E를 눌러 내려가자.'] },
  // DEV 0.0.3: grandma's photo is optional, so it is only hinted at once one has said yes
  {
    id: 'grandma-photo',
    if: { event: ['event_grandmother_photo_2026', 'accepted'] },
    done: { event: ['event_grandmother_photo_2026', 'completed'] },
    levels: ['할머니가 하신 말씀을 떠올려 보자.', '비가 왔고, 노란 우산이었고, 놀이터였다. 세 가지가 다 맞는 사진이 하나 있다.', '할머니께 다시 말을 걸어 사진첩을 열고, 비 오는 놀이터에서 노란 우산을 쓴 아이 사진을 고르자.'],
  },
  // DEV 0.0.4: the radio and the ledger are optional too: hinted at once one has offered to help
  {
    id: 'radio-open',
    if: { event: ['event_radio_repair_2026', 'accepted'] },
    done: { any: [{ is: ['radio', 'cover', 'open'] }, { radio: 'fixed' }] },
    levels: ['라디오가 왜 안 켜지는지부터 살펴보자.', '뒤쪽 건전지 덮개는 나사로 잠겨 있다. 사장님이 공구함이 계산대 아래 있다고 했다.', '계산대 끝 공구함에서 드라이버를 챙기고, 라디오 뒷면 건전지 덮개를 열자.'],
  },
  {
    id: 'radio-power',
    if: { event: ['event_radio_repair_2026', 'accepted'] },
    done: { any: [{ radio: 'works' }, { radio: 'fixed' }] },
    levels: ['오래된 건전지, 먼지 낀 접촉부. 하나씩 바꿔 보자.', '새 건전지는 진열대에 있다. 마른 천과 면봉을 맞추면 접촉부를 닦을 수 있다. 소지품에서 두 건전지도 하나로 모아 두자.', '다 쓴 건전지를 빼고, 접촉부를 닦고, 위 칸은 + 가 오른쪽, 아래 칸은 + 가 왼쪽으로 넣은 뒤 뚜껑을 닫자.'],
  },
  {
    id: 'radio-tune',
    if: { event: ['event_radio_repair_2026', 'accepted'] },
    done: { radio: 'fixed' },
    levels: ['사장님은 아침마다 듣던 방송이라고 했다.', '라디오 뒤 메모와 벽의 방송 안내표를 같이 보자. 안테나를 펴면 더 잘 잡힌다.', '안테나를 펴고 98.7 MHz에 맞추자. 뉴스 다음에 나오는 ‘아침의 음악’이다.'],
  },
  {
    id: 'ledger',
    if: { event: ['event_store_ledger_2026', 'asked'] },
    done: { event: ['event_store_ledger_2026', 'completed'] },
    levels: ['영수증과 장부를 나란히 놓고 보자.', '진열대의 가격표: 우유 2,000원, 빵 1,500원, 커피 1,000원.', '우유 하나 2,000 + 빵 둘 3,000 + 커피 하나 1,000 = 6,000원. 장부의 오후 합계를 6000으로 고쳐 적자.'],
  },
  { id: 'bus', done: { flag: 'street:bus' }, levels: ['골목을 천천히 둘러봐도 괜찮다. 출근은 버스로 한다.', '버스정류장은 골목 오른쪽 끝, 큰길 쪽에 있다.', '오른쪽 끝 버스정류장 표지판까지 걸어가자.'] },
]
