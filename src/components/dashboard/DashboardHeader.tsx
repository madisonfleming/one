import { formatMonthLabel } from "../../lib/format";

type DashboardHeaderProps = {
  monthValue: string;
  onMonthChange: (value: string) => void;
  onImport: (file: File) => void;
  importing: boolean;
  importMessage?: string;
};

export function DashboardHeader({
  monthValue,
  onMonthChange,
  onImport,
  importing,
  importMessage,
}: DashboardHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">FinanceIQ</h1>
        <p className="text-sm text-finance-muted">Personal analytics</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative cursor-pointer">
          <span className="inline-flex items-center rounded-xl bg-finance-pink px-4 py-2 text-sm font-semibold text-white transition hover:bg-pink-500">
            {importing ? "Importing..." : "Import"}
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            disabled={importing}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImport(file);
              e.currentTarget.value = "";
            }}
          />
        </label>

        <div className="rounded-xl border border-finance-border bg-finance-card px-3 py-2">
          <input
            type="month"
            value={monthValue}
            onChange={(e) => onMonthChange(e.target.value)}
            className="bg-transparent text-sm font-medium text-white outline-none"
          />
        </div>
      </div>

      {importMessage ? <p className="w-full text-xs text-finance-muted sm:text-right">{importMessage}</p> : null}
      <p className="sr-only">Selected period: {formatMonthLabel(monthValue)}</p>
    </header>
  );
}
