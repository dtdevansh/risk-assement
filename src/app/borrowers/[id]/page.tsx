"use client";

import { useParams } from "next/navigation";
import { AlertCard } from "@/components/AlertCard";
import { AnalystQueryBox } from "@/components/AnalystQueryBox";
import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import { DataGapsPanel } from "@/components/DataGapsPanel";
import { DpdSparkline } from "@/components/DpdSparkline";
import { ExplanationPanel } from "@/components/ExplanationPanel";
import { IndicatorContributionChart } from "@/components/IndicatorContributionChart";
import { NavBar } from "@/components/NavBar";
import { RecommendationList } from "@/components/RecommendationList";
import { formatDpdUi, formatInrUi, RiskBadge } from "@/components/RiskBadge";
import { RiskTrendChart } from "@/components/RiskTrendChart";
import { ScoreBreakdownTable } from "@/components/ScoreBreakdownTable";
import { SimulationPanel } from "@/components/SimulationPanel";
import { useBorrowerAssessment } from "@/hooks/useBorrowerAssessment";
import { useExplanation } from "@/hooks/useExplanation";
import { useRiskTrend } from "@/hooks/useRiskTrend";

export default function BorrowerDetailPage() {
  const params = useParams<{ id: string }>();
  const borrowerId = params.id;

  const { data, error, isLoading, refetch } = useBorrowerAssessment(borrowerId);
  const { data: trend } = useRiskTrend(borrowerId, 6);
  const isScored = data?.assessment.assessmentStatus === "scored";
  const {
    data: explanation,
    error: expError,
    isLoading: expLoading,
    refetch: refetchExp,
  } = useExplanation(borrowerId, Boolean(isScored));

  const dpdInd = data?.assessment.indicators.find((i) => i.key === "dpdLevel");
  const currentDpd =
    (dpdInd?.metrics.currentDpd as number | null | undefined) ?? null;
  const dpdTrendInd = data?.assessment.indicators.find(
    (i) => i.key === "dpdTrend"
  );
  const dpdSeries = Array.isArray(dpdTrendInd?.metrics.dpdSeries)
    ? (dpdTrendInd.metrics.dpdSeries as number[])
    : [];

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        {isLoading && !data ? (
          <div className="space-y-3">
            <div className="h-28 animate-pulse rounded-lg bg-slate-200" />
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
        ) : data ? (
          <>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-lg font-bold text-slate-900">
                      {data.borrower.borrowerId}
                    </span>
                    <h1 className="text-lg font-bold text-slate-900">
                      {data.borrower.displayName}
                    </h1>
                    <RiskBadge category={data.assessment.category} />
                    <ConfidenceBadge
                      confidence={data.assessment.confidence}
                      completeness={data.assessment.dataCompleteness}
                    />
                  </div>
                  <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-600">
                    <span>
                      Product:{" "}
                      <strong className="capitalize text-slate-800">
                        {data.borrower.loan.productType}
                      </strong>
                    </span>
                    <span>
                      Loan ID:{" "}
                      <strong className="font-mono text-slate-800">
                        {data.borrower.loan.loanId}
                      </strong>
                    </span>
                    <span>
                      Outstanding:{" "}
                      <strong className="tabular-nums text-slate-800">
                        {formatInrUi(data.borrower.loan.outstandingBalance)}
                      </strong>
                    </span>
                    <span>
                      EMI:{" "}
                      <strong className="tabular-nums text-slate-800">
                        {formatInrUi(data.borrower.loan.emiAmount)}
                      </strong>
                    </span>
                    <span>
                      DPD:{" "}
                      <strong className="tabular-nums text-slate-800">
                        {formatDpdUi(currentDpd)}
                      </strong>
                    </span>
                    <span>
                      As of:{" "}
                      <strong className="font-mono text-slate-800">
                        {data.borrower.asOfDate}
                      </strong>
                    </span>
                    <span>
                      Analyst:{" "}
                      <strong className="text-slate-800">
                        {data.assignedAnalyst?.name ?? "Unassigned"}
                      </strong>
                    </span>
                  </div>
                </div>

                {isScored && (
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Risk Score</div>
                    <div className="text-3xl font-bold tabular-nums text-slate-900">
                      {data.assessment.riskScore}
                    </div>
                  </div>
                )}
              </div>

              {(data.assessment.appliedOverrides.length > 0 ||
                data.assessment.reviewFlags.length > 0) && (
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  {data.assessment.appliedOverrides.map((ovr) => (
                    <span
                      key={ovr}
                      className="rounded border border-red-200 bg-red-50 px-2 py-0.5 font-mono font-semibold text-red-800"
                    >
                      Override: {ovr}
                    </span>
                  ))}
                  {data.assessment.reviewFlags.map((flag) => (
                    <span
                      key={flag}
                      className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-slate-700"
                    >
                      {flag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <DataGapsPanel
              dataGaps={data.assessment.dataGaps}
              warnings={data.assessment.warnings}
            />

            {!isScored ? (
              <div className="rounded-lg border border-slate-300 bg-slate-100 p-4 text-xs text-slate-800">
                <div className="font-semibold">
                  Not assessed — insufficient data
                </div>
                <p className="mt-1">
                  Not enough data to assess {data.borrower.borrowerId} as of{" "}
                  {data.borrower.asOfDate}. Score, alert, explanation, and
                  simulation are withheld until activity data is ingested.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <AlertCard alert={data.assessment.alert} />
                <RecommendationList
                  recommendations={data.assessment.recommendations}
                />
              </div>
            )}

            {!isScored && (
              <RecommendationList
                recommendations={data.assessment.recommendations}
              />
            )}

            {trend && (
              <div className="grid gap-4 lg:grid-cols-2">
                <RiskTrendChart trend={trend} />
                <IndicatorContributionChart points={trend.points} />
              </div>
            )}

            <DpdSparkline dpdSeries={dpdSeries} />

            <ScoreBreakdownTable indicators={data.assessment.indicators} />

            {isScored && (
              <>
                <ExplanationPanel
                  explanation={explanation}
                  isLoading={expLoading}
                  error={expError}
                  onRegenerate={() => void refetchExp(true)}
                />
                <SimulationPanel borrowerId={data.borrower.borrowerId} />
              </>
            )}

            <AnalystQueryBox contextBorrowerId={data.borrower.borrowerId} />
          </>
        ) : null}
      </main>
    </div>
  );
}
