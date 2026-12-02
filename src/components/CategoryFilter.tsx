"use client";

const CATEGORY_OPTIONS = [
  { value: "", label: "All categories" },
  { value: "Critical", label: "Critical" },
  { value: "High Risk", label: "High Risk" },
  { value: "Watchlist", label: "Watchlist" },
  { value: "Low", label: "Low" },
  { value: "NotAssessed", label: "Not assessed" },
];

export function CategoryFilter({
  category,
  confidence,
  search,
  onCategoryChange,
  onConfidenceChange,
  onSearchChange,
}: {
  category: string;
  confidence: string;
  search: string;
  onCategoryChange: (val: string) => void;
  onConfidenceChange: (val: string) => void;
  onSearchChange: (val: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap gap-1.5">
        {CATEGORY_OPTIONS.map((opt) => (
          <button
            key={opt.value || "all"}
            type="button"
            onClick={() => onCategoryChange(opt.value)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              category === opt.value
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <select
        aria-label="Filter by confidence"
        value={confidence}
        onChange={(e) => onConfidenceChange(e.target.value)}
        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700"
      >
        <option value="">All confidence</option>
        <option value="High">High confidence</option>
        <option value="Medium">Medium confidence</option>
        <option value="Low">Low confidence</option>
      </select>

      <input
        type="search"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search ID, name, or loan..."
        className="ml-auto min-w-[200px] rounded-md border border-slate-300 px-3 py-1 text-xs text-slate-900"
      />
    </div>
  );
}
