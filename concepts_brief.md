# Snip & Unfold: Daily Kirigami Puzzle Game on Reddit Devvit Web

* **Author:** SHEMMY01-web
* **Date:** 2026-11-25

## Overview

"Snip & Unfold" is a daily bite-sized paper-craft (kirigami) puzzle game built for Reddit Devvit Web for the Game of the Day 2026 Hackathon. Players fold a digital origami square along constrained symmetry axes, draw a straight or curved scissor cut to slice away paper, and tap unfold to reveal their cutout against a daily target silhouette. The application runs inside Reddit's Interactive Post iframe across mobile (375×600) and desktop (720×560) viewports without vertical scrolling, external assets, or third-party graphic engines.

## Analysis

### Core Mechanical Contradictions & Solutions
1. **High Cut Precision vs. Mobile Finger Occlusion**:
   - *Conflict*: Drawing fine bezier curves on small capacitive screens causes thumbs to obscure handles and lines.
   - *Resolution*: An anchor-handle system featuring two 36px boundary-snapping endpoint handles, a single pullable midpoint bend handle, and magnetic angle snapping (0°, 45°, 90°) replaces raw freehand tracing. Cuts require an explicit confirmation tap on `Snip ✂️`.

2. **Continuous Curve Geometry vs. Discrete Integer Raster Grid ($256 \times 256$)**:
   - *Conflict*: Evaluating curved polynomial boundaries with floating-point math causes aliasing voids and 1-pixel seam gaps when mirrored across fold axes, artificially lowering accuracy scores.
   - *Resolution*: The canvas is represented as a $256 \times 256$ binary mask. Active paper regions are mirrored strictly via exact integer index transposition within active sub-squares. A 1px morphological dilation pass seals hairline seams prior to IoU calculation, and raw IoU $\ge 0.95$ smoothly scales to $100\%$.

3. **Multi-Piece Dissection vs. Retention Disambiguation**:
   - *Conflict*: Slicing through concave folded polygons produces three or more disconnected pieces, risking accidental destruction of the main sheet.
   - *Resolution*: A fast 4-way BFS flood-fill identifies all connected components after rasterizing a 2px cut barrier. The engine automatically retains the largest piece connected to an active fold crease, highlights discarded scraps in a translucent crosshatch, and allows a 1-tap override before snipping.

4. **Engine Portability vs. Platform Dependencies**:
   - *Conflict*: Using browser `OffscreenCanvas` or DOM canvas in core geometry breaks execution in Node.js test runners (Vitest/node:test) and serverless environments.
   - *Resolution*: The core kirigami engine is implemented in **pure TypeScript using `Uint8Array` byte arrays (256×256 = 65,536 bytes)** with zero DOM or canvas dependencies. This enables sub-millisecond unit tests in Node and instant client rendering. Anti-cheat is kept lightweight (recipes live cleanly in `src/shared/puzzles.ts` for direct Hint 1 & Hint 2 consumption).

5. **Touch Interception & Audio Restrictions**:
   - *Resolution*: Root and canvas containers apply `touch-action: none; overscroll-behavior: none; user-select: none;` with explicit `e.preventDefault()` on scissor handles. Web Audio `AudioContext` initializes and resumes lazily on the first user interaction gesture.

5. **Solo Hackathon Judge vs. Multi-User Community Features**:
   - *Conflict*: Organic community histogram distributions, blooper strips, and streak comparisons are empty on freshly deployed subreddits visited by single evaluators.
   - *Resolution*: When total player submissions on a post are $<5$, the API transparently serves a calibrated baseline histogram (~40 simulated crafters) and 3 humorous starter bloopers, while providing an open Craft Archive for unrestricted exploration of all 18+ puzzles.

## Goals vs. Non-Goals

* **In-Scope Goals:**
  - $256 \times 256$ offscreen canvas mask engine supporting vertical, horizontal, and active sub-region diagonal folds.
  - Straight line and quadratic bezier scissor cuts with 2-handle + midpoint drag controls.
  - BFS flood-fill component retention with crease-priority defaults and manual toggle.
  - Reverse-axis integer index unfold mirroring with 1px seam dilation and soft IoU scoring.
  - CSS 3D perspective flip-open reveal keyframes with Web Audio procedural sound synthesis (folds, snips, chimes).
  - 10-second interactive Diamond warm-up for zero-text-wall onboarding.
  - 18 canonical daily puzzles (Simple, Medium, Tricky) + 5 Practice Pack puzzles.
  - Devvit serverless API (`/api/daily`, `/api/submit`, `/api/share-comment`, `/api/warmup-complete`) with Redis persistence.
  - Pre-seeded solo-judge baseline histogram and community bloopers feed.
  - Zero-scroll layout certified at $375 \times 600$ (mobile) and $720 \times 560$ (desktop).

* **Out-of-Scope Non-Goals:**
  - Three.js, WebGL, or 3D polygon mesh clipping libraries (strictly prohibited by Devvit web constraints).
  - External CDNs, web fonts (Google Fonts), or hosted media assets.
  - `localStorage` or `sessionStorage` (all persistence handled in Devvit Redis).
  - Public store publishing commands (`npm run launch`); all hackathon verification uses private deployment (`npm run deploy` / `devvit playtest`).
  - Unconstrained freehand pen sketching (strictly anchor-handle scissor cuts).

## Alternatives Weighed

1. **Polygon Boolean Clipping Libraries (e.g., Clipper.js, Martinez-Rueda)**:
   - *Rejected by author*: High bundle size, floating-point vertex degeneracy, self-intersecting polygon edge-case crashes, and non-deterministic numerical drift across browser JS engines. Replaced by deterministic $256 \times 256$ bitmask rasterization.
2. **Three.js WebGL Cloth / Paper Simulation**:
   - *Rejected by author*: Violates platform constraints, introduces 600KB+ runtime overhead, and risks GPU context loss inside mobile Reddit webview iframes. Replaced by CSS 3D perspective transforms with SVG noise textures.
3. **Freehand Drawing with Bezier Fitting**:
   - *Rejected by author*: Unreliable on mobile touchscreens; finger contact hides the stroke and introduces jitter that ruins kirigami symmetry. Replaced by the 2-point anchor + midpoint bend handle system.
4. **Client-Side Canonical Solution Verification**:
   - *Rejected by author*: Exposing cut coordinates in client JavaScript enables trivial inspection of solutions. Target masks are rendered as pre-computed silhouettes.

## Key Decisions & Staging for Next Steps

1. **Phase 1 Complete**: Official Devvit template initialized, `snip-and-unfold` configuration locked, `.agents/rules/devvit-web-constraints.md` in place, `src/shared/types.ts` and `src/shared/puzzles.ts` (18 daily + 5 practice) verified with `tsc --build` and `vite build`.
2. **Phase 2 Execution**: Implement pure TypeScript geometry engine in `src/client/engine/` (`canvasMask.ts`, `unfoldEngine.ts`, `compactMask.ts`) and comprehensive unit test suite (`engine.test.ts`) validating 100% self-solvability for all 23 recipes.
3. **Phase 3 Execution**: Implement Hono server routes in `src/server/routes/api.ts` with Redis persistence, solo-judge fallback seeding, and Reddit comment formatting.
4. **Phase 4 Execution**: Implement cutting mat canvas, touch anchor handles, CSS 3D unfold animations, and Web Audio sound synthesizer.
5. **Phase 5 Execution**: Wire Start Screen, 10s Diamond warm-up, Single End Card, and Craft Archive.
6. **Phase 6 Execution**: Viewport audit ($375 \times 600$ and $720 \times 560$), edge-case QA, and Devpost submission readiness.
