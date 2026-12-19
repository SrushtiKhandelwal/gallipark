"use client";

import { useEffect, useMemo, useRef } from "react";
import Map, { Layer, Marker, Source, type MapRef } from "react-map-gl/maplibre";
import type { ExpressionSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "@/lib/maplibre";
import type { ZoneDTO } from "@/lib/types";
import { STATUS_COLOR } from "@/components/ui/statusColors";

export const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

/** Warm the grey Positron basemap so it sits on the GalliPark canvas (paint only; layers stay). */
const BASEMAP_PAINT: [layer: string, prop: "background-color" | "fill-color" | "fill-outline-color", value: string][] = [
  ["background", "background-color", "#f5f4f0"],
  ["landuse_residential", "fill-color", "#efeee9"],
  ["building", "fill-color", "#e9e7e1"],
  ["building", "fill-outline-color", "#dcd9d2"],
  ["park", "fill-color", "#e3eadf"],
  ["water", "fill-color", "#cbd8e2"],
];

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

const SEL: ExpressionSpecification = ["==", ["get", "selected"], 1];

/**
 * Shared map: every lane drawn like road paint in its live status colour (white casing,
 * rounded caps), the selected lane thicker with a soft halo of its own colour, free-spot
 * counts on the lanes when zoomed in, and a blue "P" sign at the selected lane's entry.
 * Used by driver pages and the NMC dashboard.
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
        properties: {
          id: z.id,
          color: STATUS_COLOR[z.availability.status],
          selected: z.id === selectedId ? 1 : 0,
          free: z.availability.freeSpots,
        },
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

  // Fly to the selected lane only when the selection changes (not on every 15 s data refresh).
  const selected = zones.find((z) => z.id === selectedId) ?? null;
  const zonesRef = useRef(zones);
  useEffect(() => {
    zonesRef.current = zones;
  }, [zones]);
  useEffect(() => {
    const z = zonesRef.current.find((x) => x.id === selectedId);
    if (!z || !mapRef.current) return;
    const [lng, lat] = z.geometry[Math.floor(z.geometry.length / 2)];
    mapRef.current.easeTo({ center: [lng, lat], zoom: Math.max(mapRef.current.getZoom(), 16.2), duration: 500 });
  }, [selectedId]);

  // Lanes counted by a camera node get a small camera marker at their far end.
  const cameraLanes = zones.filter((z) => z.camera?.online && z.geometry.length > 0);

  const start = center ?? (zones[0] ? { lat: zones[0].entry.lat, lng: zones[0].entry.lng } : { lat: 21.146, lng: 79.08 });
  const hasSel = selectedId != null && !!selected;

  return (
    <div className={`relative h-full w-full bg-[#f5f4f0] ${className}`}>
      <Map
        ref={mapRef}
        initialViewState={{ longitude: start.lng, latitude: start.lat, zoom: 15 }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={MAP_STYLE}
        interactive={interactive}
        interactiveLayerIds={["zones-hit"]}
        cursor="pointer"
        onLoad={(e) => {
          const m = e.target;
          for (const [layer, prop, value] of BASEMAP_PAINT) {
            try {
              if (m.getLayer(layer)) m.setPaintProperty(layer, prop, value);
            } catch {
              /* basemap changed upstream: keep its own paint */
            }
          }
        }}
        onClick={(e) => {
          const id = e.features?.[0]?.properties?.id;
          if (id != null && onSelect) onSelect(Number(id));
        }}
        attributionControl={{ compact: true }}
      >
        <Source id="zones" type="geojson" data={geojson}>
          {/* soft halo in the selected lane's own colour (not a glow: flat, low opacity) */}
          <Layer
            id="zones-halo"
            type="line"
            filter={SEL}
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{ "line-color": ["get", "color"], "line-opacity": 0.2, "line-width": ["interpolate", ["linear"], ["zoom"], 13, 14, 17, 34] }}
          />
          {/* white casing so lanes read on any background */}
          <Layer
            id="zones-casing"
            type="line"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": "#ffffff",
              "line-width": ["interpolate", ["linear"], ["zoom"], 13, ["case", SEL, 8, 6], 17, ["case", SEL, 19, 15]],
              "line-opacity": hasSel ? ["case", SEL, 1, 0.7] : 1,
            }}
          />
          <Layer
            id="zones-line"
            type="line"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": ["get", "color"],
              "line-width": ["interpolate", ["linear"], ["zoom"], 13, ["case", SEL, 5, 3.5], 17, ["case", SEL, 13, 9]],
              "line-opacity": hasSel ? ["case", SEL, 1, 0.45] : 1,
            }}
          />
          {/* free-spot count on each lane when zoomed in */}
          <Layer
            id="zones-count"
            type="symbol"
            minzoom={15.6}
            layout={{
              "symbol-placement": "line-center",
              "text-field": ["to-string", ["get", "free"]],
              "text-font": ["Noto Sans Bold"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 15.6, 11, 18, 15],
              "text-allow-overlap": false,
              "text-padding": 2,
            }}
            paint={{
              "text-color": "#ffffff",
              "text-halo-color": ["get", "color"],
              "text-halo-width": 2.4,
              "text-opacity": hasSel ? ["case", SEL, 1, 0.6] : 1,
            }}
          />
          {/* wide invisible layer = easy tapping on phones */}
          <Layer id="zones-hit" type="line" paint={{ "line-color": "#000", "line-opacity": 0, "line-width": 24 }} />
        </Source>
        {cameraLanes.map((z) => {
          const [lng, lat] = z.geometry[z.geometry.length - 1];
          const dim = hasSel && z.id !== selectedId;
          return (
            <Marker key={`cam-${z.id}`} longitude={lng} latitude={lat} anchor="center">
              <div
                className="pointer-events-none flex h-6 w-6 items-center justify-center rounded-md border border-white bg-[#1f4fd1] text-white"
                style={{ opacity: dim ? 0.55 : 1, boxShadow: "0 1px 3px rgba(28,25,23,0.3)" }}
                aria-hidden
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 7.5 15.5 4l1.6 5.6L4.6 13.1Z" />
                  <path d="M17.1 6.4 20.5 5.5M7.5 12.3l1 3.7H4v4" />
                </svg>
              </div>
            </Marker>
          );
        })}
        {selected && (
          <Marker longitude={selected.entry.lng} latitude={selected.entry.lat} anchor="bottom">
            <div className="pointer-events-none flex flex-col items-center" aria-hidden>
              <svg width="30" height="30" viewBox="0 0 24 24" style={{ filter: "drop-shadow(0 2px 3px rgba(28,25,23,0.28))" }}>
                <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="5.5" fill="#1f4fd1" stroke="#fff" strokeWidth="1.5" />
                <path d="M8.5 18V6h4.4a3.6 3.6 0 0 1 0 7.2H8.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="h-2.5 w-[2px] bg-[#1c1917]" />
              <div className="h-1.5 w-1.5 -translate-y-px rounded-full bg-[#1c1917] ring-2 ring-white" />
            </div>
          </Marker>
        )}
        {focus && (
          <Marker longitude={focus.lng} latitude={focus.lat} anchor="center">
            <div className="relative flex h-9 w-9 items-center justify-center" title={focus.label}>
              <span className="absolute inset-0 rounded-full bg-accent/15" aria-hidden />
              <span className="relative h-4 w-4 rounded-full border-[3px] border-white bg-accent shadow-[0_1px_3px_rgba(28,25,23,0.35)]" />
            </div>
          </Marker>
        )}
      </Map>
    </div>
  );
}
