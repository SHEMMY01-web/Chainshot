# Chainshot — Daily One-Shot Ricochet Puzzle on Reddit Devvit Web

**Chainshot** is a daily 3-stage geometric ricochet puzzle built for **Reddit Devvit Web** (React 19, TypeScript, Tailwind CSS v4, HTML5 Canvas 2D, Hono, and Redis). Every 24 hours at `00:00:00Z` (UTC), players get a fresh 3-stage run to clear all geometric targets in a single ricochet shot per stage.

---

## Core Gameplay & Features

- **One-Shot Ricochet Precision:** Aim directly from the launcher (`180, 520`) in the `360×580` logical portrait arena. Drag down into the `y >= 505` cancel strip to abort without firing.
- **Bubble-Shooter Glide & Liftoff Stabilization:**
  - Dual-ref exponential angle smoothing (`targetAngleRef` → `aimAngleRef`) with adaptive glide rates (`22–42`), `60Hz/120Hz` frame-rate independence, `getCoalescedEvents()` support, and a near-launcher cushion (`r < 36`).
  - `45ms` rolling-window capacitive liftoff buffer (`createLiftoffBuffer`) prevents thumb-roll jitter on release.
  - Marching glowing-bead first-bounce preview (`11`-unit spacing, `110`-unit post-bounce taper, zero `ctx.shadowBlur`).
- **14-Day UTC Rotation (42 Verified Stages):**
  - 14 distinct 3-stage runs cycling through 5 dynamic color palettes (*Obsidian & Amber*, *Midnight Teal & Coral*, *Deep Indigo & Acid Lime*, *Espresso & Vermilion*, *Graphite & Electric Cyan*).
  - **3-Act Difficulty Curve per Run:** Stage 1 (Warm-Up 1-wall bank) → Stage 2 (Guiding deflectors/funnels/prisms) → Stage 3 (Armored 2-HP targets & paired portals).
- **100% Real-Time Redis Backend & Community Features:**
  - Live `totalPlayers`, `dailyBestShots`, `3–12+` shot histogram, `Top 5 Fastest Clears` speedrun leaderboard with custom geometric SVG emblems (`#1` Gold, `#2` Silver, `#3` Bronze), daily streaks, milestone subreddit flairs, and spoiler-free scorecard comment sharing.
  - Per-user `Stage Archive` progress persisted in Redis (`user:{username}:archive`), plus live `Next Run in HH:MM:SS UTC` countdown with automatic midnight rollover.

---

## Tech Stack & Architecture

- **Frontend (`src/client/`):** React 19, Tailwind CSS v4, Canvas 2D (`ArenaCanvas.tsx`), Procedural Web Audio (`soundEffects.ts`), Tactical SVG/CSS frames (`TacticalFrames.tsx`, `RankEmblem.tsx`).
- **Backend (`src/server/`):** Hono serverless API (`GET /api/daily`, `POST /api/submit`, `POST /api/share-comment`, `GET /api/archive`) backed by `@devvit/web/server` (`redis`, `reddit`, `context`).
- **Shared Physics & Levels (`src/shared/`):** Closed-form analytic Time-of-Impact (TOI) ray solver (`collision.ts`, `simulator.ts`) shared identically between client preview rendering and automated tests.

---

## Local Development & Verification

```bash
# Install dependencies
npm install

# Run all 32 unit & solvability tests (verifies 42/42 stages + 14-day UTC rotation)
npm run test:unit

# Type-check & lint (zero warnings)
npm run type-check
npx eslint --max-warnings=0 'src/**/*.{ts,tsx}'

# Build & run local preview server (with live in-memory API & ?dayOffset=N support)
npm run dev:local
```

Then open:
- **Full Game:** `http://localhost:5173/game.html`
- **Inline Splash Card:** `http://localhost:5173/splash.html`
