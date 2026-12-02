"use client";

import { useState } from "react";
import { useSimulation } from "@/hooks/useSimulation";
import { SimulationResult } from "./SimulationResult";
import type { Scenario } from "@/types/simulation";

export function SimulationPanel({ borrowerId }: { borrowerId: string }) {
  const { data, error, isLoading, run } = useSimulation(borrowerId);
  const [scenarios, setScenarios] = useState<Scenario[]>([
    { type: "MISS_NEXT_EMI", count: 1 },
  ]);
  const [evaluateAfterDays, setEvaluateAfterDays] = useState(30);

  const runQuick = (quick: Scenario[]) => {
    setScenarios(quick);
    void run({ scenarios: quick, evaluateAfterDays });
  };

  const addScenario = () => {
    if (scenarios.length >= 3) return;
    setScenarios((prev) => [...prev, { type: "INCOME_CHANGE", pctChange: -20 }]);
  };

  const removeScenario = (idx: number) => {
    setScenarios((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateScenarioType = (idx: number, type: Scenario["type"]) => {
    const next: Scenario =
      type === "MISS_NEXT_EMI"
        ? { type: "MISS_NEXT_EMI", count: 1 }
        : type === "PARTIAL_NEXT_EMI"
          ? { type: "PARTIAL_NEXT_EMI", paidPct: 50 }
          : type === "INCOME_CHANGE"
            ? { type: "INCOME_CHANGE", pctChange: -30 }
            : type === "UTILIZATION_CHANGE"
              ? { type: "UTILIZATION_CHANGE", utilizationPct: 90 }
              : { type: "CLEAR_OVERDUE" };

    setScenarios((prev) => prev.map((s, i) => (i === idx ? next : s)));
  };

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          What-If Scenario Simulation
        </h2>
        <span className="text-xs text-slate-500">
          Hypothetical only — not persisted to borrower status
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isLoading}
          onClick={() => runQuick([{ type: "MISS_NEXT_EMI", count: 1 }])}
          className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
        >
          Miss next EMI
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => runQuick([{ type: "MISS_NEXT_EMI", count: 2 }])}
          className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
        >
          Miss next 2 EMIs
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => runQuick([{ type: "PARTIAL_NEXT_EMI", paidPct: 50 }])}
          className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
        >
          Pay 50% of next EMI
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => runQuick([{ type: "INCOME_CHANGE", pctChange: -30 }])}
          className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
        >
          Income −30%
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => runQuick([{ type: "CLEAR_OVERDUE" }])}
          className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
        >
          Clear overdue
        </button>
      </div>

      <div className="space-y-2 rounded border border-slate-200 bg-slate-50 p-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-700">
            Combined Scenario Builder (max 3)
          </span>
          {scenarios.length < 3 && (
            <button
              type="button"
              onClick={addScenario}
              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-slate-700 hover:bg-slate-100"
            >
              + Add scenario
            </button>
          )}
        </div>

        {scenarios.map((sc, idx) => (
          <div key={idx} className="flex flex-wrap items-center gap-2">
            <select
              value={sc.type}
              onChange={(e) =>
                updateScenarioType(idx, e.target.value as Scenario["type"])
              }
              className="rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="MISS_NEXT_EMI">Miss next EMI(s)</option>
              <option value="PARTIAL_NEXT_EMI">Partial next EMI</option>
              <option value="INCOME_CHANGE">Income change (%)</option>
              <option value="UTILIZATION_CHANGE">Utilization (%)</option>
              <option value="CLEAR_OVERDUE">Clear overdue</option>
            </select>

            {sc.type === "MISS_NEXT_EMI" && (
              <input
                type="number"
                min={1}
                max={3}
                value={sc.count}
                onChange={(e) => {
                  const count = Math.min(3, Math.max(1, Number(e.target.value) || 1));
                  setScenarios((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { type: "MISS_NEXT_EMI", count } : item
                    )
                  );
                }}
                className="w-20 rounded border border-slate-300 bg-white px-2 py-1"
              />
            )}

            {sc.type === "PARTIAL_NEXT_EMI" && (
              <input
                type="number"
                min={1}
                max={99}
                value={sc.paidPct}
                onChange={(e) => {
                  const paidPct = Math.min(
                    99,
                    Math.max(1, Number(e.target.value) || 50)
                  );
                  setScenarios((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { type: "PARTIAL_NEXT_EMI", paidPct } : item
                    )
                  );
                }}
                className="w-20 rounded border border-slate-300 bg-white px-2 py-1"
              />
            )}

            {sc.type === "INCOME_CHANGE" && (
              <input
                type="number"
                min={-100}
                max={100}
                value={sc.pctChange}
                onChange={(e) => {
                  const pctChange = Math.min(
                    100,
                    Math.max(-100, Number(e.target.value) || 0)
                  );
                  setScenarios((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { type: "INCOME_CHANGE", pctChange } : item
                    )
                  );
                }}
                className="w-24 rounded border border-slate-300 bg-white px-2 py-1"
              />
            )}

            {sc.type === "UTILIZATION_CHANGE" && (
              <input
                type="number"
                min={0}
                max={150}
                value={sc.utilizationPct}
                onChange={(e) => {
                  const utilizationPct = Math.min(
                    150,
                    Math.max(0, Number(e.target.value) || 0)
                  );
                  setScenarios((prev) =>
                    prev.map((item, i) =>
                      i === idx
                        ? { type: "UTILIZATION_CHANGE", utilizationPct }
                        : item
                    )
                  );
                }}
                className="w-24 rounded border border-slate-300 bg-white px-2 py-1"
              />
            )}

            {scenarios.length > 1 && (
              <button
                type="button"
                onClick={() => removeScenario(idx)}
                className="text-red-600 hover:underline"
              >
                Remove
              </button>
            )}
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="flex items-center gap-1.5 text-slate-600">
            <span>Evaluate after (days):</span>
            <input
              type="number"
              min={1}
              max={90}
              value={evaluateAfterDays}
              onChange={(e) =>
                setEvaluateAfterDays(
                  Math.min(90, Math.max(1, Number(e.target.value) || 30))
                )
              }
              className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5"
            />
          </label>
          <button
            type="button"
            disabled={isLoading || scenarios.length === 0}
            onClick={() => void run({ scenarios, evaluateAfterDays })}
            className="rounded bg-slate-900 px-3 py-1 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isLoading ? "Simulating..." : "Run simulation"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {data && <SimulationResult result={data} />}
    </div>
  );
}
