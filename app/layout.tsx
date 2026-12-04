import { Suspense } from "react";

import type { Metadata } from "next";

import { Navbar, NavbarLinks } from "@/components/layout/navbar";
import { APP_DESCRIPTION, APP_NAME } from "@/config/site";

import "./globals.css";

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-neutral-950 font-sans text-neutral-100">
        <Suspense fallback={<NavbarLinks pathname="" />}>
          <Navbar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
