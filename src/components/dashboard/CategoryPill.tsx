import { categoryColor } from "../../lib/categoryColors";

type CategoryPillProps = {
  name: string;
  onClick?: () => void;
};

export function CategoryPill({ name, onClick }: CategoryPillProps) {
  const color = categoryColor(name);
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium transition hover:opacity-80"
      style={{
        backgroundColor: `${color}22`,
        color,
        border: `1px solid ${color}44`,
      }}
    >
      {name}
    </button>
  );
}
