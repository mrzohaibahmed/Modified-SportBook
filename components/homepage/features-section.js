"use client"

import { motion } from "framer-motion"
import { Building2, CalendarCheck, ShieldCheck, Sparkles } from "lucide-react"

const features = [
  {
    icon: Building2,
    title: "Premium Facilities",
    description:
      "Access to top-quality indoor sports facilities with modern amenities and professional-grade equipment.",
  },
  {
    icon: CalendarCheck,
    title: "Easy Booking",
    description: "Book your favorite courts in just a few clicks. Real-time availability and instant confirmation.",
  },
  {
    icon: ShieldCheck,
    title: "Verified Reviews",
    description: "Read authentic reviews from other players to choose the best facilities for your needs.",
  },
  {
    icon: Sparkles,
    title: "AI Recommendations",
    description: "Get personalized ground suggestions based on your preferences, location, and playing schedule.",
  },
]

export function FeaturesSection() {
  return (
    <section className="bg-background py-20 sm:py-28">
      <div className="app-container">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">Why Choose SportBook?</h2>
          <p className="mt-4 text-lg text-muted-foreground sm:text-xl">
            We make it easy to find and book the perfect sports facility for your game.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {features.map(({ icon: Icon, title, description }, index) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: index * 0.06, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[20px] bg-card p-7 shadow-soft"
            >
              <div className="flex size-12 items-center justify-center rounded-[14px] bg-orange/12">
                <Icon className="size-6 text-orange" aria-hidden />
              </div>
              <h3 className="mt-6 text-lg font-semibold text-foreground">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
