"use client";

import { useState } from "react";
import { CreateUserForm } from "@/components/CreateUserForm";
import { NavBar } from "@/components/NavBar";
import { TemporaryPasswordDialog } from "@/components/TemporaryPasswordDialog";
import { UserTable } from "@/components/UserTable";
import { useAdminUsers } from "@/hooks/useAdminUsers";
import { useSession } from "@/hooks/useSession";
import type { UserSummary } from "@/types/user";

export default function AdminUsersPage() {
  const { data: actor } = useSession();
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("");
  const [tempDialog, setTempDialog] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeBool =
    activeFilter === "true"
      ? true
      : activeFilter === "false"
        ? false
        : undefined;

  const { data, error, isLoading, refetch, createUser, updateUser } =
    useAdminUsers({
      role: roleFilter,
      active: activeBool,
      pageSize: 100,
    });

  const handleToggleActive = async (user: UserSummary) => {
    const nextActive = !user.isActive;
    const msg =
      !nextActive && user.role === "ANALYST"
        ? `Deactivate ${user.name}? Their ${user.assignedBorrowerCount ?? 0} assigned borrower(s) will be unassigned.`
        : `${nextActive ? "Reactivate" : "Deactivate"} ${user.name}?`;

    if (!window.confirm(msg)) return;
    setNotice(null);
    const res = await updateUser(user.id, { isActive: nextActive });
    if (res.unassignedBorrowerIds && res.unassignedBorrowerIds.length > 0) {
      setNotice(
        `Deactivated ${user.name} and unassigned borrowers: ${res.unassignedBorrowerIds.join(", ")}.`
      );
    }
  };

  const handleResetPassword = async (user: UserSummary) => {
    if (!window.confirm(`Reset password for ${user.email}?`)) return;
    const res = await updateUser(user.id, { resetPassword: true });
    if (res.temporaryPassword) {
      setTempDialog({
        email: user.email,
        password: res.temporaryPassword,
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <h1 className="text-lg font-bold text-slate-900">User Management</h1>

        <CreateUserForm
          onSubmit={async (input) => {
            const res = await createUser(input);
            setTempDialog({
              email: res.user.email,
              password: res.temporaryPassword,
            });
          }}
        />

        {notice && (
          <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {notice}
          </div>
        )}

        <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-white p-3 text-xs">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1"
          >
            <option value="">All roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="MANAGER">MANAGER</option>
            <option value="ANALYST">ANALYST</option>
            <option value="BORROWER">BORROWER</option>
          </select>

          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1"
          >
            <option value="">All statuses</option>
            <option value="true">Active only</option>
            <option value="false">Inactive only</option>
          </select>
        </div>

        {isLoading && !data ? (
          <div className="h-64 animate-pulse rounded-lg bg-slate-200" />
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            <div>{error}</div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-2 rounded bg-red-800 px-3 py-1 text-white"
            >
              Retry
            </button>
          </div>
        ) : data ? (
          <UserTable
            users={data.items}
            currentAdminId={actor?.id ?? ""}
            onToggleActive={(u) => void handleToggleActive(u)}
            onResetPassword={(u) => void handleResetPassword(u)}
          />
        ) : null}

        {tempDialog && (
          <TemporaryPasswordDialog
            email={tempDialog.email}
            temporaryPassword={tempDialog.password}
            onClose={() => setTempDialog(null)}
          />
        )}
      </main>
    </div>
  );
}
