# Bankshot: Precision Aiming, Fluid Motion, Speed Timer & Community Leaderboard

* **Author:** SHEMMY01-web
* **Status:** Proposed
* **Date:** 2026-11-26

---

## Overview

This technical design specifies the comprehensive upgrade of Bankshot from an initial playable prototype to a polished, high-performance arcade puzzle experience running within Reddit Devvit Web iframes. The upgrade delivers sub-degree tactile aiming precision with smooth $C^1$ velocity sensitivity curves and capacitive liftoff stabilization, 120Hz frame-rate-independent visual motion, procedural audiovisual collision feedback (directional shard bursts, final-target hit-stop, slow-mo finale, and ascending pentatonic chords), passive background speedrun stopwatch tracking with daily par times, and a Redis speed leaderboard with static baseline fallback fixtures for cold-start communities.

## Problem Statement

1. **Piecewise Aim Sensitivity & Capacitive Liftoff Drift:** While relative touch steering allows continuous angle adjustment, piecewise linear sensitivity curves introduce sudden step jumps during acceleration. On capacitive touchscreens, lifting a thumb introduces an involuntary 2–6px slide during the final 15–45ms before release, shifting fine bank shots by 1°–3° at the moment of firing.
2. **Frame-Rate-Dependent Motion & Visual Inconsistencies:** Animation states in the canvas rendering loop (screen shake decay, ghost line fade, particle velocities) currently rely on per-frame constant multipliers, causing visual inconsistency between 60Hz, 90Hz, 120Hz, and 144Hz displays. Discrete dot trails cause visual clutter and stretch artifact lines across portals during teleportation.
3. **Collision Feedback & Audio Progression:** Normal target destruction lacks tactile weight, and clearing the final target of a stage occurs without dramatic emphasis. Audio is limited to basic chirps and lacks harmonic progression during multi-bounce combos.
4. **Absence of Speedrun Metrics & Cold-Start Empty States:** The game currently tracks only shot count, omitting elapsed time and speedrun competition. For solo hackathon judges or low-volume subreddits (< 5 players), leaderboard and percentile features appear empty, eliminating social proof and competitive engagement.

## Goals & Non-Goals

### Goals

* **Sub-Degree $C^1$ Aiming & Liftoff Stabilization:** Implement a smooth $C^1$ cubic/smoothstep velocity sensitivity curve ($0.04^\circ/\text{px}$ touch fine zone, $0.12^\circ/\text{px}$ mouse, smooth ramp to $0.95^\circ/\text{px}$ touch / $0.85^\circ/\text{px}$ mouse fast sweep cap) and a 45ms rolling time-window pre-liftoff clamp, eliminating capacitive liftoff drift while guaranteeing 100% preview-to-fired angle parity.
* **120Hz Frame-Rate Independent Fluid Motion & High-DPI Canvas:** Convert all canvas animations to exact time-scaled exponential decay ($y = \text{target} + (\text{current} - \text{target}) \cdot e^{-k \Delta t}$), tune canvas backing store scaling with `Math.min(window.devicePixelRatio || 1, 2.5)` and `ctx.scale(dpr, dpr)`, render portal-safe tapered glowing ribbon trails, and provide forward-animating dotted laser sightlines with glowing reticle dots and a 0.1° aim angle readout pill.
* **Tactile Feedback & Ascending Web Audio:** Implement directional geometric shard bursts, shockwave rings, floating combo badges (`2x`, `3x`, `4x`), a final-target $35\text{ ms}$ hit-stop freeze frame + $250\text{ ms}$ $0.35\times$ slow-mo finale, and lazy-initialized procedural Web Audio with rising pentatonic chords (`C5..D6`), deflector FM pings, dual-filter portal whooshes, and 4-voice polyphonic triad chord swells.
* **Passive Stopwatch State Machine & Par Times:** Implement passive background speedrun tracking starting on first aim input, auto-pausing on window blur, visibility change (`hidden`), and modal open, and freezing at the exact millisecond of final target shatter ($t_0$) via an immediate callback before visual animations complete. Add explicit `parTimeMs` per daily run awarding the `⚡ Swift Clear` badge.
* **Redis Sorted Set Leaderboard & Cold-Start Fallback:** Deploy a single Redis Sorted Set for fastest daily clears (`daily:{epochDay}:times`), compute exact rank/percentile/median, protect personal bests with `ZADD ... LT`, and provide a static 5-player fallback fixture (`DEFAULT_SPEED_LEADERBOARD`) with realistic baseline times ($28400\text{ ms}$–$64200\text{ ms}$) when real completions are $< 5$. Existing shot statistics remain tracked via the established Redis Hash histogram.

