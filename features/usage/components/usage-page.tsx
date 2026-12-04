import { Suspense } from "react";

import { connection } from "next/server";

import { format, parse, startOfMonth, subMonths } from "date-fns";

import { EmptyState } from "@/components/common/empty-state";
import { LoadingState } from "@/components/common/loading-state";
import { Stat } from "@/components/common/stat";
import { PageContainer } from "@/components/layout/page-container";
import { Section } from "@/components/layout/section";
import { TABLE_CLASSES } from "@/components/ui/table";
import { PRICES_CHECKED_ON, USAGE_MONTHS_SHOWN } from "@/config/usage";

import { encodeMinutesByMonth, totalCostSince, usageByFeature, whatsappSentByMonth, type MonthCount } from "../service";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

function monthLabel(month: string): string {
  return format(parse(month, "yyyy-MM", new Date()), "MMMM yyyy");
}

function valueFor(rows: MonthCount[], month: string): number {
  return rows.find((row) => row.month === month)?.value ?? 0;
}

function compact(value: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

async function UsageContent() {
  await connection();
  const now = new Date();
  const since = startOfMonth(subMonths(now, USAGE_MONTHS_SHOWN - 1));
  const thisMonth = format(now, "yyyy-MM");
  const rows = usageByFeature(since);
  const messages = whatsappSentByMonth(since);
  const encodeMinutes = encodeMinutesByMonth(since);
  const monthRows = rows.filter((row) => row.month === thisMonth);
  const months = [...new Set([...rows.map((row) => row.month), ...messages.map((row) => row.month), ...encodeMinutes.map((row) => row.month)])].sort().reverse();

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Estimated AI spend this month" value={usd.format(totalCostSince(startOfMonth(now)))} hint="Claude and FLUX" />
        <Stat
          label="Claude calls this month"
          value={monthRows.filter((row) => row.kind === "claude").reduce((sum, row) => sum + row.calls, 0)}
          hint={`${compact(monthRows.reduce((sum, row) => sum + row.inputTokens + row.outputTokens, 0))} tokens`}
        />
        <Stat label="Images generated this month" value={monthRows.filter((row) => row.kind === "image").reduce((sum, row) => sum + row.calls, 0)} hint="FLUX on Workers AI" />
        <Stat label="WhatsApp messages this month" value={valueFor(messages, thisMonth)} hint="Billed by Meta per conversation" />
      </div>

      {months.length === 0 ? (
        <EmptyState title="No usage yet" description="Claude calls, generated images, WhatsApp messages and renders show up here as they happen." />
      ) : (
        months.map((month) => {
          const featureRows = rows.filter((row) => row.month === month);
          const total = featureRows.reduce((sum, row) => sum + row.costUsd, 0);
          return (
            <Section
              key={month}
              title={monthLabel(month)}
              description={`${usd.format(total)} estimated · ${valueFor(messages, month)} WhatsApp messages · ${Math.round(valueFor(encodeMinutes, month))} min of rendering and proxies`}
            >
              {featureRows.length > 0 && (
                <div className={TABLE_CLASSES.wrapper}>
                  <table className={TABLE_CLASSES.table}>
                    <thead className={TABLE_CLASSES.head}>
                      <tr>
                        <th className={TABLE_CLASSES.headCell}>Feature</th>
                        <th className={TABLE_CLASSES.headCell}>Service</th>
                        <th className={`${TABLE_CLASSES.headCell} text-right`}>Calls</th>
                        <th className={`${TABLE_CLASSES.headCell} text-right`}>Tokens in</th>
                        <th className={`${TABLE_CLASSES.headCell} text-right`}>Tokens out</th>
                        <th className={`${TABLE_CLASSES.headCell} text-right`}>Estimated cost</th>
                      </tr>
                    </thead>
                    <tbody className={TABLE_CLASSES.body}>
                      {featureRows.map((row) => (
                        <tr key={`${row.kind}-${row.feature}`}>
                          <td className={`${TABLE_CLASSES.cell} first-letter:uppercase`}>{row.feature}</td>
                          <td className={`${TABLE_CLASSES.cell} text-secondary`}>{row.kind === "claude" ? "Claude" : "FLUX"}</td>
                          <td className={`${TABLE_CLASSES.cell} text-right tabular-nums`}>{row.calls}</td>
                          <td className={`${TABLE_CLASSES.cell} text-right tabular-nums text-secondary`}>{row.kind === "claude" ? compact(row.inputTokens) : "-"}</td>
                          <td className={`${TABLE_CLASSES.cell} text-right tabular-nums text-secondary`}>{row.kind === "claude" ? compact(row.outputTokens) : "-"}</td>
                          <td className={`${TABLE_CLASSES.cell} text-right tabular-nums`}>{usd.format(row.costUsd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          );
        })
      )}

      <p className="text-xs text-muted">
        Costs are estimates from list prices checked on {PRICES_CHECKED_ON} (config/usage.ts). Your Anthropic and Cloudflare invoices are the real numbers.
        WhatsApp conversations are billed by Meta at rates that depend on the country, and ad spend is on the Ads page.
      </p>
    </div>
  );
}

export function UsagePage() {
  return (
    <PageContainer title="Usage and costs" description="What Studio used each month: Claude tokens by feature, generated images, WhatsApp messages and render time.">
      <Suspense fallback={<LoadingState label="Loading usage" />}>
        <UsageContent />
      </Suspense>
    </PageContainer>
  );
}
