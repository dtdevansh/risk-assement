"use client";

import { useState } from "react";
import { RiskBadge } from "./RiskBadge";
import type { AdminBorrowerItem } from "@/hooks/useAdminBorrowers";
import type { UserSummary } from "@/types/user";

export function AssignmentTable({
  borrowers,
  analysts,
  onAssign,
}: {
  borrowers: AdminBorrowerItem[];
  analysts: UserSummary[];
  onAssign: (borrowerId: string, analystId: string | null) => Promise<void>;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkAnalystId, setBulkAnalystId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const sorted = [...borrowers].sort((a, b) => {
    if (!a.assignedAnalyst && b.assignedAnalyst) return -1;
    if (a.assignedAnalyst && !b.assignedAnalyst) return 1;
    return a.borrowerId.localeCompare(b.borrowerId);
  });

  const toggleSelect = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkAssign = async () => {
    if (selected.length === 0) return;
    setBusy(true);
    try {
      const target = bulkAnalystId || null;
      for (const id of selected) {
        await onAssign(id, target);
      }
      setSelected([]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-xs">
        <span className="font-medium text-slate-700">
          {selected.length} selected
        </span>
        <select
          value={bulkAnalystId}
          onChange={(e) => setBulkAnalystId(e.target.value)}
          className="rounded border border-slate-300 bg-white px-2.5 py-1"
        >
          <option value="">Unassign selected</option>
          {analysts.map((a) => (
            <option key={a.id} value={a.id}>
              Assign to {a.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={selected.length === 0 || busy}
          onClick={() => void handleBulkAssign()}
          className="rounded bg-slate-900 px-3 py-1 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {busy ? "Applying..." : "Apply to selected"}
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50 text-left font-semibold text-slate-600">
            <tr>
              <th className="px-3 py-2">Select</th>
              <th className="px-3 py-2">Borrower</th>
              <th className="px-3 py-2">Loan</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Assigned Analyst</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.map((b) => (
              <tr key={b.borrowerId} className="hover:bg-slate-50">
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    checked={selected.includes(b.borrowerId)}
                    onChange={() => toggleSelect(b.borrowerId)}
                  />
                </td>
                <td className="px-3 py-2">
                  <span className="font-mono font-semibold text-slate-900">
                    {b.borrowerId}
                  </span>{" "}
                  <span className="text-slate-700">{b.name}</span>
                </td>
                <td className="px-3 py-2 font-mono text-slate-600">
                  {b.loanId}
                </td>
                <td className="px-3 py-2">
                  <RiskBadge category={b.category} score={b.riskScore} />
                </td>
                <td className="px-3 py-2">
                  <select
                    aria-label={`Assign analyst for ${b.borrowerId}`}
                    value={b.assignedAnalyst?.id ?? ""}
                    onChange={(e) =>
                      void onAssign(b.borrowerId, e.target.value || null)
                    }
                    className="rounded border border-slate-300 bg-white px-2.5 py-1"
                  >
                    <option value="">Unassigned</option>
                    {analysts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
