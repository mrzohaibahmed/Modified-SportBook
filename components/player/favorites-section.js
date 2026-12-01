"use client"

import Link from "next/link"
import { Heart } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPrice } from "@/lib/price-format"

/** Favourites as a horizontal row of mini photo cards. */
export function FavoritesSection({ favoriteGrounds, isLoading = false, onBookGround, onRemoveFavorite }) {
  return (
    <section id="favourites" aria-labelledby="favourites-heading" className="scroll-mt-24">
      <h2 id="favourites-heading" className="mb-2.5 mt-6 text-[21px] font-bold tracking-[-0.015em] text-foreground">
        Favourites
      </h2>

      {isLoading ? (
        <div className="flex gap-3 overflow-hidden" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[214px] w-[220px] shrink-0 rounded-[20px]" />
          ))}
        </div>
      ) : favoriteGrounds.length === 0 ? (
        <p className="text-[15px] text-muted-foreground">
          Tap the heart on a ground to save it.{" "}
          <Link href="/grounds" className="font-medium text-foreground underline decoration-orange decoration-2 underline-offset-4">
            Browse grounds
          </Link>
        </p>
      ) : (
        <div className="no-scrollbar relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1.5 md:mx-0 md:px-0">
          {favoriteGrounds.map((ground) => (
            <article key={ground.id} className="relative w-[220px] shrink-0 snap-start overflow-hidden rounded-[20px] bg-card shadow-soft">
              <button
                type="button"
                onClick={() => onBookGround(ground.id)}
                className="absolute inset-0 z-[1] rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                aria-label={`View ${ground.name}`}
              />
              <div className="relative aspect-[4/3] bg-secondary">
                <img src={ground.images?.[0] || "/placeholder.svg"} alt="" loading="lazy" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => onRemoveFavorite(ground.id)}
                  aria-label={`Remove ${ground.name} from favourites`}
                  aria-pressed="true"
                  className="absolute right-2.5 top-2.5 z-[2] inline-flex size-9 items-center justify-center rounded-full bg-glass shadow-[0_1px_4px_rgba(0,0,0,0.08)] backdrop-blur-xl"
                >
                  <Heart className="size-[18px] fill-[#ff375f] text-[#ff375f]" aria-hidden />
                </button>
              </div>
              <div className="px-3 pb-3 pt-2.5">
                <p className="truncate text-[15px] font-bold text-foreground">{ground.name}</p>
                <p className="text-sm text-muted-foreground">{formatPrice(ground.price)} /hr</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
