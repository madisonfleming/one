import { FormEvent, useMemo, useState } from "react";
import type { Category, Transaction } from "../../lib/api";
import { CategoryPill } from "./CategoryPill";
import { formatShortDate, merchantFromDescription, toSignedMoney } from "../../lib/format";

export type SortKey = "date" | "amount" | "category";
export type SortDir = "asc" | "desc";

type TransactionListProps = {
  transactions: Transaction[];
  categories: Category[];
  categoriesById: Map<number, string>;
  onUpdate: (
    tx: Transaction,
    patch: {
      description: string;
      amount: string;
      category_id: number | null;
      posted_at: string;
    }
  ) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onCreate: (payload: {
    description: string;
    amount: string;
    category_id: number | null;
    posted_at: string;
    kind: "income" | "expense";
  }) => Promise<void>;
};

export function TransactionList({
  transactions,
  categories,
  categoriesById,
  onUpdate,
  onDelete,
  onCreate,
}: TransactionListProps) {
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [menuId, setMenuId] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<number | "none">("none");
  const [editDate, setEditDate] = useState("");

  const [newDescription, setNewDescription] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newCategoryId, setNewCategoryId] = useState<number | "none">("none");
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newKind, setNewKind] = useState<"income" | "expense">("expense");

  const sorted = useMemo(() => {
    const rows = [...transactions];
    rows.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "date") {
        cmp = new Date(a.posted_at).getTime() - new Date(b.posted_at).getTime();
      } else if (sortKey === "amount") {
        cmp = Number(a.amount) - Number(b.amount);
      } else {
        const ca = a.category_id ? categoriesById.get(a.category_id) ?? "" : "";
        const cb = b.category_id ? categoriesById.get(b.category_id) ?? "" : "";
        cmp = ca.localeCompare(cb);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return rows;
  }, [transactions, sortKey, sortDir, categoriesById]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  function beginEdit(tx: Transaction) {
    setEditingId(tx.id);
    setMenuId(null);
    setEditDescription(tx.description);
    setEditAmount(Math.abs(Number(tx.amount)).toFixed(2));
    setEditCategoryId(tx.category_id ?? "none");
    setEditDate(new Date(tx.posted_at).toISOString().slice(0, 10));
  }

  async function saveEdit(tx: Transaction) {
    const signed =
      Number(tx.amount) < 0 ? -Math.abs(Number(editAmount)) : Math.abs(Number(editAmount));
    await onUpdate(tx, {
      description: editDescription,
      amount: signed.toFixed(2),
      category_id: editCategoryId === "none" ? null : editCategoryId,
      posted_at: `${editDate}T10:00:00Z`,
    });
    setEditingId(null);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    await onCreate({
      description: newDescription,
      amount: newAmount,
      category_id: newCategoryId === "none" ? null : newCategoryId,
      posted_at: `${newDate}T10:00:00Z`,
      kind: newKind,
    });
    setNewDescription("");
    setNewAmount("");
    setNewCategoryId("none");
    setShowAdd(false);
  }

  return (
    <div className="finance-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-finance-border px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-white">All Transactions</h2>
          <p className="text-xs text-finance-muted">{sorted.length} records</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleSort("date")}
            className="rounded-lg border border-finance-border px-2 py-1 text-xs text-finance-muted hover:text-white"
          >
            Date {sortKey === "date" ? (sortDir === "asc" ? "↑" : "↓") : ""}
          </button>
          <button
            type="button"
            onClick={() => toggleSort("amount")}
            className="rounded-lg border border-finance-border px-2 py-1 text-xs text-finance-muted hover:text-white"
          >
            Amount {sortKey === "amount" ? (sortDir === "asc" ? "↑" : "↓") : ""}
          </button>
          <button
            type="button"
            onClick={() => toggleSort("category")}
            className="rounded-lg border border-finance-border px-2 py-1 text-xs text-finance-muted hover:text-white"
          >
            Category {sortKey === "category" ? (sortDir === "asc" ? "↑" : "↓") : ""}
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="rounded-lg bg-finance-purple px-3 py-1.5 text-xs font-semibold text-white"
          >
            + Add
          </button>
        </div>
      </div>

      {showAdd ? (
        <form onSubmit={handleCreate} className="grid gap-3 border-b border-finance-border p-5 sm:grid-cols-2">
          <input
            className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white"
            placeholder="Description"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            required
          />
          <input
            type="number"
            min="0.01"
            step="0.01"
            className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white"
            placeholder="Amount"
            value={newAmount}
            onChange={(e) => setNewAmount(e.target.value)}
            required
          />
          <select
            className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white"
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as "income" | "expense")}
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <input
            type="date"
            className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            required
          />
          <select
            className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white sm:col-span-2"
            value={newCategoryId}
            onChange={(e) =>
              setNewCategoryId(e.target.value === "none" ? "none" : Number(e.target.value))
            }
          >
            <option value="none">Uncategorised</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-finance-teal px-4 py-2 text-sm font-semibold text-white sm:col-span-2"
          >
            Save transaction
          </button>
        </form>
      ) : null}

      <ul className="divide-y divide-finance-border">
        {sorted.map((tx) => {
          const amount = Number(tx.amount);
          const isEditing = editingId === tx.id;
          const categoryName = tx.category_id ? categoriesById.get(tx.category_id) : undefined;

          if (isEditing) {
            return (
              <li key={tx.id} className="grid gap-2 p-4 sm:grid-cols-2">
                <input
                  className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                />
                <input
                  type="date"
                  className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
                <select
                  className="rounded-lg border border-finance-border bg-finance-surface px-3 py-2 text-sm text-white"
                  value={editCategoryId}
                  onChange={(e) =>
                    setEditCategoryId(e.target.value === "none" ? "none" : Number(e.target.value))
                  }
                >
                  <option value="none">Uncategorised</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => void saveEdit(tx)}
                    className="rounded-lg bg-finance-purple px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="rounded-lg border border-finance-border px-3 py-1.5 text-xs text-finance-muted"
                  >
                    Cancel
                  </button>
                </div>
              </li>
            );
          }

          return (
            <li
              key={tx.id}
              className="relative flex items-center gap-4 px-5 py-4 transition hover:bg-finance-surface/60"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-finance-surface text-sm font-semibold text-finance-purple">
                {merchantFromDescription(tx.description).charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">
                  {merchantFromDescription(tx.description)}
                </p>
                <p className="text-xs text-finance-muted">{formatShortDate(tx.posted_at)}</p>
              </div>
              <div className="hidden sm:block">
                {categoryName ? (
                  <CategoryPill name={categoryName} />
                ) : (
                  <span className="text-xs text-finance-muted">Uncategorised</span>
                )}
              </div>
              <p
                className={[
                  "shrink-0 text-sm font-semibold tabular-nums",
                  amount >= 0 ? "text-finance-teal" : "text-finance-red",
                ].join(" ")}
              >
                {toSignedMoney(amount)}
              </p>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-finance-muted hover:bg-finance-border hover:text-white"
                onClick={() => setMenuId(menuId === tx.id ? null : tx.id)}
                aria-label="Actions"
              >
                ⋯
              </button>
              {menuId === tx.id ? (
                <div className="absolute right-5 top-12 z-10 rounded-lg border border-finance-border bg-finance-card py-1 shadow-lg">
                  <button
                    type="button"
                    className="block w-full px-4 py-2 text-left text-xs text-white hover:bg-finance-surface"
                    onClick={() => beginEdit(tx)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="block w-full px-4 py-2 text-left text-xs text-finance-red hover:bg-finance-surface"
                    onClick={() => {
                      setMenuId(null);
                      void onDelete(tx.id);
                    }}
                  >
                    Delete
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {!sorted.length ? (
        <p className="px-5 py-10 text-center text-sm text-finance-muted">No transactions this month.</p>
      ) : null}
    </div>
  );
}
