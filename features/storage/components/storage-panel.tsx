import { formatBytes } from "@/lib/format";

import type { StorageReport } from "../service";
import { ClearCacheButton } from "./clear-cache-button";

interface StoragePanelProps {
  report: StorageReport;
}

export function StoragePanel({ report }: StoragePanelProps) {
  return (
    <div className="space-y-3 rounded-lg border border-neutral-800 p-3 text-sm">
      <div>
        <p className={report.isLow ? "font-medium text-amber-300" : "font-medium"}>
          {formatBytes(report.freeBytes)} free
        </p>
        <p className="truncate text-xs text-neutral-500" title={report.dataDir}>
          {report.dataDir}
        </p>
        {report.isLow && (
          <p className="mt-1 text-xs text-amber-300/80">
            Disk is nearly full. Point STUDIO_DATA_DIR at the external drive before importing more footage.
          </p>
        )}
      </div>
      <ul className="space-y-0.5 text-xs text-neutral-400">
        {report.usage.map((item) => (
          <li key={item.label} className="flex justify-between">
            <span>{item.label}</span>
            <span className="tabular-nums">{formatBytes(item.bytes)}</span>
          </li>
        ))}
      </ul>
      <ClearCacheButton />
    </div>
  );
}
