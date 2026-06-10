"use client";

import {
  BarChart3,
  Users,
  Eye,
  TrendingUp,
  CheckCircle2,
  Home,
  CalendarCheck,
} from "lucide-react";

/**
 * @param {Object} props
 * @param {string} props.activeTab - Currently active tab ID
 * @param {Function} props.setActiveTab - Function to set active tab
 */
export function AdminSidebar({ activeTab, setActiveTab }) {
  const menuItems = [
    { id: "overview", label: "Overview", icon: Home },
    { id: "pending-grounds", label: "Pending Grounds", icon: Eye },
    { id: "verified-grounds", label: "Verified Grounds", icon: CheckCircle2 },
    { id: "owners", label: "All Owners", icon: Users },
    { id: "players", label: "All Players", icon: Users },
    { id: "bookings", label: "Booking Details", icon: CalendarCheck },
    { id: "revenue", label: "Revenue & Analytics", icon: TrendingUp },
  ];

  return (
    <aside className="w-72 bg-white text-navy shadow-lg border-r-2 border-orange">
      <div className="p-6 border-b-2 border-orange/20 bg-gradient-to-r from-navy/5 to-transparent">
        <div className="w-12 h-12 bg-orange rounded-lg flex items-center justify-center mb-3 shadow-md">
          <span className="text-white text-xl font-bold">📊</span>
        </div>
        <h2 className="text-xl font-bold text-navy mb-1">Admin Panel</h2>
        <p className="text-xs text-orange font-semibold">Control Center</p>
      </div>

      <nav className="space-y-1 p-4">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all font-medium ${
                isActive
                  ? "bg-orange text-white shadow-md"
                  : "text-navy hover:bg-navy hover:text-white"
              }`}
            >
              <Icon size={20} />
              <span className="text-sm">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