### Non-Goals

* Adding variable launch velocities or pull-back slingshot tension (ball launch speed remains fixed at `640 units/s`).
* Adding multi-touch pinch-to-zoom or camera panning (arena layout remains fixed at `360 × 520` logical units).
* Introducing WebGL or Three.js dependencies (rendering is strictly Canvas 2D per Devvit Web CSP).
* Adding persistent client storage (`localStorage` / `sessionStorage` are forbidden; all persistence uses Devvit Redis).
* Implementing replay recording, cloud serialization, or playback UI (pruned YAGNI to preserve hackathon delivery focus).
* Deploying complex server-side physical trajectory simulations or cryptographic nonces for anti-cheat (unnecessary serverless compute overhead; lean bounded range checks are enforced instead).
* Introducing a speculative `dailyShots` sorted set (shot histograms are already handled by existing Redis hashes).

## Risks & Mitigations

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **Web Audio Autoplay Policy Blocking** | Modern browsers block audio playback unless initiated or resumed within an explicit user gesture context. Unhandled blocks cause audio exceptions or silent gameplay. | Lazily instantiate and resume the `AudioContext` on the first synchronous `pointerdown` interaction (`if (audioCtx.state === 'suspended') audioCtx.resume()`). Guard all sound synthesis calls with try/catch blocks and verify mute state. |
| **Client-Side Timing Manipulation & Spoofing** | Submitting client-authoritative `elapsedMs` to `/api/submit` without validation allows players to forge impossibly low completion times (e.g., `elapsedMs: 1`). | Enforce lean server-side validation in `POST /api/submit`: verify `typeof elapsedMs === 'number'` and assert sanity bounds $3000 \le \text{elapsedMs} \le 600000$ ($3.0\text{ s}$ to $10.0\text{ min}$). Reject submissions outside this window. In Redis, apply `ZADD ... LT` to preserve player personal bests. |
| **Cold-Start Leaderboard Empty States** | In low-volume subreddits or during solo hackathon judge evaluation (< 5 submissions), community leaderboards and percentile ranks appear blank or divide-by-zero. | Serve a pre-defined static constant fixture `DEFAULT_SPEED_LEADERBOARD` (5 synthetic player records with times spanning $28400\text{ ms}$ to $64200\text{ ms}$) and a static median ($42000\text{ ms}$) whenever genuine finishers in Redis are $< 5$. Avoids runtime memory/CPU overhead of dynamic generation while providing immediate social comparison. |
| **Capacitive Touch Liftoff Drift** | Lifting a thumb off capacitive glass causes a micro-roll or slide (2–6px displacement over 15–45ms), corrupting fine sub-degree bank angles at the release instant. | Implement a 45ms rolling time-window pre-liftoff clamp in `aimSteering.ts`. If movement prior to release was in the fine adjustment velocity zone ($< 0.12\text{ px/ms}$) and terminal frames indicate a release slide, clamp the fired angle to the stabilized angle recorded 45ms prior, guaranteeing 100% parity with the preview ray. |

## Open Questions

* **Question 1 (Liftoff Stabilization Architecture):** *Resolved:* A 45ms rolling time-window pre-liftoff clamp paired with $C^1$ cubic smoothstep sensitivity replaces complex multi-filter stacks (pruning the 1-Euro filter) to deliver deterministic angle parity without phase lag or sample-rate sensitivity.
* **Question 2 (Synthetic Baseline Lifecycle):** *Resolved:* Synthetic baseline records are served from a static constant fixture (`DEFAULT_SPEED_LEADERBOARD`) in memory when genuine finishers are $< 5$, keeping Redis persistent state clean and eliminating serverless computation overhead.

## Critical User Journeys (CUJs)

### CUJ 1: Sub-Degree Bank Aiming with Anti-Release Drift
* **Given:** A player on Stage 2 touches the screen to aim a precise bank shot off an angled deflector into a narrow target pocket.
* **When:** The player slides slowly ($v \le 0.12\text{ px/ms}$), dialing in angle changes at $0.04^\circ/\text{CSS px}$ while watching the 0.1° aim angle readout pill, then releases their thumb with a natural $3\text{ px}$ liftoff slide.
* **Then:** The liftoff stabilizer detects the terminal acceleration artifact, ignores the release jump, and fires the ball along the exact pre-liftoff stabilized angle shown on the preview ray.

