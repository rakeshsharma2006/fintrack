interface AppIconProps {
  className?: string;
  maskable?: boolean;
}

export function AppIcon({ className = "h-20 w-20", maskable = false }: AppIconProps) {
  const inset = maskable ? 34 : 20;
  const size = 512 - inset * 2;

  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="fintrack-icon-gradient" x1="96" y1="88" x2="416" y2="424" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x={inset} y={inset} width={size} height={size} rx={size * 0.24} fill="url(#fintrack-icon-gradient)" />
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M156 212h148c21 0 38 17 38 38v82c0 21-17 38-38 38H174c-21 0-38-17-38-38v-64c0-31 25-56 56-56Z"
          strokeWidth="26"
        />
        <path d="M196 176h120c22 0 40 18 40 40v12H176v-12c0-22 18-40 40-40Z" strokeWidth="26" />
        <path d="M214 304l44-38 38 22 52-54" strokeWidth="24" />
        <path d="M320 234h28v28" strokeWidth="24" />
      </g>
    </svg>
  );
}
