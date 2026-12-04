"use client";

import { useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/types/common";

interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel: string;
}

interface ActionButtonProps {
  label: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "danger";
  isDisabled?: boolean;
  confirm?: ConfirmOptions;
  successMessage?: string;
  action: () => Promise<ActionResult<unknown>>;
  onSuccess?: () => void;
}

export function ActionButton({ label, pendingLabel, variant = "secondary", isDisabled, confirm, successMessage, action, onSuccess }: ActionButtonProps) {
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();

  function run() {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        setMessage({ text: result.error ?? "Something went wrong", isError: true });
        return;
      }
      if (successMessage) setMessage({ text: successMessage, isError: false });
      onSuccess?.();
    });
  }

  const button = (
    <Button type="button" variant={variant} disabled={isPending || isDisabled} onClick={confirm ? undefined : run}>
      {isPending ? (pendingLabel ?? `${label}...`) : label}
    </Button>
  );

  return (
    <span className="inline-flex flex-col gap-1">
      {confirm ? <ConfirmDialog trigger={button} title={confirm.title} description={confirm.description} confirmLabel={confirm.confirmLabel} onConfirm={run} /> : button}
      {message && <span className={`text-xs ${message.isError ? "text-red-400" : "text-emerald-400"}`}>{message.text}</span>}
    </span>
  );
}
