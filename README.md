# Chainshot 🎯

**Chainshot** is a daily 3-stage ricochet puzzle game built for **Reddit Devvit Web**. Every day at midnight UTC, all players get the same 3-stage challenge: clear every geometric target on each board in as few shots as possible.

---

## How to Play

1. **Aim:** Touch, click, or drag anywhere in the arena (or use `←` / `→` / `A` / `D` on keyboard) to aim your shot. A glowing trail shows your first bounce.
2. **Cancel Safely:** Changed your mind? Drag your finger down into the red dashed strip at the bottom of the board and release to cancel without firing.
3. **Fire & Chain:** Release (or press `Space` / `Enter`) to launch the ball. Bank off arena walls, angled deflectors, and paired portals to shatter every target in one shot.
4. **Clear All 3 Stages:** Complete Stage 1 (Warm-Up), Stage 2 (Technique), and Stage 3 (Climax) to finish the daily run and record your score and speedrun time.

---

## Key Features

- **14-Day Daily Rotation (42 Handcrafted Stages):**
  - A fresh 3-stage run unlocks every day at `00:00:00 UTC` with a live countdown timer (`Next Run in HH:MM:SS UTC`) and automatic midnight rollover.
  - Cycles through 5 distinct visual themes (*Obsidian & Amber*, *Midnight Teal & Coral*, *Deep Indigo & Acid Lime*, *Espresso & Vermilion*, *Graphite & Electric Cyan*).
- **3-Act Difficulty Curve:**
  - **Stage 1 (Warm-Up):** Clean 1-wall bank shots to lock in your aim.
  - **Stage 2 (Technique):** Guiding deflectors, funnels, and prisms.
  - **Stage 3 (Climax):** 2-HP armored targets and paired portals for multi-bounce combos.
- **Smooth, Responsive Controls:**
  - Direct 1:1 aiming from the launcher with smooth frame-rate-independent glide (`60Hz`–`120Hz`), near-launcher stability, and liftoff stabilization to prevent finger-slip on touchscreens.
- **100% Real-Time Community Leaderboards & Stats:**
  - **Top 5 Fastest Clears:** Compete for the fastest daily time, with custom geometric emblems for **#1 (Gold)**, **#2 (Silver)**, and **#3 (Bronze)**.
  - **Shot Distribution & Daily Records:** Live community histogram (`3` to `12+` shots) and fewest-shot daily record backed by Redis—with zero bots or fake scores.
  - **Streaks & Subreddit Flairs:** Build daily streaks and earn milestone flairs (`Sharp Eye`, `Bankshot Pro`, `Ricochet Master`).
  - **Spoiler-Free Comment Sharing:** Post your daily scorecard directly to the Reddit thread without spoiling the solution angles.
- **Stage Archive:** Practice any of the 42 stages across all 14 runs anytime, with your personal best shots saved per stage.

---

## Project Structure

- **`src/client/`** — React 19 + Tailwind CSS v4 UI, HTML5 Canvas 2D arena (`ArenaCanvas.tsx`), procedural Web Audio sound effects (`soundEffects.ts`), and tactical HUD frames (`TacticalFrames.tsx`, `RankEmblem.tsx`).
- **`src/server/`** — Hono API routes (`/api/daily`, `/api/submit`, `/api/share-comment`, `/api/archive`) powered by Reddit Devvit Redis and user context.
- **`src/shared/`** — Deterministic UTC daily level selector (`levels.ts`) and shared physics/raycast engine (`physics/`) used by both the live game and automated tests.

---

## Running Locally & Testing

```bash
# 1. Install dependencies
npm install

# 2. Run all 32 unit & level-solvability tests (verifies all 42 stages)
npm run test:unit

# 3. Check TypeScript types and ESLint (zero warnings)
npm run type-check
npx eslint --max-warnings=0 'src/**/*.{ts,tsx}'

# 4. Build and start the local preview server
npm run dev:local
```

Once started, open:
- **Full Game:** `http://localhost:5173/game.html`
- **Inline Reddit Feed Card Preview:** `http://localhost:5173/splash.html`
