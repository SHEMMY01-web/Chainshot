import React, { useCallback, useEffect, useRef } from 'react';
import type {
  FirstBouncePreview,
  HitEvent,
  Level,
  PaletteTheme,
  Vec2,
} from '../../shared/types.js';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BALL_RADIUS,
  LAUNCHER_POS,
  advancePhysics,
  clampAngleDeg,
  computeFirstBouncePreview,
  createSimState,
  fromAngleDeg,
  getTargetVertices,
} from '../../shared/physics/index.js';
import type { SimState } from '../../shared/physics/index.js';
import {
  applyNearLauncherCushion,
  computeAdaptiveGlideRate,
  computeDirectAimAngle,
  createLiftoffBuffer,
  stepExponentialAngleGlide,
} from '../input/aimSteering.js';
import type { LiftoffBuffer } from '../input/aimSteering.js';
import {
  ensureAudioContext,
  playDeflectorPing,
  playSlowMoChordSwell,
} from '../audio/soundEffects.js';

export type GamePhaseState =
  | 'IDLE'
  | 'AIMING'
  | 'FLIGHT'
  | 'STAGE_CLEAR'
  | 'END_CARD';

export type ArenaCanvasProps = {
  level: Level;
  palette: PaletteTheme;
  gameState: GamePhaseState;
  aimAngleRef: React.RefObject<number>;
  targetAngleRef: React.RefObject<number>;
  isPointerActiveRef: React.RefObject<boolean>;
  keyboardBadgeUntilRef: React.RefObject<number>;
  lastShotAngleDeg: number | null;
  shotId: number;
  showOnboardingHint?: boolean | undefined;
  onAimStart: () => void;
  onFire: (angleDeg: number) => void;
  onReset: () => void;
  onStageClear: (bounces: number) => void;
  onShotMiss: (
    reason: 'max_bounces' | 'out_of_bounds' | 'timeout',
    angleDeg: number
  ) => void;
  onSoundEvent?: ((evt: HitEvent, comboCount: number) => void) | undefined;
  onFinalTargetShatter?: ((shatterTimestampMs: number) => void) | undefined;
};;

type ShardParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  vAngle: number;
  life: number;
  maxLife: number;
  color: string;
};;

type RippleRing = {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
};;

type TrailPoint = {
  x: number;
  y: number;
  break?: boolean | undefined;
};;

function clientToLogicalPos(
  clientX: number,
  clientY: number,
  rect: DOMRect
): Vec2 {
  const safeW = rect.width > 0 ? rect.width : ARENA_WIDTH;
  const safeH = rect.height > 0 ? rect.height : ARENA_HEIGHT;
  return {
    x: ((clientX - rect.left) / safeW) * ARENA_WIDTH,
    y: ((clientY - rect.top) / safeH) * ARENA_HEIGHT,
  };;
}

