"use client";

import {
  BarChart3,
  Users,
  Eye,
  TrendingUp,
  CheckCircle2,
  Home,
  CalendarCheck,
  LayoutDashboard,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * @param {Object} props
 * @param {string} props.activeTab - Currently active tab ID
 * @param {Function} props.setActiveTab - Function to set active tab
 * @param {boolean} [props.mobileOpen]
 * @param {Function} [props.onClose]
 */
export function AdminSidebar({ activeTab, setActiveTab, mobileOpen = false, onClose }) {
  const menuItems = [
    { id: "overview", label: "Overview", icon: Home },
    { id: "pending-grounds", label: "Pending Grounds", icon: Eye },
    { id: "verified-grounds", label: "Verified Grounds", icon: CheckCircle2 },
    { id: "owners", label: "All Owners", icon: Users },
    { id: "players", label: "All Players", icon: Users },
    { id: "bookings", label: "Booking Details", icon: CalendarCheck },
    { id: "revenue", label: "Revenue & Analytics", icon: TrendingUp },
  ];

  const handleSelect = (id) => {
    setActiveTab(id);
    onClose?.();
  };

  const sidebarInner = (
    <>
      <div className="border-b border-gray-100 px-4 py-4 lg:px-5 lg:py-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-orange shadow-sm">
              <LayoutDashboard className="size-5 text-white" aria-hidden />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold tracking-tight text-navy">
                Admin Panel
              </h2>
              <p className="text-[11px] font-medium uppercase tracking-wider text-orange">
                Control Center
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-navy lg:hidden"
              aria-label="Close navigation menu"
            >
              <X className="size-5" />
            </button>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={cn(
                "group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-orange/10 text-navy shadow-sm ring-1 ring-orange/20"
                  : "text-gray-600 hover:bg-gray-50 hover:text-navy"
              )}
            >
              {isActive && (
                <span
                  className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-orange"
                  aria-hidden
                />
              )}
              <Icon
                size={18}
                className={cn(
                  "shrink-0 transition-colors duration-200",
                  isActive
                    ? "text-orange"
                    : "text-gray-400 group-hover:text-navy"
                )}
                aria-hidden
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-gray-100 px-4 py-4">
        <div className="rounded-lg bg-muted-gray/80 px-3 py-2.5">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <BarChart3 className="size-3.5 shrink-0 text-orange" aria-hidden />
            <span>Sports Booking System</span>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <aside className="hidden w-[15.5rem] shrink-0 flex-col self-stretch border-r border-gray-200/90 bg-white shadow-sm lg:flex">
        {sidebarInner}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation">
          <button
            type="button"
            className="absolute inset-0 bg-navy/40 backdrop-blur-[1px]"
            onClick={onClose}
            aria-label="Close navigation menu"
          />
          <aside className="relative flex h-full w-[min(18rem,88vw)] max-w-[15.5rem] flex-col border-r border-gray-200/90 bg-white shadow-xl">
            {sidebarInner}
          </aside>
        </div>
      )}
    </>
  );
}
