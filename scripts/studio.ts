import { spawn, type ChildProcess } from "node:child_process";

import { APP_NAME } from "@/config/site";

// Runs the web app and the worker together; stopping one stops both
const PROCESSES = [
  { name: "web", args: ["start"] },
  { name: "worker", args: ["worker"] },
];

const children: ChildProcess[] = [];
let isStopping = false;

function stopAll(signal: NodeJS.Signals = "SIGTERM"): void {
  if (isStopping) return;
  isStopping = true;
  for (const child of children) child.kill(signal);
}

for (const { name, args } of PROCESSES) {
  const child = spawn("pnpm", ["--silent", ...args], { stdio: "inherit" });
  child.on("exit", (code) => {
    if (!isStopping) console.log(`${APP_NAME} ${name} exited with code ${code ?? "unknown"}, stopping`);
    stopAll();
    if (children.every((item) => item.exitCode !== null || item.signalCode !== null)) process.exit(code ?? 0);
  });
  children.push(child);
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => stopAll(signal));
}
