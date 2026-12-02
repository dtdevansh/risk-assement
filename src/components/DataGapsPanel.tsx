"use client";

export function DataGapsPanel({
  dataGaps,
  warnings,
}: {
  dataGaps: string[];
  warnings: string[];
}) {
  if (dataGaps.length === 0 && warnings.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs">
      <h3 className="font-semibold text-amber-900">
        Data Gaps & Ingestion Warnings
      </h3>
      {dataGaps.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-900">
          {dataGaps.map((g, i) => (
            <li key={i}>{g}</li>
          ))}
        </ul>
      )}
      {warnings.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-800">
          {warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
