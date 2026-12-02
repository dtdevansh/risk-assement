"use client";

import { useCallback, useEffect, useState } from "react";
import type { RiskTrend } from "@/types/trend";

export function useRiskTrend(borrowerId: string, months = 6) {
  const [data, setData] = useState<RiskTrend | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!borrowerId) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/borrowers/${encodeURIComponent(borrowerId)}/trend?months=${months}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load risk trend");
      }
      setData(json as RiskTrend);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load risk trend"
      );
    } finally {
      setIsLoading(false);
    }
  }, [borrowerId, months]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, error, isLoading, refetch };
}
