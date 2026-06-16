"use client"

import { cn } from "@/lib/utils"

export function DashboardSectionHeader({ title, description, className }) {
  return (
    <div className={cn("mb-5", className)}>
      <h2 className="text-xl font-bold text-navy sm:text-2xl">{title}</h2>
      {description && (
        <p className="mt-1 text-sm leading-relaxed text-gray-600">{description}</p>
      )}
    </div>
  )
}
