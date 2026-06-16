import { FormEvent, useEffect, useMemo, useState } from "react";
import { ChartContainer } from "../components/charts/ChartContainer";
import { MetricCard } from "../components/dashboard/MetricCard";
import {
  AnomalyReport,
  CategoryBreakdown,
  Category,
  MonthlySummary,
  MonthlyTotal,
  SpendingTrend,
  Transaction,
  User,
  createTransaction,
  deleteTransaction,
  getAnomalies,
  getCategoryBreakdown,
  getMonthlyTotals,
  getMonthlySummary,
  getSpendingTrends,
  listCategories,
  listTransactions,
  listUsers,
  importTransactionsCsv,
  updateTransaction,
} from "../lib/api";

type KindFilter = "all" | "income" | "expense";
type ActiveTab = "transactions" | "analytics";

function toMoney(value: number) {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 2,
  }).format(value);
}

function monthLabel(isoDate: string) {
  const d = new Date(isoDate);
  return d.toLocaleDateString("en-AU", { month: "short" });
}

function MonthlyTotalsChart({ rows }: { rows: MonthlyTotal[] }) {
  const maxAbs = Math.max(
    1,
    ...rows.map((r) => Math.max(Math.abs(Number(r.income)), Math.abs(Number(r.expense))))
  );

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const income = Number(row.income);
        const expense = Math.abs(Number(row.expense));
        const net = Number(row.net);
        return (
          <div key={row.month} className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{monthLabel(row.month)}</span>
              <span className={net >= 0 ? "text-emerald-600" : "text-rose-600"}>
                {toMoney(net)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="h-2 overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${(income / maxAbs) * 100}%` }}
                />
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-rose-100">
                <div
                  className="h-full rounded-full bg-rose-500"
                  style={{ width: `${(expense / maxAbs) * 100}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("transactions");
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [monthlyTotals, setMonthlyTotals] = useState<MonthlyTotal[]>([]);
  const [monthlySummary, setMonthlySummary] = useState<MonthlySummary | null>(null);
  const [spendingTrends, setSpendingTrends] = useState<SpendingTrend[]>([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryBreakdown[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyReport>({
    outliers: [],
    recurring_expenses: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | "all">("all");
  const [kind, setKind] = useState<KindFilter>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [formDescription, setFormDescription] = useState("");
  const [formCategoryId, setFormCategoryId] = useState<number | "none">("none");
  const [formAmount, setFormAmount] = useState("");
  const [formKind, setFormKind] = useState<"income" | "expense">("expense");
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [uploadResult, setUploadResult] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<number | "none">("none");
  const [editDate, setEditDate] = useState("");

  const categoriesById = useMemo(() => {
    const map = new Map<number, string>();
    for (const category of categories) map.set(category.id, category.name);
    return map;
  }, [categories]);

  const totals = useMemo(() => {
    const income = transactions
      .map((t) => Number(t.amount))
      .filter((a) => a > 0)
      .reduce((a, b) => a + b, 0);
    const expense = transactions
      .map((t) => Number(t.amount))
      .filter((a) => a < 0)
      .reduce((a, b) => a + b, 0);
    return {
      income,
      expense,
      net: income + expense,
      count: transactions.length,
    };
  }, [transactions]);

  async function loadCoreData() {
    setLoading(true);
    setError("");
    try {
      const [userRows, categoryRows] = await Promise.all([listUsers(), listCategories()]);
      setUsers(userRows);
      setCategories(categoryRows);
      const activeUserId = selectedUserId ?? userRows[0]?.id ?? null;
      setSelectedUserId(activeUserId);
      if (activeUserId) {
        await loadTransactions(activeUserId, selectedCategoryId, kind, startDate, endDate);
        await loadMonthlyTotals(activeUserId);
        await loadAnalytics(activeUserId);
      } else {
        setTransactions([]);
        setMonthlyTotals([]);
      }
    } catch {
      setError("Could not load dashboard data. Is the API running on port 8000?");
    } finally {
      setLoading(false);
    }
  }

  async function loadTransactions(
    userId: number,
    categoryId: number | "all",
    selectedKind: KindFilter,
    fromDate: string,
    toDate: string
  ) {
    const rows = await listTransactions({
      userId,
      categoryId: categoryId === "all" ? undefined : categoryId,
      kind: selectedKind,
      startDate: fromDate ? `${fromDate}T00:00:00Z` : undefined,
      endDate: toDate ? `${toDate}T23:59:59Z` : undefined,
    });
    setTransactions(rows);
  }

  async function loadMonthlyTotals(userId: number) {
    const rows = await getMonthlyTotals(userId);
    setMonthlyTotals(rows);
  }

  async function loadAnalytics(userId: number) {
    const [summary, trends, breakdown, anomalyRows] = await Promise.all([
      getMonthlySummary(userId),
      getSpendingTrends(userId),
      getCategoryBreakdown(userId),
      getAnomalies(userId),
    ]);
    setMonthlySummary(summary);
    setSpendingTrends(trends);
    setCategoryBreakdown(breakdown);
    setAnomalies(anomalyRows);
  }

  async function refreshAll(userId: number) {
    await Promise.all([
      loadTransactions(userId, selectedCategoryId, kind, startDate, endDate),
      loadMonthlyTotals(userId),
      loadAnalytics(userId),
    ]);
  }

  useEffect(() => {
    void loadCoreData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedUserId) return;
    void loadTransactions(selectedUserId, selectedCategoryId, kind, startDate, endDate).catch(() =>
      setError("Could not apply filters.")
    );
    void loadMonthlyTotals(selectedUserId).catch(() => setError("Could not load monthly totals."));
    void loadAnalytics(selectedUserId).catch(() => setError("Could not load analytics."));
  }, [selectedUserId, selectedCategoryId, kind, startDate, endDate]);

  async function onCreateTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedUserId) return;

    const parsed = Number(formAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Amount must be a positive number.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const signedAmount = formKind === "expense" ? -Math.abs(parsed) : Math.abs(parsed);
      await createTransaction({
        user_id: selectedUserId,
        category_id: formCategoryId === "none" ? null : formCategoryId,
        amount: signedAmount.toFixed(2),
        currency: "AUD",
        description: formDescription,
        posted_at: `${formDate}T10:00:00Z`,
      });
      setFormDescription("");
      setFormAmount("");
      setFormCategoryId("none");
      await refreshAll(selectedUserId);
    } catch {
      setError("Could not save transaction. Check required fields and API status.");
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(tx: Transaction) {
    setEditingId(tx.id);
    setEditDescription(tx.description);
    setEditAmount(Math.abs(Number(tx.amount)).toFixed(2));
    setEditCategoryId(tx.category_id ?? "none");
    setEditDate(new Date(tx.posted_at).toISOString().slice(0, 10));
  }

  async function saveEdit(tx: Transaction) {
    if (!selectedUserId) return;
    const parsed = Number(editAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Edit amount must be positive.");
      return;
    }
    const signedAmount = Number(tx.amount) < 0 ? -Math.abs(parsed) : Math.abs(parsed);
    try {
      await updateTransaction(tx.id, {
        description: editDescription,
        amount: signedAmount.toFixed(2),
        category_id: editCategoryId === "none" ? null : editCategoryId,
        posted_at: `${editDate}T10:00:00Z`,
      });
      setEditingId(null);
      await refreshAll(selectedUserId);
    } catch {
      setError("Could not update transaction.");
    }
  }

  async function removeTransaction(txId: number) {
    if (!selectedUserId) return;
    try {
      await deleteTransaction(txId);
      await refreshAll(selectedUserId);
    } catch {
      setError("Could not delete transaction.");
    }
  }

  async function onUploadCsv(file: File) {
    if (!selectedUserId) return;
    setUploadingCsv(true);
    setError("");
    setUploadResult("");
    try {
      const result = await importTransactionsCsv({
        userId: selectedUserId,
        file,
        defaultCurrency: "AUD",
      });
      setUploadResult(`Imported ${result.imported} rows, skipped ${result.skipped}.`);
      await refreshAll(selectedUserId);
    } catch {
      setError("CSV import failed. Ensure columns include date, description and amount.");
    } finally {
      setUploadingCsv(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Personal Finance Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Track spending, income, and monthly trends.
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Income" value={toMoney(totals.income)} trend="up" />
        <MetricCard label="Spending" value={toMoney(totals.expense)} trend="down" />
        <MetricCard
          label="Net"
          value={toMoney(totals.net)}
          trend={totals.net >= 0 ? "up" : "down"}
        />
        <MetricCard label="Transactions" value={String(totals.count)} hint="Filtered result set" />
      </div>

      {monthlySummary ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Savings rate"
            value={`${Number(monthlySummary.latest_month.savings_rate).toFixed(1)}%`}
            trend={Number(monthlySummary.latest_month.savings_rate) >= 0 ? "up" : "down"}
          />
          <MetricCard
            label="3M avg spend"
            value={
              spendingTrends.length
                ? toMoney(Number(spendingTrends[spendingTrends.length - 1].rolling_expense_3m))
                : toMoney(0)
            }
          />
          <MetricCard
            label="3M avg income"
            value={
              spendingTrends.length
                ? toMoney(Number(spendingTrends[spendingTrends.length - 1].rolling_income_3m))
                : toMoney(0)
            }
          />
          <MetricCard label="Recurring expenses" value={String(anomalies.recurring_expenses.length)} />
        </div>
      ) : null}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("transactions")}
          className={[
            "rounded-lg px-3 py-2 text-sm font-medium",
            activeTab === "transactions"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700",
          ].join(" ")}
        >
          Transactions
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("analytics")}
          className={[
            "rounded-lg px-3 py-2 text-sm font-medium",
            activeTab === "analytics"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700",
          ].join(" ")}
        >
          Analytics
        </button>
      </div>

      {activeTab === "transactions" ? (
        <>
          <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-medium text-slate-700">Import bank CSV</label>
              <input
                type="file"
                accept=".csv,text/csv"
                className="text-sm"
                disabled={uploadingCsv || !selectedUserId}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void onUploadCsv(file);
                  e.currentTarget.value = "";
                }}
              />
              <span className="text-xs text-slate-500">
                {uploadingCsv ? "Importing..." : uploadResult || "Upload statement CSV to import rows."}
              </span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
        <ChartContainer title="Add transaction" description="Quickly record spending or income">
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={onCreateTransaction}>
            <input
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="Description"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              required
            />
            <input
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="Amount"
              type="number"
              min="0.01"
              step="0.01"
              value={formAmount}
              onChange={(e) => setFormAmount(e.target.value)}
              required
            />
            <select
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={formKind}
              onChange={(e) => setFormKind(e.target.value as "income" | "expense")}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <input
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              type="date"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
              required
            />
            <select
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
              value={formCategoryId}
              onChange={(e) =>
                setFormCategoryId(e.target.value === "none" ? "none" : Number(e.target.value))
              }
            >
              <option value="none">No category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={saving || !selectedUserId}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
            >
              {saving ? "Saving..." : "Add transaction"}
            </button>
          </form>
        </ChartContainer>

        <ChartContainer title="Monthly totals" description="Income vs spending over last 6 months">
          {monthlyTotals.length > 0 ? (
            <MonthlyTotalsChart rows={monthlyTotals} />
          ) : (
            <p className="text-sm text-slate-500">
              {loading ? "Loading..." : "No monthly data yet."}
            </p>
          )}
        </ChartContainer>
          </div>

          <ChartContainer
            title="Transactions"
            description="Category tagging and filterable transaction list"
            action={
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <select
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700"
                  value={selectedUserId ?? ""}
                  onChange={(e) => setSelectedUserId(Number(e.target.value))}
                >
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.full_name}
                    </option>
                  ))}
                </select>
                <select
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700"
                  value={selectedCategoryId}
                  onChange={(e) =>
                    setSelectedCategoryId(e.target.value === "all" ? "all" : Number(e.target.value))
                  }
                >
                  <option value="all">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <select
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as KindFilter)}
                >
                  <option value="all">All</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
                <input
                  type="date"
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-700"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
                <input
                  type="date"
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-700"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-2 py-2">Date</th>
                    <th className="px-2 py-2">Description</th>
                    <th className="px-2 py-2">Category</th>
                    <th className="px-2 py-2 text-right">Amount</th>
                    <th className="px-2 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => {
                    const amount = Number(tx.amount);
                    const isEditing = editingId === tx.id;
                    return (
                      <tr key={tx.id}>
                        <td className="px-2 py-2 text-slate-500">
                          {isEditing ? (
                            <input
                              type="date"
                              className="rounded border border-slate-200 px-2 py-1 text-xs"
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                            />
                          ) : (
                            new Date(tx.posted_at).toLocaleDateString("en-AU")
                          )}
                        </td>
                        <td className="px-2 py-2 text-slate-800">
                          {isEditing ? (
                            <input
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                            />
                          ) : (
                            tx.description
                          )}
                        </td>
                        <td className="px-2 py-2">
                          {isEditing ? (
                            <select
                              className="rounded border border-slate-200 px-2 py-1 text-xs"
                              value={editCategoryId}
                              onChange={(e) =>
                                setEditCategoryId(
                                  e.target.value === "none" ? "none" : Number(e.target.value)
                                )
                              }
                            >
                              <option value="none">Uncategorised</option>
                              {categories.map((category) => (
                                <option key={category.id} value={category.id}>
                                  {category.name}
                                </option>
                              ))}
                            </select>
                          ) : tx.category_id && categoriesById.get(tx.category_id) ? (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                              {categoriesById.get(tx.category_id)}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Uncategorised</span>
                          )}
                        </td>
                        <td
                          className={[
                            "px-2 py-2 text-right font-medium tabular-nums",
                            amount >= 0 ? "text-emerald-600" : "text-rose-600",
                          ].join(" ")}
                        >
                          {isEditing ? (
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              className="w-24 rounded border border-slate-200 px-2 py-1 text-xs"
                              value={editAmount}
                              onChange={(e) => setEditAmount(e.target.value)}
                            />
                          ) : (
                            toMoney(amount)
                          )}
                        </td>
                        <td className="px-2 py-2 text-right">
                          {isEditing ? (
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                className="rounded bg-slate-900 px-2 py-1 text-xs text-white"
                                onClick={() => void saveEdit(tx)}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                                onClick={() => setEditingId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                                onClick={() => beginEdit(tx)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="rounded border border-rose-300 px-2 py-1 text-xs text-rose-600"
                                onClick={() => void removeTransaction(tx.id)}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!transactions.length && !loading ? (
                <p className="px-2 py-6 text-sm text-slate-500">
                  No transactions for current filters.
                </p>
              ) : null}
            </div>
          </ChartContainer>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
        <ChartContainer title="Category analysis" description="Share of total spending">
          <ul className="space-y-2">
            {categoryBreakdown.slice(0, 8).map((row) => (
              <li key={row.category} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{row.category}</span>
                  <span className="tabular-nums text-slate-600">
                    {toMoney(Number(row.total_spend))} ({Number(row.share_percent).toFixed(1)}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-slate-800"
                    style={{ width: `${Math.min(100, Number(row.share_percent))}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </ChartContainer>
        <ChartContainer title="Spending trends" description="Rolling averages and anomalies">
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-medium uppercase text-slate-500">Top merchants</p>
              <ul className="space-y-1 text-sm">
                {(monthlySummary?.top_merchants ?? []).slice(0, 6).map((m) => (
                  <li key={m.merchant} className="flex items-center justify-between">
                    <span className="text-slate-700">{m.merchant}</span>
                    <span className="tabular-nums text-slate-500">{toMoney(Number(m.total_spend))}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase text-slate-500">Recurring expenses</p>
              <ul className="space-y-1 text-sm">
                {anomalies.recurring_expenses.slice(0, 5).map((r) => (
                  <li key={`${r.merchant}-${r.typical_amount}`} className="flex items-center justify-between">
                    <span className="text-slate-700">{r.merchant}</span>
                    <span className="tabular-nums text-slate-500">
                      {toMoney(Number(r.typical_amount))} x {r.months_observed}m
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase text-slate-500">Large outliers</p>
              <ul className="space-y-1 text-sm">
                {anomalies.outliers.slice(0, 5).map((o) => (
                  <li key={o.transaction_id} className="flex items-center justify-between">
                    <span className="text-slate-700">{o.merchant}</span>
                    <span className="tabular-nums text-rose-600">{toMoney(Number(o.amount))}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </ChartContainer>
        </div>
      )}
    </div>
  );
}
