"use client";

import { cn } from "@/lib/utils";

export function AdminTableWrapper({ children, className }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-gray-200/80 bg-white shadow-sm",
        className
      )}
    >
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function AdminTable({ children, className, minWidth }) {
  return (
    <table
      className={cn("w-full text-sm", className)}
      style={minWidth ? { minWidth } : undefined}
    >
      {children}
    </table>
  );
}

export function AdminTableHead({ children, className }) {
  return (
    <thead className={cn("bg-navy text-white", className)}>
      {children}
    </thead>
  );
}

export function AdminTableHeaderRow({ children, className }) {
  return <tr className={className}>{children}</tr>;
}

export function AdminTableHeaderCell({
  children,
  className,
  align = "left",
}) {
  const alignClass =
    align === "center"
      ? "text-center"
      : align === "right"
        ? "text-right"
        : "text-left";

  return (
    <th
      className={cn(
        "px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-white/95",
        alignClass,
        className
      )}
    >
      {children}
    </th>
  );
}

export function AdminTableBody({ children, className }) {
  return (
    <tbody className={cn("divide-y divide-gray-100", className)}>
      {children}
    </tbody>
  );
}

export function AdminTableRow({ children, className }) {
  return (
    <tr
      className={cn(
        "transition-colors duration-150 hover:bg-orange/[0.04]",
        className
      )}
    >
      {children}
    </tr>
  );
}

export function AdminTableCell({
  children,
  className,
  align = "left",
  colSpan,
}) {
  const alignClass =
    align === "center"
      ? "text-center"
      : align === "right"
        ? "text-right"
        : "text-left";

  return (
    <td
      colSpan={colSpan}
      className={cn(
        "px-5 py-4 align-middle text-gray-700",
        alignClass,
        className
      )}
    >
      {children}
    </td>
  );
}
