"use client"

import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

function Section({ title, children }) {
  return (
    <section>
      <h2 className="text-2xl font-bold text-navy mb-4">{title}</h2>
      <div className="space-y-3 text-gray-600 leading-relaxed">{children}</div>
    </section>
  )
}

export default function PrivacyPage() {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main id="main" className="flex-1 bg-surface pb-16 pt-8 sm:pt-12">
        <div className="container mx-auto px-4 max-w-4xl">
          <Card>
            <CardHeader className="px-6 pt-8 sm:px-8">
              <CardTitle className="text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</CardTitle>
              <p className="text-muted-foreground">Last updated: November 30, 2026</p>
            </CardHeader>
            <CardContent className="space-y-8 px-6 pb-8 pt-2 sm:px-8">
              <Section title="1. Information We Collect">
                <p>
                  <strong>Account information:</strong> your name, email address and account type (player or
                  ground owner).
                </p>
                <p>
                  <strong>Ground owner verification:</strong> if you register as an owner, your CNIC number and
                  photos of your CNIC, and for each ground a business registration certificate and a recent
                  utility bill.
                </p>
                <p>
                  <strong>Bookings:</strong> the grounds, dates and time slots you book, amounts paid and refunded,
                  special requests, reviews you write, and messages you exchange with ground owners.
                </p>
                <p>
                  <strong>Payments:</strong> payments are processed by Stripe. We receive a payment reference and
                  the amount, but we never see or store your full card details.
                </p>
                <p>
                  <strong>Location:</strong> only if you allow it in your browser, to show grounds near you. We do
                  not store your location.
                </p>
                <p>
                  <strong>Technical data:</strong> basic logs (such as IP address and browser type), anonymous
                  usage statistics, and error reports used to keep the service running.
                </p>
              </Section>

              <Section title="2. How We Use Your Information">
                <p>• To create and secure your account and verify ground owners</p>
                <p>• To process bookings, payments, payouts to ground owners, cancellations and refunds</p>
                <p>• To send booking confirmations, cancellations and other service emails</p>
                <p>• To recommend time slots based on your booking history</p>
                <p>• To prevent fraud and abuse, and to fix problems with the service</p>
                <p>• To meet legal, tax and accounting obligations</p>
              </Section>

              <Section title="3. Who We Share It With">
                <p>
                  <strong>Ground owners:</strong> when you book, the owner sees your name, email, booking details
                  and any special requests.
                </p>
                <p>
                  <strong>Service providers</strong> who run parts of SportBook for us: Stripe (payments and owner
                  payouts), Google Firebase (sign-in and file storage), MongoDB Atlas (database), Vercel (hosting
                  and anonymous analytics), our email provider, and our error-monitoring provider.
                </p>
                <p>
                  <strong>Authorities,</strong> when required by law.
                </p>
                <p>We do not sell your personal information.</p>
              </Section>

              <Section title="4. How Long We Keep It">
                <p>
                  Account information is kept until you delete your account. CNIC photos and ground verification
                  documents are kept while your owner account is active and are deleted when you delete your
                  account.
                </p>
                <p>
                  Booking and payment records are kept after account deletion, with your name and email removed,
                  for as long as we are required to keep financial records.
                </p>
              </Section>

              <Section title="5. Security">
                <p>
                  Connections to SportBook are encrypted. CNIC photos and verification documents are stored
                  privately: only the account owner and SportBook administrators can view them, through links that
                  expire after a few minutes.
                </p>
              </Section>

              <Section title="6. Your Rights and Choices">
                <p>• View and update your name from your dashboard profile</p>
                <p>
                  • Delete your account at any time from your profile (upcoming bookings must be cancelled first)
                </p>
                <p>• Ask us for a copy of your data or to correct it by contacting us</p>
              </Section>

              <Section title="7. Cookies and Local Storage">
                <p>
                  We use your browser's storage to keep you signed in and to remember booking selections in
                  progress. Our analytics are anonymous and do not use advertising cookies.
                </p>
              </Section>

              <Section title="8. Contact Us">
                <p>
                  If you have questions about this Privacy Policy or want to exercise your rights, please contact us
                  at{" "}
                  <a href="mailto:privacy@sportbook.com" className="font-semibold text-foreground underline decoration-orange decoration-2 underline-offset-4">
                    privacy@sportbook.com
                  </a>
                </p>
              </Section>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  )
}
