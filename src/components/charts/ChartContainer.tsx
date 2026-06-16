import type { ReactNode } from "react";

type ChartContainerProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function ChartContainer({
  title,
  description,
  action,
  children,
  className = "",
  contentClassName = "min-h-[240px] p-5",
}: ChartContainerProps) {
  return (
    <section className={["finance-card flex flex-col overflow-hidden", className].join(" ")}>
      <header className="flex items-start justify-between gap-3 border-b border-finance-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-white sm:text-base">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-finance-muted">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className={contentClassName}>{children}</div>
    </section>
  );
}
