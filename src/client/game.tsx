import './index.css';

import React, { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  DailyRun,
  DailyRunResponse,
  HitEvent,
  RunMode,
  SpeedStats,
} from '../shared/types.js';
import {
  ALL_DAILY_RUNS,
  getDailyRunByTimestamp,
  getEditionNumber,
  getNextUtcMidnightIso,
  getUtcDayKey,
  getYesterdayRunByTimestamp,
} from '../shared/levels.js';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  clampAngleDeg,
} from '../shared/physics/index.js';
import { fetchDailyState, submitRun } from './api/apiClient.js';
import {
  isAudioMuted,
  playLaunchPop,
  playPortalWhoosh,
  playStageClearFanfare,
  playTargetShatter,
  playUiTap,
  playWallClack,
  toggleAudioMute,
} from './audio/soundEffects.js';
import { ArenaCanvas } from './components/ArenaCanvas.js';
import type { GamePhaseState } from './components/ArenaCanvas.js';
import { StageHeader } from './components/StageHeader.js';
import { EndCard } from './components/EndCard.js';
import { StageArchiveModal } from './components/StageArchiveModal.js';
import { ChamferedFrame, NotchedFrame } from './components/TacticalFrames.js';
import { useUtcCountdown } from './hooks/useUtcCountdown.js';

