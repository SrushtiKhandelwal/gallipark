import type { Availability } from "./availability";

export type Vehicle = "2w" | "4w";

/** A zone as the API returns it (/api/zones, /api/zones/:id). */
export type ZoneDTO = {
  id: number;
  areaId: string;
  nameEn: string;
  nameHi: string;
  nameMr: string;
  landmark: string | null;
  /** GeoJSON LineString coordinates [lng, lat][] */
  geometry: [number, number][];
  /** Where the lane meets the main road (drive here) */
  entry: { lat: number; lng: number };
  joinsMainRoad: string | null;
  lengthM: number;
  distToCentreM: number;
  capacity2w: number;
  capacity4w: number;
  hours: string;
  feePerHour: number;
  rules: string | null;
  verifiedByNmc: boolean;
  lit: boolean;
  watched: boolean;
  hasMitra: boolean;
  availability: Availability;
};

/** /api/areas item */
export type AreaSummary = {
  id: string;
  nameEn: string;
  nameHi: string;
  nameMr: string;
  lat: number;
  lng: number;
  mainStreets: string[];
  zoneCount: number;
  freeSpots: number;
  freeZones: number;
  capacity: number;
};

export type ZonesResponse = { zones: ZoneDTO[]; vehicle: Vehicle; at: string };
export type AreasResponse = { areas: AreaSummary[]; vehicle: Vehicle; at: string };
export type ZoneDetailResponse = {
  zone: ZoneDTO;
  recent: { status: "free" | "filling" | "full"; source: "driver" | "mitra" | "qr" | "officer"; createdAt: string }[];
  mitra: { name: string; shopName: string | null } | null;
  vehicle: Vehicle;
  at: string;
};
