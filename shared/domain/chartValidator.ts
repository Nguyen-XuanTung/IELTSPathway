import type { Task1VisualSpec, WritingTask1Item } from "../schemas/content.js";

export interface ValidationIssue {
  itemId: string;
  field: string;
  message: string;
}

function validateNumericSeries(
  itemId: string,
  categoriesCount: number,
  series: { name: string; values: number[] }[],
  unit: string,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!unit.trim()) {
    issues.push({ itemId, field: "visualSpec.unit", message: "Unit must not be empty." });
  }
  for (const s of series) {
    if (s.values.length !== categoriesCount) {
      issues.push({
        itemId,
        field: `visualSpec.series.${s.name}`,
        message: `Series '${s.name}' has ${s.values.length} values, expected ${categoriesCount}.`,
      });
    }
    for (const v of s.values) {
      if (!Number.isFinite(v) || v < 0) {
        issues.push({
          itemId,
          field: `visualSpec.series.${s.name}`,
          message: `Series '${s.name}' contains invalid negative or non-finite value ${v}.`,
        });
      }
    }
  }
  return issues;
}

export function validateVisualSpec(itemId: string, spec: Task1VisualSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  switch (spec.kind) {
    case "line": {
      issues.push(...validateNumericSeries(itemId, spec.xCategories.length, spec.series, spec.unit));
      break;
    }
    case "bar": {
      issues.push(...validateNumericSeries(itemId, spec.categories.length, spec.series, spec.unit));
      break;
    }
    case "pie": {
      for (const panel of spec.panels) {
        const sum = panel.slices.reduce((acc, s) => acc + s.value, 0);
        if (spec.unit === "%" && Math.abs(sum - 100) > 0.5) {
          issues.push({
            itemId,
            field: `visualSpec.panels.${panel.label}`,
            message: `Pie panel '${panel.label}' slices sum to ${sum.toFixed(2)}, expected 100%.`,
          });
        }
      }
      break;
    }
    case "table": {
      for (const row of spec.rows) {
        if (row.cells.length !== spec.columns.length) {
          issues.push({
            itemId,
            field: `visualSpec.rows.${row.label}`,
            message: `Table row '${row.label}' has ${row.cells.length} cells, expected ${spec.columns.length}.`,
          });
        }
      }
      break;
    }
    case "mixed": {
      issues.push(...validateVisualSpec(itemId, spec.primary));
      issues.push(...validateVisualSpec(itemId, spec.secondary));
      break;
    }
    case "map": {
      if (spec.beforeNodes.length < 3 || spec.afterNodes.length < 3) {
        issues.push({
          itemId,
          field: "visualSpec.map",
          message: "Map spec must include at least 3 nodes for before and after panels.",
        });
      }
      break;
    }
    case "process": {
      const ids = new Set(spec.steps.map((s) => s.id));
      for (const edge of spec.edges) {
        if (!ids.has(edge.from) || !ids.has(edge.to)) {
          issues.push({
            itemId,
            field: "visualSpec.edges",
            message: `Process edge references unknown step id (${edge.from} -> ${edge.to}).`,
          });
        }
      }
      break;
    }
  }

  return issues;
}

function collectSpecNumbers(spec: Task1VisualSpec): number[] {
  const nums: number[] = [];
  if (spec.kind === "line" || spec.kind === "bar") {
    for (const s of spec.series) nums.push(...s.values);
  } else if (spec.kind === "pie") {
    for (const p of spec.panels) {
      for (const sl of p.slices) nums.push(sl.value);
    }
  } else if (spec.kind === "table") {
    for (const r of spec.rows) {
      for (const c of r.cells) {
        if (typeof c === "number") nums.push(c);
      }
    }
  } else if (spec.kind === "mixed") {
    nums.push(...collectSpecNumbers(spec.primary), ...collectSpecNumbers(spec.secondary));
  }
  return nums;
}

export function validateWritingTask1Item(item: WritingTask1Item): ValidationIssue[] {
  const issues = validateVisualSpec(item.id, item.visualSpec);

  if (item.chartType !== item.visualSpec.kind) {
    issues.push({
      itemId: item.id,
      field: "chartType",
      message: `chartType '${item.chartType}' does not match visualSpec.kind '${item.visualSpec.kind}'.`,
    });
  }

  // For numeric charts, verify at least two data numbers from visualSpec appear in the model essay
  const specNums = collectSpecNumbers(item.visualSpec);
  if (specNums.length > 0) {
    const modelNums = new Set(
      (item.modelBand75En.match(/\b\d+(?:\.\d+)?\b/g) ?? []).map((n) => Number(n)),
    );
    const matched = specNums.filter((n) => modelNums.has(n));
    if (matched.length === 0) {
      issues.push({
        itemId: item.id,
        field: "modelBand75En",
        message: "Model essay cites zero exact figures from visualSpec.",
      });
    }
  }

  return issues;
}