### CUJ 2: Multi-Bank Combo Shatter with Final-Target Hit-Stop & Slow-Mo Finale
* **Given:** A single fired ball navigates a complex stage with 3 targets.
* **When:** The ball strikes Target 1, Target 2, and finally Target 3 in one shot.
* **Then:** Targets 1 and 2 shatter with directional shards and play rising notes `C5` and `D5` with floating `2x` badges. When Target 3 shatters, an immediate `onFinalTargetShatter` callback fires to freeze the stopwatch timer at $t_0$, the simulation executes a $35\text{ ms}$ hit-stop freeze frame, audio swells with a 4-voice polyphonic triad chord, and shards expand in $250\text{ ms}$ slow motion ($0.35\times$) before transitioning to the stage celebration banner.

### CUJ 3: Daily Speedrun Run with Par Time & Leaderboard Ranking
* **Given:** A player starts Daily Run #1 (Day Index 1), which has a configured `parTimeMs` of $42000\text{ ms}$ ($42.0\text{ s}$).
* **When:** The player completes Stage 1, Stage 2, and Stage 3 in 4 total shots with an active elapsed time of $36.4\text{ s}$ ($36400\text{ ms}$), having paused briefly during a tab switch.
* **Then:** The stopwatch tracks $36.4\text{ s}$ without counting tab-switch time, awards the `⚡ Swift Clear` badge alongside `Pure Aim` (awarded when all targets are cleared without missed or wasted balls), submits to `/api/submit`, records the time in Redis Sorted Set `daily:1:times` using `ZADD ... LT`, and displays a Top 5 leaderboard comparing the time against the community median and percentile (falling back to `DEFAULT_SPEED_LEADERBOARD` if total finishers are $< 5$).

---

## Proposed Architecture

### 1. System Architecture & Component Interaction

```mermaid
flowchart TD
  subgraph Client_Input["Input Subsystem (src/client/input/)"]
    PE["Pointer Events (Coalesced)"] --> CS["C1 Smoothstep Curve"]
    CS --> LB["45ms Liftoff Ring Buffer"]
    LB --> AA["Stable Aim Angle Ref"]
  end

  subgraph Canvas_Engine["Canvas & Motion Engine (src/client/components/ArenaCanvas.tsx)"]
    AA --> AR["Animated Laser & Reticle"]
    AA --> SIM["Analytic TOI Simulator"]
    SIM --> TRAIL["Portal-Safe Ribbon Trail"]
    SIM --> HS["Hit-Stop & Slow-Mo Controller"]
    HS --> EXP["120Hz Exponential Decay Anim"]
  end

  subgraph Audio_Engine["Audio Subsystem (src/client/audio/soundEffects.ts)"]
    SIM -->|HitEvent| PENT["Pentatonic Progression Synth (C5..D6)"]
    HS -->|Stage Finale| SWELL["Slow-Mo Chord Swell"]
  end

  subgraph Session_Timer["Session & Stopwatch (src/client/game.tsx)"]
    AA -->|First Aim Input| SW_START["Stopwatch Start"]
    HS -->|Final Shatter t0| SW_FREEZE["Stopwatch Freeze (elapsedMs)"]
    SW_FREEZE --> SUBMIT["/api/submit Payload"]
  end

  subgraph Server_Backend["Devvit Redis Backend (src/server/)"]
    SUBMIT --> ZADD["Redis Sorted Set (daily:times) via ZADD LT"]
    ZADD --> RANK["Rank & Percentile Calculation"]
    RANK --> BLEND["Static Baseline Fallback (< 5 players)"]
    BLEND --> ENDCARD["EndCard Leaderboard & Scorecard"]
  end
```

### 2. Detailed Subsystem Specifications

