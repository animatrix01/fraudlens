"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";
import { CITY_COORDS, MP_CENTER } from "@/lib/cities";

export default function ScamMapInner({
  data,
}: {
  data: { city: string; count: number }[];
}) {
  const points = data
    .map((d) => ({ ...d, coord: CITY_COORDS[d.city] }))
    .filter((d): d is { city: string; count: number; coord: [number, number] } =>
      Boolean(d.coord),
    );
  const max = Math.max(1, ...points.map((p) => p.count));

  return (
    <MapContainer
      center={MP_CENTER}
      zoom={6}
      scrollWheelZoom={false}
      attributionControl={false}
      className="h-80 w-full"
      style={{ background: "#fbfaf8" }}
    >
      <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
      {points.map((p) => (
        <CircleMarker
          key={p.city}
          center={p.coord}
          radius={8 + (p.count / max) * 22}
          pathOptions={{
            color: "#c2410c",
            fillColor: "#c2410c",
            fillOpacity: 0.18,
            weight: 1.5,
          }}
        >
          <Tooltip direction="top">
            <span style={{ fontWeight: 600 }}>{p.city}</span> — {p.count} report
            {p.count === 1 ? "" : "s"}
          </Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
