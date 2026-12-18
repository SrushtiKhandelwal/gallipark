// Small geo helpers. Coordinates are [lng, lat] (GeoJSON order) unless named lat/lng.

export type LngLat = [number, number];

/** Great-circle distance in metres. */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Walking minutes for a straight-line distance (street detour factor 1.3, 4.5 km/h). */
export function walkMinutes(meters: number): number {
  return Math.max(1, Math.round((meters * 1.3) / 75));
}

/** Google Maps driving directions to a point (opens the app on phones). */
export function navigateUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

/** Midpoint of a polyline (by vertex), handy for labels and markers. */
export function lineMidpoint(coords: LngLat[]): { lat: number; lng: number } {
  const [lng, lat] = coords[Math.floor(coords.length / 2)];
  return { lat, lng };
}

function toRad(d: number) {
  return (d * Math.PI) / 180;
}