#### 2.1 Sub-Degree Precision Steering & Liftoff Stabilization (`src/client/input/aimSteering.ts`)
* **$C^1$ Cubic Sensitivity Transfer Function:**
  The aim sensitivity uses a continuous $C^1$ cubic smoothstep curve to eliminate velocity threshold hitching:
  $$\text{smoothstep}(e_0, e_1, x) = 3t^2 - 2t^3 \quad \text{where } t = \text{clamp}\left(\frac{x - e_0}{e_1 - e_0}, 0, 1\right)$$
  $$\text{gain}(v) = g_{\min} + (g_{\max} - g_{\min}) \cdot \text{smoothstep}(v_{\min}, v_{\max}, v)$$
  * Touch: $v_{\min} = 0.12\text{ px/ms}$, $v_{\max} = 0.85\text{ px/ms}$, $g_{\min} = 0.04^\circ/\text{px}$, $g_{\max} = 0.55^\circ/\text{px}$, capped at $0.95^\circ/\text{px}$ for $v \ge 0.85$.
  * Mouse: $v_{\min} = 0.12\text{ px/ms}$, $v_{\max} = 0.85\text{ px/ms}$, $g_{\min} = 0.12^\circ/\text{px}$, $g_{\max} = 0.60^\circ/\text{px}$, capped at $0.85^\circ/\text{px}$ for $v \ge 0.85$.
* **Pruning of 1-Euro Filter:** The 1-Euro adaptive low-pass filter is omitted to prevent phase lag, group delay, and sample-rate sensitivity across variable 60Hz/120Hz display refresh rates.
* **45ms Rolling Time-Window Pre-Liftoff Clamp:** A circular ring buffer tracks recent pointer samples `{ angleDeg: number; timeMs: number; speedPxMs: number }` over a rolling $45\text{ ms}$ window. On `pointerup`, if average speed in the preceding $45\text{ ms}$ was in the fine adjustment velocity zone ($< 0.12\text{ px/ms}$) and a terminal displacement or velocity spike is detected, the release angle locks to the stabilized sample recorded $45\text{ ms}$ prior. This guarantees 100% parity with the preview ray.

#### 2.2 120Hz Fluid Motion & Canvas Polish (`src/client/components/ArenaCanvas.tsx`)
* **Frame-Rate Independent Decay:** Canvas animations (screen shake, ghost line fade, shard drag, shockwave rings) use continuous exponential decay:
  $$y_{t+\Delta t} = y_{\text{target}} + (y_t - y_{\text{target}}) \cdot e^{-k \cdot \Delta t}$$
* **High-DPI Scaling:** Canvas backing store width and height scale with `Math.min(window.devicePixelRatio || 1, 2.5)` with `ctx.scale(dpr, dpr)`, tuning existing canvas foundations.
* **Portal-Safe Tapered Ribbon Trail:** A poly-strip trail rendered over a $180\text{ ms}$ sliding window. When a portal hit occurs, the ribbon segment terminates at portal entry and starts anew at `portalExitPos`, eliminating cross-arena artifact lines.
* **Animated First-Bounce Laser & Aim Pill:** Dotted dash pattern animating forward along ray direction with pulsing contact reticle dot. The aim readout is standardized as a "0.1° aim angle readout pill" with fine-tuning highlight state.
* **Coalesced Pointer Events:** Pointer movement consumes `e.getCoalescedEvents?.() ?? [e]` for maximum input sampling accuracy.

#### 2.3 Hit-Stop, Slow-Mo Finale & Procedural Audio (`src/client/audio/soundEffects.ts`)
* **Hit-Stop & Slow-Mo Finale:** When the final target of a stage is destroyed:
  1. Trigger immediate `onFinalTargetShatter(shatterTimestampMs)` callback to `game.tsx` so the stopwatch freezes at $t_0$.
  2. Execute a $35\text{ ms}$ hit-stop freeze frame (pausing physics and particle integration).
  3. Execute a $250\text{ ms}$ slow-motion phase ($0.35\times$ speed factor) easing back to $1.0\times$ before the celebration transition.
* **Web Audio Autoplay Resumption:** Lazily resume `AudioContext` on the first synchronous `pointerdown` gesture:
  ```ts
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  ```
* **Procedural Sound Graphs:**
  * Ascending pentatonic combo scale: Frequencies `[523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66]` (Hz) mapped to combo hit counts.
  * Deflector FM ping: Carrier $880\text{ Hz}$, modulator $440\text{ Hz}$, short exponential amplitude envelope.
  * Dual-filter portal whoosh: Swept dual resonant bandpass filters across portal transitions.
  * Slow-mo stage finale: 4-voice polyphonic triad chord swell with subtle detuning and release envelope.
  * Global mute check wrapping all sound output paths.

