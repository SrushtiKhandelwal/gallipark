/** The Indian parking sign: blue rounded square, white P. Use as a map entry marker or a bullet of identity. */
export function PSign({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" fill="#1f4fd1" />
      <path d="M8.5 18V6h4.4a3.6 3.6 0 0 1 0 7.2H8.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
