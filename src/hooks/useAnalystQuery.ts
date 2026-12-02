"use client";

import { useCallback, useState } from "react";
import type { AnalystQueryResponse } from "@/types/query";

export function useAnalystQuery(contextBorrowerId?: string) {
  const [data, setData] = useState<AnalystQueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const ask = useCallback(
    async (question: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/query", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question,
            ...(contextBorrowerId ? { contextBorrowerId } : {}),
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error?.message ?? "Query failed");
        }
        setData(json as AnalystQueryResponse);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Query failed");
      } finally {
        setIsLoading(false);
      }
    },
    [contextBorrowerId]
  );

  return { data, error, isLoading, ask };
}
