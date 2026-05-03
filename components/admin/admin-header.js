"use client";

import { LogOut } from "lucide-react";

/**
 * @param {Object} props
 * @param {Function} props.onLogout - Callback function for logout
 */
export function AdminHeader({ onLogout }) {
  return (
    <div className="bg-navy shadow-lg border-b-4 border-orange w-full">
      <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-0">
        <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 bg-orange rounded-full flex items-center justify-center shadow-lg flex-shrink-0">
            <span className="text-white font-extrabold text-2xl sm:text-3xl leading-none">A</span>
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-white truncate">
              Admin Dashboard
            </h1>
            <p className="text-orange text-xs sm:text-sm font-semibold truncate">
              Sports Booking Management System
            </p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 bg-orange hover:bg-orange/90 text-white rounded-lg font-semibold transition-all shadow-lg whitespace-nowrap text-sm sm:text-base flex-shrink-0"
        >
          <LogOut size={18} className="sm:w-5 sm:h-5" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}
