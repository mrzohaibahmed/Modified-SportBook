"use client"

import React, { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MapSelectorModal } from "@/components/map/MapSelectorModal"
import { MapPin, Upload, X, FileText } from "lucide-react"
import { showWarning } from "@/lib/toast"

const MAX_DOC_SIZE = 2 * 1024 * 1024 // 2 MB

const GEOAPIFY_API_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY
const LAHORE_LAT_MIN = 31.15
const LAHORE_LAT_MAX = 31.75
const LAHORE_LNG_MIN = 74.10
const LAHORE_LNG_MAX = 74.60

function isLahoreByCoords(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= LAHORE_LAT_MIN &&
    lat <= LAHORE_LAT_MAX &&
    lng >= LAHORE_LNG_MIN &&
    lng <= LAHORE_LNG_MAX
  )
}

function isLahoreByText(address) {
  return /lahore/i.test(String(address || ""))
}

async function forwardGeocodeAddress(address) {
  const q = String(address || "").trim()
  if (!GEOAPIFY_API_KEY || q.length < 3) return null
  try {
    const params = new URLSearchParams({
      text: q,
      limit: "1",
      apiKey: GEOAPIFY_API_KEY,
    })
    const res = await fetch(`https://api.geoapify.com/v1/geocode/search?${params.toString()}`)
    if (!res.ok) return null
    const data = await res.json()
    const feature = data.features?.[0]
    if (!feature) return null
    return {
      latitude: feature.properties?.lat,
      longitude: feature.properties?.lon,
      formatted: feature.properties?.formatted || q,
    }
  } catch (e) {
    console.error("Address geocoding failed:", e)
    return null
  }
}

