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
  /** Camera node watching this lane, if any (the most trusted source). */
  camera: ZoneCamera | null;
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
  recent: { status: "free" | "filling" | "full"; source: "driver" | "mitra" | "qr" | "officer" | "camera"; createdAt: string }[];
  mitra: { name: string; shopName: string | null } | null;
  vehicle: Vehicle;
  at: string;
};

// ---------------------------------------------------------------------------
// Camera nodes (the headline feature). A camera node is a phone / shop CCTV /
// city CCTV pointed at a lane. Detection runs ON THE DEVICE; only counts are sent.
// ---------------------------------------------------------------------------

export type CameraKind = "phone" | "shop" | "city";

/** Latest numbers a camera node sent. */
export type CameraReadingDTO = {
  at: string;
  cars: number;
  twoWheelers: number;
  /** cars + twoWheelers */
  vehicles: number;
  /** 0..1 share of the spots in view that are taken (a 2-wheeler counts as 0.35 of a car space) */
  occupancy: number;
  /** mean detection score 0..1 */
  confidence: number;
};

/** /api/cameras item */
export type CameraDTO = {
  id: number;
  zoneId: number;
  areaId: string;
  zoneNameEn: string;
  zoneNameHi: string;
  zoneNameMr: string;
  name: string;
  kind: CameraKind;
  /** Who runs it: a shop name, "NMC Smart City", or null for a volunteer phone */
  host: string | null;
  /** Car-sized parking spaces this camera can see */
  spotsInView: number;
  lat: number;
  lng: number;
  /** Sent a reading in the last 3 minutes */
  online: boolean;
  lastSeenAt: string | null;
  last: CameraReadingDTO | null;
  readingsToday: number;
  simulated: boolean;
};

export type CameraStats = {
  total: number;
  online: number;
  lanesCovered: number;
  lanesTotal: number;
  /** share of all car spaces that some camera can see, 0..1 */
  capacityCovered: number;
  readingsToday: number;
  /** average size of one reading as sent over the network */
  avgPayloadBytes: number;
  /** always 0: frames never leave the device */
  videoBytesSent: 0;
};

export type CamerasResponse = { cameras: CameraDTO[]; stats: CameraStats; at: string };
export type CameraDetailResponse = { camera: CameraDTO; readings: CameraReadingDTO[]; at: string };
/** POST /api/cameras -> 201 */
export type CameraRegisterResponse = { camera: CameraDTO; key: string };
/** POST /api/cameras/:id/readings -> 201 */
export type CameraReadingResponse = {
  ok: true;
  reading: CameraReadingDTO;
  status: "free" | "filling" | "full";
  zone: { id: number; freeSpots: number; capacity: number; status: "free" | "filling" | "full"; basis: string };
  /** bytes of the request body we received */
  payloadBytes: number;
};

/** Camera info attached to a lane (ZoneDTO.camera). */
export type ZoneCamera = {
  id: number;
  name: string;
  kind: CameraKind;
  host: string | null;
  spotsInView: number;
  online: boolean;
  lastSeenAt: string | null;
  vehicles: number | null;
  occupancy: number | null;
};
