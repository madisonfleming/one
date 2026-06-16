import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartContainer } from "./ChartContainer";
import { CHART } from "../../lib/chartTheme";
import { categoryColor } from "../../lib/categoryColors";
import { toMoney } from "../../lib/format";

type CategoryDatum = { name: string; value: number };

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-finance-border bg-finance-card px-3 py-2 text-xs shadow-lg">
      {label ? <p className="mb-1 text-finance-muted">{label}</p> : null}
      <p className="font-semibold text-white">{toMoney(Number(payload[0].value))}</p>
    </div>
  );
}

export function CategoryBarChart({ data, title }: { data: CategoryDatum[]; title: string }) {
  return (
    <ChartContainer title={title}>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="name" tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={categoryColor(entry.name)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export function SpendingDonutChart({
  data,
  totalSpent,
}: {
  data: CategoryDatum[];
  totalSpent: number;
}) {
  return (
    <ChartContainer title="Spending Breakdown">
      <div className="relative">
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={70}
              outerRadius={100}
              paddingAngle={2}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={categoryColor(entry.name)} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-xs text-finance-muted">Total Spent</p>
          <p className="text-lg font-semibold text-white">{toMoney(totalSpent)}</p>
        </div>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-2 text-xs">
        {data.map((row) => (
          <li key={row.name} className="flex items-center gap-2 text-finance-muted">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: categoryColor(row.name) }}
            />
            <span className="truncate">{row.name}</span>
          </li>
        ))}
      </ul>
    </ChartContainer>
  );
}

export function SavingsRateLineChart({
  data,
}: {
  data: Array<{ month: string; rate: number }>;
}) {
  return (
    <ChartContainer title="Monthly Savings Rate">
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="month" tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
          <Tooltip
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-finance-border bg-finance-card px-3 py-2 text-xs">
                  <p className="text-finance-muted">{label}</p>
                  <p className="font-semibold text-teal-400">{Number(payload[0].value).toFixed(1)}%</p>
                </div>
              ) : null
            }
          />
          <Line
            type="monotone"
            dataKey="rate"
            stroke={CHART.teal}
            strokeWidth={2}
            dot={{ r: 4, fill: CHART.teal }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export function AnnualCategoryBarChart({ data }: { data: CategoryDatum[] }) {
  return (
    <ChartContainer title="Annual Spend by Category">
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="name" tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={categoryColor(entry.name)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export function DailySpendingChart({
  data,
  monthLabel,
}: {
  data: Array<{ day: string; amount: number }>;
  monthLabel: string;
}) {
  return (
    <ChartContainer title={`Daily Spending — ${monthLabel}`} contentClassName="min-h-[280px] p-5">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="day" tick={{ fill: CHART.axis, fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
            {data.map((_, i) => (
              <Cell key={i} fill={i % 2 === 0 ? CHART.purple : CHART.pink} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
