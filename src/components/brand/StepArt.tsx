/**
 * Small line drawings for the three "how it works" steps, in the GalliScene language:
 * 1 Find (a location ring between two gallis), 2 Park (a car turning into a lane with a P sign),
 * 3 Update (three signal marks, one tapped).
 */
const INK = "#18181b";
const ROAD = "#e7e5e4";
const BLUE = "#1f4fd1";
const FREE = "#16a34a";
const FILLING = "#d97706";
const FULL = "#dc2626";

export function StepArt({ step, className = "" }: { step: 1 | 2 | 3; className?: string }) {
  return (
    <svg viewBox="0 0 120 72" className={className} aria-hidden fill="none">
      {step === 1 && (
        <>
          <rect x="0" y="50" width="120" height="14" fill={ROAD} />
          <rect x="22" y="8" width="14" height="42" fill={ROAD} />
          <rect x="84" y="8" width="14" height="42" fill={ROAD} />
          <path d="M0 57h120" stroke="#fff" strokeWidth="1.5" strokeDasharray="6 5" />
          <circle cx="60" cy="30" r="13" stroke={BLUE} strokeWidth="2" />
          <circle cx="60" cy="30" r="4.5" fill={BLUE} />
          <path d="M60 12v-5M60 53v-5M42 30h-5M83 30h-5" stroke={BLUE} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {step === 2 && (
        <>
          <rect x="0" y="50" width="120" height="14" fill={ROAD} />
          <rect x="62" y="4" width="22" height="46" fill={ROAD} />
          <path d="M0 57h120" stroke="#fff" strokeWidth="1.5" strokeDasharray="6 5" />
          <path d="M14 57h46a8 8 0 0 0 8-8V26" stroke={FREE} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 6" />
          <rect x="65" y="9" width="10" height="16" rx="3" fill={INK} />
          <rect x="65.5" y="29.5" width="9" height="14" rx="2.5" stroke={FREE} strokeWidth="1.5" strokeDasharray="3 2.5" />
          <path d="M98 50V34" stroke="#78716c" strokeWidth="2" strokeLinecap="round" />
          <rect x="90" y="16" width="16" height="16" rx="3.5" fill={BLUE} />
          <path d="M95 28.5v-9h3.2a2.5 2.5 0 0 1 0 5H95" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {step === 3 && (
        <>
          <rect x="0" y="50" width="120" height="14" fill={ROAD} />
          <path d="M0 57h120" stroke="#fff" strokeWidth="1.5" strokeDasharray="6 5" />
          <circle cx="30" cy="26" r="15" stroke={FREE} strokeWidth="1.5" strokeDasharray="2 3" />
          <circle cx="30" cy="26" r="8" fill={FREE} />
          <circle cx="60" cy="26" r="8" fill={FILLING} />
          <circle cx="90" cy="26" r="8" fill={FULL} />
          <path d="M26 26.5l3 3 5.5-6" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
