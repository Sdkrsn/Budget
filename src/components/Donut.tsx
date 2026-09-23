import { useEffect, useState } from 'react';

export interface DonutSlice {
  label: string;
  color: string;
  value: number;
}

interface DonutProps {
  data: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  selectedIndex?: number | null;
  onSelect?: (index: number | null) => void;
  size?: number;
  strokeWidth?: number;
}

export function Donut({ data, centerLabel, centerValue, selectedIndex = null, onSelect, size = 128, strokeWidth = 22 }: DonutProps) {
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const total = data.reduce((sum, d) => sum + d.value, 0);
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const center = size / 2;
  let cumulative = 0;
  const hasSelection = selectedIndex != null;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} style={{ flexShrink: 0, overflow: 'visible' }}>
      <g transform={`rotate(-90 ${center} ${center})`}>
        {total === 0 ? (
          <circle cx={center} cy={center} r={r} fill="none" stroke="rgba(var(--text-rgb),0.08)" strokeWidth={strokeWidth} />
        ) : (
          data.map((slice, i) => {
            if (slice.value <= 0) return null;
            const len = (slice.value / total) * circumference;
            // A thin transparent seam between slices — the 2px surface gap the mark spec calls
            // for between adjacent segments, so colors don't visually bleed into each other.
            const gap = data.length > 1 ? Math.min(2, len * 0.15) : 0;
            const dashoffset = -cumulative;
            cumulative += len;
            const isSelected = selectedIndex === i;
            return (
              <circle
                key={i}
                cx={center}
                cy={center}
                r={r}
                fill="none"
                stroke={slice.color}
                strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${drawn ? Math.max(len - gap, 0) : 0} ${circumference}`}
                strokeDashoffset={dashoffset}
                opacity={hasSelection && !isSelected ? 0.32 : 1}
                onClick={() => onSelect?.(isSelected ? null : i)}
                style={{
                  cursor: onSelect ? 'pointer' : 'default',
                  transition: `stroke-dasharray 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${i * 90}ms, opacity 0.2s ease, stroke-width 0.2s ease`,
                }}
              />
            );
          })
        )}
      </g>
      <text x={center} y={center - 4} textAnchor="middle" fontSize="9" fill="rgba(var(--text-rgb),0.4)" fontFamily="-apple-system,system-ui,sans-serif">
        {centerLabel}
      </text>
      <text x={center} y={center + 12} textAnchor="middle" fontSize="13" fontWeight={700} fill="#ffffff" fontFamily="-apple-system,system-ui,sans-serif">
        {centerValue}
      </text>
    </svg>
  );
}
