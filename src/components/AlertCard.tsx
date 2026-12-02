"use client";

import type { Alert } from "@/types/alert";

export function AlertCard({ alert }: { alert: Alert | null }) {
  if (!alert) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
        No active early-warning alert raised for this borrower.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-orange-200 bg-orange-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-orange-800">
            Active Alert · {alert.severity}
          </div>
          <div className="mt-0.5 font-mono text-xs text-slate-600">
            {alert.alertId} · For {alert.createdFor}
          </div>
        </div>
        <span className="rounded border border-orange-300 bg-white px-2 py-0.5 text-xs font-semibold uppercase text-orange-800">
          {alert.status}
        </span>
      </div>
      <ul className="mt-3 space-y-1.5 text-xs text-slate-800">
        {alert.keyReasons.map((r, i) => (
          <li key={`${r.indicator}-${i}`} className="flex justify-between gap-3">
            <span>
              <strong className="font-semibold">{r.label}:</strong> {r.evidence}
            </span>
            {r.points > 0 && (
              <span className="shrink-0 tabular-nums font-semibold text-slate-700">
                +{r.points} pts
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
