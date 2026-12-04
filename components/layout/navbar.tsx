"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_ITEMS } from "@/config/routes";
import { APP_NAME } from "@/config/site";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname.startsWith("/edits");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Navbar() {
  return <NavbarLinks pathname={usePathname()} />;
}

// Also used as the static fallback while the current path streams in
export function NavbarLinks({ pathname }: { pathname: string }) {
  return (
    <header className="border-b border-neutral-900 bg-neutral-950/80 backdrop-blur">
      <nav className="mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-6 py-3">
        <Link href="/" className="font-semibold">
          {APP_NAME}
        </Link>
        <ul className="flex gap-1 text-sm">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`rounded-md px-2.5 py-1.5 whitespace-nowrap ${
                  isActive(pathname, item.href) ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-100"
                }`}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
