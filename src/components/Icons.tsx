type IconProps = { size?: number; color?: string; strokeWidth?: number };

const base = (size: number) => ({
  viewBox: '0 0 24 24',
  width: size,
  height: size,
  fill: 'none' as const,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export function GearIcon({ size = 17, color = 'currentColor', strokeWidth = 1.6 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v2.4M12 19.1v2.4M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7" />
    </svg>
  );
}

export function ChevronLeftIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 14, color = 'currentColor', strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 11, color = 'currentColor', strokeWidth = 2.2 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function ChevronUpIcon({ size = 11, color = 'currentColor', strokeWidth = 2.6 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M6 9l6 6 6-6" transform="rotate(180 12 12)" />
    </svg>
  );
}

export function PlusIcon({ size = 19, color = '#ffffff', strokeWidth = 2.2 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function HomeIcon({ size = 19, color = 'currentColor', strokeWidth = 1.7 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M4 11.5L12 4l8 7.5" />
      <path d="M6 10v9a1 1 0 0 0 1 1h3v-6h4v6h3a1 1 0 0 0 1-1v-9" />
    </svg>
  );
}

export function BarChartIcon({ size = 19, color = 'currentColor', strokeWidth = 1.7 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M5 20V12" />
      <path d="M12 20V6" />
      <path d="M19 20v-9" />
    </svg>
  );
}

export function WalletIcon({ size = 19, color = 'currentColor', strokeWidth = 1.7 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h13A1.5 1.5 0 0 1 19 7.5V9H3z" />
      <rect x="3" y="9" width="18" height="10" rx="1.5" />
      <circle cx="16" cy="14" r="1.1" fill={color} stroke="none" />
    </svg>
  );
}

export function TrendingUpIcon({ size = 19, color = 'currentColor', strokeWidth = 1.7 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M4 16l6-6 4 4 6-8" />
      <path d="M15 6h5v5" />
    </svg>
  );
}

export function CardIcon({ size = 16, color = '#6fa5ea', strokeWidth = 1.6 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="M3 10h18" />
    </svg>
  );
}

export function DotsIcon({ size = 18, color = 'rgba(var(--text-rgb),0.5)', strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <circle cx="5" cy="12" r="1.3" fill={color} stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill={color} stroke="none" />
      <circle cx="19" cy="12" r="1.3" fill={color} stroke="none" />
    </svg>
  );
}

export function CloseIcon({ size = 16, color = 'currentColor', strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function TrashIcon({ size = 15, color = 'currentColor', strokeWidth = 1.7 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
    </svg>
  );
}

export function EyeIcon({ size = 17, color = 'currentColor', strokeWidth = 1.6 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function EyeOffIcon({ size = 17, color = 'currentColor', strokeWidth = 1.6 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 7 10 7a17.7 17.7 0 0 1-2.35 3.35M6.6 6.6C3.9 8.3 2 11 2 12s3.5 8 10 8c1.5 0 2.8-.3 4-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="M2 2l20 20" />
    </svg>
  );
}

export function RepeatIcon({ size = 14, color = 'currentColor', strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

export function FlameIcon({ size = 16, color = 'currentColor', strokeWidth = 1.7 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M12 2.5c-1.3 3.5-5.2 5.3-5.2 9.7a5.2 5.2 0 0 0 10.4 0c0-1.7-.8-3-1.7-3.9.3 1.7-.7 2.6-1.7 2.8.9-1.7.4-3.4-1.8-8.6z" />
    </svg>
  );
}

export function RefreshIcon({ size = 14, color = 'currentColor', strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M21 12a9 9 0 1 1-3-6.7" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

export function TargetIcon({ size = 19, color = 'currentColor', strokeWidth = 1.7 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.2" fill={color} stroke="none" />
    </svg>
  );
}

export function SearchIcon({ size = 16, color = 'currentColor', strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M20 20l-4.3-4.3" />
    </svg>
  );
}

export function SwapIcon({ size = 19, color = 'currentColor', strokeWidth = 1.7 }: IconProps) {
  return (
    <svg {...base(size)} stroke={color} strokeWidth={strokeWidth}>
      <path d="M4 8h13M13 4l4 4-4 4" />
      <path d="M20 16H7M11 20l-4-4 4-4" />
    </svg>
  );
}
