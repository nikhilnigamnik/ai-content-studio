"use client";

import { useEffect, useState, type ComponentType, type KeyboardEvent } from "react";

import { useRouter } from "next/navigation";

import { MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { Dialog } from "radix-ui";

import { NAV_GROUPS } from "@/config/routes";

interface CommandItem {
  href: string;
  label: string;
  group: string;
  Icon: ComponentType<{ className?: string }>;
}

interface CommandMenuProps {
  icons: Record<string, ComponentType<{ className?: string }>>;
}

const SHORTCUT_KEY = "k";

export function CommandMenu({ icons }: CommandMenuProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items: CommandItem[] = NAV_GROUPS.flatMap((group) =>
    group.items.map((item) => ({ href: item.href, label: item.label, group: group.label, Icon: icons[item.icon] })),
  );
  const needle = query.trim().toLowerCase();
  const matches = needle ? items.filter((item) => `${item.label} ${item.group}`.toLowerCase().includes(needle)) : items;

  function setOpen(next: boolean) {
    setIsOpen(next);
    setQuery("");
    setActiveIndex(0);
  }

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key.toLowerCase() === SHORTCUT_KEY && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setIsOpen((current) => !current);
        setQuery("");
        setActiveIndex(0);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function go(item: CommandItem | undefined) {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  }

  function onListKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => (matches.length === 0 ? 0 : (current + step + matches.length) % matches.length));
    }
    if (event.key === "Enter") go(matches[activeIndex]);
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="flex h-8 w-full items-center gap-2 rounded-lg border border-line bg-surface px-2 text-sm text-muted shadow-xs outline-none transition-colors hover:border-line-strong hover:text-secondary focus-visible:ring-3 focus-visible:ring-accent/25"
        >
          <MagnifyingGlassIcon className="size-4" />
          <span className="flex-1 text-left">Go to...</span>
          <kbd className="rounded border border-line px-1 font-sans text-[11px] text-muted">⌘K</kbd>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-fg/20 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[18vh] left-1/2 z-50 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface shadow-float outline-none"
        >
          <Dialog.Title className="sr-only">Go to a page</Dialog.Title>
          <div className="flex items-center gap-2 border-b border-line px-4">
            <MagnifyingGlassIcon className="size-4 text-muted" />
            <input
              autoFocus
              value={query}
              placeholder="Search pages"
              aria-label="Search pages"
              aria-controls="command-results"
              aria-activedescendant={matches[activeIndex] ? `command-${matches[activeIndex].href}` : undefined}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onListKeyDown}
              className="h-12 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-muted"
            />
          </div>
          <ul id="command-results" role="listbox" aria-label="Pages" className="max-h-80 overflow-y-auto p-1.5">
            {matches.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No matching page</li>}
            {matches.map((item, index) => (
              <li
                key={item.href}
                id={`command-${item.href}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseMove={() => setActiveIndex(index)}
                onClick={() => go(item)}
                className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${index === activeIndex ? "bg-accent-soft text-fg" : "text-secondary"}`}
              >
                <item.Icon className={`size-4 ${index === activeIndex ? "text-accent" : "text-muted"}`} />
                <span className="flex-1">{item.label}</span>
                <span className="text-xs text-muted">{item.group}</span>
              </li>
            ))}
          </ul>
          <div className="flex gap-4 border-t border-line bg-subtle px-4 py-2 text-xs text-muted">
            <span>↑↓ to move</span>
            <span>Enter to open</span>
            <span>Esc to close</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
