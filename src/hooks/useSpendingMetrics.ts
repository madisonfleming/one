import { useMemo } from "react";
import type { Category, SpendingTrend, Transaction } from "../lib/api";
import { monthBounds, percentChange } from "../lib/format";

export function groupExpenseByCategory(
  transactions: Transaction[],
  categoriesById: Map<number, string>
) {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    const amount = Number(tx.amount);
    if (amount >= 0) continue;
    const name = tx.category_id
      ? categoriesById.get(tx.category_id) ?? "Uncategorised"
      : "Uncategorised";
    map.set(name, (map.get(name) ?? 0) + Math.abs(amount));
  }
  return [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function dailySpendingSeries(transactions: Transaction[], monthValue: string) {
  const { daysInMonth } = monthBounds(monthValue);
  const totals = Array.from({ length: daysInMonth }, (_, i) => ({
    day: String(i + 1),
    amount: 0,
  }));

  for (const tx of transactions) {
    const amount = Number(tx.amount);
    if (amount >= 0) continue;
    const day = new Date(tx.posted_at).getUTCDate();
    if (day >= 1 && day <= daysInMonth) {
      totals[day - 1].amount += Math.abs(amount);
    }
  }
  return totals;
}

export function monthKpisFromTrends(trends: SpendingTrend[], monthValue: string) {
  const target = `${monthValue}-01`;
  const idx = trends.findIndex((t) => t.month.startsWith(monthValue));
  const current = idx >= 0 ? trends[idx] : null;
  const previous = idx > 0 ? trends[idx - 1] : null;

  const income = current ? Number(current.income) : 0;
  const expense = current ? Number(current.expense) : 0;
  const net = current ? Number(current.net) : 0;

  return {
    income,
    spending: expense,
    netSavings: net,
    incomeChange: previous
      ? percentChange(Number(current?.income ?? 0), Number(previous.income))
      : undefined,
    spendingChange: previous
      ? percentChange(Number(current?.expense ?? 0), Number(previous.expense))
      : undefined,
    savingsChange: previous
      ? percentChange(Number(current?.net ?? 0), Number(previous.net))
      : undefined,
    monthKey: target,
  };
}

export function savingsRateSeries(trends: SpendingTrend[]) {
  return trends.map((t) => ({
    month: new Date(t.month).toLocaleDateString("en-AU", { month: "short" }),
    rate: Number(t.savings_rate),
  }));
}

export function bestAndHighestMonths(trends: SpendingTrend[]) {
  if (!trends.length) return { best: null, highest: null };

  let best = trends[0];
  let highest = trends[0];
  for (const row of trends) {
    if (Number(row.net) > Number(best.net)) best = row;
    if (Number(row.expense) > Number(highest.expense)) highest = row;
  }

  const monthLabel = (iso: string) =>
    new Date(iso).toLocaleDateString("en-AU", { month: "short" });

  const bestIncome = Number(best.income) || 1;
  const highestIncome = Number(highest.income) || 1;

  return {
    best: {
      label: monthLabel(best.month),
      amount: Number(best.net),
      subtitle: `saved ${((Number(best.net) / bestIncome) * 100).toFixed(0)}% of income`,
    },
    highest: {
      label: monthLabel(highest.month),
      amount: Number(highest.expense),
      subtitle: `${((Number(highest.expense) / highestIncome) * 100).toFixed(0)}% of income spent`,
    },
  };
}

export function useCategoriesMap(categories: Category[]) {
  return useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);
}
