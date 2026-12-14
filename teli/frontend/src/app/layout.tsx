import "./globals.css";
import React from "react";
import { AuthProvider } from "@/lib/core/auth/auth-context";
import { ShellProvider, AppShell } from "@/components/shared/shell";
import { ToastProvider } from "@/components/shared/ui";

export const metadata = {
  title: "NEXUS TELI Portal | Cloud Telephony & AI Voice",
  description: "Independent Enterprise Telephony & Call Operations Platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body className="bg-[var(--background)] text-[var(--foreground)] antialiased selection:bg-blue-600 selection:text-white">
        <AuthProvider>
          <ShellProvider>
            <ToastProvider>
              <AppShell>{children}</AppShell>
            </ToastProvider>
          </ShellProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
