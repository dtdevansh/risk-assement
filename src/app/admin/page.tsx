"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NavBar } from "@/components/NavBar";
import { useAdminBorrowers } from "@/hooks/useAdminBorrowers";
import { useAdminUsers } from "@/hooks/useAdminUsers";
import type { AdminAuditLogItem } from "@/types/audit";

export default function AdminOverviewPage() {
  const { data: usersData } = useAdminUsers({ pageSize: 100 });
  const { data: borrowers } = useAdminBorrowers();
  const [actions, setActions] = useState<AdminAuditLogItem[]>([]);

  useEffect(() => {
    void fetch("/api/admin/actions?pageSize=10", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.items) setActions(json.items as AdminAuditLogItem[]);
      });
  }, []);

  const users = usersData?.items ?? [];
  const countsByRole = users.reduce<Record<string, number>>((acc, u) => {
    acc[u.role] = (acc[u.role] ?? 0) + 1;
    return acc;
  }, {});

  const unassignedCount = (borrowers ?? []).filter(
    (b) => !b.assignedAnalyst
  ).length;
  const notAssessedCount = (borrowers ?? []).filter(
    (b) => b.assessmentStatus !== "scored"
  ).length;

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Administration Console
          </h1>
          <p className="text-xs text-slate-600">
            Manage user accounts, borrower profiles, analyst assignments, and
            activity ingestion.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-xs text-slate-500">Total Users</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {usersData?.total ?? "—"}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-xs text-slate-500">Analysts</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {countsByRole.ANALYST ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-xs text-slate-500">Borrower Users</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {countsByRole.BORROWER ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-xs text-slate-500">Borrower Profiles</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {borrowers?.length ?? "—"}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-xs text-slate-500">Unassigned</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {unassignedCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-xs text-slate-500">Not Assessed</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {notAssessedCount}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            href="/admin/users"
            className="rounded-lg border border-slate-200 bg-white p-4 hover:border-slate-400"
          >
            <div className="text-sm font-semibold text-slate-900">
              Manage Users →
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Create Borrower, Analyst, and Manager accounts, reset passwords,
              and deactivate users.
            </p>
          </Link>
          <Link
            href="/admin/borrowers"
            className="rounded-lg border border-slate-200 bg-white p-4 hover:border-slate-400"
          >
            <div className="text-sm font-semibold text-slate-900">
              Manage Borrowers & Ingest →
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Link Borrower users to loan profiles and ingest repayment/bank
              activity JSON.
            </p>
          </Link>
          <Link
            href="/admin/assignments"
            className="rounded-lg border border-slate-200 bg-white p-4 hover:border-slate-400"
          >
            <div className="text-sm font-semibold text-slate-900">
              Analyst Assignments →
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Assign or reassign borrower accounts to active analysts.
            </p>
          </Link>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            Recent Admin Actions
          </h2>
          {actions.length === 0 ? (
            <p className="mt-2 text-slate-500">No admin actions recorded yet.</p>
          ) : (
            <table className="mt-3 min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Target</th>
                  <th className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {actions.map((a) => (
                  <tr key={a.id}>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                      {a.createdAt.slice(0, 19).replace("T", " ")}
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-800">
                      {a.action}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">
                      {a.targetType} {a.targetId ?? ""}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                      {JSON.stringify(a.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
