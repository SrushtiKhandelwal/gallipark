CREATE TYPE "public"."camera_kind" AS ENUM('phone', 'shop', 'city');--> statement-breakpoint
ALTER TYPE "public"."report_source" ADD VALUE 'camera';--> statement-breakpoint
CREATE TABLE "camera_readings" (
	"id" serial PRIMARY KEY NOT NULL,
	"camera_id" integer NOT NULL,
	"zone_id" integer NOT NULL,
	"cars" integer NOT NULL,
	"two_wheelers" integer NOT NULL,
	"spots_in_view" integer NOT NULL,
	"occupancy" double precision NOT NULL,
	"confidence" double precision DEFAULT 0 NOT NULL,
	"frames" integer DEFAULT 0 NOT NULL,
	"payload_bytes" integer DEFAULT 0 NOT NULL,
	"simulated" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cameras" (
	"id" serial PRIMARY KEY NOT NULL,
	"zone_id" integer NOT NULL,
	"name" text NOT NULL,
	"kind" "camera_kind" DEFAULT 'phone' NOT NULL,
	"host" text,
	"spots_in_view" integer NOT NULL,
	"key_hash" text NOT NULL,
	"last_seen_at" timestamp with time zone,
	"simulated" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "camera_readings" ADD CONSTRAINT "camera_readings_camera_id_cameras_id_fk" FOREIGN KEY ("camera_id") REFERENCES "public"."cameras"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "camera_readings" ADD CONSTRAINT "camera_readings_zone_id_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."zones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cameras" ADD CONSTRAINT "cameras_zone_id_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."zones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "camera_readings_cam_time_idx" ON "camera_readings" USING btree ("camera_id","created_at");--> statement-breakpoint
CREATE INDEX "camera_readings_zone_time_idx" ON "camera_readings" USING btree ("zone_id","created_at");--> statement-breakpoint
CREATE INDEX "cameras_zone_idx" ON "cameras" USING btree ("zone_id");