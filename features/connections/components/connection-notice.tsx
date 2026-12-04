"use client";

import { useSearchParams } from "next/navigation";

export function ConnectionNotice() {
  const params = useSearchParams();
  const connected = params.get("connected");
  const error = params.get("error");
  if (connected) return <p className="rounded-md bg-success-soft px-4 py-2 text-sm text-success">Connected: {connected}</p>;
  if (error) return <p className="rounded-md bg-danger-soft px-4 py-2 text-sm text-danger">{error}</p>;
  return null;
}
