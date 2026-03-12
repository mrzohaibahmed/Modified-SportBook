"use client"

import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export function ReviewsModal({ groundId, groundName, onClose }) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!groundId) return
    const fetchReviews = async () => {
      try {
        const res = await fetch(`/api/reviews?groundId=${groundId}`)
        if (res.ok) {
          const data = await res.json()
          setReviews(data)
        }
      } catch (e) {
        console.error("Failed to load reviews", e)
      } finally {
        setLoading(false)
      }
    }
    fetchReviews()
  }, [groundId])

  const StarFilled = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-yellow-400 inline" viewBox="0 0 24 24" fill="currentColor">
      <path fillRule="evenodd" d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.007 5.404.433c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.433 2.082-5.006z" clipRule="evenodd" />
    </svg>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg max-h-[85vh] flex flex-col">
        <CardContent className="p-0 flex flex-col flex-1 overflow-hidden">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="text-lg font-semibold text-navy">Reviews - {groundName}</h2>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
          <div className="p-4 overflow-y-auto flex-1">
            {loading ? (
              <p className="text-sm text-gray-500">Loading reviews...</p>
            ) : reviews.length === 0 ? (
              <p className="text-sm text-gray-500">No reviews yet for this ground.</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((r) => (
                  <div key={r._id} className="border rounded-lg p-3 bg-gray-50">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-navy">{r.playerName || "Anonymous"}</span>
                      <div className="flex gap-0.5 items-center">
                        {Array.from({ length: r.rating }, (_, i) => (
                          <StarFilled key={i} />
                        ))}
                        <span className="text-sm text-gray-600 ml-1">{r.rating}/5</span>
                      </div>
                    </div>
                    {r.comment && <p className="text-sm text-gray-700">{r.comment}</p>}
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
