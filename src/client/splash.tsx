import './index.css';

import React, { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import {
  getDailyRunByTimestamp,
  getEditionNumber,
  getUtcDayKey,
} from '../shared/levels.js';
import type { DailyRun } from '../shared/types.js';
import { fetchDailyState } from './api/apiClient.js';
import { ChamferedFrame } from './components/TacticalFrames.js';

export const Splash: React.FC = () => {
  const [today, setToday] = useState<DailyRun>(() =>
    getDailyRunByTimestamp(Date.now())
  );
  const [dayIndex, setDayIndex] = useState<number>(() =>
    getEditionNumber(Date.now())
  );
  const [dayKey, setDayKey] = useState<string>(() => getUtcDayKey(Date.now()));
  const [totalPlayers, setTotalPlayers] = useState<number>(0);
  const [recordShots, setRecordShots] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchDailyState()
      .then((res) => {
        if (!active) return;
        setToday(res.today);
        setDayIndex(res.dayIndex);
        setDayKey(res.dayKey);
        setTotalPlayers(res.stats.totalPlayers);
        setRecordShots(res.stats.recordShots);
      })
      .catch(() => {
        // Offline / standalone fallback uses dynamic UTC run
      });
    return () => {
      active = false;
    };
  }, []);

  const { palette } = today;
  const stage1 = today.stages[0];

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--bankshot-accent',
      palette.accent
    );
  }, [palette.accent]);

  const statusLine =
    totalPlayers === 0
      ? "0 Played Today • Be first to set today's record"
      : `${totalPlayers} ${totalPlayers === 1 ? 'Player' : 'Players'} Today${
          recordShots !== null ? ` • Best: ${recordShots} Shots` : ''
        }`;

  return (
    <div
      style={{ backgroundColor: palette.bg }}
      className="flex flex-col items-center justify-between w-full h-full p-4 text-slate-100 select-none overflow-hidden"
    >
      {/* Top Status Strip (Live Dynamic Edition + UTC Date) */}
      <ChamferedFrame
        variant="info"
        chamferPx={6}
        accentColor={palette.accent}
        borderOpacity={0.42}
        className="shrink-0"
        contentClassName="px-3 py-1 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest"
      >
        <span style={{ color: palette.accent }}>●</span>
        <span style={{ color: palette.accent }}>
          Chainshot #{dayIndex} • {dayKey}
        </span>
      </ChamferedFrame>

      {/* Live Miniature SVG Preview of Today's Stage 1 */}
      <div className="flex flex-col items-center text-center my-auto">
        <svg
          width="72"
          height="104"
          viewBox="0 0 360 580"
          className="mb-1.5"
          aria-hidden="true"
        >
          <rect
            x="6"
            y="6"
            width="348"
            height="568"
            rx="16"
            fill="rgba(0,0,0,0.28)"
            stroke={palette.wall}
            strokeWidth="10"
          />
          {stage1.deflectors.map((d) => (
            <line
              key={d.id}
              x1={d.p1.x}
              y1={d.p1.y}
              x2={d.p2.x}
              y2={d.p2.y}
              stroke={palette.deflector}
              strokeWidth="10"
              strokeLinecap="round"
            />
          ))}
          {stage1.targets.map((t) => (
            <circle
              key={t.id}
              cx={t.pos.x}
              cy={t.pos.y}
              r={t.radius}
              fill={t.hp > 1 ? palette.targetArmored : palette.target}
            />
          ))}
          <circle cx={180} cy={520} r={14} fill={palette.ball} />
        </svg>

        <h1 className="text-2xl font-black tracking-tight text-white mb-0.5">
          CHAINSHOT
        </h1>
        <p className="text-[11px] text-slate-400 max-w-[280px] leading-snug">
          {statusLine}
        </p>
      </div>

      {/* Primary Launch Button (Primary Chamfered CTA) */}
      <div className="w-full max-w-[300px] pb-1 shrink-0">
        <ChamferedFrame
          variant="primary"
          chamferPx={9}
          accentColor={palette.accent}
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="w-full shadow-lg"
          contentClassName="py-3 px-4 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2"
        >
          <span>▶</span>
          <span>Play Today&apos;s Chainshot</span>
        </ChamferedFrame>
      </div>
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <Splash />
    </StrictMode>
  );
}
