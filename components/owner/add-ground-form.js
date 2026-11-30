"use client"

import dynamic from "next/dynamic"
import React, { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
const MapSelectorModal = dynamic(
  () => import("@/components/map/MapSelectorModal").then((mod) => mod.MapSelectorModal),
  { ssr: false }
)
import { MapPin, Upload, X, FileText } from "lucide-react"
import { showWarning, showError } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { useAuth } from "@/contexts/auth-context"
import { isPdfSource } from "@/lib/file-utils"
import {
  uploadGroundPhoto,
  uploadGroundDocument,
  MAX_GROUND_PHOTO_BYTES,
  MAX_DOCUMENT_BYTES,
} from "@/lib/storage-upload"

const MAX_GROUND_PHOTOS = 10

const formFieldClass =
  "h-10 rounded-md border border-gray-200 bg-white px-3 text-sm text-navy shadow-sm transition-[border-color,box-shadow] duration-200 placeholder:text-gray-400 focus-visible:border-orange focus-visible:ring-2 focus-visible:ring-orange/25 focus-visible:outline-none"

const formLabelClass = "text-xs font-medium text-gray-600 sm:text-sm"

function FormSection({ title, children, className }) {
  return (
    <div className={cn("space-y-3", className)}>
      {title && (
        <p className="border-b border-gray-100 pb-1.5 text-xs font-semibold uppercase tracking-wide text-navy/70">
          {title}
        </p>
      )}
      {children}
    </div>
  )
}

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

const EMPTY_FORM_DATA = {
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
}

function buildFormDataFromInitial(initialData) {
  if (!initialData) return { ...EMPTY_FORM_DATA }
  return {
    name: initialData.name || "",
    description: initialData.description || "",
    address: initialData.address || "",
    latitude: initialData.latitude?.toString() || "",
    longitude: initialData.longitude?.toString() || "",
    price: (initialData.price ?? initialData.pricePerHour)?.toString() || "",
    sportType: initialData.sportType || "",
    courts: (initialData.courts ?? initialData.numberOfCourts)?.toString() || "1",
    images: initialData.images || [],
    businessRegistrationCertificate: initialData.businessRegistrationCertificate || "",
    utilityBillCopy: initialData.utilityBillCopy || "",
  }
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
  const [formData, setFormData] = useState(() => buildFormDataFromInitial(initialData))

  const [isMapModalOpen, setIsMapModalOpen] = useState(false)
  const [isAddressResolving, setIsAddressResolving] = useState(false)
  const { user } = useAuth()
  const [uploadingCount, setUploadingCount] = useState(0)
  const [docPreviews, setDocPreviews] = useState({})
  const skipNextGeocodeRef = useRef(false)
  const fileInputRef = useRef(null)
  const businessCertInputRef = useRef(null)
  const utilityBillInputRef = useRef(null)

  useEffect(() => {
    setFormData(buildFormDataFromInitial(initialData))
    setDocPreviews({})
    if (initialData?.address) {
      skipNextGeocodeRef.current = true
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

  if (uploadingCount > 0) {
    showWarning("Please wait for your files to finish uploading.")
    return
  }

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


  // Runs an upload while keeping the submit button disabled until it ends.
  const trackUpload = async (work, failureMessage) => {
    if (!user?.uid) {
      showError("Please sign in again before uploading files.")
      return null
    }
    setUploadingCount((n) => n + 1)
    try {
      return await work()
    } catch (error) {
      console.error(failureMessage, error)
      showError(failureMessage)
      return null
    } finally {
      setUploadingCount((n) => n - 1)
    }
  }

  // Photos upload straight from the browser to Firebase Storage; only the
  // resulting URL is sent to our API (large inline photos exceeded the
  // server's request size limit).
  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []).filter((file) => file.type.startsWith("image/"))
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
    if (formData.images.length + files.length > MAX_GROUND_PHOTOS) {
      showWarning(`You can add at most ${MAX_GROUND_PHOTOS} photos.`)
      return
    }
    files.forEach(async (file) => {
      if (file.size > MAX_GROUND_PHOTO_BYTES) {
        showWarning(`${file.name} is larger than 5 MB.`)
        return
      }
      const url = await trackUpload(
        () => uploadGroundPhoto(file, user.uid),
        `Couldn't upload ${file.name}. Please try again.`
      )
      if (url) {
        setFormData((prev) => ({ ...prev, images: [...prev.images, url] }))
      }
    })
  }

  const handleImageAdd = () => {
    fileInputRef.current?.click()
  }

  // Verification documents go to PRIVATE storage: the form keeps only the
  // storage path, plus a local preview of the file that was just picked.
  const readDocumentFile = async (file, field) => {
    const isImage = file.type.startsWith("image/")
    const isPdf = file.type === "application/pdf"
    if (!isImage && !isPdf) {
      showWarning("Please upload an image or PDF file.")
      return
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      showWarning("Document must be smaller than 2 MB.")
      return
    }
    const path = await trackUpload(
      () => uploadGroundDocument(file, user.uid),
      "Couldn't upload the document. Please try again."
    )
    if (!path) return
    setFormData((prev) => ({ ...prev, [field]: path }))
    setDocPreviews((prev) => ({ ...prev, [field]: { url: URL.createObjectURL(file), isPdf } }))
  }

  const handleDocumentUpload = (e, field, inputRef) => {
    const file = e.target.files?.[0]
    if (file) readDocumentFile(file, field)
    if (inputRef.current) inputRef.current.value = ""
  }

  const clearDocument = (field, inputRef) => {
    setFormData((prev) => ({ ...prev, [field]: "" }))
    setDocPreviews((prev) => ({ ...prev, [field]: undefined }))
    if (inputRef.current) inputRef.current.value = ""
  }

  // Preview source: the file just picked (local object URL), otherwise the
  // value from the server (a short-lived signed URL, or a legacy data URL).
  const renderDocumentPreview = (field, label) => {
    const value = formData[field]
    if (!value) return null
    const picked = docPreviews[field]
    const dataUrl = picked?.url || value
    const isPdf = picked ? picked.isPdf : isPdfSource(value)
    if (isPdf) {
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
        className="h-32 w-full rounded-lg border object-cover"
      />
    )
  }

  return (
    <>
      <Card className="mx-auto w-full max-w-2xl gap-0 overflow-hidden rounded-xl border border-gray-200/80 bg-white p-0 py-0 shadow-md">
        <CardHeader className="rounded-t-xl bg-navy px-4 py-3 text-white">
          <CardTitle className="text-lg font-semibold">
            {initialData ? "Edit Ground" : "Add New Ground"}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormSection title="Basic Information">
              <div className="space-y-1">
                <Label htmlFor="name" className={formLabelClass}>Ground Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  minLength={3}
                  maxLength={80}
                  className={formFieldClass}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="description" className={formLabelClass}>Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                  minLength={10}
                  maxLength={1000}
                  className={cn(formFieldClass, "min-h-[72px] resize-y py-2")}
                  rows={3}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sportType" className={formLabelClass}>Sport Type</Label>
                <Select
                  value={formData.sportType}
                  onValueChange={(value) => setFormData({ ...formData, sportType: value })}
                >
                  <SelectTrigger className={formFieldClass}>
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
            </FormSection>

            <FormSection title="Location">
              <div className="space-y-1">
                <Label htmlFor="address" className={formLabelClass}>Address</Label>
                <div className="flex gap-2">
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                    placeholder="Select location from map (or type address)"
                    required
                    minLength={3}
                    maxLength={200}
                    className={cn(formFieldClass, "min-w-0 flex-1")}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="shrink-0 border-navy text-navy hover:bg-navy/10"
                    onClick={() => setIsMapModalOpen(true)}
                    title="Pick from map"
                  >
                    <MapPin className="size-4" />
                  </Button>
                </div>
                {isAddressResolving && (
                  <p className="text-xs text-gray-500">Matching address and filling coordinates...</p>
                )}
              </div>
            </FormSection>

            <FormSection title="Pricing & Capacity">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="price" className={formLabelClass}>Price per Hour (PKR)</Label>
                  <Input
                    id="price"
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    required
                    className={formFieldClass}
                    min="1"
                    max="1000000"
                    step="1"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="courts" className={formLabelClass}>Number of Courts</Label>
                  <Select
                    value={formData.courts}
                    onValueChange={(value) => setFormData({ ...formData, courts: value })}
                  >
                    <SelectTrigger className={formFieldClass}>
                      <SelectValue placeholder="Select courts" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n} Court{n > 1 ? "s" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </FormSection>

            <FormSection title="Verification Documents" className="rounded-lg border border-orange/20 bg-orange/5 p-3">
              <p className="text-xs text-gray-600">
                {initialData
                  ? "Upload new files only if you need to replace existing documents."
                  : "Required for new grounds: business registration and a recent utility bill."}
              </p>
              <div className="space-y-1">
                <Label className={formLabelClass}>Business Registration Certificate</Label>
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
                  <div className="relative mt-1">
                    {renderDocumentPreview(
                      "businessRegistrationCertificate",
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
                    className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-4 text-sm text-gray-600 transition-colors hover:border-orange hover:text-navy"
                  >
                    <Upload size={16} />
                    Upload Business Registration Certificate
                  </button>
                )}
              </div>

              <div className="space-y-1">
                <Label className={formLabelClass}>Recent Utility Bill (Location Proof)</Label>
                <input
                  ref={utilityBillInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => handleDocumentUpload(e, "utilityBillCopy", utilityBillInputRef)}
                />
                {formData.utilityBillCopy ? (
                  <div className="relative mt-1">
                    {renderDocumentPreview("utilityBillCopy", "Utility Bill")}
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
                    className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-4 text-sm text-gray-600 transition-colors hover:border-orange hover:text-navy"
                  >
                    <Upload size={16} />
                    Upload Utility Bill Copy
                  </button>
                )}
              </div>
            </FormSection>

            <FormSection title="Ground Images">
              {formData.images.length > 0 && (
                <div className="space-y-2">
                  {formData.images.map((image, index) => (
                    <div key={index} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-muted-gray/40 p-2">
                      <img
                        src={image || "/placeholder.svg"}
                        alt={`Ground ${index + 1}`}
                        className="size-14 shrink-0 rounded object-cover"
                      />
                      <span className="flex-1 truncate text-sm text-gray-600">
                        {image.startsWith("data:") || image.startsWith("https://firebasestorage.googleapis.com/")
                          ? `Image ${index + 1}`
                          : image}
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
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />

              <Button
                type="button"
                variant="outline"
                onClick={handleImageAdd}
                className="w-full border-dashed border-gray-300 bg-transparent py-3 text-gray-600 hover:border-orange hover:text-navy"
              >
                <Upload className="mr-2 size-4" />
                Upload Images from Device
              </Button>
            </FormSection>

            <div className="flex gap-3 pt-2">
              <Button
                type="submit"
                disabled={uploadingCount > 0}
                className="flex-1 bg-orange text-white hover:bg-orange/90"
              >
                {uploadingCount > 0 ? "Uploading files…" : initialData ? "Update Ground" : "Add Ground"}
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


