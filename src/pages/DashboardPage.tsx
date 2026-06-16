import { useCallback, useEffect, useState } from "react";
import { DashboardHeader } from "../components/dashboard/DashboardHeader";
import { SummaryCards } from "../components/dashboard/SummaryCards";
import { TabNav } from "../components/dashboard/TabNav";
import { SpendingTab } from "../components/tabs/SpendingTab";
import {
  monthKpisFromTrends,
  useCategoriesMap,
} from "../hooks/useSpendingMetrics";
import { monthBounds } from "../lib/format";
import {
  Category,
  SpendingTrend,
  Transaction,
  User,
  createTransaction,
  deleteTransaction,
  getSpendingTrends,
  importTransactionsCsv,
  listCategories,
  listTransactions,
  listUsers,
  updateTransaction,
} from "../lib/api";

function currentMonthValue() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function DashboardPage() {
  const [monthValue, setMonthValue] = useState(currentMonthValue);
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [monthTransactions, setMonthTransactions] = useState<Transaction[]>([]);
  const [yearTransactions, setYearTransactions] = useState<Transaction[]>([]);
  const [spendingTrends, setSpendingTrends] = useState<SpendingTrend[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState("");

  const categoriesById = useCategoriesMap(categories);
  const kpis = monthKpisFromTrends(spendingTrends, monthValue);

  const loadData = useCallback(
    async (userId: number, month: string) => {
      const { startIso, endIso, year } = monthBounds(month);
      const yearStart = new Date(Date.UTC(year, 0, 1)).toISOString();
      const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59)).toISOString();

      const [monthRows, yearRows, trends] = await Promise.all([
        listTransactions({ userId, startDate: startIso, endDate: endIso }),
        listTransactions({ userId, startDate: yearStart, endDate: yearEnd }),
        getSpendingTrends(userId),
      ]);

      setMonthTransactions(monthRows);
      setYearTransactions(yearRows);
      setSpendingTrends(trends);
    },
    []
  );

  const refresh = useCallback(async () => {
    if (!selectedUserId) return;
    await loadData(selectedUserId, monthValue);
  }, [selectedUserId, monthValue, loadData]);

  useEffect(() => {
    async function init() {
      setError("");
      try {
        const [userRows, categoryRows] = await Promise.all([listUsers(), listCategories()]);
        setUsers(userRows);
        setCategories(categoryRows);
        setSelectedUserId(userRows[0]?.id ?? null);
      } catch {
        setError("Could not load dashboard. Is the API running on port 8000?");
      }
    }
    void init();
  }, []);

  useEffect(() => {
    if (!selectedUserId) return;
    setLoading(true);
    void loadData(selectedUserId, monthValue)
      .catch(() => setError("Could not load month data."))
      .finally(() => setLoading(false));
  }, [selectedUserId, monthValue, loadData]);

  async function handleImport(file: File) {
    if (!selectedUserId) return;
    setImporting(true);
    setImportMessage("");
    setError("");
    try {
      const result = await importTransactionsCsv({ userId: selectedUserId, file });
      setImportMessage(`Imported ${result.imported}, skipped ${result.skipped}.`);
      await refresh();
    } catch {
      setError("CSV import failed.");
    } finally {
      setImporting(false);
    }
  }

  async function handleCreate(payload: {
    description: string;
    amount: string;
    category_id: number | null;
    posted_at: string;
    kind: "income" | "expense";
  }) {
    if (!selectedUserId) return;
    const parsed = Number(payload.amount);
    const signed = payload.kind === "expense" ? -Math.abs(parsed) : Math.abs(parsed);
    await createTransaction({
      user_id: selectedUserId,
      category_id: payload.category_id,
      amount: signed.toFixed(2),
      currency: "AUD",
      description: payload.description,
      posted_at: payload.posted_at,
    });
    await refresh();
  }

  async function handleUpdate(
    tx: Transaction,
    patch: {
      description: string;
      amount: string;
      category_id: number | null;
      posted_at: string;
    }
  ) {
    await updateTransaction(tx.id, patch);
    await refresh();
  }

  async function handleDelete(id: number) {
    await deleteTransaction(id);
    await refresh();
  }

  return (
    <div className="space-y-6">
      <DashboardHeader
        monthValue={monthValue}
        onMonthChange={setMonthValue}
        onImport={handleImport}
        importing={importing}
        importMessage={importMessage}
      />

      {error ? (
        <div className="rounded-xl border border-finance-red/30 bg-finance-red/10 px-4 py-3 text-sm text-finance-red">
          {error}
        </div>
      ) : null}

      <SummaryCards
        income={kpis.income}
        spending={kpis.spending}
        netSavings={kpis.netSavings}
        incomeChange={kpis.incomeChange}
        spendingChange={kpis.spendingChange}
        savingsChange={kpis.savingsChange}
      />

      <TabNav active="spending" />

      {loading ? (
        <p className="text-sm text-finance-muted">Loading dashboard...</p>
      ) : (
        <SpendingTab
          monthValue={monthValue}
          monthTransactions={monthTransactions}
          yearTransactions={yearTransactions}
          spendingTrends={spendingTrends}
          categories={categories}
          categoriesById={categoriesById}
          onUpdateTransaction={handleUpdate}
          onDeleteTransaction={handleDelete}
          onCreateTransaction={handleCreate}
        />
      )}

      {users.length > 1 ? (
        <div className="text-xs text-finance-muted">
          Viewing data for user: {users.find((u) => u.id === selectedUserId)?.full_name}
        </div>
      ) : null}
    </div>
  );
}
