import type {MoodValence} from '../types';

interface MoodOrbArtProps {
  valence: MoodValence;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  className?: string;
}

/**
 * Bespoke organic hand-crafted SVG mood spheres for خوب / خنثی / بد.
 * Warm ceramic / sunlit water aesthetic matching the Iranian sanctuary palette.
 */
export function MoodOrbArt({
  valence,
  size = 'lg',
  active = false,
  className = '',
}: MoodOrbArtProps) {
  const dim =
    size === 'sm' ? 'h-9 w-9' : size === 'md' ? 'h-14 w-14' : 'h-[72px] w-[72px] sm:h-[88px] sm:w-[88px]';

  if (valence === 'good') {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className={`${dim} select-none transition-transform duration-300 ${active ? 'scale-105' : ''} ${className}`}
      >
        <defs>
          <radialGradient id="orbGoodBg" cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFF0BA" />
            <stop offset="46%" stopColor="#66C2A5" />
            <stop offset="100%" stopColor="#14635C" />
          </radialGradient>
          <radialGradient id="orbGoodGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#7FD6B9" stopOpacity={active ? 0.55 : 0.35} />
            <stop offset="100%" stopColor="#14635C" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="50" r="45" fill="url(#orbGoodGlow)" />
        {/* Delicate organic halo */}
        <path
          d="M20 35C26 19 42 12 58 14C70 16 79 24 82 36"
          stroke="#F4D382"
          strokeWidth="2"
          strokeLinecap="round"
          strokeOpacity="0.6"
        />
        {/* Ceramic sunlit sphere */}
        <circle cx="48" cy="49" r="32" fill="url(#orbGoodBg)" />
        <ellipse cx="38" cy="34" rx="11" ry="6" transform="rotate(-18 38 34)" fill="#FFFFFF" fillOpacity="0.32" />
        {/* Soft happy blush */}
        <ellipse cx="32" cy="54" rx="5.5" ry="3.2" fill="#F8C89C" fillOpacity="0.45" />
        <ellipse cx="64" cy="54" rx="5.5" ry="3.2" fill="#F8C89C" fillOpacity="0.45" />
        {/* Serene curved smiling eyes */}
        <path d="M33 47C34.5 43.2 39.5 43.2 41 47" stroke="#0C3531" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M55 47C56.5 43.2 61.5 43.2 63 47" stroke="#0C3531" strokeWidth="3.2" strokeLinecap="round" />
        {/* Warm open smile */}
        <path d="M39 55.5C41.8 61.2 54.2 61.2 57 55.5" stroke="#0C3531" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (valence === 'neutral') {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className={`${dim} select-none transition-transform duration-300 ${active ? 'scale-105' : ''} ${className}`}
      >
        <defs>
          <radialGradient id="orbNeutBg" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#F5EFE4" />
            <stop offset="52%" stopColor="#C9C3B6" />
            <stop offset="100%" stopColor="#657478" />
          </radialGradient>
          <radialGradient id="orbNeutGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#C9C3B6" stopOpacity={active ? 0.5 : 0.3} />
            <stop offset="100%" stopColor="#657478" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="50" r="45" fill="url(#orbNeutGlow)" />
        {/* Calm horizon arc */}
        <path
          d="M17 65C26 75 70 75 79 65"
          stroke="#A59D8E"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        {/* Smooth river-stone sphere */}
        <circle cx="48" cy="49" r="32" fill="url(#orbNeutBg)" />
        <ellipse cx="38" cy="34" rx="10.5" ry="5.5" transform="rotate(-16 38 34)" fill="#FFFFFF" fillOpacity="0.38" />
        {/* Peaceful resting eyes */}
        <path d="M32.5 47.5H41" stroke="#2D3B3F" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M55 47.5H63.5" stroke="#2D3B3F" strokeWidth="3.2" strokeLinecap="round" />
        {/* Steady calm mouth */}
        <path d="M40.5 57.5C44 58.6 52 58.6 55.5 57.5" stroke="#2D3B3F" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={`${dim} select-none transition-transform duration-300 ${active ? 'scale-105' : ''} ${className}`}
    >
      <defs>
        <radialGradient id="orbBadBg" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#F5D5CC" />
          <stop offset="50%" stopColor="#B87A82" />
          <stop offset="100%" stopColor="#48466D" />
        </radialGradient>
        <radialGradient id="orbBadGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#D39492" stopOpacity={active ? 0.5 : 0.32} />
          <stop offset="100%" stopColor="#48466D" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="48" cy="50" r="45" fill="url(#orbBadGlow)" />
      {/* Gentle rain teardrop echo */}
      <path
        d="M72 22C72 22 76 28 76 31C76 33.2 74.2 35 72 35C69.8 35 68 33.2 68 31C68 28 72 22 72 22Z"
        fill="#A4B2D8"
        fillOpacity="0.6"
      />
      {/* Tender dusk-rose sphere */}
      <circle cx="48" cy="49" r="32" fill="url(#orbBadBg)" />
      <ellipse cx="38" cy="34" rx="10" ry="5.5" transform="rotate(-18 38 34)" fill="#FFFFFF" fillOpacity="0.28" />
      {/* Empathetic downcast eyes */}
      <path d="M33 46.5C34.8 49.5 39.2 49.5 41 46.5" stroke="#221D34" strokeWidth="3.1" strokeLinecap="round" />
      <path d="M55 46.5C56.8 49.5 61.2 49.5 63 46.5" stroke="#221D34" strokeWidth="3.1" strokeLinecap="round" />
      {/* Soft gentle worried mouth */}
      <path d="M40 59.5C43 55 53 55 56 59.5" stroke="#221D34" strokeWidth="3.1" strokeLinecap="round" />
    </svg>
  );
}
