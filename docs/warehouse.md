# 차별 종족의 불법 무기창고

`public/games/warehouse/` — plain ES modules on a 2D canvas, no build step; Vite
copies it as it is. Address: `games/warehouse/`.

- `data/items.json` parcels, pay, shelves; `assets/` pictures made by
  `python3 scripts/warehouse-art.py` from the two original pictures in
  `assets/warehouse/source/` (jina's look is never redrawn: her frames are her own
  drawing's parts; only the closed eyes are new pixels).
- `src/core` loop, camera, input, sound, save, drawing; `src/world` the hall;
  `src/character` her; `src/systems` deliveries, pay, floor; `src/minigames`; `src/ui`.
- **After any change here: `node scripts/warehouse-stamp.mjs`** (one version on
  every file, so no browser mixes old and new parts).
- Tests: `npm run test:warehouse`, and `npm run build && npm run test:warehouse:e2e`
  (`-- <dir> --url=https://wizz-338.github.io/Nodnaba/` for the public site).
- Saves: `nodnaba.hall.02` (`.before` the last good one, `.unreadable` a broken
  one). The first version's `nodnaba.hall.01` is read once and never written or removed.
- Back to the version before stages 1–2: `git checkout 1d26d74 -- public/games/warehouse/index.html`
  (a single file; it reads its own untouched `hall.01` save).
- Drawings that do not exist yet, so are not shown: running, crouching to lift,
  bench work, cleaning, sitting, lying, stretching.
