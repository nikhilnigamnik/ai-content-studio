import { Suspense } from "react";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { format } from "date-fns";

import { LoadingState } from "@/components/common/loading-state";
import { BackLink } from "@/components/layout/back-link";
import { PAGE_CLASSES } from "@/components/layout/page-container";
import { ActionButton } from "@/components/common/action-button";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { Stat } from "@/components/common/stat";
import { Badge } from "@/components/ui/badge";
import { TABLE_CLASSES } from "@/components/ui/table";
import { ROUTES } from "@/config/routes";

import { pauseCampaignAction } from "../actions";
import { campaignCounts, getWaCampaign, listCampaignMessages } from "../campaigns";
import { getTemplate } from "../cloud-api";
import { nextResetAt, numberCapacity, pickNumber } from "../limits";
import { CampaignStart } from "./campaign-start";

interface CampaignDetailPageProps {
  params: Promise<{ id: string }>;
}

function loadCampaign(id: string) {
  try {
    return getWaCampaign(id);
  } catch {
    notFound();
  }
}

async function CampaignDetail({ params }: CampaignDetailPageProps) {
  await connection();
  const { id } = await params;
  const campaign = loadCampaign(id);
  const counts = campaignCounts(id);
  const messages = listCampaignMessages(id);
  const total = messages.length;
  const sent = counts.sent + counts.delivered + counts.read;
  const isSending = campaign.status === "sending";
  const capacities = campaign.phoneNumberIds.map((numberId) => numberCapacity(numberId));
  const isAtDailyLimit = isSending && counts.queued > 0 && pickNumber(capacities, 0) === null;
  const stats = [
    ["Recipients", total],
    ["Waiting", counts.queued],
    ["Sent", sent],
    ["Delivered", counts.delivered + counts.read],
    ["Read", counts.read],
    ["Replied", counts.replied],
    ["Failed", counts.failed + counts.skipped],
  ] as const;

  return (
    <div className="space-y-8">
      <AutoRefresh isActive={isSending} />
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{campaign.name}</h1>
          <p className="text-sm text-muted">
            Template {getTemplate(campaign.templateId).name} · segments {campaign.segmentTags.join(", ") || "all opted-in"} · {campaign.phoneNumberIds.length} number(s)
            {campaign.scheduledAt && campaign.status === "scheduled" && ` · scheduled ${format(campaign.scheduledAt, "d MMM, HH:mm")}`}
          </p>
        </div>
        <Badge status={campaign.status} />
      </header>
      {campaign.error && <p className="text-sm text-danger">{campaign.error}</p>}
      {isAtDailyLimit && (
        <p className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
          Every number used its daily limit. Sending continues around {format(nextResetAt(capacities), "d MMM, HH:mm")}.
        </p>
      )}
      <div className="grid grid-cols-3 gap-3 md:grid-cols-7">
        {stats.map(([label, value]) => (
          <Stat key={label} label={label} value={value} />
        ))}
      </div>
      <div className="flex gap-2">
        {(campaign.status === "draft" || campaign.status === "paused") && counts.queued > 0 && (
          <CampaignStart campaignId={campaign.id} queued={counts.queued} isResume={campaign.status === "paused"} />
        )}
        {(isSending || campaign.status === "scheduled") && <ActionButton label="Pause" variant="danger" action={pauseCampaignAction.bind(null, campaign.id)} />}
      </div>
      <div className={TABLE_CLASSES.wrapper}>
        <table className={TABLE_CLASSES.table}>
          <thead className={TABLE_CLASSES.head}>
            <tr>
              <th className={TABLE_CLASSES.headCell}>Contact</th>
              <th className={TABLE_CLASSES.headCell}>Status</th>
              <th className={TABLE_CLASSES.headCell}>Sent</th>
              <th className={TABLE_CLASSES.headCell}>Reply</th>
            </tr>
          </thead>
          <tbody className={TABLE_CLASSES.body}>
            {messages.map(({ message, contact }) => (
              <tr key={message.id}>
                <td className={TABLE_CLASSES.cell}>
                  {contact.name ?? "-"} <span className="text-muted tabular-nums">+{contact.phone}</span>
                </td>
                <td className={TABLE_CLASSES.cell}>
                  <Badge status={message.status} />
                  {message.error && <span className="ml-2 text-xs text-danger">{message.error}</span>}
                </td>
                <td className={`${TABLE_CLASSES.cell} text-secondary`}>{message.sentAt ? format(message.sentAt, "d MMM HH:mm") : "-"}</td>
                <td className={`${TABLE_CLASSES.cell} text-secondary`}>{message.replyText ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CampaignDetailPage({ params }: CampaignDetailPageProps) {
  return (
    <main className={PAGE_CLASSES}>
      <BackLink href={ROUTES.whatsapp} label="Back to WhatsApp" />
      <Suspense fallback={<LoadingState label="Loading campaign" />}>
        <CampaignDetail params={params} />
      </Suspense>
    </main>
  );
}
