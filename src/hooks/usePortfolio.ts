"use client";

import { useCallback, useEffect, useState } from "react";
import type { AiResponse, PortfolioNarrativeContent } from "@/types/ai";
import type { PortfolioSummary, PortfolioTrend } from "@/types/portfolio";

export function usePortfolio(months = 6) {
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);
  const [trend, setTrend] = useState<PortfolioTrend | null>(null);
  const [narrative, setNarrative] =
    useState<AiResponse<PortfolioNarrativeContent> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isNarrativeLoading, setIsNarrativeLoading] = useState(true);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [sumRes, trendRes] = await Promise.all([
        fetch("/api/portfolio/summary", { cache: "no-store" }),
        fetch(`/api/portfolio/trend?months=${months}`, { cache: "no-store" }),
      ]);
      const sumJson = await sumRes.json();
      const trendJson = await trendRes.json();
      if (!sumRes.ok) {
        throw new Error(
          sumJson?.error?.message ?? "Failed to load portfolio summary"
        );
      }
      if (!trendRes.ok) {
        throw new Error(
          trendJson?.error?.message ?? "Failed to load portfolio trend"
        );
      }
      setSummary(sumJson as PortfolioSummary);
      setTrend(trendJson as PortfolioTrend);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load portfolio"
      );
    } finally {
      setIsLoading(false);
    }
  }, [months]);

  const fetchNarrative = useCallback(async (refresh = false) => {
    setIsNarrativeLoading(true);
    try {
      const qs = refresh ? "?refresh=true" : "";
      const res = await fetch(`/api/portfolio/narrative${qs}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok) {
        setNarrative(json as AiResponse<PortfolioNarrativeContent>);
      }
    } finally {
      setIsNarrativeLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
    void fetchNarrative(false);
  }, [refetch, fetchNarrative]);

  return {
    data: summary && trend ? { summary, trend } : null,
    summary,
    trend,
    narrative,
    isNarrativeLoading,
    error,
    isLoading,
    refetch,
    refreshNarrative: () => fetchNarrative(true),
  };
}
