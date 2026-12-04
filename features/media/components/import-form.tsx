"use client";

import { useTransition } from "react";

import { PathImportForm } from "@/components/forms/path-import-form";
import { Button } from "@/components/ui/button";

import { importPathAction, scanInboxAction } from "../actions";
import { UploadPanel } from "./upload-panel";

interface ImportFormProps {
  inboxPath: string;
}

export function ImportForm({ inboxPath }: ImportFormProps) {
  const [isScanning, startScan] = useTransition();

  return (
    <div className="space-y-4">
      <UploadPanel />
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
        <p className="text-xs text-muted">
          Or paste a file or folder path to use footage where it is (nothing is copied), or put files in{" "}
          <code className="text-secondary">{inboxPath}</code>.
        </p>
      </div>
    </div>
  );
}
