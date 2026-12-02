"use client";

import type { UserSummary } from "@/types/user";

export function UserTable({
  users,
  currentAdminId,
  onToggleActive,
  onResetPassword,
}: {
  users: UserSummary[];
  currentAdminId: string;
  onToggleActive: (user: UserSummary) => void;
  onResetPassword: (user: UserSummary) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-xs">
        <thead className="bg-slate-50 text-left font-semibold text-slate-600">
          <tr>
            <th className="px-3 py-2.5">Name</th>
            <th className="px-3 py-2.5">Email</th>
            <th className="px-3 py-2.5">Role</th>
            <th className="px-3 py-2.5">Status</th>
            <th className="px-3 py-2.5">Link / Workload</th>
            <th className="px-3 py-2.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {users.map((u) => (
            <tr key={u.id} className="hover:bg-slate-50">
              <td className="px-3 py-2 font-medium text-slate-900">{u.name}</td>
              <td className="px-3 py-2 font-mono text-slate-600">{u.email}</td>
              <td className="px-3 py-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                  {u.role}
                </span>
              </td>
              <td className="px-3 py-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    u.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {u.isActive ? "Active" : "Inactive"}
                </span>
                {u.mustChangePassword && (
                  <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-800">
                    Temp PW
                  </span>
                )}
              </td>
              <td className="px-3 py-2 text-slate-600">
                {u.role === "BORROWER"
                  ? u.borrowerId
                    ? `Borrower ${u.borrowerId}`
                    : "Unlinked"
                  : u.role === "ANALYST"
                    ? `${u.assignedBorrowerCount ?? 0} assigned`
                    : "—"}
              </td>
              <td className="px-3 py-2 text-right">
                <div className="inline-flex gap-2">
                  <button
                    type="button"
                    onClick={() => onResetPassword(u)}
                    className="rounded border border-slate-300 px-2 py-1 text-slate-700 hover:bg-slate-100"
                  >
                    Reset password
                  </button>
                  {u.id !== currentAdminId && (
                    <button
                      type="button"
                      onClick={() => onToggleActive(u)}
                      className={`rounded border px-2 py-1 ${
                        u.isActive
                          ? "border-red-200 text-red-700 hover:bg-red-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      {u.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
