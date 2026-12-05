import { useEffect, useState } from 'react';

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function useUtcCountdown(
  nextResetUtcIso: string | undefined,
  onRollover?: () => void
): string {
  const [label, setLabel] = useState<string>(() => {
    if (!nextResetUtcIso) return '00:00:00';
    return formatCountdown(Date.parse(nextResetUtcIso) - Date.now());
  });

  useEffect(() => {
    if (!nextResetUtcIso) return;
    const targetMs = Date.parse(nextResetUtcIso);
    if (!Number.isFinite(targetMs)) return;

    let rolledOver = false;
    const update = () => {
      const remaining = targetMs - Date.now();
      setLabel(formatCountdown(remaining));
      if (remaining <= 0 && !rolledOver) {
        rolledOver = true;
        onRollover?.();
      }
    };

    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [nextResetUtcIso, onRollover]);

  return label;
}
