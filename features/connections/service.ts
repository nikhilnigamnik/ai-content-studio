import { recordAudit } from "@/features/audit/service";
import type { ConnectionStatus, Connections } from "@/features/settings/schema";
import { getSettings, saveSettings } from "@/features/settings/service";

export type ConnectionProvider = keyof Connections;

export function getConnection(provider: ConnectionProvider): ConnectionStatus | null {
  return getSettings("connections")[provider];
}

export function setConnection(provider: ConnectionProvider, status: Omit<ConnectionStatus, "connectedAt"> | null): void {
  const connections = getSettings("connections");
  saveSettings("connections", {
    ...connections,
    [provider]: status ? { ...status, connectedAt: new Date().toISOString() } : null,
  });
  recordAudit("user", status ? "connection.connected" : "connection.removed", provider, status ? { account: status.account } : null);
}

// Wraps fetch for platform APIs: non-2xx responses become readable errors that include the platform's message
export async function apiFetch(label: string, url: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(url, init);
  if (response.ok) return response;
  const body = await response.text().catch(() => "");
  let detail = body.slice(0, 500);
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } | string; message?: string; error_description?: string };
    detail =
      (typeof parsed.error === "object" ? parsed.error?.message : parsed.error_description ?? parsed.error) ??
      parsed.message ??
      detail;
  } catch {
    // keep the raw body
  }
  throw new PlatformApiError(`${label} failed (${response.status}): ${detail}`, response.status);
}

export class PlatformApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "PlatformApiError";
  }
}
