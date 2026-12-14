"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "./sidebar";
import { TopNav } from "./top-nav";
import { useShell } from "./shell-context";
import { useAuth } from "@/lib/core/auth/auth-context";
import {
  getLoginPathForPillar,
  resolveActivePlatformScope,
} from "@/lib/core/permissions";
import { CommandInterface } from "@/components/shared/ui";

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { isCommandPaletteOpen, setIsCommandPaletteOpen } = useShell();
  const { isAuthenticated, isLoading } = useAuth();

  // Global keyboard shortcut for Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen(!isCommandPaletteOpen);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCommandPaletteOpen, setIsCommandPaletteOpen]);

  // Auth pages (/login, /login/erp, /login/crm, /login/teli, /signup, /unauthorized) render without dashboard shell
  const isAuthPage =
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/signup" ||
    pathname === "/unauthorized";

  const activeScope = resolveActivePlatformScope(pathname);
  const envPillar = process.env.NEXT_PUBLIC_APP_PILLAR || "core";
  const loginTarget =
    envPillar === "core" ? getLoginPathForPillar(activeScope) : "/login";

  // Redirect to corresponding platform login page if user is not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated && !isAuthPage) {
      router.replace(loginTarget);
    }
  }, [isLoading, isAuthenticated, isAuthPage, router, loginTarget]);

  if (isAuthPage) {
    return (
      <main className="min-h-screen w-full bg-[#f8fafc] text-slate-900 antialiased">
        {children}
      </main>
    );
  }

  // Show clean spinner while session is being verified
  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs font-mono text-slate-500">Initializing Nexus session...</p>
        </div>
      </div>
    );
  }

  // If not authenticated, redirect to /login
  if (!isAuthenticated) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs font-mono text-slate-500">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#f8fafc] text-[var(--foreground)]">
      {/* 1. Responsive Sidebar */}
      <Sidebar />

      {/* 2. Top Nav + Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopNav />
        <main className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 bg-gradient-to-br from-[#f8fafc] via-[#f8fafc] to-[#f1f5f9] scrollbar-thin scrollbar-thumb-slate-200">
          <div className="nexus-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* 3. Global AI Command Palette */}
      <CommandInterface
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
    </div>
  );
};
