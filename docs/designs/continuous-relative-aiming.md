# Continuous Relative Touch Steering & Analytic Laser Preview (Bankshot)

* **Author:** SHEMMY01-web
* **Status:** Proposed
* **Date:** 2026-11-26

---

## Overview

This design replaces Bankshot's `1°`-quantized drag pointing and discrete `240Hz` collision stepper with continuous floating-point relative pointer steering, release-to-fire launch controls, and closed-form analytic TOI (time-of-impact) collision and sightline math. Removing the `AimControls` bottom bar (`-1° / +1°` step buttons and `FIRE` button) turns aiming and shooting into a single slide-and-release interaction and reclaims `62px` of layout height for the `360 × 520` logical portrait arena inside Reddit iframes.

## Problem Statement

1. **Quantized pointer angles and discrete physics substeps cause visible laser jumpiness:** Pointer aiming currently rounds angles with `Math.round()` to integers, while both `computeFirstBouncePreview` and `stepPhysicsSubstep` integrate collisions using a `240Hz` fixed spatial stepper (`~2.67` logical units per step at `640 units/s`). A `1°` snap shifts long ricochet endpoints by up to `~9` logical units, and discrete post-penetration pushbacks cause reflected rays to oscillate back and forth around polygon corners and deflector endcaps.
2. **Absolute touchdown snaps away from the resting sightline:** Computing an absolute `atan2` vector from the launcher `(180, 480)` on initial contact forces the aim ray to jump immediately toward wherever the pointer lands, requiring re-alignment on every shot.
3. **Two-step HUD (`AimControls`) consumes height and blocks release-to-fire:** Keeping `-1° / +1°` buttons alongside a dedicated `FIRE` button occupies `62px` of vertical viewport height and forces two separate pointer actions (step adjustments then tapping `FIRE`); lifting a finger off the canvas to press step buttons also conflicts with release-to-fire aiming.

## Goals & Non-Goals

### Goals

* Eliminate `1°` integer snapping by storing and clamping continuous floating-point aim angles across `[-170.0°, -10.0°]`.
* Eliminate discrete substep endpoint jitter by unifying both first-bounce preview rendering (`computeFirstBouncePreview`) and live ball physics (`advancePhysics`) on one shared closed-form analytic solver (`traceFirstImpact`).
* Implement non-snapping relative pointer steering from touchdown with release-to-fire launch, velocity-adaptive sensitivity curves segmented by `pointerType`, `>= 6 CSS px` slide-to-arm protection, a `250ms` lockout following automatic flight end, and a `y >= 500` bottom cancel strip that reverts to the pre-drag angle.
* Reclaim `62px` of bottom chrome height by deleting `AimControls` while providing updated desktop keyboard controls (`ArrowLeft` / `ArrowRight` / `A` / `D` with `0.25°` base steps, `0.1°` `Shift` micro-steps, `Space` / `Enter` fire, `R` / `Escape` flight reset) and viewport safe-area padding (`viewport-fit=cover`).

### Non-Goals

* Rendering bounce segments beyond the first impact plus its `110`-unit post-impact segment (bounces `2+` remain hidden to preserve puzzle difficulty).
* Modifying target, deflector, portal, or launcher obstacle positions in the existing 21 authored stages (only `solution.angleDeg` hint metadata updates where continuous TOI bounces diverge from legacy `240Hz` step penetrations).
* Adding pull-back slingshot tension physics or variable launch speeds (ball speed remains constant at `640 units/s`).
* Adding backend API endpoints, Redis schema changes, or new sound synthesizers.

## Critical User Journeys (CUJs)

In Bankshot, each **Daily Run** comprises three one-shot ricochet stages (Stage 1–Stage 3), counting `stageShots` toward the one-shot-per-stage **Pure Aim** milestone (`totalShots === 3`). During gameplay, stages transition across `IDLE` (resting launcher before first input on a stage), `AIMING` (active aim steering, displaying the translucent **ghost line** of `lastShotAngleDeg` after a miss/reset), `FLIGHT` (ball in motion), and `STAGE_CLEAR` (all targets destroyed: standard `1 -> 0`, armored `2 -> 1 -> 0`).

### CUJ 1: Precision Bank-Shot Micro-Adjustment

* **Given:** A player is in `IDLE` or `AIMING` with the previous shot's ghost line visible nearby.
* **When:** The player touches anywhere on the arena, slides toward the target at slow CSS-pixel speed (`<= 60 CSS px/s`), and releases outside the bottom cancel zone (`y < 500` logical units).
* **Then:** Initial touchdown causes zero aim jump, slow horizontal motion steers below `0.1°/CSS px`, the analytic laser preview updates continuously with zero `1°` snapping or bounce endpoint jitter, and lifting the pointer launches the ball along the final displayed sightline.

### CUJ 2: Stationary Tap & Intentional Abort Without Wasting a Shot

* **Given:** A player is on Stage 1 in `IDLE` or `AIMING` protecting a Pure Aim streak.
* **When:** The player either taps in place (`< 6 CSS px` net displacement from touchdown) OR drags into the bottom cancel zone (`y >= 500` logical units) and releases.
* **Then:** Firing does not trigger, `stageShots` does not increment, releasing unarmed (`< 6 CSS px`) or in `y >= 500` restores the pre-drag aim angle, and interrupting via `pointercancel`, `window` `blur`, or `document` `visibilitychange` aborts the stroke and clears active pointer capture without launching.

### CUJ 3: Rapid Mid-Flight Tap Reset & Post-Flight Re-Aim Safety

* **Given:** A launched ball is in `FLIGHT` after missing the critical ricochet line.
* **When:** The player taps the arena (or presses `R` / `Escape`) to trigger an immediate reset (`onReset`), OR the ball hits the bottom hazard floor (`y = 512` logical units, triggering automatic flight end `out_of_bounds` via `onShotMiss`).
* **Then:** Mid-flight tap resets immediately return to `AIMING` with tap audio and zero lockout on the next drag, whereas automatic flight end rejects `pointerdown` for `250ms` so an accidental tap just after shot expiry cannot start another launch.

## Proposed Architecture

```text
+-----------------------------------+      +------------------------------------+
| ArenaCanvas Pointer Events        |      | Window Keyboard Listener (game.tsx)|
| pointerdown/move/up/cancel +      |      | Arrow / A / D (+Shift), Space/Enter|
| blur / visibilitychange           |      | R / Escape (gated by focus & play) |
+-----------------+-----------------+      +------------------+-----------------+
                  |                                           |
                  v                                           v
+-----------------------------------+      +------------------------------------+
| Single-Pointer Guard & Steering   |      | Discrete Key Step & Action Dispatch|
| - activePointerIdRef + 250ms auto-|      | - 0.25 deg / 0.1 deg Shift steps   |
|   end guard (lastAutoFlightEndTsRef)|     | - onAimStart / onFire / onReset    |
| - net >= 6 CSS px arming          |      |                                    |
| - aimSteering (pointerType curve) |      |                                    |
+-----------------+-----------------+      +------------------+-----------------+
                  |                                           |
                  +--------------------+----------------------+
                                       |
                                       v (mutates without parent React re-render)
                        +-------------------------------+
                        | Shared aimAngleRef (game.tsx) |
                        | Clamped continuously [-170,-10]|
                        +--------------+----------------+
                                       |
             +-------------------------+-------------------------+
             | (rAF render loop)                                 | (launch commit: onFire)
             v                                                   v
+-----------------------------+                    +---------------------------------+
| computeFirstBouncePreview   |                    | GamePhaseState = 'FLIGHT'       |
| - Live ray + memoized ghost |                    | -> advancePhysics (rAF / headless)|
| - <= 3 cached (<= 6 miss)   |                    |    O(bounces) TOI event loop    |
|   traceFirstImpact calls    |                    +----------------+----------------+
+-----------------------------+                                     |
                                                                    v
                                                   +---------------------------------+
                                                   | Shared traceFirstImpact TOI     |
                                                   | Walls, Circles, Capsules, Portals|
                                                   +---------------------------------+
```

