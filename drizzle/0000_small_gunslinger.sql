CREATE TYPE "public"."report_source" AS ENUM('driver', 'mitra', 'qr', 'officer');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('free', 'filling', 'full');--> statement-breakpoint
CREATE TYPE "public"."vehicle_type" AS ENUM('2w', '4w');--> statement-breakpoint
CREATE TABLE "areas" (
	"id" text PRIMARY KEY NOT NULL,
	"name_en" text NOT NULL,
	"name_hi" text NOT NULL,
	"name_mr" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"main_streets" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "checkins" (
	"id" serial PRIMARY KEY NOT NULL,
	"zone_id" integer NOT NULL,
	"vehicle" "vehicle_type" NOT NULL,
	"device_hash" text NOT NULL,
	"search_started_at" timestamp with time zone,
	"parked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"left_at" timestamp with time zone,
	"simulated" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mitras" (
	"id" serial PRIMARY KEY NOT NULL,
	"zone_id" integer NOT NULL,
	"name" text NOT NULL,
	"shop_name" text,
	"phone_hash" text,
	"trust" double precision DEFAULT 1.5 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"zone_id" integer NOT NULL,
	"status" "report_status" NOT NULL,
	"source" "report_source" DEFAULT 'driver' NOT NULL,
	"device_hash" text NOT NULL,
	"simulated" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "searches" (
	"id" serial PRIMARY KEY NOT NULL,
	"area_id" text,
	"query" text,
	"lang" text DEFAULT 'en' NOT NULL,
	"voice" boolean DEFAULT false NOT NULL,
	"device_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spillover_counts" (
	"id" serial PRIMARY KEY NOT NULL,
	"area_id" text NOT NULL,
	"street" text NOT NULL,
	"count" integer NOT NULL,
	"source" "report_source" DEFAULT 'officer' NOT NULL,
	"simulated" boolean DEFAULT false NOT NULL,
	"counted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zones" (
	"id" serial PRIMARY KEY NOT NULL,
	"area_id" text NOT NULL,
	"osm_id" text,
	"name_en" text NOT NULL,
	"name_hi" text NOT NULL,
	"name_mr" text NOT NULL,
	"landmark" text,
	"geometry" jsonb NOT NULL,
	"entry_lat" double precision NOT NULL,
	"entry_lng" double precision NOT NULL,
	"joins_main_road" text,
	"length_m" integer NOT NULL,
	"capacity_2w" integer DEFAULT 0 NOT NULL,
	"capacity_4w" integer DEFAULT 0 NOT NULL,
	"hours" text DEFAULT '08:00-22:00' NOT NULL,
	"fee_per_hour" integer DEFAULT 0 NOT NULL,
	"rules" text,
	"verified_by_nmc" boolean DEFAULT false NOT NULL,
	"lit" boolean DEFAULT false NOT NULL,
	"watched" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_zone_id_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."zones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mitras" ADD CONSTRAINT "mitras_zone_id_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."zones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_zone_id_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."zones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "searches" ADD CONSTRAINT "searches_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spillover_counts" ADD CONSTRAINT "spillover_counts_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zones" ADD CONSTRAINT "zones_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checkins_zone_open_idx" ON "checkins" USING btree ("zone_id","left_at");--> statement-breakpoint
CREATE INDEX "reports_zone_time_idx" ON "reports" USING btree ("zone_id","created_at");--> statement-breakpoint
CREATE INDEX "spillover_area_time_idx" ON "spillover_counts" USING btree ("area_id","counted_at");--> statement-breakpoint
CREATE INDEX "zones_area_idx" ON "zones" USING btree ("area_id");