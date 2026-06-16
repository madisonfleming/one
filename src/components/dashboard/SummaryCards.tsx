import { toMoney } from "../../lib/format";

type SummaryCardProps = {
  label: string;
  value: string;
  changePercent?: number;
  variant?: "income" | "spending" | "savings";
};

const badgeStyles = {
  income: "bg-teal-500/15 text-teal-400",
  spending: "bg-pink-500/15 text-pink-400",
  savings: "bg-purple-500/15 text-purple-300",
};

function SummaryCard({ label, value, changePercent, variant = "savings" }: SummaryCardProps) {
  const badge =
    changePercent !== undefined ? (
      <span
        className={[
          "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
          badgeStyles[variant],
        ].join(" ")}
      >
        {changePercent >= 0 ? "+" : ""}
        {changePercent.toFixed(1)}%
      </span>
    ) : null;

  return (
    <div className="finance-card p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-finance-muted">{label}</p>
        {badge}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{value}</p>
    </div>
  );
}

type SummaryCardsProps = {
  income: number;
  spending: number;
  netSavings: number;
  incomeChange?: number;
  spendingChange?: number;
  savingsChange?: number;
};

export function SummaryCards({
  income,
  spending,
  netSavings,
  incomeChange,
  spendingChange,
  savingsChange,
}: SummaryCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SummaryCard
        label="Total Income"
        value={toMoney(income)}
        changePercent={incomeChange}
        variant="income"
      />
      <SummaryCard
        label="Total Spending"
        value={toMoney(Math.abs(spending))}
        changePercent={spendingChange}
        variant="spending"
      />
      <SummaryCard
        label="Net Savings"
        value={toMoney(netSavings)}
        changePercent={savingsChange}
        variant="savings"
      />
    </div>
  );
}
