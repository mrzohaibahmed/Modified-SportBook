"use client"

import { USER_LOCATION_MARKER_SVG, GROUND_MARKER_SVG } from "@/components/map/marker-svgs"

function svgToDataUrl(svg) {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

let groundMarkerInstance = null
let userMarkerInstance = null

function getLeaflet() {
  if (typeof window === "undefined") return null
  const leaflet = require("leaflet")
  return leaflet.default ?? leaflet
}

function ensureMarkers() {
  if (groundMarkerInstance) return
  const L = getLeaflet()
  if (!L) return

  groundMarkerInstance = new L.Icon({
    iconUrl: svgToDataUrl(GROUND_MARKER_SVG),
    iconSize: [36, 44],
    iconAnchor: [18, 44],
    popupAnchor: [0, -44],
    className: "custom-marker-icon",
  })

  userMarkerInstance = new L.Icon({
    iconUrl: svgToDataUrl(USER_LOCATION_MARKER_SVG),
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -40],
    className: "custom-marker-icon",
  })
}

export function getGroundMarker() {
  ensureMarkers()
  return groundMarkerInstance
}

export function getUserMarker() {
  ensureMarkers()
  return userMarkerInstance
}

/**
 * Preload marker images to avoid layout shift when map renders.
 */
export function preloadMapIcons() {
  if (typeof window === "undefined") return
  ensureMarkers()
  const urls = [svgToDataUrl(USER_LOCATION_MARKER_SVG), svgToDataUrl(GROUND_MARKER_SVG)]
  urls.forEach((url) => {
    const img = new Image()
    img.src = url
  })
}
