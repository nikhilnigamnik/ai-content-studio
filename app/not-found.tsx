import Link from "next/link";

import { buttonClasses } from "@/components/ui/button";
import { PAGE_CLASSES } from "@/components/layout/page-container";
import { ROUTES } from "@/config/routes";

export default function NotFound() {
  return (
    <main className={PAGE_CLASSES}>
      <div className="space-y-3 pt-16">
        <h1 className="text-xl font-semibold tracking-tight">Not found</h1>
        <p className="text-sm text-muted">This item does not exist or was deleted.</p>
        <Link href={ROUTES.home} className={buttonClasses("secondary")}>
          Back to library
        </Link>
      </div>
    </main>
  );
}
