# Parchisi - agent / contributor map

Local hot-seat Parchisi SPA (Vite + React 19 + TypeScript). No backend, no AI opponents, no networking. 2-4 humans on one device.

## Commands

```bash
npm run dev      # Vite dev server (listens on all interfaces; see vite.config.ts)
npm run build    # tsc -b && vite build
npm run lint     # oxlint
npm test         # Vitest (rules unit + App/Board smokes)
npm run preview  # preview production build (all interfaces)
```

Task equivalents: `task test`, `task lint`, `task build`, `task ci` (lint + test + build). Docker tasks: `task --list`.

Docker / Task (images local only - **not on Docker Hub** yet):

```bash
task docker:dev  # Vite in Docker → :5173
task docker:up   # nginx prod image → :8080 (parchisi:local)
task docker:down
```

Dev setup: [`docs/setup.md`](docs/setup.md). Deploy (Pages + Docker): [`docs/deployment.md`](docs/deployment.md). Compose deep-dive: [`docs/docker.md`](docs/docker.md).

## Layout (where to change what)

| Area | Path | Responsibility |
|------|------|----------------|
| Turn / UI state | `src/App.tsx` | Phase wiring, piece click → move / die picker, start/new game |
| Keyboard assist | `src/game/useKeyboardAssist.ts` | Assist on/off, game/menu realm, focus tokens; stable window listeners ([docs/keyboard-assist.md](docs/keyboard-assist.md)) |
| Rules & moves | `src/game/rules/` | Modular variants (`regular` now); legal moves, capture, doubles, bonuses, win |
| Nest exit / bonuses / exits | `src/game/rules/regular.ts` | `NEST_EXIT_VALUE`, `CAPTURE_BONUS`, `FINISH_BONUS`, `EXIT_SQUARES` |
| Starts & safes | `src/game/boardLayout.ts` | `START_SQUARES`, `SAFE_SQUARES`, cross path / nest coords |
| Grid / colors / track length | `src/game/constants.ts` | Theme colors, `TRACK_LENGTH`, grid geometry constants |
| Types | `src/game/types.ts` | `GameState`, `PiecePos`, phases |
| Dice RNG | `src/game/dice.ts` | Two d6 + doubles helper |
| Dev auto-finish | `src/game/autoPlay.ts` | Pure engine steps (greedy moves, stats recorded); debug mode shows **Watch auto-play** (accelerated, no sounds/effects) and **Auto-finish** (instant) |
| Board SVG/UI | `src/components/Board.tsx` | Render track/homes/pieces; clickable pieces |
| Dice UI / streak & bonus badges | `src/components/PlayerDice.tsx` | Roll, die display, bonus faces |
| Setup / win | `src/components/SetupScreen.tsx`, `WinScreen.tsx` | Player count; winner overlay |
| Player-facing rules copy | `public/rules.json` | Classic (and spanish docs); must match engine for classic |
| Color themes | `src/game/themes.ts` | Theme palettes (chrome CSS vars + board/piece colors); `BoardPaletteContext` in `src/components/themeContext.ts` |
| Per-player looks | `src/game/playerStyles.ts`, `src/components/PlayerStylePanel.tsx`, `PieceIconShape.tsx` | Color override, piece icon, dice style per player (cosmetic only, persisted in settings); edited in game via each avatar → non-modal panel, others keep playing |
| Styles | `src/index.css` | Global theme / layout (`--player-*`, `--bg-deep/panel/shade` vars set at runtime) |
| GitHub Pages site (latest tag at root + preview branches) | `script/build-pages`, `.github/workflows/deploy-pages.yml` | Preview list in `mise.toml` `PAGES_BRANCHES` (overridable by the `PAGES_BRANCHES` Actions variable) |

Keep game logic in `src/game/*`. Components should stay presentational + event handlers.

## Settled house rules (do not “fix” unless asked)

- **Two dice** per roll; nest exit requires **5** (`NEST_EXIT_VALUE`) on one die, or both dice summing to 5. Any usable nest exit is mandatory when a nest piece can enter and start is not own-blockaded; otherwise that 5 may move on the board.
- Main track **68** cells. Code is **0-based**; UI labels are **1-68**.
- Color starts (display): Yellow **5**, Blue **22**, Red **39**, Green **56**.
- Safe circles (display): **12, 17, 29, 34, 46, 51, 63, 68** (plus colored starts).
- Home corridors (7 cells) run down the middle of each arm into the center.
- Path is a **cross**; numbering 1-68 from yellow’s corner, clockwise around the board.
- Safe squares = colored starts + gray circles; no capture on safe, **except** nest exit onto your start may capture a single opponent there.
- Two same-color pieces on a square = **blockade** (cannot pass/land). Track only.
- Capture on non-safe track → opponent to nest + **+20** bonus move (`CAPTURE_BONUS`). Finish a piece → **+10** (`FINISH_BONUS`). Pending bonuses must be spent before rolled dice; unplayable bonuses are discarded.
- Doubles → extra turn; while you have an own blockade, each die must break a blockade if possible (outranks nest exit; waive if unplayable). Single blockade → auto-move one piece; the other die is free (broken piece may move again) unless a mandatory nest exit or another forced break applies; partners left on the square are frozen for the rest of this moving phase. **3 consecutive doubles** → penalty (`MAX_CONSECUTIVE_DOUBLES`): most advanced main-track piece to nest (home corridor exempt), turn ends.
- **Doubles streak badges** (dice cluster, [`PlayerDice.tsx`](src/components/PlayerDice.tsx)): after 1st doubles → **×1 green**; on each extra-turn roll prompt bump ×N and **keep color**; after that roll → green if not doubles, **orange** at ×2 / **red** at ×3 if doubles. On 3rd doubles: engine leaves `isDoublesPenaltyPending` (App flashes red badge, then `applyDoublesPenalty` → nest). Bonus badges: **+10** blue, **+20** green.
- Exact count to finish; all 4 pieces finished = win.
- Home corridor: own pieces may share / pass cells (no home blockades). Capture sends opponent to yard (track only).
- **Speedfast** (settings, default off): auto-applies when there is exactly one unique legal outcome (same-square stack spends collapse); same-origin multi-die with no captures picks the larger die first; human still rolls; uses the same idle anim/telegraph/pause gates as forced nest/break (does not shorten them).

## Efficiency (for humans prompting Cursor)

1. **@-mention files** - e.g. `@src/game/rules/regular.ts` + expected vs actual.
2. **One task per chat** - new chat for unrelated bugs; don’t pile onto long threads.
3. **Scope the diff** - “don’t touch Board.tsx” when only rules change.
4. **Ask mode** for questions; **Agent** only when you want edits.
5. Prefer small requests you can review in one pass.

## Out of scope (unless explicitly requested)

AI players, multiplayer networking, persistence/accounts, React Compiler, rewriting off Vite.
