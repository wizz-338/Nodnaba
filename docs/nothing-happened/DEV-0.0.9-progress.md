# NOTHING HAPPENED DEV 0.0.9 — progress log

Kept for session restarts. Spec: `DEV-0.0.9.md` (verbatim).

## Start
- remote main 03f2755 (DEV 0.0.8 public), remote dev a93634f.
- main merged into dev (no content change: the merge's tree equals a93634f's).
- Baseline (DEV 0.0.8) build kept at /home/claude/wt-main? no: wt-merge = 03f2755.

## Steps
- [x] Baseline: 24 places captured from the DEV 0.0.8 build (scripts/nothing-happened-capture.mjs,
  /tmp/nh/09/before), md5 of all 290 tracked art files (/tmp/nh/09/md5-0.0.8.txt).
- [x] Profiling (headless, 1920x1080): JS is ~1% of frame time; the cost is canvas raster.
  Day street: the quarter-size outdoor light scaled smoothly + 'screen' over the whole screen every
  frame = 42.8 -> 57.4 fps when pre-scaled 4 times a second (OutdoorAir.big). Ending: the room kept
  drawn under the fading view until 99.9%; now cut at 99%; view layers composed on a 640x360 canvas
  only while zooming.
- [x] Ending: opens close on the villas (x1.6), widens over 16 s to the whole town (new layer
  city-wide: three rows of towers, thousands of windows), then rises to the sky; windows of the far
  town light up and go dark; a plane crosses now and then. Length unchanged (45 s).
- [x] Clouds: evening and hill clouds (evening.py light()) and day cumulus (street.py) with occlusion
  from above, darker bellies, and the light spread over the whole palette. Regenerated: clouds of
  bedroom, title, neighborhood (+ night), evening, hill; nothing else changed (md5).
- [x] Offices: a light-and-depth pass (finish()) on lobby, office, meeting, break: shaded ceiling
  edge and wall foot, light pools, darker floor away from the light, glossy reflections on tiles,
  fine grain. Shapes, holes and ids untouched.
- logic 133/133 after these.
- [x] UI: design tokens (styles/tokens.css: colours, one text scale, spaces, borders, veils,
  selected/disabled, motion); 120+ colour/size values in game/panels/night css now use them (the
  homepage card's css left alone: it is outside the game). Talk box: Korean words not broken mid-word,
  a line above it, a ▸ on the chosen choice, 44 px choices and menu buttons on touch. Title: "저장된
  이야기가 없습니다" / "CHAPTER 01 · 별다를 것 없는 하루 · 완료" under the menu.
- [x] Settings (title and pause, one component): 대사 속도 (느리게/보통/빠르게/바로), 글자 크기
  (보통/크게/더 크게), 버스 흔들림. Kept with the save's settings; older saves: 보통.
- [x] Minseok's own remarks (the train at the crossing, the photo on the way) wait up to 5 s while
  something is in reach (the cause of path C's failures in 0.0.8 was this, not only the test).
- [x] 'ep7-dev' note removed (nothing opens it; panels are not saved); unknown notes render nothing.
- [x] Text: one ellipsis (… for ..., 34 lines), Minseok's spoken lines without chat laughs (ㅋㅋ/ㅇㅋ
  in speech -> 야./하하,/오케이); phone messages keep theirs. Tests' quoted lines updated to match.
- logic 133/133.
- [x] Key visuals from a real hill frame; trailer drafts (30 s, 60 s) recorded from the build
  (scripts/nothing-happened-trailer.mjs); before/after sheets; listening pack.
- [x] Tests: logic +5 (138), e2e path H and phones at three sizes (52), stress +12 polish runs (93).
  Found and fixed by the phone test: short menu buttons and touch action buttons under 44 px.
- [x] Perf 0.0.8 vs 0.0.9, 3 sizes x 3 repeats, 5-minute runs and the ending six times.
- [x] Docs: DEMO-0.1.0 checklist, English prep, text changes, play time, README, backlog.
- [x] One integrated run with stress, start to end: 283/283 (a3763dd).