const ArenaCanvasInner: React.FC<ArenaCanvasProps> = ({
  level,
  palette,
  gameState,
  aimAngleRef,
  targetAngleRef,
  isPointerActiveRef,
  keyboardBadgeUntilRef,
  lastShotAngleDeg,
  shotId,
  showOnboardingHint,
  onAimStart,
  onFire,
  onReset,
  onStageClear,
  onShotMiss,
  onSoundEvent,
  onFinalTargetShatter,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cachedRectRef = useRef<DOMRect | null>(null);
  const pointerSpeedRef = useRef<number>(0);
  const pointerDistRef = useRef<number>(160);
  const beadOpacityRef = useRef<number>(1);

  // Store latest props & shared refs for rAF loop and window/document listeners
  const latestRef = useRef({
    level,
    palette,
    gameState,
    aimAngleRef,
    targetAngleRef,
    isPointerActiveRef,
    keyboardBadgeUntilRef,
    lastShotAngleDeg,
    showOnboardingHint,
    onAimStart,
    onFire,
    onReset,
    onStageClear,
    onShotMiss,
    onSoundEvent,
    onFinalTargetShatter,
  });

  useEffect(() => {
    latestRef.current = {
      level,
      palette,
      gameState,
      aimAngleRef,
      targetAngleRef,
      isPointerActiveRef,
      keyboardBadgeUntilRef,
      lastShotAngleDeg,
      showOnboardingHint,
      onAimStart,
      onFire,
      onReset,
      onStageClear,
      onShotMiss,
      onSoundEvent,
      onFinalTargetShatter,
    };
  });

  // Cache canvas DOMRect to eliminate layout thrashing on pointermove
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const updateRect = () => {
      cachedRectRef.current = canvas.getBoundingClientRect();
    };
    updateRect();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateRect)
        : null;
    observer?.observe(canvas);
    window.addEventListener('resize', updateRect, { passive: true });
    window.addEventListener('scroll', updateRect, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect);
    };
  }, []);

  const simRef = useRef<SimState | null>(null);
  const trailRef = useRef<TrailPoint[]>([]);
  const particlesRef = useRef<ShardParticle[]>([]);
  const ripplesRef = useRef<RippleRing[]>([]);
  const shakeTimeRef = useRef<number>(0);
  const comboCountRef = useRef<number>(0);
  const flightHandledRef = useRef<boolean>(false);
  const firedAngleRef = useRef<number>(-90);
  const lastAutoFlightEndTsRef = useRef<number>(-Infinity);

  // 45ms rolling pre-liftoff stabilization buffer
  const liftoffBufferRef = useRef<LiftoffBuffer>(createLiftoffBuffer(45));

  // Hit-stop & slow-mo finale state
  const hitStopTimerRef = useRef<number>(0);
  const slowMoTimerRef = useRef<number>(0);
  const finalTargetHitTriggeredRef = useRef<boolean>(false);

  const activePointerIdRef = useRef<number | null>(null);
  const startClientPosRef = useRef<Vec2>({ x: 0, y: 0 });
  const lastClientPosRef = useRef<Vec2>({ x: 0, y: 0 });
  const lastMoveTsRef = useRef<number>(0);
  const dragStartAngleRef = useRef<number>(-90);
  const isArmedRef = useRef<boolean>(false);
  const isCancelZoneRef = useRef<boolean>(false);

  const resetPointerGesture = useCallback((restoreAngle: boolean) => {
    const {
      aimAngleRef: aRef,
      isPointerActiveRef: pActiveRef,
    } = latestRef.current;
    if (restoreAngle) {
      aRef.current = dragStartAngleRef.current;
    }
    const pointerId = activePointerIdRef.current;
    const canvas = canvasRef.current;
    if (pointerId !== null && canvas && canvas.hasPointerCapture(pointerId)) {
      canvas.releasePointerCapture(pointerId);
    }
    activePointerIdRef.current = null;
    pActiveRef.current = false;
    isArmedRef.current = false;
    isCancelZoneRef.current = false;
    liftoffBufferRef.current.clear();
  }, []);

  // Reset physics state whenever level changes or a new shot fires
  useEffect(() => {
    const curAngle = latestRef.current.aimAngleRef.current;
    hitStopTimerRef.current = 0;
    slowMoTimerRef.current = 0;
    finalTargetHitTriggeredRef.current = false;

    if (gameState === 'FLIGHT') {
      firedAngleRef.current = curAngle;
      lastAutoFlightEndTsRef.current = -Infinity;
      simRef.current = createSimState(level, { angleDeg: curAngle });
      trailRef.current = [];
      comboCountRef.current = 0;
      flightHandledRef.current = false;
    } else if (gameState === 'IDLE' || gameState === 'AIMING') {
      simRef.current = createSimState(level, { angleDeg: curAngle });
      trailRef.current = [];
      comboCountRef.current = 0;
      flightHandledRef.current = false;
    }
    // Intentionally reset only on level id, gameState transition, or shotId increment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level.id, gameState, shotId]);

  useEffect(() => {
    const abortIfActive = () => {
      if (latestRef.current.isPointerActiveRef.current) {
        resetPointerGesture(true);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        abortIfActive();
      }
    };

    window.addEventListener('blur', abortIfActive);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', abortIfActive);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      abortIfActive();
    };
  }, [resetPointerGesture]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let cachedGhostKey = '';
    let cachedGhostPreview: FirstBouncePreview | null = null;

    const spawnShatter = (pos: Vec2, color: string) => {
      const count = 12;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = 70 + Math.random() * 140;
        particlesRef.current.push({
          x: pos.x,
          y: pos.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 4 + Math.random() * 5,
          angle: Math.random() * Math.PI,
          vAngle: (Math.random() - 0.5) * 10,
          life: 0.42,
          maxLife: 0.42,
          color,
        });
      }
    };

    const spawnRipple = (pos: Vec2, color: string, maxRadius = 24) => {
      ripplesRef.current.push({
        x: pos.x,
        y: pos.y,
        radius: 5,
        maxRadius,
        life: 0.25,
        maxLife: 0.25,
        color,
      });
    };

    const renderFrame = (now: number) => {
      const rawDt = Math.max(0, Math.min(0.05, (now - lastTs) / 1000));
      lastTs = now;
      const badgeNow = performance.now();

      const {
        level: curLevel,
        palette: curPalette,
        gameState: curState,
        aimAngleRef: curAimRef,
        targetAngleRef: curTargetRef,
        isPointerActiveRef: curPtrActiveRef,
        lastShotAngleDeg: prevAngle,
        showOnboardingHint: showHint,
        onStageClear: handleClear,
        onShotMiss: handleMiss,
        onSoundEvent: handleSound,
        onFinalTargetShatter: handleFinalShatter,
      } = latestRef.current;

      // Dual-ref exponential angle glide & liftoff parity during aiming
      if (curState === 'AIMING' || curState === 'IDLE') {
        const glideRate = computeAdaptiveGlideRate(
          pointerSpeedRef.current,
          pointerDistRef.current
        );
        curAimRef.current = stepExponentialAngleGlide(
          curAimRef.current,
          curTargetRef.current,
          rawDt,
          glideRate
        );
        if (curPtrActiveRef.current && !isCancelZoneRef.current) {
          liftoffBufferRef.current.addSample({
            angleDeg: curAimRef.current,
            timeMs: badgeNow,
            speedPxMs: pointerSpeedRef.current,
          });
        }
        const targetBeadAlpha = isCancelZoneRef.current ? 0 : 1;
        const fadeAlpha = 1 - Math.exp(-18 * rawDt);
        beadOpacityRef.current +=
          (targetBeadAlpha - beadOpacityRef.current) * fadeAlpha;
      }
      const curAngle = curAimRef.current;

      // 1. Advance event-driven TOI physics if in FLIGHT with hit-stop & slow-mo handling
      const sim = simRef.current;
      if (curState === 'FLIGHT' && sim && !flightHandledRef.current) {
        let physicsDt = rawDt;

        if (hitStopTimerRef.current > 0) {
          hitStopTimerRef.current = Math.max(0, hitStopTimerRef.current - rawDt);
          physicsDt = 0; // Freeze frame hit-stop: 0 physics advance
        } else if (slowMoTimerRef.current > 0) {
          slowMoTimerRef.current = Math.max(0, slowMoTimerRef.current - rawDt);
          physicsDt = rawDt * 0.35; // 0.35x slow-mo transition
        }

        if (physicsDt > 0) {
          const events = advancePhysics(sim, curLevel, physicsDt);

          for (const evt of events) {
            if (evt.kind === 'target') {
              if (evt.targetDestroyed) {
                comboCountRef.current += 1;
                spawnShatter(evt.pos, curPalette.target);
                spawnRipple(evt.pos, curPalette.target, 34);
                if (comboCountRef.current >= 2) {
                  shakeTimeRef.current = 0.14;
                }

                // Check for final target shatter on stage 3
                const allDestroyed = sim.targets.every((t) => !t.alive);
                if (
                  curLevel.stage === 3 &&
                  allDestroyed &&
                  !finalTargetHitTriggeredRef.current
                ) {
                  finalTargetHitTriggeredRef.current = true;
                  handleFinalShatter?.(performance.now());
                  playSlowMoChordSwell();
                  hitStopTimerRef.current = 0.035; // 35ms freeze frame
                  slowMoTimerRef.current = 0.25; // 250ms slow-mo
                }
              } else {
                // Armored shield hit
                spawnRipple(evt.pos, curPalette.targetArmored, 28);
              }
              handleSound?.(evt, comboCountRef.current);
            } else if (evt.kind === 'deflector') {
              spawnRipple(evt.pos, curPalette.deflector, 18);
              playDeflectorPing();
              handleSound?.(evt, comboCountRef.current);
            } else if (evt.kind === 'portal') {
              spawnRipple(evt.pos, curPalette.portalA, 30);
              spawnRipple(evt.portalExitPos ?? sim.pos, curPalette.portalB, 30);
              // Portal trail discontinuity marker so ribbon does not streak across screen
              trailRef.current.push({ x: evt.pos.x, y: evt.pos.y, break: true });
              handleSound?.(evt, comboCountRef.current);
            } else if (evt.kind === 'wall' || evt.kind === 'bounds_fail') {
              if (evt.kind === 'wall') {
                spawnRipple(evt.pos, curPalette.wall, 16);
              }
              handleSound?.(evt, comboCountRef.current);
            }
          }

          trailRef.current.push({ x: sim.pos.x, y: sim.pos.y });
          if (trailRef.current.length > 14) {
            trailRef.current.shift();
          }

          if (sim.ended) {
            // Wait for hit-stop and slow-mo timers to exhaust before triggering stage clear
            if (hitStopTimerRef.current <= 0 && slowMoTimerRef.current <= 0) {
              flightHandledRef.current = true;
              if (sim.endReason === 'cleared') {
                handleClear(sim.bounces);
              } else {
                lastAutoFlightEndTsRef.current = performance.now();
                handleMiss(sim.endReason, firedAngleRef.current);
              }
            }
          }
        }
      }

      // 2. Exponential decay math for 120Hz frame-rate independence
      // k_shard = 6.0
      const shardDecay = Math.exp(-6.0 * rawDt);
      const nextParticles: ShardParticle[] = [];
      for (const p of particlesRef.current) {
        p.life -= rawDt;
        if (p.life > 0) {
          p.x += p.vx * rawDt;
          p.y += p.vy * rawDt;
          p.vx *= shardDecay;
          p.vy *= shardDecay;
          p.angle += p.vAngle * rawDt;
          nextParticles.push(p);
        }
      }
      particlesRef.current = nextParticles;

      // k_ripple = 5.0
      const nextRipples: RippleRing[] = [];
      for (const r of ripplesRef.current) {
        r.life -= rawDt;
        if (r.life > 0) {
          const t = 1 - Math.exp(-5.0 * (r.maxLife - r.life));
          r.radius = 5 + (r.maxRadius - 5) * Math.min(1, t);
          nextRipples.push(r);
        }
      }
      ripplesRef.current = nextRipples;

      // k_shake = 14.0
      if (shakeTimeRef.current > 0) {
        shakeTimeRef.current = shakeTimeRef.current * Math.exp(-14.0 * rawDt);
        if (shakeTimeRef.current < 0.002) {
          shakeTimeRef.current = 0;
        }
      }

      // 3. Configure High-DPI canvas scale with Math.min(dpr, 2.5)
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const targetW = Math.round(ARENA_WIDTH * dpr);
      const targetH = Math.round(ARENA_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Apply subtle combo screenshake if active
      if (shakeTimeRef.current > 0) {
        const mag = 2.2 * (shakeTimeRef.current / 0.14);
        ctx.translate(
          (Math.random() - 0.5) * mag * 2,
          (Math.random() - 0.5) * mag * 2
        );
      }

      // Background
      ctx.fillStyle = curPalette.bg;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

      // Subtle architectural blueprint grid (40px cells)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 40; gx < ARENA_WIDTH; gx += 40) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, ARENA_HEIGHT);
      }
      for (let gy = 40; gy < ARENA_HEIGHT; gy += 40) {
        ctx.moveTo(0, gy);
        ctx.lineTo(ARENA_WIDTH, gy);
      }
      ctx.stroke();

      // Perimeter bouncing walls (Left, Top, Right) & bottom reset strip
      ctx.strokeStyle = curPalette.wall;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(2, ARENA_HEIGHT - 8);
      ctx.lineTo(2, 2);
      ctx.lineTo(ARENA_WIDTH - 2, 2);
      ctx.lineTo(ARENA_WIDTH - 2, ARENA_HEIGHT - 8);
      ctx.stroke();

      // Hazard bottom boundary line
      ctx.strokeStyle = 'rgba(255, 90, 95, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(8, ARENA_HEIGHT - BALL_RADIUS);
      ctx.lineTo(ARENA_WIDTH - 8, ARENA_HEIGHT - BALL_RADIUS);
      ctx.stroke();
      ctx.setLineDash([]);

      // Portals
      const spinTime = now * 0.002;
      for (const portal of curLevel.portals) {
        const portalColor =
          portal.colorKey === 'portalA' ? curPalette.portalA : curPalette.portalB;
        ctx.save();
        ctx.translate(portal.pos.x, portal.pos.y);

        // Ambient portal glow
        ctx.strokeStyle = portalColor;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, portal.radius, spinTime, spinTime + Math.PI * 1.45);
        ctx.stroke();

        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          portal.radius * 0.65,
          -spinTime * 1.5,
          -spinTime * 1.5 + Math.PI * 1.2
        );
        ctx.stroke();

        // Exit directional chevron
        const dirAngle = Math.atan2(portal.exitDir.y, portal.exitDir.x);
        ctx.rotate(dirAngle);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = portalColor;
        ctx.beginPath();
        ctx.moveTo(portal.radius + 7, 0);
        ctx.lineTo(portal.radius + 1, -4);
        ctx.lineTo(portal.radius + 1, 4);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }

      // Deflectors (two-pass vector glow, zero shadowBlur)
      for (const d of curLevel.deflectors) {
        ctx.save();
        ctx.strokeStyle = curPalette.deflector;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(d.p1.x, d.p1.y);
        ctx.lineTo(d.p2.x, d.p2.y);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(d.p1.x, d.p1.y);
        ctx.lineTo(d.p2.x, d.p2.y);
        ctx.stroke();
        ctx.restore();
      }

      // Targets
      const renderTargets = sim
        ? sim.targets
        : curLevel.targets.map((t) => ({ ...t, alive: t.hp > 0 }));
      const pulse = 1 + Math.sin(now * 0.004) * 0.03;

      for (const target of renderTargets) {
        if (!target.alive) continue;
        const fillColor =
          target.hp === 2 ? curPalette.targetArmored : curPalette.target;

        ctx.save();
        ctx.translate(target.pos.x, target.pos.y);
        ctx.scale(pulse, pulse);
        ctx.translate(-target.pos.x, -target.pos.y);

        ctx.strokeStyle = fillColor;
        ctx.fillStyle = fillColor;
        const baseWidth = target.maxHp === 2 && target.hp === 2 ? 3 : 2;

        if (target.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(target.pos.x, target.pos.y, target.radius, 0, Math.PI * 2);
          ctx.globalAlpha = 0.22;
          ctx.fill();
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = baseWidth + 5;
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.lineWidth = baseWidth;
          ctx.stroke();
        } else {
          const verts = getTargetVertices(target);
          if (verts.length > 0 && verts[0]) {
            ctx.beginPath();
            ctx.moveTo(verts[0].x, verts[0].y);
            for (let v = 1; v < verts.length; v++) {
              const pt = verts[v];
              if (pt) ctx.lineTo(pt.x, pt.y);
            }
            ctx.closePath();
            ctx.globalAlpha = 0.22;
            ctx.fill();
            ctx.globalAlpha = 0.22;
            ctx.lineWidth = baseWidth + 5;
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.lineWidth = baseWidth;
            ctx.stroke();
          }
        }

        // Armor core ring or crack mark
        if (target.maxHp === 2) {
          if (target.hp === 2) {
            ctx.beginPath();
            ctx.arc(target.pos.x, target.pos.y, target.radius * 0.42, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            // Chipped crack line indicating 1 hit left
            ctx.strokeStyle = curPalette.ball;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(
              target.pos.x - target.radius * 0.45,
              target.pos.y - target.radius * 0.25
            );
            ctx.lineTo(target.pos.x, target.pos.y + 2);
            ctx.lineTo(
              target.pos.x + target.radius * 0.4,
              target.pos.y - target.radius * 0.3
            );
            ctx.stroke();
          }
        }

        ctx.restore();
      }

      // Faint Ghost Line of Previous Missed Shot (memoized by level.id + lastShotAngleDeg)
      if (
        prevAngle !== null &&
        (curState === 'AIMING' || curState === 'IDLE')
      ) {
        const ghostKey = `${curLevel.id}:${prevAngle}`;
        if (cachedGhostKey !== ghostKey || cachedGhostPreview === null) {
          cachedGhostPreview = computeFirstBouncePreview(curLevel, {
            angleDeg: prevAngle,
          });
          cachedGhostKey = ghostKey;
        }
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        for (const [p1, p2] of cachedGhostPreview.segments) {
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Bubble-Shooter Marching Bead Trajectory (bounces 2+ hidden)
      if (
        (curState === 'AIMING' || curState === 'IDLE') &&
        beadOpacityRef.current > 0.01
      ) {
        const preview = computeFirstBouncePreview(curLevel, {
          angleDeg: curAngle,
        });

        const beadSpacing = 11;
        const beadPhase = ((now * 0.001 * 55) % beadSpacing + beadSpacing) % beadSpacing;
        const masterAlpha = beadOpacityRef.current;

        ctx.save();
        let accumDist = 0;
        preview.segments.forEach(([p1, p2], segIdx) => {
          const segDx = p2.x - p1.x;
          const segDy = p2.y - p1.y;
          const segLen = Math.hypot(segDx, segDy);
          if (segLen < 1e-3) return;

          const ux = segDx / segLen;
          const uy = segDy / segLen;
          const firstOffset = (beadSpacing - ((accumDist - beadPhase) % beadSpacing + beadSpacing) % beadSpacing) % beadSpacing;

          for (let d = firstOffset; d <= segLen; d += beadSpacing) {
            const bx = p1.x + ux * d;
            const by = p1.y + uy * d;
            const postProgress = segIdx === 0 ? 0 : Math.min(1, d / 110);
            const radius = segIdx === 0 ? 2.5 : 2.3 * (1 - postProgress * 0.45);
            const alpha =
              masterAlpha *
              (segIdx === 0 ? 0.9 : 0.72 * (1 - postProgress * 0.8));
            if (alpha <= 0.02) continue;

            // Soft outer glow pass
            ctx.fillStyle = curPalette.laser;
            ctx.globalAlpha = alpha * 0.28;
            ctx.beginPath();
            ctx.arc(bx, by, radius * 2.1, 0, Math.PI * 2);
            ctx.fill();

            // Crisp bead core
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(bx, by, radius, 0, Math.PI * 2);
            ctx.fill();
          }

          accumDist += segLen;
        });

        // Crisp ring at first contact point
        if (preview.firstImpact) {
          ctx.globalAlpha = 0.9 * masterAlpha;
          ctx.strokeStyle = preview.hitPortal
            ? curPalette.portalA
            : curPalette.laser;
          ctx.lineWidth = 1.5;
          const reticleRadius = 4.5 + Math.sin(now * 0.008) * 1.2;
          ctx.beginPath();
          ctx.arc(
            preview.firstImpact.x,
            preview.firstImpact.y,
            reticleRadius,
            0,
            Math.PI * 2
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // Impact Ripples
      for (const r of ripplesRef.current) {
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Target Shatter Shard Particles
      for (const p of particlesRef.current) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.moveTo(-p.size, -p.size * 0.4);
        ctx.lineTo(p.size, 0);
        ctx.lineTo(-p.size * 0.4, p.size * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Launcher Base Cannon at (180, 480)
      const aimVec = fromAngleDeg(curAngle);
      ctx.save();
      ctx.translate(LAUNCHER_POS.x, LAUNCHER_POS.y);
      ctx.strokeStyle = curPalette.accent;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(aimVec.x * 20, aimVec.y * 20);
      ctx.stroke();
      ctx.restore();

      // Active Ball Ribbon Trail with portal discontinuity protection
      if (curState === 'FLIGHT' && sim) {
        const trail = trailRef.current;
        for (let i = 0; i < trail.length; i++) {
          const pt = trail[i];
          if (!pt || pt.break) continue;
          const frac = (i + 1) / trail.length;
          ctx.save();
          ctx.fillStyle = curPalette.ball;
          ctx.globalAlpha = frac * 0.35;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, BALL_RADIUS * frac * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.fillStyle = curPalette.ball;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(sim.pos.x, sim.pos.y, BALL_RADIUS + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(sim.pos.x, sim.pos.y, BALL_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (curState === 'AIMING' || curState === 'IDLE') {
        // Resting Ball at Launcher (two-pass glow, zero shadowBlur)
        ctx.save();
        ctx.fillStyle = curPalette.ball;
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.arc(LAUNCHER_POS.x, LAUNCHER_POS.y, BALL_RADIUS + 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(LAUNCHER_POS.x, LAUNCHER_POS.y, BALL_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Onboarding drag gesture cue on Stage 1 initial touch
      if (showHint && (curState === 'IDLE' || curState === 'AIMING')) {
        const oscX = Math.sin(now * 0.003) * 48;
        ctx.save();
        ctx.translate(180 + oscX, 340);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.strokeStyle = curPalette.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.fillText('SLIDE TO AIM', 0, 24);
        ctx.fillText('RELEASE TO FIRE', 0, 36);
        ctx.restore();
      }

      // Release-to-Cancel zone overlay (y = 505..540)
      if (
        (curState === 'IDLE' || curState === 'AIMING') &&
        curPtrActiveRef.current &&
        isCancelZoneRef.current
      ) {
        ctx.save();
        ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
        ctx.fillRect(0, 505, ARENA_WIDTH, 35);

        const cancelLabel = 'RELEASE TO CANCEL';
        ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
        const textW = ctx.measureText(cancelLabel).width;
        const pillW = textW + 16;
        const pillH = 16;
        const pillX = (ARENA_WIDTH - pillW) / 2;
        const pillY = 512;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cancelLabel, ARENA_WIDTH / 2, pillY + pillH / 2 + 0.5);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Resumes Web Audio synchronously during user gesture
    ensureAudioContext();

    const {
      gameState: curState,
      aimAngleRef: aRef,
      isPointerActiveRef: pActiveRef,
      onReset: resetFlight,
      onAimStart: notifyAimStart,
    } = latestRef.current;

    if (curState === 'FLIGHT') {
      resetFlight();
      return;
    }
    if (curState !== 'IDLE' && curState !== 'AIMING') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointerIdRef.current !== null) return;
    if (performance.now() - lastAutoFlightEndTsRef.current < 250) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    cachedRectRef.current = rect;
    const { x: lx, y: ly } = clientToLogicalPos(
      e.clientX,
      e.clientY,
      rect
    );

    canvas.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    startClientPosRef.current = { x: e.clientX, y: e.clientY };;
    lastClientPosRef.current = { x: e.clientX, y: e.clientY };;
    lastMoveTsRef.current = performance.now();
    isCancelZoneRef.current = ly >= 505;
    dragStartAngleRef.current = aRef.current;
    isArmedRef.current = false;
    pActiveRef.current = true;
    liftoffBufferRef.current.clear();

    if (!isCancelZoneRef.current) {
      const dist = Math.hypot(lx - LAUNCHER_POS.x, ly - LAUNCHER_POS.y);
      pointerDistRef.current = dist;
      pointerSpeedRef.current = 0.35; // Initial touch-down uses responsive glide rate
      const directAngle = computeDirectAimAngle({ x: lx, y: ly }, LAUNCHER_POS);
      latestRef.current.targetAngleRef.current = directAngle;
      aRef.current = directAngle;
      liftoffBufferRef.current.addSample({
        angleDeg: directAngle,
        timeMs: performance.now(),
        speedPxMs: 0,
      });
      isArmedRef.current = true;
      if (curState === 'IDLE') {
        notifyAimStart();
      }
    }
  };;

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const {
      gameState: curState,
      targetAngleRef: tRef,
      isPointerActiveRef: pActiveRef,
      onAimStart: notifyAimStart,
    } = latestRef.current;

    if (!pActiveRef.current || e.pointerId !== activePointerIdRef.current) return;
    if (curState !== 'IDLE' && curState !== 'AIMING') return;

    const rect = cachedRectRef.current;
    if (!rect) return;

    const coalesced = e.nativeEvent.getCoalescedEvents?.();
    const events = coalesced && coalesced.length > 0 ? coalesced : [e.nativeEvent];

    for (const ev of events) {
      const { x: lx, y: ly } = clientToLogicalPos(
        ev.clientX,
        ev.clientY,
        rect
      );

      const now = performance.now();
      const dtSec = (now - lastMoveTsRef.current) / 1000;
      const dxCssPx = ev.clientX - lastClientPosRef.current.x;
      const dyCssPx = ev.clientY - lastClientPosRef.current.y;
      lastClientPosRef.current = { x: ev.clientX, y: ev.clientY };;
      lastMoveTsRef.current = now;

      isCancelZoneRef.current = ly >= 505;

      if (!isCancelZoneRef.current) {
        const dist = Math.hypot(lx - LAUNCHER_POS.x, ly - LAUNCHER_POS.y);
        pointerDistRef.current = dist;
        const dtMs = Math.max(1, dtSec * 1000);
        const speedPxMs = Math.hypot(dxCssPx, dyCssPx) / dtMs;
        pointerSpeedRef.current = speedPxMs;

        const rawAngle = computeDirectAimAngle({ x: lx, y: ly }, LAUNCHER_POS);
        tRef.current = applyNearLauncherCushion(tRef.current, rawAngle, dist);

        if (!isArmedRef.current) {
          isArmedRef.current = true;
          if (curState === 'IDLE') {
            notifyAimStart();
          }
        }
      }
    }
  };;

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const {
      gameState: curState,
      aimAngleRef: aRef,
      targetAngleRef: tRef,
      isPointerActiveRef: pActiveRef,
      onFire: triggerFire,
    } = latestRef.current;

    if (!pActiveRef.current || e.pointerId !== activePointerIdRef.current) return;

    const rect = cachedRectRef.current;
    const logicalPos = rect
      ? clientToLogicalPos(e.clientX, e.clientY, rect)
      : { x: 0, y: 0 };;
    const inCancelZone = logicalPos.y >= 505;
    const shouldFire =
      isArmedRef.current &&
      !inCancelZone &&
      (curState === 'IDLE' || curState === 'AIMING');

    // Resolve pre-liftoff stabilized angle from smoothed aimAngleRef (visual-to-shot parity)
    const stabilizedAngle = liftoffBufferRef.current.resolveReleaseAngle(
      aRef.current,
      performance.now()
    );
    const clampedAngle = clampAngleDeg(stabilizedAngle);
    aRef.current = clampedAngle;
    tRef.current = clampedAngle;

    resetPointerGesture(!shouldFire);
    if (shouldFire) {
      triggerFire(clampedAngle);
    }
  };;

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      !latestRef.current.isPointerActiveRef.current ||
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    resetPointerGesture(true);
  };;

  return (
    <canvas
      ref={canvasRef}
      tabIndex={0}
      aria-label="Chainshot aiming and ricochet arena"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      className="w-full h-full block rounded-xl shadow-2xl touch-none select-none cursor-crosshair focus:outline-none"
      style={{
        aspectRatio: `${ARENA_WIDTH} / ${ARENA_HEIGHT}`,
      }}
    />
  );
};

export const ArenaCanvas = React.memo(ArenaCanvasInner);
