/** Empty-state art: one quiet galli with empty dashed slots and a P sign at its mouth. */
export function EmptyLanes({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 96" className={className} aria-hidden fill="none">
      <rect x="0" y="70" width="160" height="18" fill="#e7e5e4" />
      <path d="M0 79h160" stroke="#fff" strokeWidth="1.5" strokeDasharray="7 6" />
      <rect x="66" y="6" width="28" height="64" rx="3" fill="#f1f0ec" />
      <path d="M66 70V9M94 70V9" stroke="#d6d3d1" strokeWidth="1.25" />
      {[14, 34, 54].map((y) => (
        <rect key={y} x="69.5" y={y} width="10" height="14" rx="2.5" stroke="#a8a29e" strokeWidth="1.5" strokeDasharray="3 2.5" />
      ))}
      <path d="M54 68V52" stroke="#78716c" strokeWidth="2" strokeLinecap="round" />
      <rect x="45" y="33" width="18" height="18" rx="4" fill="#1f4fd1" />
      <path d="M51 46.5v-9h3.4a2.6 2.6 0 0 1 0 5.2H51" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
