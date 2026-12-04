"use client";

import { useSearchParams } from "next/navigation";

export function ConnectionNotice() {
  const params = useSearchParams();
  const connected = params.get("connected");
  const error = params.get("error");
  if (connected) return <p className="rounded-md bg-emerald-950 px-4 py-2 text-sm text-emerald-300">Connected: {connected}</p>;
  if (error) return <p className="rounded-md bg-red-950 px-4 py-2 text-sm text-red-300">{error}</p>;
  return null;
}
