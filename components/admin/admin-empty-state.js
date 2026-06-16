"use client";

import { cn } from "@/lib/utils";

/**
 * @param {Object} props
 * @param {React.ComponentType<{ className?: string }>} props.icon
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {string} [props.className]
 */
export function AdminEmptyState({ icon: Icon, title, description, className }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-14 text-center",
        className
      )}
    >
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-muted-gray ring-1 ring-gray-200/80">
        <Icon className="size-7 text-gray-400" aria-hidden />
      </div>
      <h3 className="text-base font-semibold text-navy">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-gray-500">
          {description}
        </p>
      )}
    </div>
  );
}
