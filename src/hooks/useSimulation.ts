"use client";

import { useCallback, useState } from "react";
import type { SimulationRequest, SimulationResult } from "@/types/simulation";

export function useSimulation(borrowerId: string) {
  const [data, setData] = useState<SimulationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const run = useCallback(
    async (req: SimulationRequest) => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/borrowers/${encodeURIComponent(borrowerId)}/simulate`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(req),
          }
        );
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error?.message ?? "Simulation failed");
        }
        setData(json as SimulationResult);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Simulation failed");
      } finally {
        setIsLoading(false);
      }
    },
    [borrowerId]
  );

  const clear = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return { data, error, isLoading, run, clear };
}
