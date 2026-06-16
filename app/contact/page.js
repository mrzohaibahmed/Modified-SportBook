"use client"

import { useState } from "react"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export default function ContactPage() {
  const { user, logout } = useAuth()
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    category: "",
    message: "",
  })
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMessage("")

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })
      const data = await response.json()

      if (!response.ok || !data?.success) {
        throw new Error(data?.message || "Failed to send your message. Please try again.")
      }

      setIsSubmitted(true)
      setFormData({
        name: "",
        email: "",
        subject: "",
        category: "",
        message: "",
      })
      setTimeout(() => setIsSubmitted(false), 3000)
    } catch (error) {
      setErrorMessage(error.message || "Failed to send your message. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const contactInfo = [
    {
      icon: "📧",
      title: "Email Us",
      details: "sportbook46@gmail.com",
      description: "Get in touch for general inquiries",
    },
    {
      icon: "📞",
      title: "Call Us",
      details: "03331873588 03008842674 03101450645",
      description: "Available Mon-Fri, 9AM-6PM EST",
    },
    {
      icon: "📍",
      title: "Visit Us",
      details: "Office No. 2, 6th Floor, 63 Building, Dream Gardens, Lahore, Pakistan",
      description: "Our headquarters and main office",
    },
    {
      icon: "💬",
      title: "Live Chat",
      details: "Available 24/7",
      description: "Use the chat widget on any page",
    },
  ]

  /** Google Maps embed for headquarters (matches "Visit Us" address above). */
  const OFFICE_MAP_EMBED_SRC =
    "https://www.google.com/maps?q=Office+No.+2%2C+6th+Floor%2C+63+Building%2C+Dream+Gardens%2C+Lahore%2C+Pakistan&output=embed"

  const scrollToContactForm = () => {
    document.getElementById("contact-form")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const faqItems = [
    {
      question: "How do I book a sports facility?",
      answer:
        "Simply browse our available grounds, select your preferred date and time, choose a court, and complete the booking form. You'll receive instant confirmation.",
    },
    {
      question: "Can I cancel my booking?",
      answer:
        "Yes, you can cancel your booking up to 2 hours before the scheduled time. Cancellations can be made through your player dashboard.",
    },
    {
      question: "How do I become a ground owner on SportBook?",
      answer:
        "Sign up as a ground owner, complete your profile, and add your facilities with photos and details. Our team will review and approve your listing.",
    },
    {
      question: "What payment methods do you accept?",
      answer:
        "We accept all major credit cards, debit cards, and digital payment methods including PayPal and Apple Pay.",
    },
  ]

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-navy pb-24 text-white pt-32 sm:pt-40">
          <div className="container mx-auto max-w-5xl px-6 py-6 text-center sm:px-10 sm:py-8">
            <h1 className="text-4xl md:text-6xl font-bold mb-6">Contact Us</h1>
            <p className="text-xl md:text-2xl text-gray-200 max-w-4xl mx-auto">
              Have questions? We're here to help. Reach out to us through any of the channels below.
            </p>
          </div>
        </section>

        {/* Contact Info Cards */}
        <section className="py-20 bg-muted-gray">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {contactInfo.map((info, index) => (
                <Card key={index} className="text-center hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="text-4xl mb-4">{info.icon}</div>
                    <h3 className="text-lg font-semibold text-navy mb-2">{info.title}</h3>
                    <p className="text-orange font-medium mb-2">{info.details}</p>
                    <p className="text-sm text-gray-600">{info.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Contact Form & FAQ */}
        <section className="py-20 bg-white">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
              {/* Contact Form */}
              <div id="contact-form" className="scroll-mt-28">
                <Card>
                  <CardHeader className="bg-navy text-white rounded-t-lg">
                    <CardTitle className="text-2xl">Send us a Message</CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    {isSubmitted ? (
                      <div className="text-center py-8">
                        <div className="text-accent-green mb-4">
                          <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                        <h3 className="text-xl font-semibold text-navy mb-2">Message Sent!</h3>
                        <p className="text-gray-600">We'll get back to you within 24 hours.</p>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmit} className="space-y-4">
                        {errorMessage && (
                          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            {errorMessage}
                          </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="name">Full Name *</Label>
                            <Input
                              id="name"
                              value={formData.name}
                              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                              required
                              minLength={2}
                              maxLength={60}
                              autoComplete="name"
                              className="mt-1"
                            />
                          </div>
                          <div>
                            <Label htmlFor="email">Email Address *</Label>
                            <Input
                              id="email"
                              type="email"
                              value={formData.email}
                              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                              required
                              inputMode="email"
                              maxLength={254}
                              autoComplete="email"
                              className="mt-1"
                            />
                          </div>
                        </div>

                        <div>
                          <Label htmlFor="category">Category</Label>
                          <Select
                            value={formData.category}
                            onValueChange={(value) => setFormData({ ...formData, category: value })}
                          >
                            <SelectTrigger className="mt-1">
                              <SelectValue placeholder="Select a category" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="general">General Inquiry</SelectItem>
                              <SelectItem value="booking">Booking Support</SelectItem>
                              <SelectItem value="technical">Technical Issue</SelectItem>
                              <SelectItem value="partnership">Partnership</SelectItem>
                              <SelectItem value="feedback">Feedback</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <Label htmlFor="subject">Subject *</Label>
                          <Input
                            id="subject"
                            value={formData.subject}
                            onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                            required
                            minLength={3}
                            maxLength={120}
                            className="mt-1"
                          />
                        </div>

                        <div>
                          <Label htmlFor="message">Message *</Label>
                          <Textarea
                            id="message"
                            value={formData.message}
                            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                            required
                            minLength={10}
                            maxLength={2000}
                            className="mt-1"
                            rows={5}
                            placeholder="Tell us how we can help you..."
                          />
                        </div>

                        <Button
                          type="submit"
                          disabled={isSubmitting}
                          className="w-full bg-orange hover:bg-orange/90 text-white"
                          size="lg"
                        >
                          {isSubmitting ? "Sending..." : "Send Message"}
                        </Button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* FAQ Section */}
              <div>
                <h2 className="text-3xl font-bold text-navy mb-8">Frequently Asked Questions</h2>
                <div className="space-y-4">
                  {faqItems.map((faq, index) => (
                    <Card key={index}>
                      <CardContent className="p-6">
                        <h3 className="text-lg font-semibold text-navy mb-3">{faq.question}</h3>
                        <p className="text-gray-600">{faq.answer}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <Card className="mt-8 bg-muted-gray">
                  <CardContent className="p-6 text-center">
                    <h3 className="text-lg font-semibold text-navy mb-2">Still have questions?</h3>
                    <p className="text-gray-600 mb-4">
                      Can't find what you're looking for? Our support team is here to help.
                    </p>
                    <Button
                      type="button"
                      className="bg-navy hover:bg-navy/90 text-white"
                      onClick={scrollToContactForm}
                    >
                      Contact Support
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Map — headquarters location */}
        <section className="py-20 bg-muted-gray">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-navy mb-4">Find Us</h2>
              <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                Office No. 2, 6th Floor, 63 Building, Dream Gardens, Lahore, Pakistan
              </p>
            </div>

            <Card className="max-w-4xl mx-auto overflow-hidden">
              <CardContent className="p-0">
                <div className="relative w-full aspect-[16/10] min-h-[280px] md:min-h-[360px] rounded-b-lg">
                  <iframe
                    title="SportBook office location — Dream Gardens, Lahore"
                    src={OFFICE_MAP_EMBED_SRC}
                    className="absolute inset-0 h-full w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
