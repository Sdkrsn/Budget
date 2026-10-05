import { formatINR } from '../lib/format';

export function BudgetExceededModal({
  categoryName,
  spent,
  limit,
  onFinishReset,
  onExceed,
}: {
  categoryName: string;
  spent: number;
  limit: number;
  onFinishReset: () => void;
  onExceed: () => void;
}) {
  const overage = spent - limit;

  return (
    <div className="modal-backdrop">
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ textAlign: 'center', marginTop: 4 }}>
          <div
            style={{
              width: 48, height: 48, borderRadius: 16, margin: '0 auto', fontSize: 20,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(255,107,91,0.15)',
            }}
          >
            ⚠️
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 14 }}>{categoryName} budget went over</div>
          <div style={{ fontSize: 12.5, color: 'rgba(var(--text-rgb),0.5)', marginTop: 6, lineHeight: 1.5 }}>
            You've spent {formatINR(spent)} of your {formatINR(limit)} budget this month — {formatINR(overage)} over.
          </div>
        </div>

        <div style={{ marginTop: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn-primary" onClick={onFinishReset}>
            Finish & Reset
          </button>
          <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.35)', textAlign: 'center', marginTop: -4 }}>
            This payment covers it — zero the budget back out for the rest of the month.
          </div>

          <button
            className="card"
            style={{ marginTop: 8, width: '100%', height: 48, borderRadius: 16, fontSize: 13, fontWeight: 600, color: 'var(--text)' }}
            onClick={onExceed}
          >
            Let It Exceed
          </button>
          <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.35)', textAlign: 'center', marginTop: -4 }}>
            Keep tracking over budget — anything more this month counts on top.
          </div>
        </div>
      </div>
    </div>
  );
}
