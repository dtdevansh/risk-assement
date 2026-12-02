"use client";

import { useCallback, useEffect, useState } from "react";
import type { PaginatedResult } from "@/types/api";
import type { AiAuditLogDetail, AiAuditLogItem } from "@/types/audit";

export interface UseAuditLogsParams {
  purpose?: string;
  borrowerId?: string;
  source?: string;
  from?: string;
  to?: string;
  fallbackOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export function useAuditLogs(params: UseAuditLogsParams = {}) {
  const [data, setData] = useState<PaginatedResult<AiAuditLogItem> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const purpose = params.purpose ?? "";
  const borrowerId = params.borrowerId ?? "";
  const source = params.source ?? "";
  const from = params.from ?? "";
  const to = params.to ?? "";
  const fallbackOnly = params.fallbackOnly ?? false;
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 25;

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (purpose) sp.set("purpose", purpose);
      if (borrowerId) sp.set("borrowerId", borrowerId);
      if (source) sp.set("source", source);
      if (from) sp.set("from", from);
      if (to) sp.set("to", to);
      if (fallbackOnly) sp.set("fallbackOnly", "true");
      sp.set("page", String(page));
      sp.set("pageSize", String(pageSize));

      const res = await fetch(`/api/audit/ai?${sp.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load audit logs");
      }
      setData(json as PaginatedResult<AiAuditLogItem>);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load audit logs"
      );
    } finally {
      setIsLoading(false);
    }
  }, [purpose, borrowerId, source, from, to, fallbackOnly, page, pageSize]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, error, isLoading, refetch };
}

export function useAuditLogDetail(id: string) {
  const [data, setData] = useState<AiAuditLogDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/audit/ai/${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load audit detail");
      }
      setData(json as AiAuditLogDetail);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load audit detail"
      );
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, error, isLoading, refetch };
}
