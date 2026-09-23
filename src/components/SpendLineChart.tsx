import { useRef, useState } from 'react';
import { formatINR } from '../lib/format';

interface SpendLineChartProps {
  values: number[];
  xLabels: (string | null)[];
}

const WIDTH = 327;
const HEIGHT = 150;
const TOP = 14;
const BASELINE = 112;
const PAD_X = 4;

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

export function SpendLineChart({ values, xLabels }: SpendLineChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const hasData = values.some((v) => v > 0);
  const max = Math.max(...values, 1);
  const stepX = values.length > 1 ? (WIDTH - PAD_X * 2) / (values.length - 1) : 0;
  const points = values.map((v, i) => ({
    x: PAD_X + i * stepX,
    y: BASELINE - (v / max) * (BASELINE - TOP),
  }));
  const linePath = smoothPath(points);
  const areaPath =
    points.length > 0 ? `${linePath} L${points[points.length - 1].x},${BASELINE} L${points[0].x},${BASELINE} Z` : '';

  function handlePointer(clientX: number) {
    const svg = svgRef.current;
    if (!svg || points.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * WIDTH;
    let closest = 0;
    let closestDist = Infinity;
    points.forEach((p, i) => {
      const dist = Math.abs(p.x - relX);
      if (dist < closestDist) {
        closestDist = dist;
        closest = i;
      }
    });
    setHoverIndex(closest);
  }

  const hovered = hoverIndex != null ? points[hoverIndex] : null;
  const hoveredValue = hoverIndex != null ? values[hoverIndex] : null;
  const tooltipWidth = 74;
  const tooltipX = hovered ? Math.min(Math.max(hovered.x - tooltipWidth / 2, 2), WIDTH - tooltipWidth - 2) : 0;

  if (!hasData) {
    return (
      <div style={{ height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontSize: 12.5, color: 'rgba(var(--text-rgb),0.35)' }}>No spending recorded yet.</span>
      </div>
    );
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width="100%"
      height="126"
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        handlePointer(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) handlePointer(e.clientX);
      }}
      onPointerUp={() => setHoverIndex(null)}
      onPointerLeave={() => setHoverIndex(null)}
    >
      <defs>
        <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3987e5" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#3987e5" stopOpacity="0" />
        </linearGradient>
      </defs>

      <line x1={0} y1={TOP} x2={WIDTH} y2={TOP} stroke="rgba(var(--text-rgb),0.07)" strokeWidth={1} />
      <line x1={0} y1={(TOP + BASELINE) / 2} x2={WIDTH} y2={(TOP + BASELINE) / 2} stroke="rgba(var(--text-rgb),0.07)" strokeWidth={1} />
      <line x1={0} y1={BASELINE} x2={WIDTH} y2={BASELINE} stroke="rgba(var(--text-rgb),0.07)" strokeWidth={1} />

      <text x={2} y={TOP - 3} fontSize="8.5" fill="rgba(var(--text-rgb),0.3)">
        {formatINR(max)}
      </text>
      <text x={2} y={(TOP + BASELINE) / 2 - 3} fontSize="8.5" fill="rgba(var(--text-rgb),0.3)">
        {formatINR(max / 2)}
      </text>

      <path d={areaPath} fill="url(#areaFill)" />
      <path d={linePath} fill="none" stroke="#3987e5" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />

      {xLabels.map((label, i) =>
        label ? (
          <text key={i} x={points[i]?.x ?? 0} y={HEIGHT - 4} fontSize="9" fill="rgba(var(--text-rgb),0.35)" textAnchor="middle">
            {label}
          </text>
        ) : null
      )}

      {hovered && hoveredValue != null && (
        <g style={{ pointerEvents: 'none' }}>
          <line x1={hovered.x} y1={TOP} x2={hovered.x} y2={BASELINE} stroke="rgba(var(--text-rgb),0.28)" strokeWidth={1} strokeDasharray="2 3" />
          <circle cx={hovered.x} cy={hovered.y} r={4} fill="#3987e5" stroke="#0c0c0e" strokeWidth={1.5} />
          <rect x={tooltipX} y={2} width={tooltipWidth} height={20} rx={8} fill="#1c1c20" stroke="rgba(var(--text-rgb),0.12)" />
          <text x={tooltipX + tooltipWidth / 2} y={15} fontSize="10.5" fontWeight={700} fill="#ffffff" textAnchor="middle">
            {formatINR(hoveredValue)}
          </text>
        </g>
      )}
    </svg>
  );
}