#### 2.4 Fair Speedrun Stopwatch State Machine (`src/client/game.tsx`)
* **Passive Stopwatch Tracking:** Speedrun tracking operates passively in the background with a calm `tabular-nums` HUD display (`00:41.8`). Casual players can focus purely on shot count, while competitive players target par time.
* **Timing Rules:** Starts on first user aim action on Stage 1. Pauses automatically on `document.visibilityState === 'hidden'`, window `blur`, or active modal open. Freezes at the exact millisecond $t_0$ when `onFinalTargetShatter` is received.
* **Par Times & Swift Clear:** Par times are authored per daily run in `ALL_DAILY_RUNS`:
  * Day 1: $42000\text{ ms}$ ($42.0\text{ s}$)
  * Day 2: $46000\text{ ms}$ ($46.0\text{ s}$)
  * Day 3: $38000\text{ ms}$ ($38.0\text{ s}$)
  * Day 4: $44000\text{ ms}$ ($44.0\text{ s}$)
  * Day 5: $40000\text{ ms}$ ($40.0\text{ s}$)
  * Day 6: $48000\text{ ms}$ ($48.0\text{ s}$)
  * Day 7: $52000\text{ ms}$ ($52.0\text{ s}$)
* **Badges:** Achieving `elapsedMs <= parTimeMs` unlocks the `⚡ Swift Clear` badge. `Pure Aim` is awarded when all targets are cleared without missed or wasted balls.

#### 2.5 Redis Speed Leaderboard & Static Baseline Fallback (`src/server/`)
* **Redis Key Architecture:** Use `REDIS_KEYS.dailyTimes(epochDay: number)` (`daily:${epochDay}:times`) as a Redis Sorted Set for speedrun completion times. The speculative `dailyShots` sorted set is dropped; shot statistics continue to use the established Redis Hash histogram.
* **Personal Best Protection (`ZADD ... LT`):** On submission, update user times using `redis.zAdd(key, { score: elapsedMs, member: username }, { lt: true })` (or equivalent conditional check) so slower subsequent daily completions do not overwrite a player's personal best.
* **Lean Server Timing Validation:** In `POST /api/submit`, validate:
  $$\text{typeof elapsedMs === 'number'} \quad \text{and} \quad 3000 \le \text{elapsedMs} \le 600000$$
  Reject non-number or out-of-bound submissions.
