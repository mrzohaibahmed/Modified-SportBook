"use client"

import { useEffect } from "react"
import { MapContainer, TileLayer, Marker } from "react-leaflet"
import { getGroundMarker, preloadMapIcons } from "@/components/map/map-icons"

/** Small, non-interactive-by-scroll map with one pin. Client-only (Leaflet). */
export default function GroundLocationMap({ latitude, longitude, name }) {
  useEffect(() => {
    preloadMapIcons()
  }, [])

  const position = { lat: latitude, lng: longitude }

  return (
    <MapContainer
      center={position}
      zoom={15}
      scrollWheelZoom={false}
      style={{ height: "100%", width: "100%" }}
      aria-label={`Map showing ${name}`}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Marker position={position} icon={getGroundMarker()} title={name} />
    </MapContainer>
  )
}
