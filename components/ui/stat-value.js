import { cn } from "@/lib/utils"

/**
 * Big dashboard number. Amounts formatted as "12,500 PKR" get a smaller,
 * muted currency suffix so they fit narrow two-column tiles on phones.
 */
export function StatValue({ value, className }) {
  const text = String(value ?? "")
  const match = /^(.*\S)\s+(PKR)$/.exec(text)
  return (
    <p
      className={cn(
        "mt-4 text-2xl font-bold leading-tight tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-3xl",
        className
      )}
    >
      {match ? (
        <>
          {match[1]}
          <span className="ml-1 text-sm font-semibold text-muted-foreground sm:text-base">{match[2]}</span>
        </>
      ) : (
        text
      )}
    </p>
  )
}
