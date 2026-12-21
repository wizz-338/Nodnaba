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
}
