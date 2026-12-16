import { KEYCHAIN_SERVICE, SECURITY_CLI } from "@/config/security";
import { PermanentJobError } from "@/features/jobs/errors";

import { CommandError, runCommand } from "./process";

// security(1) exits 44 when the item does not exist
const ITEM_NOT_FOUND_EXIT_CODE = 44;
const SAFE_VALUE = /^[\x21-\x7e]+$/;
const SAFE_KEY = /^[\w:.-]+$/;

function assertKey(key: string): void {
  if (!SAFE_KEY.test(key)) throw new Error(`Invalid secret key ${key}`);
}

// Secrets go through `security -i` on stdin so they never show up in the process list
export async function setSecret(key: string, value: string): Promise<void> {
  assertKey(key);
  if (!SAFE_VALUE.test(value) || value.includes('"') || value.includes("\\")) {
    throw new Error("This credential contains characters that cannot be stored. Check it was pasted correctly.");
  }
  await runCommand(SECURITY_CLI, ["-i"], {
    input: `add-generic-password -U -s ${KEYCHAIN_SERVICE} -a ${key} -w "${value}"\n`,
  });
}

export async function getSecret(key: string): Promise<string | null> {
  assertKey(key);
  try {
    const { stdout } = await runCommand(SECURITY_CLI, ["find-generic-password", "-s", KEYCHAIN_SERVICE, "-a", key, "-w"]);
    return stdout.trim() || null;
  } catch (error) {
    if (error instanceof CommandError && error.exitCode === ITEM_NOT_FOUND_EXIT_CODE) return null;
    throw error;
  }
}

export async function requireSecret(key: string, description: string): Promise<string> {
  const value = await getSecret(key);
  if (!value) throw new PermanentJobError(`${description} is not set. Add it in Settings.`);
  return value;
}

export async function deleteSecret(key: string): Promise<void> {
  assertKey(key);
  try {
    await runCommand(SECURITY_CLI, ["delete-generic-password", "-s", KEYCHAIN_SERVICE, "-a", key]);
  } catch (error) {
    if (error instanceof CommandError && error.exitCode === ITEM_NOT_FOUND_EXIT_CODE) return;
    throw error;
  }
}
