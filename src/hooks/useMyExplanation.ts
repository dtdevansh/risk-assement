"use client";

import { useCallback, useEffect, useState } from "react";
import type { AiResponse, BorrowerExplanationContent } from "@/types/ai";

export interface MyExplanationPayload
  extends AiResponse<BorrowerExplanationContent> {
  statusLabel: string;
  asOfDate: string;
}

export function useMyExplanation() {
  const [data, setData] = useState<MyExplanationPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setErrorCode(null);
    try {
      const res = await fetch("/api/me/explanation", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setErrorCode(json?.error?.code ?? null);
        throw new Error(json?.error?.message ?? "Failed to load account status");
      }
      setData(json as MyExplanationPayload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load account status"
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, error, errorCode, isLoading, refetch };
}