type ScreenView = 'loading' | 'start' | 'play' | 'end';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenView>('loading');
  const [dailyData, setDailyData] = useState<DailyRunResponse | null>(null);

  // Active play session state
  const [activeRun, setActiveRun] = useState<DailyRun>(() =>
    getDailyRunByTimestamp(Date.now())
  );
  const [mode, setMode] = useState<RunMode>('daily');
  const [stageIndex, setStageIndex] = useState<0 | 1 | 2>(0);
  const [gameState, setGameState] = useState<GamePhaseState>('IDLE');
  const [lastShotAngleDeg, setLastShotAngleDeg] = useState<number | null>(null);
  const [shotId, setShotId] = useState<number>(0);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);
  const aimAngleRef = useRef<number>(-90);
  const targetAngleRef = useRef<number>(-90);
  const isPointerActiveRef = useRef<boolean>(false);
  const keyboardBadgeUntilRef = useRef<number>(0);

  // Run counters
  const [stageShots, setStageShots] = useState<[number, number, number]>([0, 0, 0]);
  const [stageBounces, setStageBounces] = useState<[number, number, number]>([0, 0, 0]);
  const [lastClearBounces, setLastClearBounces] = useState<number>(0);

  // Stopwatch state & refs (DOM-ref updates throttled to ~100ms to avoid React re-renders)
  const [stopwatchElapsedMs, setStopwatchElapsedMs] = useState<number>(0);
  const stopwatchElRef = useRef<HTMLSpanElement | null>(null);
  const stopwatchRunningRef = useRef<boolean>(false);
  const stopwatchPausedRef = useRef<boolean>(false);
  const stopwatchAccumulatedMsRef = useRef<number>(0);
  const stopwatchLastStartRef = useRef<number>(0);
  const [swiftClear, setSwiftClear] = useState<boolean>(false);
  const [speedStats, setSpeedStats] = useState<SpeedStats | undefined>(undefined);

  // Audio, archive, & submission results
  const [muted, setMuted] = useState<boolean>(() => isAudioMuted());
  const [isArchiveOpen, setIsArchiveOpen] = useState<boolean>(false);
  const [flairAwarded, setFlairAwarded] = useState<string | undefined>(undefined);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  // Sync active daily accent color via CSS variable for all tactical UI frames
  useEffect(() => {
    const accent =
      screen === 'start' && dailyData
        ? dailyData.today.palette.accent
        : activeRun.palette.accent;
    document.documentElement.style.setProperty('--bankshot-accent', accent);
  }, [activeRun.palette.accent, dailyData, screen]);

  // Responsive arena bounding box sizing
  const arenaContainerRef = useRef<HTMLDivElement | null>(null);
  const [arenaBox, setArenaBox] = useState<{ w: number; h: number }>({
    w: ARENA_WIDTH,
    h: ARENA_HEIGHT,
  });

  useEffect(() => {
    const el = arenaContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const scale = Math.min(rect.width / ARENA_WIDTH, rect.height / ARENA_HEIGHT);
      setArenaBox({
        w: Math.floor(ARENA_WIDTH * scale),
        h: Math.floor(ARENA_HEIGHT * scale),
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [screen]);

  const refreshDailyState = useCallback(async () => {
    try {
      const res = await fetchDailyState();
      setDailyData(res);
      setActiveRun(res.today);
      setSpeedStats(res.speedStats);
      setIsOffline(false);
      setScreen((prev) => (prev === 'loading' ? 'start' : prev));
    } catch {
      const now = Date.now();
      const today = getDailyRunByTimestamp(now);
      const yesterday = getYesterdayRunByTimestamp(now);
      const emptySpeedStats: SpeedStats = {
        topFastest: [],
        totalFinishers: 0,
        medianTimeMs: null,
      };

      setDailyData({
        username: 'Player',
        dayIndex: getEditionNumber(now),
        dayKey: getUtcDayKey(now),
        nextResetUtcIso: getNextUtcMidnightIso(now),
        today,
        yesterday,
        streak: { current: 0, best: 0 },
        todayAttempt: null,
        stats: {
          totalPlayers: 0,
          histogramBuckets: new Array<number>(10).fill(0),
          recordShots: null,
        },
        speedStats: emptySpeedStats,
        archiveProgress: {},
      });
      setActiveRun(today);
      setSpeedStats(emptySpeedStats);
      setIsOffline(true);
      setScreen((prev) => (prev === 'loading' ? 'start' : prev));
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void refreshDailyState();
    }, 0);
    return () => window.clearTimeout(id);
  }, [refreshDailyState]);

  const handleRollover = useCallback(() => {
    void refreshDailyState();
  }, [refreshDailyState]);

  const countdown = useUtcCountdown(dailyData?.nextResetUtcIso, handleRollover);

  // Animation frame loop for continuous live stopwatch DOM updates (~100ms throttle, 0 React re-renders)
  useEffect(() => {
    let animId: number;
    let lastDrawnTenths = -1;
    const tick = () => {
      if (stopwatchRunningRef.current && !stopwatchPausedRef.current) {
        const cur =
          stopwatchAccumulatedMsRef.current +
          (performance.now() - stopwatchLastStartRef.current);
        const totalTenths = Math.floor(Math.max(0, cur) / 100);
        if (totalTenths !== lastDrawnTenths) {
          lastDrawnTenths = totalTenths;
          if (stopwatchElRef.current) {
            const tenths = totalTenths % 10;
            const totalSec = Math.floor(totalTenths / 10);
            const s = totalSec % 60;
            const m = Math.floor(totalSec / 60);
            stopwatchElRef.current.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
          }
        }
      }
      animId = requestAnimationFrame(tick);
    };
    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Visibility and window blur/focus handling to ensure fair timing
  useEffect(() => {
    const handlePause = () => {
      if (stopwatchRunningRef.current && !stopwatchPausedRef.current) {
        stopwatchAccumulatedMsRef.current +=
          performance.now() - stopwatchLastStartRef.current;
        stopwatchPausedRef.current = true;
      }
    };

    const handleResume = () => {
      if (stopwatchRunningRef.current && stopwatchPausedRef.current) {
        stopwatchLastStartRef.current = performance.now();
        stopwatchPausedRef.current = false;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handlePause();
      } else if (document.visibilityState === 'visible') {
        handleResume();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handlePause);
    window.addEventListener('focus', handleResume);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handlePause);
      window.removeEventListener('focus', handleResume);
    };
  }, []);

  const startStopwatchIfNeeded = useCallback(() => {
    if (!stopwatchRunningRef.current && stopwatchAccumulatedMsRef.current === 0) {
      stopwatchRunningRef.current = true;
      stopwatchPausedRef.current = false;
      stopwatchLastStartRef.current = performance.now();
    }
  }, []);

  const launchSession = useCallback(
    (run: DailyRun, nextMode: RunMode, initialStage: 0 | 1 | 2 = 0) => {
      setActiveRun(run);
      setMode(nextMode);
      setStageIndex(initialStage);
      setGameState('IDLE');
      aimAngleRef.current = -90;
      targetAngleRef.current = -90;
      isPointerActiveRef.current = false;
      keyboardBadgeUntilRef.current = 0;
      setLastShotAngleDeg(null);
      setStageShots([0, 0, 0]);
      setStageBounces([0, 0, 0]);
      setFlairAwarded(undefined);
      setIsNewRecord(false);
      setSwiftClear(false);
      setSpeedStats(undefined);
      stopwatchRunningRef.current = false;
      stopwatchPausedRef.current = false;
      stopwatchAccumulatedMsRef.current = 0;
      stopwatchLastStartRef.current = 0;
      setStopwatchElapsedMs(0);
      setScreen('play');
    },
    []
  );

  const handleAimStart = useCallback(() => {
    setHasInteracted(true);
    startStopwatchIfNeeded();
    setGameState((prev) => (prev === 'IDLE' ? 'AIMING' : prev));
  }, [startStopwatchIfNeeded]);

  const handleFire = useCallback(
    (finalAngleDeg: number) => {
      if (gameState !== 'IDLE' && gameState !== 'AIMING') return;
      const clamped = clampAngleDeg(finalAngleDeg);
      aimAngleRef.current = clamped;
      targetAngleRef.current = clamped;
      keyboardBadgeUntilRef.current = 0;
      setHasInteracted(true);
      startStopwatchIfNeeded();
      playLaunchPop();
      setStageShots((prev) => {
        const next: [number, number, number] = [prev[0], prev[1], prev[2]];
        next[stageIndex] += 1;
        return next;
      });
      setShotId((prev) => prev + 1);
      setGameState('FLIGHT');
    },
    [gameState, stageIndex, startStopwatchIfNeeded]
  );

  const handleInstantReset = useCallback(() => {
    if (gameState !== 'FLIGHT') return;
    playUiTap();
    setLastShotAngleDeg(aimAngleRef.current);
    setGameState('AIMING');
  }, [gameState]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'play' || isArchiveOpen || isPointerActiveRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const activeEl = document.activeElement;
      if (
        activeEl instanceof HTMLElement &&
        activeEl.closest('button, input, textarea, select, a, [role="button"]')
      ) {
        return;
      }

      const step = e.shiftKey ? 0.1 : 0.25;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (gameState !== 'IDLE' && gameState !== 'AIMING') return;
        e.preventDefault();
        handleAimStart();
        targetAngleRef.current = clampAngleDeg(targetAngleRef.current - step);
        keyboardBadgeUntilRef.current = performance.now() + 900;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (gameState !== 'IDLE' && gameState !== 'AIMING') return;
        e.preventDefault();
        handleAimStart();
        targetAngleRef.current = clampAngleDeg(targetAngleRef.current + step);
        keyboardBadgeUntilRef.current = performance.now() + 900;
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (gameState !== 'IDLE' && gameState !== 'AIMING') return;
        e.preventDefault();
        if (e.repeat) return;
        handleFire(aimAngleRef.current);
      } else if (e.key === 'r' || e.key === 'R' || e.key === 'Escape') {
        if (gameState !== 'FLIGHT') return;
        e.preventDefault();
        if (e.repeat) return;
        handleInstantReset();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    screen,
    isArchiveOpen,
    gameState,
    handleAimStart,
    handleFire,
    handleInstantReset,
  ]);

  const handleShotMiss = useCallback(
    (
      _reason: 'max_bounces' | 'out_of_bounds' | 'timeout',
      missedAngleDeg: number
    ) => {
      setLastShotAngleDeg(missedAngleDeg);
      setGameState('AIMING');
    },
    []
  );

  const handleStageClear = useCallback(
    (bounces: number) => {
      playStageClearFanfare();
      setLastClearBounces(bounces);
      setGameState('STAGE_CLEAR');

      const updatedBounces: [number, number, number] = [
        stageBounces[0],
        stageBounces[1],
        stageBounces[2],
      ];
      updatedBounces[stageIndex] = bounces;
      setStageBounces(updatedBounces);

      // On final stage clear, freeze stopwatch immediately at t0
      if (stageIndex === 2) {
        if (stopwatchRunningRef.current) {
          stopwatchRunningRef.current = false;
          if (!stopwatchPausedRef.current) {
            stopwatchAccumulatedMsRef.current +=
              performance.now() - stopwatchLastStartRef.current;
          }
          stopwatchPausedRef.current = true;
          setStopwatchElapsedMs(stopwatchAccumulatedMsRef.current);
        }
      }

      // Single-stage archive waits for explicit overlay action
      if (mode === 'archive') {
        return;
      }

      // Full run auto-advances after brief shatter celebration
      window.setTimeout(() => {
        if (stageIndex < 2) {
          const nextIdx: 0 | 1 | 2 = stageIndex === 0 ? 1 : 2;
          setStageIndex(nextIdx);
          aimAngleRef.current = -90;
          targetAngleRef.current = -90;
          keyboardBadgeUntilRef.current = 0;
          setLastShotAngleDeg(null);
          setGameState('IDLE');
        } else {
          // Run complete! Submit to backend
          const total = stageShots[0] + stageShots[1] + stageShots[2];
          const pureAim = total === 3 && stageShots.every((s) => s === 1);
          const finalElapsedMs = Math.round(stopwatchAccumulatedMsRef.current);

          void (async () => {
            try {
              const res = await submitRun({
                runId: activeRun.id,
                mode,
                stageShots,
                totalShots: total,
                pureAim,
                elapsedMs: finalElapsedMs,
              });
              setFlairAwarded(res.flairAwarded);
              setIsNewRecord(res.isNewRecord);
              setSwiftClear(res.swiftClear);
              setSpeedStats(res.speedStats);
              setDailyData((prev) =>
                prev
                  ? {
                      ...prev,
                      streak: res.streak,
                      stats: res.stats,
                      speedStats: res.speedStats,
                      archiveProgress:
                        res.archiveProgress ?? prev.archiveProgress ?? {},
                      todayAttempt:
                        mode === 'daily'
                          ? {
                              stageShots,
                              totalShots: total,
                              pureAim,
                              elapsedMs: finalElapsedMs,
                              swiftClear: res.swiftClear,
                            }
                          : prev.todayAttempt,
                    }
                  : prev
              );
            } catch {
              // Offline preview fallback
              const offlineSwift = finalElapsedMs <= activeRun.parTimeMs;
              setSwiftClear(offlineSwift);
            }
            setScreen('end');
          })();
        }
      }, 900);
    },
    [activeRun.id, activeRun.parTimeMs, mode, stageBounces, stageIndex, stageShots]
  );

  const handleSoundEvent = useCallback((evt: HitEvent, comboCount: number) => {
    if (evt.kind === 'target') {
      playTargetShatter(Math.max(1, comboCount));
    } else if (evt.kind === 'wall' || evt.kind === 'deflector') {
      playWallClack();
    } else if (evt.kind === 'portal') {
      playPortalWhoosh();
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = toggleAudioMute();
    setMuted(nextMuted);
  }, []);

  const handleBackToMenu = useCallback(() => {
    setScreen('start');
  }, []);

  if (screen === 'loading' || !dailyData) {
    return (
      <div className="w-screen h-[100dvh] flex items-center justify-center bg-[#0E1116] text-slate-300 overflow-hidden">
        <div className="text-sm font-bold tracking-wider uppercase animate-pulse">
          Loading Chainshot...
        </div>
      </div>
    );
  }

  const currentLevel = activeRun.stages[stageIndex];
  const currentTotalShots = stageShots[0] + stageShots[1] + stageShots[2];

  const totalArchiveStages = ALL_DAILY_RUNS.length * 3;
  const archiveMap = dailyData.archiveProgress ?? {};
  const clearedArchiveStages = ALL_DAILY_RUNS.reduce(
    (acc, run) =>
      acc + run.stages.filter((s) => Boolean(archiveMap[s.id])).length,
    0
  );

  return (
    <div className="w-screen h-[100dvh] overflow-hidden bg-[#0E1116] text-slate-100 touch-none select-none">
      {screen === 'start' && (
        <div className="w-full h-full flex items-center justify-center p-3">
          <div className="w-full max-w-[380px] bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-2xl flex flex-col items-center text-center gap-3">
            <ChamferedFrame
              variant="info"
              chamferPx={6}
              accentColor={dailyData.today.palette.accent}
              borderOpacity={0.42}
              contentClassName="px-3 py-1 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest"
            >
              <span
                style={{ backgroundColor: dailyData.today.palette.accent }}
                className="w-2 h-2 rounded-full"
              />
              <span style={{ color: dailyData.today.palette.accent }}>
                Daily Edition #{dailyData.dayIndex} • {dailyData.dayKey}
              </span>
            </ChamferedFrame>

            <div>
              <h1 className="text-3xl font-black tracking-tight text-white">
                CHAINSHOT
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {dailyData.stats.totalPlayers === 0
                  ? "0 Played Today • Be first to set today's record"
                  : `${dailyData.stats.totalPlayers} ${
                      dailyData.stats.totalPlayers === 1 ? 'Player' : 'Players'
                    } Today • Par ${(dailyData.today.parTimeMs / 1000).toFixed(0)}s`}
              </p>
              {isOffline && (
                <p className="text-[10px] font-mono text-amber-400/90 mt-0.5">
                  Offline Preview • Local UTC Run
                </p>
              )}
            </div>

            <div className="w-full grid grid-cols-2 gap-2 text-xs">
              <NotchedFrame
                variant="info"
                notchSize="md"
                accentColor={dailyData.today.palette.accent}
                borderOpacity={0.4}
                className="w-full"
                contentClassName="p-2.5 text-center"
              >
                <div className="text-[10px] text-slate-500 uppercase font-bold">
                  Streak
                </div>
                <div className="text-sm font-black text-orange-400 mt-0.5">
                  🔥 {dailyData.streak.current} Days
                </div>
              </NotchedFrame>
              <NotchedFrame
                variant="info"
                notchSize="md"
                accentColor={dailyData.today.palette.accent}
                borderOpacity={0.4}
                className="w-full"
                contentClassName="p-2.5 text-center"
              >
                <div className="text-[10px] text-slate-500 uppercase font-bold">
                  Daily Best
                </div>
                <div className="text-sm font-black text-white mt-0.5">
                  {dailyData.stats.recordShots !== null
                    ? `⚡ ${dailyData.stats.recordShots} Shots`
                    : '— Unclaimed'}
                </div>
              </NotchedFrame>
            </div>

            <ChamferedFrame
              variant="primary"
              chamferPx={10}
              accentColor={dailyData.today.palette.accent}
              onClick={() => {
                playUiTap();
                launchSession(dailyData.today, 'daily', 0);
              }}
              className="w-full shadow-lg"
              contentClassName="py-3.5 px-4 font-black text-sm uppercase tracking-wider text-center"
            >
              ▶{' '}
              {dailyData.todayAttempt
                ? "Replay Today's Run"
                : "Play Today's Run"}
            </ChamferedFrame>

            {dailyData.todayAttempt && (
              <ChamferedFrame
                variant="info"
                chamferPx={7}
                accentColor="#10B981"
                fillColor="#10B981"
                fillOpacity={0.12}
                borderOpacity={0.55}
                className="w-full"
                contentClassName="py-1.5 px-3 text-emerald-300 text-[11px] font-bold text-center"
              >
                ✓ Daily Cleared in {dailyData.todayAttempt.totalShots} shots
                {dailyData.todayAttempt.pureAim ? ' • 🎯 Pure Aim' : ''}
              </ChamferedFrame>
            )}

            <div className="w-full grid grid-cols-2 gap-2">
              <ChamferedFrame
                variant="secondary"
                chamferPx={8}
                accentColor={dailyData.today.palette.accent}
                onClick={() => {
                  playUiTap();
                  launchSession(dailyData.yesterday, 'yesterday', 0);
                }}
                className="w-full"
                contentClassName="py-2.5 px-2 text-xs font-bold text-slate-100 text-center truncate"
              >
                ⏪ Yesterday #{Math.max(1, dailyData.dayIndex - 1)}
              </ChamferedFrame>
              <ChamferedFrame
                variant="secondary"
                chamferPx={8}
                accentColor={dailyData.today.palette.accent}
                onClick={() => {
                  playUiTap();
                  setIsArchiveOpen(true);
                }}
                className="w-full"
                contentClassName="py-2.5 px-2 text-xs font-bold text-slate-100 text-center truncate"
              >
                📜 Archive ({clearedArchiveStages}/{totalArchiveStages})
              </ChamferedFrame>
            </div>

            <div className="text-[10px] font-mono text-slate-500">
              Next Run in {countdown} UTC
            </div>
          </div>
        </div>
      )}

      {screen === 'play' && (
        <div className="w-full h-full flex flex-col items-center justify-between px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] overflow-hidden">
          <StageHeader
            mode={mode}
            dayIndex={
              mode === 'yesterday'
                ? Math.max(1, dailyData.dayIndex - 1)
                : activeRun.dayIndex
            }
            stageIndex={stageIndex}
            stageTitle={currentLevel.title}
            stageShots={stageShots[stageIndex]}
            totalRunShots={currentTotalShots - stageShots[stageIndex]}
            elapsedMs={stopwatchElapsedMs}
            stopwatchRef={stopwatchElRef}
            palette={activeRun.palette}
            muted={muted}
            onToggleMute={handleToggleMute}
            onBack={handleBackToMenu}
          />

          {/* Fitted Portrait Arena Box */}
          <div
            ref={arenaContainerRef}
            className="flex-1 min-h-0 w-full flex items-center justify-center"
          >
            <div
              style={{ width: arenaBox.w, height: arenaBox.h }}
              className="relative shrink-0"
            >
              <ArenaCanvas
                level={currentLevel}
                palette={activeRun.palette}
                gameState={gameState}
                aimAngleRef={aimAngleRef}
                targetAngleRef={targetAngleRef}
                isPointerActiveRef={isPointerActiveRef}
                keyboardBadgeUntilRef={keyboardBadgeUntilRef}
                lastShotAngleDeg={lastShotAngleDeg}
                shotId={shotId}
                showOnboardingHint={!hasInteracted && stageIndex === 0}
                onAimStart={handleAimStart}
                onFire={handleFire}
                onReset={handleInstantReset}
                onStageClear={handleStageClear}
                onShotMiss={handleShotMiss}
                onSoundEvent={handleSoundEvent}
              />

              {/* Stage Clear Banner / Practice Archive Controls */}
              {gameState === 'STAGE_CLEAR' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/55 rounded-xl p-4">
                  <div className="w-full max-w-[260px] bg-slate-900 border border-slate-700 rounded-2xl p-4 text-center shadow-2xl">
                    <div
                      style={{ color: activeRun.palette.accent }}
                      className="text-xs font-black uppercase tracking-widest mb-1"
                    >
                      Stage {stageIndex + 1} Cleared
                    </div>
                    <div className="text-xl font-black text-white mb-1">
                      {stageShots[stageIndex]}{' '}
                      {stageShots[stageIndex] === 1 ? 'Shot' : 'Shots'}
                    </div>
                    <div className="text-xs text-slate-400 font-mono mb-3">
                      {lastClearBounces}{' '}
                      {lastClearBounces === 1 ? 'bounce' : 'bounces'}
                    </div>

                    {mode === 'archive' && (
                      <div className="flex flex-col gap-1.5">
                        <ChamferedFrame
                          variant="primary"
                          chamferPx={7}
                          accentColor={activeRun.palette.accent}
                          onClick={() => {
                            playUiTap();
                            launchSession(activeRun, 'archive', stageIndex);
                          }}
                          className="w-full"
                          contentClassName="py-2 px-3 font-black text-xs uppercase text-center"
                        >
                          ↺ Replay Stage
                        </ChamferedFrame>
                        {stageIndex < 2 && (
                          <ChamferedFrame
                            variant="secondary"
                            chamferPx={7}
                            accentColor={activeRun.palette.accent}
                            onClick={() => {
                              playUiTap();
                              const nextIdx: 0 | 1 | 2 = stageIndex === 0 ? 1 : 2;
                              launchSession(activeRun, 'archive', nextIdx);
                            }}
                            className="w-full"
                            contentClassName="py-2 px-3 text-white font-bold text-xs text-center"
                          >
                            Next Stage →
                          </ChamferedFrame>
                        )}
                        <ChamferedFrame
                          variant="secondary"
                          chamferPx={7}
                          accentColor={activeRun.palette.accent}
                          fillOpacity={0.07}
                          borderOpacity={0.55}
                          onClick={() => {
                            playUiTap();
                            setIsArchiveOpen(true);
                          }}
                          className="w-full"
                          contentClassName="py-2 px-3 text-slate-300 font-bold text-xs text-center"
                        >
                          Back to Archive
                        </ChamferedFrame>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {screen === 'end' && (
        <EndCard
          run={activeRun}
          mode={mode}
          dayIndex={
            mode === 'yesterday'
              ? Math.max(1, dailyData.dayIndex - 1)
              : dailyData.dayIndex
          }
          stageShots={stageShots}
          stageBounces={stageBounces}
          totalShots={currentTotalShots}
          pureAim={currentTotalShots === 3 && stageShots.every((s) => s === 1)}
          streak={dailyData.streak}
          flairAwarded={flairAwarded}
          isNewRecord={isNewRecord}
          stats={dailyData.stats}
          elapsedMs={stopwatchElapsedMs}
          swiftClear={swiftClear}
          speedStats={speedStats ?? dailyData.speedStats}
          parTimeMs={activeRun.parTimeMs}
          nextResetUtcIso={dailyData.nextResetUtcIso}
          onRollover={handleRollover}
          onPlayAgain={() => launchSession(activeRun, mode, 0)}
          onPlayYesterday={() => launchSession(dailyData.yesterday, 'yesterday', 0)}
          onOpenArchive={() => setIsArchiveOpen(true)}
        />
      )}

      <StageArchiveModal
        isOpen={isArchiveOpen}
        accentColor={
          screen === 'start'
            ? dailyData.today.palette.accent
            : activeRun.palette.accent
        }
        todayRunId={dailyData.today.id}
        yesterdayRunId={dailyData.yesterday.id}
        archiveProgress={dailyData.archiveProgress}
        onClose={() => setIsArchiveOpen(false)}
        onSelectArchiveStage={(run, idx) => launchSession(run, 'archive', idx)}
        onSelectYesterdayRun={() =>
          launchSession(dailyData.yesterday, 'yesterday', 0)
        }
      />
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
