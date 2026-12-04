import { Suspense } from "react";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { LoadingState } from "@/components/common/loading-state";
import { BackLink } from "@/components/layout/back-link";
import { PAGE_CLASSES } from "@/components/layout/page-container";
import { ActionButton } from "@/components/common/action-button";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { Stat } from "@/components/common/stat";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { AD_PLATFORM_LABELS } from "@/config/ads";
import { ROUTES } from "@/config/routes";
import { formatAgo } from "@/lib/format";
import type { AdCampaign } from "@/lib/db-schema-platform";

import {
  activateAction,
  applyRecommendationAction,
  approveAction,
  deleteDraftAction,
  dismissRecommendationAction,
  pauseAction,
  replanAction,
  syncAction,
} from "../actions";
import { campaignDays, spendPercent } from "../limits";
import { getCampaign } from "../service";
import type { AdRecommendation } from "../types";
import { AdSetResults } from "./ad-set-results";

interface CampaignPageProps {
  params: Promise<{ id: string }>;
}

function loadCampaign(id: string): AdCampaign {
  try {
    return getCampaign(id);
  } catch {
    notFound();
  }
}

function recommendationTitle(item: AdRecommendation, campaign: AdCampaign, money: (value: number) => string): string {
  if (item.action === "set_daily_budget") return `Set daily budget to ${money(item.dailyBudget ?? 0)}`;
  if (item.action === "pause") return "Pause the campaign";
  if (item.action === "resume") return "Resume the campaign";
  const split = (item.adSetShares ?? []).map((share, index) => {
    const name = campaign.plan?.adSets[index]?.name ?? `Ad set ${index + 1}`;
    return share > 0 ? `${name} ${Math.round(share * 100)}%` : `pause ${name}`;
  });
  return `Shift budget: ${split.join(", ")}`;
}

