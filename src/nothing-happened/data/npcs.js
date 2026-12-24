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
}
