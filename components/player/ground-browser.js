"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { NearbyGroundsMap } from "@/components/map/NearbyGroundsMap"

export function GroundBrowser({ grounds, onBookGround, onToggleFavorite }) {
  const [searchTerm, setSearchTerm] = useState("")
  const [sportFilter, setSportFilter] = useState("all")
  const [priceFilter, setPriceFilter] = useState("all")
  const [locationTerm, setLocationTerm] = useState("")
  const [selectedGround, setSelectedGround] = useState(null)
  const [isGalleryOpen, setIsGalleryOpen] = useState(false)
  const [isNearbyMapOpen, setIsNearbyMapOpen] = useState(false)

  const formatUSD = (value) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const filteredGrounds = grounds
    .filter((ground) => {
      const matchesSearch =
        ground.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ground.description.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesSport = sportFilter === "all" || ground.sportType === sportFilter
      const matchesPrice =
        priceFilter === "all" ||
        (priceFilter === "low" && ground.price <= 2000) ||
        (priceFilter === "medium" && ground.price > 2000 && ground.price <= 3000) ||
        (priceFilter === "high" && ground.price > 3000)
      const matchesLocation =
        locationTerm.trim() === "" || ground.address.toLowerCase().includes(locationTerm.toLowerCase())

      return matchesSearch && matchesSport && matchesPrice && matchesLocation
    })
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-navy">Find Your Perfect Ground</CardTitle>
            <Button
              type="button"
              variant="outline"
              className="bg-transparent border-gray-300 text-gray-700 hover:bg-gray-50"
              onClick={() => setIsNearbyMapOpen(true)}
            >
              View Nearby Grounds
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <Input
                placeholder="Search by ground name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <Select onValueChange={setSportFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Sports" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sports</SelectItem>
                  <SelectItem value="Cricket">Cricket</SelectItem>
                  <SelectItem value="Football">Football</SelectItem>
                  <SelectItem value="Badminton">Badminton</SelectItem>
                  <SelectItem value="Tennis">Tennis</SelectItem>
                  <SelectItem value="Futsal">Futsal</SelectItem>
                  <SelectItem value="Multi-Sport">Multi-Sport</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Select onValueChange={setPriceFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Prices" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Prices</SelectItem>
                  <SelectItem value="low">Under $20</SelectItem>
                  <SelectItem value="medium">$20 - $30</SelectItem>
                  <SelectItem value="high">Over $30</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Input
                placeholder="Search by location (area, street, city)..."
                value={locationTerm}
                onChange={(e) => setLocationTerm(e.target.value)}
                className="w-full"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredGrounds.map((ground) => (
          <Card key={ground.id} className="overflow-hidden hover:shadow-xl transition-shadow duration-300">
            <div className="relative">
              <img
                src={ground.images[0] || "/placeholder.svg"}
                alt={ground.name}
                className="w-full h-48 object-cover"
              />
              <Badge className="absolute top-3 left-3 bg-orange text-white">{ground.sportType}</Badge>
              <Button
                onClick={() => onToggleFavorite(ground.id)}
                variant="ghost"
                size="sm"
                className={`absolute top-3 right-3 ${
                  ground.isFavorite ? "text-red-500" : "text-white"
                } hover:bg-white/20`}
              >
                {ground.isFavorite ? "❤️" : "🤍"}
              </Button>
            </div>
            <CardHeader>
              <CardTitle className="text-navy">{ground.name}</CardTitle>
              <div className="flex items-center justify-between text-sm text-gray-600">
                <span>📍 {ground.address?.split(",")[0] || ground.address}</span>
                <span className="text-yellow-500">★ {(ground.rating || 0).toFixed(1)}</span>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 mb-4 line-clamp-2">{ground.description}</p>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-lg font-semibold text-orange">
                    {formatUSD(ground.price)}/hour
                  </span>
                </div>
                <span className="text-sm text-gray-600">{ground.courts} courts</span>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setSelectedGround(ground)
                    setIsGalleryOpen(true)
                  }}
                  variant="outline"
                  className="flex-1 border-navy text-navy hover:bg-navy/10"
                >
                  View Ground
                </Button>
                <Button onClick={() => onBookGround(ground.id)} className="flex-1 bg-navy hover:bg-navy/90 text-white">
                  Book Now
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredGrounds.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <div className="text-gray-500 mb-4">
              <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1}
                  d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">No grounds found</h3>
            <p className="text-gray-500">Try adjusting your search filters</p>
          </CardContent>
        </Card>
      )}

      {selectedGround && (
        <GroundGalleryModal
          ground={selectedGround}
          isOpen={isGalleryOpen}
          onClose={() => setIsGalleryOpen(false)}
          onBookNow={onBookGround}
        />
      )}

      <NearbyGroundsMap
        isOpen={isNearbyMapOpen}
        grounds={filteredGrounds}
        onClose={() => setIsNearbyMapOpen(false)}
        onBookGround={onBookGround}
      />
    </div>
  )
}
