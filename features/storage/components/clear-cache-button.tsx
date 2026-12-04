"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/format";

import { clearCacheAction } from "../actions";

export function ClearCacheButton() {
  const [message, setMessage] = useState<string | null>(null);
  const [isClearing, startClearing] = useTransition();

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="secondary"
        disabled={isClearing}
        onClick={() =>
          startClearing(async () => {
            const result = await clearCacheAction();
            setMessage(result.success ? `Freed ${formatBytes(result.data ?? 0)}` : (result.error ?? "Failed"));
          })
        }
      >
        {isClearing ? "Clearing..." : "Clear cache"}
      </Button>
      {message && <p className="text-xs text-neutral-400">{message}</p>}
    </div>
  );
}
