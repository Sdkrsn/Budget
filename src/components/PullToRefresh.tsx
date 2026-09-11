import { useRef, useState, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react';
import { haptics } from '../lib/haptics';

const THRESHOLD = 64;

export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<void>; children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  function onTouchStart(e: ReactTouchEvent) {
    if (refreshing) return;
    startY.current = containerRef.current && containerRef.current.scrollTop <= 0 ? e.touches[0].clientY : null;
  }

  function onTouchMove(e: ReactTouchEvent) {
    if (startY.current == null || refreshing) return;
    const delta = e.touches[0].clientY - startY.current;
    if (delta > 0 && containerRef.current && containerRef.current.scrollTop <= 0) {
      setPull(Math.min(delta * 0.5, 90));
    }
  }

  async function onTouchEnd() {
    if (refreshing) return;
    if (pull > THRESHOLD) {
      setRefreshing(true);
      haptics.light();
      setPull(56);
      await onRefresh();
      setRefreshing(false);
    }
    setPull(0);
    startY.current = null;
  }

  return (
    <div
      ref={containerRef}
      className="screen-scroll"
      style={{ marginTop: 18, position: 'relative' }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div
        style={{
          position: 'absolute',
          top: -36,
          left: '50%',
          transform: `translate(-50%, ${pull}px)`,
          width: 30,
          height: 30,
          borderRadius: '50%',
          background: 'rgba(144,133,233,0.16)',
          border: '1px solid rgba(144,133,233,0.35)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pull > 4 ? 1 : 0,
          transition: refreshing ? 'none' : 'opacity 0.15s',
          zIndex: 2,
        }}
      >
        <div
          style={{
            width: 14,
            height: 14,
            borderRadius: '50%',
            border: '2px solid rgba(144,133,233,0.85)',
            borderTopColor: 'transparent',
            animation: refreshing ? 'spin 0.7s linear infinite' : 'none',
            transform: refreshing ? undefined : `rotate(${pull * 3}deg)`,
          }}
        />
      </div>
      {children}
    </div>
  );
}
