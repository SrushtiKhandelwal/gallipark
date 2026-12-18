/** Calm pulse dot + small uppercase label, e.g. "Live · Nagpur". */
export function LiveLabel({ children, tone = "default", className = "" }: { children: React.ReactNode; tone?: "default" | "onBrand"; className?: string }) {
  return (
    <span className={`gp-kicker inline-flex items-center gap-2 ${tone === "onBrand" ? "text-white" : "text-muted"} ${className}`}>
      <span className={`gp-live-dot ${tone === "onBrand" ? "text-[#7ee2a8]" : "text-free-paint"}`} aria-hidden />
      {children}
    </span>
  );
}
