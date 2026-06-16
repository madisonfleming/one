type TabNavProps = {
  active: "spending";
};

export function TabNav({ active }: TabNavProps) {
  return (
    <nav className="inline-flex rounded-2xl border border-finance-border bg-finance-surface p-1">
      <button
        type="button"
        className={[
          "rounded-xl px-5 py-2 text-sm font-semibold transition",
          active === "spending"
            ? "bg-finance-purple text-white shadow-sm"
            : "text-finance-muted",
        ].join(" ")}
      >
        Spending
      </button>
    </nav>
  );
}
