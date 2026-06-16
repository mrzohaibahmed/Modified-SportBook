"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { getVisiblePages } from "@/lib/admin-table-utils";

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

/**
 * @param {Object} props
 * @param {number} props.totalItems
 * @param {number} props.pageSize
 * @param {number} props.currentPage
 * @param {number} props.startIndex
 * @param {number} props.endIndex
 * @param {number} props.totalPages
 * @param {Function} props.onPageChange
 * @param {Function} props.onPageSizeChange
 */
export function AdminPagination({
  totalItems,
  pageSize,
  currentPage,
  startIndex,
  endIndex,
  totalPages,
  onPageChange,
  onPageSizeChange,
}) {
  const visiblePages = getVisiblePages(currentPage, totalPages);

  if (totalItems === 0) return null;

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-4 max-lg:gap-4 sm:flex-row sm:items-center sm:justify-between lg:gap-4">
      <p className="text-xs text-gray-500 sm:text-sm">
        Showing {startIndex}–{endIndex} of {totalItems} results
      </p>

      <div className="flex flex-col gap-3 max-lg:w-full sm:flex-row sm:items-center sm:gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-gray-500">Rows per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => onPageSizeChange(Number(value))}
          >
            <SelectTrigger className="h-9 w-[72px] border-gray-200 bg-white text-sm text-navy shadow-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-1 max-lg:justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="h-8 border-gray-200 px-2.5 text-navy shadow-sm hover:bg-gray-50 disabled:opacity-50"
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" />
            <span className="hidden sm:inline">Previous</span>
          </Button>

          {visiblePages.map((page, index) =>
            page === "ellipsis" ? (
              <span
                key={`ellipsis-${index}`}
                className="px-2 text-sm text-gray-400"
              >
                …
              </span>
            ) : (
              <Button
                key={page}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page)}
                className={cn(
                  "h-8 min-w-8 border-gray-200 px-2.5 shadow-sm",
                  page === currentPage
                    ? "border-orange/30 bg-orange/10 font-semibold text-navy hover:bg-orange/10"
                    : "text-navy hover:bg-gray-50"
                )}
                aria-label={`Page ${page}`}
                aria-current={page === currentPage ? "page" : undefined}
              >
                {page}
              </Button>
            )
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="h-8 border-gray-200 px-2.5 text-navy shadow-sm hover:bg-gray-50 disabled:opacity-50"
            aria-label="Next page"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
