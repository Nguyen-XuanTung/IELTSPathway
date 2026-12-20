import { useCallback } from "react";
import { getPrefs } from "./prefs";
import { patch, read, useList, useRecord, write } from "./store";

/** "done" nghĩa là người học đã bấm xong bài, không có nghĩa là đã thành thạo. */
export interface Progress {
  status: "open" | "done";
  at: string;
  section?: string;
  picks?: Record<string, number>;
}

export interface LastVisit {
  to: string;
  title: string;
  kind: string;
}

export function useProgress(id: string): [Progress | undefined, (p: Partial<Progress>) => void] {
  const [value] = useRecord<Progress>("progress", id);
  const update = useCallback(
    (p: Partial<Progress>) => {
      const old = read<Progress>("progress", id);
      write("progress", id, { status: "open", ...old, ...p, at: new Date().toISOString() } satisfies Progress);
    },
    [id],
  );
  return [value, update];
}

export function useProgressMap(): Map<string, Progress> {
  return new Map(useList<Progress>("progress").map((r) => [r.id, r.value]));
}

export const rememberVisit = (v: LastVisit): void => patch<LastVisit>("pref", "last", v);

/** Số thứ tự của ngày, để gợi ý đổi theo ngày nhưng không nhảy trong cùng một ngày. */
export const dayNumber = (d = new Date()): number => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);

export function pickForToday<T extends { id: string; level: string }>(items: T[], prefix: string, done: Map<string, Progress>): T | undefined {
  const { level } = getPrefs();
  const order = ["A2", "B1", "B2", "C1"];
  const at = order.indexOf(level);
  const fresh = items.filter((i) => done.get(`${prefix}/${i.id}`)?.status !== "done");
  const near = (d: number) => fresh.filter((i) => order.indexOf(i.level) === at + d);
  const pool = [near(0), near(-1), near(1), fresh, items].find((l) => l.length) ?? [];
  return pool[dayNumber() % Math.max(1, pool.length)];
}