### 1. Shared Event-Driven Analytic TOI Physics

* **Unified Solver (`src/shared/physics/collision.ts`):** Export `TraceableTarget` (`Pick<Target, 'id' | 'pos' | 'radius' | 'shape'> & { alive?: boolean | undefined }`) and `RayImpactHit` so both `Target[]` (preview) and `SimTargetState[]` (simulation) run through one shared analytic ray query `traceFirstImpact(origin, dir, targets, deflectors, portals, portalActive)`.
* **Geometric Primitives & Starting-Inside Recovery:**
  * `intersectRayWalls`: Analytic `t >= 0` ray intersections against `x = BALL_RADIUS`, `x = ARENA_WIDTH - BALL_RADIUS`, `y = BALL_RADIUS` (`kind: 'wall'`), and bottom hazard `y = ARENA_HEIGHT - BALL_RADIUS` (`y = 512`, `kind: 'bounds_fail'`), including starting-past-boundary `dist = 0` recovery when moving outward past a perimeter limit (e.g., `origin.x <= BALL_RADIUS && dir.x < -1e-9` -> `dist = 0, normal = { x: 1, y: 0 }`, and symmetrically on right, top, and `bounds_fail` edges).
  * `intersectRayCircle`: Smallest non-negative root on the caller-supplied expanded `radius` (targets pass `target.radius + BALL_RADIUS`, portals pass `portal.radius + BALL_RADIUS`, capsules pass `radius`) without array sorting. If ray origin already overlaps (`c = lenSq(origin - center) - radius^2 <= 0`), compute `outwardNormal = len(sub(origin, center)) > 1e-9 ? norm(sub(origin, center)) : { x: -dir.x, y: -dir.y }` and report an immediate `dist = 0` impact iff `dot(dir, outwardNormal) < -1e-9`, otherwise return `null` to prevent tunneling past the exit root (`t2 > t1`) or self-recollision.
  * `intersectRayCapsule`: Symmetric two-sided capsule sweep (two radial endcap `intersectRayCircle(origin, dir, endpoint, radius)` checks plus signed parallel edge planes offset by `±radius`) shared for zero-thickness deflectors and polygon target edges (`getTargetVertices`) with `radius = BALL_RADIUS`. When origin lies inside the straight capsule body (with segment length `segLen`, left normal `nLeft`, along-segment projection `0 <= s <= segLen`, and perpendicular offset `|sideDist| <= radius`), select only the near-side outward normal (`sideDist >= 0 ? nLeft : -nLeft`), report `dist = 0` iff `dot(dir, outwardNormal) < -1e-9`, and otherwise return `null` (skipping the opposite plane and internal endcaps); guard offset planes to exterior approach (`sideDist >= radius` / `sideDist <= -radius`) so rays exiting an endcap cannot re-hit an internal plane. Delegate to `intersectRayCircle(origin, dir, p1, radius)` if segment `lenSq <= 1e-9`.
  * Deterministic tie-breaking & `contactPoint` semantics: Select smallest `dist >= 0` using `bounds_fail` -> `wall` -> `target` -> `deflector` -> `portal` priority on equal distances within `1e-9`. Map `contactPoint` per kind (`wall` / `bounds_fail` -> `point`, `deflector` -> `point - normal * BALL_RADIUS`, `target` -> `target.pos`, `portal` -> `entry.pos`). Skip targets with `target.alive === false` and portals lacking a matched `pairId` partner (`resolveMatchingPortal`). Delete superseded discrete overlap detectors (`SegmentHit`, `intersectCircleSegment`, `intersectCircleDeflector`, `intersectCircleTarget`, `findMatchedPortal`).
* **Portal Transfer & Preview Parity (`src/shared/physics/preview.ts`):**
  * Upon hitting any solid or active portal (`impact1 !== null && impact1.kind !== 'bounds_fail'`), Segment 1 ends at `[LAUNCHER_POS, impact1.point]`, setting `firstImpact = impact1.point` and `hitPortal = impact1.kind === 'portal'`.
  * After an active portal hit, Segment 2 spawns at `exit.pos + norm(exit.exitDir) * (exit.radius + BALL_RADIUS + 2)` (normalizing `exitDir` for non-unit vectors such as stage `d7-s3`) and traces up to `PORTAL_COOLDOWN_SEC * BALL_SPEED` (`38.4` logical units) with `portalActive = false`, truncating on any hit (`wall`, `deflector`, `target`, `bounds_fail`). If unobstructed at `38.4` units, continue tracing the remaining `71.6` units (`PREVIEW_POST_BOUNCE_LEN - 38.4`) with `portalActive = true`, truncating at any hit or second portal (`<= 3` `traceFirstImpact` calls per preview; `<= 3` on cached render frames and up to `6` on a single uncached post-miss frame if both live and ghost hit portals).
  * If `impact1 === null`, extend Segment 1 along launch direction `dir1` to `LAUNCHER_POS + dir1 * tMin` at the enclosing arena perimeter `[BALL_RADIUS, ARENA_WIDTH - BALL_RADIUS] x [BALL_RADIUS, ARENA_HEIGHT - BALL_RADIUS]`; if `impact1.kind === 'bounds_fail'`, terminate Segment 1 at `impact1.point` with `firstImpact = impact1.point` and omit Segment 2.
* **Event-Driven Simulation Loop (`src/shared/physics/simulator.ts`):**
  * Replace fixed `240Hz` spatial slicing (`FIXED_DT` substep accumulator) with event-driven `advancePhysics(state, level, dt)`, consuming `Math.max(0, dt) * BALL_SPEED` directly across analytic TOI impacts in `O(bounces)` per frame (`MAX_IMPACTS_PER_STEP = 32`).
  * Advance `state.timeSec` and decrement `state.portalCooldown` proportionally (`traveledDist / BALL_SPEED`, snapping `portalCooldown < 1e-9` to `0`) before handling impacts or unobstructed motion; whenever `state.portalCooldown > 0`, cap segment travel at `state.portalCooldown * BALL_SPEED` with `portalActive = false` so cooldown expiry occurs at `38.4` units, and evaluate `!state.ended && state.timeSec >= MAX_FLIGHT_SEC` post-loop (`timeout`).
  * Per-impact behavior:
    * `'bounds_fail'`: stop at `hit.point`, emit `bounds_fail` `HitEvent`, push `hit.point` to `state.trajectory`, and set `endReason = 'out_of_bounds'` without reflecting or incrementing `state.bounces`.
    * `'portal'`: teleport to `exitPos = exit.pos + norm(exit.exitDir) * (exit.radius + BALL_RADIUS + 2)`, emit `HitEvent` (`pos: hit.contactPoint`, `portalExitPos: exit.pos`), push `[hit.point, exitPos]` to `state.trajectory`, and start `PORTAL_COOLDOWN_SEC` without incrementing `state.bounces`.
    * Solid (`wall`, `deflector`, `target`): reflect velocity, advance escape (`1e-4`, or `1e-3` when `hit.dist < 1e-5`), push `hit.point` to `state.trajectory`, increment `state.bounces`, decrement target `hp`, emit `HitEvent`, and evaluate `cleared` -> `max_bounces` -> `timeout` immediately per impact.

