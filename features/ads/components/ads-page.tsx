import { Suspense } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { LoadingState } from "@/components/common/loading-state";
import { EmptyState } from "@/components/common/empty-state";
import { PageContainer } from "@/components/layout/page-container";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { AD_PLATFORM_SHORT_LABELS, AUTO_CREATIVE_VALUE } from "@/config/ads";
import { ROUTES } from "@/config/routes";
import { listEdits } from "@/features/edit-plan/service";
import { listImages } from "@/features/images/service";
import { getSettings } from "@/features/settings/service";
import { formatAgo } from "@/lib/format";

import { listCampaigns } from "../service";
import { BriefForm } from "./brief-form";

async function AdsContent() {
  await connection();
  const limits = getSettings("adLimits");
  const campaigns = listCampaigns();
  const libraryOptions = [
    ...listEdits()
      .filter((edit) => edit.quality === "final" && edit.outputPath)
      .map((edit) => ({ value: `edit:${edit.id}`, label: `Video: ${edit.plan?.title ?? edit.id.slice(0, 8)}` })),
    ...listImages().map((image) => ({ value: `image:${image.id}`, label: `Image: ${image.title}` })),
  ];
  const creativeOptions =
    libraryOptions.length > 1 ? [{ value: AUTO_CREATIVE_VALUE, label: "Let Claude choose" }, ...libraryOptions] : libraryOptions;
  return (
    <div className="space-y-10">
      <Section title="New campaign">
        <BriefForm creativeOptions={creativeOptions} currency={limits.currency} maxCampaignBudget={limits.maxCampaignBudget} defaultLandingUrl={getSettings("brandVoice").website} />
      </Section>
      <Section title="Campaigns">
        {campaigns.length === 0 ? (
          <EmptyState title="No campaigns yet" description="Describe a goal and budget above. Claude drafts the campaign for you to review." />
        ) : (
          <ul className="space-y-2">
            {campaigns.map((campaign) => (
              <li key={campaign.id}>
                <Link href={ROUTES.adCampaign(campaign.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface shadow-xs px-4 py-3 text-sm bg-surface shadow-card transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-panel">
                  <span className="font-medium">{campaign.name}</span>
                  <span className="flex items-center gap-3 text-xs text-muted">
                    <span>{AD_PLATFORM_SHORT_LABELS[campaign.platform]}</span>
                    {campaign.stats && (
                      <span>
                        {campaign.stats.spend.toLocaleString()} / {campaign.totalBudget.toLocaleString()} {campaign.currency}
                      </span>
                    )}
                    <span>{formatAgo(campaign.createdAt)}</span>
                    <Badge status={campaign.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

export function AdsPage() {
  return (
    <PageContainer title="Ads" description="Give a goal and a budget; Claude plans the campaign, you approve it, and Studio watches spend against your caps.">
      <Suspense fallback={<LoadingState label="Loading campaigns" />}>
        <AdsContent />
      </Suspense>
    </PageContainer>
  );
}
