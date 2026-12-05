import React, { useLayoutEffect, useRef, useState } from 'react';

export type TacticalFrameVariant = 'info' | 'secondary' | 'primary';
export type NotchedFrameSize = 'xs' | 'sm' | 'md';

export type TacticalFrameBaseProps = {
  variant?: TacticalFrameVariant | undefined;
  accentColor?: string | undefined;
  fillColor?: string | undefined;
  fillOpacity?: number | undefined;
  borderOpacity?: number | undefined;
  glow?: boolean | undefined;
  className?: string | undefined;
  contentClassName?: string | undefined;
  style?: React.CSSProperties | undefined;
  onClick?: React.MouseEventHandler<HTMLButtonElement> | undefined;
  disabled?: boolean | undefined;
  type?: 'button' | 'submit' | 'reset' | undefined;
  ariaLabel?: string | undefined;
  title?: string | undefined;
  children: React.ReactNode;
};

export type NotchedFrameProps = TacticalFrameBaseProps & {
  notchSize?: NotchedFrameSize | undefined;
};

export type ChamferedFrameProps = TacticalFrameBaseProps & {
  chamferPx?: number | undefined;
};

type Point2D = [number, number];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(255, 183, 3, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

type FrameColors = {
  background: string;
  stroke: string;
  strokeOpacity: number;
  strokeWidth: number;
  textColor?: string | undefined;
};

function resolveFrameColors(
  variant: TacticalFrameVariant,
  accentColor: string,
  fillColor: string | undefined,
  fillOpacity: number | undefined,
  borderOpacity: number | undefined,
  hovered: boolean
): FrameColors {
  if (variant === 'primary') {
    return {
      background: fillColor ?? accentColor,
      stroke: accentColor,
      strokeOpacity: borderOpacity ?? 1,
      strokeWidth: 1.25,
      textColor: '#0E1116',
    };
  }

  if (variant === 'secondary') {
    const bgAlpha = fillOpacity ?? (hovered ? 0.22 : 0.12);
    const strokeAlpha = borderOpacity ?? (hovered ? 1 : 0.88);
    return {
      background: hexToRgba(fillColor ?? accentColor, bgAlpha),
      stroke: accentColor,
      strokeOpacity: strokeAlpha,
      strokeWidth: 1.25,
    };
  }

  const background =
    fillOpacity !== undefined
      ? hexToRgba(fillColor ?? accentColor, fillOpacity)
      : 'rgba(0, 0, 0, 0.35)';
  return {
    background,
    stroke: accentColor,
    strokeOpacity: borderOpacity ?? 0.4,
    strokeWidth: 1.15,
  };
}

function buildNotchedPoints(
  w: number,
  h: number,
  notchSize: NotchedFrameSize,
  inset: number
): Point2D[] {
  const minDim = Math.min(w, h);
  const baseCorner = notchSize === 'xs' ? 3 : notchSize === 'sm' ? 4 : 5;
  const c = Math.min(baseCorner, Math.floor(minDim * 0.25));
  const k = c + 0.414 * inset;

  const baseDepth = notchSize === 'xs' ? 1.5 : notchSize === 'sm' ? 2 : 2.5;
  const cx = w / 2;
  const cy = h / 2;

  const maxHorizNotchOuter = Math.max(0, cx - k - 2);
  const nwInner = Math.max(3, Math.min(w * 0.16, 18));
  const nwOuter = nwInner + baseDepth;
  const hasHorizNotch = nwOuter <= maxHorizNotchOuter;

  const sideDepth = h >= 38 ? baseDepth : h >= 28 ? 1.5 : 0;
  const maxVertNotchOuter = Math.max(0, cy - k - 2);
  const nhInner = Math.max(2.5, Math.min(h * 0.15, 13));
  const nhOuter = nhInner + sideDepth;
  const hasVertNotch = sideDepth > 0 && nhOuter <= maxVertNotchOuter;

  const pts: Point2D[] = [];

  pts.push([inset, k], [k, inset]);

  if (hasHorizNotch) {
    pts.push(
      [cx - nwOuter, inset],
      [cx - nwInner, inset + baseDepth],
      [cx + nwInner, inset + baseDepth],
      [cx + nwOuter, inset]
    );
  }

  pts.push([w - k, inset], [w - inset, k]);

  if (hasVertNotch) {
    pts.push(
      [w - inset, cy - nhOuter],
      [w - inset - sideDepth, cy - nhInner],
      [w - inset - sideDepth, cy + nhInner],
      [w - inset, cy + nhOuter]
    );
  }

  pts.push([w - inset, h - k], [w - k, h - inset]);

  if (hasHorizNotch) {
    pts.push(
      [cx + nwOuter, h - inset],
      [cx + nwInner, h - inset - baseDepth],
      [cx - nwInner, h - inset - baseDepth],
      [cx - nwOuter, h - inset]
    );
  }

  pts.push([k, h - inset], [inset, h - k]);

  if (hasVertNotch) {
    pts.push(
      [inset, cy + nhOuter],
      [inset + sideDepth, cy + nhInner],
      [inset + sideDepth, cy - nhInner],
      [inset, cy - nhOuter]
    );
  }

  return pts;
}

function buildChamferedPoints(
  w: number,
  h: number,
  chamferPx: number,
  inset: number
): Point2D[] {
  const c = Math.min(chamferPx, Math.floor(Math.min(w, h) * 0.42));
  const k = c + 0.414 * inset;
  return [
    [inset, k],
    [k, inset],
    [w - inset, inset],
    [w - inset, h - k],
    [w - k, h - inset],
    [inset, h - inset],
  ];
}

function pointsToSvgPath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  return (
    pts
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
      .join(' ') + ' Z'
  );
}

