# NOTHING HAPPENED — DEV 0.0.9 backlog

Written at the end of DEV 0.0.8 (EPISODE 07, CHAPTER 01's end). Nothing here has been started:
DEV 0.0.9 and CHAPTER 02 are not part of 0.0.8. Two lists, kept apart on purpose:
**problems** are things that are wrong or unverified now; **proposals** are ideas, not defects.

## Problems (found or left open in 0.0.8)

1. **Night music and night sounds are unheard.** `theme_unknown_song_night` and the 14 new
   generated sounds were checked only by analysis (key, loudness, length, fade). No person has
   listened to them; whether the arrangement sounds right is unverified.
2. **All night art is temporary.** Made by `scripts/nothing-happened-night.py` from the day art
   (colour grading, lit panes, glows). It is consistent but not hand-drawn; the shop interior and
   the hallway at night are mostly the day pictures under a warm tint.
3. **Performance numbers are headless Chromium without a GPU.** Real phones and GPUs are
   unmeasured; the night street's extra glow layers and the ending's window view are the places to
   watch on a slow phone.
4. **Real touch devices are unverified.** Touch was emulated (844×390, `hasTouch`); no real phone
   or tablet was used, so ghost clicks and the 44 px targets are checked only in emulation.
5. **The public site is unverified for 0.0.8** — it is not deployed (main is untouched).
6. **The bus-stop NPC (commuter-man) intermittent failure** seen once in about 14 runs during
   0.0.7 was not reproduced in 0.0.8 either; it is still unexplained.
7. **Unused `ep7-dev` notice entry** remains in `components/Notice.jsx` (no longer shown by
   anything). Harmless; remove when Notice is next touched.
8. **"오늘 있었던 일" depends on the time kept with each memory.** Memories from very old saves
   (0.0.1–0.0.3) were written without a clock and fall into "아침"; nothing is lost, the order is
   only approximate for those.
9. **The night view's composition** (window and ending): the town lights sit low in the frame and
   the clouds cover much of the sky at 1280×720; acceptable, but worth a pass with real art.

10. **Browser test helper races** (fixed in 0.0.8, watch for more): someone walking off between
    being reached and E, and a line said in passing removing the prompt mid-check. Fixed in
    `meetNpc`/`reachable`; other helpers that read `.nh-prompt` once may have the same race.
11. **One continuous full run** (`test:nothing:all -- --stress`) did not finish in this session
    (worker restarts); the suite was run in parts instead. Run it once end to end before a release.
12. **32번 창고 e2e "no console errors there"** fails where fonts.googleapis.com is refused by the
    network; it does not route the fonts as the NOTHING HAPPENED tests do (not changed: not this game).

13. **Release perf check (DEV 0.0.8 vs 0.0.7, headless, no GPU, 3 repeats)**: no drop in the
    shared places (morning room, day street, shop, sunset hill). Heaviest new scenes at 1920×1080:
    the ending about 38 fps and the night view about 48 fps (60 at 1280×720 and 844×390).

## Proposals (not defects)

1. A short "previously" card on "이어하기" after the chapter screen (what was kept today), using
   the chapter data already saved (`objects.chapter_01`).
2. Let the sketchbook's earlier pages show tonight's page as the last one when it is browsed later.
3. A quiet volume setting for the ambient night sounds alone.
4. Hand-drawn art for the night street, room, and the ending's window view.
5. Recorded (or composed by a person) versions of the night arrangement.
6. Export of "오늘의 기록" as an image (the player's own day), kept locally only.
7. Graphics: draw the ending's window view and the night view's glow layers once into an offscreen
   canvas per size instead of every frame (the 1920×1080 numbers above); no engine rewrite needed.

## Not in 0.0.9 without a decision from the user

- Anything of CHAPTER 02 (2029, "당신을 위한 기술"): the 2029 button stays disabled.
- Any change to the core story of EPISODES 01–07.

## Status after DEV 0.0.9 (the polish update)

Problems above, as they stand now:

- 1 (night music unheard): still unheard. 0.0.9 adds a listening pack (WAV before/after, the OGGs,
  analysis) for a person to listen to; peaks are now at most -1 dBFS.
- 2 (temporary art): still temporary. Clouds and the four office rooms got a light-and-depth pass
  from their scripts; nothing is hand-drawn.
- 3, 4 (headless numbers, emulated touch): unchanged in kind. Phones at 667×375, 740×360 and
  932×430 are now checked for 44 px buttons on screen (emulation).
- 6 (bus-stop NPC flake): not reproduced in 0.0.9 runs; still unexplained, not reported as fixed.
- 7 (`ep7-dev`): **done**, removed; unknown notes render nothing.
- 9 (night view composition): the ending now looks down at the villas first and widens to a new
  `city-wide` layer of towers and windows; the room/window night view keeps its framing.
- 10 (helper races): the cause of path C's failure was also in the game (Minseok's own remark
  took the prompt away); his remarks now wait up to 5 s while a prompt shows.
- 13 (FHD ending and view): see DEV-0.0.9-summary.md for the 0.0.8 vs 0.0.9 numbers.

New in 0.0.9, open:

- **Characters and NPCs were not changed.** The sprite files are byte-identical to 0.0.8; walking
  frames already follow distance and idles breathe. A real pass needs drawn frames.
- **Twelve key scenes:** only the ending, the clouds (hill, title, street, evening) and the offices
  changed visibly. The other scenes are as in 0.0.8.
- **Motion reduction** covers the bus sway only; a general "less motion" setting (clouds, parallax,
  the ending's zoom) is a proposal.
- **Title labels** stay 새로운 이야기 / 이어하기 / 설정 / 홈페이지로 돌아가기 (tests and saves rely on
  them); the 0.0.9 spec's shorter names are a choice for the user.
- **Trailer drafts** are silent apart from the theme and use the game's own frames only; they are
  drafts, not uploaded anywhere.
