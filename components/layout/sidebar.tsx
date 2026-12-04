"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_GROUPS } from "@/config/routes";
import { APP_NAME } from "@/config/site";

function matches(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname.startsWith("/edits");
  return pathname === href || pathname.startsWith(`${href}/`);
}

// The longest matching link wins, so /publish/calendar marks Calendar and not Publishing too
function activeHref(pathname: string): string | null {
  const hrefs = NAV_GROUPS.flatMap((group) => group.items.map((item) => item.href as string));
  return hrefs.filter((href) => matches(pathname, href)).sort((a, b) => b.length - a.length)[0] ?? null;
}

export function Sidebar() {
  return <SidebarNav pathname={usePathname()} />;
}

// Also used as the static fallback while the current path streams in
export function SidebarNav({ pathname }: { pathname: string }) {
  const current = activeHref(pathname);
  return (
    <aside className="sticky top-0 flex h-screen w-52 shrink-0 flex-col border-r border-line bg-sidebar">
      <Link href="/" className="flex h-14 items-center px-5 text-sm font-semibold tracking-tight text-fg">
        {APP_NAME}
      </Link>
      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-2 text-xs text-muted">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isCurrent = item.href === current;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? "page" : undefined}
                      className={`block rounded-md px-2 py-1.5 text-sm transition-colors ${
                        isCurrent ? "bg-surface-hover text-fg" : "text-secondary hover:bg-surface hover:text-fg"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
