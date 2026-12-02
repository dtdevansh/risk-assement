"use client";

import { useCallback, useEffect, useState } from "react";
import type { BorrowerListItem, RiskCategory } from "@/types/risk";

export interface BorrowersListPayload {
  items: BorrowerListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    totalBorrowers: number;
    totalExposure: number;
    byCategory: Record<RiskCategory | "Not assessed", number>;
    exposureByCategory: Record<RiskCategory | "Not assessed", number>;
  };
}

export interface UseBorrowersFilters {
  category?: string;
  confidence?: string;
  assigned?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export function useBorrowers(filters: UseBorrowersFilters) {
  const [data, setData] = useState<BorrowersListPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const category = filters.category ?? "";
  const confidence = filters.confidence ?? "";
  const assigned = filters.assigned ?? "";
  const search = filters.search ?? "";
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 50;

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (category) sp.set("category", category);
      if (confidence) sp.set("confidence", confidence);
      if (assigned) sp.set("assigned", assigned);
      if (search) sp.set("search", search);
      sp.set("page", String(page));
      sp.set("pageSize", String(pageSize));

      const res = await fetch(`/api/borrowers?${sp.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load borrowers");
      }
      setData(json as BorrowersListPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load borrowers");
    } finally {
      setIsLoading(false);
    }
  }, [category, confidence, assigned, search, page, pageSize]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, error, isLoading, refetch };
}
