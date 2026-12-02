"use client";

import { FormEvent, useState } from "react";
import type { CreatableRole, CreateUserInput } from "@/types/user";

export function CreateUserForm({
  onSubmit,
}: {
  onSubmit: (input: CreateUserInput) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CreatableRole>("BORROWER");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ name, email, role });
      setName("");
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-xs"
    >
      <h2 className="text-sm font-semibold text-slate-900">Create User</h2>
      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-2 text-red-700">
          {error}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="block font-medium text-slate-700">Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as CreatableRole)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="BORROWER">Borrower</option>
            <option value="ANALYST">Analyst</option>
            <option value="MANAGER">Manager</option>
          </select>
        </div>
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="rounded bg-slate-900 px-4 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {submitting ? "Creating..." : "Create user & generate password"}
      </button>
    </form>
  );
}
