"use client";

import { useState } from "react";

export function TemporaryPasswordDialog({
  email,
  temporaryPassword,
  onClose,
}: {
  email: string;
  temporaryPassword: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 text-xs shadow-xl">
        <h3 className="text-base font-semibold text-slate-900">
          Temporary Password Created
        </h3>
        <p className="mt-1 text-slate-600">
          Share this password securely with <strong>{email}</strong>. It is
          shown only once and cannot be retrieved later. The user will be forced
          to change it on first sign-in.
        </p>

        <div className="mt-4 flex items-center justify-between gap-2 rounded border border-slate-300 bg-slate-50 p-3 font-mono text-sm font-semibold text-slate-900">
          <span>{temporaryPassword}</span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="rounded border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-slate-900 px-4 py-1.5 font-medium text-white hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
