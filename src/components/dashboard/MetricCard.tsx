type Trend = "up" | "down" | "neutral";

type MetricCardProps = {
  label: string;
  value: string;
  hint?: string;
  trend?: Trend;
  trendLabel?: string;
};

export function MetricCard({
  label,
  value,
  hint,
  trend,
  trendLabel,
}: MetricCardProps) {
  const trendStyles: Record<Trend, string> = {
    up: "text-emerald-600",
    down: "text-rose-600",
    neutral: "text-slate-500",
  };

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
        {value}
      </p>
      {(hint || trendLabel) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          {trend && trendLabel ? (
            <span
              className={[
                "inline-flex items-center gap-1 font-medium",
                trendStyles[trend],
              ].join(" ")}
            >
              {trend === "up" ? "▲" : trend === "down" ? "▼" : "—"}{" "}
              {trendLabel}
            </span>
          ) : null}
          {hint ? (
            <span className="text-slate-500">{hint}</span>
          ) : null}
        </div>
      )}
    </div>
  );
}
