"use client"

import { motion } from "framer-motion"
import { Card, CardContent } from "@/components/ui/card"

const features = [
  {
    icon: "🏟️",
    title: "Premium Facilities",
    description:
      "Access to top-quality indoor sports facilities with modern amenities and professional-grade equipment.",
  },
  {
    icon: "📱",
    title: "Easy Booking",
    description: "Book your favorite courts in just a few clicks. Real-time availability and instant confirmation.",
  },
  {
    icon: "⭐",
    title: "Verified Reviews",
    description: "Read authentic reviews from other players to choose the best facilities for your needs.",
  },
  {
    icon: "🤖",
    title: "AI Recommendations",
    description: "Get personalized ground suggestions based on your preferences, location, and playing schedule.",
  },
]

const item = {
  hidden: { opacity: 0, y: 20 },
  show: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  }),
}

export function FeaturesSection() {
  return (
    <motion.section
      className="bg-muted-gray py-20"
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5 }}
    >
      <div className="container mx-auto px-4">
        <motion.div
          className="mb-16 text-center"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
        >
          <h2 className="mb-4 text-4xl font-bold tracking-tight text-navy md:text-5xl">Why Choose SportBook?</h2>
          <p className="mx-auto max-w-2xl text-xl text-gray-600">
            We make it easy to find and book the perfect sports facility for your game
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <motion.div key={index} custom={index} variants={item} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-40px" }}>
              <Card className="h-full rounded-xl border border-gray-200/80 bg-white shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <CardContent className="p-6 text-center">
                  <div className="mb-4 text-4xl">{feature.icon}</div>
                  <h3 className="mb-3 text-xl font-semibold text-navy">{feature.title}</h3>
                  <p className="text-gray-600">{feature.description}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.section>
  )
}
