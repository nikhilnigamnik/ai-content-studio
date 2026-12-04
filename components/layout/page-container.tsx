import type { ReactNode } from "react";

interface PageContainerProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  backLink?: ReactNode;
  children: ReactNode;
}

export const PAGE_CLASSES = "mx-auto w-full max-w-6xl space-y-10 px-10 py-9";

export function PageContainer({ title, description, actions, backLink, children }: PageContainerProps) {
  return (
    <main className={PAGE_CLASSES}>
      <header className="space-y-4 border-b border-line pb-6">
        {backLink}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
            {description && <p className="max-w-2xl text-sm leading-relaxed text-muted">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      </header>
      {children}
    </main>
  );
}
