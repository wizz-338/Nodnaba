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
        texts: [{ text: '버스정류장 →\n17 · 23 · 41', x: 40, y: 28, w: 160, size: 14 }],
        say: ['큰길로 나가서 오른쪽이 버스정류장이다.', '거기서 출근 버스를 타면 된다.'],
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
  // ---- DEV 0.0.5: the bus stop, the 23, the company's stop
  'route-map': {
    title: '노선 안내도',
    start: 'front',
    views: {
      front: {
        art: 'inspect/route-map',
        say: '꽃잎빌라 앞 정류장의 노선 안내도. 노선마다 번호와 정류장 이름이 적혀 있다.',
        enter: [{ clue: 'route-map' }],
        // the routes in words as well as lines (never colour alone)
        texts: [
          { text: '17번  꽃잎빌라 → 중앙시장 → 시민공원 → 시청  (곧장)', x: 12, y: 30, w: 216, size: 7 },
          { text: '23번  꽃잎빌라 → 중앙시장 → (오른쪽) 한빛산업단지 → 연구단지 입구', x: 12, y: 62, w: 216, size: 7 },
          { text: '41번  꽃잎빌라 → (왼쪽) 시민공원 → 터미널 → 중앙역', x: 12, y: 94, w: 216, size: 7 },
          { text: '현 위치: 꽃잎빌라 앞', x: 12, y: 128, w: 120, size: 7 },
        ],
        spots: [
          { id: 'r17', label: '17번', x: 6, y: 24, w: 228, h: 26, do: [{ say: ['17번은 중앙시장을 지나 시민공원, 시청으로 곧장 간다.'] }] },
          { id: 'r23', label: '23번', x: 6, y: 56, w: 228, h: 26, do: [{ say: ['23번은 중앙시장을 지나 오른쪽으로 꺾어 한빛산업단지로 간다.'] }] },
          { id: 'r41', label: '41번', x: 6, y: 88, w: 228, h: 26, do: [{ say: ['41번은 처음부터 왼쪽으로, 시민공원과 터미널을 지나 중앙역까지.'] }] },
        ],
      },
    },
  },
  timetable: {
    title: '종이 버스 시간표',
    start: 'front',
    views: {
      front: {
        art: 'inspect/timetable',
        say: ['코팅이 벗겨진 종이 시간표.', '23번 칸 옆에 누가 볼펜으로 ‘산업단지 방면’이라고 적어 두었다.'],
        enter: [{ clue: 'bus-timetable' }],
        texts: [
          { text: '꽃잎빌라 앞  평일 오전', x: 16, y: 14, w: 200, size: 9 },
          { text: '17번  07:31  07:46  08:01\n23번  07:38  07:53  08:08\n41번  07:35  07:50  08:05', x: 18, y: 44, w: 200, size: 8 },
          { text: '산업단지 방면', x: 168, y: 64, w: 64, size: 7, tilt: -4 },
          { text: '* 도로 사정에 따라 늦어질 수 있습니다', x: 18, y: 120, w: 210, size: 7 },
        ],
      },
    },
  },
  'stop-display': {
    title: '도착 안내 전광판',
    start: 'front',
    views: { front: { art: 'inspect/stop-display', say: ['전광판에 글자 하나만 깜빡인다.', '휴대폰 앱도 계속 불러오는 중이다. 오늘은 직접 찾아봐야겠다.'], texts: [{ text: '운행 정보를 불러올 수 없습니다.', x: 30, y: 58, w: 180, size: 9 }] } },
  },
  'stop-ad': {
    title: '광고판',
    start: 'front',
    views: { front: { art: 'inspect/stop-ad', say: ['동네 수영장 겨울 강습 광고. 물속에서 웃는 아이 그림.', '누가 모서리에 작은 눈사람 스티커를 붙여 놓았다.'], texts: [{ text: '시민 수영장\n겨울 강습 모집', x: 24, y: 24, w: 120, size: 11 }] } },
  },
  'stop-sign': {
    title: '정류장 표지판',
    start: 'front',
    views: { front: { art: 'inspect/stop-sign', say: '꽃잎빌라 앞. 17 · 23 · 41번이 선다.', texts: [{ text: '꽃잎빌라 앞\n17  23  41', x: 60, y: 30, w: 120, size: 13 }] } },
  },
  wallet: {
    title: '갈색 지갑',
    start: 'outside',
    views: {
      outside: {
        art: 'inspect/wallet',
        say: '오래된 갈색 가죽 지갑. 손때가 묻어 반질반질하다.',
        enter: [{ clue: 'wallet-look' }, { pass: 0.5 }],
        spots: [
          { id: 'scratch', label: '오른쪽 모서리', x: 176, y: 26, w: 44, h: 40, do: [{ say: '오른쪽 모서리에 오래된 흠집. 가죽이 조금 까졌다.' }] },
          { id: 'inside', label: '안쪽', x: 40, y: 40, w: 120, h: 80, do: [{ go: 'inside' }] },
        ],
      },
      inside: {
        art: 'inspect/wallet-inside',
        say: ['안을 조금만 들여다본다.', '현금이나 신분증은 보지 않기로 했다.'],
        spots: [
          { id: 'card', label: '빵집 적립 카드', x: 20, y: 30, w: 80, h: 50, do: [{ say: '‘아침빵집’ 적립 카드. 도장이 아홉 개 찍혀 있다.' }] },
          { id: 'cat', label: '작은 사진', x: 120, y: 26, w: 60, h: 70, do: [{ say: '작은 고양이 사진. 치즈색 고양이가 창가에서 졸고 있다.' }] },
          { id: 'receipt', label: '접힌 영수증', x: 190, y: 40, w: 40, h: 70, do: [{ say: '접힌 영수증. 어제 저녁, 아침빵집에서 식빵 하나.' }] },
        ],
        turn: [{ label: '겉면 보기', to: 'outside' }],
      },
    },
  },
  'bus-route-board': {
    title: '노선 안내판',
    start: 'front',
    views: {
      front: {
        art: 'inspect/bus-route-board',
        say: '23번 노선 안내판. 지금 지나는 곳에 불이 들어와 있다.',
        texts: [{ text: '23  꽃잎빌라 ─ 중앙시장 ─ 한빛산업단지 ─ 연구단지 입구', x: 12, y: 30, w: 216, size: 8 }],
        spots: [{ id: 'skip', label: '목적지까지 이동한다', x: 140, y: 100, w: 92, h: 36, if: { not: { is: ['city-bus', 'stage', 'arrived'] } }, do: [{ close: true }, { talk: 'ride-skip' }] }],
      },
    },
  },
  'estate-map': {
    title: '단지 안내도',
    start: 'front',
    views: { front: { art: 'inspect/estate-map', say: ['한빛산업단지 안내도.', '온결테크 본관은 정류장에서 오른쪽으로 조금만 가면 된다.'], texts: [{ text: '한빛산업단지\n3로 12  온결테크 본관 →', x: 20, y: 30, w: 200, size: 10 }] } },
  },
  // DEV 0.0.7: the old photo (Minseok's, 2010) and what is there today
  'old-photo': {
    title: '오래된 사진 (2010)',
    start: 'photo',
    views: {
      photo: {
        art: 'inspect/old-photo-2010',
        say: ['2010년 10월. 빛이 조금 바랬다.', '언덕 아래, 철길 건널목 앞에서 찍은 사진이다.'],
        enter: [{ clue: 'old-photo' }, { memory: 'memory_old_photo' }, { event: ['event_old_photo_2026', 'looked'] }, { record: ['event_old_photo_2026', 'looked', true] }],
        spots: [
          { id: 'tank', label: '언덕 위 물탱크', x: 126, y: 4, w: 32, h: 44, do: [{ say: ['언덕 꼭대기의 빨간 물탱크.', '다리가 네 개, 오른쪽에 사다리가 붙어 있다.'] }] },
          { id: 'crossing', label: '건널목', x: 66, y: 70, w: 64, h: 60, do: [{ say: ['X자 표지판, 줄무늬 차단기.', '경고등은 하나짜리다.'] }] },
          { id: 'shop', label: '문구점', x: 12, y: 62, w: 80, h: 68, do: [{ say: ['‘행운문구’. 아치 모양 창문.', '오른쪽에 둥근 노란 간판이 걸려 있다.'] }] },
          { id: 'tree', label: '어린 나무', x: 134, y: 52, w: 34, h: 70, do: [{ say: ['계단 아래 어린 나무. 줄기가 오른쪽으로 기울어 있다.'] }] },
          { id: 'stairs', label: '계단', x: 168, y: 50, w: 60, h: 64, do: [{ say: ['철길 너머 언덕으로 오르는 계단.'] }] },
          { id: 'compare', label: '지금 풍경과 비교', x: 178, y: 118, w: 58, h: 28, do: [{ panel: 'photo-compare' }] },
        ],
      },
    },
  },
  'florist-sign': {
    title: '온새 꽃집',
    start: 'sign',
    views: {
      sign: {
        art: 'inspect/florist-sign',
        say: ['꽃집의 간판. 그 아래에 다른 글자 자국이 희미하게 남아 있다.', '행… 운… 문… 구.'],
        enter: [{ clue: 'now-shop' }, { act: ['seen', 'shop'] }],
        spots: [
          { id: 'old-letters', label: '글자 자국', x: 56, y: 80, w: 120, h: 24, do: [{ say: '‘행운문구’. 예전 간판을 떼어 낸 자리다.' }] },
          { id: 'bracket', label: '둥근 간판 걸이', x: 150, y: 24, w: 66, h: 46, do: [{ say: '둥근 간판 걸이. 걸이는 옛날 그대로인 것 같다.' }] },
        ],
      },
    },
  },
  // ---- EPISODE 05: the work PC (one screen, its windows as views), the printer
  'work-pc': {
    title: '업무용 PC',
    start: [{ if: { flag: 'office:lunch' }, view: 'tasks' }, { view: 'desktop' }],
    views: {
      desktop: {
        art: 'inspect/pc-desktop',
        say: '바탕화면. 아이콘이 너무 많다.',
        enter: [{ event: ['event_office_day_2026', 'working'] }],
        spots: [
          { id: 'mail', label: '메일', x: 14, y: 14, w: 44, h: 40, do: [{ go: 'mail' }] },
          { id: 'data', label: '시험 데이터', x: 66, y: 14, w: 44, h: 40, do: [{ go: 'data' }] },
          { id: 'report', label: '보고서', x: 118, y: 14, w: 44, h: 40, do: [{ go: 'report' }] },
          { id: 'compare', label: '문서 비교', x: 14, y: 62, w: 44, h: 40, do: [{ go: 'compare' }] },
          { id: 'history', label: '파일 정보', x: 66, y: 62, w: 44, h: 40, do: [{ go: 'history' }] },
          { id: 'tasks', label: '오후 할 일', x: 118, y: 62, w: 44, h: 40, if: { flag: 'office:lunch' }, do: [{ go: 'tasks' }] },
        ],
      },
      mail: {
        art: 'inspect/pc-window',
        say: '받은 메일함.',
        enter: [{ clue: 'lead-mail' }, { event: ['event_office_report_2026', 'asked'] }],
        texts: [
          { screen: true, text: '보낸 사람  팀장\n제목  시험 보고서 3번 표 확인 부탁\n\n회의 전에 3번 표 한 번만 봐 줘.\n숫자가 좀 이상한 것 같은데, 내가 볼 시간이 없어서.\n원본은 유나 씨가 갖고 있어.', x: 16, y: 26, w: 208, size: 7 },
          { screen: true, text: '보낸 사람  총무팀\n제목  [안내] 12월 사내 탁구 대회', x: 16, y: 112, w: 208, size: 6.5 },
        ],
        turn: [{ label: '바탕화면', to: 'desktop' }],
      },
      data: {
        art: 'inspect/pc-window',
        say: '공유 폴더 ‘시험 데이터’.',
        texts: [
          { screen: true, text: '(비어 있음)\n원본은 유나 씨가 올려 주기로 했다.', x: 16, y: 40, w: 208, size: 7.5, if: { not: { flag: 'office:data-shared' } } },
          { screen: true, text: '측정값_1217.csv        유나  어제 16:28\n측정값_지난달.csv      유나  11월 20일', x: 16, y: 28, w: 208, size: 7, if: { flag: 'office:data-shared' } },
        ],
        spots: [
          { id: 'empty', label: '빈 폴더', x: 14, y: 34, w: 212, h: 50, if: { not: { flag: 'office:data-shared' } }, do: [{ say: ['원본 측정값이 있어야 비교할 수 있겠다.', '측정은 유나 씨가 했었지.'] }] },
          { id: 'raw', label: '측정값_1217', x: 14, y: 26, w: 212, h: 14, if: { flag: 'office:data-shared' }, do: [{ go: 'raw' }] },
          { id: 'old', label: '측정값_지난달', x: 14, y: 42, w: 212, h: 14, if: { flag: 'office:data-shared' }, do: [{ clue: 'data-old' }, { say: ['지난달 다른 제품의 측정값.', '이번 보고서와는 상관없다.'] }] },
        ],
        turn: [{ label: '바탕화면', to: 'desktop' }],
      },
      raw: {
        art: 'inspect/pc-window',
        say: ['측정값_1217.csv. 유나 씨가 어제 잰 값.', '기준은 42.0 이하.'],
        enter: [{ clue: 'data-raw' }],
        texts: [{ screen: true, text: '시료   측정값   판정\n A     41.2    합격\n B     39.8    합격\n C     40.5    합격\n D     43.9    불합격\n E     38.7    합격\n F     40.1    합격', x: 40, y: 24, w: 170, size: 8 }],
        turn: [{ label: '폴더로', to: 'data' }],
      },
      report: {
        art: 'inspect/pc-window',
        say: '시험 보고서_v3.docx — 표 3. 내구 시험 결과 (기준 42.0 이하).',
        enter: [{ clue: 'report-table' }],
        texts: [
          { screen: true, text: '표 3. 내구 시험 결과\n시료   측정값   판정\n A     41.2    합격\n B     39.8    합격\n C     43.9    불합격\n D     38.7    합격\n E     40.1    합격\n F       -       -', x: 30, y: 20, w: 150, size: 7.5, if: { not: { flag: 'office:fixed' } } },
          { screen: true, text: '표 3. 내구 시험 결과\n시료   측정값   판정\n A     41.2    합격\n B     39.8    합격\n C     40.5    합격\n D     43.9    불합격\n E     38.7    합격\n F     40.1    합격', x: 30, y: 20, w: 150, size: 7.5, if: { flag: 'office:fixed' } },
        ],
        spots: [
          { id: 'fix-first', label: '표 3 고치기', x: 178, y: 30, w: 50, h: 30, if: { all: [{ not: { puzzle: 'puzzle_office_report_2026' } }, { not: { flag: 'office:fixed' } }] }, do: [{ say: ['아직 어디가 틀렸는지 모른다.', '표와 원본을 나란히 놓고 보자.'] }] },
          { id: 'fix', label: '표 3 고치기', x: 178, y: 30, w: 50, h: 30, if: { all: [{ puzzle: 'puzzle_office_report_2026' }, { not: { flag: 'office:fixed' } }] }, do: [{ flag: 'office:fixed' }, { event: ['event_office_report_2026', 'fixed'] }, { sound: 'keys' }, { say: ['표 3을 원본 측정값대로 다시 맞췄다.', 'A부터 F까지, 이번엔 한 줄도 밀리지 않았다.'] }] },
          { id: 'print', label: '인쇄', x: 178, y: 70, w: 50, h: 30, if: { all: [{ flag: 'office:fixed' }, { not: { flag: 'office:printed' } }, { not: { event: ['event_office_printer_2026', 'jammed'] } }] }, do: [{ event: ['event_office_printer_2026', 'jammed'] }, { sound: 'printer-jam' }, { say: ['인쇄를 눌렀다.', '…프린터 쪽에서 삐 소리가 났다.'] }] },
          { id: 'print-wait', label: '인쇄', x: 178, y: 70, w: 50, h: 30, if: { all: [{ event: ['event_office_printer_2026', 'jammed'] }, { not: { flag: 'office:printed' } }] }, do: [{ say: '프린터가 멈춰 있다. 가서 봐야겠다.' }] },
          { id: 'printed', label: '인쇄', x: 178, y: 70, w: 50, h: 30, if: { flag: 'office:printed' }, do: [{ say: '회의 자료는 이미 네 부 뽑았다.' }] },
        ],
        turn: [{ label: '바탕화면', to: 'desktop' }],
      },
      compare: {
        art: 'inspect/pc-window',
        say: ['문서 비교: 시험 보고서_v2 ↔ v3.', '바뀐 곳이 노랗게 칠해져 있다.'],
        enter: [{ clue: 'compare-shift' }],
        texts: [{ screen: true, text: 'v2 (어제 16:30)      v3 (어제 17:52)\n A 41.2 합격          A 41.2 합격\n B 39.8 합격          B 39.8 합격\n (빈 줄)              C 43.9 불합격  ▲\n C 40.5 합격  ✕       D 38.7 합격    ▲\n D 43.9 불합격        E 40.1 합격    ▲\n E 38.7 합격          F  -    -\n F 40.1 합격', x: 14, y: 20, w: 214, size: 6.8 }],
        turn: [{ label: '바탕화면', to: 'desktop' }],
      },
      history: {
        art: 'inspect/pc-window',
        say: '시험 보고서 — 파일 정보, 수정 이력.',
        enter: [{ clue: 'history-blank-row' }],
        texts: [{ screen: true, text: '버전  날짜          수정한 사람  메모\nv3    어제 17:52    서준       표 3 빈 줄 정리\nv2    어제 16:30    유나       측정값 입력\nv1    그저께 11:05  나         표 틀 만들기', x: 14, y: 30, w: 214, size: 7 }],
        turn: [{ label: '바탕화면', to: 'desktop' }],
      },
      tasks: {
        art: 'inspect/pc-window',
        say: '오후 할 일.',
        enter: [{ when: [{ if: { not: { flag: 'office:afternoon-told' } }, do: [{ flag: 'office:afternoon-told' }, { say: ['오후 업무.', '메일, 파일 정리, 다음 주 일정. 세 가지.'] }] }] }],
        texts: [
          { screen: true, text: '□ 회의록 메일 보내기', x: 24, y: 28, w: 150, size: 8, if: { not: { is: ['office', 'minutes', 'done'] } } },
          { screen: true, text: '■ 회의록 메일 보내기', x: 24, y: 28, w: 150, size: 8, if: { is: ['office', 'minutes', 'done'] } },
          { screen: true, text: '□ 보고서 최종본 저장', x: 24, y: 58, w: 150, size: 8, if: { not: { is: ['office', 'final', 'done'] } } },
          { screen: true, text: '■ 보고서 최종본 저장', x: 24, y: 58, w: 150, size: 8, if: { is: ['office', 'final', 'done'] } },
          { screen: true, text: '□ D 시료 재시험 일정 잡기', x: 24, y: 88, w: 150, size: 8, if: { not: { is: ['office', 'retest', 'done'] } } },
          { screen: true, text: '■ D 시료 재시험 일정 잡기', x: 24, y: 88, w: 150, size: 8, if: { is: ['office', 'retest', 'done'] } },
        ],
        spots: [
          { id: 'minutes', label: '회의록 메일', x: 20, y: 24, w: 160, h: 22, if: { not: { is: ['office', 'minutes', 'done'] } }, do: [{ set: ['office', 'minutes', 'done'] }, { sound: 'keys' }, { say: ['‘D만 재시험, 나머지는 그대로.’', '회의록을 팀에 보냈다.'] }, { act: ['task'] }] },
          { id: 'final', label: '최종본 저장', x: 20, y: 54, w: 160, h: 22, if: { not: { is: ['office', 'final', 'done'] } }, do: [{ set: ['office', 'final', 'done'] }, { sound: 'keys' }, { say: '시험 보고서_최종.docx. 이번엔 이름을 제대로 붙였다.' }, { act: ['task'] }] },
          { id: 'retest', label: '재시험 일정', x: 20, y: 84, w: 160, h: 22, if: { not: { is: ['office', 'retest', 'done'] } }, do: [{ set: ['office', 'retest', 'done'] }, { sound: 'keys' }, { say: ['다음 주 화요일 오전, D 시료 재시험.', '유나 씨 일정에도 넣었다.'] }, { act: ['task'] }] },
          { id: 'desktop', label: '바탕화면', x: 186, y: 118, w: 46, h: 24, do: [{ go: 'desktop' }] },
        ],
      },
    },
  },
  printer: {
    title: '사무실 프린터',
    start: [{ if: { is: ['printer', 'cover', 'open'] }, view: 'open' }, { view: 'front' }],
    views: {
      front: {
        art: 'inspect/printer-front',
        say: '사무실 프린터. 오래됐다.',
        texts: [
          { screen: true, text: '용지 걸림\n앞 덮개를 여세요', x: 92, y: 22, w: 60, size: 6, if: { all: [{ event: ['event_office_printer_2026', 'jammed'] }, { not: { flag: 'office:printed' } }] } },
          { screen: true, text: '대기', x: 104, y: 26, w: 40, size: 6.5, if: { not: { event: ['event_office_printer_2026', 'jammed'] } } },
          { screen: true, text: '대기', x: 104, y: 26, w: 40, size: 6.5, if: { flag: 'office:printed' } },
        ],
        spots: [
          { id: 'screen', label: '작은 화면', x: 86, y: 16, w: 72, h: 30, do: [{ say: '작은 화면에 글자가 떠 있다.' }] },
          { id: 'cover', label: '앞 덮개', x: 40, y: 60, w: 160, h: 50, do: [{ sound: 'drawer' }, { set: ['printer', 'cover', 'open'] }, { go: 'open' }] },
          { id: 'tray', label: '용지함', x: 50, y: 116, w: 140, h: 24, do: [{ say: '용지는 넉넉하다.' }] },
        ],
      },
      open: {
        art: 'inspect/printer-open',
        say: '앞 덮개를 열었다. 안쪽이 따뜻하다.',
        layers: [{ art: 'inspect/printer-paper', x: 70, y: 52, w: 100, h: 40, if: { all: [{ event: ['event_office_printer_2026', 'jammed'] }, { not: { is: ['printer', 'paper', 'out'] } }] } }],
        spots: [
          { id: 'paper', label: '구겨진 종이', x: 70, y: 52, w: 100, h: 40, if: { all: [{ event: ['event_office_printer_2026', 'jammed'] }, { not: { is: ['printer', 'paper', 'out'] } }] }, do: [{ sound: 'paper' }, { set: ['printer', 'paper', 'out'] }, { say: ['구겨진 종이를 천천히 당겨 뺐다.', '찢어지지는 않았다.'] }] },
          { id: 'inside', label: '안쪽', x: 40, y: 40, w: 160, h: 70, if: { any: [{ not: { event: ['event_office_printer_2026', 'jammed'] } }, { is: ['printer', 'paper', 'out'] }] }, do: [{ say: '토너 통. 아직 반쯤 남았다.' }] },
          { id: 'close', label: '덮개 닫기', x: 40, y: 116, w: 160, h: 26, do: [{ sound: 'drawer' }, { set: ['printer', 'cover', 'closed'] }, { act: ['printer-close'] }, { go: 'front' }] },
        ],
      },
    },
  },
  'coffee-machine': {
    title: '커피 머신',
    start: 'front',
    views: {
      front: {
        art: 'inspect/coffee-machine',
        say: '휴게실 커피 머신. ‘진하게’ 버튼만 닳아 있다.',
        spots: [
          { id: 'one', label: '한 잔', x: 70, y: 60, w: 46, h: 30, if: { not: { flag: 'office:coffee-had' } }, do: [{ flag: 'office:coffee-had' }, { sound: 'coffee' }, { record: ['event_office_coffee_2026', 'alone', true] }, { say: ['한 잔 내렸다.', '뜨겁다.'] }] },
          { id: 'done', label: '한 잔', x: 70, y: 60, w: 46, h: 30, if: { flag: 'office:coffee-had' }, do: [{ say: '오늘 커피는 이미 충분하다.' }] },
          { id: 'strong', label: '진하게', x: 124, y: 60, w: 46, h: 30, do: [{ say: '누가 이 버튼만 누르는 걸까. 아마 다들.' }] },
        ],
      },
    },
  },
  // DEV 0.0.7: the paper cup of fishcake soup (only after it was had)
  'fishcake-cup': {
    title: '어묵 국물',
    start: 'cup',
    views: {
      cup: {
        art: 'inspect/fishcake-cup',
        say: ['종이컵에 담긴 어묵 국물.', '손이 따뜻하다.'],
        spots: [{ id: 'steam', label: '김', x: 80, y: 10, w: 80, h: 50, do: [{ say: '김이 천천히 올라간다.' }] }],
      },
    },
  },
  'grey-tank': {
    title: '언덕 위 물탱크',
    start: 'tank',
    views: {
      tank: {
        art: 'inspect/grey-tank',
        say: ['언덕 꼭대기의 회색 물탱크.', '아래쪽 칠이 벗겨진 자리에 빨간색이 비친다.'],
        enter: [{ clue: 'now-tank' }, { act: ['seen', 'tank'] }],
        spots: [
          { id: 'legs', label: '다리', x: 70, y: 96, w: 100, h: 54, do: [{ say: '다리가 네 개.' }] },
          { id: 'ladder', label: '사다리', x: 168, y: 26, w: 22, h: 124, do: [{ say: '오른쪽에 사다리.' }] },
          { id: 'paint', label: '벗겨진 칠', x: 76, y: 78, w: 88, h: 18, do: [{ say: '회색 칠 아래로 빨간색이 보인다.' }] },
        ],
      },
    },
  },
  'neighbourhood-board': {
    title: '우리 동네 안내도',
    start: 'board',
    views: {
      board: {
        art: 'inspect/neighbourhood-board',
        say: ['건널목을 건너 계단을 오르면 ‘노을 언덕’.', '하천을 따라 돌아가는 길도 언덕으로 이어진다.'],
        enter: [{ clue: 'board-hill' }],
        spots: [],
      },
    },
  },
}
