import { useId, useMemo, useState } from 'react';
import type { ExpertPrediction, PricePoint } from '../types/market';
import { formatIdrPrice, formatUsdPrice } from '../utils/marketMath';

interface PriceTrajectoryChartProps {
  symbol: string;
  points: PricePoint[];
  prediction: ExpertPrediction;
  usdIdrRate: number;
}

/**
 * Minimalist Apple Stocks / visionOS style trajectory curve:
 * Zero noisy gridlines—only a crisp historical curve, subtle divider at "Saat ini",
 * and a dashed projection line toward the ATR-calibrated target price.
 */
export function PriceTrajectoryChart({
  symbol,
  points,
  prediction,
  usdIdrRate,
}: PriceTrajectoryChartProps) {
  const uid = useId().replace(/:/g, '');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const projectionStroke =
    prediction.direction === 'BULLISH'
      ? '#10B981'
      : prediction.direction === 'BEARISH'
      ? '#F43F5E'
      : '#60A5FA';

  const chart = useMemo(() => {
    const width = 680;
    const height = 220;
    const padLeft = 8;
    const padRight = 14;
    const padTop = 20;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const prices = points.map((p) => p.priceUsd);
    const minVal = Math.min(...prices);
    const maxVal = Math.max(...prices);
    const span = Math.max(maxVal - minVal, maxVal * 0.012, 1e-8);
    const yMin = minVal - span * 0.18;
    const yMax = maxVal + span * 0.18;

    const toX = (idx: number) =>
      padLeft + (points.length > 1 ? (idx / (points.length - 1)) * plotW : plotW / 2);
    const toY = (val: number) =>
      padTop + (1 - (val - yMin) / Math.max(yMax - yMin, 1e-8)) * plotH;

    const coords = points.map((p, idx) => ({
      ...p,
      idx,
      x: toX(idx),
      y: toY(p.priceUsd),
    }));

    const splitIndex = coords.findIndex((c) => c.isProjection) - 1;
    const histCoords = splitIndex >= 0 ? coords.slice(0, splitIndex + 1) : coords;
    const projCoords = splitIndex >= 0 ? coords.slice(splitIndex) : [];

    const buildSmoothPath = (list: typeof coords) => {
      if (list.length === 0) return '';
      if (list.length === 1) return `M ${list[0].x} ${list[0].y}`;
      let d = `M ${list[0].x.toFixed(1)} ${list[0].y.toFixed(1)}`;
      for (let i = 1; i < list.length; i += 1) {
        const prev = list[i - 1];
        const curr = list[i];
        const midX = ((prev.x + curr.x) / 2).toFixed(1);
        d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)}, ${midX} ${((prev.y + curr.y) / 2).toFixed(1)}`;
      }
      const last = list[list.length - 1];
      d += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
      return d;
    };

    const histPath = buildSmoothPath(histCoords);
    const projPath = buildSmoothPath(projCoords);

    const histArea =
      histCoords.length > 1
        ? `${histPath} L ${histCoords[histCoords.length - 1].x.toFixed(1)} ${(
            padTop + plotH
          ).toFixed(1)} L ${histCoords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const projArea =
      projCoords.length > 1
        ? `${projPath} L ${projCoords[projCoords.length - 1].x.toFixed(1)} ${(
            padTop + plotH
          ).toFixed(1)} L ${projCoords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const nowCoord = histCoords[histCoords.length - 1] ?? coords[0];
    const targetCoord = coords[coords.length - 1];

    return {
      width,
      height,
      padLeft,
      padTop,
      plotW,
      plotH,
      coords,
      histPath,
      projPath,
      histArea,
      projArea,
      nowCoord,
      targetCoord,
    };
  }, [points]);

  const activePoint =
    hoveredIdx !== null && chart.coords[hoveredIdx]
      ? chart.coords[hoveredIdx]
      : chart.targetCoord;

  return (
    <div className="w-full select-none" data-testid="trajectory-chart">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5 text-[13px]">
        <div className="flex items-center gap-4 text-[#CBD5E1]">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-[2px] rounded-full bg-[#CBD5E1]" />
            <span>Historis</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="w-3.5 h-0 border-t-[2px] border-dashed"
              style={{ borderColor: projectionStroke }}
            />
            <span>Proyeksi +{prediction.timeframeHours}J</span>
          </span>
        </div>

        <div className="tabular-nums flex items-center gap-2 text-[13px]">
          <span className="text-[#94A3B8]">
            {activePoint.isProjection ? `Target ${activePoint.label}` : activePoint.label}
          </span>
          <span className="font-semibold text-[#F8FAFC]">
            {formatUsdPrice(activePoint.priceUsd)}
          </span>
          <span className="text-[#64748B] hidden sm:inline">·</span>
          <span className="text-[#94A3B8] hidden sm:inline">
            {formatIdrPrice(activePoint.priceUsd, usdIdrRate)}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        className="w-full h-[185px] sm:h-[210px] block overflow-visible"
        role="img"
        aria-label={`Grafik trajektori harga ${symbol} menuju target ${formatUsdPrice(
          prediction.targetPriceUsd
        )} dalam ${prediction.timeframeHours} jam`}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id={`hist-fade-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id={`proj-fade-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={projectionStroke} stopOpacity="0.13" />
            <stop offset="100%" stopColor={projectionStroke} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        <line
          x1={chart.nowCoord.x}
          y1={chart.padTop}
          x2={chart.nowCoord.x}
          y2={chart.padTop + chart.plotH}
          stroke="rgba(255, 255, 255, 0.09)"
          strokeWidth="1"
          strokeDasharray="2 4"
        />

        {chart.histArea && <path d={chart.histArea} fill={`url(#hist-fade-${uid})`} />}
        {chart.histPath && (
          <path
            d={chart.histPath}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {chart.projArea && <path d={chart.projArea} fill={`url(#proj-fade-${uid})`} />}
        {chart.projPath && (
          <path
            d={chart.projPath}
            fill="none"
            stroke={projectionStroke}
            strokeWidth="2.2"
            strokeDasharray="5 5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        <circle
          cx={chart.nowCoord.x}
          cy={chart.nowCoord.y}
          r="3.5"
          fill="#0A0D12"
          stroke="#E2E8F0"
          strokeWidth="2"
        />

        <circle
          cx={chart.targetCoord.x}
          cy={chart.targetCoord.y}
          r="4"
          fill={projectionStroke}
          stroke="#0A0D12"
          strokeWidth="1.5"
        />

        {hoveredIdx !== null && chart.coords[hoveredIdx] && (
          <g>
            <line
              x1={chart.coords[hoveredIdx].x}
              y1={chart.padTop}
              x2={chart.coords[hoveredIdx].x}
              y2={chart.padTop + chart.plotH}
              stroke="rgba(248, 250, 252, 0.18)"
              strokeWidth="1"
            />
            <circle
              cx={chart.coords[hoveredIdx].x}
              cy={chart.coords[hoveredIdx].y}
              r="4.5"
              fill={chart.coords[hoveredIdx].isProjection ? projectionStroke : '#F8FAFC'}
              stroke="#0A0D12"
              strokeWidth="2"
            />
          </g>
        )}

        {chart.coords.map((pt, idx) => {
          const isFirst = idx === 0;
          const isNow = pt.label === 'Saat ini';
          const isLast = idx === chart.coords.length - 1;
          if (!isFirst && !isNow && !isLast) return null;
          return (
            <text
              key={`${pt.label}-${idx}`}
              x={pt.x}
              y={chart.height - 6}
              textAnchor={isFirst ? 'start' : isLast ? 'end' : 'middle'}
              fill={isLast ? projectionStroke : isNow ? '#CBD5E1' : '#94A3B8'}
              fontSize="12"
              fontWeight={isNow || isLast ? '600' : '400'}
              fontFamily="Karla, sans-serif"
            >
              {pt.label}
            </text>
          );
        })}

        {chart.coords.map((pt, idx) => {
          const colW = chart.plotW / Math.max(chart.coords.length - 1, 1);
          return (
            <rect
              key={`hit-${idx}`}
              x={Math.max(chart.padLeft, pt.x - colW / 2)}
              y={chart.padTop}
              width={colW}
              height={chart.plotH}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setHoveredIdx(idx)}
              onClick={() => setHoveredIdx(idx)}
            />
          );
        })}
      </svg>
    </div>
  );
}
