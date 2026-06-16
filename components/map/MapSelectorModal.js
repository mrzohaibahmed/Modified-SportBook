"use client"

import { useState, useEffect } from "react"
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { getGroundMarker, preloadMapIcons } from "@/components/map/map-icons"

const GEOAPIFY_API_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY

function ClickHandler({ onLocationChange }) {
  useMapEvents({
    click(e) {
      onLocationChange(e.latlng)
    },
  })
  return null
}

function RecenterMap({ position }) {
  const map = useMap()
  useEffect(() => {
    if (!position) return
    map.setView(position, map.getZoom(), { animate: true })
  }, [map, position])
  return null
}

async function reverseGeocode(lat, lon) {
  if (!GEOAPIFY_API_KEY) return null
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      apiKey: GEOAPIFY_API_KEY,
    })
    const res = await fetch(`https://api.geoapify.com/v1/geocode/reverse?${params.toString()}`)
    if (!res.ok) return null
    const data = await res.json()
    const feature = data.features?.[0]
    return feature?.properties?.formatted || null
  } catch (e) {
    console.error("Geoapify reverse geocoding error:", e)
    return null
  }
}

async function forwardGeocode(address) {
  if (!GEOAPIFY_API_KEY || !address?.trim()) return null
  try {
    const params = new URLSearchParams({
      text: address.trim(),
      limit: "1",
      apiKey: GEOAPIFY_API_KEY,
    })
    const res = await fetch(`https://api.geoapify.com/v1/geocode/search?${params.toString()}`)
    if (!res.ok) return null
    const data = await res.json()
    const feature = data.features?.[0]
    if (!feature) return null
    return {
      lat: feature.properties?.lat,
      lng: feature.properties?.lon,
      formatted: feature.properties?.formatted || address.trim(),
    }
  } catch (e) {
    console.error("Geoapify forward geocoding error:", e)
    return null
  }
}

export function MapSelectorModal({ isOpen, initialPosition, searchAddress, onClose, onSelectLocation }) {
  const [selected, setSelected] = useState(initialPosition || null)
  const [isSearching, setIsSearching] = useState(false)

  useEffect(() => {
    if (isOpen) preloadMapIcons()
  }, [isOpen])
  const [isSaving, setIsSaving] = useState(false)
  const [addressPreview, setAddressPreview] = useState("")

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false

    const syncFromAddress = async () => {
      const q = String(searchAddress || "").trim()
      if (q.length < 3) return
      setIsSearching(true)
      const result = await forwardGeocode(q)
      if (cancelled) return
      setIsSearching(false)
      if (!result?.lat || !result?.lng) return
      const next = { lat: Number(result.lat), lng: Number(result.lng) }
      if (Number.isFinite(next.lat) && Number.isFinite(next.lng)) {
        setSelected(next)
        setAddressPreview(result.formatted || q)
      }
    }

    syncFromAddress()
    return () => {
      cancelled = true
    }
  }, [isOpen, searchAddress])

  if (!isOpen) return null

  const center = selected || initialPosition || { lat: 31.5204, lng: 74.3587 } // Lahore

  const handleLocationChange = async (latlng) => {
    setSelected(latlng)
    const addr = await reverseGeocode(latlng.lat, latlng.lng)
    if (addr) {
      setAddressPreview(addr)
    } else {
      setAddressPreview("")
    }
  }

  const handleUseLocation = async () => {
    if (!selected) return
    try {
      setIsSaving(true)
      let address = addressPreview
      if (!address) {
        const resolved = await reverseGeocode(selected.lat, selected.lng)
        if (resolved) address = resolved
      }
      onSelectLocation?.({
        address,
        latitude: selected.lat,
        longitude: selected.lng,
      })
      onClose?.()
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <CardContent className="p-0 flex-1 flex flex-col">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="text-lg font-semibold text-navy">Select Ground Location</h2>
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Close
            </button>
          </div>
          <div className="flex-1">
            <MapContainer
              center={center}
              zoom={13}
              style={{ height: "360px", width: "100%" }}
              scrollWheelZoom={true}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <RecenterMap position={selected} />
              <ClickHandler onLocationChange={handleLocationChange} />
              {selected && <Marker position={selected} icon={getGroundMarker()} />}
            </MapContainer>
          </div>
          <div className="p-4 border-t space-y-2">
            {isSearching && (
              <p className="text-sm text-gray-600">Matching typed address on map...</p>
            )}
            {addressPreview && (
              <p className="text-sm text-gray-700">
                <span className="font-semibold">Selected address:</span> {addressPreview}
              </p>
            )}
            <div className="flex gap-3">
              <Button
                type="button"
                onClick={handleUseLocation}
                disabled={!selected || isSaving}
                className="flex-1 bg-orange hover:bg-orange/90 text-white"
              >
                {isSaving ? "Saving..." : "Use This Location"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="flex-1 bg-transparent"
              >
                Cancel
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

