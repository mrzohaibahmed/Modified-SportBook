import { cn } from '@/lib/utils'

function Skeleton({ className, ...props }) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('bg-secondary animate-pulse rounded-xl', className)}
      {...props}
    />
  )
}

export { Skeleton }
