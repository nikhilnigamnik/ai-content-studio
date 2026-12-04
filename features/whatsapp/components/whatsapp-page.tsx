import { Suspense } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { LoadingState } from "@/components/common/loading-state";
import { EmptyState } from "@/components/common/empty-state";
import { ActionButton } from "@/components/common/action-button";
import { PageContainer } from "@/components/layout/page-container";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { TABLE_CLASSES } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { ROUTES } from "@/config/routes";
import { listImages } from "@/features/images/service";
import { getSettings } from "@/features/settings/service";
import { formatAgo } from "@/lib/format";

import { deleteContactAction, setOptInAction, syncAccountAction } from "../actions";
import { campaignCounts, listWaCampaigns } from "../campaigns";
import { listTemplates, templateVariables } from "../cloud-api";
import { listContacts, listSegments } from "../contacts";
import { numberCapacity } from "../limits";
import { CampaignForm } from "./campaign-form";
import { ContactsImport } from "./contacts-import";

const CONTACTS_SHOWN = 300;
// Meta rates numbers GREEN, YELLOW or RED; a low rating can lower the messaging tier
const QUALITY_CLASSES: Record<string, string> = {
  GREEN: "font-medium text-success",
  YELLOW: "font-medium text-warning",
  RED: "font-medium text-danger",
};

