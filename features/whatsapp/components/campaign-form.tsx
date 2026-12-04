"use client";

import { useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import { EmptyState } from "@/components/common/empty-state";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ROUTES } from "@/config/routes";
import { WHATSAPP_ATTRIBUTE_PREFIX, WHATSAPP_CONTACT_FIELDS } from "@/config/whatsapp";
import type { SelectOption } from "@/types/common";

import { createCampaignAction } from "../actions";

const CUSTOM = "custom";
const NO_IMAGE = "none";

export interface TemplateOption {
  id: string;
  label: string;
  body: string;
  variables: string[];
  hasImageHeader: boolean;
}

interface CampaignFormProps {
  templates: TemplateOption[];
  segments: { tag: string; count: number }[];
  numbers: SelectOption[];
  attributeKeys: string[];
  images: SelectOption[];
  optedInCount: number;
}

export function CampaignForm({ templates, segments, numbers, attributeKeys, images, optedInCount }: CampaignFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [sources, setSources] = useState<string[]>([]);
  const [customValues, setCustomValues] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [numberIds, setNumberIds] = useState<string[]>(numbers.map((number) => number.value));
  const [imageId, setImageId] = useState(NO_IMAGE);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const template = templates.find((item) => item.id === templateId);
  const sourceOptions: SelectOption[] = [
    { value: WHATSAPP_CONTACT_FIELDS.name, label: "First name" },
    { value: WHATSAPP_CONTACT_FIELDS.phone, label: "Phone" },
    ...attributeKeys.map((key) => ({ value: `${WHATSAPP_ATTRIBUTE_PREFIX}${key}`, label: `Column: ${key}` })),
    { value: CUSTOM, label: "Same text for everyone" },
  ];
  const recipients = tags.length === 0 ? optedInCount : segments.filter((segment) => tags.includes(segment.tag)).reduce((sum, segment) => sum + segment.count, 0);

  function submit() {
    if (!template) return;
    setError(null);
    const parameters = template.variables.map((_, index) => {
      const source = sources[index] ?? WHATSAPP_CONTACT_FIELDS.name;
      return source === CUSTOM ? (customValues[index] ?? "") : source;
    });
    startTransition(async () => {
      const result = await createCampaignAction({
        name,
        templateId,
        parameters,
        segmentTags: tags,
        phoneNumberIds: numberIds,
        headerImageId: template.hasImageHeader && imageId !== NO_IMAGE ? imageId : null,
      });
      if (!result.success || !result.data) {
        setError(result.error ?? "Could not create the campaign");
        return;
      }
      router.push(ROUTES.whatsappCampaign(result.data));
    });
  }

  if (templates.length === 0) return <EmptyState title="No approved templates" description="Create one in WhatsApp Manager, then sync." />;

  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface shadow-card p-5">
      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Campaign name" htmlFor="wa-name">
          <Input id="wa-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="December offer" />
        </FormField>
        <FormField label="Template" htmlFor="wa-template">
          <Select id="wa-template" ariaLabel="Template" value={templateId} onValueChange={(value) => { setTemplateId(value); setSources([]); setCustomValues([]); }} options={templates.map((item) => ({ value: item.id, label: item.label }))} />
        </FormField>
      </div>
      {template && <p className="rounded-lg border border-line bg-subtle p-3 text-sm whitespace-pre-line text-secondary">{template.body}</p>}
      {template?.variables.map((variable, index) => (
        <div key={variable} className="grid gap-2 md:grid-cols-2">
          <FormField label={`{{${variable}}}`} htmlFor={`var-${variable}`}>
            <Select
              id={`var-${variable}`}
              ariaLabel={`Value for ${variable}`}
              value={sources[index] ?? WHATSAPP_CONTACT_FIELDS.name}
              onValueChange={(value) => setSources((current) => Object.assign([...current], { [index]: value }))}
              options={sourceOptions}
            />
          </FormField>
          {sources[index] === CUSTOM && (
            <FormField label="Text" htmlFor={`custom-${variable}`}>
              <Input id={`custom-${variable}`} value={customValues[index] ?? ""} onChange={(event) => setCustomValues((current) => Object.assign([...current], { [index]: event.target.value }))} />
            </FormField>
          )}
        </div>
      ))}
      {template?.hasImageHeader && (
        <FormField label="Header image" htmlFor="wa-image">
          <Select id="wa-image" ariaLabel="Header image" value={imageId} onValueChange={setImageId} options={[{ value: NO_IMAGE, label: "Choose an image" }, ...images]} />
        </FormField>
      )}
      <fieldset className="space-y-2">
        <legend className="text-xs font-medium text-secondary">Segments (none means every opted-in contact)</legend>
        <div className="flex flex-wrap gap-4">
          {segments.map((segment) => (
            <Checkbox
              key={segment.tag}
              id={`seg-${segment.tag}`}
              label={`${segment.tag} (${segment.count})`}
              isChecked={tags.includes(segment.tag)}
              onCheckedChange={(isChecked) => setTags((current) => (isChecked ? [...current, segment.tag] : current.filter((tag) => tag !== segment.tag)))}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-xs font-medium text-secondary">Send from (rotates between the numbers you pick)</legend>
        <div className="flex flex-wrap gap-4">
          {numbers.map((number) => (
            <Checkbox
              key={number.value}
              id={`num-${number.value}`}
              label={number.label}
              isChecked={numberIds.includes(number.value)}
              onCheckedChange={(isChecked) => setNumberIds((current) => (isChecked ? [...current, number.value] : current.filter((id) => id !== number.value)))}
            />
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-3">
        <Button type="button" disabled={isPending || !name.trim()} onClick={submit}>
          {isPending ? "Creating..." : `Create campaign for about ${recipients} contacts`}
        </Button>
        <p className="text-xs text-muted">Only opted-in contacts are included. You review it before anything is sent.</p>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
