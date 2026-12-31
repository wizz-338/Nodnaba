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
  // DEV 0.0.5: which bus (the wallet and the rest are never hinted at: they are only there to be found)
  {
    id: 'bus-route',
    if: { flag: 'stop:been' },
    done: { any: [{ event: ['event_bus_route_2026', ['boarded', 'arrived']] }] },
    levels: ['회사가 어디 있는지부터 떠올려 보자.', '휴대폰의 총무팀 메시지에 회사 주소가 있다. 정류장의 노선 안내도와 비교해 보자.', '회사는 한빛산업단지에 있다. 한빛산업단지를 지나는 건 23번. 23번이 오면 앞문으로 타자. 안 오면 벤치나 표지판에서 조금 더 기다리면 된다.'],
  },
  {
    id: 'bus-off',
    if: { flag: 'bus:in' },
    done: { event: ['event_bus_route_2026', 'arrived'] },
    levels: ['창밖을 보거나, 자리에 앉거나, 그냥 가만히 있어도 된다.', '서둘러 내리고 싶으면 문 옆 노선 안내판에서 ‘목적지까지 이동한다’를 고르자.', '한빛산업단지 안내 방송이 나오면 하차 벨(빨간 버튼)을 누르고, 버스가 서면 가운데 뒷문으로 내리자.'],
  },
  // EPISODE 05: the office. The day's work (the report, the printer, the meeting, the afternoon)
  { id: 'office-desk', if: { flag: 'office:in' }, done: { any: [{ clue: 'lead-mail' }, { flag: 'office:done' }] }, levels: ['출근했으니 일단 자리로 가자.', '3층 사무실, 창가 쪽에서 두 번째 책상이 내 자리다.', '내 자리의 업무용 PC를 켜고 메일을 확인하자.'] },
  { id: 'office-data', if: { clue: 'lead-mail' }, done: { any: [{ clue: 'data-raw' }, { flag: 'office:done' }] }, levels: ['표가 맞는지 보려면 비교할 것이 필요하다.', '원본 측정값은 유나 씨가 갖고 있다.', '유나 씨에게 말을 걸어 원본 데이터를 부탁한 뒤, PC의 ‘시험 데이터’ 폴더에서 열어 보자.'] },
  { id: 'office-off', if: { clue: 'data-raw' }, done: { any: [{ clue: 'numbers-off' }, { puzzle: 'puzzle_office_report_2026' }, { flag: 'office:done' }] }, levels: ['표와 원본 숫자를 나란히 놓고 보자.', 'A와 B는 같다. C부터 보자.', '수첩(N)에서 ‘보고서 v3의 표 3’과 ‘원본 측정값’을 이어 보자.'] },
  { id: 'office-cause', if: { clue: 'numbers-off' }, done: { any: [{ puzzle: 'puzzle_office_report_2026' }, { flag: 'office:done' }] }, levels: ['숫자가 왜 밀렸을까. 누가 언제 표를 고쳤는지 알 수 있다.', 'PC에서 파일 수정 이력을 보거나, 문서 비교로 v2와 v3을 비교하자. 서준 씨에게 물어봐도 된다.', '수첩에서 ‘어긋난 숫자’와 ‘파일 수정 이력’을 이어 보자.'] },
  { id: 'office-fix', if: { puzzle: 'puzzle_office_report_2026' }, done: { any: [{ flag: 'office:printed' }, { flag: 'office:done' }] }, levels: ['원인을 알았으니 고치고 회의 자료를 준비하자.', 'PC의 보고서에서 ‘표 3 고치기’, 그다음 ‘인쇄’.', '프린터가 멈추면 프린터 앞에서 앞 덮개를 열고, 걸린 종이를 빼고, 덮개를 닫자.'] },
  { id: 'office-meeting', if: { flag: 'office:printed' }, done: { any: [{ event: ['event_office_meeting_2026', 'done'] }, { flag: 'office:done' }] }, levels: ['회의 자료가 준비됐다.', '회의실은 사무실 오른쪽 끝 문이다.', '사무실 오른쪽 끝 회의실로 들어가자.'] },
  { id: 'office-afternoon', if: { flag: 'office:lunch' }, done: { flag: 'office:afternoon' }, levels: ['오후 업무가 남아 있다. 휴게실이나 옥상에 들러도 된다.', '내 자리의 PC에서 오후 할 일을 확인하자.', 'PC의 ‘오후 할 일’에서 세 가지를 모두 끝내자: 회의록 메일, 최종본 저장, 재시험 일정.'] },
  { id: 'office-leave', if: { flag: 'office:afternoon' }, done: { any: [{ flag: 'office:done' }, { flag: 'office:left' }] }, levels: ['오늘 일은 끝났다.', '팀장님께 인사하고 퇴근하자.', '팀장님 자리에서 인사한 뒤, 사무실 왼쪽 끝 엘리베이터로 내려가 로비 문으로 나가자.'] },
  // DEV 0.0.7: the evening. Minseok, the photo, the hill (all of it can be left out)
  {
    id: 'minseok',
    if: { all: [{ flag: 'evening:start' }, { not: { flag: 'home:done' } }] },
    done: { any: [{ flag: 'minseok:met' }, { flag: 'home:done' }] },
    levels: ['휴대폰에 민석의 메시지가 와 있다. 답장은 해도, 안 해도 된다.', '만나러 가려면 회사 앞 오른쪽 끝에서 상점거리 쪽으로 가자. 그냥 집에 가도 된다.', '상점거리 어묵 가게 앞에 민석이 있다. 피곤하다고 했다면, 메시지에서 다시 연락할 수 있다.'],
  },
  {
    id: 'childhood-place',
    if: { item: 'old-photo' },
    done: { any: [{ puzzle: 'puzzle_childhood_place_2026' }, { event: ['event_just_beautiful_2026', ['arrived', 'watched', 'left']] }] },
    levels: ['사진 속에 지금도 남아 있을 만한 것이 있다. 색보다 모양을 보자.', '상점거리 오른쪽 끝에서 철길 쪽으로 가 보자. 건널목, 꽃집, 계단, 언덕 위 물탱크를 하나씩 살펴보자.', '소지품의 사진을 열고 ‘지금 풍경과 비교’를 누르자. 건널목과 계단처럼 모양이 같은 두 가지를 맞춘 뒤, 수첩에서 이어 보자. 바로 건널목을 건너 계단을 올라가도 된다.'],
  },
  {
    id: 'hill',
    if: { item: 'old-photo' },
    done: { event: ['event_just_beautiful_2026', ['arrived', 'watched', 'left']] },
    levels: ['언덕으로 가는 길은 둘이다.', '철길 건널목을 건너 계단을 오르는 지름길, 아니면 하천을 따라 도는 길.', '건널목 앞에서 E(기차가 지나가면 잠깐 기다리자), 또는 오른쪽 끝 하천길로.'],
  },
  // DEV 0.0.8: EPISODE 07. Home, and the end of the day (nothing at home is needed: one can just sleep)
  { id: 'home', if: { all: [{ flag: 'ep7:start' }, { not: { flag: 'home:in' } }] }, done: { flag: 'home:in' }, levels: ['오늘은 이만 들어가자.', '꽃잎빌라는 골목 왼쪽 끝, 정류장에서 걸어 돌아가는 길에 있다.', '골목 왼쪽 끝 꽃잎빌라 입구로 들어가 계단을 올라가자. 편의점에 들러도 된다.'] },
  { id: 'night-room', if: { flag: 'home:in' }, done: { event: ['event_sleep_2026', 'slept'] }, levels: ['오늘 하루는 끝났다. 하고 싶은 걸 하다가 자면 된다.', '불을 켜거나, 창밖을 보거나, 스케치북에 오늘을 적어 둘 수도 있다. 하지 않아도 된다.', '잘 준비가 되면 침대에서 ‘이제 잔다’를 고르자.'] },
  { id: 'bus', done: { flag: 'street:bus' }, levels: ['골목을 천천히 둘러봐도 괜찮다. 출근은 버스로 한다.', '버스정류장은 골목 오른쪽 끝, 큰길 쪽에 있다.', '오른쪽 끝 버스정류장 표지판까지 걸어가자.'] },
]
