"use client"

import L from "leaflet"
import { USER_LOCATION_MARKER_SVG, GROUND_MARKER_SVG } from "@/components/map/marker-svgs"

function svgToDataUrl(svg) {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

/**
 * Preload marker images to avoid layout shift when map renders.
 */
export function preloadMapIcons() {
  if (typeof window === "undefined") return
  const urls = [svgToDataUrl(USER_LOCATION_MARKER_SVG), svgToDataUrl(GROUND_MARKER_SVG)]
  urls.forEach((url) => {
    const img = new Image()
    img.src = url
  })
}

/** Pin-style ground marker (orange teardrop) */
const groundMarker = new L.Icon({
  iconUrl: svgToDataUrl(GROUND_MARKER_SVG),
  iconSize: [36, 44],
  iconAnchor: [18, 44],
  popupAnchor: [0, -44],
  className: "custom-marker-icon",
})

/** Pin-style user location marker (blue teardrop) */
const userMarker = new L.Icon({
  iconUrl: svgToDataUrl(USER_LOCATION_MARKER_SVG),
  iconSize: [32, 40],
  iconAnchor: [16, 40],
  popupAnchor: [0, -40],
  className: "custom-marker-icon",
})

export { groundMarker, userMarker }
