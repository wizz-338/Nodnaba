// The people of a place. Each one is data; systems/NpcSystem.js moves them.
//
//   id, name (in the code), display (in the dialogue box), era, map
//   art      their sprite sheet: 8 x 5 frames of 48x96 (characters/<id>.png)
//            rows: idle (4), walk (8), look (2), talk (2), act (4, what they are busy with)
//   home     where they are when the place is entered
//   area     [min, max]: they never wander out of it
//   speed    logical pixels per second while walking; stride: pixels per walk frame
//   base     what they do when they have nothing else to do: idle | look | act
//   routine  steps played in a loop (times in seconds, [a, b] = somewhere between):
//            { walk: x } { wander: [a, b] } (to a random spot in it) { wait: [a, b] }
//            { look: [a, b] } (up or around) { act: [a, b] } (their own business)
//   talk     what happens on E (effects, game/Story.js); `when` picks by the state
//   prompt   the label over them; promptY: how high above their feet
//   if       when they are there at all (a condition). Core people have none,
//            so they never vanish.
//   memory   a memory their story can lead to (optional, never needed)
//   flags    story switches their talk sets, listed here for whoever writes the next era
//   at       { mapId: { ...what differs there } }: the same person in another place
//            (the owner outside his shop and behind its counter). One scene is
//            shown at a time, so they are never in two places at once.
//   lane     a step nearer (+) or further (-) on the pavement, in pixels, so two
//            people side by side are drawn one before the other, not into each other
// States while playing: IDLE, WALK, WAIT, LOOK, TALK, INTERACT.
const EVENT = 'event_grandmother_photo_2026'
const talked = (npc, n = 1) => ({ talked: [npc, n] })
const ev = (state) => ({ event: [EVENT, state] })

// EPISODE 05: while the meeting is on (the papers printed, the meeting not yet over)
const OFFICE_MEETING = { all: [{ flag: 'office:printed' }, { not: { event: ['event_office_meeting_2026', 'done'] } }] }
// 유나 is at the coffee machine after lunch until she has asked (and the day is not over)
const YUNA_COFFEE = { all: [{ flag: 'office:lunch' }, { event: ['event_office_coffee_2026', 'not_started'] }, { not: { flag: 'office:afternoon' } }] }

