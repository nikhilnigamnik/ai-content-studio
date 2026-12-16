"use client";

import type { ComponentType } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ActivityLogIcon, BarChartIcon, CalendarIcon, ChatBubbleIcon, GearIcon, ImageIcon, LayersIcon, MixerHorizontalIcon, PaperPlaneIcon, TargetIcon, VideoIcon } from "@radix-ui/react-icons";

import { NAV_GROUPS, ROUTES } from "@/config/routes";
import { APP_LOCATION_LABEL, APP_NAME } from "@/config/site";

import { CommandMenu } from "./command-menu";

type NavIcon = (typeof NAV_GROUPS)[number]["items"][number]["icon"];

const NAV_ICONS: Record<NavIcon, ComponentType<{ className?: string }>> = {
  library: VideoIcon,
  events: LayersIcon,
  images: ImageIcon,
  presets: MixerHorizontalIcon,
  publishing: PaperPlaneIcon,
  calendar: CalendarIcon,
  ads: TargetIcon,
  whatsapp: ChatBubbleIcon,
  activity: ActivityLogIcon,
  usage: BarChartIcon,
  settings: GearIcon,
};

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
  const pathname = usePathname();
  if (pathname === ROUTES.login) return null;
  return <SidebarNav pathname={pathname} />;
}

// Also used as the static fallback while the current path streams in
export function SidebarNav({ pathname }: { pathname: string }) {
  const current = activeHref(pathname);
  return (
    <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col bg-sidebar px-3 py-4">
      <Link href="/" className="mb-4 flex items-center gap-2.5 px-2">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-lg bg-fg text-xs font-semibold text-surface">
          {APP_NAME.charAt(0)}
        </span>
        <span className="text-sm font-semibold tracking-tight text-fg">{APP_NAME}</span>
      </Link>
      <div className="mb-5">
        <CommandMenu icons={NAV_ICONS} />
      </div>
      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-2 pb-1 text-xs font-medium text-muted">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isCurrent = item.href === current;
                const Icon = NAV_ICONS[item.icon];
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? "page" : undefined}
                      className={`flex h-8 items-center gap-2.5 rounded-lg px-2 text-sm transition-colors ${
                        isCurrent
                          ? "bg-surface font-medium text-fg shadow-card ring-1 ring-line"
                          : "text-secondary hover:bg-fg/5 hover:text-fg"
                      }`}
                    >
                      <Icon className={`size-4 shrink-0 ${isCurrent ? "text-accent" : "text-muted"}`} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <p className="flex items-center gap-2 px-2 pt-4 text-xs text-muted">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
        {APP_LOCATION_LABEL}
      </p>
    </aside>
  );
}
