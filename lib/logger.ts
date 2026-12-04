import { format } from "date-fns";

type LogLevel = "info" | "warn" | "error";

function write(level: LogLevel, scope: string, message: string, detail?: unknown): void {
  const line = `${format(new Date(), "HH:mm:ss")} ${level.toUpperCase().padEnd(5)} [${scope}] ${message}`;
  const output = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  if (detail === undefined) {
    output(line);
    return;
  }
  output(line, detail);
}

export function createLogger(scope: string) {
  return {
    info: (message: string, detail?: unknown) => write("info", scope, message, detail),
    warn: (message: string, detail?: unknown) => write("warn", scope, message, detail),
    error: (message: string, detail?: unknown) => write("error", scope, message, detail),
  };
}
