"use client";

import { useCallback, useEffect, useState } from "react";
import type { AlertListItem } from "@/types/alert";

export function useAlerts(severity?: string) {
  const [data, setData] = useState<AlertListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const sev = severity ?? "";

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = sev ? `?severity=${encodeURIComponent(sev)}` : "";
      const res = await fetch(`/api/alerts${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load alerts");
      }
      setData((json.items ?? []) as AlertListItem[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alerts");
    } finally {
      setIsLoading(false);
    }
  }, [sev]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, error, isLoading, refetch };
}
