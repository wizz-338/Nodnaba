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
}
