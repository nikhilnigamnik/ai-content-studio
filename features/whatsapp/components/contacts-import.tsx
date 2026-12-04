"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { ActionResult } from "@/types/common";

import { importContactsAction } from "../actions";

const INITIAL: ActionResult<string> = { success: false };

export function ContactsImport({ businessName }: { businessName: string }) {
  const [state, formAction, isPending] = useActionState(importContactsAction, INITIAL);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-neutral-800 p-4">
      <p className="text-sm text-neutral-400">
        CSV with a <code>phone</code> column. Optional: <code>name</code>, <code>tags</code> (separated by ;), <code>opted_in</code> (yes/no), and any other columns to use in messages.
      </p>
      <input type="file" name="file" accept=".csv,text/csv" aria-label="Contacts CSV" className="text-sm text-neutral-300 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-800 file:px-3 file:py-1.5 file:text-neutral-200" />
      <Checkbox id="consent" name="consent" label={`These people agreed to receive WhatsApp messages from ${businessName || "this business"} (rows with opted_in=no stay opted out)`} />
      <Button type="submit" disabled={isPending}>
        {isPending ? "Importing..." : "Import contacts"}
      </Button>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      {state.success && <p className="text-sm text-emerald-400">{state.data}</p>}
    </form>
  );
}
