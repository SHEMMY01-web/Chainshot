import React, { useEffect, useState } from 'react';
import type {
  CommunityStats,
  DailyRun,
  RunMode,
  SpeedStats,
} from '../../shared/types.js';
import { shareComment } from '../api/apiClient.js';
import { playUiTap } from '../audio/soundEffects.js';
import { useUtcCountdown } from '../hooks/useUtcCountdown.js';
import { ChamferedFrame, NotchedFrame } from './TacticalFrames.js';
import { RankEmblem } from './RankEmblem.js';

export type EndCardProps = {
  run: DailyRun;
  mode: RunMode;
  dayIndex: number;
  stageShots: [number, number, number];
  stageBounces: [number, number, number];
  totalShots: number;
  pureAim: boolean;
  streak: { current: number; best: number };
  flairAwarded?: string | undefined;
  isNewRecord: boolean;
  stats: CommunityStats;
  elapsedMs: number;
  swiftClear: boolean;
  speedStats?: SpeedStats | undefined;
  parTimeMs: number;
  nextResetUtcIso?: string | undefined;
  onRollover?: (() => void) | undefined;
  onPlayAgain: () => void;
  onPlayYesterday: () => void;
  onOpenArchive: () => void;
};

type PodiumStyle = {
  accent: string;
  fillOpacity: number;
  borderOpacity: number;
  glow: boolean;
  textColorClass: string;
};

function getPodiumStyle(
  rank: number,
  isUser: boolean,
  dailyAccent: string
): PodiumStyle {
  if (rank === 1) {
    return {
      accent: '#FFD166',
      fillOpacity: 0.1,
      borderOpacity: isUser ? 1 : 0.85,
      glow: true,
      textColorClass: 'text-[#FFD166]',
    };
  }
  if (rank === 2) {
    return {
      accent: '#CBD5E1',
      fillOpacity: 0.09,
      borderOpacity: isUser ? 1 : 0.78,
      glow: false,
      textColorClass: 'text-[#CBD5E1]',
    };
  }
  if (rank === 3) {
    return {
      accent: '#E09F67',
      fillOpacity: 0.09,
      borderOpacity: isUser ? 1 : 0.78,
      glow: false,
      textColorClass: 'text-[#E09F67]',
    };
  }
  if (isUser) {
    return {
      accent: '#22D3EE',
      fillOpacity: 0.12,
      borderOpacity: 0.75,
      glow: false,
      textColorClass: 'text-cyan-200',
    };
  }
  return {
    accent: dailyAccent,
    fillOpacity: 0,
    borderOpacity: 0.36,
    glow: false,
    textColorClass: 'text-slate-300',
  };
}