### 2. Single-Owner Continuous Relative Steering Architecture

* **Single Source of Truth (`aimAngleRef`):** `src/client/game.tsx` owns one mutable `aimAngleRef` (`RefObject<number>`, initialized to `-90`) shared by both pointer input inside `ArenaCanvas` and desktop keyboard shortcuts inside `game.tsx`, removing React `aimAngleDeg` re-render churn on drag and preventing pointer-to-keyboard divergence, `ResizeObserver` overwrites, or stale Archive replays. A one-shot `onAimStart()` callback transitions `IDLE -> AIMING` and dismisses Stage 1 onboarding hints (`!hasInteracted`) once touch drag arms (`>= 6 CSS px`) or on keyboard nudge.
* **Pointer Lifecycle & Multi-Touch Safety:** `ArenaCanvas` binds `activePointerIdRef` via `setPointerCapture`, ignores secondary contacts (`activePointerIdRef.current !== null`), separates `onPointerCancel` from `onPointerUp`, and cleans up captured pointers only when active on `window` `blur` / `document` `visibilitychange` (`visibilityState === 'hidden'`). `pointerdown` events occurring within `250ms` of an **automatic flight end** (`lastAutoFlightEndTsRef`, initialized to `-Infinity` and cleared on `FLIGHT` entry) are rejected outright before capture or steering, leaving manual `onReset()` taps unblocked.
* **Modality-Segmented Steering Curves (`src/client/input/aimSteering.ts`):** Compute incremental horizontal delta from CSS pixels (`dxCssPx`) using `dt = Math.max(0.008, dtSec)`:
  * `touch` / `pen` (and fallback for other pointer types): `speed = Math.abs(dxCssPx) / dt`, ramping gain linearly from `0.08°/CSS px` (`<= 60 CSS px/s`) up to `0.95°/CSS px` (`>= 420 CSS px/s`) so micro-adjustments stay sub-degree while a single half-screen sweep (`~170 CSS px` at `>= 420 CSS px/s`) spans the full `160°` arc `[-170°, -10°]`.
  * `mouse`: linear ramp from `0.35°/CSS px` (`<= 80 CSS px/s`) to `0.85°/CSS px` (`>= 450 CSS px/s`).
  * Clamping boundary reversals update immediately (`clampAngleDeg`) with zero dead-zone lag.
* **Net-Displacement Arming & Revert-on-Cancel:** Track `dragStartAngle` and touchdown CSS anchor `(startX, startY)`. Arm once net displacement `Math.hypot(x - startX, y - startY) >= 6` CSS px (triggering `onAimStart()` if still `IDLE`). Convert pointer `clientY` to logical arena coordinate `ly`. On `pointerup`, if armed and `ly < 500`, commit `onFire(aimAngleRef.current)`; if released unarmed (`< 6 CSS px`) or inside the cancel zone (`ly >= 500`), restore `aimAngleRef.current = dragStartAngle` and do not call `onFire`.

### 3. Reclaimed Viewport Height, In-Canvas Micro-HUD & Keyboard Input

* **Removed Bottom Bar & Safe-Area Viewport:** Delete `AimControls.tsx` (reclaiming `62px` of fixed vertical height), add `viewport-fit=cover` to `src/client/game.html`, and pad the play screen bottom with `env(safe-area-inset-bottom)` in `game.tsx`. Add `aria-label` and `tabIndex={0}` to `<canvas>` for keyboard focusability.
* **In-Canvas Micro-HUD:** Render an `11px` bold pill (`4px × 2px` padding) centered at `(180, 446)` (clear above the launcher ring `y = 466..494` and bottom cancel strip `y = 500..520`) displaying signed deflection from straight-up (`aimAngleRef.current + 90`, e.g., `+12.4°`, formatting `|v| < 0.05` as `0.0°` without `-0.0°`) while dragging or for `900ms` after keyboard nudging. Show a translucent `"RELEASE TO CANCEL"` pill overlay inside `y = 500..520` while hovering in the cancel zone, and wrap Stage 1's animated onboarding hint onto two `10px` lines (`"SLIDE TO AIM"` / `"RELEASE TO FIRE"`) at `(180 + oscX, 340)` so peak `±48` horizontal oscillation never clips at `x = 0` or `360`.
* **Inline Keyboard Shortcuts (`src/client/game.tsx`):** Attach one `window` `'keydown'` listener handling directional nudges (`ArrowLeft`/`a`/`A` and `ArrowRight`/`d`/`D` stepping `0.25°`, `0.1°` with `Shift`, using native `e.repeat` and gated strictly to `IDLE`/`AIMING`), one-shot launch (`Space`/`Enter` ignoring `e.repeat`, gated to `IDLE`/`AIMING`), and one-shot flight reset (`r`/`R`/`Escape` ignoring `e.repeat`, gated to `FLIGHT`). Guard all handlers on `screen === 'play'`, `!isArchiveOpen`, `!isPointerActive`, no OS modifier keys (`metaKey`/`ctrlKey`/`altKey`), and focus outside interactive controls (`BUTTON`, `INPUT`, `TEXTAREA`, `SELECT`, `A`, `[role="button"]`).

## Risks & Limits

