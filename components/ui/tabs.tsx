"use client";

import type { ReactNode } from "react";

import { Tabs as TabsPrimitive } from "radix-ui";

interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
}

interface TabsProps {
  items: TabItem[];
  defaultValue?: string;
  ariaLabel: string;
}

export function Tabs({ items, defaultValue, ariaLabel }: TabsProps) {
  return (
    <TabsPrimitive.Root defaultValue={defaultValue ?? items[0]?.value} className="space-y-6">
      <TabsPrimitive.List aria-label={ariaLabel} className="inline-flex gap-0.5 rounded-lg bg-surface-hover p-0.5 ring-1 ring-line">
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            className="h-7 rounded-md px-3 text-sm text-secondary outline-none transition-colors hover:text-fg focus-visible:ring-3 focus-visible:ring-accent/25 data-[state=active]:bg-surface data-[state=active]:font-medium data-[state=active]:text-fg data-[state=active]:shadow-card"
          >
            {item.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {items.map((item) => (
        <TabsPrimitive.Content key={item.value} value={item.value} className="outline-none">
          {item.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
