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
    <form action={formAction} className="space-y-3 rounded-xl border border-line bg-surface shadow-card p-4">
      <p className="text-sm text-secondary">
        CSV with a <code>phone</code> column. Optional: <code>name</code>, <code>tags</code> (separated by ;), <code>opted_in</code> (yes/no), and any other columns to use in messages.
      </p>
      <input type="file" name="file" accept=".csv,text/csv" aria-label="Contacts CSV" className="text-sm text-secondary file:mr-3 file:mr-3 file:h-8 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:text-sm file:font-medium file:text-fg file:shadow-xs hover:file:bg-surface-hover" />
      <Checkbox id="consent" name="consent" label={`These people agreed to receive WhatsApp messages from ${businessName || "this business"} (rows with opted_in=no stay opted out)`} />
      <Button type="submit" disabled={isPending}>
        {isPending ? "Importing..." : "Import contacts"}
      </Button>
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      {state.success && <p className="text-sm text-success">{state.data}</p>}
    </form>
  );
}
