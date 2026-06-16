const PALETTE = [
  "#8B5CF6",
  "#14B8A6",
  "#3B82F6",
  "#EC4899",
  "#A78BFA",
  "#F59E0B",
  "#06B6D4",
  "#F43F5E",
];

export function categoryColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}