* **Shared-Vertex / Acute Wedge Pinches (`d2-s2`, `d6-s2`):** Advancing `normal * 1e-4` on one edge near a shared vertex or polygon corner can place the ball inside an adjacent capsule (`c <= 0`). Mitigated by (a) starting-inside inward-normal recovery (`dist = 0` bounce if `dot(dir, outwardNormal) < -1e-9`, else ignore), (b) `1e-3` escape advance on sub-`1e-5` impacts, and (c) `MAX_IMPACTS_PER_STEP = 32` hard cap to guarantee `rAF` loop termination.
* **Level Solution Parity Under Continuous TOI:** Eliminating discrete `2.67`-unit overstepping alters multi-bounce angles across tight bank shots. All 21 static stages were validated against continuous TOI physics: 15 pass unchanged and 6 stages (`d1-s2`, `d3-s3`, `d4-s3`, `d5-s1`, `d5-s2`, `d6-s3`) require updating `solution.angleDeg` metadata with zero obstacle geometry edits.
* **Reddit Iframe / iOS WebView Gesture Interference:** Bottom `y >= 500` cancellation sits near iOS home-bar swipe areas and Safari safe areas. Adding `viewport-fit=cover` in `game.html` + `env(safe-area-inset-bottom)` buffer lifts the canvas bottom edge off the hardware gesture bar.
* **Mobile Screen-Edge Bezel Trapping:** Starting a swipe near center on narrow `~360px` embeds gives `~180 CSS px` to either edge. Raising fast-swipe touch gain to `0.95°/CSS px` (`>= 420 CSS px/s`) enables full `160°` sweeps without needing a ratchet/clutch lift, while slow sliding (`<= 60 CSS px/s`) stays `0.08°/CSS px`.
* **Stationary `0°` Touch Re-Fire Constraint:** Requiring `>= 6 CSS px` net displacement prevents accidental stationary taps, meaning a touch player wishing to re-fire identically at `0°` ghost delta must slide out `>= 6 CSS px` and slide back before releasing (documented UX trade-off).
* **ESLint React Compiler `react-hooks/refs` Compliance:** Accessing `.current` on shared refs (`aimAngleRef`, `isPointerActiveRef`, `keyboardBadgeUntilRef`) during React render triggers lint errors; all `.current` reads and writes remain strictly inside `useEffect`, DOM/pointer callbacks, and `rAF`.

## Alternatives Considered

### Alternative A: Unclamped Absolute Pointer Aiming (`atan2` From `(180, 480)`) Without `Math.round()`

* **Pros:** Zero gesture state machine; minimal delta from current `ArenaCanvas.tsx` pointer code (`Math.round()` removal only).
* **Cons:** Initial touchdown still snaps abruptly toward the tapped coordinate, and horizontal sensitivity increases inversely with `|p - launcher|` near the bottom half of the screen.
* **Reason for Rejection:** Preserves initial touchdown jumpiness, conflicting with non-snapping drag-from-resting steering and release-to-fire precision.

### Alternative B: Pull-Back Slingshot Drag Mechanics

* **Pros:** Suited to golf/angry-birds style variable-power launching; pulls opposite the launch ray.
* **Cons:** With the launcher at `(180, 480)` inside a `360 × 520` portrait arena, only `40` logical units (`y = 480..520`) exist below the launcher before hitting the bottom viewport edge, forcing downward clamping within 40 units and pulling opposite to direct horizontal bank-shot steering.
* **Reason for Rejection:** Insufficient `40`-unit clearance below `y = 480` and inverted directional mapping for horizontal ricochet steering.

### Alternative C: Partial Analytic Preview Only, or Retaining Shared `240Hz` Fixed Substep Physics

* **Pros:** Keeping shared `240Hz` (or refined `480Hz`) fixed substepping in both `preview.ts` and `simulator.ts` requires zero updates to the 6 divergent `solution.angleDeg` entries; upgrading only `preview.ts` to analytic TOI while keeping `simulator.ts` at `240Hz` isolates simulation changes.
* **Cons:** Retaining `240Hz` spatial stepping in `preview.ts` leaves discrete `~2.67`-unit overshoot endpoint jitter on polygon vertices and deflector endcaps; mixing analytic `preview.ts` with discrete `240Hz` `simulator.ts` breaks preview-vs-flight alignment on grazing circles and deflector caps (`2.67`-unit penetrations).
* **Reason for Rejection:** Only full event-driven continuous TOI across both modules eliminates endpoint jitter while preserving `< 1e-4` logical units preview-to-flight collision parity, and updating 6 metadata `solution.angleDeg` values leaves all 21 stage layouts intact.

### Alternative D: Immediate Tap-to-Fire (`< 6 CSS px` Touches Fire Resting Angle)

* **Pros:** Allows instant one-tap re-firing at `0°` delta without dragging `>= 6 CSS px` out and back.
* **Cons:** Any stray screen tap while gripping a mobile device, resetting late after automatic flight end (`> 250ms`), or checking an angle misfires and consumes Pure Aim in a one-shot puzzle.
* **Reason for Rejection:** Protecting one-shot Pure Aim attempts outweighs stationary tap convenience, so requiring `>= 6 CSS px` net displacement prevents stationary `< 6 CSS px` touch misfires while keeping deliberate `y >= 500` drag cancellation.

## Non-Functional Requirements

* **Performance:** Analytic `traceFirstImpact` replaces up to `4,000` spatial stepper loop iterations per render frame with `<= 3` closed-form sweeps per preview (`<= 3` total calls per cached render frame, or up to `6` on an uncached post-miss frame when both live and ghost trajectories hit portals). Both `computeFirstBouncePreview` and `advancePhysics` run with zero spatial substep loops, keeping static ghost previews memoized by `(level.id, lastShotAngleDeg)` inside `rAF`, and headless simulation sustains `< 15ms/level` average execution time across all 21 stages.
* **Correctness & Determinism:** All 21 authored stages in `src/shared/levels.ts` must clear in `<= maxBounces` bounces at their pre-validated `solution.angleDeg` under continuous TOI physics (verified via `simulator.test.ts` Test 6), and preview-to-flight collision parity must align within `< 1e-4` logical units (verified via `0.1°` differential sweep tests comparing `computeFirstBouncePreview(...).firstImpact` against `simulateShot().trajectory[1]`).

---

## Detailed Implementation Plan

Changes must satisfy repository TypeScript constraints: `type` aliases only (zero `interface`), named exports only, zero non-`const` type casts (`as` or `<T>` assertions; `as const` permitted), `strict: true`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, and React Compiler `react-hooks/refs` rules (read/write `.current` only inside `useEffect`, event callbacks, and `rAF`).

### Phase 1: Event-Driven Analytic TOI Physics Core, Pre-Validated Levels & Differential Tests

1. **`src/shared/types.ts`** (`[Modify]`)
   Add optional `portalExitPos?: Vec2 | undefined` to `HitEvent` so `ArenaCanvas` renders exit portal ripples at the exact portal exit center (`exit.pos`) even when `advancePhysics` continues traveling during the same frame.

2. **`src/shared/physics/vec2.ts`** (`[Modify]`)
   Export `clampAngleDeg(angleDeg: number): number` (`Number.isFinite(angleDeg) ? Math.max(-170, Math.min(-10, angleDeg)) : -90`) preserving fractional angles. Update `clampLauncherAngleDeg` to remove `Math.round()` and delegate to `clampAngleDeg(unwrapped)` so existing continuity tests stay compatible.

