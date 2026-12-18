// The GalliPark mark as an SVG string, for generated app icons (src/app/icon.tsx, apple-icon.tsx).
// Same drawing as <LogoMark /> in src/components/ui/Logo.tsx: blue parking-sign square,
// white "P", green lane dash.
//
// `maskable` draws a full-bleed square (no rounded corners) with the mark inside the
// central safe zone, as Android expects for adaptive icons.

export function logoSvg({ maskable = false }: { maskable?: boolean } = {}): string {
  const mark = `<path d="M11 24V8h6.2a5 5 0 0 1 0 10H11" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M21.5 23h4" stroke="#7ee2a8" stroke-width="3.2" stroke-linecap="round"/>`;
  if (maskable) {
    // Scale the mark to ~70% and centre it (safe zone is the inner 80% circle).
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#1f4fd1"/><g transform="translate(4.8 4.8) scale(0.7)">${mark}</g></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1f4fd1"/>${mark}</svg>`;
}

export function logoDataUri(opts?: { maskable?: boolean }) {
  return `data:image/svg+xml;base64,${Buffer.from(logoSvg(opts)).toString("base64")}`;
}
