"use client";

import { useEffect, useRef, useState } from "react";

import { Cross2Icon, PauseIcon, PlayIcon, UploadIcon } from "@radix-ui/react-icons";
import { useRouter } from "next/navigation";

import { IconButton } from "@/components/ui/icon-button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { VIDEO_EXTENSIONS } from "@/config/media";
import { formatBytes } from "@/lib/format";

import { cancelUpload, uploadFile } from "../upload-client";

type UploadStatus = "queued" | "uploading" | "paused" | "done" | "failed";

interface UploadItem {
  key: string;
  file: File;
  status: UploadStatus;
  receivedBytes: number;
  uploadId: string | null;
  error: string | null;
}

const STATUS_LABELS: Record<UploadStatus, string> = {
  queued: "Waiting",
  uploading: "Uploading",
  paused: "Paused",
  done: "Imported",
  failed: "Failed",
};

function itemKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function isVideo(file: File): boolean {
  const name = file.name.toLowerCase();
  return VIDEO_EXTENSIONS.some((extension) => name.endsWith(extension));
}

export function UploadPanel() {
  const router = useRouter();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);
  const stopRequests = useRef(new Set<string>());
  const cancelled = useRef(new Set<string>());
  const isRunning = useRef(false);
  // The upload loop reads the latest list here; every change goes through commit()
  const itemsRef = useRef<UploadItem[]>([]);
  const isBusy = items.some((item) => item.status === "uploading" || item.status === "queued");

  useEffect(() => {
    if (!isBusy) return;
    // Closing the tab mid-upload is safe (it resumes), but warn so it is not done by accident
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isBusy]);

  function commit(next: UploadItem[]) {
    itemsRef.current = next;
    setItems(next);
  }

  function patch(key: string, values: Partial<UploadItem>) {
    commit(itemsRef.current.map((item) => (item.key === key ? { ...item, ...values } : item)));
  }

  // One file at a time, so a big file does not compete with others for disk and bandwidth
  async function runQueue() {
    if (isRunning.current) return;
    isRunning.current = true;
    try {
      for (;;) {
        const next = itemsRef.current.find((item) => item.status === "queued");
        if (!next) break;
        patch(next.key, { status: "uploading", error: null });
        stopRequests.current.delete(next.key);
        cancelled.current.delete(next.key);
        try {
          const outcome = await uploadFile(next.file, {
            shouldStop: () => stopRequests.current.has(next.key),
            onProgress: (receivedBytes) => patch(next.key, { receivedBytes }),
          });
          if (cancelled.current.has(next.key)) {
            // Deleted only once the in-flight chunk has landed, so no partial file is left behind
            await cancelUpload(outcome.uploadId);
          } else if (outcome.isDone) {
            patch(next.key, { status: "done", uploadId: outcome.uploadId });
            router.refresh();
          } else {
            patch(next.key, { status: "paused", uploadId: outcome.uploadId });
          }
        } catch (error) {
          patch(next.key, { status: "failed", error: error instanceof Error ? error.message : "Upload failed" });
        }
      }
    } finally {
      isRunning.current = false;
    }
  }

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    const files = [...fileList];
    setRejected(files.filter((file) => !isVideo(file)).map((file) => file.name));
    const existing = new Set(itemsRef.current.map((item) => item.key));
    const added = files
      .filter((file) => isVideo(file) && !existing.has(itemKey(file)))
      .map((file): UploadItem => ({ key: itemKey(file), file, status: "queued", receivedBytes: 0, uploadId: null, error: null }));
    if (added.length === 0) return;
    commit([...itemsRef.current, ...added]);
    void runQueue();
  }

  function resume(key: string) {
    patch(key, { status: "queued" });
    void runQueue();
  }

  async function cancel(item: UploadItem) {
    commit(itemsRef.current.filter((entry) => entry.key !== item.key));
    if (item.status === "uploading") {
      cancelled.current.add(item.key);
      stopRequests.current.add(item.key);
      return;
    }
    if (item.uploadId) await cancelUpload(item.uploadId);
  }

  return (
    <div className="space-y-3">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          addFiles(event.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
          isDragging ? "border-accent bg-accent-soft" : "border-line-strong bg-subtle hover:border-accent/60"
        }`}
      >
        <UploadIcon className="size-5 text-muted" />
        <span className="text-sm font-medium text-fg">Drop videos here or choose files</span>
        <span className="text-xs text-muted">Copied into Studio in pieces. Large files can be paused and resumed.</span>
        <input
          type="file"
          multiple
          accept={VIDEO_EXTENSIONS.join(",")}
          className="sr-only"
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
      {rejected.length > 0 && <p className="text-xs text-danger">Skipped (not a video): {rejected.join(", ")}</p>}
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item) => {
            const fraction = item.file.size > 0 ? item.receivedBytes / item.file.size : 0;
            const canPause = item.status === "uploading" || item.status === "queued";
            const canResume = item.status === "paused" || item.status === "failed";
            return (
              <li key={item.key} className="rounded-lg border border-line bg-surface px-3 py-2.5 shadow-xs">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-fg">{item.file.name}</p>
                    <p className="text-xs text-muted">
                      {STATUS_LABELS[item.status]} · {formatBytes(item.receivedBytes)} of {formatBytes(item.file.size)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {canPause && (
                      <IconButton label="Pause upload" onClick={() => stopRequests.current.add(item.key)}>
                        <PauseIcon className="size-3.5" />
                      </IconButton>
                    )}
                    {canResume && (
                      <IconButton label="Resume upload" onClick={() => resume(item.key)}>
                        <PlayIcon className="size-3.5" />
                      </IconButton>
                    )}
                    {item.status !== "done" && (
                      <IconButton label="Cancel upload" tone="danger" onClick={() => void cancel(item)}>
                        <Cross2Icon className="size-3.5" />
                      </IconButton>
                    )}
                  </div>
                </div>
                {item.status !== "done" && <ProgressBar value={fraction} label={`Upload of ${item.file.name}`} className="mt-2" />}
                {item.error && <p className="mt-1 text-xs text-danger">{item.error}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
