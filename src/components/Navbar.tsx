"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentUserQuery } from "@/lib/queries/useAppQueries";
import {
  HiOutlineHome,
  HiOutlineUsers,
  HiOutlineDocumentText,
  HiOutlinePaintBrush,
  HiOutlineBeaker,
  HiOutlineArrowRightOnRectangle,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineBars3,
  HiOutlineXMark,
  HiOutlineBuildingOffice2,
  HiOutlineTag,
  HiOutlineSparkles,
  HiOutlinePencilSquare,
  HiOutlineBriefcase,
  HiOutlineUserGroup,
  HiOutlineClipboardDocumentList,
  HiOutlineMapPin,
  HiOutlineChartBarSquare,
} from "react-icons/hi2";

interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: meData } = useCurrentUserQuery();
  const user: UserInfo | null = meData?.user || null;
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    // Restore sidebar state from localStorage if available
    try {
      const saved = localStorage.getItem("sidebar_collapsed");
      if (saved !== null) {
        setIsCollapsed(saved === "true");
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      queryClient.clear();
      router.push("/login");
      router.refresh();
    } catch {
      queryClient.clear();
      router.push("/login");
    }
  };

  const navLinks = [
    { href: "/dashboard", label: "Dashboard", icon: HiOutlineHome },
    { href: "/patients", label: "Patients & Admissions", icon: HiOutlineUsers },
    { href: "/documents", label: "IPD Documents", icon: HiOutlineDocumentText },
    { href: "/admin/templates", label: "Template Builder", icon: HiOutlinePaintBrush },
    { href: "/admin/tokens", label: "Dynamic Tokens", icon: HiOutlineTag },
    { href: "/admin/prompts", label: "AI Prompts", icon: HiOutlineSparkles },
    { href: "/admin/fonts", label: "Fonts & Writing", icon: HiOutlinePencilSquare },
    { href: "/admin/departments", label: "Departments", icon: HiOutlineBriefcase },
    { href: "/admin/doctors", label: "Consultants", icon: HiOutlineUserGroup },
    { href: "/admin/diagnoses", label: "Diagnoses", icon: HiOutlineClipboardDocumentList },
    { href: "/admin/wards", label: "Wards & Beds", icon: HiOutlineMapPin },
    { href: "/admin/ai-usage", label: "AI Usage", icon: HiOutlineChartBarSquare },
    { href: "/lab-generator", label: "Lab Generator", icon: HiOutlineBeaker },
  ];

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between h-14 px-4 bg-slate-900 border-b border-slate-800 sticky top-0 z-40">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-white">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <HiOutlineBuildingOffice2 className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-white">IPD Notes</span>
        </Link>
        <button
          onClick={() => setIsMobileOpen((prev) => !prev)}
          className="p-2 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
          aria-label="Toggle navigation"
        >
          {isMobileOpen ? (
            <HiOutlineXMark className="w-6 h-6" />
          ) : (
            <HiOutlineBars3 className="w-6 h-6" />
          )}
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {isMobileOpen && (
        <div className="md:hidden bg-slate-900 border-b border-slate-800 px-4 py-3 space-y-2 sticky top-14 z-30 shadow-xl">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive =
              pathname === link.href ||
              (link.href !== "/dashboard" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white font-semibold shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                <Icon className="w-5 h-5 text-current" />
                <span>{link.label}</span>
              </Link>
            );
          })}

          <div className="pt-3 border-t border-slate-800">
            {user ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">{user.name}</p>
                  <p className="text-[10px] text-slate-400 capitalize">{user.role.toLowerCase()}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-red-400 hover:bg-red-950/40 rounded border border-red-500/30 transition-colors"
                >
                  <HiOutlineArrowRightOnRectangle className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="flex-1 text-center py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="flex-1 text-center py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col flex-shrink-0 sticky top-0 h-screen bg-slate-900 border-r border-slate-800 z-30 transition-all duration-300 text-slate-300 ${
          isCollapsed ? "w-16" : "w-64"
        }`}
      >
        {/* Sidebar Header */}
        <div
          className={`flex items-center border-b border-slate-800 h-16 px-4 ${
            isCollapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!isCollapsed && (
            <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 flex-shrink-0">
                <HiOutlineBuildingOffice2 className="w-5 h-5" />
              </div>
              <div className="truncate">
                <span className="text-sm font-bold text-white tracking-tight block">
                  IPD Notes
                </span>
                <span className="text-[10px] font-semibold text-blue-400 uppercase tracking-wider block">
                  Clinical Portal
                </span>
              </div>
            </Link>
          )}

          {isCollapsed && (
            <Link
              href="/dashboard"
              className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400"
              title="IPD Notes Dashboard"
            >
              <HiOutlineBuildingOffice2 className="w-5 h-5" />
            </Link>
          )}

          <button
            type="button"
            onClick={toggleCollapse}
            className={`p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ${
              isCollapsed ? "hidden" : ""
            }`}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <HiOutlineChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Expand button when collapsed placed right below logo */}
        {isCollapsed && (
          <div className="flex justify-center py-2 border-b border-slate-800">
            <button
              type="button"
              onClick={toggleCollapse}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Expand sidebar"
            >
              <HiOutlineChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Nav Links */}
        <nav className="flex-1 px-2.5 py-4 space-y-1.5 overflow-y-auto">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive =
              pathname === link.href ||
              (link.href !== "/dashboard" && pathname.startsWith(link.href));

            return (
              <Link
                key={link.href}
                href={link.href}
                title={isCollapsed ? link.label : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  isActive
                    ? "bg-blue-600 text-white font-semibold shadow-md border border-blue-500/50"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent"
                } ${isCollapsed ? "justify-center px-2" : ""}`}
              >
                <Icon className={`w-4.5 h-4.5 flex-shrink-0 ${isActive ? "text-white" : "text-slate-400"}`} />
                {!isCollapsed && <span className="truncate">{link.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer / User Profile */}
        <div className="border-t border-slate-800 p-3 bg-slate-950/60">
          {user ? (
            <div className={`flex items-center ${isCollapsed ? "justify-center flex-col gap-2" : "justify-between"}`}>
              <div className={`flex items-center gap-2.5 min-w-0 ${isCollapsed ? "hidden" : ""}`}>
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-xs border border-blue-400/30">
                  {user.name?.charAt(0)?.toUpperCase() || "U"}
                </div>
                <div className="truncate min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                  <p className="text-[10px] text-slate-400">
                    <span className="inline-block px-1.5 py-0.2 rounded bg-blue-900/60 text-blue-300 font-semibold uppercase border border-blue-700/50">
                      {user.role}
                    </span>
                  </p>
                </div>
              </div>

              {isCollapsed && (
                <div
                  className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-xs border border-blue-400/30"
                  title={`${user.name} (${user.role})`}
                >
                  {user.name?.charAt(0)?.toUpperCase() || "U"}
                </div>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-colors"
                title="Sign out"
              >
                <HiOutlineArrowRightOnRectangle className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className={`space-y-1.5 ${isCollapsed ? "text-center" : ""}`}>
              <Link
                href="/login"
                className={`block text-center text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 py-1.5 rounded-lg transition-colors ${
                  isCollapsed ? "text-[10px] px-1" : ""
                }`}
                title="Sign In"
              >
                {isCollapsed ? "Login" : "Sign In"}
              </Link>
              {!isCollapsed && (
                <Link
                  href="/register"
                  className="block text-center text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 py-1.5 rounded-lg transition-colors"
                >
                  Register
                </Link>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
