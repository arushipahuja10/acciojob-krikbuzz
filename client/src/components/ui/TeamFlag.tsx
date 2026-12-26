interface TeamFlagProps {
  teamShort: string;
  size?: 'sm' | 'md' | 'xl';
  wave?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-7 h-5 rounded-[3px]',
  md: 'w-10 h-7 rounded',
  xl: 'w-56 h-36 sm:w-72 sm:h-48 rounded-lg shadow-2xl',
};

function renderFlagSvg(code: string) {
  switch (code.toUpperCase()) {
    case 'IND':
      return (
        <svg viewBox="0 0 90 60" className="w-full h-full">
          <rect width="90" height="20" y="0" fill="#FF9933" />
          <rect width="90" height="20" y="20" fill="#FFFFFF" />
          <rect width="90" height="20" y="40" fill="#138808" />
          <circle cx="45" cy="30" r="7.5" fill="none" stroke="#000080" strokeWidth="1.4" />
          <circle cx="45" cy="30" r="1.5" fill="#000080" />
        </svg>
      );
    case 'AUS':
      return (
        <svg viewBox="0 0 90 60" className="w-full h-full">
          <rect width="90" height="60" fill="#012169" />
          <rect width="42" height="30" fill="#012169" />
          <path d="M0,0 L42,30 M42,0 L0,30" stroke="#FFFFFF" strokeWidth="4" />
          <path d="M0,0 L42,30 M42,0 L0,30" stroke="#C8102E" strokeWidth="2" />
          <path d="M21,0 V30 M0,15 H42" stroke="#FFFFFF" strokeWidth="7" />
          <path d="M21,0 V30 M0,15 H42" stroke="#C8102E" strokeWidth="4" />
          <circle cx="21" cy="45" r="4" fill="#FFFFFF" />
          <circle cx="66" cy="14" r="2.6" fill="#FFFFFF" />
          <circle cx="76" cy="25" r="2.6" fill="#FFFFFF" />
          <circle cx="63" cy="32" r="2.6" fill="#FFFFFF" />
          <circle cx="68" cy="47" r="3" fill="#FFFFFF" />
        </svg>
      );
    case 'ENG':
      return (
        <svg viewBox="0 0 90 60" className="w-full h-full">
          <rect width="90" height="60" fill="#FFFFFF" />
          <rect x="38" y="0" width="14" height="60" fill="#CE1124" />
          <rect x="0" y="23" width="90" height="14" fill="#CE1124" />
        </svg>
      );
    case 'SA':
      return (
        <svg viewBox="0 0 90 60" className="w-full h-full">
          <rect width="90" height="30" y="0" fill="#E03C31" />
          <rect width="90" height="30" y="30" fill="#001489" />
          <polygon points="0,0 45,30 0,60" fill="#FFFFFF" />
          <polygon points="0,5 38,30 0,55" fill="#007749" />
          <rect x="36" y="24" width="54" height="12" fill="#FFFFFF" />
          <rect x="34" y="26" width="56" height="8" fill="#007749" />
          <polygon points="0,12 24,30 0,48" fill="#FFB81C" />
          <polygon points="0,16 18,30 0,44" fill="#000000" />
        </svg>
      );
    case 'RCB':
      return (
        <svg viewBox="0 0 90 60" className="w-full h-full">
          <rect width="90" height="60" fill="#0B132B" />
          <polygon points="0,0 90,0 90,34 0,46" fill="#C81E32" />
          <rect x="0" y="42" width="90" height="4" fill="#EAB73F" />
          <text
            x="45"
            y="31"
            textAnchor="middle"
            fill="#EAB73F"
            fontSize="20"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            RCB
          </text>
        </svg>
      );
    case 'MMV':
      return (
        <svg viewBox="0 0 90 60" className="w-full h-full">
          <rect width="90" height="60" fill="#06212C" />
          <polygon points="0,18 90,0 90,42 0,60" fill="#134E7A" />
          <rect x="0" y="46" width="90" height="4" fill="#EAB73F" />
          <text
            x="45"
            y="35"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="19"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            MMV
          </text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 90 60" className="w-full h-full">
          <rect width="90" height="60" fill="#375C48" />
          <text
            x="45"
            y="36"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="18"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            {code.slice(0, 3)}
          </text>
        </svg>
      );
  }
}

export function TeamFlag({
  teamShort,
  size = 'sm',
  wave = false,
  className = '',
}: TeamFlagProps) {
  return (
    <span
      role="img"
      aria-label={`${teamShort} flag`}
      className={`relative inline-block overflow-hidden border border-black/15 dark:border-white/20 shrink-0 ${
        SIZE_CLASSES[size]
      } ${wave ? 'flag-wave' : ''} ${className}`}
    >
      {renderFlagSvg(teamShort)}
      {wave && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/15 via-transparent to-black/20"
        />
      )}
    </span>
  );
}
