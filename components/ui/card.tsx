import type { HTMLAttributes } from "react";

export const CARD_CLASSES = "rounded-xl border border-line bg-surface shadow-card";

// For cards that are links: lift on hover
export const CARD_LINK_CLASSES = `${CARD_CLASSES} transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-panel`;

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`${CARD_CLASSES} ${className}`} {...props} />;
}
