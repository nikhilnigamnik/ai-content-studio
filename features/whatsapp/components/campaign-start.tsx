"use client";

import { useState } from "react";

import { ActionButton } from "@/components/common/action-button";
import { Input } from "@/components/ui/input";

import { startCampaignAction } from "../actions";

interface CampaignStartProps {
  campaignId: string;
  queued: number;
  isResume: boolean;
}

export function CampaignStart({ campaignId, queued, isResume }: CampaignStartProps) {
  const [at, setAt] = useState("");
  const description = `${queued} WhatsApp messages will be sent from your business number(s), with a short random delay between each. Meta charges per delivered marketing message.`;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <ActionButton label={isResume ? "Resume sending" : "Send now"} variant="primary" action={() => startCampaignAction(campaignId, null)} confirm={{ title: "Start sending?", description, confirmLabel: "Send" }} />
      {!isResume && (
        <>
          <Input type="datetime-local" aria-label="Send at" className="w-auto" value={at} onChange={(event) => setAt(event.target.value)} />
          <ActionButton label="Schedule" isDisabled={!at} action={() => startCampaignAction(campaignId, new Date(at).toISOString())} confirm={{ title: "Schedule this campaign?", description, confirmLabel: "Schedule" }} />
        </>
      )}
    </div>
  );
}