function PlanView({ campaign }: { campaign: AdCampaign }) {
  const plan = campaign.plan;
  if (!plan) return null;
  return (
    <Section title="Plan">
      <div className="space-y-4 rounded-xl border border-line bg-surface shadow-card p-5 text-sm">
        <p>{plan.summary}</p>
        <p className="text-secondary">
          Objective: {plan.objective} · {campaign.dailyBudget?.toLocaleString()} {campaign.currency}/day for {campaignDays(campaign.startDate, campaign.endDate)} days ·{" "}
          {plan.targeting.countries.join(", ")} {plan.targeting.cities.length > 0 && `(${plan.targeting.cities.join(", ")})`} · ages {plan.targeting.ageMin}-{plan.targeting.ageMax} · {plan.targeting.genders}
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {plan.adSets.map((adSet) => (
            <div key={adSet.name} className="rounded-lg bg-subtle p-3">
              <p className="font-medium">
                {adSet.name} · {Math.round(adSet.budgetShare * 100)}%
              </p>
              <p className="text-xs text-secondary">{adSet.interests.join(", ")}</p>
              <p className="mt-1 text-xs text-muted">{adSet.rationale}</p>
            </div>
          ))}
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-fg">Copy</p>
          {plan.copy.primaryTexts.map((text) => (
            <p key={text}>{text}</p>
          ))}
          <p className="text-secondary">Headlines: {plan.copy.headlines.join(" | ")}</p>
          <p className="text-secondary">Descriptions: {plan.copy.descriptions.join(" | ")}</p>
          <p className="text-secondary">Button: {plan.copy.callToAction.replace(/_/g, " ").toLowerCase()}</p>
          {campaign.platform === "google" && <p className="text-secondary">Keywords: {plan.searchKeywords.join(", ")}</p>}
        </div>
        {plan.risks.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-warning">
            {plan.risks.map((risk) => (
              <li key={risk}>{risk}</li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}

async function CampaignDetail({ params }: CampaignPageProps) {
  await connection();
  const { id } = await params;
  const campaign = loadCampaign(id);
  const stats = campaign.stats;
  const percent = stats ? spendPercent(stats.spend, campaign.totalBudget) : 0;
  const pending = campaign.recommendations.filter((item) => item.status === "pending");
  const money = (value: number) => `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${campaign.currency}`;

  return (
    <div className="space-y-8">
      <AutoRefresh isActive={campaign.status === "planning" || campaign.status === "creating"} />
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{campaign.name}</h1>
          <p className="text-sm text-muted">
            {AD_PLATFORM_LABELS[campaign.platform]} · {campaign.startDate} to {campaign.endDate} · total {money(campaign.totalBudget)}
          </p>
        </div>
        <Badge status={campaign.status} />
      </header>
      <p className="text-sm whitespace-pre-line text-secondary">{campaign.brief}</p>
      {campaign.error && <p className="text-sm text-danger">{campaign.error}</p>}
      {campaign.status === "planning" && <p className="text-sm text-warning">Claude is planning the campaign...</p>}
      {campaign.status === "creating" && <p className="text-sm text-warning">Creating the campaign on the platform (paused)...</p>}

      <div className="flex flex-wrap gap-2">
        {campaign.status === "draft" && (
          <ActionButton
            label="Approve and create (paused)"
            variant="primary"
            action={approveAction.bind(null, campaign.id)}
            confirm={{
              title: "Create this campaign?",
              description: `Studio creates it on ${campaign.platform === "meta" ? "Meta" : "Google Ads"} with every part paused, at ${money(campaign.dailyBudget ?? 0)} per day. Nothing spends until you start it.`,
              confirmLabel: "Create paused",
            }}
          />
        )}
        {(campaign.status === "draft" || campaign.status === "failed") && !campaign.remoteIds?.campaignId && (
          <>
            <ActionButton label="Plan again" action={replanAction.bind(null, campaign.id)} />
            <ActionButton label="Delete" variant="danger" action={deleteDraftAction.bind(null, campaign.id)} confirm={{ title: "Delete this draft?", description: "Nothing exists on the ad platform yet.", confirmLabel: "Delete" }} />
          </>
        )}
        {campaign.status === "paused" && (
          <ActionButton
            label="Start spending"
            variant="primary"
            action={activateAction.bind(null, campaign.id)}
            confirm={{
              title: "Start this campaign?",
              description: `It will spend up to ${money(campaign.dailyBudget ?? 0)} a day until ${campaign.endDate}, capped at ${money(campaign.totalBudget)} in total. Studio pauses it automatically at the cap.`,
              confirmLabel: "Start",
            }}
          />
        )}
        {campaign.status === "active" && <ActionButton label="Pause" variant="danger" action={pauseAction.bind(null, campaign.id)} />}
        {campaign.remoteIds?.campaignId && <ActionButton label="Refresh numbers" action={syncAction.bind(null, campaign.id)} successMessage="Queued" />}
      </div>

      {stats && (
        <Section title={`Results ${campaign.statsUpdatedAt ? `(updated ${formatAgo(campaign.statsUpdatedAt)})` : ""}`}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            <Stat label={`Spend (${Math.round(percent)}% of total)`} value={money(stats.spend)} />
            <Stat label="Impressions" value={stats.impressions.toLocaleString()} />
            <Stat label="Clicks" value={stats.clicks.toLocaleString()} />
            <Stat label="CTR" value={stats.ctr !== null ? `${stats.ctr.toFixed(2)}%` : "-"} />
            <Stat label="Cost per click" value={stats.cpc !== null ? money(stats.cpc) : "-"} />
            <Stat label="Results" value={stats.conversions !== null ? stats.conversions.toLocaleString() : "-"} />
          </div>
          <AdSetResults campaign={campaign} money={money} />
          {campaign.alertSentAt && <p className="text-sm text-warning">Spend passed your alert level {formatAgo(campaign.alertSentAt)}.</p>}
          {campaign.report && <p className="text-sm text-secondary">{campaign.report}</p>}
        </Section>
      )}

      {pending.length > 0 && (
        <Section title="Recommendations">
          {pending.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface shadow-xs p-3 text-sm">
              <p>
                <span className="font-medium">
                  {recommendationTitle(item, campaign, money)}
                </span>
                <span className="text-secondary"> · {item.reason}</span>
              </p>
              <div className="flex gap-2">
                <ActionButton label="Apply" variant="primary" action={applyRecommendationAction.bind(null, campaign.id, item.id)} />
                <ActionButton label="Dismiss" action={dismissRecommendationAction.bind(null, campaign.id, item.id)} />
              </div>
            </div>
          ))}
        </Section>
      )}

      <PlanView campaign={campaign} />
    </div>
  );
}

export function CampaignPage({ params }: CampaignPageProps) {
  return (
    <main className={PAGE_CLASSES}>
      <BackLink href={ROUTES.ads} label="Back to ads" />
      <Suspense fallback={<LoadingState label="Loading campaign" />}>
        <CampaignDetail params={params} />
      </Suspense>
    </main>
  );
}
