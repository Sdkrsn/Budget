import type { CSSProperties } from 'react';
import { usePrivacy, maskAmount } from '../lib/privacy';

export function Money({
  children,
  className,
  style,
}: {
  children: string;
  className?: string;
  style?: CSSProperties;
}) {
  const { hidden } = usePrivacy();
  return (
    <span className={className} style={style}>
      {maskAmount(children, hidden)}
    </span>
  );
}
