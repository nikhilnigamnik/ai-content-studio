import { Suspense } from "react";

import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { format } from "date-fns";

import { ActionButton } from "@/components/common/action-button";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { Badge } from "@/components/ui/badge";
import { ROUTES } from "@/config/routes";

import { pauseCampaignAction } from "../actions";
import { campaignCounts, getWaCampaign, listCampaignMessages } from "../campaigns";
import { getTemplate } from "../cloud-api";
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
          <p className="text-sm text-neutral-500">
            Template {getTemplate(campaign.templateId).name} · segments {campaign.segmentTags.join(", ") || "all opted-in"} · {campaign.phoneNumberIds.length} number(s)
            {campaign.scheduledAt && campaign.status === "scheduled" && ` · scheduled ${format(campaign.scheduledAt, "d MMM, HH:mm")}`}
          </p>
        </div>
        <Badge status={campaign.status} />
      </header>
      {campaign.error && <p className="text-sm text-red-400">{campaign.error}</p>}
      <div className="grid grid-cols-3 gap-3 md:grid-cols-7">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-md border border-neutral-800 p-3">
            <p className="text-xs text-neutral-500">{label}</p>
            <p className="text-lg font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        {(campaign.status === "draft" || campaign.status === "paused") && counts.queued > 0 && (
          <CampaignStart campaignId={campaign.id} queued={counts.queued} isResume={campaign.status === "paused"} />
        )}
        {(isSending || campaign.status === "scheduled") && <ActionButton label="Pause" variant="danger" action={pauseCampaignAction.bind(null, campaign.id)} />}
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-neutral-500">
          <tr>
            <th className="py-2">Contact</th>
            <th>Status</th>
            <th>Sent</th>
            <th>Reply</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-900">
          {messages.map(({ message, contact }) => (
            <tr key={message.id}>
              <td className="py-2">
                {contact.name ?? "-"} <span className="text-neutral-500">+{contact.phone}</span>
              </td>
              <td>
                <Badge status={message.status} />
                {message.error && <span className="ml-2 text-xs text-red-400">{message.error}</span>}
              </td>
              <td className="text-neutral-400">{message.sentAt ? format(message.sentAt, "d MMM HH:mm") : "-"}</td>
              <td className="text-neutral-300">{message.replyText ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CampaignDetailPage({ params }: CampaignDetailPageProps) {
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <Link href={ROUTES.whatsapp} className="text-sm text-neutral-400 hover:text-neutral-200">
        Back to WhatsApp
      </Link>
      <Suspense fallback={<p className="text-sm text-neutral-500">Loading campaign...</p>}>
        <CampaignDetail params={params} />
      </Suspense>
    </main>
  );
}
