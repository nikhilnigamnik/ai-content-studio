"use client";

import { useEffect } from "react";

import { useRouter } from "next/navigation";

import { DASHBOARD_REFRESH_MS } from "@/config/routes";

interface AutoRefreshProps {
  isActive: boolean;
}

export function AutoRefresh({ isActive }: AutoRefreshProps) {
  const router = useRouter();

  useEffect(() => {
    if (!isActive) return;
    const timer = setInterval(() => router.refresh(), DASHBOARD_REFRESH_MS);
    return () => clearInterval(timer);
  }, [isActive, router]);

  return null;
}
