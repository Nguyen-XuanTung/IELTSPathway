import { LEVELS, type Level, type UnitSummary } from "@shared/schemas/learn";
import type { Progress } from "@/lib/progress";
import { THEMES } from "./themes";

/** Thứ tự học trong một mức: đi vòng qua các chủ đề để hôm nay không giống hôm qua. */
export function pathOf(units: UnitSummary[], level: Level): UnitSummary[] {
  const byTheme = THEMES.map((t) => units.filter((u) => u.theme === t.id && u.level === level));
  const out: UnitSummary[] = [];
  for (let i = 0; i < Math.max(0, ...byTheme.map((l) => l.length)); i++) for (const l of byTheme) if (l[i]) out.push(l[i]!);
  return out;
}

export function nextUnit(units: UnitSummary[], done: Map<string, Progress>, level: Level): { unit: UnitSummary | undefined; resuming?: Progress } {
  const open = units
    .map((unit) => ({ unit, p: done.get(`unit/${unit.id}`) }))
    .filter((x): x is { unit: UnitSummary; p: Progress } => x.p?.status === "open")
    .sort((a, b) => b.p.at.localeCompare(a.p.at))[0];
  if (open) return { unit: open.unit, resuming: open.p };
  const from = LEVELS.indexOf(level);
  const order = [...LEVELS.slice(from), ...LEVELS.slice(0, from).reverse()];
  const path = order.flatMap((l) => pathOf(units, l));
  return { unit: path.find((u) => !done.has(`unit/${u.id}`)) ?? path[0] };
}
