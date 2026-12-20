import type { AudioRef } from "../../shared/schemas/learn.js";
import type { AudioPlan } from "./audio-plan.js";
import type { Write } from "./io.js";

export interface SearchItem {
  t: string;
  s: string;
  k: string;
  to: string;
}
export interface LegacyContext {
  write: Write;
  attach: (plan: AudioPlan) => AudioRef | undefined;
  problems: string[];
  photoOf: (id: string) => object;
}

export function buildLegacy(_ctx: LegacyContext): SearchItem[] {
  return [];
}