3. **`src/shared/physics/collision.ts`** (`[Modify]`)
   Define internal `resolveMatchingPortal(entry: Portal, portals: Portal[]): Portal | null`, and export `TraceableTarget` (`Pick<Target, 'id' | 'pos' | 'radius' | 'shape'> & { alive?: boolean | undefined }`), `RayImpactHit` (`dist: number`, `point: Vec2`, `contactPoint: Vec2`, `normal: Vec2`, `kind: HitEvent['kind']`, `targetId?: string | undefined`, `deflectorId?: string | undefined`, `portalMatch?: { entry: Portal; exit: Portal } | undefined`), plus the following ray solvers (for unit `dir`):
   * `intersectRayWalls(origin: Vec2, dir: Vec2): RayImpactHit | null`: Analytic intersections against left/top/right walls and bottom `bounds_fail` hazard `y = 512`, plus `dist = 0` recovery if `origin` sits on or outside an edge while moving further outward (e.g., `origin.x <= BALL_RADIUS && dir.x < -1e-9`).
   * `intersectRayCircle(origin: Vec2, dir: Vec2, center: Vec2, radius: number): { dist: number; point: Vec2; normal: Vec2 } | null`: Operates directly on the caller-supplied expanded `radius`; compute `c = lenSq(sub(origin, center)) - radius * radius`, and when `c <= 0`, set `outwardNormal = len(sub(origin, center)) > 1e-9 ? norm(sub(origin, center)) : { x: -dir.x, y: -dir.y }` and return `dist = 0, point = origin, normal = outwardNormal` iff `dot(dir, outwardNormal) < -1e-9` (else `null`).
   * `intersectRayCapsule(origin: Vec2, dir: Vec2, p1: Vec2, p2: Vec2, radius: number): { dist: number; point: Vec2; normal: Vec2 } | null`:
     * *Degenerate Guard & Local Frame:* Compute `seg = sub(p2, p1)` and `segLen = len(seg)`, delegating to `intersectRayCircle(origin, dir, p1, radius)` when `lenSq(seg) <= 1e-9`. Otherwise define unit axis `u = scale(seg, 1 / segLen)`, left normal `nLeft = { x: -u.y, y: u.x }`, `rel = sub(origin, p1)`, `s = dot(rel, u)`, `sideDist = dot(rel, nLeft)`, and `dirN = dot(dir, nLeft)`.
     * *Inside-Body Recovery:* When `0 <= s <= segLen && Math.abs(sideDist) <= radius`, set `outwardNormal = sideDist >= 0 ? nLeft : { x: -nLeft.x, y: -nLeft.y }` and return `dist = 0, point = origin, normal = outwardNormal` iff `dot(dir, outwardNormal) < -1e-9`, else `null` (skipping the opposite plane and internal endcaps).
     * *Exterior Planes & Endcaps:* Otherwise return the nearest valid (`dist >= 0`) hit across exterior-side `±radius` offset planes (`sideDist >= radius && dirN < -1e-9` for `+nLeft`, `sideDist <= -radius && dirN > 1e-9` for `-nLeft`, where `hitPoint = add(origin, scale(dir, dist))` has projection `sHit = dot(sub(hitPoint, p1), u)` within `0 <= sHit <= segLen`) and endcaps `intersectRayCircle(origin, dir, p1, radius)` and `intersectRayCircle(origin, dir, p2, radius)`.
   * `traceFirstImpact(origin: Vec2, dir: Vec2, targets: TraceableTarget[], deflectors: Deflector[], portals: Portal[], portalActive: boolean): RayImpactHit | null`: Skip targets where `target.alive === false`; pass `target.radius + BALL_RADIUS` (circle targets), `BALL_RADIUS` (`intersectRayCapsule` for polygon target edges via `getTargetVertices` and deflectors), and `portal.radius + BALL_RADIUS` (paired portals via `resolveMatchingPortal` when `portalActive`). Break ties within `1e-9` using `bounds_fail` -> `wall` -> `target` -> `deflector` -> `portal` and map `contactPoint` per kind (`wall`/`bounds_fail` -> `point`, `deflector` -> `point - normal * BALL_RADIUS`, `target` -> `target.pos`, `portal` -> `entry.pos`). Remove superseded discrete helpers (`SegmentHit`, `intersectCircleSegment`, `intersectCircleDeflector`, `intersectCircleTarget`, `findMatchedPortal`).

4. **`src/shared/physics/simulator.ts`** (`[Modify]`)
   Implement event-driven `advancePhysics(state: SimState, level: Level, dt: number): HitEvent[]` consuming `dRemaining = Math.max(0, dt) * BALL_SPEED` directly across `traceFirstImpact` hits (`MAX_IMPACTS_PER_STEP = 32`, `let impacts = 0`) while retaining `stepPhysicsSubstep` as a one-line delegating wrapper to `advancePhysics` until Phase 3 removes it:
   * **Per-Segment Setup & Clocks:** While `dRemaining > 1e-9 && !state.ended && impacts < MAX_IMPACTS_PER_STEP`, set `maxSegDist = state.portalCooldown > 0 ? Math.min(dRemaining, state.portalCooldown * BALL_SPEED) : dRemaining` and `portalActive = state.portalCooldown <= 0`, trace `hit = traceFirstImpact(state.pos, norm(state.vel), state.targets, level.deflectors, level.portals, portalActive)`, and set `traveledDist = hit !== null && hit.dist <= maxSegDist ? hit.dist : maxSegDist`. Before emitting events or branching, advance `state.timeSec += traveledDist / BALL_SPEED`, decrement `state.portalCooldown = state.portalCooldown > 0 ? Math.max(0, state.portalCooldown - traveledDist / BALL_SPEED) : 0` (snapping `< 1e-9` to `0`), and subtract `dRemaining -= traveledDist`.
   * **Impact Branches (`hit !== null && hit.dist <= maxSegDist`, incrementing `impacts += 1`):**
     * `'bounds_fail'`: Set `state.pos = hit.point`, emit `{ timeSec: state.timeSec, kind: 'bounds_fail', pos: hit.contactPoint }`, push `hit.point` to `state.trajectory`, set `state.ended = true; state.endReason = 'out_of_bounds'`, and break without reflecting or incrementing `state.bounces`.
     * `'portal'`: Compute `exitNormal = norm(exit.exitDir)` and `exitPos = add(exit.pos, scale(exitNormal, exit.radius + BALL_RADIUS + 2))`, emit `{ timeSec: state.timeSec, kind: 'portal', pos: hit.contactPoint, portalExitPos: exit.pos }`, push `hit.point` and `exitPos` to `state.trajectory`, teleport `state.pos = exitPos`, `state.vel = scale(exitNormal, BALL_SPEED)`, and set `state.portalCooldown = PORTAL_COOLDOWN_SEC` without incrementing `state.bounces`.
     * Solid (`'wall' | 'deflector' | 'target'`): Advance `state.pos = add(hit.point, scale(hit.normal, hit.dist < 1e-5 ? 1e-3 : 1e-4))`, push `hit.point` to `state.trajectory`, increment `state.bounces += 1`, reflect `state.vel`, update `target.hp = target.hp === 2 ? 1 : 0` and `target.alive = target.hp > 0` on `'target'`, emit `HitEvent` using `hit.contactPoint`, and **immediately evaluate termination precedence inside the bounce loop** (`cleared` -> `max_bounces` -> `timeout`).
   * **Unobstructed & Post-Loop Completion:** On unobstructed segments, advance `state.pos = add(state.pos, scale(norm(state.vel), traveledDist))`. After the loop exits, evaluate `if (!state.ended && state.timeSec >= MAX_FLIGHT_SEC)` (setting `state.ended = true; state.endReason = 'timeout'` and pushing terminal `state.pos` to `state.trajectory`). Update `simulateShot` to call `advancePhysics(state, level, 1 / 60)` until `state.ended`.

