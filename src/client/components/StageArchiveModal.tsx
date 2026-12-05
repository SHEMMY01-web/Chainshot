import React from 'react';
import type { ArchiveProgress, DailyRun } from '../../shared/types.js';
import { ALL_DAILY_RUNS } from '../../shared/levels.js';
import { playUiTap } from '../audio/soundEffects.js';
import { ChamferedFrame, NotchedFrame } from './TacticalFrames.js';

export type StageArchiveModalProps = {
  isOpen: boolean;
  accentColor?: string | undefined;
  todayRunId?: string | undefined;
  yesterdayRunId?: string | undefined;
  archiveProgress?: ArchiveProgress | undefined;
  onClose: () => void;
  onSelectArchiveStage: (run: DailyRun, stageIndex: 0 | 1 | 2) => void;
  onSelectYesterdayRun: () => void;
};

export const StageArchiveModal: React.FC<StageArchiveModalProps> = ({
  isOpen,
  accentColor = '#FFB703',
  todayRunId,
  yesterdayRunId,
  archiveProgress = {},
  onClose,
  onSelectArchiveStage,
  onSelectYesterdayRun,
}) => {
  if (!isOpen) return null;

  const totalStages = ALL_DAILY_RUNS.length * 3;
  const clearedCount = ALL_DAILY_RUNS.reduce(
    (acc, run) =>
      acc + run.stages.filter((s) => Boolean(archiveProgress[s.id])).length,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 select-none">
      <div className="w-full max-w-[380px] max-h-[88dvh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 shrink-0">
          <div>
            <h3 className="text-sm font-black text-white">
              Stage Archive ({clearedCount}/{totalStages})
            </h3>
            <p className="text-[11px] text-slate-400">
              Practice any of the {totalStages} handcrafted stages
            </p>
          </div>
          <NotchedFrame
            variant="secondary"
            notchSize="sm"
            accentColor={accentColor}
            ariaLabel="Close archive"
            onClick={() => {
              playUiTap();
              onClose();
            }}
            className="w-8 h-8 shrink-0"
            contentClassName="flex items-center justify-center text-slate-200 font-bold text-sm"
          >
            ✕
          </NotchedFrame>
        </div>

        {/* Quick Yesterday Run Banner */}
        <div className="px-3 pt-3 shrink-0">
          <ChamferedFrame
            variant="secondary"
            chamferPx={8}
            accentColor={accentColor}
            onClick={() => {
              playUiTap();
              onSelectYesterdayRun();
              onClose();
            }}
            className="w-full"
            contentClassName="py-2 px-3 flex items-center justify-between text-xs font-bold text-slate-100"
          >
            <span>⏪ Play Yesterday&apos;s Full 3-Stage Run</span>
            <span style={{ color: accentColor }}>▶</span>
          </ChamferedFrame>
        </div>

        {/* Scrollable Runs List (All 14 Runs) */}
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
          {ALL_DAILY_RUNS.map((run) => {
            const isToday = run.id === todayRunId;
            const isYesterday = run.id === yesterdayRunId;
            return (
              <div
                key={run.id}
                className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      style={{ backgroundColor: run.palette.accent }}
                      className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                    />
                    <span className="text-xs font-bold text-white truncate">
                      Run #{run.dayIndex} • {run.palette.name}
                    </span>
                  </div>
                  {isToday && (
                    <span
                      style={{ color: run.palette.accent }}
                      className="text-[9px] font-black uppercase tracking-wider shrink-0"
                    >
                      TODAY
                    </span>
                  )}
                  {!isToday && isYesterday && (
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 shrink-0">
                      YESTERDAY
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {run.stages.map((stage, idx) => {
                    const stageIdx: 0 | 1 | 2 = idx === 0 ? 0 : idx === 1 ? 1 : 2;
                    const best = archiveProgress[stage.id];
                    return (
                      <NotchedFrame
                        key={stage.id}
                        variant="secondary"
                        notchSize="sm"
                        accentColor={run.palette.accent}
                        fillOpacity={best ? 0.16 : 0.09}
                        borderOpacity={best ? 0.9 : 0.65}
                        onClick={() => {
                          playUiTap();
                          onSelectArchiveStage(run, stageIdx);
                          onClose();
                        }}
                        className="w-full"
                        contentClassName="p-2 text-left"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            style={{ color: run.palette.accent }}
                            className="text-[10px] font-black uppercase"
                          >
                            S{stage.stage}
                          </span>
                          {best && (
                            <span className="text-[9px] font-mono font-bold text-emerald-300">
                              ✓{best.bestShots}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-200 truncate">
                          {stage.title}
                        </div>
                      </NotchedFrame>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
