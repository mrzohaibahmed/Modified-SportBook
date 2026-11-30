import Link from "next/link"

const exploreLinks = [
  { href: "/", label: "Home" },
  { href: "/grounds", label: "Browse grounds" },
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact" },
]

const legalLinks = [
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
]

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/70 bg-surface">
      <div className="container py-12">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-2">
            <p className="text-lg font-bold tracking-tight">
              <span className="text-navy dark:text-white">Sport</span>
              <span className="text-orange">Book</span>
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Your premier destination for booking indoor sports facilities. Play your favourite sports anytime,
              anywhere.
            </p>
          </div>

          <nav aria-label="Explore">
            <h2 className="text-sm font-semibold text-foreground">Explore</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {exploreLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-muted-foreground transition-colors hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="text-sm font-semibold text-foreground">Contact</h2>
            <ul className="mt-3 space-y-2.5 break-words text-sm text-muted-foreground">
              <li>
                <a href="mailto:sportbook46@gmail.com" className="transition-colors hover:text-foreground">
                  sportbook46@gmail.com
                </a>
              </li>
              <li>03331873588, 03008842674, 03101450645</li>
              <li>Office No. 2, 6th Floor, 63 Building, Dream Gardens, Lahore, Pakistan</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; 2026 SportBook. All rights reserved.</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {legalLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="transition-colors hover:text-foreground">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  )
}
