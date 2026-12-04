"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import { checkConnectionAction, disconnectAction } from "../actions";

interface ConnectionPanelProps {
  provider: string;
  account: string | null;
  expiresAt: string | null;
  connectHref?: string;
  redirectUri?: string;
}

export function ConnectionPanel({ provider, account, expiresAt, connectHref, redirectUri }: ConnectionPanelProps) {
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();

  function check() {
    startTransition(async () => {
      const result = await checkConnectionAction(provider);
      setMessage(result.success ? { text: `Connected as ${result.data}`, isError: false } : { text: result.error ?? "Failed", isError: true });
    });
  }

  return (
    <div className="space-y-2 rounded-md bg-neutral-900 p-3 text-sm">
      <p className={account ? "text-emerald-300" : "text-neutral-400"}>
        {account ? `Connected: ${account}` : "Not connected"}
        {expiresAt && <span className="text-neutral-500"> · expires {new Date(expiresAt).toLocaleDateString()}</span>}
      </p>
      {redirectUri && (
        <p className="text-xs text-neutral-500">
          Redirect URI: <code className="text-neutral-300">{redirectUri}</code>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {connectHref && (
          <a href={connectHref} className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-neutral-950 hover:bg-neutral-200">
            {account ? "Reconnect" : "Connect"}
          </a>
        )}
        <Button type="button" variant="secondary" disabled={isPending} onClick={check}>
          {isPending ? "Checking..." : "Check connection"}
        </Button>
        {account && (
          <Button type="button" variant="secondary" disabled={isPending} onClick={() => startTransition(async () => void (await disconnectAction(provider)))}>
            Disconnect
          </Button>
        )}
      </div>
      {message && <p className={message.isError ? "text-red-400" : "text-emerald-400"}>{message.text}</p>}
    </div>
  );
}