async function WhatsappContent() {
  await connection();
  const contacts = listContacts();
  const segments = listSegments();
  const account = getSettings("whatsappAccount");
  const templates = listTemplates();
  const campaigns = listWaCampaigns();
  const publicUrl = getSettings("integrations").publicBaseUrl;
  const attributeKeys = [...new Set(contacts.flatMap((contact) => Object.keys(contact.attributes)))];

  const campaignsTab = (
    <div className="space-y-8 pt-4">
      <Section title="New campaign">
        <CampaignForm
          templates={templates
            .filter((template) => template.status === "APPROVED")
            .map((template) => {
              const body = template.components.find((component) => component.type === "BODY")?.text ?? "";
              return {
                id: template.id,
                label: `${template.name} (${template.language}, ${template.category.toLowerCase()})`,
                body,
                variables: templateVariables(body),
                hasImageHeader: template.components.some((component) => component.type === "HEADER" && component.format === "IMAGE"),
              };
            })}
          segments={segments}
          numbers={account.numbers.map((number) => ({ value: number.id, label: `${number.displayPhoneNumber}${number.qualityRating ? ` (${number.qualityRating})` : ""}` }))}
          attributeKeys={attributeKeys}
          images={listImages().map((image) => ({ value: image.id, label: image.title }))}
          optedInCount={contacts.filter((contact) => contact.isOptedIn && !contact.optedOutAt).length}
        />
      </Section>
      <Section title="Campaigns">
        {campaigns.length === 0 ? (
          <EmptyState title="No campaigns yet" description="Import opted-in contacts, then create a campaign from an approved template." />
        ) : (
          <ul className="space-y-2">
            {campaigns.map((campaign) => {
              const counts = campaignCounts(campaign.id);
              return (
                <li key={campaign.id}>
                  <Link href={ROUTES.whatsappCampaign(campaign.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface shadow-xs px-4 py-3 text-sm bg-surface shadow-card transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-panel">
                    <span className="font-medium">{campaign.name}</span>
                    <span className="flex items-center gap-3 text-xs text-muted">
                      <span>
                        {counts.sent + counts.delivered + counts.read} sent · {counts.delivered + counts.read} delivered · {counts.read} read · {counts.replied} replied
                      </span>
                      <Badge status={campaign.status} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );

  const contactsTab = (
    <div className="space-y-8 pt-4">
      <ContactsImport businessName={getSettings("brandVoice").businessName} />
      <p className="text-sm text-secondary">
        {contacts.length} contacts · {contacts.filter((contact) => contact.isOptedIn && !contact.optedOutAt).length} opted in · segments: {segments.map((segment) => `${segment.tag} (${segment.count})`).join(", ") || "none"}
      </p>
      {contacts.length === 0 ? (
        <EmptyState title="No contacts yet" description="Import a CSV of people who agreed to hear from you on WhatsApp." />
      ) : (
        <div className={TABLE_CLASSES.wrapper}>
          <table className={TABLE_CLASSES.table}>
            <thead className={TABLE_CLASSES.head}>
              <tr>
                <th className={TABLE_CLASSES.headCell}>Name</th>
                <th className={TABLE_CLASSES.headCell}>Phone</th>
                <th className={TABLE_CLASSES.headCell}>Tags</th>
                <th className={TABLE_CLASSES.headCell}>Status</th>
                <th className={TABLE_CLASSES.headCell}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className={TABLE_CLASSES.body}>
              {contacts.slice(0, CONTACTS_SHOWN).map((contact) => (
                <tr key={contact.id}>
                  <td className={TABLE_CLASSES.cell}>{contact.name ?? "-"}</td>
                  <td className={`${TABLE_CLASSES.cell} tabular-nums`}>+{contact.phone}</td>
                  <td className={`${TABLE_CLASSES.cell} text-secondary`}>{contact.tags.join(", ")}</td>
                  <td className={TABLE_CLASSES.cell}>
                    <Badge status={contact.optedOutAt ? "opted out" : contact.isOptedIn ? "opted in" : "no consent"} />
                  </td>
                  <td className={`${TABLE_CLASSES.cell} space-x-2 text-right`}>
                    <ActionButton label={contact.isOptedIn ? "Opt out" : "Mark opted in"} action={setOptInAction.bind(null, contact.id, !contact.isOptedIn)} />
                    <ActionButton label="Delete" variant="danger" action={deleteContactAction.bind(null, contact.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {contacts.length > CONTACTS_SHOWN && <p className="text-xs text-muted">Showing the first {CONTACTS_SHOWN}.</p>}
    </div>
  );

  const accountTab = (
    <div className="space-y-6 pt-4 text-sm">
      <div className="flex items-center gap-3">
        <ActionButton label="Sync templates and numbers" action={syncAccountAction} successMessage="Queued. Refresh in a few seconds." />
        <span className="text-xs text-muted">{account.syncedAt ? `Last synced ${formatAgo(new Date(account.syncedAt))}` : "Never synced"}</span>
      </div>
      <Section title="Numbers" description="Studio keeps each number under 90% of its Meta limit of new conversations per 24 hours.">
        {account.numbers.length === 0 ? (
          <p className="text-muted">No numbers synced.</p>
        ) : (
          <div className={TABLE_CLASSES.wrapper}>
            <table className={TABLE_CLASSES.table}>
              <thead className={TABLE_CLASSES.head}>
                <tr>
                  <th className={TABLE_CLASSES.headCell}>Number</th>
                  <th className={TABLE_CLASSES.headCell}>Quality</th>
                  <th className={TABLE_CLASSES.headCell}>Tier</th>
                  <th className={TABLE_CLASSES.headCell}>Used, last 24 h</th>
                </tr>
              </thead>
              <tbody className={TABLE_CLASSES.body}>
                {account.numbers.map((number) => {
                  const capacity = numberCapacity(number.id);
                  return (
                    <tr key={number.id}>
                      <td className={TABLE_CLASSES.cell}>
                        <span className="tabular-nums">+{number.displayPhoneNumber.replace(/^\+/, "")}</span>
                        <span className="block text-xs text-muted">{number.verifiedName ?? "Unverified name"}</span>
                      </td>
                      <td className={TABLE_CLASSES.cell}>
                        <span className={QUALITY_CLASSES[number.qualityRating ?? ""] ?? "text-muted"}>{number.qualityRating?.toLowerCase() ?? "unknown"}</span>
                      </td>
                      <td className={`${TABLE_CLASSES.cell} text-secondary`}>{number.messagingLimit?.replace("TIER_", "").toLowerCase() ?? "unknown (250 assumed)"}</td>
                      <td className={`${TABLE_CLASSES.cell} tabular-nums text-secondary`}>
                        {capacity.limit === null ? `${capacity.sentInWindow} (no limit)` : `${capacity.sentInWindow} of ${capacity.limit}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <Section title="Templates">
        {templates.map((template) => (
          <p key={template.id}>
            {template.name} ({template.language}) · {template.category.toLowerCase()} · <Badge status={template.status.toLowerCase()} />
          </p>
        ))}
      </Section>
      <Section title="Delivery tracking">
        <p className="text-secondary">
          Webhook URL for the Meta app (WhatsApp &gt; Configuration, field <code>messages</code>):{" "}
          <code className="text-fg">{publicUrl ? `${publicUrl.replace(/\/+$/, "")}/api/webhooks/whatsapp` : "set a public URL in Settings first"}</code>. Use the verify token from Settings. Without it, messages still send but delivered, read and reply status stay empty.
        </p>
      </Section>
    </div>
  );

  return (
    <Tabs
      ariaLabel="WhatsApp"
      items={[
        { value: "campaigns", label: "Campaigns", content: campaignsTab },
        { value: "contacts", label: `Contacts (${contacts.length})`, content: contactsTab },
        { value: "account", label: "Account", content: accountTab },
      ]}
    />
  );
}

export function WhatsappPage() {
  return (
    <PageContainer title="WhatsApp" description="Template campaigns to opted-in contacts, with number rotation, delays, and delivery, read and reply tracking.">
      <Suspense fallback={<LoadingState label="Loading WhatsApp" />}>
        <WhatsappContent />
      </Suspense>
    </PageContainer>
  );
}
