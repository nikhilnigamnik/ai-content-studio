import { spawn } from "node:child_process";

const STDERR_TAIL_CHARS = 4000;

export class CommandError extends Error {
  constructor(
    readonly command: string,
    readonly exitCode: number | null,
    readonly stderrTail: string,
  ) {
    super(`${command} exited with code ${exitCode}: ${summarizeStderr(stderrTail)}`);
    this.name = "CommandError";
  }
}

// ffmpeg prints the root cause first and a cascade of follow-on failures after it
export function summarizeStderr(stderr: string): string {
  const errorLines = stderr
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /error|invalid|failed|no such file|not found|unable/i.test(line));
  if (errorLines.length > 0) return errorLines.slice(0, 4).join(" | ");
  return stderr.slice(-600);
}

export interface RunCommandOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  // Written to stdin, for values that must not appear in the process list
  input?: string;
  // Called with each complete stdout line, such as ffmpeg -progress output
  onStdoutLine?: (line: string) => void;
}

export interface CommandResult {
  stdout: string;
  stderr: string;
}

// Arguments are passed as an array with no shell, so file names are never interpreted
export async function runCommand(
  command: string,
  args: string[],
  options: RunCommandOptions = {},
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      stdio: [options.input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    });
    if (options.input !== undefined) child.stdin?.end(options.input);
    const stdout: Buffer[] = [];
    let stderr = "";
    let pendingLine = "";

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout.push(chunk);
      if (!options.onStdoutLine) return;
      const lines = (pendingLine + chunk.toString()).split("\n");
      pendingLine = lines.pop() ?? "";
      for (const line of lines) options.onStdoutLine(line);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-STDERR_TAIL_CHARS * 4);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout: Buffer.concat(stdout).toString(), stderr });
        return;
      }
      reject(new CommandError(command, code, stderr.slice(-STDERR_TAIL_CHARS)));
    });
  });
}
