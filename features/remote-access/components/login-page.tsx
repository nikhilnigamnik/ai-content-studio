import { Suspense } from "react";

import { APP_NAME } from "@/config/site";

import { LoginForm } from "./login-form";

export function LoginPage() {
  return (
    <main className="flex min-h-[calc(100vh-1rem)] items-center justify-center px-6">
      <div className="w-full max-w-xs space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">{APP_NAME}</h1>
          <p className="text-sm text-muted">Enter the dashboard password to continue.</p>
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
