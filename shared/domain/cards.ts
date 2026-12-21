import type { FsrsCardState } from "../schemas/user.js";
import type { Cue } from "../schemas/learn.js";
import { createInitialFsrsCard, scheduleFsrsCard, type FsrsRating } from "./fsrs.js";
import { findTarget } from "./morph.js";

export type TaskKind = "meaning" | "cloze" | "listen" | "recall" | "use";

export interface CardExample {
  en: string;
  vi: string;
  src?: string;
  t?: Cue;
}

export interface CardLog {
  at: string;
  task: TaskKind;
  rating: FsrsRating;
}

/** Thẻ ôn chứa sẵn nội dung, nên ôn được khi mất mạng và không phụ thuộc bài gốc. */
export interface ReviewCard {
  en: string;
  vi: string;
  ipa?: string;
  note?: string;
  examples: CardExample[];
  link?: string;
  /** "sentence": thẻ là cả câu (câu hay, câu từng viết sai). */
  type: "item" | "sentence";
  memory: FsrsCardState;
  log: CardLog[];
  addedAt: string;
}

export function newCard(id: string, content: Omit<ReviewCard, "memory" | "log" | "addedAt">, now = new Date()): ReviewCard {
  return { ...content, memory: createInitialFsrsCard(id, "active", now), log: [], addedAt: now.toISOString() };
}

export function clozeOf(card: ReviewCard): { example: CardExample; range: [number, number] }[] {
  if (card.type === "sentence") return [];
  return card.examples.flatMap((example) => {
    const range = findTarget(example.en, card.en);
    return range ? [{ example, range }] : [];
  });
}

/**
 * Chọn việc cần làm theo mức độ đã nhớ: nhận ra nghĩa, điền vào câu, nghe ra, rồi tự dùng.
 * Trả lời sai lần trước thì lùi về việc dễ hơn.
 */
export function nextTask(card: ReviewCard): TaskKind {
  const last = card.log.at(-1);
  if (card.type === "sentence") return card.examples[0]?.src && card.log.length % 2 === 1 ? "listen" : "recall";
  const cloze = clozeOf(card);
  const hasAudio = cloze.some((c) => c.example.src);
  if (!last) return "meaning";
  if (last.rating === 1) return cloze.length ? "cloze" : "meaning";
  const order: TaskKind[] = [];
  order.push(cloze.length ? "cloze" : "recall");
  if (hasAudio) order.push("listen");
  order.push("recall", "use");
  const good = card.log.filter((l) => l.rating >= 3).length;
  return order[Math.max(0, good - 1) % order.length]!;
}

export function review(card: ReviewCard, task: TaskKind, rating: FsrsRating, now = new Date()): ReviewCard {
  return {
    ...card,
    memory: scheduleFsrsCard(card.memory, rating, now),
    log: [...card.log, { at: now.toISOString(), task, rating }].slice(-40),
  };
}

export const isDue = (card: ReviewCard, now = new Date()): boolean => card.memory.dueAt <= now.toISOString();

/**
 * "Nhớ chắc" chỉ khi có bằng chứng: tự gõ hoặc tự dùng đúng ở ít nhất ba ngày khác nhau
 * và lịch ôn đã giãn từ ba tuần trở lên.
 */
export function isSecure(card: ReviewCard): boolean {
  const days = new Set(card.log.filter((l) => l.task !== "meaning" && l.rating >= 3).map((l) => l.at.slice(0, 10)));
  return days.size >= 3 && card.memory.stability >= 21 && card.log.at(-1)!.rating >= 3;
}
