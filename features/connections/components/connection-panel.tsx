"use client";

import { useState, useTransition } from "react";

import { Button, buttonClasses } from "@/components/ui/button";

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
    <div className="space-y-2 rounded-lg border border-line bg-subtle p-3 text-sm">
      <p className={account ? "text-success" : "text-secondary"}>
        {account ? `Connected: ${account}` : "Not connected"}
        {expiresAt && <span className="text-muted"> · expires {new Date(expiresAt).toLocaleDateString()}</span>}
      </p>
      {redirectUri && (
        <p className="text-xs text-muted">
          Redirect URI: <code className="text-secondary">{redirectUri}</code>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {connectHref && (
          <a href={connectHref} className={buttonClasses()}>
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
      {message && <p className={message.isError ? "text-danger" : "text-success"}>{message.text}</p>}
    </div>
  );
}
