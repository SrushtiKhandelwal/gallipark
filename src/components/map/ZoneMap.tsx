"use client";

import { useEffect, useMemo, useRef } from "react";
import Map, { Layer, Marker, Source, type MapRef } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import "@/lib/maplibre";
import type { ZoneDTO } from "@/lib/types";
import { STATUS_COLOR } from "@/components/ui/StatusMark";

export const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

type Props = {
  zones: ZoneDTO[];
  selectedId?: number | null;
  onSelect?: (id: number) => void;
  /** Optional extra point (e.g. the driver's destination or location). */
  focus?: { lat: number; lng: number; label?: string } | null;
  /** Fallback centre when there are no zones. */
  center?: { lat: number; lng: number };
  className?: string;
  interactive?: boolean;
  /** Fit the view to the zones when they first load. Default true. */
  fit?: boolean;
};

/**
 * Shared map: every lane drawn in its live status colour, selected lane emphasised,
 * entry point of the selected lane marked. Used by driver pages and the NMC dashboard.
 */
export default function ZoneMap({ zones, selectedId, onSelect, focus, center, className = "", interactive = true, fit = true }: Props) {
  const mapRef = useRef<MapRef>(null);
  const fittedFor = useRef<string>("");

  const geojson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: zones.map((z) => ({
        type: "Feature" as const,
        id: z.id,
        properties: { id: z.id, color: STATUS_COLOR[z.availability.status], selected: z.id === selectedId ? 1 : 0 },
        geometry: { type: "LineString" as const, coordinates: z.geometry },
      })),
    }),
    [zones, selectedId],
  );

  // Fit to the zones once per distinct set of zones.
  useEffect(() => {
    if (!fit || !zones.length || !mapRef.current) return;
    const key = zones.map((z) => z.id).join(",");
    if (fittedFor.current === key) return;
    fittedFor.current = key;
    let minLng = 180, minLat = 90, maxLng = -180, maxLat = -90;
    for (const z of zones) for (const [lng, lat] of z.geometry) {
      minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
    }
    mapRef.current.fitBounds([[minLng, minLat], [maxLng, maxLat]], { padding: 48, duration: 0, maxZoom: 17 });
  }, [zones, fit]);

  // Fly to the selected lane.
  const selected = zones.find((z) => z.id === selectedId) ?? null;
  useEffect(() => {
    if (!selected || !mapRef.current) return;
    const [lng, lat] = selected.geometry[Math.floor(selected.geometry.length / 2)];
    mapRef.current.easeTo({ center: [lng, lat], zoom: Math.max(mapRef.current.getZoom(), 16.2), duration: 500 });
  }, [selected]);

  const start = center ?? (zones[0] ? { lat: zones[0].entry.lat, lng: zones[0].entry.lng } : { lat: 21.146, lng: 79.08 });

  return (
    <div className={`relative h-full w-full ${className}`}>
      <Map
        ref={mapRef}
        initialViewState={{ longitude: start.lng, latitude: start.lat, zoom: 15 }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={MAP_STYLE}
        interactive={interactive}
        interactiveLayerIds={["zones-hit"]}
        cursor="pointer"
        onClick={(e) => {
          const id = e.features?.[0]?.properties?.id;
          if (id != null && onSelect) onSelect(Number(id));
        }}
        attributionControl={{ compact: true }}
      >
        <Source id="zones" type="geojson" data={geojson}>
          {/* white casing so lanes read on any background */}
          <Layer id="zones-casing" type="line" layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{ "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 13, 5, 17, 14] }} />
          <Layer id="zones-line" type="line" layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": ["get", "color"],
              "line-width": ["interpolate", ["linear"], ["zoom"], 13, ["case", ["==", ["get", "selected"], 1], 5, 3], 17, ["case", ["==", ["get", "selected"], 1], 12, 8]],
              "line-opacity": selectedId ? ["case", ["==", ["get", "selected"], 1], 1, 0.55] : 0.95,
            }} />
          {/* wide invisible layer = easy tapping on phones */}
          <Layer id="zones-hit" type="line" paint={{ "line-color": "#000", "line-opacity": 0, "line-width": 22 }} />
        </Source>
        {selected && (
          <Marker longitude={selected.entry.lng} latitude={selected.entry.lat} anchor="bottom">
            <div className="flex flex-col items-center">
              <div className="rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-white shadow">P</div>
              <div className="h-2 w-px bg-ink" />
            </div>
          </Marker>
        )}
        {focus && (
          <Marker longitude={focus.lng} latitude={focus.lat} anchor="center">
            <div className="h-4 w-4 rounded-full border-[3px] border-white bg-accent shadow" title={focus.label} />
          </Marker>
        )}
      </Map>
    </div>
  );
}
