"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import type { IngestionResult } from "@/types/borrower";

export function IngestForm({
  onIngest,
}: {
  onIngest: (records: unknown[]) => Promise<IngestionResult>;
}) {
  const [jsonText, setJsonText] = useState("");
  const [result, setResult] = useState<IngestionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonText(text);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const parsed = JSON.parse(jsonText) as unknown;
      const records = Array.isArray(parsed)
        ? parsed
        : typeof parsed === "object" &&
            parsed !== null &&
            "records" in parsed &&
            Array.isArray((parsed as { records?: unknown }).records)
          ? (parsed as { records: unknown[] }).records
          : [parsed];

      const res = await onIngest(records);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ingest JSON");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Ingest Borrower Activity (JSON)
        </h2>
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleFile(e)}
          className="text-xs text-slate-600"
        />
      </div>

      <textarea
        rows={6}
        required
        value={jsonText}
        onChange={(e) => setJsonText(e.target.value)}
        placeholder='Paste JSON array of ActivityPayload objects (or { "records": [...] })'
        className="w-full rounded border border-slate-300 p-2.5 font-mono text-[11px] text-slate-900"
      />

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-2 text-red-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || !jsonText.trim()}
        className="rounded bg-slate-900 px-4 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {submitting ? "Ingesting..." : "Ingest activity records"}
      </button>

      {result && (
        <div className="space-y-2 rounded border border-slate-200 bg-slate-50 p-3">
          <div>
            Ingested:{" "}
            <strong className="text-emerald-700">
              {result.ingested.length}
            </strong>{" "}
            ({result.ingested.join(", ") || "none"}) · Rejected:{" "}
            <strong className="text-red-700">{result.rejected.length}</strong>{" "}
            · Warnings: <strong>{result.warnings.length}</strong>
          </div>
          {result.rejected.length > 0 && (
            <ul className="list-disc space-y-1 pl-4 text-red-700">
              {result.rejected.map((r) => (
                <li key={r.index}>
                  Record[{r.index}] {r.borrowerId ? `(${r.borrowerId})` : ""}:{" "}
                  {r.errors.map((e) => `${e.path}: ${e.message}`).join("; ")}
                </li>
              ))}
            </ul>
          )}
          {result.warnings.length > 0 && (
            <ul className="list-disc space-y-1 pl-4 text-amber-800">
              {result.warnings.map((w, i) => (
                <li key={i}>
                  {w.borrowerId}: {w.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
