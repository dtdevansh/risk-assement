"use client";

import { useCallback, useEffect, useState } from "react";
import type { AiResponse, AnalystExplanationContent } from "@/types/ai";

export function useExplanation(borrowerId: string, enabled = true) {
  const [data, setData] =
    useState<AiResponse<AnalystExplanationContent> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(enabled);

  const load = useCallback(
    async (refresh = false) => {
      if (!borrowerId || !enabled) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const qs = refresh ? "?refresh=true" : "";
        const res = await fetch(
          `/api/borrowers/${encodeURIComponent(borrowerId)}/explanation${qs}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error?.message ?? "Failed to load explanation");
        }
        setData(json as AiResponse<AnalystExplanationContent>);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load explanation"
        );
      } finally {
        setIsLoading(false);
      }
    },
    [borrowerId, enabled]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const refetch = useCallback(
    (refresh = false) => load(refresh),
    [load]
  );

  return { data, error, isLoading, refetch };
}
