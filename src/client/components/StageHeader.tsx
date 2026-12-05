import React from 'react';
import type { PaletteTheme, RunMode } from '../../shared/types.js';
import { playUiTap } from '../audio/soundEffects.js';
import { NotchedFrame } from './TacticalFrames.js';

export type StageHeaderProps = {
  mode: RunMode;
  dayIndex: number;
  stageIndex: 0 | 1 | 2;
  stageTitle: string;
  stageShots: number;
  totalRunShots: number;
  elapsedMs: number;
  stopwatchRef?: React.RefObject<HTMLSpanElement | null> | undefined;
  palette: PaletteTheme;
  muted: boolean;
  onToggleMute: () => void;
  onBack: () => void;
};

function formatStopwatch(elapsedMs: number): string {
  const safeMs = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
  const totalTenths = Math.floor(safeMs / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

const StageHeaderInner: React.FC<StageHeaderProps> = ({
  mode,
  dayIndex,
  stageIndex,
  stageTitle,
  stageShots,
  totalRunShots,
  elapsedMs,
  stopwatchRef,
  palette,
  muted,
  onToggleMute,
  onBack,
}) => {
  const modeLabel =
    mode === 'daily'
      ? `CHAINSHOT #${dayIndex}`
      : mode === 'yesterday'
        ? `YESTERDAY #${dayIndex}`
        : 'ARCHIVE';

  return (
    <div className="w-full max-w-[360px] flex items-center justify-between gap-1.5 px-1 pb-2 shrink-0 select-none">
      {/* Left: Back & Run Title */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <NotchedFrame
          variant="secondary"
          notchSize="sm"
          accentColor={palette.accent}
          ariaLabel="Back to menu"
          onClick={() => {
            playUiTap();
            onBack();
          }}
          className="w-8 h-8 shrink-0"
          contentClassName="flex items-center justify-center text-sm font-bold text-slate-100"
        >
          ‹
        </NotchedFrame>

        <div className="flex flex-col min-w-0">
          <span
            style={{ color: palette.accent }}
            className="text-[10px] font-black uppercase tracking-wider truncate"
          >
            {modeLabel}
          </span>
          <span className="text-xs font-bold text-white truncate">
            S{stageIndex + 1}: {stageTitle}
          </span>
        </div>
      </div>

      {/* Center: Stage Progression Pills (Hidden in single-stage archive) */}
      {mode !== 'archive' && (
        <div className="flex items-center gap-1 shrink-0">
          {[0, 1, 2].map((idx) => {
            const isCompleted = idx < stageIndex;
            const isCurrent = idx === stageIndex;
            if (isCompleted) {
              return (
                <NotchedFrame
                  key={idx}
                  variant="primary"
                  notchSize="xs"
                  accentColor={palette.target}
                  fillColor={palette.target}
                  className="w-6 h-6 shrink-0"
                  contentClassName="flex items-center justify-center text-[10px] font-black"
                >
                  ✓
                </NotchedFrame>
              );
            }
            if (isCurrent) {
              return (
                <NotchedFrame
                  key={idx}
                  variant="info"
                  notchSize="xs"
                  accentColor={palette.accent}
                  fillColor={palette.accent}
                  fillOpacity={0.22}
                  borderOpacity={1}
                  glow
                  className="w-6 h-6 shrink-0"
                  contentClassName="flex items-center justify-center text-[10px] font-black text-white"
                >
                  {idx + 1}
                </NotchedFrame>
              );
            }
            return (
              <NotchedFrame
                key={idx}
                variant="info"
                notchSize="xs"
                accentColor={palette.accent}
                borderOpacity={0.32}
                className="w-6 h-6 shrink-0"
                contentClassName="flex items-center justify-center text-[10px] font-black text-slate-500"
              >
                {idx + 1}
              </NotchedFrame>
            );
          })}
        </div>
      )}

      {/* Right: Stopwatch, Shot Counter & Audio Mute */}
      <div className="flex items-center gap-1 shrink-0">
        <NotchedFrame
          variant="info"
          notchSize="sm"
          accentColor={palette.accent}
          borderOpacity={0.38}
          className="h-8 shrink-0"
          contentClassName="px-1.5 flex items-center gap-1"
        >
          <span className="text-[10px] text-slate-400 select-none">⏱</span>
          <span
            ref={stopwatchRef}
            className="text-[10px] font-mono font-bold text-slate-200 tabular-nums leading-tight"
          >
            {formatStopwatch(elapsedMs)}
          </span>
        </NotchedFrame>

        <NotchedFrame
          variant="info"
          notchSize="sm"
          accentColor={palette.accent}
          borderOpacity={0.38}
          className="h-8 shrink-0"
          contentClassName="px-1.5 flex items-center justify-center"
        >
          <span className="text-[10px] font-mono font-bold text-slate-200 leading-tight whitespace-nowrap">
            {mode === 'archive'
              ? `Shot ${stageShots + 1}`
              : `Run ${totalRunShots + stageShots}`}
          </span>
        </NotchedFrame>

        <NotchedFrame
          variant="secondary"
          notchSize="sm"
          accentColor={palette.accent}
          ariaLabel={muted ? 'Unmute audio' : 'Mute audio'}
          onClick={onToggleMute}
          className="w-8 h-8 shrink-0"
          contentClassName="flex items-center justify-center text-xs text-slate-200"
        >
          {muted ? '🔇' : '🔊'}
        </NotchedFrame>
      </div>
    </div>
  );
};

export const StageHeader = React.memo(StageHeaderInner);