export const NPCS = {
  grandma: {
    id: 'grandma',
    name: 'grandma',
    display: '할머니',
    era: '2026',
    map: 'neighborhood',
    art: 'characters/grandma',
    home: { x: 1150, facing: 1 },
    area: [1080, 1190],
    speed: 11,
    stride: 4.6,
    base: 'act', // looking at her phone
    routine: [{ act: [7, 12] }, { look: [1.5, 3] }, { wander: [1090, 1180] }, { act: [8, 14] }, { wait: [1, 2] }],
    core: true,
    memory: 'memory_yellow_umbrella',
    flags: [EVENT],
    prompt: '말 걸기',
    promptY: 84,
    talk: [
      {
        when: [
          { if: ev('completed'), do: [{ when: [{ if: talked('grandma', 4), do: [{ talk: 'grandma-done-2' }] }, { do: [{ talk: 'grandma-done' }] }] }] },
          { if: ev('accepted'), do: [{ talk: 'grandma-waiting' }] },
          { if: ev('declined'), do: [{ talk: 'grandma-again' }] },
          { do: [{ talk: 'grandma-ask' }] },
        ],
      },
    ],
  },
  owner: {
    id: 'owner',
    name: 'owner',
    display: '편의점 사장님',
    era: '2026',
    map: 'neighborhood',
    art: 'characters/owner',
    home: { x: 1290, facing: -1 },
    area: [1240, 1350],
    speed: 30,
    stride: 7,
    base: 'act', // the boxes
    routine: [{ act: [5, 9] }, { walk: 1258 }, { look: [1.2, 2.2] }, { act: [3, 5] }, { walk: 1318 }, { act: [6, 10] }, { wait: [1.5, 3] }],
    core: true,
    prompt: '말 걸기',
    promptY: 92,
    // DEV 0.0.4: behind his own counter, fiddling with the radio
    at: {
      convenience_store: {
        home: { x: 640, facing: 1 },
        area: [618, 668],
        speed: 18,
        base: 'act',
        routine: [{ act: [6, 10] }, { look: [1.5, 2.5] }, { wander: [624, 662] }, { act: [7, 12] }, { wait: [1.5, 3] }],
        promptY: 174,
        lane: -60, // behind the counter: further back, his legs hidden by it
        talk: [
          {
            when: [
              { if: { not: { flag: 'store:greeted' } }, do: [{ flag: 'store:greeted' }, { talk: 'owner-radio-first' }] },
              { do: [{ talk: 'owner-store' }] },
            ],
          },
        ],
      },
    },
    talk: [
      {
        when: [
          { if: { not: talked('owner') }, do: [{ talk: 'owner-first' }] },
          { if: { all: [{ radio: 'fixed' }, { not: { flag: 'seen:owner-outside-radio' } }] }, do: [{ talk: 'owner-outside-radio' }] },
          { if: ev('completed'), do: [{ talk: 'owner-grandma-happy' }] },
          { if: { all: [ev(['not_started', 'declined']), { not: talked('owner', 3) }] }, do: [{ talk: 'owner-grandma' }] },
          { if: { not: talked('owner', 3) }, do: [{ talk: 'owner-again' }] },
          { do: [{ talk: 'owner-busy' }] },
        ],
      },
    ],
  },
  worker: {
    id: 'worker',
    name: 'worker',
    display: '회사원',
    era: '2026',
    map: 'neighborhood',
    art: 'characters/worker',
    home: { x: 820, facing: 1 },
    area: [420, 2260],
    speed: 48,
    stride: 8.5,
    lane: -5, // walks along the back of the pavement
    base: 'idle',
    // to the bus stop, a look at the watch, back to the shop for something warm, and again
    routine: [{ walk: 2252 }, { act: [3, 5] }, { look: [2, 3] }, { act: [2, 4] }, { walk: 1395 }, { wait: [3, 5] }, { walk: 1700 }, { act: [1, 2] }, { walk: 2240 }, { act: [4, 6] }, { walk: 900 }, { wait: [1, 3] }],
    core: false,
    prompt: '말 걸기',
    promptY: 98,
    talk: [{ when: [{ if: { not: talked('worker') }, do: [{ talk: 'worker-first' }] }, { do: [{ talk: 'worker-again' }] }] }],
  },
  walker: {
    id: 'walker',
    name: 'walker',
    display: '동네 아저씨',
    era: '2026',
    map: 'neighborhood',
    art: 'characters/walker',
    home: { x: 660, facing: 1 },
    area: [620, 1960],
    speed: 17,
    stride: 6,
    lane: -3,
    base: 'look',
    routine: [{ wander: [640, 900] }, { look: [3, 6] }, { wander: [1450, 1650] }, { look: [4, 7] }, { wait: [2, 3] }, { wander: [700, 1000] }, { look: [2, 4] }],
    core: true,
    prompt: '말 걸기',
    promptY: 90,
    talk: [
      {
        when: [
          { if: { not: talked('walker') }, do: [{ talk: 'walker-first' }] },
          { if: { not: talked('walker', 2) }, do: [{ talk: 'walker-tree' }] },
          { do: [{ talk: 'walker-again' }] },
        ],
      },
    ],
  },
  child: {
    id: 'child',
    name: 'child',
    display: '아이',
    era: '2026',
    map: 'neighborhood',
    art: 'characters/child',
    home: { x: 1760, facing: -1 },
    area: [1720, 1830],
    speed: 26,
    stride: 5,
    base: 'look', // at the sky
    routine: [{ look: [5, 9] }, { wander: [1730, 1820] }, { act: [2, 3] }, { look: [4, 7] }, { wait: [1, 2] }],
    core: true,
    prompt: '말 걸기',
    promptY: 66,
    talk: [
      {
        when: [
          { if: { not: talked('child') }, do: [{ talk: 'child-first' }] },
          { do: [{ talk: 'child-again' }] },
        ],
      },
    ],
  },
  guardian: {
    id: 'guardian',
    name: 'guardian',
    display: '아이 엄마',
    era: '2026',
    map: 'neighborhood',
    art: 'characters/guardian',
    home: { x: 1855, facing: -1 },
    area: [1830, 1890],
    speed: 20,
    stride: 7,
    base: 'idle',
    routine: [{ wait: [4, 7] }, { look: [2, 3] }, { act: [3, 5] }, { wander: [1835, 1885] }, { wait: [3, 5] }],
    core: true,
    follows: 'child', // never too far from the child
    prompt: '말 걸기',
    promptY: 94,
    talk: [
      {
        when: [
          { if: { not: talked('guardian') }, do: [{ talk: 'guardian-first' }] },
          { do: [{ talk: 'guardian-again' }] },
        ],
      },
    ],
  },

  // ---- DEV 0.0.5: at the bus stop (each one goes on with their own morning)
  grandpa: {
    id: 'grandpa', name: 'grandpa', display: '할아버지', era: '2026', map: 'bus_stop',
    art: 'characters/grandpa', // drawn sitting: he never gets up from the bench
    home: { x: 762, facing: 1 }, area: [760, 764], speed: 6, stride: 3, base: 'idle',
    routine: [{ wait: [5, 9] }, { look: [2, 4] }, { act: [4, 7] }, { wait: [4, 8] }],
    core: true, lane: -2, memory: 'memory_waiting_together', flags: ['event_waiting_together_2026'],
    prompt: '말 걸기', promptY: 74,
    talk: [{ when: [{ if: { not: { talked: ['grandpa', 1] } }, do: [{ pass: 1 }, { append: ['event_bus_route_2026', 'waiting', 'talk:grandpa'] }, { talk: 'grandpa-first' }] }, { do: [{ pass: 0.5 }, { talk: 'grandpa-again' }] }] }],
  },
  'uni-student': {
    id: 'uni-student', name: 'uni-student', display: '대학생', era: '2026', map: 'bus_stop',
    art: 'characters/uni-student', home: { x: 930, facing: -1 }, area: [905, 960], speed: 34, stride: 7, base: 'act',
    // earphones in: the phone, the timetable, the phone again
    routine: [{ act: [5, 8] }, { walk: 905 }, { look: [1.5, 2.5] }, { act: [3, 5] }, { wander: [920, 960] }, { act: [6, 9] }],
    lane: -4, prompt: '말 걸기', promptY: 86,
    talk: [{ pass: 0.5 }, { append: ['event_bus_route_2026', 'waiting', 'talk:uni'] }, { talk: 'uni-first' }],
  },
  'commuter-woman': {
    id: 'commuter-woman', name: 'commuter-woman', display: '출근하는 사람', era: '2026', map: 'bus_stop',
    art: 'characters/commuter-woman', home: { x: 1060, facing: -1 }, area: [1035, 1110], speed: 46, stride: 8, base: 'act',
    routine: [{ act: [3, 5] }, { look: [1.5, 2.5] }, { wander: [1040, 1105] }, { act: [4, 6] }, { wait: [1, 2] }],
    core: true, lane: 2, prompt: '말 걸기', promptY: 92,
    talk: [{ pass: 0.5 }, { append: ['event_bus_route_2026', 'waiting', 'talk:woman'] }, { talk: 'woman-first' }],
    at: {
      city_bus: { home: { x: 585, facing: 1 }, area: [578, 592], speed: 10, base: 'idle', routine: [{ wait: [6, 10] }, { act: [3, 5] }, { look: [2, 3] }], lane: 1, promptY: 92, talk: [{ ride: 5 }, { talk: 'woman-bus' }] },
      industrial_district_stop: { if: { not: { flag: 'evening:start' } }, home: { x: 470, facing: 1 }, area: [470, 1060], speed: 46, base: 'idle', routine: [{ wait: [1, 2] }, { walk: 1060 }, { wait: [999, 999] }], core: false, lane: 2, talk: [{ talk: 'woman-industrial' }] },
    },
  },
  'commuter-man': {
    id: 'commuter-man', name: 'commuter-man', display: '중년 아저씨', era: '2026', map: 'bus_stop',
    art: 'characters/commuter-man', home: { x: 592, facing: 1 }, area: [575, 612], speed: 24, stride: 6, base: 'act',
    // going through his bag again and again
    routine: [{ act: [5, 8] }, { look: [1, 2] }, { wander: [590, 675] }, { act: [6, 9] }, { look: [1.5, 2.5] }],
    core: true, lane: 0, memory: 'memory_someones_wallet', flags: ['event_lost_wallet_2026'], prompt: '말 걸기', promptY: 90,
    talk: [{ when: [{ if: { event: ['event_lost_wallet_2026', 'returned'] }, do: [{ talk: 'man-again' }] }, { do: [{ pass: 0.5 }, { append: ['event_bus_route_2026', 'waiting', 'talk:man'] }, { talk: 'man-first' }] }] }],
    at: {
      city_bus: { home: { x: 340, facing: -1 }, area: [330, 352], speed: 10, base: 'idle', routine: [{ wait: [5, 9] }, { look: [2, 3] }, { act: [2, 4] }], lane: 0, promptY: 90, talk: [{ when: [{ if: { event: ['event_lost_wallet_2026', 'returned'] }, do: [{ talk: 'man-bus-done' }] }, { do: [{ ride: 5 }, { talk: 'man-bus' }] }] }] },
      industrial_district_stop: { if: { not: { flag: 'evening:start' } }, home: { x: 470, facing: 1 }, area: [470, 1300], speed: 30, base: 'idle', routine: [{ wait: [2.5, 3.5] }, { walk: 1300 }, { wait: [999, 999] }], core: false, lane: -2, talk: [{ talk: 'man-industrial' }] },
    },
  },
  schoolkid: {
    id: 'schoolkid', name: 'schoolkid', display: '학생', era: '2026', map: 'bus_stop',
    art: 'characters/schoolkid', home: { x: 1140, facing: -1 }, area: [1120, 1180], speed: 40, stride: 7, base: 'look',
    // watching everyone: a glance here, a glance there
    routine: [{ look: [3, 5] }, { wander: [1120, 1180] }, { act: [2, 3] }, { look: [2, 4] }, { wait: [1, 2] }],
    lane: 4, prompt: '말 걸기', promptY: 74,
    talk: [{ pass: 0.5 }, { append: ['event_bus_route_2026', 'waiting', 'talk:kid'] }, { talk: 'kid-first' }],
  },
  // ---- inside the 23 (only seen there)
  driver: {
    id: 'driver', name: 'driver', display: '버스 기사', era: '2026', map: 'city_bus',
    art: 'characters/driver', home: { x: 706, facing: 1 }, area: [706, 706], speed: 1, base: 'idle',
    routine: [{ wait: [6, 10] }, { look: [1, 2] }, { act: [2, 3] }], lane: -6, prompt: '기사님', promptY: 80,
    talk: [{ when: [{ if: { is: ['city-bus', 'stage', 'arrived'] }, do: [{ talk: 'driver-arrived' }] }, { do: [{ talk: 'driver-busy' }] }] }],
  },
  sleeper: {
    id: 'sleeper', name: 'sleeper', display: '조는 승객', era: '2026', map: 'city_bus',
    art: 'characters/sleeper', home: { x: 110, facing: 1 }, area: [110, 110], speed: 1, base: 'act',
    routine: [{ act: [8, 14] }, { wait: [2, 3] }], lane: -4, prompt: '바라보기', promptY: 74,
    talk: [{ ride: 5 }, { talk: 'sleeper' }],
  },
  'phone-rider': {
    id: 'phone-rider', name: 'phone-rider', display: '승객', era: '2026', map: 'city_bus',
    art: 'characters/phone-rider', home: { x: 210, facing: 1 }, area: [210, 210], speed: 1, base: 'act',
    routine: [{ act: [6, 9] }, { look: [1, 2] }, { act: [5, 8] }], lane: -4, prompt: '바라보기', promptY: 74,
    talk: [{ ride: 5 }, { talk: 'phone-rider' }],
  },
  'window-rider': {
    id: 'window-rider', name: 'window-rider', display: '승객', era: '2026', map: 'city_bus',
    art: 'characters/window-rider', home: { x: 515, facing: -1 }, area: [510, 520], speed: 8, base: 'look',
    routine: [{ look: [6, 10] }, { wait: [2, 3] }, { look: [5, 8] }], lane: 2, prompt: '바라보기', promptY: 90,
    talk: [{ ride: 5 }, { talk: 'window-rider' }],
  },
  'seat-lady': {
    id: 'seat-lady', name: 'seat-lady', display: '승객', era: '2026', map: 'city_bus',
    art: 'characters/seat-lady', home: { x: 625, facing: -1 }, area: [612, 640], speed: 14, stride: 4.6, base: 'idle',
    routine: [{ wait: [4, 7] }, { look: [2, 3] }, { wander: [614, 638] }], lane: 3, prompt: '말 걸기', promptY: 80,
    talk: [{ talk: 'seat-kept' }],
  },
  // ---- at the company's stop: people on their way in (the street's pictures, other people)
  'commuter-a': {
    id: 'commuter-a', name: 'commuter-a', display: '출근하는 사람', era: '2026', map: 'industrial_district_stop', if: { not: { flag: 'evening:start' } },
    art: 'characters/worker', home: { x: 640, facing: 1 }, area: [600, 1330], speed: 52, stride: 8.5, base: 'idle',
    routine: [{ walk: 1060 }, { wait: [1, 2] }, { walk: 1330 }, { wait: [2, 4] }, { walk: 620 }, { wait: [1, 3] }], lane: -6, prompt: null,
  },
  'commuter-b': {
    id: 'commuter-b', name: 'commuter-b', display: '출근하는 사람', era: '2026', map: 'industrial_district_stop', if: { not: { flag: 'evening:start' } },
    art: 'characters/guardian', home: { x: 1260, facing: -1 }, area: [700, 1300], speed: 40, stride: 7, base: 'idle',
    routine: [{ walk: 1070 }, { act: [2, 3] }, { walk: 720 }, { wait: [2, 3] }, { walk: 1290 }, { wait: [1, 2] }], lane: -3, prompt: null,
  },
  // DEV 0.0.7: the evening. Minseok is the one who will be met again in the later eras:
  // keep his id. Once met he walks along (systems/CompanionSystem.js moves him then);
  // before that he waits where his answer put him (data/phone.js).
  friend_minseok: {
    id: 'friend_minseok', name: 'friend_minseok', display: '민석', era: '2026', map: 'evening_shopping_street',
    art: 'characters/friend-minseok', sitArt: 'characters/friend-minseok-sit',
    home: { x: 1010, facing: -1 }, area: [990, 1030], speed: 70, stride: 7.5, base: 'act',
    routine: [{ act: [4, 7] }, { look: [1.5, 3] }, { wait: [2, 3] }],
    // not there yet if he was told "tired" and not called again (or once the evening with him is over)
    if: { all: [{ not: { flag: 'minseok:left' } }, { any: [{ not: { choice: ['minseok-evening', 'tired'] } }, { choice: ['minseok-evening-2', 'now'] }] }] },
    core: true, lane: 3, prompt: '말 걸기', promptY: 92, companion: true, reach: 40,
    talk: [{ act: ['talk-minseok'] }],
    at: {
      // told "wait a moment": he waits near the way in
      evening_shopping_street: {},
    },
  },
  // the snack bar's grandmother: she knows what the hill's tank was like
  'shop-grandma': {
    id: 'shop-grandma', name: 'shop-grandma', display: '분식집 할머니', era: '2026', map: 'evening_shopping_street',
    art: 'characters/seat-lady', home: { x: 820, facing: 1 }, area: [800, 860], speed: 18, stride: 5, base: 'act',
    routine: [{ act: [5, 8] }, { wait: [2, 4] }, { look: [1, 2] }], core: true, lane: -2, prompt: '말 걸기', promptY: 86,
    talk: [{ when: [{ if: { item: 'old-photo' }, do: [{ talk: 'grandma-shop-photo' }] }, { do: [{ talk: 'grandma-shop' }] }] }],
  },
  'shop-passer': {
    id: 'shop-passer', name: 'shop-passer', display: '지나가는 사람', era: '2026', map: 'evening_shopping_street',
    art: 'characters/window-rider', home: { x: 1500, facing: -1 }, area: [200, 1700], speed: 38, stride: 7, base: 'idle',
    routine: [{ walk: 300 }, { wait: [2, 3] }, { walk: 1650 }, { wait: [2, 4] }], lane: -6, prompt: null,
  },
  'shop-passer-2': {
    id: 'shop-passer-2', name: 'shop-passer-2', display: '지나가는 사람', era: '2026', map: 'evening_shopping_street',
    art: 'characters/uni-student', home: { x: 420, facing: 1 }, area: [150, 1650], speed: 46, stride: 8, base: 'idle',
    routine: [{ walk: 1600 }, { wait: [1, 3] }, { walk: 200 }, { wait: [3, 5] }], lane: -4, prompt: null,
  },
  // at the crossing: he has lived here long enough to remember the stationery
  'crossing-man': {
    id: 'crossing-man', name: 'crossing-man', display: '동네 아저씨', era: '2026', map: 'railway_crossing',
    art: 'characters/walker', home: { x: 760, facing: -1 }, area: [720, 800], speed: 20, stride: 6, base: 'look',
    routine: [{ look: [3, 5] }, { wait: [2, 3] }, { wander: [720, 800] }], core: true, lane: -2, prompt: '말 걸기', promptY: 90,
    talk: [{ when: [{ if: { item: 'old-photo' }, do: [{ talk: 'crossing-man-photo' }] }, { do: [{ talk: 'crossing-man' }] }] }],
  },
  'river-walker': {
    id: 'river-walker', name: 'river-walker', display: '산책하는 사람', era: '2026', map: 'riverside_walk',
    art: 'characters/guardian', home: { x: 1900, facing: -1 }, area: [300, 2200], speed: 30, stride: 6.5, base: 'look',
    routine: [{ walk: 400 }, { look: [2, 4] }, { walk: 2100 }, { look: [3, 5] }], lane: -6, prompt: null,
  },

  // ---- EPISODE 05: the team on the 3rd floor of 온결테크 (drawn sitting at their desks;
  // in the meeting room while the meeting is on). Their talk follows the day.
  jihoon: {
    id: 'jihoon', name: 'jihoon', display: '지훈', era: '2026', map: 'company_office',
    art: 'characters/jihoon-sit', home: { x: 626, facing: -1 }, area: [620, 632], speed: 10, stride: 4, base: 'act',
    routine: [{ act: [6, 11] }, { look: [1.5, 3] }, { act: [8, 14] }, { wait: [1, 2] }],
    if: { not: OFFICE_MEETING }, core: true, prompt: '말 걸기', promptY: 120,
    talk: [{ when: [
      { if: { flag: 'office:afternoon' }, do: [{ talk: 'jihoon-evening' }] },
      { if: { flag: 'office:lunch' }, do: [{ talk: 'jihoon-afternoon' }] },
      { if: { event: ['event_office_printer_2026', 'jammed'] }, do: [{ talk: 'jihoon-printer' }] },
      { if: { puzzle: 'puzzle_office_report_2026' }, do: [{ talk: 'jihoon-found' }] },
      { if: { event: ['event_office_joke_2026', 'not_started'] }, do: [{ talk: 'jihoon-morning' }] },
      { if: { all: [{ clue: 'lead-mail' }, { not: { clue: 'history-blank-row' } }] }, do: [{ talk: 'jihoon-history' }] },
      { if: { talked: ['jihoon', 3] }, do: [{ talk: 'jihoon-idle-2' }] },
      { do: [{ talk: 'jihoon-idle' }] },
    ] }],
    at: { company_meeting_room: { if: OFFICE_MEETING, home: { x: 330, facing: 1 }, area: [326, 334], promptY: 110 } },
  },
  'team-lead': {
    id: 'team-lead', name: 'team-lead', display: '팀장님', era: '2026', map: 'company_office',
    art: 'characters/team-lead-sit', home: { x: 1222, facing: -1 }, area: [1216, 1228], speed: 10, stride: 4, base: 'act',
    routine: [{ act: [7, 12] }, { look: [2, 3] }, { act: [9, 15] }],
    if: { not: OFFICE_MEETING }, core: true, prompt: '말 걸기', promptY: 120,
    talk: [{ when: [
      { if: { flag: 'office:afternoon' }, do: [{ when: [{ if: { event: ['event_office_day_2026', 'done'] }, do: [{ talk: 'lead-done' }] }, { do: [{ talk: 'lead-bye', then: [{ flag: 'office:done' }] }] }] }] },
      { if: { flag: 'office:lunch' }, do: [{ talk: 'lead-afternoon' }] },
      { if: { flag: 'office:fixed' }, do: [{ talk: 'lead-fixed' }] },
      { if: { clue: 'lead-mail' }, do: [{ talk: 'lead-waiting' }] },
      { do: [{ talk: 'lead-morning' }] },
    ] }],
    at: { company_meeting_room: { if: OFFICE_MEETING, home: { x: 230, facing: 1 }, area: [226, 234], promptY: 110 } },
  },
  yuna: {
    id: 'yuna', name: 'yuna', display: '유나', era: '2026', map: 'company_office',
    art: 'characters/yuna-sit', home: { x: 796, facing: -1 }, area: [790, 802], speed: 10, stride: 4, base: 'act',
    routine: [{ act: [6, 12] }, { look: [1.5, 2.5] }, { act: [7, 12] }],
    if: { all: [{ not: OFFICE_MEETING }, { not: YUNA_COFFEE }] }, core: true, prompt: '말 걸기', promptY: 120,
    talk: [{ when: [
      { if: { flag: 'office:lunch' }, do: [{ when: [{ if: { event: ['event_office_coffee_2026', 'not_started'] }, do: [{ talk: 'yuna-idle' }] }, { do: [{ talk: 'yuna-coffee-after' }] }] }] },
      { if: { flag: 'office:fixed' }, do: [{ talk: 'yuna-after' }] },
      { if: { all: [{ clue: 'lead-mail' }, { not: { flag: 'office:data-shared' } }] }, do: [{ talk: 'yuna-data' }] },
      { if: { flag: 'office:data-shared' }, do: [{ talk: 'yuna-idle' }] },
      { do: [{ talk: 'yuna-morning' }] },
    ] }],
    at: {
      company_meeting_room: { if: OFFICE_MEETING, home: { x: 430, facing: -1 }, area: [426, 434], promptY: 110 },
      // after lunch, by the coffee machine (until she has asked)
      company_break_room: { if: YUNA_COFFEE, art: 'characters/yuna', home: { x: 236, facing: -1 }, area: [226, 250], speed: 18, stride: 5, promptY: 92, base: 'idle', routine: [{ wait: [3, 5] }, { look: [1.5, 2.5] }], talk: [{ talk: 'yuna-coffee' }] },
    },
  },
  seojun: {
    id: 'seojun', name: 'seojun', display: '서준', era: '2026', map: 'company_office',
    art: 'characters/seojun-sit', home: { x: 922, facing: -1 }, area: [916, 928], speed: 10, stride: 4, base: 'act',
    routine: [{ act: [5, 9] }, { look: [1.5, 3] }, { act: [6, 10] }],
    if: { not: OFFICE_MEETING }, core: true, prompt: '말 걸기', promptY: 120,
    talk: [{ when: [
      { if: { flag: 'office:lunch' }, do: [{ talk: 'seojun-afternoon' }] },
      { if: { flag: 'office:printed' }, do: [{ talk: 'seojun-idle' }] },
      { if: { event: ['event_office_printer_2026', 'jammed'] }, do: [{ talk: 'seojun-printer' }] },
      { if: { all: [{ clue: 'history-blank-row' }, { not: { clue: 'seojun-said' } }] }, do: [{ talk: 'seojun-history' }] },
      { if: { talked: ['seojun', 1] }, do: [{ talk: 'seojun-idle' }] },
      { do: [{ talk: 'seojun-morning' }] },
    ] }],
    at: { company_meeting_room: { if: OFFICE_MEETING, home: { x: 530, facing: -1 }, area: [526, 534], promptY: 110 } },
  },
}

