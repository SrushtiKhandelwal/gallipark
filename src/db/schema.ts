import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// Data model from PRD.md section 7.

export const reportStatus = pgEnum("report_status", ["free", "filling", "full"]);
export const reportSource = pgEnum("report_source", ["driver", "mitra", "qr", "officer", "camera"]);
export const cameraKind = pgEnum("camera_kind", ["phone", "shop", "city"]);
export const vehicleType = pgEnum("vehicle_type", ["2w", "4w"]);

/** A pilot area such as Sitabuldi, Dharampeth or Sadar. */
export const areas = pgTable("areas", {
  id: text("id").primaryKey(), // slug, e.g. "sitabuldi"
  nameEn: text("name_en").notNull(),
  nameHi: text("name_hi").notNull(),
  nameMr: text("name_mr").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  mainStreets: jsonb("main_streets").$type<string[]>().notNull().default([]),
});

/** A side-lane parking zone (one lane, or a stretch of one). */
export const zones = pgTable(
  "zones",
  {
    id: serial("id").primaryKey(),
    areaId: text("area_id")
      .notNull()
      .references(() => areas.id),
    osmId: text("osm_id"),
    nameEn: text("name_en").notNull(),
    nameHi: text("name_hi").notNull(),
    nameMr: text("name_mr").notNull(),
    landmark: text("landmark"),
    /** GeoJSON LineString coordinates, [lng, lat][] */
    geometry: jsonb("geometry").$type<[number, number][]>().notNull(),
    entryLat: doublePrecision("entry_lat").notNull(),
    entryLng: doublePrecision("entry_lng").notNull(),
    joinsMainRoad: text("joins_main_road"),
    lengthM: integer("length_m").notNull(),
    /** Distance from the lane's middle to the area's busy centre; nearer lanes fill faster. */
    distToCentreM: integer("dist_to_centre_m").notNull().default(200),
    capacity2w: integer("capacity_2w").notNull().default(0),
    capacity4w: integer("capacity_4w").notNull().default(0),
    hours: text("hours").notNull().default("08:00-22:00"),
    feePerHour: integer("fee_per_hour").notNull().default(0), // rupees; 0 = free
    rules: text("rules"),
    verifiedByNmc: boolean("verified_by_nmc").notNull().default(false),
    lit: boolean("lit").notNull().default(false),
    watched: boolean("watched").notNull().default(false), // a Lane Mitra or shop keeps an eye on it
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("zones_area_idx").on(t.areaId)],
);

