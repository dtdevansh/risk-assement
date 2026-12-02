"use client";

import { AnalystWorkloadTable } from "@/components/AnalystWorkloadTable";
import { CategoryDistributionChart } from "@/components/CategoryDistributionChart";
import { DpdBucketChart } from "@/components/DpdBucketChart";
import { DriverBreakdownTable } from "@/components/DriverBreakdownTable";
import { EmptyState } from "@/components/EmptyState";
import { MigrationMatrix } from "@/components/MigrationMatrix";
import { NavBar } from "@/components/NavBar";
import { PortfolioKpiCards } from "@/components/PortfolioKpiCards";
import { PortfolioNarrative } from "@/components/PortfolioNarrative";
import { PortfolioTrendChart } from "@/components/PortfolioTrendChart";
import { TopExposureTable } from "@/components/TopExposureTable";
import { usePortfolio } from "@/hooks/usePortfolio";

export default function PortfolioPage() {
  const {
    summary,
    trend,
    narrative,
    isNarrativeLoading,
    error,
    isLoading,
    refetch,
    refreshNarrative,
  } = usePortfolio(6);

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Portfolio Risk Summary
          </h1>
          <p className="text-xs text-slate-600">
            Aggregate exposure, DPD buckets, migrations, analyst workload, and
            grounded executive summary.
          </p>
        </div>

        {isLoading && !summary ? (
          <div className="space-y-3">
            <div className="h-24 animate-pulse rounded-lg bg-slate-200" />
            <div className="h-64 animate-pulse rounded-lg bg-slate-200" />
          </div>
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
        ) : summary && summary.kpis.totalBorrowers === 0 ? (
          <EmptyState
            title="No borrower profiles in portfolio"
            description="Once an administrator creates borrower profiles and ingests activity data, portfolio metrics will appear here."
          />
        ) : summary && trend ? (
          <>
            <PortfolioKpiCards kpis={summary.kpis} />

            <div className="grid gap-4 lg:grid-cols-2">
              <CategoryDistributionChart distribution={summary.distribution} />
              <PortfolioTrendChart points={trend.points} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <DpdBucketChart buckets={summary.dpdBuckets} />
              <MigrationMatrix migration={summary.migration} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <DriverBreakdownTable drivers={summary.drivers} />
              <AnalystWorkloadTable workload={summary.analystWorkload} />
            </div>

            <TopExposureTable items={summary.topExposureAtRisk} />

            <PortfolioNarrative
              narrative={narrative}
              isLoading={isNarrativeLoading}
              onRefresh={() => void refreshNarrative()}
            />
          </>
        ) : null}
      </main>
    </div>
  );
}
