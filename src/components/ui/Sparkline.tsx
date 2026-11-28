import React, { useId } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { formatPersianNumber } from '../../domain/formatters';

export type SparklineTone = 'brand' | 'success' | 'warning' | 'danger' | 'violet' | 'white';

const STROKE_MAP: Record<SparklineTone, string> = {
  brand: '#2563EB',
  success: '#0D9488',
  warning: '#D97706',
  danger: '#E11D48',
  violet: '#7C3AED',
  white: '#FFFFFF',
};

export interface SparklineProps {
  data: number[];
  tone?: SparklineTone;
  width?: number;
  height?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Lightweight, responsive SVG sparkline with soft gradient fill and endpoint highlight.
 */
export function Sparkline({
  data,
  tone = 'brand',
  width = 88,
  height = 30,
  className = '',
  ariaLabel,
}: SparklineProps) {
  const gradId = useId();
  const safeData = data.length >= 2 ? data : [0, data[0] ?? 0];
  const min = Math.min(...safeData);
  const max = Math.max(...safeData);
  const span = max - min || 1;
  const padX = 3;
  const padY = 4;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = safeData.map((val, idx) => {
    const x = padX + (idx / (safeData.length - 1)) * innerW;
    const y = padY + innerH - ((val - min) / span) * innerH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePoints = coords.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPoints = `${coords[0].x},${height - 1} ${linePoints} ${coords[coords.length - 1].x},${height - 1}`;
  const last = coords[coords.length - 1];
  const stroke = STROKE_MAP[tone];
  const isWhite = tone === 'white';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={`shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={isWhite ? '0.35' : '0.24'} />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#${gradId})`} />
      <polyline
        points={linePoints}
        fill="none"
        stroke={stroke}
        strokeWidth={isWhite ? '2.1' : '2'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="2.6" fill={stroke} />
    </svg>
  );
}

export interface KpiMetricCardProps {
  label: string;
  value: string;
  caption?: string;
  deltaPercent?: number;
  deltaDirection?: 'up' | 'down' | 'flat';
  deltaGoodWhenUp?: boolean;
  deltaContext?: string;
  sparkline?: number[];
  sparklineTone?: SparklineTone;
  valueToneClass?: string;
  footerAction?: React.ReactNode;
  variant?: 'default' | 'hero';
  icon?: React.ReactNode;
  iconToneClass?: string;
}

export function KpiMetricCard({
  label,
  value,
  caption,
  deltaPercent,
  deltaDirection = 'flat',
  deltaGoodWhenUp = true,
  deltaContext,
  sparkline,
  sparklineTone = 'brand',
  valueToneClass = 'text-[#0F172A] dark:text-slate-100',
  footerAction,
  variant = 'default',
  icon,
  iconToneClass = 'bg-[#EFF6FF] text-[#2563EB] dark:bg-blue-500/20 dark:text-blue-300',
}: KpiMetricCardProps) {
  const isHero = variant === 'hero';
  const isPositiveOutcome =
    deltaDirection === 'flat'
      ? null
      : deltaGoodWhenUp
        ? deltaDirection === 'up'
        : deltaDirection === 'down';

  const deltaColor = isHero
    ? 'text-white'
    : isPositiveOutcome === null
      ? 'text-[#64748B] dark:text-slate-400'
      : isPositiveOutcome
        ? 'text-[#0D9488] dark:text-teal-400'
        : 'text-[#E11D48] dark:text-rose-400';

  const formattedDelta =
    deltaPercent !== undefined
      ? `${deltaPercent > 0 ? '+' : deltaPercent < 0 ? '−' : ''}${formatPersianNumber(Math.abs(deltaPercent))}٪`
      : null;

  return (
    <div
      className={`${
        isHero ? 'bento-hero-card text-white' : 'woodsy-card'
      } p-5 flex flex-col justify-between gap-3.5`}
    >
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span
              className={`w-7.5 h-7.5 rounded-xl flex items-center justify-center shrink-0 ${
                isHero
                  ? 'bg-white/18 text-white ring-1 ring-white/25'
                  : iconToneClass
              }`}
            >
              {icon}
            </span>
          )}
          <p
            className={`text-[12.5px] font-medium truncate ${
              isHero ? 'text-blue-100' : 'text-[#55627A] dark:text-slate-400'
            }`}
          >
            {label}
          </p>
        </div>
        <div className="flex items-end justify-between gap-2">
          <p
            className={`text-[19px] xl:text-[20.5px] font-bold tabular-nums leading-snug whitespace-nowrap ${
              isHero ? 'text-white' : valueToneClass
            }`}
          >
            {value}
          </p>
          {sparkline && sparkline.length >= 2 && (
            <div className="shrink-0">
              <Sparkline
                data={sparkline}
                tone={isHero ? 'white' : sparklineTone}
                width={68}
                height={28}
              />
            </div>
          )}
        </div>
      </div>

      <div
        className={`flex items-center justify-between gap-2 text-[12px] pt-2.5 border-t ${
          isHero
            ? 'border-white/18'
            : 'border-[#E6ECF8] dark:border-slate-800/80'
        }`}
      >
        {formattedDelta !== null ? (
          <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${deltaColor}`}>
            {deltaDirection === 'up' ? (
              <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : deltaDirection === 'down' ? (
              <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : null}
            <span>{formattedDelta}</span>
            {deltaContext && (
              <span
                className={`font-normal ${
                  isHero ? 'text-blue-100/85' : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {deltaContext}
              </span>
            )}
          </span>
        ) : (
          <span
            className={`truncate ${
              isHero ? 'text-blue-100/90' : 'text-[#64748B] dark:text-slate-400'
            }`}
          >
            {caption}
          </span>
        )}

        {footerAction ? (
          <div className="shrink-0">{footerAction}</div>
        ) : formattedDelta !== null && caption ? (
          <span
            className={`truncate ${
              isHero ? 'text-blue-100/90' : 'text-[#64748B] dark:text-slate-400'
            }`}
          >
            {caption}
          </span>
        ) : null}
      </div>
    </div>
  );
}
