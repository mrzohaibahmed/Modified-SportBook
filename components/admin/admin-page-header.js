"use client";

import { cn } from "@/lib/utils";

/**
 * Consistent page header for admin dashboard sections.
 * @param {Object} props
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {React.ComponentType<{ className?: string }>} [props.icon]
 * @param {string} [props.className]
 */
export function AdminPageHeader({ title, description, icon: Icon, className }) {
  return (
    <div
      className={cn(
        "mb-5 border-b border-gray-200/80 pb-4 lg:mb-6 lg:pb-5",
        className
      )}
    >
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy/5 text-navy lg:size-10">
            <Icon className="size-4 lg:size-5" aria-hidden />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-navy lg:text-2xl">{title}</h1>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-gray-500 sm:text-sm">{description}</p>
          )}
        </div>
      </div>
    </div>
  );
}
