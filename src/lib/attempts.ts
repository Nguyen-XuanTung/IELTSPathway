import { useEffect, useRef, useState } from "react";
import type { QuestionGroup } from "@shared/schemas/practice";
import { markAnswer } from "@shared/domain/practice";
import { QTYPES } from "@shared/domain/qtypes";
import { patch, read, remove, useList, useRecord, write } from "./store";

export interface Attempt {
  skill: "reading" | "listening" | "writing" | "speaking";
  ref: string;
  title: string;
  to: string;
  mode: "practice" | "test";
  right?: number;
  answered?: number;
  total?: number;
  band?: number | null;
  secs: number;
  at: string;
  /** Dạng câu làm sai, để biết nên luyện gì tiếp. */
  wrong?: Record<string, number>;
  seen?: Record<string, number>;
  text?: string;
}

export const saveAttempt = (a: Omit<Attempt, "at">): void => {
  const at = new Date().toISOString();
  write<Attempt>("attempt", `${a.ref}/${at}`, { ...a, at });
};
export const useAttempts = (ref?: string): { id: string; value: Attempt }[] =>
  useList<Attempt>("attempt").filter((a) => !ref || a.value.ref === ref).sort((a, b) => b.value.at.localeCompare(a.value.at));
export const dropAttempt = (id: string): void => remove("attempt", id);

/** Một câu đã làm sai. Làm lại đúng thì tự biến mất khỏi Sổ lỗi. `practice` là bài tập ngắn ở Ngữ pháp và Từ vựng. */
export interface Miss {
  skill: "reading" | "listening" | "practice";
  type: string;
  prompt: string;
  given: string;
  answer: string;
  why: string;
  title: string;
  to: string;
  reason?: string;
  at: string;
}

export function saveMisses(m: Pick<Miss, "skill" | "title" | "to">, groups: QuestionGroup[], answers: Record<string, string>, reasons: Record<string, string> = {}): void {
  const at = new Date().toISOString();
  for (const g of groups)
    for (const q of g.qs) {
      const mark = markAnswer(g, q, answers[q.id]);
      if (mark === "blank") continue;
      if (mark === "right") {
        if (read("miss", q.id)) remove("miss", q.id);
        continue;
      }
      const name = (k: string) => {
        const t = (q.options ?? g.options)?.find((o) => o.k === k)?.t;
        return t ? `${k}. ${t}` : k;
      };
      const text = QTYPES[g.type].kind === "text";
      write<Miss>("miss", q.id, { ...m, type: g.type, prompt: q.prompt, given: text ? answers[q.id]! : name(answers[q.id]!), answer: text ? q.accepted[0]! : name(q.accepted[0]!), why: q.why, at, ...(reasons[q.id] ? { reason: reasons[q.id]! } : {}) });
    }
}
/** Bài tập ngắn chấm từng câu: câu sai vào sổ ngay lúc trả lời, làm lại đúng thì ra. */
export function saveShortMiss(id: string, right: boolean, m: Omit<Miss, "skill" | "at">): void {
  if (!right) write<Miss>("miss", id, { ...m, skill: "practice", at: new Date().toISOString() });
  else if (read("miss", id)) remove("miss", id);
}
export const setMissReason = (id: string, reason: string): void => {
  if (read("miss", id)) patch<Miss>("miss", id, { reason });
};

export interface WorkState {
  answers: Record<string, string>;
  checked: number[];
  submitted?: boolean;
  secs: number;
  reasons?: Record<string, string>;
  part?: number;
}
const EMPTY: WorkState = { answers: {}, checked: [], secs: 0 };

/** Bài đang làm dở: tự lưu từng câu trả lời và thời gian đã dùng. */
export function useWork(id: string): [WorkState, (p: Partial<WorkState>) => void, () => void] {
  const [saved, set] = useRecord<WorkState>("draft", `work/${id}`);
  const state = saved ?? EMPTY;
  const latest = useRef(state);
  latest.current = state;
  return [
    state,
    (p) => {
      latest.current = { ...latest.current, ...p };
      set(latest.current);
    },
    () => {
      latest.current = EMPTY;
      set(EMPTY);
    },
  ];
}

/** Đồng hồ ghi lại mỗi 5 giây. Khi luyện thì dừng lúc rời tab, khi thi thử (strict) thì vẫn chạy như trong phòng thi. */
export function useClock(running: boolean, start: number, onSave: (secs: number) => void, strict = false): number {
  const [secs, setSecs] = useState(start);
  const save = useRef(onSave);
  save.current = onSave;
  const now = useRef(start);
  useEffect(() => {
    now.current = start;
    setSecs(start);
    // Chỉ lấy mốc ban đầu khi bắt đầu hoặc làm lại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    let ticks = 0;
    const t = window.setInterval(() => {
      const at = Date.now();
      if (strict || document.visibilityState === "visible") now.current += (at - last) / 1000;
      last = at;
      setSecs(Math.floor(now.current));
      if (++ticks % 5 === 0) save.current(Math.floor(now.current));
    }, 1000);
    return () => {
      clearInterval(t);
      save.current(Math.floor(now.current));
    };
  }, [running, strict]);
  return secs;
}
export const hms = (s: number): string => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;
