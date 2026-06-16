import { toMoney } from "../../lib/format";

type InsightCardProps = {
  title: string;
  monthLabel: string;
  amount: number;
  subtitle: string;
  tone: "positive" | "negative";
};

export function InsightCard({ title, monthLabel, amount, subtitle, tone }: InsightCardProps) {
  const iconBg = tone === "positive" ? "bg-teal-500/20 text-teal-400" : "bg-red-500/20 text-finance-red";

  return (
    <div className="finance-card flex items-center gap-4 p-5">
      <div
        className={[
          "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-bold",
          iconBg,
        ].join(" ")}
      >
        {tone === "positive" ? "↑" : "↓"}
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-finance-muted">{title}</p>
        <p className="mt-1 text-lg font-semibold text-white">
          {monthLabel} — {toMoney(amount)}
        </p>
        <p className="mt-0.5 text-xs text-finance-muted">{subtitle}</p>
      </div>
    </div>
  );
}
