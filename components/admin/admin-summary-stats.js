"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Reusable statistics card grid used on admin list pages.
 * @param {Object} props
 * @param {string} props.title
 * @param {{ label: string, value: string | number, color: string }[]} props.items
 */
export function AdminSummaryStats({ title, items }) {
  return (
    <Card className="mb-6 overflow-hidden border-gray-200/80 bg-white shadow-sm">
      <CardHeader className="border-b border-gray-100 bg-muted-gray/40 pb-4">
        <CardTitle className="text-base font-semibold text-navy">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {items.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-gray-100 bg-muted-gray/50 px-4 py-3 text-center"
            >
              <p className="text-xs font-medium text-gray-500">{item.label}</p>
              <p className={`mt-1 text-2xl font-bold ${item.color}`}>{item.value}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
