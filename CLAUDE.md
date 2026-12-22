# Notes for development

## MANO SURVIVOR: mobile and PC

MANO SURVIVOR has two versions on the site, the phone one
(`#/game/mano-survivor`, 9:16) and the PC one (`#/game/mano-survivor-pc`,
16:9, keyboard). They share all the game code, data and the save; only the
layout, input, screen size and backgrounds differ.

**A request for a "마노 서바이벌 패치" that names no platform applies to BOTH
versions.** See `src/survivor/PLATFORMS.md` for what is shared, what is
platform-specific and the patch checklist.

## NOTHING HAPPENED: automated tests first

Applies to every NOTHING HAPPENED version (`src/nothing-happened/`,
`#/game/nothing-happened`); other games keep their own test practice.

**Test with Playwright and headless Chromium, not by asking the user to
approve clicks.** Reuse the existing scripts; do not rebuild them:

| command | what it covers |
| --- | --- |
| `npm run test:nothing` | logic: story, puzzles, NPCs, events, saves and migration, random play (no browser) |
| `npm run build && npm run test:nothing:e2e [dir]` | the real build in Chromium, served under `/Nodnaba/`: home page, ARTIST → Tizzzz, PLAY, new story, continue, walking, keys, mouse, NPC talk, close-ups, bag, combining, puzzles, notebook, changing places, save/load, refresh, pause, back to the site, touch emulation (844×390), screen sizes, console errors, other games still opening, frames per second; screenshots and `report.json` in `dir` |
| `npm run test:nothing:stress [dir]` | the whole escape room many times: slow CPU, slow pictures, rapid panels, refresh, touch; tells flaky from real |
| `npm run test:nothing:public [dir]` | after a deploy: the e2e suite against the public URL when reachable, plus the last Actions deploy of main, its commit, the local build's version and the served game file's hash |
| `npm run test:nothing:all [dir] [-- --stress --public]` | all of the above plus MANO RUN, MANO COLONY, MANO SURVIVOR and the MORDY typecheck, with `summary.md` |

Playwright is not a dependency of the site: `npm i --no-save playwright && npx
playwright install chromium` (or a global install; `test:nothing:all` finds it).

- Public site: https://wizz-338.github.io/Nodnaba/ , game
  https://wizz-338.github.io/Nodnaba/#/game/nothing-happened . After a
  deploy, run `test:nothing:public`. Where the public site cannot be reached
  from the machine, verify instead through the Actions result, the deployed
  commit, the local production build of that commit and its version, and say
  plainly which items stayed **unverified**.
- **The cloud browser is not a test tool here.** Use it only for a problem the
  automated tests cannot show, a visual check the user asks for, or
  reproducing an error that only happens on the public site. Before using it,
  say why and what will be checked. Never change security settings or work
  around a permission limit without the user's approval.
- After testing, report: total tests, passed and failed, console errors,
  screenshots, performance numbers (say they come from headless Chromium
  without a GPU), bugs found, bugs fixed, and what is unverified. A failed
  test is analysed, fixed and run again; an untested item is never reported
  as passed.
- Development and testing that need no decision from the user go on without
  stopping to ask. **Merging into main and public deploys still wait for the
  user's approval**, as before; work happens on `dev/nothing-happened`.
