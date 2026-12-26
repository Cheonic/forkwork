interface IconProps {
  size?: number;
  color?: string;
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export function ShoppingBagIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

export function PlusIcon({ size = 14, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon({ size = 14, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function XIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function MapPinIcon({ size = 20, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

export function ClockIcon({ size = 20, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}

export function PhoneIcon({ size = 20, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.68 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.32 1.85.55 2.81.68A2 2 0 0 1 22 16.92Z" />
    </svg>
  );
}

export function CheckIcon({ size = 26, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function ShieldIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    </svg>
  );
}

export function BellIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function LogOutIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function RepeatIcon({ size = 16, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

export function Trash2Icon({ size = 16, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

export function Edit2Icon({ size = 16, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

export function UserPlusIcon({ size = 16, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1" />
      <path d="M19 8v6M22 11h-6" />
    </svg>
  );
}

export function ClipboardListIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M9 3v2h6V3" />
      <path d="M8 11h8M8 15h8M8 7h4" />
    </svg>
  );
}

export function UtensilsIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M4 3v7a2 2 0 0 0 2 2v9" />
      <path d="M4 3v4M8 3v4" />
      <path d="M16 3c-1.5 0-3 1.5-3 4v3a2 2 0 0 0 2 2v9" />
      <path d="M15 3v6" />
    </svg>
  );
}

export function BanknoteIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="3" />
      <path d="M6 10v.01M18 14v.01" />
    </svg>
  );
}

export function SmartphoneIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <rect x="6" y="2" width="12" height="20" rx="2" />
      <path d="M11 18h2" />
    </svg>
  );
}

export function CreditCardIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
      <path d="M6 15h4" />
    </svg>
  );
}

export function TrendingUpIcon({ size = 18, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </svg>
  );
}

export function DownloadIcon({ size = 16, color }: IconProps) {
  return (
    <svg {...base(size)} style={{ color }}>
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

export function StarIcon({ size = 14, color, filled = true }: IconProps & { filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ color }}
    >
      <path d="m12 2.5 2.9 6.9 7.1.6-5.4 4.7 1.6 7L12 17.9l-6.2 3.8 1.6-7L2 10l7.1-.6L12 2.5Z" />
    </svg>
  );
}
