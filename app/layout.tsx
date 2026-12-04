import { Suspense } from "react";

import type { Metadata } from "next";

import { Sidebar, SidebarNav } from "@/components/layout/sidebar";
import { APP_DESCRIPTION, APP_NAME } from "@/config/site";

import "./globals.css";

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full bg-canvas font-sans text-sm text-fg">
        <Suspense fallback={<SidebarNav pathname="" />}>
          <Sidebar />
        </Suspense>
        <div className="min-w-0 flex-1 py-2 pr-2">
          <div className="min-h-[calc(100vh-1rem)] rounded-xl border border-line bg-surface shadow-panel">{children}</div>
        </div>
      </body>
    </html>
  );
}
