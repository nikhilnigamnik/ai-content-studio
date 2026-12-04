"use client";

import { useState, useTransition } from "react";

import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EVENT_NAME_MAX_LENGTH } from "@/config/events";

import { createEventAction } from "../actions";
import { ClipPicker, type PickableClip } from "./clip-picker";

interface EventCreateFormProps {
  clips: PickableClip[];
}

export function EventCreateForm({ clips }: EventCreateFormProps) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await createEventAction({ name, assetIds: [...selected] });
      if (!result.success) setError(result.error ?? "Could not create the event");
    });
  }

  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface p-4 shadow-card">
      <FormField label="Event name" htmlFor="event-name">
        <Input
          id="event-name"
          value={name}
          maxLength={EVENT_NAME_MAX_LENGTH}
          placeholder="Diwali party at The Terrace, 1 Nov"
          disabled={isPending}
          onChange={(event) => setName(event.target.value)}
        />
      </FormField>
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-fg">Videos from this event</p>
        <ClipPicker clips={clips} selected={selected} isDisabled={isPending} onChange={setSelected} />
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" disabled={isPending || !name.trim() || selected.size === 0} onClick={submit}>
          {isPending ? "Creating..." : `Create event${selected.size > 0 ? ` with ${selected.size} ${selected.size === 1 ? "video" : "videos"}` : ""}`}
        </Button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}
