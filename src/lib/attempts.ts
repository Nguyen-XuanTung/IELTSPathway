import { useEffect, useRef, useState } from "react";
import { remove, useList, useRecord, write } from "./store";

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
