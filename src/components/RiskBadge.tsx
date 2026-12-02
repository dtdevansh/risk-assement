"use client";

import type { RiskCategory } from "@/types/risk";

const inrFmt = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatInrUi(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return inrFmt.format(value);
}

export function formatDpdUi(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return `${value}d`;
}

export function getCategoryStyles(category: RiskCategory | null): string {
  switch (category) {
    case "Low":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "Watchlist":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "High Risk":
      return "bg-orange-50 text-orange-800 border-orange-200";
    case "Critical":
      return "bg-red-50 text-red-800 border-red-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-300";
  }
}

export function getCategoryHex(category: RiskCategory | "Not assessed" | null): string {
  switch (category) {
    case "Low":
      return "#10b981";
    case "Watchlist":
      return "#f59e0b";
    case "High Risk":
      return "#f97316";
    case "Critical":
      return "#ef4444";
    default:
      return "#94a3b8";
  }
}

export function RiskBadge({
  category,
  score,
}: {
  category: RiskCategory | null;
  score?: number | null;
}) {
  const label = category ?? "Not assessed";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getCategoryStyles(category)}`}
    >
      <span>{label}</span>
      {score !== undefined && score !== null && (
        <span className="tabular-nums opacity-80">({score})</span>
      )}
    </span>
  );
}
