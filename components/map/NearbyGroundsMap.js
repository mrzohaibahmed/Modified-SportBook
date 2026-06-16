"use client"

import { useEffect, useState } from "react"
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { getGroundMarker, getUserMarker, preloadMapIcons } from "@/components/map/map-icons"
import { formatPKR } from "@/lib/currency"

function haversineDistance(lat1, lon1, lat2, lon2) {
  const toRad = (v) => (v * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

function RecenterOnUser({ userLocation }) {
  const map = useMap()
  useEffect(() => {
    if (!userLocation) return
    map.setView(userLocation, 14, { animate: true })
  }, [map, userLocation])
  return null
}

export function NearbyGroundsMap({ isOpen, grounds, onClose, onBookGround }) {
  const [userLocation, setUserLocation] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    preloadMapIcons()
  }, [])

  useEffect(() => {
    if (!isOpen) return

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.")
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        })
        setError(null)
      },
      () => {
        setError("Could not access your location. Please allow location access in your browser.")
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }, [isOpen])

  if (!isOpen) return null

  const nearbyGrounds =
    userLocation && grounds
      ? grounds
          .filter((g) => typeof g.latitude === "number" && typeof g.longitude === "number")
          .map((g) => ({
            ...g,
            distanceKm: haversineDistance(userLocation.lat, userLocation.lng, g.latitude, g.longitude),
          }))
          .filter((g) => g.distanceKm <= 5)
          .sort((a, b) => a.distanceKm - b.distanceKm)
      : []

  const center = userLocation || { lat: 31.5204, lng: 74.3587 }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-5xl h-[90vh] overflow-hidden flex flex-col">
        <CardContent className="p-0 flex-1 flex flex-col min-h-0">
          <div className="sticky top-0 z-10 bg-white p-4 border-b flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-navy">Nearby Grounds</h2>
              <p className="text-xs text-gray-500">
                Showing grounds within approximately 5 km of your current location.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-800"
            >
              Close
            </button>
          </div>

          <div className="flex flex-col lg:flex-row flex-1 min-h-0">
            <div className="flex-1 min-h-[320px] lg:min-h-0">
              <MapContainer
                center={center}
                zoom={13}
                style={{ height: "100%", width: "100%" }}
                scrollWheelZoom={true}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <RecenterOnUser userLocation={userLocation} />
                {userLocation && (
                  <Marker position={userLocation} icon={getUserMarker()}>
                    <Popup>Your current location</Popup>
                  </Marker>
                )}
                {nearbyGrounds.map((ground) => (
                  <Marker
                    key={ground.id}
                    position={{ lat: ground.latitude, lng: ground.longitude }}
                    icon={getGroundMarker()}
                  >
                    <Popup>
                      <div className="space-y-1">
                        <p className="font-semibold">{ground.name}</p>
                        <p className="text-xs text-gray-600">{ground.address}</p>
                        <p className="text-sm font-medium text-orange-500">
                          {typeof ground.price === "number" ? formatPKR(ground.price) : "—"}/hr
                        </p>
                        <p className="text-xs text-gray-600">Sport: {ground.sportType || "—"}</p>
                        <p className="text-xs text-orange-500">
                          {ground.distanceKm.toFixed(2)} km away
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          className="mt-1 bg-orange hover:bg-orange/90 text-white w-full"
                          onClick={() => onBookGround?.(ground.id)}
                        >
                          Book This Ground
                        </Button>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l flex flex-col min-h-[220px] lg:min-h-0">
              <div className="px-4 py-3 border-b bg-gray-50">
                <p className="text-sm font-medium text-navy">Nearby results ({nearbyGrounds.length})</p>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {error && <p className="text-xs text-red-500 mb-2">{error}</p>}
                {!userLocation && !error && (
                  <p className="text-xs text-gray-500 mb-2">Detecting your location...</p>
                )}
                {userLocation && nearbyGrounds.length === 0 && (
                  <p className="text-xs text-gray-500">
                    No registered grounds found within 5 km of your location.
                  </p>
                )}
                {nearbyGrounds.map((ground) => (
                  <div key={ground.id} className="border rounded-md p-2 text-sm space-y-1">
                    <p className="font-semibold text-navy">{ground.name}</p>
                    <p className="text-xs text-gray-600 line-clamp-2">{ground.address}</p>
                    <p className="text-sm font-medium text-orange-500">
                      {typeof ground.price === "number" ? formatPKR(ground.price) : "—"}/hr
                    </p>
                    <p className="text-xs text-gray-600">Sport: {ground.sportType || "—"}</p>
                    <p className="text-xs text-orange-500">{ground.distanceKm.toFixed(2)} km away</p>
                    <Button
                      type="button"
                      size="sm"
                      className="mt-1 bg-navy hover:bg-navy/90 text-white w-full"
                      onClick={() => onBookGround?.(ground.id)}
                    >
                      Book This Ground
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

