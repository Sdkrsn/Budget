import { useState } from 'react';
import { formatINR } from '../lib/format';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function levelColor(value: number, max: number): string {
  if (value <= 0) return 'rgba(var(--text-rgb),0.06)';
  const ratio = value / max;
  if (ratio < 0.2) return 'rgba(212,255,92,0.28)';
  if (ratio < 0.45) return 'rgba(212,255,92,0.5)';
  if (ratio < 0.75) return 'rgba(212,255,92,0.78)';
  return 'var(--accent)';
}

export function CalendarHeatmap({ values, monthRef }: { values: number[]; monthRef: Date }) {
  const [selected, setSelected] = useState<number | null>(null);
  const year = monthRef.getFullYear();
  const month = monthRef.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const max = Math.max(...values, 1);

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const todayDate = today.getDate();

  const selectedLabel =
    selected != null
      ? `${new Date(year, month, selected).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${formatINR(values[selected - 1])}`
      : 'Tap a day for the exact amount';

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 6 }}>
        {WEEKDAYS.map((w, i) => (
          <div key={i} style={{ fontSize: 9, textAlign: 'center', color: 'rgba(var(--text-rgb),0.3)' }}>
            {w}
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
        {Array.from({ length: firstWeekday }).map((_, i) => (
          <div key={`blank-${i}`} />
        ))}
        {values.map((v, i) => {
          const day = i + 1;
          const isToday = isCurrentMonth && day === todayDate;
          const isSelected = selected === day;
          return (
            <button
              key={day}
              onClick={() => setSelected(isSelected ? null : day)}
              style={{
                aspectRatio: '1',
                borderRadius: 7,
                background: levelColor(v, max),
                border: isToday
                  ? '1.5px solid var(--accent)'
                  : isSelected
                  ? '1.5px solid rgba(var(--text-rgb),0.4)'
                  : '1.5px solid transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 9.5,
                fontWeight: 600,
                color: v / max > 0.45 ? 'var(--accent-text)' : 'rgba(var(--text-rgb),0.4)',
              }}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
        <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.45)' }}>{selectedLabel}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <span style={{ fontSize: 9, color: 'rgba(var(--text-rgb),0.3)', marginRight: 2 }}>Less</span>
          {[0, 0.1, 0.3, 0.55, 1].map((r, i) => (
            <span
              key={i}
              style={{ width: 8, height: 8, borderRadius: 3, background: levelColor(r * max, max), display: 'inline-block' }}
            />
          ))}
          <span style={{ fontSize: 9, color: 'rgba(var(--text-rgb),0.3)', marginLeft: 2 }}>More</span>
        </div>
      </div>
    </div>
  );
}
