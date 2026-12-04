import Link from "next/link";

import { ArrowLeftIcon } from "@radix-ui/react-icons";

interface BackLinkProps {
  href: string;
  label: string;
}

export function BackLink({ href, label }: BackLinkProps) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg">
      <ArrowLeftIcon className="size-3.5" />
      {label}
    </Link>
  );
}