export function AddGroundForm({ onAddGround, onCancel, initialData }) {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    address: "",
    latitude: "",
    longitude: "",
    price: "",
    sportType: "",
    courts: "1",
    images: [],
    businessRegistrationCertificate: "",
    utilityBillCopy: "",
  })

  const [isMapModalOpen, setIsMapModalOpen] = useState(false)
  const [isAddressResolving, setIsAddressResolving] = useState(false)
  const skipNextGeocodeRef = useRef(false)
  const fileInputRef = useRef(null)
  const businessCertInputRef = useRef(null)
  const utilityBillInputRef = useRef(null)

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || "",
        description: initialData.description || "",
        address: initialData.address || "",
        latitude: initialData.latitude?.toString() || "",
        longitude: initialData.longitude?.toString() || "",
        price: initialData.price?.toString() || "",
        sportType: initialData.sportType || "",
        courts: initialData.courts?.toString() || "1",
        images: initialData.images || [],
        businessRegistrationCertificate: initialData.businessRegistrationCertificate || "",
        utilityBillCopy: initialData.utilityBillCopy || "",
      })
    }
  }, [initialData])

  // Auto-fill coordinates while typing address (no map open required).
  useEffect(() => {
    let cancelled = false
    const q = String(formData.address || "").trim()
    if (q.length < 3) return
    if (skipNextGeocodeRef.current) {
      skipNextGeocodeRef.current = false
      return
    }

    const t = setTimeout(async () => {
      setIsAddressResolving(true)
      const result = await forwardGeocodeAddress(q)
      if (cancelled) return
      setIsAddressResolving(false)
      if (!result?.latitude || !result?.longitude) return
      const lat = Number(result.latitude)
      const lng = Number(result.longitude)
      const inLahore = isLahoreByCoords(lat, lng) || isLahoreByText(result.formatted)
      if (!inLahore) {
        showWarning("Only Lahore addresses are allowed.")
        return
      }

      setFormData((prev) => {
        // Avoid replacing if user changed text while request was in-flight.
        if (String(prev.address || "").trim() !== q) return prev
        return {
          ...prev,
          address: result.formatted || prev.address,
          latitude: String(lat),
          longitude: String(lng),
        }
      })
    }, 650)

    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [formData.address])


  // ✅ Form submission handler
  
  const handleSubmit = (e) => {
  e.preventDefault();

  if (!formData.name || !formData.address || !formData.price || !formData.sportType) {
    showWarning("Please fill all required fields (Name, Address, Sport Type, Price per hour).")
    return;
  }

  if (!initialData) {
    if (!formData.businessRegistrationCertificate) {
      showWarning("Business Registration Certificate is required.")
      return
    }
    if (!formData.utilityBillCopy) {
      showWarning("A recent utility bill copy is required as location proof.")
      return
    }
  }

  const lat = Number(formData.latitude)
  const lng = Number(formData.longitude)
  if (!isLahoreByText(formData.address) && !isLahoreByCoords(lat, lng)) {
    showWarning("Only Lahore addresses are allowed.")
    return
  }

  onAddGround({
    name: formData.name,
    description: formData.description,
    address: formData.address,
    latitude: formData.latitude ? Number(formData.latitude) : undefined,
    longitude: formData.longitude ? Number(formData.longitude) : undefined,
    price: Number(formData.price),
    courts: Number(formData.courts),
    sportType: formData.sportType,
    images: formData.images.length > 0 ? formData.images : ["/placeholder.svg?key=default"],
    businessRegistrationCertificate: formData.businessRegistrationCertificate,
    utilityBillCopy: formData.utilityBillCopy,
  });
};


  const handleImageUpload = (e) => {
    const files = e.target.files
    if (files) {
      Array.from(files).forEach((file) => {
        if (file.type.startsWith("image/")) {
          const reader = new FileReader()
          reader.onload = (event) => {
            const imageDataUrl = event.target?.result
            setFormData((prev) => ({
              ...prev,
              images: [...prev.images, imageDataUrl],
            }))
          }
          reader.readAsDataURL(file)
        }
      })
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleImageAdd = () => {
    fileInputRef.current?.click()
  }

  const readDocumentFile = (file, field) => {
    const isImage = file.type.startsWith("image/")
    const isPdf = file.type === "application/pdf"
    if (!isImage && !isPdf) {
      showWarning("Please upload an image or PDF file.")
      return
    }
    if (file.size > MAX_DOC_SIZE) {
      showWarning("Document must be smaller than 2 MB.")
      return
    }
    const reader = new FileReader()
    reader.onload = (event) => {
      setFormData((prev) => ({
        ...prev,
        [field]: event.target?.result || "",
      }))
    }
    reader.readAsDataURL(file)
  }

  const handleDocumentUpload = (e, field, inputRef) => {
    const file = e.target.files?.[0]
    if (file) readDocumentFile(file, field)
    if (inputRef.current) inputRef.current.value = ""
  }

  const clearDocument = (field, inputRef) => {
    setFormData((prev) => ({ ...prev, [field]: "" }))
    if (inputRef.current) inputRef.current.value = ""
  }

  const renderDocumentPreview = (dataUrl, label) => {
    if (!dataUrl) return null
    if (dataUrl.startsWith("data:application/pdf")) {
      return (
        <div className="flex items-center gap-2 rounded-lg border bg-muted-gray p-3 text-sm text-navy">
          <FileText size={20} className="text-orange shrink-0" />
          <span>{label} (PDF uploaded)</span>
        </div>
      )
    }
    return (
      <img
        src={dataUrl}
        alt={label}
        className="h-40 w-full rounded-lg border object-cover"
      />
    )
  }

  return (
    <>
      <Card className="max-w-2xl mx-auto">
        <CardHeader className="bg-navy text-white rounded-t-lg">
          <CardTitle className="text-2xl">{initialData ? "Edit Ground" : "Add New Ground"}</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Ground Name</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              minLength={3}
              maxLength={80}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              required
              minLength={10}
              maxLength={1000}
              className="mt-1"
              rows={3}
            />
          </div>

          <div>
            <Label htmlFor="address">Address</Label>
            <div className="mt-1 flex gap-2 items-stretch">
              <div className="flex-1">
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="Select location from map (or type address)"
                  required
                  minLength={3}
                  maxLength={200}
                  className="w-full"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="bg-transparent"
                onClick={() => setIsMapModalOpen(true)}
                title="Pick from map"
              >
                <MapPin />
              </Button>
            </div>
            {isAddressResolving && (
              <p className="mt-1 text-xs text-gray-500">Matching address and filling coordinates...</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="price">Price per Hour (PKR)</Label>
              <Input
                id="price"
                type="number"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                required
                className="mt-1"
                min="1"
                max="1000000"
                step="1"
              />
            </div>

            <div>
              <Label htmlFor="courts">Number of Courts</Label>
              <Select value={formData.courts} onValueChange={(value) => setFormData({ ...formData, courts: value })}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select courts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 Court</SelectItem>
                  <SelectItem value="2">2 Courts</SelectItem>
                  <SelectItem value="3">3 Courts</SelectItem>
                  <SelectItem value="4">4 Courts</SelectItem>
                  <SelectItem value="5">5 Courts</SelectItem>
                  <SelectItem value="6">6 Courts</SelectItem>
                  <SelectItem value="7">7 Courts</SelectItem>
                  <SelectItem value="8">8 Courts</SelectItem>
                  <SelectItem value="9">9 Courts</SelectItem>
                  <SelectItem value="10">10 Courts</SelectItem>
                  <SelectItem value="11">11 Courts</SelectItem>
                  <SelectItem value="12">12 Courts</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="sportType">Sport Type</Label>
            <Select
              value={formData.sportType}
              onValueChange={(value) => setFormData({ ...formData, sportType: value })}
            >
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select sport type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Cricket">Cricket</SelectItem>
                <SelectItem value="Football">Football</SelectItem>
                <SelectItem value="Badminton">Badminton</SelectItem>
                <SelectItem value="Tennis">Tennis</SelectItem>
                <SelectItem value="Futsal">Futsal</SelectItem>
                <SelectItem value="Padel">Padel</SelectItem>
                <SelectItem value="Multi-Sport">Multi-Sport</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-4 rounded-lg border border-orange/20 bg-orange/5 p-4">
            <div>
              <p className="text-sm font-medium text-navy">Verification Documents</p>
              <p className="text-xs text-gray-600 mt-1">
                Required for new grounds. Upload clear copies of your business registration and a recent utility bill matching the ground location.
              </p>
            </div>

            <div>
              <Label>Business Registration Certificate</Label>
              <input
                ref={businessCertInputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) =>
                  handleDocumentUpload(e, "businessRegistrationCertificate", businessCertInputRef)
                }
              />
              {formData.businessRegistrationCertificate ? (
                <div className="relative mt-2">
                  {renderDocumentPreview(
                    formData.businessRegistrationCertificate,
                    "Business Registration Certificate"
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      clearDocument("businessRegistrationCertificate", businessCertInputRef)
                    }
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                    aria-label="Remove business registration certificate"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => businessCertInputRef.current?.click()}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-6 text-sm text-gray-600 transition-colors hover:border-orange hover:text-navy"
                >
                  <Upload size={16} />
                  Upload Business Registration Certificate
                </button>
              )}
            </div>

            <div>
              <Label>Recent Utility Bill (Location Proof)</Label>
              <input
                ref={utilityBillInputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => handleDocumentUpload(e, "utilityBillCopy", utilityBillInputRef)}
              />
              {formData.utilityBillCopy ? (
                <div className="relative mt-2">
                  {renderDocumentPreview(formData.utilityBillCopy, "Utility Bill")}
                  <button
                    type="button"
                    onClick={() => clearDocument("utilityBillCopy", utilityBillInputRef)}
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                    aria-label="Remove utility bill"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => utilityBillInputRef.current?.click()}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-6 text-sm text-gray-600 transition-colors hover:border-orange hover:text-navy"
                >
                  <Upload size={16} />
                  Upload Utility Bill Copy
                </button>
              )}
            </div>
          </div>

          <div>
            <Label>Ground Images</Label>
            <div className="mt-2 space-y-2">
              {formData.images.map((image, index) => (
                <div key={index} className="flex items-center gap-2">
                  <img
                    src={image || "/placeholder.svg"}
                    alt={`Ground ${index + 1}`}
                    className="w-16 h-16 object-cover rounded"
                  />
                  <span className="text-sm text-gray-600 flex-1">
                    {image.startsWith("data:") ? `Image ${index + 1} (from device)` : image}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        images: formData.images.filter((_, i) => i !== index),
                      })
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />

              <Button type="button" variant="outline" onClick={handleImageAdd} className="w-full bg-transparent">
                📷 Upload Images from Device
              </Button>
              <p className="text-sm text-gray-500">Click to select multiple images from your device</p>
            </div>
          </div>

          <div className="flex gap-4 pt-4">
            <Button type="submit" className="flex-1 bg-orange hover:bg-orange/90 text-white">
              {initialData ? "Update Ground" : "Add Ground"}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel} className="flex-1 bg-transparent">
              Cancel
            </Button>
          </div>
        </form>
        </CardContent>
      </Card>

      <MapSelectorModal
        isOpen={isMapModalOpen}
        initialPosition={
          formData.latitude && formData.longitude
            ? { lat: Number(formData.latitude), lng: Number(formData.longitude) }
            : undefined
        }
        searchAddress={formData.address}
        onClose={() => setIsMapModalOpen(false)}
        onSelectLocation={({ address, latitude, longitude }) => {
          // Address came from map selection; do not re-run forward geocoding.
          skipNextGeocodeRef.current = true
          setFormData((prev) => ({
            ...prev,
            address: address || prev.address,
            latitude: latitude?.toString() || prev.latitude,
            longitude: longitude?.toString() || prev.longitude,
          }))
        }}
      />
    </>
  )
}


