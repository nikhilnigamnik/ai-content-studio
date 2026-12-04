import { Suspense } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { EmptyState } from "@/components/common/empty-state";
import { ActionButton } from "@/components/common/action-button";
import { PageContainer } from "@/components/layout/page-container";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { ROUTES } from "@/config/routes";
import { listImages } from "@/features/images/service";
import { getSettings } from "@/features/settings/service";
import { formatAgo } from "@/lib/format";

import { deleteContactAction, setOptInAction, syncAccountAction } from "../actions";
import { campaignCounts, listWaCampaigns } from "../campaigns";
import { listTemplates, templateVariables } from "../cloud-api";
import { listContacts, listSegments } from "../contacts";
import { CampaignForm } from "./campaign-form";
import { ContactsImport } from "./contacts-import";

const CONTACTS_SHOWN = 300;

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
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-muted">
            <tr>
              <th className="py-2">Name</th>
              <th>Phone</th>
              <th>Tags</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {contacts.slice(0, CONTACTS_SHOWN).map((contact) => (
              <tr key={contact.id}>
                <td className="py-2">{contact.name ?? "-"}</td>
                <td>+{contact.phone}</td>
                <td className="text-secondary">{contact.tags.join(", ")}</td>
                <td>{contact.optedOutAt ? <span className="text-danger">opted out</span> : contact.isOptedIn ? <span className="text-success">opted in</span> : <span className="text-muted">no consent</span>}</td>
                <td className="space-x-2 text-right">
                  <ActionButton label={contact.isOptedIn ? "Opt out" : "Mark opted in"} action={setOptInAction.bind(null, contact.id, !contact.isOptedIn)} />
                  <ActionButton label="Delete" variant="danger" action={deleteContactAction.bind(null, contact.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {contacts.length > CONTACTS_SHOWN && <p className="pt-2 text-xs text-muted">Showing the first {CONTACTS_SHOWN}.</p>}
      </div>
    </div>
  );

  const accountTab = (
    <div className="space-y-6 pt-4 text-sm">
      <div className="flex items-center gap-3">
        <ActionButton label="Sync templates and numbers" action={syncAccountAction} successMessage="Queued. Refresh in a few seconds." />
        <span className="text-xs text-muted">{account.syncedAt ? `Last synced ${formatAgo(new Date(account.syncedAt))}` : "Never synced"}</span>
      </div>
      <Section title="Numbers">
        {account.numbers.length === 0 ? (
          <p className="text-muted">No numbers synced.</p>
        ) : (
          account.numbers.map((number) => (
            <p key={number.id}>
              +{number.displayPhoneNumber.replace(/^\+/, "")} · {number.verifiedName ?? "unverified name"} · quality {number.qualityRating ?? "unknown"} · limit {number.messagingLimit ?? "unknown"}
            </p>
          ))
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
      <Suspense fallback={<p className="text-sm text-muted">Loading WhatsApp...</p>}>
        <WhatsappContent />
      </Suspense>
    </PageContainer>
  );
}
