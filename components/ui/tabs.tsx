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
      <TabsPrimitive.List aria-label={ariaLabel} className="flex gap-1 border-b border-neutral-800">
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-neutral-400 outline-none hover:text-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-500 data-[state=active]:border-white data-[state=active]:text-white"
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
