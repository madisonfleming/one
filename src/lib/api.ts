const API_ORIGIN = "http://127.0.0.1:8000";
const API_BASE_URL = `${API_ORIGIN}/api`;

export type User = {
  id: number;
  email: string;
  full_name: string;
  created_at: string;
};

export type Category = {
  id: number;
  name: string;
  created_at: string;
};

export type Transaction = {
  id: number;
  user_id: number | null;
  category_id: number | null;
  amount: string;
  currency: string;
  description: string;
  posted_at: string;
  created_at: string;
};

export type MonthlyTotal = {
  month: string;
  income: string;
  expense: string;
  net: string;
};

export type MonthlySummary = {
  latest_month: {
    income: string;
    expense: string;
    net: string;
    savings_rate: string;
  };
  monthly: Array<{
    month: string;
    income: string;
    expense: string;
    net: string;
    savings_rate: string;
  }>;
  top_merchants: Array<{
    merchant: string;
    total_spend: string;
  }>;
};

export type SpendingTrend = {
  month: string;
  income: string;
  expense: string;
  net: string;
  rolling_expense_3m: string;
  rolling_income_3m: string;
  savings_rate: string;
};

export type CategoryBreakdown = {
  category: string;
  total_spend: string;
  share_percent: string;
};

export type AnomalyReport = {
  outliers: Array<{
    transaction_id: number;
    merchant: string;
    description: string;
    amount: string;
    posted_at: string;
    z_score: string;
  }>;
  recurring_expenses: Array<{
    merchant: string;
    typical_amount: string;
    months_observed: number;
  }>;
};

type TransactionFilters = {
  userId?: number;
  categoryId?: number;
  kind?: "income" | "expense" | "all";
  startDate?: string;
  endDate?: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

async function requestForm<T>(path: string, formData: FormData): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

async function requestAnalytics<T>(path: string): Promise<T> {
  const response = await fetch(`${API_ORIGIN}${path}`);
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function listUsers(): Promise<User[]> {
  return request<User[]>("/users");
}

export async function listCategories(): Promise<Category[]> {
  return request<Category[]>("/categories");
}

export async function listTransactions(filters: TransactionFilters): Promise<Transaction[]> {
  const params = new URLSearchParams();
  if (filters.userId) params.set("user_id", String(filters.userId));
  if (filters.categoryId) params.set("category_id", String(filters.categoryId));
  if (filters.kind && filters.kind !== "all") params.set("kind", filters.kind);
  if (filters.startDate) params.set("start_date", filters.startDate);
  if (filters.endDate) params.set("end_date", filters.endDate);
  params.set("limit", "200");
  return request<Transaction[]>(`/transactions?${params.toString()}`);
}

export async function getMonthlyTotals(userId?: number): Promise<MonthlyTotal[]> {
  const params = new URLSearchParams();
  params.set("months", "6");
  if (userId) params.set("user_id", String(userId));
  return request<MonthlyTotal[]>(`/transactions/monthly-totals?${params.toString()}`);
}

export async function createTransaction(payload: {
  user_id: number;
  category_id: number | null;
  amount: string;
  currency: string;
  description: string;
  posted_at: string;
}): Promise<Transaction> {
  return request<Transaction>("/transactions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTransaction(
  id: number,
  payload: Partial<{
    user_id: number | null;
    category_id: number | null;
    amount: string;
    currency: string;
    description: string;
    posted_at: string;
  }>
): Promise<Transaction> {
  return request<Transaction>(`/transactions/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteTransaction(id: number): Promise<void> {
  await request<void>(`/transactions/${id}`, { method: "DELETE" });
}

export async function getMonthlySummary(userId?: number): Promise<MonthlySummary> {
  const params = new URLSearchParams();
  if (userId) params.set("user_id", String(userId));
  params.set("months", "6");
  return requestAnalytics<MonthlySummary>(`/analytics/monthly-summary?${params.toString()}`);
}

export async function getSpendingTrends(userId?: number): Promise<SpendingTrend[]> {
  const params = new URLSearchParams();
  if (userId) params.set("user_id", String(userId));
  params.set("months", "12");
  return requestAnalytics<SpendingTrend[]>(`/analytics/spending-trends?${params.toString()}`);
}

export async function getCategoryBreakdown(userId?: number): Promise<CategoryBreakdown[]> {
  const params = new URLSearchParams();
  if (userId) params.set("user_id", String(userId));
  return requestAnalytics<CategoryBreakdown[]>(`/analytics/category-breakdown?${params.toString()}`);
}

export async function getAnomalies(userId?: number): Promise<AnomalyReport> {
  const params = new URLSearchParams();
  if (userId) params.set("user_id", String(userId));
  return requestAnalytics<AnomalyReport>(`/analytics/anomalies?${params.toString()}`);
}

export async function importTransactionsCsv(payload: {
  userId: number;
  file: File;
  defaultCurrency?: string;
}): Promise<{ imported: number; skipped: number }> {
  const form = new FormData();
  form.append("file", payload.file);
  form.append("user_id", String(payload.userId));
  form.append("default_currency", payload.defaultCurrency ?? "AUD");
  return requestForm<{ imported: number; skipped: number }>("/transactions/import-csv", form);
}
