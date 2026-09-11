import type { CSSProperties } from 'react';

export function Skeleton({
  width = '100%',
  height = 16,
  radius = 10,
  style,
}: {
  width?: string | number;
  height?: string | number;
  radius?: number;
  style?: CSSProperties;
}) {
  return <div className="skeleton" style={{ width, height, borderRadius: radius, ...style }} />;
}
