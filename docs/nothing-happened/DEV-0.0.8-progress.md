# NOTHING HAPPENED DEV 0.0.8 — progress

The spec is `DEV-0.0.8.md` beside this file (kept verbatim as received). This file
records what was done, step by step, so work can resume after a restart.

## State at the start (2026-12-30)

- main `6d35384` (DEV 0.0.7 release `e87b008`, then 32번 창고 PR #140). Public version: DEV 0.0.7.
- dev/nothing-happened was `b7304ef` (test-only commit after the release); main merged in
  as `0945b48` (no conflicts; dev = main + that test commit).
- Last full check (DEV 0.0.7, merged code): 218/218.

## Steps

- [x] 0. main merged into dev; spec stored here.
- [x] 1. Night art (`nothing-happened-night.py`): street, villas, store, sky, characters, room,
  objects, notebook sketches, six memory pictures. Day art regenerates pixel-identical.
- [x] 2. Night music `theme_unknown_song_night` (own piano arrangement, 71 s, F major, quiet) and 14
  generated ambient/effect sounds. Not listened to by a person: unverified as music.
- [x] 3. Ride home, night street (title once), grandma/worker/walker by what was done, the shop at
  closing time (event_night_store_2026), hallway, home with "다녀왔습니다." (no key again).
- [x] 4. Room at night: light, lamp, coat, bag, water, curtain, bed (event_evening_routine_2026),
  mother's call (answer / later / not today, call back from the phone), window view, sketchbook
  record, the day in order (puzzle_day_reflection_2026), notebook "오늘 있었던 일", photo viewer.
- [x] 5. Sleep, ending (about 45 s, skippable after 0.8 s), chapter screen, chapter data, backup.
- [x] 6. Logic tests: 133/133 (20 new for EPISODE 07; 5 old expectations of the 0.0.7 note
  updated to the ride home, none loosened).
- Bugs found by the tests and fixed: a scripted line `I({ text, if })` came out as an object
  (crashed the call's talk in the browser) — fixed in the helper, and a data test now checks every
  line is words; the night shop's greeting was missing; "오늘 있었던 일" put every real memory in
  the morning (the clock is written "오후 8시 10분", the parser only read "20:10"); the time on
  arrival could be 18:20 (now at least 19:40).
- [x] 7. Browser paths A–G added and passed one by one (A's night part from its own checkpoint;
  B, D, E from path A's save at the night street; F from a 0.0.7 save at the note; G through the
  office replay). Fixed on the way: the test helper read past the window view; touch release on a
  hidden arrow. 15 night stress runs added (3 tried: 3/3). Night performance at three sizes and
  five minutes at night (headless Chromium, no GPU): about 55-60 fps, heap 15.4 MB flat, listeners
  27 -> 27. Promo pictures (1920x1080) and a 29 s night video (no ending) taken from the build.
  `nothing-happened-assets.py` now runs the night script; the 253 tracked day pictures are
  byte-identical after a full regeneration. Version DEV 0.0.8. READMEs and the 0.0.9 backlog.
- [x] 8. Feature commit `e95da6d` pushed to dev (not main). Full suite on the final code, run in
  parts (the worker was restarted during two continuous attempts): logic 133/133; browser 47 distinct
  tests all passed (paths A–G to the chapter screen); stress 78/78; MANO RUN/COLONY/SURVIVOR, MORDY,
  산군 호조 pass; 32번 창고 e2e 42/43 (fonts host refused by this session's proxy — environment,
  unverified). Two test-helper races fixed on the way (an NPC walking off before E; a prompt removed
  mid-check). Public site: not deployed, unverified.

## Design (decided 2026-12-30, from the code as it is)

- **Night = a time-of-day override on the existing maps**, like `eras`: `map.times.night`
  (`layers`, `objects`, `add`, `npcs`, `npcAt`, `map`), applied by `resolveMap(map, era, time)`
  when the save is in EPISODE 07 (`flags['ep7:start']`). Same map ids, same object ids and places.
- **Night art** is made from the day pictures by `scripts/nothing-happened-night.py` (run at the
  end of `nothing-happened-assets.py`): the drawing code reports where each window pane and lamp is
  (`GLASS` / `LAMPS` hooks in the street script, no change to day output); the night script grades
  the colours (deep navy, violet, moonlit lilac, not a black filter) and lights panes one by one,
  each a little different, some dark. Night maps set `air: 'night'` so the time-of-day tint does not
  darken the baked night again.
- **Going home**: the old `ep7-dev` notice is replaced by a short ride home (two lines on a dark
  screen), then the street at night from the bus-stop end. Title `EPISODE 07 별다를 것 없는 하루`
  once (`ep7:title`). Old 0.0.7 saves that stopped at the notice (`home:done` without `ep7:start`)
  start the ride home by themselves on entering; a save in the middle of the office replay never does.
- **Chapter state** lives in `progress.objects.chapter_01` (no save-format change; `objects` is
  already kept whole): chapterId, era, chapterCompleted, completedAt, endingSeen, reflectionState,
  motherCallState, nightRoutineState, chapterTransitionPending. A backup
  (`SaveManager.copy('chapter01')`, never overwriting) is taken just before sleeping.
- **Ending** runs in the bedroom scene (mode `ending`); completion is written before it starts, so
  a refresh during it cannot lose completion or double the memory; the ending replays if it was
  never seen through, otherwise "이어하기" opens the chapter-complete screen.

## Release (main 6d35384 -> 03f2755, deployed 2026-12-31)

- Approved dev bc4d960a68718241954f3b83e6b23011fdaa2c3f merged --no-ff as 03f2755 (tree identical to
  bc4d960; 80 files, all NOTHING HAPPENED + README). Normal push; Actions 52945861315 build and deploy
  success; Pages deployment 8982220695 for 03f2755. Public site not reachable from the session
  (proxy 403): unverified in the browser.
- One integrated `npm run test:nothing:all -- --stress` on the merged code (12:31-16:21): 259/260;
  path C failed at the crossing (useAt waited for a prompt hidden by Minseok's remark — a test-helper
  race). Fixed in useAt (dev only, after the release commit); the whole browser suite again: 50/50.
- Added for the release (dev only, not in main): new-story paths B (skip), D (refresh), E (touch
  844x390) to the chapter screen in the stress harness; a browser release check (photo files gone,
  refresh mid-call, refresh on the chapter screen, new story cancelled). All passed.
