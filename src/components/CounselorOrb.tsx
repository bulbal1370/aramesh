import type {CompanionAmbiance} from '../types';

interface CounselorOrbProps {
  ambiance?: CompanionAmbiance;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const ORB_PALETTE: Record<
  CompanionAmbiance,
  {core: string; mid: string; edge: string; halo: string; stroke: string}
> = {
  linen: {
    core: '#FFF4D8',
    mid: '#65B5A2',
    edge: '#16524A',
    halo: '#88CBB9',
    stroke: '#F2D694',
  },
  sage: {
    core: '#EDFBF4',
    mid: '#56AC95',
    edge: '#12463E',
    halo: '#72C2AB',
    stroke: '#CDEBD9',
  },
  mist: {
    core: '#EFF6FF',
    mid: '#6C9ED0',
    edge: '#22476D',
    halo: '#8BB8E6',
    stroke: '#C9DDF4',
  },
  dusk: {
    core: '#F4F0FA',
    mid: '#978CB8',
    edge: '#3A345B',
    halo: '#B5ACDA',
    stroke: '#DCD5F0',
  },
};

/**
 * Bespoke sunlit ceramic sanctuary emblem for «همدل هوشمند».
 * Adapts subtly to the active room ambiance without neon or generic AI tropes.
 */
export function CounselorOrb({
  ambiance = 'linen',
  size = 'md',
  className = '',
}: CounselorOrbProps) {
  const pal = ORB_PALETTE[ambiance] || ORB_PALETTE.linen;
  const dim =
    size === 'xs'
      ? 'h-7 w-7'
      : size === 'sm'
        ? 'h-10 w-10'
        : size === 'md'
          ? 'h-14 w-14'
          : 'h-20 w-20 sm:h-24 sm:w-24';

  const gradId = `counselorOrb_${ambiance}_${size}`;
  const glowId = `counselorGlow_${ambiance}_${size}`;

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={`${dim} shrink-0 select-none ${className}`}
    >
      <defs>
        <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor={pal.core} />
          <stop offset="48%" stopColor={pal.mid} />
          <stop offset="100%" stopColor={pal.edge} />
        </radialGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={pal.halo} stopOpacity="0.45" />
          <stop offset="100%" stopColor={pal.edge} stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="48" cy="48" r="45" fill={`url(#${glowId})`} />
      {/* Quiet sanctuary halo */}
      <circle
        cx="48"
        cy="48"
        r="37"
        stroke={pal.stroke}
        strokeWidth="1.5"
        strokeOpacity="0.45"
      />
      {/* Main ceramic sphere */}
      <circle cx="48" cy="48" r="30" fill={`url(#${gradId})`} />
      {/* Soft top-left sunlit reflection */}
      <ellipse
        cx="38"
        cy="34"
        rx="10"
        ry="5.2"
        transform="rotate(-18 38 34)"
        fill="#FFFFFF"
        fillOpacity="0.34"
      />
      {/* Minimal serene crescent & horizon representing attentive listening */}
      <path
        d="M35 51C39 58 57 58 61 51"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeOpacity="0.88"
      />
      <path
        d="M37 44C38.6 41.2 42 41.2 43.6 44"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      <path
        d="M52.4 44C54 41.2 57.4 41.2 59 44"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
    </svg>
  );
}
