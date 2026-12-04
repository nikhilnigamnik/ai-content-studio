import { Suspense, type ReactNode } from "react";

import { connection } from "next/server";

import { PageContainer } from "@/components/layout/page-container";
import { Tabs } from "@/components/ui/tabs";
import { BRAND_SECTIONS, CONNECTION_SECTIONS, LIMIT_SECTIONS, type SettingsSectionDef } from "@/config/settings-fields";
import { getSecret } from "@/lib/secrets";

import { getSettings } from "../service";
import { getAtPath, type FieldValue } from "../values";
import { SettingsForm } from "./settings-form";

interface SettingsPageProps {
  // Status and connect buttons supplied by each integration, keyed by section id
  connectionPanels: Record<string, ReactNode>;
  notice?: ReactNode;
}

async function savedSecretKeys(sections: SettingsSectionDef[]): Promise<string[]> {
  const keys = sections.flatMap((section) => section.fields.map((field) => field.secretKey).filter((key): key is string => !!key));
  const present = await Promise.all(keys.map(async (key) => ((await getSecret(key)) ? key : null)));
  return present.filter((key): key is string => key !== null);
}

function SectionCard({
  section,
  savedSecrets,
  extra,
}: {
  section: SettingsSectionDef;
  savedSecrets: string[];
  extra?: ReactNode;
}) {
  const values = getAtPath(getSettings(section.settingsKey), section.path) as Record<string, FieldValue>;
  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface shadow-card p-5">
      <div>
        <h2 className="font-medium">{section.title}</h2>
        <p className="text-sm text-muted">{section.description}</p>
      </div>
      {extra}
      <SettingsForm sectionId={section.id} fields={section.fields} values={values} savedSecrets={savedSecrets} />
    </section>
  );
}

async function SettingsTabs({ connectionPanels }: SettingsPageProps) {
  await connection();
  const savedSecrets = await savedSecretKeys(CONNECTION_SECTIONS);
  const renderSections = (sections: SettingsSectionDef[]) => (
    <div className="space-y-6">
      {sections.map((section) => (
        <SectionCard key={section.id} section={section} savedSecrets={savedSecrets} extra={connectionPanels[section.id]} />
      ))}
    </div>
  );

  return (
    <Tabs
      ariaLabel="Settings"
      items={[
        { value: "brand", label: "Brand", content: renderSections(BRAND_SECTIONS) },
        { value: "connections", label: "Connections", content: renderSections(CONNECTION_SECTIONS) },
        { value: "limits", label: "Limits", content: renderSections(LIMIT_SECTIONS) },
      ]}
    />
  );
}

export function SettingsPage({ connectionPanels, notice }: SettingsPageProps) {
  return (
    <PageContainer
      title="Settings"
      description="Brand voice, account connections and safety limits. Credentials are stored in the macOS Keychain."
    >
      {notice && <Suspense>{notice}</Suspense>}
      <Suspense fallback={<p className="text-sm text-muted">Loading settings...</p>}>
        <SettingsTabs connectionPanels={connectionPanels} />
      </Suspense>
    </PageContainer>
  );
}
