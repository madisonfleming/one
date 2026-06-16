import type { ReactNode } from "react";

type ChartContainerProps = {
  title: string;
  description?: string;
  /** Optional toolbar (range picker, export, etc.) */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * Presentational wrapper for any chart library.
 * Pass chart output as `children` (e.g. Recharts, ECharts, or canvas).
 */
export function ChartContainer({
  title,
  description,
  action,
  children,
  className = "",
}: ChartContainerProps) {
  return (
    <section
      className={[
        "flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm",
        className,
      ].join(" ")}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
            {title}
          </h2>
          {description ? (
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              {description}
            </p>
          ) : null}
        </div>
        {action ? (
          <div className="flex shrink-0 items-center gap-2">{action}</div>
        ) : null}
      </header>
      <div className="min-h-[220px] flex-1 p-4 sm:p-5">{children}</div>
    </section>
  );
}
