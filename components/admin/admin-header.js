"use client";

import { LogOut, Menu, Shield } from "lucide-react";

/**
 * @param {Object} props
 * @param {Function} props.onLogout - Callback function for logout
 * @param {Function} [props.onMenuToggle] - Toggle mobile navigation
 */
export function AdminHeader({ onLogout, onMenuToggle }) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-orange/30 bg-navy shadow-md">
      <div className="flex flex-col items-start justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:py-3.5 sm:px-6 lg:px-8">
        <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:gap-3.5">
          {onMenuToggle && (
            <button
              type="button"
              onClick={onMenuToggle}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-white/20 text-white transition-colors hover:bg-white/10 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" />
            </button>
          )}
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-orange shadow-md sm:size-12">
            <Shield className="size-5 text-white sm:size-6" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
              Admin Dashboard
            </h1>
            <p className="truncate text-xs font-medium text-orange sm:text-sm">
              Sports Booking Management System
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:bg-orange/90 hover:shadow-lg sm:w-auto"
        >
          <LogOut size={17} aria-hidden />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}