/** One-tap Free / Filling / Full report. */
export const reports = pgTable(
  "reports",
  {
    id: serial("id").primaryKey(),
    zoneId: integer("zone_id")
      .notNull()
      .references(() => zones.id),
    status: reportStatus("status").notNull(),
    source: reportSource("source").notNull().default("driver"),
    deviceHash: text("device_hash").notNull(),
    /** Exact share of spaces taken (0..1) when the reporter counted spots (Lane Mitra counter). Null for one-tap reports. */
    occupancy: doublePrecision("occupancy"),
    simulated: boolean("simulated").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reports_zone_time_idx").on(t.zoneId, t.createdAt)],
);

/** "I parked here" / "I left". Also measures search time. */
export const checkins = pgTable(
  "checkins",
  {
    id: serial("id").primaryKey(),
    zoneId: integer("zone_id")
      .notNull()
      .references(() => zones.id),
    vehicle: vehicleType("vehicle").notNull(),
    deviceHash: text("device_hash").notNull(),
    searchStartedAt: timestamp("search_started_at", { withTimezone: true }),
    parkedAt: timestamp("parked_at", { withTimezone: true }).notNull().defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
    simulated: boolean("simulated").notNull().default(false),
  },
  (t) => [index("checkins_zone_open_idx").on(t.zoneId, t.leftAt)],
);

/** Shopkeeper / resident steward of a lane. */
export const mitras = pgTable("mitras", {
  id: serial("id").primaryKey(),
  zoneId: integer("zone_id")
    .notNull()
    .references(() => zones.id),
  name: text("name").notNull(),
  shopName: text("shop_name"),
  phoneHash: text("phone_hash"),
  trust: doublePrecision("trust").notNull().default(1.5),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Vehicles counted parked on the main street (spillover), by officers or Mitras. */
export const spilloverCounts = pgTable(
  "spillover_counts",
  {
    id: serial("id").primaryKey(),
    areaId: text("area_id")
      .notNull()
      .references(() => areas.id),
    street: text("street").notNull(),
    count: integer("count").notNull(),
    source: reportSource("source").notNull().default("officer"),
    simulated: boolean("simulated").notNull().default(false),
    countedAt: timestamp("counted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("spillover_area_time_idx").on(t.areaId, t.countedAt)],
);

/** Each driver search, for adoption and search-time metrics. */
export const searches = pgTable("searches", {
  id: serial("id").primaryKey(),
  areaId: text("area_id").references(() => areas.id),
  query: text("query"),
  lang: text("lang").notNull().default("en"),
  voice: boolean("voice").notNull().default(false),
  deviceHash: text("device_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---- Resident flags (PRD S5), owned by the platform features ----

export const flagKind = pgEnum("flag_kind", ["blocking_gate", "no_parking_here", "unsafe", "wrong_info", "other"]);
export const flagStatus = pgEnum("flag_status", ["open", "reviewed", "dismissed"]);

/** A resident or driver says something is wrong with a lane ("blocking my gate"). Routed to NMC review. */
export const flags = pgTable(
  "flags",
  {
    id: serial("id").primaryKey(),
    zoneId: integer("zone_id")
      .notNull()
      .references(() => zones.id),
    kind: flagKind("kind").notNull(),
    /** Optional free text, max 280 characters (checked in the API). */
    note: text("note"),
    deviceHash: text("device_hash").notNull(),
    status: flagStatus("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [index("flags_status_time_idx").on(t.status, t.createdAt), index("flags_device_time_idx").on(t.deviceHash, t.createdAt)],
);

export type Area = typeof areas.$inferSelect;
export type Zone = typeof zones.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type Checkin = typeof checkins.$inferSelect;
export type Flag = typeof flags.$inferSelect;

// ---- Camera nodes (headline feature) ----

/**
 * A camera pointed at a lane: a volunteer phone, a shop's gate CCTV, or a city CCTV.
 * Detection runs on the device next to the camera; only counts reach us.
 */
export const cameras = pgTable(
  "cameras",
  {
    id: serial("id").primaryKey(),
    zoneId: integer("zone_id")
      .notNull()
      .references(() => zones.id),
    name: text("name").notNull(),
    kind: cameraKind("kind").notNull().default("phone"),
    host: text("host"),
    /** Car-sized spaces the camera can see. */
    spotsInView: integer("spots_in_view").notNull(),
    /** sha256 of the node's secret key (the key itself is only given to the node once). */
    keyHash: text("key_hash").notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    simulated: boolean("simulated").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("cameras_zone_idx").on(t.zoneId)],
);

/** One count from a camera node. No images: just numbers. */
export const cameraReadings = pgTable(
  "camera_readings",
  {
    id: serial("id").primaryKey(),
    cameraId: integer("camera_id")
      .notNull()
      .references(() => cameras.id, { onDelete: "cascade" }),
    zoneId: integer("zone_id")
      .notNull()
      .references(() => zones.id),
    cars: integer("cars").notNull(),
    twoWheelers: integer("two_wheelers").notNull(),
    spotsInView: integer("spots_in_view").notNull(),
    occupancy: doublePrecision("occupancy").notNull(),
    confidence: doublePrecision("confidence").notNull().default(0),
    frames: integer("frames").notNull().default(0),
    payloadBytes: integer("payload_bytes").notNull().default(0),
    simulated: boolean("simulated").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("camera_readings_cam_time_idx").on(t.cameraId, t.createdAt), index("camera_readings_zone_time_idx").on(t.zoneId, t.createdAt)],
);
