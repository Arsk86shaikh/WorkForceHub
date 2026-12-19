interface BrandLogoProps {
  variant?: 'light' | 'dark'
  showTagline?: boolean
  collapsed?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const MARK_SIZES = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
} as const

const TITLE_SIZES = {
  sm: 'text-[15px]',
  md: 'text-[17px]',
  lg: 'text-[21px]',
} as const

export function BrandLogo({
  variant = 'light',
  showTagline = false,
  collapsed = false,
  size = 'md',
  className = '',
}: BrandLogoProps) {
  const isDark = variant === 'dark'

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`relative inline-flex shrink-0 items-center justify-center rounded-xl transition-transform ${MARK_SIZES[size]} ${
          isDark
            ? 'bg-white/10 ring-1 ring-white/15 shadow-sm'
            : 'bg-[#0F2540] shadow-sm shadow-[#0F2540]/20'
        }`}
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="h-full w-full p-1"
        >
          <path
            d="M14 21L23.5 45L32 26L40.5 45L50 21"
            stroke="#FFFFFF"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20 46H44"
            stroke={isDark ? '#2DD4BF' : '#14B8A6'}
            strokeWidth="4.75"
            strokeLinecap="round"
          />
          <circle cx="32" cy="16" r="4" fill={isDark ? '#2DD4BF' : '#14B8A6'} />
        </svg>
      </span>

      {!collapsed && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-[var(--font-display)] font-extrabold tracking-[-0.03em] ${TITLE_SIZES[size]} ${
              isDark ? 'text-white' : 'text-[#0F2540]'
            }`}
          >
            Work<span className={isDark ? 'text-[#2DD4BF]' : 'text-[#0D9488]'}>Axis</span>
          </span>
          {showTagline && (
            <span
              className={`mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                isDark ? 'text-slate-300/80' : 'text-[#64748B]'
              }`}
            >
              Workforce &amp; Project Cloud
            </span>
          )}
        </span>
      )}
    </span>
  )
}
