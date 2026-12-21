import { useCallback } from "react";
import type { Level } from "@shared/schemas/learn";
import { read, useRecord, write } from "./store";

export interface Prefs {
  level: Level;
  theme: "auto" | "light" | "dark";
  accent: "us" | "uk";
  rate: number;
  showVi: boolean;
  textSize: "m" | "l";
}

export const DEFAULT_PREFS: Prefs = {
  level: "A2", theme: "auto", accent: "us", rate: 1, showVi: false, textSize: "m",
};

export const getPrefs = (): Prefs => ({ ...DEFAULT_PREFS, ...(read<Partial<Prefs>>("pref", "main") ?? {}) });

export function usePrefs(): [Prefs, (p: Partial<Prefs>) => void] {
  const [value] = useRecord<Partial<Prefs>>("pref", "main");
  const set = useCallback((p: Partial<Prefs>) => {
    write("pref", "main", { ...getPrefs(), ...p });
    if (p.theme || p.textSize) applyAppearance();
  }, []);
  return [{ ...DEFAULT_PREFS, ...(value ?? {}) }, set];
}

export function applyAppearance(): void {
  const { theme, textSize } = getPrefs();
  const dark = theme === "dark" || (theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.text = textSize;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0f1723" : "#f4f6f9");
  try {
    // index.html đọc khóa này trước khi vẽ để không nháy màu.
    localStorage.setItem("ieltspathway-theme", theme);
  } catch {
    // Không lưu được thì chỉ mất phần chống nháy màu.
  }
}

export const LEVEL_LABEL: Record<Level, { name: string; hint: string }> = {
  A2: { name: "Cơ bản", hint: "Câu ngắn, chuyện hằng ngày" },
  B1: { name: "Trung cấp", hint: "Kể chuyện, giải thích, xử lý tình huống" },
  B2: { name: "Trên trung cấp", hint: "Nêu quan điểm, hiểu bài nói dài hơn" },
  C1: { name: "Nâng cao", hint: "Văn bản học thuật, ý trừu tượng" },
};
