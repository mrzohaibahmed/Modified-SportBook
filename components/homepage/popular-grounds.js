"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"

// Fallback mock data
const mockGrounds = [
  {
    id: 1,
    name: "Elite Sports Complex",
    image: "/modern-indoor-sports-complex-with-multiple-courts.jpg",
    sport: "Multi-Sport",
    location: "Downtown",
    price: "$25.00/hour",
    rating: 4.8,
    courts: 4,
  },
  {
    id: 2,
    name: "Champions Cricket Arena",
    image: "/indoor-cricket-pitch-with-professional-lighting.jpg",
    sport: "Cricket",
    location: "Sports District",
    price: "$30.00/hour",
    rating: 4.9,
    courts: 2,
  },
  {
    id: 3,
    name: "Futsal Pro Center",
    image: "/professional-futsal-court-with-blue-and-orange-col.jpg",
    sport: "Futsal",
    location: "City Center",
    price: "$20.00/hour",
    rating: 4.7,
    courts: 3,
  },
]

export function PopularGrounds() {
  const [popularGrounds, setPopularGrounds] = useState(mockGrounds)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchPopularGrounds = async () => {
      try {
        const response = await fetch('/api/grounds')
        if (response.ok) {
          const groundsData = await response.json()
          // Transform and take first 3 grounds as popular
          const transformedGrounds = groundsData.slice(0, 3).map(ground => ({
            id: ground._id,
            name: ground.name,
            image: ground.images?.[0] || "/placeholder.svg",
            sport: ground.sportType,
            location: ground.address.split(',')[0] || "Unknown",
            price: `$${ground.pricePerHour.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/hour`,
            rating: ground.rating || 4.5,
            courts: ground.numberOfCourts,
          }))
          
          if (transformedGrounds.length > 0) {
            setPopularGrounds(transformedGrounds)
          }
        } else {
          console.error('Failed to fetch popular grounds')
        }
      } catch (error) {
        console.error('Error fetching popular grounds:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchPopularGrounds()
  }, [])
  if (isLoading) {
    return (
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-navy mb-4">Popular Grounds</h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Discover the most booked sports facilities in your area
            </p>
          </div>
          <div className="flex justify-center">
            <div className="text-gray-600">Loading popular grounds...</div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <motion.section
      className="bg-white py-20"
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45 }}
    >
      <div className="container mx-auto px-4">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-4xl font-bold tracking-tight text-navy md:text-5xl">Popular Grounds</h2>
          <p className="mx-auto max-w-2xl text-xl text-gray-600">
            Discover the most booked sports facilities in your area
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {popularGrounds.map((ground) => (
            <Card
              key={ground.id}
              className="overflow-hidden rounded-xl border border-gray-100 shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
            >
              <div className="relative">
                <img src={ground.image || "/placeholder.svg"} alt={ground.name} className="w-full h-48 object-cover" />
                <Badge className="absolute top-3 left-3 bg-orange text-white">{ground.sport}</Badge>
              </div>
              <CardHeader>
                <CardTitle className="text-navy">{ground.name}</CardTitle>
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <span>📍 {ground.location}</span>
                  <span>⭐ {ground.rating}</span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-lg font-semibold text-orange">{ground.price}</span>
                  <span className="text-sm text-gray-600">{ground.courts} courts available</span>
                </div>
                <Link href={`/booking/${ground.id}`}>
                  <Button className="w-full bg-navy hover:bg-navy/90 text-white">Book Now</Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-12 text-center">
          <Link href="/grounds">
            <Button
              size="lg"
              variant="outline"
              className="rounded-xl border-2 border-navy bg-transparent text-navy transition-all duration-300 ease-in-out hover:scale-105 hover:bg-navy hover:text-white hover:shadow-md"
            >
              View All Grounds
            </Button>
          </Link>
        </div>
      </div>
    </motion.section>
  )
}
