"use client";

import { useActionState, useEffect } from "react";

import { useRouter } from "next/navigation";

import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { AD_PLATFORM_LABELS, AD_PLATFORMS } from "@/config/ads";
import { ROUTES } from "@/config/routes";
import type { ActionResult, SelectOption } from "@/types/common";

import { createBriefAction } from "../actions";

interface BriefFormProps {
  creativeOptions: SelectOption[];
  currency: string;
  maxCampaignBudget: number;
  defaultLandingUrl: string;
}

const INITIAL: ActionResult<string> = { success: false };

export function BriefForm({ creativeOptions, currency, maxCampaignBudget, defaultLandingUrl }: BriefFormProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(createBriefAction, INITIAL);

  useEffect(() => {
    if (state.success && state.data) router.push(ROUTES.adCampaign(state.data));
  }, [state, router]);

  return (
    <form action={formAction} className="grid gap-4 rounded-xl border border-line bg-surface shadow-card p-5 md:grid-cols-2">
      <FormField label="Platform" htmlFor="platform">
        <Select id="platform" name="platform" ariaLabel="Platform" defaultValue="meta" options={AD_PLATFORMS.map((platform) => ({ value: platform, label: AD_PLATFORM_LABELS[platform] }))} />
      </FormField>
      <FormField label="Creative" htmlFor="creative">
        <Select id="creative" name="creative" ariaLabel="Creative" defaultValue={creativeOptions[0]?.value ?? "none"} options={creativeOptions.length > 0 ? creativeOptions : [{ value: "none", label: "No final renders or images yet" }]} />
      </FormField>
      <FormField label="Goal" htmlFor="goal" className="md:col-span-2">
        <Textarea id="goal" name="goal" rows={2} placeholder="Sell tickets for our New Year's Eve party on 31 December" />
      </FormField>
      <FormField label={`Total budget (${currency}, cap ${maxCampaignBudget})`} htmlFor="totalBudget">
        <Input id="totalBudget" name="totalBudget" type="number" min={1} max={maxCampaignBudget} step="any" />
      </FormField>
      <FormField label="Landing page" htmlFor="landingUrl">
        <Input id="landingUrl" name="landingUrl" type="url" defaultValue={defaultLandingUrl} />
      </FormField>
      <FormField label="Start" htmlFor="startDate">
        <Input id="startDate" name="startDate" type="date" />
      </FormField>
      <FormField label="End" htmlFor="endDate">
        <Input id="endDate" name="endDate" type="date" />
      </FormField>
      <FormField label="Where" htmlFor="location">
        <Input id="location" name="location" placeholder="Pune and Mumbai, India" />
      </FormField>
      <FormField label="Who (optional)" htmlFor="audience">
        <Input id="audience" name="audience" placeholder="21-35, into house music and nightlife" />
      </FormField>
      <div className="flex items-center gap-3 md:col-span-2">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Creating..." : "Plan with Claude"}
        </Button>
        <p className="text-xs text-muted">Claude drafts the campaign. Nothing is created on the ad platform until you approve it, and it starts paused.</p>
      </div>
      {state.error && <p className="text-sm text-danger md:col-span-2">{state.error}</p>}
    </form>
  );
}