function pointsToCssPolygon(pts: Point2D[]): string {
  return `polygon(${pts.map(([x, y]) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(', ')})`;
}

type TacticalFrameShellProps = TacticalFrameBaseProps & {
  fallbackClipPath: string;
  buildPolygon: (w: number, h: number, inset: number) => Point2D[];
};

const TacticalFrameShell: React.FC<TacticalFrameShellProps> = ({
  variant = 'info',
  accentColor = '#FFB703',
  fillColor,
  fillOpacity,
  borderOpacity,
  glow = false,
  className = '',
  contentClassName = '',
  style,
  onClick,
  disabled = false,
  type = 'button',
  ariaLabel,
  title,
  fallbackClipPath,
  buildPolygon,
  children,
}) => {
  const isInteractive = Boolean(onClick);
  const [hovered, setHovered] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const divRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const el = isInteractive ? btnRef.current : divRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width * 10) / 10;
      const h = Math.round(rect.height * 10) / 10;
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isInteractive]);

  const colors = resolveFrameColors(
    variant,
    accentColor,
    fillColor,
    fillOpacity,
    borderOpacity,
    hovered && !disabled
  );

  const hasSize = size.w > 4 && size.h > 4;
  const clipPath = hasSize
    ? pointsToCssPolygon(buildPolygon(size.w, size.h, 0))
    : fallbackClipPath;
  const svgPath = hasSize
    ? pointsToSvgPath(buildPolygon(size.w, size.h, colors.strokeWidth / 2))
    : '';

  const sharedStyle: React.CSSProperties = {
    backgroundColor: colors.background,
    color: colors.textColor,
    clipPath,
    ...style,
  };

  const interactiveClasses = isInteractive
    ? disabled
      ? 'cursor-default opacity-75'
      : variant === 'primary'
        ? 'cursor-pointer hover:opacity-90 active:scale-[0.98] transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]'
        : 'cursor-pointer active:scale-[0.97] transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]'
    : 'cursor-default';

  const content = (
    <>
      {svgPath && (
        <svg
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w} ${size.h}`}
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
          style={
            glow
              ? { filter: `drop-shadow(0 0 4px ${hexToRgba(accentColor, 0.55)})` }
              : undefined
          }
        >
          <path
            d={svgPath}
            fill="none"
            stroke={colors.stroke}
            strokeOpacity={colors.strokeOpacity}
            strokeWidth={colors.strokeWidth}
            strokeLinejoin="miter"
          />
        </svg>
      )}
      <div className={`relative z-10 w-full h-full ${contentClassName}`}>
        {children}
      </div>
    </>
  );

  if (isInteractive) {
    return (
      <button
        ref={btnRef}
        type={type}
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        title={title}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={sharedStyle}
        className={`relative overflow-hidden ${interactiveClasses} ${className}`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      ref={divRef}
      aria-label={ariaLabel}
      title={title}
      style={sharedStyle}
      className={`relative overflow-hidden ${interactiveClasses} ${className}`}
    >
      {content}
    </div>
  );
};

export const NotchedFrame: React.FC<NotchedFrameProps> = ({
  notchSize = 'md',
  ...rest
}) => {
  const c = notchSize === 'xs' ? 3 : notchSize === 'sm' ? 4 : 5;
  const fallbackClipPath = `polygon(0 ${c}px, ${c}px 0, calc(100% - ${c}px) 0, 100% ${c}px, 100% calc(100% - ${c}px), calc(100% - ${c}px) 100%, ${c}px 100%, 0 calc(100% - ${c}px))`;

  return (
    <TacticalFrameShell
      {...rest}
      fallbackClipPath={fallbackClipPath}
      buildPolygon={(w, h, inset) =>
        buildNotchedPoints(w, h, notchSize, inset)
      }
    />
  );
};

export const ChamferedFrame: React.FC<ChamferedFrameProps> = ({
  chamferPx = 8,
  ...rest
}) => {
  const fallbackClipPath = `polygon(0 ${chamferPx}px, ${chamferPx}px 0, 100% 0, 100% calc(100% - ${chamferPx}px), calc(100% - ${chamferPx}px) 100%, 0 100%)`;

  return (
    <TacticalFrameShell
      {...rest}
      fallbackClipPath={fallbackClipPath}
      buildPolygon={(w, h, inset) =>
        buildChamferedPoints(w, h, chamferPx, inset)
      }
    />
  );
};