5. **`src/shared/physics/preview.ts`** (`[Modify]`)
   Replace the `2000`-step `createSimState` loop with closed-form `traceFirstImpact` (`dir1 = norm(fromAngleDeg(shot.angleDeg))`, `impact1 = traceFirstImpact(LAUNCHER_POS, dir1, level.targets, level.deflectors, level.portals, level.portals.length > 0)`):
   * **No-Hit & Bounds-Fail:** If `impact1 === null`, compute `tMin` as the smallest positive ray distance from `LAUNCHER_POS` along `dir1` to the perimeter box `[BALL_RADIUS, ARENA_WIDTH - BALL_RADIUS] x [BALL_RADIUS, ARENA_HEIGHT - BALL_RADIUS]` and emit Segment 1 `[LAUNCHER_POS, add(LAUNCHER_POS, scale(dir1, tMin))]`. Otherwise set `firstImpact = impact1.point`, `hitPortal = impact1.kind === 'portal'`, Segment 1 `[LAUNCHER_POS, impact1.point]`, and return without Segment 2 when `impact1.kind === 'bounds_fail'`.
   * **Solid Bounce:** Reflect `dir2 = norm(reflect(dir1, impact1.normal))`, trace `impact2 = traceFirstImpact(add(impact1.point, scale(impact1.normal, 1e-4)), dir2, level.targets, level.deflectors, level.portals, true)`, and push Segment 2 `[impact1.point, impact2 !== null && dist(impact1.point, impact2.point) < PREVIEW_POST_BOUNCE_LEN ? impact2.point : add(impact1.point, scale(dir2, PREVIEW_POST_BOUNCE_LEN))]` so unobstructed segments match `PREVIEW_POST_BOUNCE_LEN` (`110` units, within `1e-6`).
   * **Portal Hit:** Compute `exitNormal = norm(exit.exitDir)`, `exitPos = add(exit.pos, scale(exitNormal, exit.radius + BALL_RADIUS + 2))`, and `cooldownDist = PORTAL_COOLDOWN_SEC * BALL_SPEED` (`38.4`). Trace cooldown sub-segment `h1 = traceFirstImpact(exitPos, exitNormal, level.targets, level.deflectors, level.portals, false)`: if `h1 !== null && h1.dist <= cooldownDist`, push `[exitPos, h1.point]`. Else set `mid = add(exitPos, scale(exitNormal, cooldownDist))` and trace `h2 = traceFirstImpact(mid, exitNormal, level.targets, level.deflectors, level.portals, true)`, pushing `[exitPos, h2 !== null && h2.dist <= PREVIEW_POST_BOUNCE_LEN - cooldownDist ? h2.point : add(exitPos, scale(exitNormal, PREVIEW_POST_BOUNCE_LEN))]`.

6. **`src/shared/levels.ts`** (`[Modify]`)
   Update `solution.angleDeg` on the 6 stages whose continuous TOI paths differ from legacy `240Hz` step penetrations (`d1-s2`: `-138`, `d3-s3`: `-157.5`, `d4-s3`: `-111.4`, `d5-s1`: `-84`, `d5-s2`: `-149`, `d6-s3`: `-155.3`), update the `// Author 7 static Daily Runs (21 levels). Solutions validated with integer angle margins.` comment to `// Author 7 static Daily Runs (21 levels). Solutions validated for continuous TOI.`, and leave all targets, deflectors, portals, and `maxBounces` untouched.

7. **`src/shared/physics/__tests__/simulator.test.ts`** (`[Modify]`)
   Retain existing wall, bounds, clamp, and solvability tests, tighten Test 3 post-bounce upper-bound check from `+ 6` to `<= PREVIEW_POST_BOUNCE_LEN + 1e-6` (and assert `Math.abs(seg2Len - PREVIEW_POST_BOUNCE_LEN) < 1e-6` when unobstructed), add `clampAngleDeg` fractional precision and `NaN` fallback unit tests, and add a `0.1°` differential sweep test across `[-170.0°, -10.0°]` on representative stages covering walls, circle/polygon targets, deflectors, and portals asserting `dist(preview.firstImpact, sim.trajectory[1]) < 1e-4`.

* **Phase 1 Verification Checkpoint:** `npm run test:unit && npm run type-check && npx eslint --max-warnings=0 'src/shared/**/*.ts'` plus running the Final Verification Plan TypeScript AST cast check with `src/shared` (`exit 0`, zero errors/warnings, 21/21 stages cleared, zero non-`const` casts).

### Phase 2: Client Steering Module, Client Tests, Canvas Micro-HUD, Keyboard Listener & Safe-Area Layout

8. **`src/client/input/aimSteering.ts`** (`[Create]`)
   Export `computeAdaptiveAngleDelta(dxCssPx: number, dtSec: number, pointerType: string): number`: return `0` when `!Number.isFinite(dxCssPx) || dxCssPx === 0`; compute `dt = Math.max(0.008, Number.isFinite(dtSec) ? dtSec : 0.016)` and `speed = Math.abs(dxCssPx) / dt`; ramp gain linearly for `touch`/`pen` (and unknown `pointerType` fallback) from `0.08°/CSS px` (`speed <= 60 CSS px/s`) to `0.95°/CSS px` (`speed >= 420 CSS px/s`), and for `mouse` from `0.35°/CSS px` (`speed <= 80 CSS px/s`) to `0.85°/CSS px` (`speed >= 450 CSS px/s`), returning `dxCssPx * gain`.

9. **`src/client/input/__tests__/aimSteering.test.ts`** (`[Create]`)
   Add unit tests using `node:test` and `node:assert/strict` verifying zero delta on `dxCssPx === 0` or non-finite inputs (`NaN`), sign preservation, small-`dt` clamping (`dt = 0.001` matches `0.008`; `dt = NaN` falls back to `0.016`), monotonic non-decreasing gain across `touch`/`pen`/`mouse` speeds, and unknown `pointerType` fallback.

10. **`tools/tsconfig.client.json`** (`[Modify]`)
    Set `"exclude": ["../src/client/**/__tests__/*", "../src/client/**/*.test.ts"]` (matching `tools/tsconfig.shared.json` and `tools/tsconfig.server.json`). Because `tools/tsconfig.*.json` excludes test files under `"types": []`, `tsc --build` does not type-check `*.test.ts`; `npm run test:unit` executes them via `tsx` at runtime only.

11. **`src/client/game.html`** (`[Modify]`)
    Add `viewport-fit=cover` to the viewport `<meta>` tag so `env(safe-area-inset-bottom)` resolves non-zero inset values on notched mobile WebViews.

