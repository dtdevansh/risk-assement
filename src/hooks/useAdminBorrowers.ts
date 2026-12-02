"use client";

import { useCallback, useEffect, useState } from "react";
import type { CreateBorrowerInput, IngestionResult } from "@/types/borrower";
import type { RiskCategory } from "@/types/risk";

export interface AdminBorrowerItem {
  borrowerId: string;
  userId: string;
  name: string;
  email: string;
  loanId: string;
  productType: string;
  sanctionedAmount: number;
  outstandingBalance: number;
  emiAmount: number;
  asOfDate: string;
  assignedAnalyst: { id: string; name: string } | null;
  assessmentStatus: string;
  category: RiskCategory | null;
  riskScore: number | null;
}

export function useAdminBorrowers() {
  const [data, setData] = useState<AdminBorrowerItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/borrowers", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load borrowers");
      }
      setData((json.items ?? []) as AdminBorrowerItem[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load borrowers");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const createBorrower = useCallback(
    async (input: CreateBorrowerInput): Promise<AdminBorrowerItem> => {
      const res = await fetch("/api/admin/borrowers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to create borrower");
      }
      await refetch();
      return json.borrower as AdminBorrowerItem;
    },
    [refetch]
  );

  const assignAnalyst = useCallback(
    async (borrowerId: string, analystId: string | null): Promise<void> => {
      const res = await fetch(
        `/api/admin/borrowers/${encodeURIComponent(borrowerId)}/assignment`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ analystId }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to assign analyst");
      }
      await refetch();
    },
    [refetch]
  );

  const ingestRecords = useCallback(
    async (records: unknown[]): Promise<IngestionResult> => {
      const res = await fetch("/api/admin/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Ingestion failed");
      }
      await refetch();
      return json as IngestionResult;
    },
    [refetch]
  );

  return {
    data,
    error,
    isLoading,
    refetch,
    createBorrower,
    assignAnalyst,
    ingestRecords,
  };
}
