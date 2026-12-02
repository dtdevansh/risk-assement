"use client";

import { useCallback, useEffect, useState } from "react";
import type { PaginatedResult } from "@/types/api";
import type {
  CreateUserInput,
  CreateUserResult,
  UpdateUserInput,
  UpdateUserResult,
  UserSummary,
} from "@/types/user";

export interface UseAdminUsersParams {
  role?: string;
  unlinked?: boolean;
  active?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
}

export function useAdminUsers(params: UseAdminUsersParams = {}) {
  const [data, setData] = useState<PaginatedResult<UserSummary> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const role = params.role ?? "";
  const unlinked = params.unlinked ?? false;
  const active = params.active;
  const search = params.search ?? "";
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 50;

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (role) sp.set("role", role);
      if (unlinked) sp.set("unlinked", "true");
      if (active !== undefined) sp.set("active", String(active));
      if (search) sp.set("search", search);
      sp.set("page", String(page));
      sp.set("pageSize", String(pageSize));

      const res = await fetch(`/api/admin/users?${sp.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load users");
      }
      setData(json as PaginatedResult<UserSummary>);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setIsLoading(false);
    }
  }, [role, unlinked, active, search, page, pageSize]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const createUser = useCallback(
    async (input: CreateUserInput): Promise<CreateUserResult> => {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to create user");
      }
      await refetch();
      return json as CreateUserResult;
    },
    [refetch]
  );

  const updateUser = useCallback(
    async (userId: string, input: UpdateUserInput): Promise<UpdateUserResult> => {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to update user");
      }
      await refetch();
      return json as UpdateUserResult;
    },
    [refetch]
  );

  return { data, error, isLoading, refetch, createUser, updateUser };
}