12. **`src/client/components/ArenaCanvas.tsx`** (`[Modify]`)
    * **Props & Ref Synchronization:** Replace `aimAngleDeg`, `onAimChange`, and `onTapDuringFlight` with `aimAngleRef: React.RefObject<number>`, `isPointerActiveRef: React.RefObject<boolean>`, `keyboardBadgeUntilRef: React.RefObject<number>`, `onAimStart: () => void`, `onFire: (angleDeg: number) => void`, and `onReset: () => void`. Synchronize all props (including these ref objects and callbacks) into `latestRef` via `useEffect`, and read them via `latestRef.current` inside `useEffect(..., [])` (`rAF` loop and `window` `blur` / `document` `visibilitychange` listeners) so `eslint-plugin-react-hooks` (`react-hooks/exhaustive-deps`) passes with zero warnings. Add `firedAngleRef = useRef<number>(-90)` and initialize `lastAutoFlightEndTsRef = useRef<number>(-Infinity)`.
    * **Physics & Ghost Cache:**
      * *Effect Launch & Ref Updates:* Inside the `[level.id, gameState, shotId]` `useEffect`, when `gameState === 'FLIGHT'`, capture `firedAngleRef.current = aimAngleRef.current` and reset `lastAutoFlightEndTsRef.current = -Infinity` (so rapid keyboard re-fires never inherit an earlier auto-miss lockout on a subsequent manual reset). Pass `aimAngleRef.current` into both `createSimState(level, { angleDeg: aimAngleRef.current })` calls (`FLIGHT` and `IDLE`/`AIMING`, removing stale `aimAngleDeg` references).
      * *rAF Simulation Step:* Call `advancePhysics(sim, curLevel, rawDt)` once per frame inside `rAF` (removing `FIXED_DT`, `stepPhysicsSubstep`, and `accumulatorRef`). On automatic flight end (`sim.ended` miss), set `lastAutoFlightEndTsRef.current = performance.now()` and call `onShotMiss(sim.endReason, firedAngleRef.current)`.
      * *Ghost Cache & Portal Exit Ripple:* Memoize `ghostPreview` by `(curLevel.id, prevAngle)` (where `prevAngle = lastShotAngleDeg`), and spawn the `portalB` exit ripple at `evt.portalExitPos ?? sim.pos` (where `evt.portalExitPos` holds `exit.pos`).
    * **Pointer Capture & Gesture State:** Track `activePointerIdRef`, `lastClientPosRef`, `lastMoveTsRef`, `startClientPosRef`, `dragStartAngleRef`, `isArmedRef`, and `isCancelZoneRef`, using `performance.now()` cleanly for both `lastMoveTsRef` and `lastAutoFlightEndTsRef`.
      * *Guard Order (`handlePointerDown`):* Evaluate (1) `if (gameState === 'FLIGHT') { onReset(); return; }`, (2) `if (gameState !== 'IDLE' && gameState !== 'AIMING') return;`, (3) `if (e.pointerType === 'mouse' && e.button !== 0) return;`, (4) `if (activePointerIdRef.current !== null) return;`, (5) `if (performance.now() - lastAutoFlightEndTsRef.current < 250) return;` (reject outright before `setPointerCapture`).
      * *Touchdown Initialization:* On accepted `pointerdown`, capture `e.pointerId`, convert `e.clientY` to logical `ly`, and initialize `activePointerIdRef.current = e.pointerId`, `startClientPosRef.current = { x: e.clientX, y: e.clientY }`, `lastClientPosRef.current = { x: e.clientX, y: e.clientY }`, `lastMoveTsRef.current = performance.now()`, `isCancelZoneRef.current = ly >= 500`, `dragStartAngleRef.current = aimAngleRef.current`, `isArmedRef.current = false`, and `isPointerActiveRef.current = true`.
      * *Move Steering & Cancel Hover:* Apply `computeAdaptiveAngleDelta(dxCssPx, dtSec, e.pointerType)` + `clampAngleDeg`, arm `isArmedRef.current = true` once `Math.hypot(x - startX, y - startY) >= 6` CSS px (calling `onAimStart()` if still `IDLE`), and update `isCancelZoneRef.current = ly >= 500`.
      * *Release & Abort Branches:* On `pointerup`, if `isArmedRef.current && ly < 500`, invoke `onFire(aimAngleRef.current)`; otherwise (unarmed `< 6 CSS px` release or `ly >= 500` cancel release), restore `aimAngleRef.current = dragStartAngleRef.current` without calling `onFire`. Split `onPointerCancel` from `onPointerUp`, restoring `aimAngleRef.current = dragStartAngleRef.current` on `pointercancel` and during `window` `blur` / `document` `visibilitychange` when `document.visibilityState === 'hidden'` (iff `isPointerActiveRef.current === true`).
      * *Unified Exit Cleanup:* Across every exit path (`pointerup` fire, `pointerup` abort, `pointercancel`, `blur`, hidden `visibilitychange`), reset `activePointerIdRef.current = null`, `isPointerActiveRef.current = false`, `isArmedRef.current = false`, `isCancelZoneRef.current = false`, and call `releasePointerCapture` when `hasPointerCapture` is true.
    * **Micro-HUD & Accessibility:** Define `curState = latestRef.current.gameState` inside `rAF`.
      * *Deflection Pill:* Render an `11px` bold deflection pill (`4px × 2px` padding) centered at `(180, 446)` displaying signed deflection `v = aimAngleRef.current + 90` (e.g., `+12.4°`, formatting `|v| < 0.05` as `0.0°` without `-0.0°`) iff `(curState === 'IDLE' || curState === 'AIMING') && (isPointerActiveRef.current || now < keyboardBadgeUntilRef.current)`.
      * *Cancel Overlay:* Render `"RELEASE TO CANCEL"` pill overlay across `y = 500..520` iff `(curState === 'IDLE' || curState === 'AIMING') && isPointerActiveRef.current && isCancelZoneRef.current`.
      * *Onboarding Hint & Canvas Accessibility:* Wrap Stage 1's animated onboarding hint onto two `10px` lines (`"SLIDE TO AIM"` / `"RELEASE TO FIRE"`) at `(180 + oscX, 340)`; add `aria-label="Bankshot aiming and ricochet arena"` and `tabIndex={0}` on `<canvas>`.

13. **`src/client/game.tsx`** (`[Modify]`)
    * **State & Refs:** Hoist `aimAngleRef = useRef<number>(-90)`, `isPointerActiveRef = useRef<boolean>(false)`, and `keyboardBadgeUntilRef = useRef<number>(0)`; import `clampAngleDeg` from `'../shared/physics/index.js'`; remove React `aimAngleDeg` state, `<AimControls />` JSX, and the `AimControls` import prior to Phase 2 verification.
    * **Handlers & Lifecycle Resets:** Remove `handleAimChange` and `handleNudge`. Add `handleAimStart` (`setHasInteracted(true)`, `IDLE -> AIMING`), update `handleFire(finalAngleDeg: number)` (`aimAngleRef.current = clampAngleDeg(finalAngleDeg)`, `keyboardBadgeUntilRef.current = 0`, increment `stageShots[stageIndex]` (with `totalShots` derived) and `shotId`, transitioning to `'FLIGHT'`), update `handleInstantReset()` (reading `aimAngleRef.current` as `lastShotAngleDeg` and calling `playUiTap()`), and reset `aimAngleRef.current = -90` plus `keyboardBadgeUntilRef.current = 0` inside `launchSession` and `stageIndex < 2` stage-advance transitions. Wire `<ArenaCanvas />` with the new ref/callback props.
    * **Keyboard Listener (`useEffect`):** Attach one `window` `'keydown'` listener with deps `[screen, isArchiveOpen, gameState, handleAimStart, handleFire, handleInstantReset]`.
      * *Guards:* Ignore events unless `screen === 'play' && !isArchiveOpen && !isPointerActiveRef.current && !e.metaKey && !e.ctrlKey && !e.altKey`, and `document.activeElement` is not inside interactive elements (`BUTTON`, `INPUT`, `TEXTAREA`, `SELECT`, `A`, `[role="button"]`). Call `e.preventDefault()` on all matched active-state keys before any `e.repeat` early return.
      * *Key Bindings:* Handle `ArrowLeft`/`a`/`A` (`-step`) and `ArrowRight`/`d`/`D` (`+step`) when `gameState === 'IDLE' || gameState === 'AIMING'` (calling `handleAimStart()`, stepping `step = e.shiftKey ? 0.1 : 0.25` via `clampAngleDeg`, `e.repeat` supported, updating `keyboardBadgeUntilRef.current = performance.now() + 900`); handle `e.key === ' '` / `'Enter'` when `gameState === 'IDLE' || gameState === 'AIMING'` (`if (e.repeat) return;`, calling `handleFire(aimAngleRef.current)`); and handle `r`/`R`/`Escape` when `gameState === 'FLIGHT'` (`if (e.repeat) return;`, calling `handleInstantReset()`).
    * **Layout & Safe-Area Padding:** Replace the play screen outer wrapper's `p-2` class with `px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]`.

