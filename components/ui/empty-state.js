import { cn } from "@/lib/utils"

/**
 * Friendly empty state: soft icon bubble, short title, helpful line and an
 * optional action (e.g. a Button or Link).
 */
export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-3xl bg-card px-6 py-14 text-center shadow-soft",
        className
      )}
    >
      {Icon && (
        <div className="mb-5 flex size-16 items-center justify-center rounded-full bg-accent">
          <Icon className="size-7 text-orange" aria-hidden />
        </div>
      )}
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
