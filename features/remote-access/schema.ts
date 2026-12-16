import { z } from "zod";

import { ROUTES } from "@/config/routes";

export const LOGIN_ERRORS: Record<string, string> = {
  missing: "Enter the password",
  wrong: "Wrong password",
  off: "Remote access is off. Set a dashboard password in Settings on the Studio Mac first.",
};

export const loginSchema = z.object({
  password: z.string().min(1, "Enter the password"),
  next: z.string().nullable(),
});

// Only same-site paths, so the login page cannot be used to bounce someone to another site
export function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.startsWith(ROUTES.login)) {
    return ROUTES.home;
  }
  return next;
}