* **Phase 2 Verification Checkpoint:** `npm run test:unit && npm run type-check && npx eslint --max-warnings=0 'src/client/**/*.{ts,tsx}' && npm run build` plus running the Final Verification Plan TypeScript AST cast check with `src/client` (`exit 0`, zero errors/warnings, bundles built, zero non-`const` casts).

### Phase 3: Legacy Compatibility & UI Removal, Documentation & Full Verification

14. **`src/shared/physics/simulator.ts` & `src/shared/physics/collision.ts`** (`[Modify]`)
    Remove the transitional `stepPhysicsSubstep` wrapper from `simulator.ts` and the obsolete `FIXED_DT` constant from `collision.ts` now that no client or test module references them.

15. **`src/client/components/AimControls.tsx`** (`[Delete]`)
    Delete the legacy `-1° / +1°` step bar and `FIRE` button component.

16. **`README.md`** (`[Modify]`)
    Update the `Touch-First Precision` bullet under `## Gameplay Overview` to document continuous relative slide-to-aim, release-to-fire, logical `y >= 500` cancellation, and keyboard shortcuts, and update the `Pure TS Physics Core` bullet under `## Architecture & Commands` to document the event-driven analytic TOI collision engine (`traceFirstImpact` + `advancePhysics`).

### Final Verification Plan

* **Unit & Differential Physics Tests:** Run `npm run test:unit` verifying `clampAngleDeg` / `clampLauncherAngleDeg`, `computeAdaptiveAngleDelta` monotonicity and `NaN`/clamp guards (`aimSteering.test.ts`), `PREVIEW_POST_BOUNCE_LEN` post-bounce length (`<= PREVIEW_POST_BOUNCE_LEN + 1e-6`, `110` units within `1e-6` when unobstructed), `0.1°` differential sweep parity (`< 1e-4` units) between `computeFirstBouncePreview(...).firstImpact` and `simulateShot().trajectory[1]`, 21/21 static level solvability within the `< 15ms/level` NFR threshold, and existing server tests in `src/server/__tests__/api.test.ts`.
* **Type Checking & AST Cast Check:** Run `npm run type-check` (`tsc --build`, exit `0` across `src/shared`, `src/client`, and `src/server`), then run the TypeScript AST cast check (passing the target directory as the final CLI argument: `src` for full verification, `src/shared` in Phase 1, `src/client` in Phase 2), exiting `0` only when zero non-`const` `as` or `<T>` assertions exist:
  ```bash
  node --input-type=module -e "import fs from 'node:fs';import ts from 'typescript';const d=process.argv[1];let h=0;for(const f of fs.readdirSync(d,{recursive:true}).filter(p=>/\.tsx?$/.test(p))){const p=d+'/'+f,sf=ts.createSourceFile(p,fs.readFileSync(p,'utf8'),ts.ScriptTarget.Latest,true);(function w(n){if((ts.isAsExpression(n)&&n.type.getText(sf)!=='const')||ts.isTypeAssertionExpression(n)){console.error(p+':'+(sf.getLineAndCharacterOfPosition(n.getStart()).line+1));h++}ts.forEachChild(n,w)})(sf)}process.exit(h?1:0)" src
  ```
* **Strict Linting (Zero Warnings):** Run `npx eslint --max-warnings=0 'src/**/*.{ts,tsx}'` confirming exit `0` with zero errors and zero warnings across hooks/refs and Fast Refresh export rules.
* **Production Bundle Check:** Run `npm run build` (`vite build`) confirming exit `0` and emitted client and server production bundles inside `dist/`.
* **Manual Interactive Verification (`serve.cjs` + Chrome DevTools):**
  * **Zero-Movement Stationary Tap (`0 CSS px` / `< 6 CSS px` without slide):** Verify firing does not trigger (`stageShots` stays unchanged and no launch animation plays), slow (`<= 60 CSS px/s`) `< 6 CSS px` touch micro-movements keep transient preview excursion `< 0.5°`, and lifting resets the aim angle back to its pre-touch value.
  * **Slide-and-Release Aiming:** Verify zero initial jump on touchdown, sub-degree slow precision (`<= 60 CSS px/s`), full `[-170°, -10°]` reach in one half-screen swipe (`>= 420 CSS px/s`), micro-HUD pill readout at `(180, 446)` without overlapping launcher or cancel zone (and hidden during `FLIGHT`), continuous sub-`1°` analytic sightline updates without `1°` snapping or discrete bounce endpoint jumps, and ball launch along the displayed sightline on `pointerup`.
  * **Cancel Zone & Interruption:** Verify sliding into logical `y >= 500` shows `"RELEASE TO CANCEL"`, releasing restores the pre-drag angle without incrementing `stageShots`, and triggering `pointercancel`, `window` `blur`, or `document` `visibilitychange` (`visibilityState === 'hidden'`) calls `releasePointerCapture` (`hasPointerCapture` returns `false`), clears active pointer state (`isPointerActiveRef.current === false`), restores the pre-drag angle, and leaves subsequent pointer drags responsive.
  * **Post-Flight Guards:** Verify tapping mid-flight resets with `playUiTap()` and allows immediate subsequent drag (`< 250ms`), even after an earlier automatic flight end + rapid keyboard re-fire, whereas automatic flight end rejects `pointerdown` events within `250ms`.
  * **Desktop Keyboard & Archive Replay:** Verify `ArrowLeft`/`ArrowRight`/`A`/`D` (`0.25°` / `Shift 0.1°`, calling `onAimStart()` on `IDLE`, disabled in `FLIGHT`), `Space`/`Enter` fire (clearing micro-HUD pill immediately), `R`/`Escape` flight reset, modal focus/button guarding, Stage 1 onboarding hint dismissal (`!hasInteracted`), Archive stage replay aim reset, and zero vertical page scrolling at `375 × 600` (mobile viewport) and `720 × 560` (desktop viewport).
