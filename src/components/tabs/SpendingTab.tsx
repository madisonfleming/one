import type { SpendingTrend, Transaction } from "../../lib/api";
import {
  AnnualCategoryBarChart,
  CategoryBarChart,
  DailySpendingChart,
  SavingsRateLineChart,
  SpendingDonutChart,
} from "../charts/SpendingCharts";
import { InsightCard } from "../dashboard/InsightCard";
import { TransactionList } from "../dashboard/TransactionList";
import type { Category } from "../../lib/api";
import {
  bestAndHighestMonths,
  dailySpendingSeries,
  groupExpenseByCategory,
  savingsRateSeries,
} from "../../hooks/useSpendingMetrics";
import { formatMonthLabel } from "../../lib/format";

type SpendingTabProps = {
  monthValue: string;
  monthTransactions: Transaction[];
  yearTransactions: Transaction[];
  spendingTrends: SpendingTrend[];
  categories: Category[];
  categoriesById: Map<number, string>;
  onUpdateTransaction: (
    tx: Transaction,
    patch: {
      description: string;
      amount: string;
      category_id: number | null;
      posted_at: string;
    }
  ) => Promise<void>;
  onDeleteTransaction: (id: number) => Promise<void>;
  onCreateTransaction: (payload: {
    description: string;
    amount: string;
    category_id: number | null;
    posted_at: string;
    kind: "income" | "expense";
  }) => Promise<void>;
};

export function SpendingTab({
  monthValue,
  monthTransactions,
  yearTransactions,
  spendingTrends,
  categories,
  categoriesById,
  onUpdateTransaction,
  onDeleteTransaction,
  onCreateTransaction,
}: SpendingTabProps) {
  const monthCategoryData = groupExpenseByCategory(monthTransactions, categoriesById);
  const annualCategoryData = groupExpenseByCategory(yearTransactions, categoriesById);
  const totalSpent = monthCategoryData.reduce((sum, row) => sum + row.value, 0);
  const dailyData = dailySpendingSeries(monthTransactions, monthValue);
  const savingsRateData = savingsRateSeries(spendingTrends);
  const insights = bestAndHighestMonths(spendingTrends);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <CategoryBarChart data={monthCategoryData} title="Spending by Category" />
        <SpendingDonutChart data={monthCategoryData} totalSpent={totalSpent} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SavingsRateLineChart data={savingsRateData} />
        <AnnualCategoryBarChart data={annualCategoryData} />
      </div>

      {insights.best && insights.highest ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <InsightCard
            title="Best Savings Month"
            monthLabel={insights.best.label}
            amount={insights.best.amount}
            subtitle={insights.best.subtitle}
            tone="positive"
          />
          <InsightCard
            title="Highest Spend Month"
            monthLabel={insights.highest.label}
            amount={insights.highest.amount}
            subtitle={insights.highest.subtitle}
            tone="negative"
          />
        </div>
      ) : null}

      <DailySpendingChart data={dailyData} monthLabel={formatMonthLabel(monthValue)} />

      <TransactionList
        transactions={monthTransactions}
        categories={categories}
        categoriesById={categoriesById}
        onUpdate={onUpdateTransaction}
        onDelete={onDeleteTransaction}
        onCreate={onCreateTransaction}
      />
    </div>
  );
}
