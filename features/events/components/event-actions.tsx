"use client";

import { useState, useTransition } from "react";

import { ActionButton } from "@/components/common/action-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EVENT_NAME_MAX_LENGTH } from "@/config/events";

import { addClipsAction, deleteEventAction, removeClipAction, renameEventAction } from "../actions";
import { ClipPicker, type PickableClip } from "./clip-picker";

export function DeleteEventButton({ eventId, name }: { eventId: string; name: string }) {
  return (
    <ActionButton
      label="Delete event"
      variant="danger"
      action={() => deleteEventAction(eventId)}
      confirm={{
        title: `Delete ${name}?`,
        description: "Its edits and their videos are removed. The source videos stay in your library.",
        confirmLabel: "Delete",
      }}
    />
  );
}

export function RemoveClipButton({ eventId, assetId, fileName }: { eventId: string; assetId: string; fileName: string }) {
  return (
    <ActionButton
      label="Remove"
      action={() => removeClipAction(eventId, assetId)}
      confirm={{
        title: `Remove ${fileName} from this event?`,
        description: "The video stays in your library. Edits already cut from it keep working.",
        confirmLabel: "Remove",
      }}
    />
  );
}

export function RenameEventForm({ eventId, name: initialName }: { eventId: string; name: string }) {
  const [name, setName] = useState(initialName);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        aria-label="Event name"
        className="w-80"
        value={name}
        maxLength={EVENT_NAME_MAX_LENGTH}
        onChange={(event) => setName(event.target.value)}
      />
      <ActionButton label="Rename" isDisabled={!name.trim() || name === initialName} action={() => renameEventAction({ eventId, name })} successMessage="Renamed" />
    </div>
  );
}

export function AddClipsForm({ eventId, clips }: { eventId: string; clips: PickableClip[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await addClipsAction({ eventId, assetIds: [...selected] });
      if (result.success) setSelected(new Set());
      else setError(result.error ?? "Could not add the videos");
    });
  }

  return (
    <div className="space-y-3">
      <ClipPicker clips={clips} selected={selected} isDisabled={isPending} onChange={setSelected} />
      {clips.length > 0 && (
        <div className="flex items-center gap-3">
          <Button type="button" variant="secondary" disabled={isPending || selected.size === 0} onClick={submit}>
            {isPending ? "Adding..." : selected.size > 0 ? `Add ${selected.size} to event` : "Add to event"}
          </Button>
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
      )}
    </div>
  );
}
