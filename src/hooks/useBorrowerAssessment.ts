"use client";

import { useCallback, useEffect, useState } from "react";
import type { BorrowerDetailResponse } from "@/types/risk";

export function useBorrowerAssessment(borrowerId: string) {
  const [data, setData] = useState<BorrowerDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!borrowerId) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/borrowers/${encodeURIComponent(borrowerId)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load borrower");
      }
      setData(json as BorrowerDetailResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load borrower");
    } finally {
      setIsLoading(false);
    }
  }, [borrowerId]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, error, isLoading, refetch };
}
