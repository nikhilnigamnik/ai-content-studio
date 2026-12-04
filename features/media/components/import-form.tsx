"use client";

import { useTransition } from "react";

import { PathImportForm } from "@/components/forms/path-import-form";
import { Button } from "@/components/ui/button";

import { importPathAction, scanInboxAction } from "../actions";

interface ImportFormProps {
  inboxPath: string;
}

export function ImportForm({ inboxPath }: ImportFormProps) {
  const [isScanning, startScan] = useTransition();

  return (
    <div className="space-y-2">
      <PathImportForm action={importPathAction} placeholder="/Volumes/Footage/2026-12-03 launch night" noun="Video">
        <Button
          type="button"
          variant="secondary"
          disabled={isScanning}
          onClick={() => startScan(async () => void (await scanInboxAction()))}
        >
          {isScanning ? "Scanning..." : "Scan inbox"}
        </Button>
      </PathImportForm>
      <p className="text-xs text-neutral-500">
        Paste a file or folder path to use footage where it is, or drop files into{" "}
        <code className="text-neutral-400">{inboxPath}</code>. Files are never copied.
      </p>
    </div>
  );
}
