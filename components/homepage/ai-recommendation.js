"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { showInfo } from "@/lib/toast"

export function AIRecommendation() {
  const [preferences, setPreferences] = useState({
    sport: "",
    day: "",
    time: "",
  })

  const handleGetRecommendations = () => {
    // This would typically call an AI service
    showInfo(`Getting recommendations for ${preferences.sport} on ${preferences.day} at ${preferences.time}`)
  }

  return (
    <motion.section
      className="bg-navy py-20 text-white"
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45 }}
    >
      <div className="container mx-auto px-4">
        <div className="mx-auto max-w-4xl">
          <div className="mb-12 text-center">
            <h2 className="mb-4 text-4xl font-bold tracking-tight md:text-5xl">AI-Powered Recommendations</h2>
            <p className="text-xl text-gray-300">
              Let our AI find the perfect sports facility based on your preferences
            </p>
          </div>

          <Card className="rounded-xl border-white/20 bg-white/10 shadow-lg backdrop-blur-md transition-all duration-300 hover:bg-white/[0.12]">
            <CardHeader>
              <CardTitle className="text-white text-center">Find Your Perfect Match</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="sport" className="text-white">
                    Preferred Sport
                  </Label>
                  <Select onValueChange={(value) => setPreferences({ ...preferences, sport: value })}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white">
                      <SelectValue placeholder="Select sport" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cricket">Cricket</SelectItem>
                      <SelectItem value="football">Football</SelectItem>
                      <SelectItem value="badminton">Badminton</SelectItem>
                      <SelectItem value="tennis">Tennis</SelectItem>
                      <SelectItem value="futsal">Futsal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="day" className="text-white">
                    Preferred Day
                  </Label>
                  <Select onValueChange={(value) => setPreferences({ ...preferences, day: value })}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white">
                      <SelectValue placeholder="Select day" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monday">Monday</SelectItem>
                      <SelectItem value="tuesday">Tuesday</SelectItem>
                      <SelectItem value="wednesday">Wednesday</SelectItem>
                      <SelectItem value="thursday">Thursday</SelectItem>
                      <SelectItem value="friday">Friday</SelectItem>
                      <SelectItem value="saturday">Saturday</SelectItem>
                      <SelectItem value="sunday">Sunday</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="time" className="text-white">
                    Preferred Time
                  </Label>
                  <Input
                    id="time"
                    type="time"
                    className="bg-white/10 border-white/20 text-white"
                    onChange={(e) => setPreferences({ ...preferences, time: e.target.value })}
                  />
                </div>
              </div>

              <div className="text-center">
                <Button
                  onClick={handleGetRecommendations}
                  size="lg"
                  className="bg-orange hover:bg-orange/90 text-white px-8"
                >
                  Get AI Recommendations
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </motion.section>
  )
}