* **Static Cold-Start Baseline Fixture:** When total finishers in Redis are $< 5$, `GET /api/daily` returns a static constant fixture `DEFAULT_SPEED_LEADERBOARD` (5 entries, times between $28400\text{ ms}$ and $64200\text{ ms}$) and community median ($42000\text{ ms}$) to ensure immediate social proof for solo judges without dynamic generation overhead.
* **Scorecard Comment Formatting:** Formatted in `commentShareService.ts` according to the exact template:
  ```ts
  const timeStr = `${(payload.elapsedMs / 1000).toFixed(1)}s`;
  const swiftBadge = payload.swiftClear ? ' | ⚡ Swift Clear' : '';
  const percentileStr = payload.percentile ? ` | 🏆 Top ${payload.percentile}%` : '';

  return [
    `BANKSHOT #${payload.dayIndex} — 3/3 Cleared! 🎯`,
    `🟦 Stage 1: ${formatShots(s1)} (${formatBounces(b1)})`,
    `🟧 Stage 2: ${formatShots(s2)} (${formatBounces(b2)})`,
    `🟪 Stage 3: ${formatShots(s3)} (${formatBounces(b3)})`,
    `⏱️ ${timeStr} | ⚡ ${payload.totalShots} Shots${pureAimSuffix}${swiftBadge}${percentileStr} | 🔥 ${streakLabel}`,
  ].join('\n');
  ```

---

## Alternatives Considered

### Alternative A: Discrete Piecewise Linear Gain Tiers
* **Pros:** Simple arithmetic; no cubic smoothstep polynomial evaluation.
* **Cons:** Discontinuous first derivative causes noticeable jerks in pointer sensitivity at $0.12\text{ px/ms}$ and $0.85\text{ px/ms}$ velocity boundaries.
* **Technical Trade-off:** The continuous $C^1$ cubic smoothstep curve was chosen because it guarantees smooth sensitivity transitions without threshold hitching at negligible computational cost.

### Alternative B: Raw Pointer Delta Tracking Without Liftoff Ring Buffer
* **Pros:** Purely stateless event handling; zero memory allocation.
* **Cons:** On capacitive touchscreens, thumb peeling during release produces a $2\text{--}6\text{ px}$ terminal displacement, shifting the shot $1^\circ\text{--}3^\circ$ off the aimed preview trajectory.
* **Technical Trade-off:** A 45ms rolling time-window pre-liftoff clamp was selected because it reliably rejects release slip artifacts while maintaining 100% parity between preview and fired trajectory.

### Alternative C: Stacking 1-Euro Adaptive Filter with Smoothstep Curve
* **Pros:** Provides continuous frequency-based jitter attenuation.
* **Cons:** Introduces phase lag, group delay, and sample-rate sensitivity across variable 60Hz/120Hz display refresh rates.
* **Technical Trade-off:** Pruned the 1-Euro filter in favor of the $C^1$ velocity curve paired with the 45ms rolling window clamp, providing deterministic, lag-free responsiveness.

### Alternative D: Fixed Per-Frame Animation Decay (`*= 0.92`)
* **Pros:** Minimal arithmetic changes; standard 60Hz behavior.
* **Cons:** Motion decays twice as fast on 120Hz displays, causing screen shake and particle bursts to appear prematurely clipped.
* **Technical Trade-off:** Exponential time-scaled decay ($y = \text{target} + (\text{current} - \text{target}) \cdot e^{-k \Delta t}$) was selected to ensure uniform visual decay across all display refresh rates.

### Alternative E: Dynamic In-Memory Synthesis vs Static Fallback Fixture
* **Pros:** Dynamically generates randomized player names and times.
* **Cons:** Allocates and sorts 35 mock objects on every `GET /api/daily` invocation, adding unnecessary CPU and memory overhead in serverless instances.
* **Technical Trade-off:** A static constant 5-player fallback fixture (`DEFAULT_SPEED_LEADERBOARD`) with realistic times ($28400\text{ ms}$–$64200\text{ ms}$) was chosen for zero-overhead, deterministic cold-start presentation.

### Alternative F: Cryptographic Nonces and Server-Side Trajectory Physics for Anti-Cheat
* **Pros:** Full verification of ball trajectories on the server.
* **Cons:** Significant serverless compute overhead, high latency, and excessive complexity for a lightweight Reddit social puzzle.
* **Technical Trade-off:** Lean bounded sanity validation ($3000 \le \text{elapsedMs} \le 600000$) paired with personal-best protection (`ZADD ... LT`) strikes the appropriate balance between data integrity and serverless simplicity.

---

## Non-Functional Requirements

### 1. Security & Platform Invariants
* **Devvit Web CSP Compliance:** Zero external network calls, external fonts, or CDNs. Pure Canvas 2D and Web Audio oscillators only.
* **No Client Storage:** Zero reliance on `localStorage` or `sessionStorage` (iframe isolation wipe protection). All player streaks, scores, and leaderboards reside exclusively in Devvit Redis.
* **Lean Serverless Validation:** Server validation strictly bounds incoming payloads ($3000 \le \text{elapsedMs} \le 600000$) without physical trajectory simulation overhead.
* **Zero Non-`const` Type Assertions:** Strict TypeScript typing without `as` type assertions (only `as const` is permitted).

### 2. Performance & Display Timing
* **120Hz Fluidity:** Canvas updates and physics time integration remain decoupled, ensuring smooth visual interpolation at 60Hz, 90Hz, 120Hz, and 144Hz.
* **Sub-Millisecond Physics:** Analytic Time-of-Impact (TOI) collision evaluation executes in under $0.5\text{ ms}$ per step.
* **Zero-Allocation Hot Path:** Particle pools and ring buffers use fixed-size pre-allocated structures to prevent garbage collection pauses during aiming and flight.

### 3. Reliability & Rollout
* **Backward Compatibility:** All existing 21 authored stages remain 100% solvable with identical geometry.
* **Graceful Cold-Start Degradation:** Subreddits with zero submissions return static baseline fixtures (`DEFAULT_SPEED_LEADERBOARD`) without server errors.

---

## Detailed Implementation Plan

The implementation is partitioned into 5 sequential phases with explicit verification checkpoints.

### Phase 1: Shared Types & Level Par Configuration
* **Files:**
  * `src/shared/types.ts`:
    * Define `parTimeMs: number` on `DailyRun`.
    * Define `SpeedLeaderboardEntry = { username: string; elapsedMs: number; rank: number }`.
    * Define `SpeedStats = { topFastest: SpeedLeaderboardEntry[]; userRank?: number; totalFinishers: number; medianTimeMs: number; percentile?: number }`.
    * Add optional `speedStats?: SpeedStats` to `DailyRunResponse`.
    * Update `todayAttempt` in `DailyRunResponse`: `{ stageShots: [number, number, number]; totalShots: number; pureAim: boolean; elapsedMs: number; swiftClear: boolean } | null`.
    * Update `SubmitRunPayload`: `{ mode: 'daily' | 'practice'; stageShots: [number, number, number]; totalShots: number; pureAim: boolean; elapsedMs: number }`.
    * Update `SubmitRunResponse`: `{ success: boolean; streak: number; pureAim: boolean; swiftClear: boolean; speedStats?: SpeedStats; message?: string }`.
    * Update `ShareCommentPayload`: `{ dayIndex: number; stageShots: [number, number, number]; totalShots: number; pureAim: boolean; elapsedMs: number; swiftClear: boolean; percentile?: number; speedRank?: number; streak: number }`.
  * `src/shared/levels.ts`:
    * Add explicit `parTimeMs` constants across all 7 authored daily runs in `ALL_DAILY_RUNS`:
      * `d1: 42000`
      * `d2: 46000`
      * `d3: 38000`
      * `d4: 44000`
      * `d5: 40000`
      * `d6: 48000`
      * `d7: 52000`
* **Phase 1 Verification Checkpoint:** Run `npm run type-check`.

### Phase 2: Input Steering Math & Liftoff Clamp
* **Files:**
  * `src/client/input/aimSteering.ts`:
    * Implement $C^1$ cubic smoothstep velocity transfer function with parameters ($0.04^\circ/\text{px}$ touch, $0.12^\circ/\text{px}$ mouse, caps at $0.95^\circ/\text{px}$ / $0.85^\circ/\text{px}$).
    * Prune the 1-Euro filter.
    * Implement a 45ms rolling time-window pre-liftoff clamp buffer `{ angleDeg: number; timeMs: number; speedPxMs: number }`. On release, lock to the pre-slip angle from 45ms prior if terminal velocity spike is detected.
  * `src/client/input/__tests__/aimSteering.test.ts`:
    * Unit tests for $C^1$ continuity (no step jumps at $v_{\min}$ / $v_{\max}$).
    * Unit tests verifying monotonic non-decreasing gain across pointer types.
    * Unit tests verifying 45ms pre-liftoff clamp recovers pre-slip angle under simulated 4px release rolls.
* **Phase 2 Verification Checkpoint:** Run `npm run test -- aimSteering`.

### Phase 3: Server Redis Keys, Baseline Stats & API Routes
* **Files:**
  * `src/server/services/redisKeys.ts`:
    * Add `dailyTimes: (epochDay: number) => string` mapping to `daily:${epochDay}:times`.
    * Preserve existing Redis hash histogram for shots; omit speculative `dailyShots` sorted set.
  * `src/server/services/baselineStats.ts`:
    * Define static constant fixture `DEFAULT_SPEED_LEADERBOARD` with 5 static entries (times between $28400\text{ ms}$ and $64200\text{ ms}$) and static community median ($42000\text{ ms}$).
    * Export fallback retrieval function when total finishers in Redis are $< 5$.
  * `src/server/services/commentShareService.ts`:
    * Implement verbatim comment string formatting template using `elapsedMs`, `swiftClear`, `percentile`, and `speedRank`.
  * `src/server/routes/api.ts`:
    * In `POST /api/submit`: Validate `typeof elapsedMs === 'number'` and $3000 \le \text{elapsedMs} \le 600000$.
    * Use `redis.zAdd(REDIS_KEYS.dailyTimes(epochDay), { score: elapsedMs, member: username }, { lt: true })` for personal-best protection.
    * In `GET /api/daily`: Read sorted set entries, compute percentiles/rank, and fallback to `DEFAULT_SPEED_LEADERBOARD` if finishers $< 5$.
  * `src/server/__tests__/api.test.ts`:
    * Test submission validation (rejection of $elapsedMs < 3000$ or $> 600000$).
    * Test `ZADD ... LT` personal-best score retention.
    * Test static fallback presentation when completions $< 5$.
    * Test scorecard comment string output against snapshot template.
* **Phase 3 Verification Checkpoint:** Run `npm run test -- api`.

### Phase 4: Client Stopwatch, HUD & EndCard Leaderboard
* **Files:**
  * `src/client/game.tsx`:
    * Implement stopwatch state machine: starts on first aim gesture on Stage 1, pauses on `visibilitychange` (`hidden`) or blur or modal, freezes at $t_0$ via `onFinalTargetShatter`.
    * Wire `elapsedMs` and `swiftClear` (`elapsedMs <= currentRun.parTimeMs`) into `/api/submit` call.
  * `src/client/components/StageHeader.tsx`:
    * Update `StageHeaderProps` to include `elapsedMs: number`.
    * Render calm `tabular-nums` stopwatch (`00:41.8`) in the HUD.
  * `src/client/components/EndCard.tsx`:
    * Update `EndCardProps` to include `elapsedMs: number`, `swiftClear: boolean`, and `speedStats?: SpeedStats`.
    * Render completion time, par comparison, `⚡ Swift Clear` badge, Top 5 Fastest Clears table, user rank, and percentile.
  * `src/client/api/apiClient.ts`:
    * Verify passthrough of enriched `SubmitRunPayload` and response typing (no-op wrapper verification).
* **Phase 4 Verification Checkpoint:** Run `npm run type-check`.

### Phase 5: Canvas Particle Engine, Ribbon Trail & Web Audio Synthesizer
* **Files:**
  * `src/client/components/ArenaCanvas.tsx`:
    * Scale canvas backing store with `Math.min(window.devicePixelRatio || 1, 2.5)` and apply `ctx.scale(dpr, dpr)`.
    * Convert animations to time-scaled exponential decay ($y = \text{target} + (\text{current} - \text{target}) \cdot e^{-k \Delta t}$).
    * Implement portal-safe tapered ribbon trail with break at portal transitions.
    * Forward-animating dotted laser with pulsing reticle dot and 0.1° aim angle readout pill.
    * Implement directional shard bursts, shockwave rings, combo multiplier badges (`2x`, `3x`, `4x`).
    * Implement $35\text{ ms}$ hit-stop + $250\text{ ms}$ $0.35\times$ slow-mo finale on stage clear.
    * Provide immediate `onFinalTargetShatter(shatterTimestampMs)` callback so stopwatch freezes at $t_0$.
    * Consume `e.getCoalescedEvents?.() ?? [e]` on `pointermove`.
  * `src/client/audio/soundEffects.ts`:
    * Lazily resume `audioCtx` on first synchronous `pointerdown`.
    * Add ascending pentatonic combo frequencies `[523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66]` (Hz).
    * Add deflector FM ping (carrier $880\text{ Hz}$, mod $440\text{ Hz}$), dual-filter portal whoosh, and 4-voice polyphonic triad chord swell.
    * Wrap all sound triggers with global mute checks.
* **Phase 5 Verification Checkpoint:** Run `npm run type-check && npm run test:unit`.

---

## Verification Plan

### 1. Automated Unit & Integration Testing
* Run `npm run test:unit` covering:
  * Physics simulator and continuous TOI analytic collisions across all 21 levels (`src/shared/physics/__tests__/simulator.test.ts`).
  * $C^1$ cubic sensitivity curve, 45ms rolling time-window liftoff clamp stabilization (`src/client/input/__tests__/aimSteering.test.ts`).
  * Server validation ($3000 \le \text{elapsedMs} \le 600000$), Redis sorted set leaderboards, speed percentiles, static baseline fallback, and scorecard generation (`src/server/__tests__/api.test.ts`).

### 2. Static Analysis & Type Checking
* Run `npm run type-check` (`tsc --build` with zero errors).
* Run `npx eslint --max-warnings=0 'src/**/*.{ts,tsx}'`.
* Verify zero non-`const` `as` type assertions across the entire codebase (stripping comments, strings, and module namespace imports):
  ```bash
  node -e "
  const fs = require('fs');
  function check(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = d + '/' + e.name;
      if (e.isDirectory() && e.name !== 'node_modules' && e.name !== 'dist') check(p);
      else if (e.isFile() && (p.endsWith('.ts') || p.endsWith('.tsx'))) {
        let c = fs.readFileSync(p, 'utf8');
        c = c.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
        c = c.replace(/('([^'\\\\]|\\\\.)*'|\"([^\"\\\\]|\\\\.)*\"|\`([^`\\\\]|\\\\.)*\`)/g, '\"\"');
        c = c.replace(/import\s+\*\s+as\s+\w+/g, '');
        if (c.match(/\bas\b(?!\s+const\b)/g)) {
          console.error('Non-const as in ' + p);
          process.exit(1);
        }
      }
    }
  }
  check('src');
  console.log('PASS: Zero non-const assertions');
  "
  ```

### 3. Production Build Validation
* Run `npm run build` to confirm clean builds in `dist/client` and `dist/server`.

---

*Drafted with EGM*
