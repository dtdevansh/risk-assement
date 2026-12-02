"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdminUsers } from "@/hooks/useAdminUsers";

export function UserPicker({
  selectedUserId,
  onSelect,
}: {
  selectedUserId: string;
  onSelect: (userId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useAdminUsers({
    role: "BORROWER",
    unlinked: true,
    active: true,
    search,
    pageSize: 50,
  });

  const users = data?.items ?? [];

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-slate-700">
        Eligible Borrower User (unlinked & active)
      </label>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search unlinked borrower users..."
        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
      />
      {isLoading ? (
        <div className="text-xs text-slate-500">Loading eligible users...</div>
      ) : users.length === 0 ? (
        <div className="rounded border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          No eligible unlinked borrower users found.{" "}
          <Link href="/admin/users" className="font-semibold underline">
            Create a borrower user first
          </Link>
          .
        </div>
      ) : (
        <select
          required
          value={selectedUserId}
          onChange={(e) => onSelect(e.target.value)}
          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">Select a borrower user...</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.email})
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
