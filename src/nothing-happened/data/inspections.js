// Things seen close up. One entry = one thing, with views (front, back, pages,
// inside). Sizes are in a 240x150 frame.
//
// view: { art, say?, enter?, layers?, texts?, spots?, turn? }
//   say     what is thought on opening it (a line, or a list read one by one)
//   enter   effects each time it is shown (game/Story.js); getting twice is harmless
//   layers  pictures on top: { art, x, y, w, h, if? }
//   texts   handwriting: { text, x, y, w, size, tilt? }
//   spots   places to click: { id, label, x, y, w, h, if?, do: effects, use? }
//           use: { item, do, no }: what happens with that item in hand, and the line without it
//   turn    [{ label, to: view, if? }]: turning over, turning pages
// start: a view's name, or [{ if, view }, ..., { view }]: the first that fits.
const has = (item) => ({ item })
const no = (c) => ({ not: c })
const big = (id) => ({ art: `items/${id}`, x: 60, y: 15, w: 120, h: 120 })

export const INSPECTIONS = {
  desk: {
    title: '책상',
    start: 'top',
    views: {
      top: {
        art: 'inspect/desk',
        say: '어젯밤에 읽다 만 책이 그대로 있다.',
        layers: [
          { art: 'items/brass-key', x: 60, y: 34, w: 40, h: 40, if: { all: [{ is: ['desk', 'book', 'moved'] }, no(has('brass-key'))] } },
          { art: 'inspect/book', x: 36, y: 16, w: 96, h: 70, if: no({ is: ['desk', 'book', 'moved'] }) },
          { art: 'inspect/book', x: 92, y: 20, w: 96, h: 70, if: { is: ['desk', 'book', 'moved'] } },
        ],
        spots: [
          { id: 'book', label: '책', x: 38, y: 18, w: 92, h: 64, if: no({ is: ['desk', 'book', 'moved'] }), do: [{ sound: 'paper' }, { set: ['desk', 'book', 'moved'] }, { say: '책을 들어 올리자 작은 열쇠가 있었다.' }] },
          { id: 'brass-key', label: '작은 열쇠', x: 56, y: 36, w: 38, h: 36, if: { all: [{ is: ['desk', 'book', 'moved'] }, no(has('brass-key'))] }, do: [{ give: 'brass-key' }, { solve: 'yesterday' }, { say: ['작은 황동 열쇠다.', '현관문 열쇠는 아니다. 그건 이것보다 훨씬 크다.'] }] },
          { id: 'book-moved', label: '책', x: 98, y: 22, w: 86, h: 62, if: { is: ['desk', 'book', 'moved'] }, do: [{ say: '서른 쪽쯤에서 멈춰 있다. 다음에 마저 읽어야지.' }] },
          { id: 'pencils', label: '연필꽂이', x: 192, y: 0, w: 36, h: 48, do: [{ say: '연필이 네 자루. 한동안 깎은 적이 없다.' }] },
          {
            id: 'drawer', label: '잠긴 서랍', x: 26, y: 106, w: 188, h: 40, if: no({ is: ['desk', 'drawer', 'open'] }),
            use: { item: 'brass-key', do: [{ used: 'brass-key' }, { sound: 'unlock' }, { set: ['desk', 'drawer', 'open'] }, { solve: 'drawer' }, { go: 'drawer' }], no: '잠겨 있다. 작은 열쇠 구멍이 있다.' },
          },
          { id: 'drawer-open', label: '서랍', x: 26, y: 106, w: 188, h: 40, if: { is: ['desk', 'drawer', 'open'] }, do: [{ sound: 'drawer' }, { go: 'drawer' }] },
        ],
      },
      drawer: {
        art: 'inspect/drawer',
        say: '서랍 안에서 오래된 종이 냄새가 난다.',
        layers: [
          { art: 'items/family-photo', x: 28, y: 18, w: 72, h: 72, if: no(has('family-photo')) },
          { art: 'items/hand-note', x: 92, y: 24, w: 66, h: 66, if: no(has('hand-note')) },
          { art: 'items/pocket-notebook', x: 148, y: 40, w: 70, h: 70, if: no(has('pocket-notebook')) },
        ],
        spots: [
          { id: 'photo', label: '가족사진', x: 34, y: 28, w: 60, h: 52, if: no(has('family-photo')), do: [{ give: 'family-photo' }, { inspect: 'photo' }] },
          { id: 'note', label: '손글씨 메모', x: 104, y: 32, w: 42, h: 50, if: no(has('hand-note')), do: [{ give: 'hand-note' }, { inspect: 'note' }] },
          { id: 'notebook', label: '작은 수첩', x: 158, y: 46, w: 50, h: 58, if: no(has('pocket-notebook')), do: [{ give: 'pocket-notebook' }, { inspect: 'pocket-notebook' }] },
          { id: 'eraser', label: '지우개', x: 26, y: 96, w: 36, h: 14, do: [{ say: '모서리만 닳은 지우개.' }] },
        ],
        turn: [{ label: '책상 위 보기', to: 'top' }],
      },
    },
  },

  photo: {
    title: '오래된 가족사진',
    start: 'front',
    views: {
      front: { art: 'inspect/photo-front', say: '이 언덕, 어디였더라. 손을 꼭 잡고 있던 건 기억난다.', turn: [{ label: '뒤집기', to: 'back' }] },
      back: {
        art: 'inspect/photo-back',
        say: '어머니의 글씨다.',
        enter: [{ clue: 'photo-date' }],
        texts: [{ text: '9월 5일,\n우리 아이의 생일.', x: 58, y: 52, w: 124, size: 19, tilt: -3 }],
        turn: [{ label: '뒤집기', to: 'front' }],
      },
    },
  },

  note: {
    title: '손글씨 메모',
    start: 'front',
    views: {
      front: {
        art: 'inspect/note',
        say: '내 글씨다. 그래서 정말 그렇게 했던가.',
        enter: [{ clue: 'drawer-note' }],
        texts: [{ text: '자꾸 잃어버리는 건\n이제부터 전부\n보관함에!', x: 66, y: 38, w: 108, size: 16, tilt: -2 }],
      },
    },
  },

  'pocket-notebook': {
    title: '작은 수첩',
    start: 'front',
    views: {
      front: {
        art: 'inspect/pocket-notebook',
        say: '어릴 때 쓰던 수첩이다. 별일 없던 날들이 가득하다.',
        enter: [{ memory: 'ordinary-days' }],
        texts: [
          { text: '구름이 엄청 컸다.', x: 27, y: 82, w: 88, size: 12 },
          { text: '비가 와서\n천천히 걸었다.', x: 27, y: 98, w: 88, size: 12 },
          { text: '집에 가는 길.\n아무 일도 없었다.', x: 126, y: 32, w: 88, size: 12 },
        ],
      },
    },
  },

  sketchbook: {
    title: '스케치북',
    start: 'cover',
    views: {
      cover: { art: 'inspect/sketch-cover', say: '언젠가 다시 그림을 그려야겠다.', texts: [{ text: '스케치북', x: 64, y: 30, w: 112, size: 18 }], turn: [{ label: '넘기기', to: 'page' }] },
      page: { art: 'inspect/sketch-page', say: '그리다 만 언덕. 어디까지 그리려고 했는지 모르겠다.', turn: [{ label: '앞 장', to: 'cover' }, { label: '마지막 장', to: 'last' }] },
      last: {
        art: 'inspect/sketch-last',
        say: '이런 걸 적어 뒀었나.',
        enter: [{ clue: 'box-number' }],
        texts: [{ text: '보관함 번호는 내 생일.\n이것까지\n잊어버리지는 않겠지.', x: 46, y: 42, w: 152, size: 18, tilt: -1 }],
        turn: [{ label: '앞 장', to: 'page' }],
      },
    },
  },

  box: {
    title: '오래된 보관함',
    start: [{ if: { is: ['box', 'state', 'open'] }, view: 'inside' }, { view: 'closed' }],
    views: {
      closed: {
        art: 'inspect/box-closed',
        say: '이사할 때마다 따라온 보관함. 숫자 자물쇠가 달려 있다.',
        spots: [
          { id: 'dial', label: '숫자 자물쇠', x: 84, y: 58, w: 72, h: 40, do: [{ lock: 'box' }] },
          { id: 'lid', label: '뚜껑', x: 58, y: 20, w: 124, h: 34, do: [{ say: '번호를 맞춰야 열린다.' }] },
        ],
      },
      inside: {
        art: 'inspect/box-open',
        say: '버리지 못한 것들이 들어 있다.',
        layers: [
          { art: 'items/childhood-drawing', x: 40, y: 48, w: 56, h: 56, if: no(has('childhood-drawing')) },
          { art: 'items/door-key', x: 95, y: 66, w: 50, h: 50, if: no(has('door-key')) },
          { art: 'items/mother-letter', x: 146, y: 50, w: 52, h: 52, if: no(has('mother-letter')) },
        ],
        spots: [
          { id: 'door-key', label: '현관문 열쇠', x: 97, y: 78, w: 46, h: 38, if: no(has('door-key')), do: [{ give: 'door-key' }, { say: '찾았다. 이제 문을 잠그고 나갈 수 있다.' }] },
          { id: 'drawing', label: '어린 시절 그린 그림', x: 42, y: 54, w: 52, h: 44, if: no(has('childhood-drawing')), do: [{ give: 'childhood-drawing' }, { inspect: 'drawing' }] },
          { id: 'letter', label: '오래된 편지', x: 148, y: 56, w: 48, h: 40, if: no(has('mother-letter')), do: [{ give: 'mother-letter' }, { inspect: 'letter' }] },
        ],
      },
    },
  },

  drawing: { title: '어린 시절 그린 그림', start: 'front', views: { front: { art: 'inspect/drawing', say: ['해가 집보다 크다.', '그때는 그게 이상하지 않았다.'] } } },

  letter: {
    title: '어머니의 오래된 편지',
    start: 'front',
    views: {
      front: {
        art: 'inspect/letter',
        enter: [{ memory: 'small-laughs' }],
        texts: [{ text: '네가 어른이 되어서도\n지금처럼 사소한 것에\n웃을 수 있었으면 좋겠다.', x: 46, y: 46, w: 148, size: 17, tilt: -1 }],
      },
    },
  },

  'brass-key': { title: '작은 황동 열쇠', start: 'front', views: { front: { art: 'inspect/table', layers: [big('brass-key')], say: '작은 서랍이나 상자에 맞을 것 같다.' } } },
  'door-key': { title: '현관문 열쇠', start: 'front', views: { front: { art: 'inspect/table', layers: [big('door-key')], say: '파란 고리가 달려 있다. 잃어버리지 말라고 단 건데.' } } },

  // ---- ordinary things, with nothing to find
  fridge: {
    title: '냉장고 메모',
    start: 'front',
    views: {
      front: { art: 'inspect/fridge-note', say: '어머니가 남겨둔 손글씨 메모.', texts: [{ text: '밥 꼭 챙겨 먹기!', x: 66, y: 62, w: 108, size: 19, tilt: -4 }], turn: [{ label: '뒤집기', to: 'back' }] },
      back: { art: 'inspect/fridge-note-back', say: '뒷면은 장 볼 목록이다. 두부는 아직 안 샀다.', texts: [{ text: '두부\n대파\n계란', x: 76, y: 32, w: 90, size: 15 }], turn: [{ label: '뒤집기', to: 'front' }] },
    },
  },
  clock: { title: '벽시계', start: 'front', views: { front: { art: 'inspect/clock', say: '오전 7시 10분.' } } },
  shelf: {
    title: '선반',
    start: 'front',
    views: {
      front: {
        art: 'inspect/shelf',
        say: '읽은 책과 읽으려고 산 책이 섞여 있다.',
        spots: [
          { id: 'books', label: '책', x: 8, y: 26, w: 142, h: 96, do: [{ say: '제목만 봐도 그때 살던 방이 떠오른다.' }] },
          { id: 'plant', label: '화분', x: 166, y: 40, w: 66, h: 82, do: [{ say: '새 잎이 하나 났다. 언제 났지.' }] },
        ],
      },
    },
  },

  // ---- DEV 0.0.3: the street. Looking is always optional; each look is
  // counted in the save (progress.seen) for whoever writes the later eras.
  'pole-notice': {
    title: '전봇대 공고문',
    start: 'front',
    views: {
      front: {
        art: 'inspect/pole-notice',
        texts: [
          { text: '동네 대청소\n12월 20일 (일)\n오전 9시', x: 82, y: 36, w: 62, size: 9 },
          { text: '고양이를 찾습니다\n회색 줄무늬 · 보리', x: 98, y: 98, w: 60, size: 8, tilt: 3 },
        ],
        say: ['동네 대청소 안내. 이번 일요일 아침 아홉 시.', '그 아래에는 고양이를 찾는다는 종이가 반쯤 떨어져 있다. 보리는 집에 갔을까.'],
      },
    },
  },
  'laundry-sign': {
    title: '세탁소 간판',
    start: 'front',
    views: { front: { art: 'inspect/laundry-sign', say: ['간판이 조금 기울어 있다.', '나사 하나가 빠진 채로, 몇 년째 저렇게 버티고 있다.'] } },
  },
  boxes: {
    title: '편의점 앞 상자',
    start: 'front',
    views: {
      front: {
        art: 'inspect/boxes',
        texts: [
          { text: '컵라면', x: 34, y: 88, w: 28, size: 7 },
          { text: '생수', x: 120, y: 96, w: 24, size: 7 },
          { text: '휴지', x: 56, y: 42, w: 24, size: 7 },
        ],
        say: ['아침에 들어온 물건들이다.', '상자 귀퉁이마다 연필로 숫자가 적혀 있다. 사장님 글씨다.'],
      },
    },
  },
  bicycle: {
    title: '자전거',
    start: 'front',
    views: { front: { art: 'inspect/bicycle', say: ['손잡이에 작은 병아리 장식이 달려 있다.', '어릴 때는 매일 타고 다녔는데.'] } },
  },
  bench: {
    title: '벤치',
    start: 'front',
    views: { front: { art: 'inspect/bench', say: '여기 앉아 본 적이 있었나.' } },
  },
  pots: {
    title: '화분',
    start: 'front',
    views: {
      front: {
        art: 'inspect/pots',
        texts: [{ text: '순이', x: 110, y: 104, w: 28, size: 8 }],
        say: ['추운데도 잘 버티고 있네.', '가운데 화분에는 이름표가 붙어 있다. ‘순이’.'],
      },
    },
  },
  swing: {
    title: '그네',
    start: 'front',
    views: { front: { art: 'inspect/swing', say: ['노란 그네. 앉는 자리가 반질반질하다.', '얼마나 많은 아이들이 여기 앉았을까.'] } },
  },
  'bus-sign': {
    title: '버스정류장 표지판',
    start: 'front',
    views: {
      front: {
        art: 'inspect/bus-sign',
        texts: [{ text: '버스정류장 →\n102 · 7016', x: 40, y: 28, w: 160, size: 14 }],
        say: ['큰길로 나가서 오른쪽이 버스정류장이다.', '102번이 오려면 아직 몇 분 남았다.'],
      },
    },
  },
  mailbox: {
    title: '우편함',
    start: 'front',
    views: {
      front: {
        art: 'inspect/mailbox',
        say: ['우리 집 우편함은 비어 있다.', '옆집 우편함에 편지 하나가 삐죽 나와 있다. 요즘도 손으로 편지를 쓰는 사람이 있구나.'],
      },
    },
  },
  umbrella: {
    title: '두고 간 우산',
    start: 'front',
    views: {
      front: {
        art: 'inspect/umbrella',
        say: ['누가 두고 간 비닐우산이다.', '며칠 전 비 오던 날의 물방울 자국이 그대로 말라 있다.', '주인이 찾으러 오겠지. 그대로 두자.'],
      },
    },
  },
  // ---- DEV 0.0.4: the corner shop. The radio's own controls are in its panel
  // (components/RadioPanel.jsx); here it is looked at, side by side.
  radio: {
    title: '오래된 라디오',
    start: 'front',
    // what its controls panel (components/RadioPanel.jsx) shows over these views
    panelArt: ['inspect/radio-bay-open', 'inspect/radio-bay-closed', 'inspect/battery', 'inspect/radio-front-on'],
    views: {
      front: {
        art: 'inspect/radio-front',
        say: '오래된 라디오. 앞면의 은색 글씨가 반쯤 지워졌다.',
        layers: [{ art: 'inspect/radio-display-on', x: 128, y: 32, w: 92, h: 28, if: { radio: 'playing' } }],
        spots: [
          { id: 'power', label: '전원 버튼', x: 126, y: 112, w: 40, h: 20, do: [{ radio: 'power' }] },
          { id: 'speaker', label: '스피커', x: 22, y: 36, w: 96, h: 86, do: [{ say: '스피커 망 사이에 먼지가 조금 앉았다. 오래 틀어 놓았던 자국이다.' }] },
          { id: 'display', label: '주파수 표시창', x: 126, y: 30, w: 96, h: 32, do: [{ radio: 'panel', mode: 'front' }] },
          { id: 'tuning', label: '주파수 다이얼', x: 176, y: 70, w: 42, h: 42, do: [{ radio: 'panel', mode: 'front' }] },
          { id: 'volume', label: '볼륨 다이얼', x: 132, y: 74, w: 34, h: 34, do: [{ radio: 'panel', mode: 'front' }] },
        ],
        turn: [{ label: '뒤로 돌려 보기', to: 'back' }, { label: '위에서 보기', to: 'top' }],
      },
      back: {
        art: 'inspect/radio-back',
        say: '뒷면. 건전지 덮개가 작은 나사로 고정되어 있다.',
        layers: [
          { art: 'inspect/radio-bay', x: 58, y: 38, w: 124, h: 84, if: { is: ['radio', 'cover', 'open'] } },
          { art: 'inspect/radio-old-batteries', x: 66, y: 48, w: 108, h: 64, if: { all: [{ is: ['radio', 'cover', 'open'] }, { is: ['radio', 'old', 'in'] }] } },
        ],
        texts: [{ text: '아침마다 듣던 그 방송.\n뉴스가 끝나면\n나오는 노래.', x: 186, y: 34, w: 46, size: 7, tilt: 2 }],
        spots: [
          { id: 'cover', label: '건전지 덮개', x: 58, y: 38, w: 124, h: 84, if: { not: { is: ['radio', 'cover', 'open'] } }, do: [{ radio: 'openCover' }] },
          { id: 'bay', label: '건전지 칸', x: 58, y: 38, w: 124, h: 84, if: { is: ['radio', 'cover', 'open'] }, do: [{ radio: 'panel', mode: 'bay' }] },
          { id: 'sticker', label: '제품 스티커', x: 18, y: 28, w: 40, h: 44, do: [{ say: ['‘별빛전자 SR-7’. 1989년 제조.', '사장님보다 나이가 많다는 말이 맞는 것 같다.'] }] },
          { id: 'memo', label: '손글씨 메모', x: 182, y: 26, w: 52, h: 66, do: [{ clue: 'radio-note' }, { say: ['테이프로 붙여 둔 메모. 글씨가 많이 바랬다.', '아침마다 듣던 그 방송. 뉴스가 끝나면 나오는 노래.'] }] },
        ],
        turn: [{ label: '앞으로 돌려 보기', to: 'front' }, { label: '위에서 보기', to: 'top' }],
      },
      top: {
        art: 'inspect/radio-top',
        say: '위쪽. 손잡이와 접힌 안테나가 있다.',
        layers: [{ art: 'inspect/radio-antenna-up', x: 120, y: 0, w: 120, h: 80, if: { is: ['radio', 'antenna', 'up'] } }],
        spots: [
          { id: 'antenna', label: '안테나', x: 128, y: 20, w: 100, h: 60, do: [{ radio: 'panel', mode: 'antenna' }] },
          { id: 'handle', label: '손잡이', x: 30, y: 70, w: 90, h: 40, do: [{ say: '손잡이 가죽이 닳아 반들반들하다. 많이 들고 다녔나 보다.' }] },
        ],
        turn: [{ label: '앞으로 돌려 보기', to: 'front' }, { label: '뒤로 돌려 보기', to: 'back' }],
      },
    },
  },
  'battery-rack': {
    title: '건전지 진열대',
    start: 'front',
    views: {
      front: {
        art: 'inspect/battery-rack',
        say: '건전지, 테이프, 전구 같은 것들이 걸려 있다.',
        texts: [
          { text: 'AA 2개\n1,500', x: 30, y: 104, w: 40, size: 7 },
          { text: 'AAA\n1,500', x: 98, y: 104, w: 36, size: 7 },
        ],
        layers: [
          { art: 'items/aa-battery-1', x: 30, y: 46, w: 32, h: 32, if: { not: { any: [{ item: 'aa-battery-1' }, { item: 'battery-set' }] } } },
          { art: 'items/aa-battery-2', x: 62, y: 46, w: 32, h: 32, if: { not: { any: [{ item: 'aa-battery-2' }, { item: 'battery-set' }] } } },
        ],
        spots: [
          { id: 'aa-1', label: 'AA 건전지', x: 28, y: 40, w: 34, h: 50, if: { not: { any: [{ item: 'aa-battery-1' }, { item: 'battery-set' }] } }, do: [{ when: [{ if: { flag: 'store:permission' }, do: [{ give: 'aa-battery-1' }, { say: '새 AA 건전지를 하나 집었다.' }] }, { do: [{ say: '가게 물건이다. 사장님께 먼저 여쭤보자.' }] }] }] },
          { id: 'aa-2', label: 'AA 건전지', x: 62, y: 40, w: 34, h: 50, if: { not: { any: [{ item: 'aa-battery-2' }, { item: 'battery-set' }] } }, do: [{ when: [{ if: { flag: 'store:permission' }, do: [{ give: 'aa-battery-2' }, { say: '하나 더. 라디오에는 두 개가 들어간다.' }] }, { do: [{ say: '가게 물건이다. 사장님께 먼저 여쭤보자.' }] }] }] },
          { id: 'aaa', label: 'AAA 건전지', x: 96, y: 40, w: 40, h: 50, do: [{ say: '이건 더 가는 건전지다. 라디오에는 안 맞을 것 같다.' }] },
          { id: 'bulbs', label: '전구와 테이프', x: 150, y: 30, w: 80, h: 90, do: [{ say: '전구, 절연 테이프, 고무줄. 동네 가게에는 별게 다 있다.' }] },
        ],
      },
    },
  },
  toolbox: {
    title: '작은 공구함',
    start: [{ if: { flag: 'store:permission' }, view: 'open' }, { view: 'closed' }],
    views: {
      closed: { art: 'inspect/toolbox-closed', say: '계산대 아래의 공구함. 사장님 물건이다. 먼저 여쭤보자.' },
      open: {
        art: 'inspect/toolbox-open',
        say: '나사, 테이프, 고무줄. 정리는 안 되어 있지만 필요한 건 다 있다.',
        layers: [
          { art: 'items/screwdriver', x: 40, y: 54, w: 64, h: 40, if: { not: { item: 'screwdriver' } } },
          { art: 'items/cotton-swab', x: 136, y: 60, w: 52, h: 34, if: { not: { any: [{ item: 'cotton-swab' }, { item: 'cleaning-kit' }] } } },
        ],
        spots: [
          { id: 'screwdriver', label: '작은 드라이버', x: 38, y: 50, w: 70, h: 46, if: { not: { item: 'screwdriver' } }, do: [{ give: 'screwdriver' }, { say: '작은 십자 드라이버. 라디오 뒤 나사에 맞을 것 같다.' }] },
          { id: 'cotton-swab', label: '면봉', x: 132, y: 56, w: 60, h: 40, if: { not: { any: [{ item: 'cotton-swab' }, { item: 'cleaning-kit' }] } }, do: [{ give: 'cotton-swab' }, { say: '면봉 몇 개. 좁은 곳을 닦기 좋겠다.' }] },
          { id: 'junk', label: '나사와 테이프', x: 20, y: 100, w: 200, h: 36, do: [{ say: '나사 몇 개가 굴러다닌다. 어디서 빠진 건지는 사장님도 모를 것 같다.' }] },
        ],
      },
    },
  },
  'coffee-corner': {
    title: '난로 옆 작은 탁자',
    start: 'front',
    views: {
      front: {
        art: 'inspect/coffee-corner',
        say: '종이컵, 믹스커피, 보온병. 사장님의 아침이다.',
        layers: [{ art: 'items/dry-cloth', x: 168, y: 26, w: 54, h: 54, if: { not: { any: [{ item: 'dry-cloth' }, { item: 'cleaning-kit' }] } } }],
        spots: [
          { id: 'cloth', label: '마른 행주', x: 164, y: 22, w: 62, h: 62, if: { not: { any: [{ item: 'dry-cloth' }, { item: 'cleaning-kit' }] } }, do: [{ when: [{ if: { flag: 'store:permission' }, do: [{ give: 'dry-cloth' }, { say: '난로 옆에서 바짝 마른 행주. 깨끗하다.' }] }, { do: [{ say: '사장님 행주다. 함부로 가져가면 안 되겠지.' }] }] }] },
          { id: 'cups', label: '종이컵', x: 20, y: 50, w: 60, h: 70, do: [{ say: '종이컵이 탑처럼 쌓여 있다. 맨 위 하나에 커피 자국이 있다.' }] },
          { id: 'thermos', label: '보온병', x: 90, y: 30, w: 50, h: 90, do: [{ say: '보온병에서 아직 김이 난다.' }] },
        ],
      },
    },
  },
  ledger: {
    title: '손글씨 장부',
    start: 'page',
    views: {
      page: {
        art: 'inspect/ledger',
        say: '사장님의 장부. 글씨가 조금 삐뚤다.',
        texts: [
          { text: '12월 17일 (수)', x: 20, y: 14, w: 100, size: 9 },
          { text: '오전 ……… 23,400\n오후 ……… 5,500\n  우유 1 · 빵 2 · 커피 1', x: 20, y: 34, w: 120, size: 8 },
          { text: '빵 2 → 2,500 ?', x: 24, y: 96, w: 110, size: 8, tilt: -2, if: { not: { event: ['event_store_ledger_2026', 'completed'] } } },
          { text: '5,500 → 6,000', x: 132, y: 54, w: 96, size: 9, tilt: -3, if: { event: ['event_store_ledger_2026', 'completed'] } },
        ],
        spots: [
          { id: 'fix', label: '고쳐 적기', x: 128, y: 30, w: 104, h: 50, if: { event: ['event_store_ledger_2026', 'asked'] }, do: [{ lock: 'ledger' }] },
          { id: 'look', label: '오후 합계', x: 128, y: 30, w: 104, h: 50, if: { event: ['event_store_ledger_2026', 'not_started'] }, do: [{ say: ['오후 합계 5,500원.', '사장님 장부다. 함부로 고치면 안 되겠지.'] }] },
          { id: 'done', label: '고친 합계', x: 128, y: 30, w: 104, h: 50, if: { event: ['event_store_ledger_2026', 'completed'] }, do: [{ say: '6,000원. 사장님 글씨 옆에 내 글씨가 조금 어색하게 붙어 있다.' }] },
        ],
        turn: [{ label: '영수증 보기', to: 'receipts' }],
      },
      receipts: {
        art: 'inspect/receipts',
        say: '어제 오후 영수증 세 장.',
        texts: [
          { text: '우유 ×1\n2,000', x: 18, y: 40, w: 54, size: 8 },
          { text: '빵 ×2\n3,000', x: 92, y: 40, w: 54, size: 8 },
          { text: '커피 ×1\n1,000', x: 166, y: 40, w: 54, size: 8 },
        ],
        spots: [{ id: 'sum', label: '영수증', x: 10, y: 20, w: 220, h: 110, do: [{ say: ['2,000 더하기 3,000 더하기 1,000.', '영수증으로는 6,000원이다.'] }] }],
        turn: [{ label: '장부 보기', to: 'page' }],
      },
    },
  },
  'store-shelf': {
    title: '과자 진열대',
    start: 'front',
    views: {
      front: {
        art: 'inspect/store-shelf',
        say: '손글씨 가격표가 상품마다 붙어 있다.',
        texts: [
          { text: '우유\n2,000', x: 14, y: 22, w: 48, size: 8, tilt: -2 },
          { text: '빵\n1,500', x: 74, y: 22, w: 48, size: 8, tilt: 1 },
          { text: '커피\n1,000', x: 134, y: 22, w: 48, size: 8, tilt: -1 },
          { text: '달빛 쿠키\n1,200', x: 190, y: 86, w: 46, size: 7, tilt: 2 },
        ],
        spots: [{ id: 'tags', label: '가격표', x: 10, y: 14, w: 180, h: 50, do: [{ say: ['우유 2,000원, 빵 1,500원, 커피 1,000원.', '매직으로 쓰고 또 고쳐 쓴 자국이 있다.'] }] }],
      },
    },
  },
  schedule: {
    title: '방송 안내표',
    start: 'front',
    views: {
      front: {
        art: 'inspect/schedule',
        say: '오래된 방송 안내표. 모서리가 누렇게 바랬다.',
        enter: [{ clue: 'broadcast-schedule' }],
        texts: [
          { text: '아침 방송 안내', x: 60, y: 12, w: 120, size: 10 },
          { text: '07:00  91.5 MHz  아침 뉴스\n07:30  94.3 MHz  생활 정보\n07:40  98.7 MHz  아침의 음악 (뉴스 다음)\n08:00  103.1 MHz  교통 안내', x: 18, y: 40, w: 206, size: 8 },
          { text: '새벽별 방송', x: 150, y: 124, w: 76, size: 7 },
        ],
      },
    },
  },
  'store-photo': {
    title: '벽에 걸린 사진',
    start: 'front',
    views: {
      front: {
        art: 'inspect/store-photo',
        say: ['가게 앞에서 찍은 오래된 사진.', '지금의 사장님을 닮은 사람이 라디오를 들고 웃고 있다.'],
        enter: [{ flag: 'store:photo-seen' }],
        texts: [{ text: '1989. 3. 모퉁이 개업', x: 140, y: 126, w: 96, size: 7 }],
      },
    },
  },
}
