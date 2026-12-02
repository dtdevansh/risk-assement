"use client";

import { useState } from "react";
import type { Fact } from "@/types/ai";

export function CitationChip({
  factId,
  fact,
}: {
  factId: string;
  fact?: Fact;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-block align-baseline">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="mx-0.5 rounded bg-slate-200 px-1 py-0.2 font-mono text-[10px] font-semibold text-slate-700 hover:bg-slate-300"
      >
        [{factId}]
      </button>
      {open && (
        <span className="absolute left-0 top-5 z-20 w-64 rounded-md border border-slate-300 bg-white p-2 text-[11px] text-slate-800 shadow-lg">
          {fact ? (
            <>
              <span className="block font-semibold text-slate-900">
                {fact.id}: {fact.label}
              </span>
              <span className="mt-0.5 block font-mono text-slate-700">
                {Array.isArray(fact.value)
                  ? `[${fact.value.join(", ")}]`
                  : String(fact.value)}
              </span>
            </>
          ) : (
            <span>Fact {factId}</span>
          )}
        </span>
      )}
    </span>
  );
}
