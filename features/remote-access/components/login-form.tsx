"use client";

import { useSearchParams } from "next/navigation";

import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/config/routes";

import { LOGIN_ERRORS } from "../schema";

export function LoginForm() {
  const searchParams = useSearchParams();
  const error = LOGIN_ERRORS[searchParams.get("error") ?? ""];

  return (
    <form method="post" action={ROUTES.remoteLogin} className="space-y-4">
      <input type="hidden" name="next" value={searchParams.get("next") ?? ""} />
      <FormField label="Password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" autoFocus required />
      </FormField>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full">
        Sign in
      </Button>
    </form>
  );
}