export const EndCard: React.FC<EndCardProps> = ({
  run,
  mode,
  dayIndex,
  stageShots,
  stageBounces,
  totalShots,
  pureAim,
  streak,
  flairAwarded,
  isNewRecord,
  stats,
  elapsedMs,
  swiftClear,
  speedStats,
  parTimeMs,
  nextResetUtcIso,
  onRollover,
  onPlayAgain,
  onPlayYesterday,
  onOpenArchive,
}) => {
  const countdown = useUtcCountdown(nextResetUtcIso, onRollover);
  const [shareState, setShareState] = useState<
    'idle' | 'posting' | 'shared' | 'error'
  >('idle');
  const [shareMsg, setShareMsg] = useState<string>('');

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--bankshot-accent',
      run.palette.accent
    );
  }, [run.palette.accent]);

  const playerBucket = Math.max(0, Math.min(9, totalShots - 3));
  const maxBucketVal = Math.max(1, ...stats.histogramBuckets);
  const isSwift = swiftClear || elapsedMs <= parTimeMs;
  const timeFormatted = `${(elapsedMs / 1000).toFixed(1)}s`;
  const parFormatted = `${(parTimeMs / 1000).toFixed(0)}s`;

  const handleShare = async () => {
    playUiTap();
    if (shareState === 'posting' || shareState === 'shared') return;
    setShareState('posting');
    try {
      const res = await shareComment({
        runId: run.id,
        dayIndex,
        stageShots,
        stageBounces,
        totalShots,
        pureAim,
        streak: streak.current,
        elapsedMs: Math.round(elapsedMs),
        swiftClear: isSwift,
        percentile: speedStats?.percentile,
        speedRank: speedStats?.userRank,
      });
      if (res.success) {
        setShareState('shared');
        setShareMsg(res.message);
      } else {
        setShareState('error');
        setShareMsg(res.message);
      }
    } catch {
      setShareState('error');
      setShareMsg('Comments are only posted inside Reddit.');
    }
  };

  return (
    <div className="w-full h-full flex items-center justify-center p-2 bg-[#0E1116] text-slate-100 overflow-hidden select-none">
      <div className="w-full max-w-[380px] max-h-[96dvh] overflow-y-auto bg-slate-900/90 border border-slate-800 rounded-2xl p-2.5 shadow-2xl flex flex-col gap-1.5">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1">
              <span
                style={{ color: run.palette.accent }}
                className="text-[11px] font-black uppercase tracking-wider"
              >
                {mode === 'daily'
                  ? `CHAINSHOT #${dayIndex}`
                  : `YESTERDAY #${dayIndex}`}
              </span>
              {pureAim && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-700/60 text-emerald-300 text-[10px] font-bold">
                  🎯 Pure Aim
                </span>
              )}
              {isSwift && (
                <span className="px-1.5 py-0.5 rounded-full bg-cyan-950/90 border border-cyan-500/60 text-cyan-300 text-[10px] font-bold">
                  ⚡ Swift Clear
                </span>
              )}
              {isNewRecord && mode === 'daily' && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-950/90 border border-amber-600/60 text-amber-300 text-[10px] font-bold">
                  🏆 Record
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-2 mt-0.5">
              <h2 className="text-lg font-black text-white leading-tight">
                {totalShots} {totalShots === 1 ? 'Shot' : 'Shots'}
              </h2>
              <span className="text-sm font-mono font-bold text-slate-300">
                • {timeFormatted}
              </span>
              <span className="text-[10px] font-mono text-slate-500">
                (Par: {parFormatted})
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-xs font-bold text-orange-400">
              🔥 {streak.current}-Day Streak
            </div>
            <div className="text-[10px] text-slate-400">
              Best: {streak.best}d
            </div>
          </div>
        </div>

        {/* Flair Award Banner */}
        {flairAwarded && (
          <ChamferedFrame
            variant="info"
            chamferPx={6}
            accentColor="#FFD166"
            fillColor="#FFD166"
            fillOpacity={0.1}
            borderOpacity={0.5}
            className="w-full shrink-0"
            contentClassName="px-2.5 py-1 text-amber-300 text-[11px] font-semibold flex items-center justify-between"
          >
            <span>🏅 Subreddit Flair Earned</span>
            <span className="font-black">{flairAwarded}</span>
          </ChamferedFrame>
        )}

        {/* 3-Stage Breakdown Grid (Short Notched Frames) */}
        <div className="grid grid-cols-3 gap-1.5 shrink-0">
          {stageShots.map((shots, idx) => (
            <NotchedFrame
              key={idx}
              variant="info"
              notchSize="md"
              accentColor={run.palette.accent}
              borderOpacity={0.4}
              className="w-full"
              contentClassName="py-1 px-1.5 text-center"
            >
              <div className="text-[10px] text-slate-400 font-bold uppercase leading-tight">
                Stage {idx + 1}
              </div>
              <div
                style={{ color: run.palette.accent }}
                className="text-sm font-black leading-tight"
              >
                {shots} {shots === 1 ? 'shot' : 'shots'}
              </div>
              <div className="text-[10px] text-slate-500 font-mono leading-tight">
                {stageBounces[idx]}{' '}
                {stageBounces[idx] === 1 ? 'bounce' : 'bounces'}
              </div>
            </NotchedFrame>
          ))}
        </div>

        {/* Top 5 Fastest Clears Leaderboard (Chamfered Rows + Top-3 Emblems) */}
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-xl p-1.5 shrink-0">
          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1 px-0.5">
            <span className="font-bold uppercase tracking-wider flex items-center gap-1">
              🏆 Top 5 Fastest Clears
            </span>
            {speedStats?.totalFinishers === 1 ? (
              <span className="font-mono text-amber-300 font-bold">
                New Record!
              </span>
            ) : speedStats?.percentile ? (
              <span className="font-mono text-cyan-400 font-bold">
                Top {speedStats.percentile}%
              </span>
            ) : speedStats?.totalFinishers ? (
              <span className="font-mono text-slate-400">
                {speedStats.totalFinishers} Finishers
              </span>
            ) : null}
          </div>

          {speedStats && speedStats.topFastest.length > 0 ? (
            <div className="flex flex-col gap-1">
              {speedStats.topFastest.slice(0, 5).map((entry) => {
                const isUser = speedStats.userRank === entry.rank;
                const podium = getPodiumStyle(
                  entry.rank,
                  isUser,
                  run.palette.accent
                );
                const timeSecStr = `${(entry.elapsedMs / 1000).toFixed(1)}s`;
                return (
                  <ChamferedFrame
                    key={`${entry.rank}-${entry.username}`}
                    variant="info"
                    chamferPx={5}
                    accentColor={podium.accent}
                    fillColor={podium.accent}
                    fillOpacity={
                      podium.fillOpacity > 0 ? podium.fillOpacity : undefined
                    }
                    borderOpacity={podium.borderOpacity}
                    glow={podium.glow}
                    className="w-full"
                    contentClassName={`flex items-center justify-between px-2 py-0.5 min-h-[24px] text-xs font-mono ${podium.textColorClass} ${
                      isUser || entry.rank <= 3 ? 'font-bold' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      {entry.rank <= 3 ? (
                        <RankEmblem rank={entry.rank} />
                      ) : (
                        <span className="w-5 text-center font-bold text-slate-500 shrink-0">
                          #{entry.rank}
                        </span>
                      )}
                      <span className="truncate">{entry.username}</span>
                      {isUser && (
                        <span className="text-[9px] px-1 py-0 rounded bg-cyan-900/90 text-cyan-200 shrink-0">
                          YOU
                        </span>
                      )}
                    </div>
                    <span className="tabular-nums font-bold shrink-0 pl-2">
                      {timeSecStr}
                    </span>
                  </ChamferedFrame>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-center text-slate-500 py-1.5">
              No speedrun times recorded yet.
            </div>
          )}

          {speedStats?.userRank && speedStats.userRank > 5 && (
            <ChamferedFrame
              variant="info"
              chamferPx={5}
              accentColor="#22D3EE"
              fillColor="#22D3EE"
              fillOpacity={0.1}
              borderOpacity={0.65}
              className="w-full mt-1"
              contentClassName="flex items-center justify-between text-xs font-mono text-cyan-300 px-2 py-0.5 min-h-[24px]"
            >
              <span>Your Standing</span>
              <span>
                #{speedStats.userRank} ({(elapsedMs / 1000).toFixed(1)}s)
              </span>
            </ChamferedFrame>
          )}
        </div>

        {/* Community Histogram */}
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-xl p-1.5 shrink-0">
          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
            <span className="font-bold uppercase tracking-wider">
              Subreddit Shots ({stats.totalPlayers})
            </span>
            <span className="font-mono text-slate-300">
              Daily Best:{' '}
              <strong className="text-white">
                {stats.recordShots !== null ? stats.recordShots : '--'}
              </strong>
            </span>
          </div>

          <div className="h-10 flex items-end gap-1 pt-0.5">
            {stats.histogramBuckets.map((count, idx) => {
              const heightPct = Math.max(
                8,
                Math.round((count / maxBucketVal) * 100)
              );
              const isPlayer = idx === playerBucket;
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center justify-end h-full gap-0.5"
                >
                  <div
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: isPlayer
                        ? run.palette.accent
                        : '#334155',
                    }}
                    className={`w-full rounded-t transition-all ${
                      isPlayer ? 'shadow-sm' : 'opacity-70'
                    }`}
                  />
                  <span
                    className={`text-[9px] font-mono leading-none ${
                      isPlayer ? 'text-white font-black' : 'text-slate-500'
                    }`}
                  >
                    {idx === 9 ? '12+' : idx + 3}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Share to Comments (Primary Chamfered CTA) */}
        <ChamferedFrame
          variant="primary"
          chamferPx={8}
          accentColor={
            shareState === 'shared' ? '#10B981' : run.palette.accent
          }
          fillColor={shareState === 'shared' ? '#059669' : run.palette.accent}
          onClick={() => void handleShare()}
          disabled={shareState === 'posting' || shareState === 'shared'}
          className="w-full shrink-0"
          contentClassName="py-2 px-3 font-black text-xs uppercase tracking-wider text-center"
        >
          {shareState === 'posting'
            ? 'Posting Scorecard...'
            : shareState === 'shared'
              ? '✓ Shared Scorecard to Comments'
              : '💬 Share Scorecard to Comments'}
        </ChamferedFrame>

        {shareMsg && (
          <div className="text-[11px] text-center text-slate-400 leading-tight shrink-0">
            {shareMsg}
          </div>
        )}

        {/* Secondary Action Bar (Chamfered Secondary Buttons) */}
        <div className="grid grid-cols-3 gap-1.5 pt-0.5 shrink-0">
          <ChamferedFrame
            variant="secondary"
            chamferPx={6}
            accentColor={run.palette.accent}
            onClick={() => {
              playUiTap();
              onPlayAgain();
            }}
            className="w-full"
            contentClassName="py-1.5 px-1.5 text-slate-100 text-[11px] font-bold text-center truncate"
          >
            ↺ Replay
          </ChamferedFrame>
          <ChamferedFrame
            variant="secondary"
            chamferPx={6}
            accentColor={run.palette.accent}
            onClick={() => {
              playUiTap();
              onPlayYesterday();
            }}
            className="w-full"
            contentClassName="py-1.5 px-1.5 text-slate-100 text-[11px] font-bold text-center truncate"
          >
            ⏪ Yesterday
          </ChamferedFrame>
          <ChamferedFrame
            variant="secondary"
            chamferPx={6}
            accentColor={run.palette.accent}
            onClick={() => {
              playUiTap();
              onOpenArchive();
            }}
            className="w-full"
            contentClassName="py-1.5 px-1.5 text-slate-100 text-[11px] font-bold text-center truncate"
          >
            📜 Archive
          </ChamferedFrame>
        </div>

        {nextResetUtcIso && (
          <div className="text-[10px] font-mono text-center text-slate-500 shrink-0">
            Next Run in {countdown} UTC
          </div>
        )}
      </div>
    </div>
  );
};
