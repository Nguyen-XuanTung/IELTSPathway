import { useCallback } from "react";
import { newCard, type CardExample, type ReviewCard } from "@shared/domain/cards";
import { read, remove, useList, useRecord, write } from "./store";

export const slug = (w: string) => w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const wordCardId = (w: string) => `w:${slug(w)}`;

export type CardContent = Omit<ReviewCard, "memory" | "log" | "addedAt">;

/** Lưu để ôn. Thẻ đã có thì chỉ bổ sung câu ví dụ mới, giữ nguyên lịch ôn và lịch sử. */
export function saveCard(id: string, content: CardContent): "added" | "kept" {
  const old = read<ReviewCard>("card", id);
  if (!old) {
    write("card", id, newCard(id, content));
    void navigator.storage?.persist?.();
    return "added";
  }
  const known = new Set(old.examples.map((e) => e.en));
  const fresh = content.examples.filter((e) => !known.has(e.en));
  if (fresh.length) write("card", id, { ...old, examples: [...old.examples, ...fresh].slice(0, 12) });
  return "kept";
}

export function useCard(id: string): { card: ReviewCard | undefined; save: (c: CardContent) => void; drop: () => void } {
  const [card] = useRecord<ReviewCard>("card", id);
  return {
    card,
    save: useCallback((c: CardContent) => void saveCard(id, c), [id]),
    drop: useCallback(() => remove("card", id), [id]),
  };
}

export function useCards(): { id: string; value: ReviewCard }[] {
  return useList<ReviewCard>("card");
}

export const toExample = (l: { en: string; vi: string; t?: [number, number] }, src?: string): CardExample => ({
  en: l.en, vi: l.vi, ...(src && l.t ? { src, t: l.t } : {}),
});
