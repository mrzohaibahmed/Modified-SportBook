"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/auth-context";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function AboutPage() {
  const { user, logout } = useAuth();
  const [impact, setImpact] = useState({ grounds: null, players: null, bookings: null, cities: 1 });

  const teamMembers = [
    {
      name: "Faizan Mustafa",
      role: "Frontend Developer",
      image: "/placeholder.svg?key=faizan",
      description: "Works primarily on UI/UX design and frontend development, with contributions to backend integration.",
    },
    {
      name: "Zohaib Ahmed",
      role: "Backend Developer",
      image: "/placeholder.svg?key=zohaib",
      description: "Handles server-side logic, database management, and system architecture.",
    },
    {
      name: "Umer Aslam",
      role: "AI & Full Stack Contributor",
      image: "/placeholder.svg?key=umer",
      description: "Developed the chatbot system and contributed to frontend features.",
    },
  ];

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/stats/impact", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (!data || cancelled) return;
        setImpact({
          grounds: typeof data.grounds === "number" ? data.grounds : null,
          players: typeof data.players === "number" ? data.players : null,
          bookings: typeof data.bookings === "number" ? data.bookings : null,
          cities: typeof data.cities === "number" ? data.cities : 1,
        });
      } catch {
        // ignore, keep fallback UI
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(
    () => [
      { number: impact.grounds == null ? "—" : String(impact.grounds), label: "Sports Facilities" },
      { number: impact.players == null ? "—" : String(impact.players), label: "Happy Players" },
      { number: impact.bookings == null ? "—" : String(impact.bookings), label: "Bookings Made" },
      { number: String(impact.cities ?? 1), label: "Cities Covered" },
    ],
    [impact]
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-navy pb-24 text-white pt-32 sm:pt-40">
          <div className="container mx-auto max-w-5xl px-6 py-6 text-center sm:px-10 sm:py-8">
            <h1 className="text-4xl md:text-6xl font-bold mb-6">About SportBook</h1>
            <p className="text-xl md:text-2xl text-gray-200 max-w-4xl mx-auto">
              We're revolutionizing how people discover and book sports facilities, making it easier than ever to play
              your favorite sports.
            </p>
          </div>
        </section>

        {/* Mission Section */}
        <section className="py-20 bg-white">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center">
              <h2 className="text-3xl md:text-4xl font-bold text-navy mb-8">Our Mission</h2>
              <p className="text-lg text-gray-600 mb-12">
                At SportBook, we believe everyone deserves access to quality sports facilities. Our platform connects
                players with the best indoor sports venues, making booking simple, transparent, and reliable.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <Card className="text-center hover:shadow-lg transition-shadow">
                  <CardContent className="p-8">
                    <div className="text-4xl text-orange mb-4">🎯</div>
                    <h3 className="text-xl font-semibold text-navy mb-3">Accessibility</h3>
                    <p className="text-gray-600">Making sports facilities accessible to everyone, everywhere.</p>
                  </CardContent>
                </Card>

                <Card className="text-center hover:shadow-lg transition-shadow">
                  <CardContent className="p-8">
                    <div className="text-4xl text-orange mb-4">⚡</div>
                    <h3 className="text-xl font-semibold text-navy mb-3">Simplicity</h3>
                    <p className="text-gray-600">Streamlined booking process that takes just minutes.</p>
                  </CardContent>
                </Card>

                <Card className="text-center hover:shadow-lg transition-shadow">
                  <CardContent className="p-8">
                    <div className="text-4xl text-orange mb-4">🤝</div>
                    <h3 className="text-xl font-semibold text-navy mb-3">Community</h3>
                    <p className="text-gray-600">Building stronger sports communities through better connections.</p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-20 bg-muted-gray">
          <div className="container mx-auto px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-navy mb-4">Our Impact</h2>
              <p className="text-xl text-gray-600">Numbers that showcase our growing community</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {stats.map((stat, index) => (
                <Card key={index} className="text-center">
                  <CardContent className="p-8">
                    <div className="text-4xl font-bold text-orange mb-2">{stat.number}</div>
                    <div className="text-gray-600">{stat.label}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Team Section */}
        <section className="py-20 bg-white">
          <div className="container mx-auto px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-navy mb-4">Meet Our Team</h2>
              <p className="text-xl text-gray-600">The passionate people behind SportBook</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
              {teamMembers.map((member, index) => (
                <Card key={index} className="text-center hover:shadow-lg transition-shadow">
                  <CardContent className="p-8">
                    <img
                      src={member.image || "/placeholder.svg"}
                      alt={member.name}
                      className="w-24 h-24 rounded-full mx-auto mb-4 object-cover"
                    />
                    <h3 className="text-xl font-semibold text-navy mb-2">{member.name}</h3>
                    <p className="text-orange font-medium mb-3">{member.role}</p>
                    <p className="text-gray-600 text-sm">{member.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 bg-navy text-white">
          <div className="container mx-auto px-4 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-6">Ready to Get Started?</h2>
            <p className="text-xl text-gray-200 mb-8 max-w-2xl mx-auto">
              Join thousands of players who have already discovered their perfect sports facilities through SportBook.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/grounds">
                <Button size="lg" className="bg-orange hover:bg-orange/90 text-white px-8">
                  Browse Grounds
                </Button>
              </Link>
              <Link href="/signup">
                <Button
                  size="lg"
                  variant="outline"
                  className="group inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white/90 bg-white/5 px-8 text-white backdrop-blur-sm transition-all duration-300 ease-in-out hover:scale-105 hover:border-orange hover:bg-white/10 hover:text-white hover:shadow-lg"
                >
                  Sign Up Today
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
