"use client";

import { useCallback, useEffect, useState } from "react";
import type { Role } from "@/types/auth";

export interface SessionActor {
  id: string;
  name: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  borrowerId?: string;
}

export function useSession() {
  const [data, setData] = useState<SessionActor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.status === 401) {
        setData(null);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load session");
      }
      setData(json as SessionActor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, error, isLoading, refetch };
}
