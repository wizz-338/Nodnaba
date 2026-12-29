// Clues: what helps with the problem at hand.
export const CLUES = {
  'missing-key': { title: '사라진 집 열쇠', text: '열쇠가 없으면 문을 잠그고 나갈 수 없다. 어제 어디에 뒀더라.' },
  'friend-message': { title: '민석의 메시지', text: '어제 내가 작은 열쇠를 책상에 올려놨다고 한다.' },
  'drawer-note': { title: '서랍 속 메모', text: '자꾸 잃어버리는 건 이제부터 보관함에 넣어 두기로 했다.' },
  'photo-date': { title: '가족사진의 날짜', text: '사진 뒷면에 “9월 5일, 우리 아이의 생일.”이라고 적혀 있다.', image: 'items/family-photo' },
  'box-number': { title: '보관함 비밀번호에 관한 메모', text: '스케치북 마지막 장에 보관함 번호는 내 생일이라고 적어 두었다.' },
  // DEV 0.0.3
  'grandma-photo': { title: '할머니가 찾는 사진', text: '손녀의 사진. 비가 오던 날, 노란 우산을 들고, 놀이터에서 찍었다고 한다.', image: 'album/yellow-umbrella' },
  // DEV 0.0.4: the shop
  'radio-note': { title: '라디오 뒤의 메모', text: '“아침마다 듣던 그 방송. 뉴스가 끝나면 나오는 노래.”', image: 'inspect/radio-back' },
  'broadcast-schedule': { title: '오래된 방송 안내표', text: '91.5 아침 뉴스 07:00, 94.3 생활 정보 07:30, 98.7 아침의 음악 07:40 (뉴스 다음), 103.1 교통 안내 08:00.', image: 'inspect/schedule' },
  'ledger-gap': { title: '맞지 않는 장부', text: '어제 오후 장부에는 5,500원. 사장님은 우유 하나, 빵 둘, 커피 하나였다고 기억한다.', image: 'inspect/ledger' },
  // DEV 0.0.5: which bus; whose wallet
  'company-address': { title: '회사 주소', text: '온결테크 본관: 한빛산업단지 3로 12. (총무팀 메시지)' },
  'route-map': { title: '정류장 노선 안내도', text: '17번: 꽃잎빌라 → 중앙시장 → 시민공원 → 시청 / 23번: 꽃잎빌라 → 중앙시장 → 한빛산업단지 → 연구단지 입구 / 41번: 꽃잎빌라 → 시민공원 → 터미널 → 중앙역', image: 'inspect/route-map' },
  'woman-hint': { title: '출근하는 사람의 말', text: '“산업단지 쪽이면 시장 지나서 오른쪽으로 가는 버스였던 것 같은데요.”', image: 'inspect/route-map' },
  'bus-timetable': { title: '종이 버스 시간표', text: '17번 · 23번 · 41번이 서는 정류장. 23번에는 ‘산업단지 방면’이라고 손으로 적혀 있다.', image: 'inspect/timetable' },
  'wallet-look': { title: '갈색 지갑', text: '갈색 가죽, 오른쪽 모서리에 오래된 흠집. 빵집 적립 카드, 작은 고양이 사진, 접힌 영수증.', image: 'inspect/wallet' },
  'wallet-owner': { title: '지갑을 찾는 사람', text: '중년 아저씨: “갈색이고, 모서리가 좀 까졌어요. 안에 고양이 사진도 하나 있는데.”', image: 'inspect/wallet' },
  // DEV 0.0.7: the old photo and today. `guess`: what Minseok thinks he remembers, not a fact
  'old-photo': { title: '오래된 사진 (2010)', text: '빨간 물탱크가 있는 언덕, X자 표지판과 줄무늬 차단기, 둥근 간판의 ‘행운문구’, 기울어진 어린 나무, 위로 이어진 계단.', image: 'inspect/old-photo-2010' },
  'guess-stationery': { title: '민석의 기억 (추측)', text: '“문구점 지나서 오른쪽이었나?” 민석도 확실하지는 않다고 했다.', guess: true },
  'guess-railway': { title: '민석의 기억 (추측)', text: '“아니다. 철길부터 건넜던 것 같은데.” 이것도 확실하지는 않다.', guess: true },
  'tank-was-red': { title: '분식집 할머니의 말', text: '“언덕 물탱크? 원래 빨간색이었어. 몇 년 전에 회색으로 칠했지.”' },
  'shop-was-stationery': { title: '건널목 앞 아저씨의 말', text: '“저 꽃집 자리? 옛날엔 문구점이었어. 행운문구.”' },
  'board-hill': { title: '동네 안내도', text: '건널목을 건너 계단을 오르면 ‘노을 언덕’. 하천을 따라가도 언덕으로 이어진다.', image: 'inspect/neighbourhood-board' },
  // what is there now (seen at the crossing); matched with the photo in the compare panel
  'now-tank': { title: '지금: 언덕 위 물탱크', text: '회색. 다리 네 개, 오른쪽에 사다리, 둥근 뚜껑. 칠이 벗겨진 아래로 빨간색이 비친다.', image: 'inspect/grey-tank', now: true },
  'now-crossing': { title: '지금: 철길 건널목', text: '경고등은 두 개짜리 새것이고 차단기도 바뀌었다. X자 표지판과 기둥 자리는 그대로다.', now: true },
  'now-tree': { title: '지금: 계단 아래 나무', text: '굵고 크게 자랐다. 줄기가 오른쪽으로 기운 모양은 그대로다.', now: true },
  'now-shop': { title: '지금: 온새 꽃집', text: '아치형 창문, 둥근 간판 걸이. 새 간판 아래로 ‘행운문구’ 글자 자국이 남아 있다.', image: 'inspect/florist-sign', now: true },
  'now-stairs': { title: '지금: 언덕 아래 계단', text: '철길 너머로 계단이 그대로 있다. 난간 기둥 하나가 부러진 것도.', now: true },
  'now-postbox': { title: '지금: 빨간 우체통', text: '모퉁이의 빨간 우체통. 빨갛기는 하다.', now: true },
  'now-old-stationery': { title: '지금: 상점거리의 ‘동네문구’', text: '셔터가 내려진 다른 문구점. 둥근 간판도, 아치형 창문도 없다.', now: true },
  // what comparing found
  'match-tank': { title: '같은 물탱크', text: '색은 바뀌었지만 다리 넷, 오른쪽 사다리, 둥근 뚜껑이 같다. 칠 아래로 빨간색도 보인다.', match: true },
  'match-crossing': { title: '같은 건널목', text: '경고등과 차단기는 새것이지만, X자 표지판과 철길 앞 기둥 자리가 같다.', match: true },
  'match-tree': { title: '같은 나무', text: '훨씬 커졌지만 오른쪽으로 기운 줄기가 사진 속 어린 나무 그대로다.', match: true },
  'match-shop': { title: '문구점이 있던 자리', text: '같은 아치형 창문과 둥근 간판 걸이. 꽃집 간판 아래 ‘행운문구’ 자국.', match: true },
  'match-stairs': { title: '같은 계단', text: '철길 너머 언덕으로 오르는 계단. 지금도 그대로 있다.', match: true },
  // EPISODE 05 (the office): the report's table 3, one row off
  'lead-mail': { title: '팀장님의 메일', text: '“회의 전에 시험 보고서 3번 표 한 번만 봐 줘. 숫자가 좀 이상한 것 같은데.”' },
  'report-table': { title: '보고서 v3의 표 3', text: '기준 42.0 이하 합격. A 41.2 · B 39.8 · C 43.9 (불합격) · D 38.7 · E 40.1 · F (빈칸).' },
  'data-raw': { title: '원본 측정값 (유나)', text: 'A 41.2 · B 39.8 · C 40.5 · D 43.9 · E 38.7 · F 40.1. 기준을 넘는 것은 D 하나.' },
  'data-old': { title: '지난달 시험 데이터', text: '다른 제품의 지난달 측정값. A 40.9 · B 41.6 · C 39.2 · D 40.0. 이번 보고서와는 상관없다.' },
  'history-blank-row': { title: '파일 수정 이력', text: 'v3 어제 17:52 서준 ‘표 3 빈 줄 정리’ · v2 어제 16:30 유나 ‘측정값 입력’ · v1 그저께 나 ‘표 틀 만들기’.' },
  'compare-shift': { title: '문서 비교 (v2 ↔ v3)', text: 'v3에서 C의 줄(40.5)이 사라지고, 그 아래 D·E·F 값이 한 줄씩 위로 올라갔다. 마지막 줄이 비었다.' },
  'seojun-said': { title: '서준의 말', text: '“어제 3번 표에 빈 줄이 하나 있길래 지웠는데요….”' },
  'numbers-off': { title: '어긋난 숫자', text: '표 3의 C부터 아래 값이 원본보다 한 줄씩 위에 있다. 그래서 C가 불합격으로, F가 빈칸으로 나왔다.' },
}
