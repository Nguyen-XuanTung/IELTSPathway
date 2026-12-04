import { useEffect, useState } from "react";
import { normalizeLookupCandidates } from "../../shared/domain/beginnerSupport";
import type {
  GlossaryEntry,
  TranslationPackIndex,
  VocabAnnotation,
} from "../../shared/schemas/bilingual";
import { apiGet, apiPost } from "./api";

let indexPromise: Promise<TranslationPackIndex | null> | null = null;
let glossaryPromise: Promise<Record<string, GlossaryEntry> | null> | null = null;
const packPromises = new Map<string, Promise<unknown | null>>();

export function resetTranslationClientCache(): void {
  indexPromise = null;
  glossaryPromise = null;
  packPromises.clear();
}

export async function fetchTranslationIndex(): Promise<TranslationPackIndex | null> {
  if (!indexPromise) {
    indexPromise = apiGet<TranslationPackIndex>("/api/translations/index").catch(() => {
      indexPromise = null;
      return null;
    });
  }
  return indexPromise;
}

export async function fetchGlossary(): Promise<Record<string, GlossaryEntry> | null> {
  if (!glossaryPromise) {
    glossaryPromise = apiGet<Record<string, GlossaryEntry>>("/api/translations/glossary").catch(
      () => {
        glossaryPromise = null;
        return null;
      },
    );
  }
  return glossaryPromise;
}

export async function fetchTranslationPack(relPath: string): Promise<unknown | null> {
  const existing = packPromises.get(relPath);
  if (existing) return existing;
  const parts = relPath.split("/");
  if (parts.length !== 2) return null;
  const [category, file] = parts;
  if (!category || !file) return null;
  const req = apiGet<unknown>(
    `/api/translations/pack/${encodeURIComponent(category)}/${encodeURIComponent(file)}`,
  ).catch(() => {
    packPromises.delete(relPath);
    return null;
  });
  packPromises.set(relPath, req);
  return req;
}

export async function loadItemTranslation<T = Record<string, unknown>>(
  itemId: string,
): Promise<T | null> {
  const index = await fetchTranslationIndex();
  const relPath = index?.items?.[itemId];
  if (!relPath) return null;
  const pack = await fetchTranslationPack(relPath);
  if (!pack) return null;

  if (Array.isArray(pack)) {
    const match = (pack as Array<{ id?: string }>).find((item) => item?.id === itemId);
    return (match as T | undefined) ?? null;
  }

  if (typeof pack === "object") {
    const obj = pack as Record<string, unknown>;
    if (obj.id === itemId) {
      return obj as unknown as T;
    }
    if (Array.isArray(obj.passages)) {
      const pMatch = (obj.passages as Array<{ id?: string }>).find((p) => p?.id === itemId);
      if (pMatch) return pMatch as unknown as T;
    }
    if (
      obj.readingPassage &&
      typeof obj.readingPassage === "object" &&
      (obj.readingPassage as { id?: string }).id === itemId
    ) {
      return obj.readingPassage as unknown as T;
    }
  }

  return null;
}

export function useItemTranslation<T = Record<string, unknown>>(itemId?: string | null): {
  data: T | null;
  loading: boolean;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!itemId) {
      setData(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadItemTranslation<T>(itemId).then((res) => {
      if (!cancelled) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [itemId]);

  return { data, loading };
}

export function useGlossary(): Record<string, GlossaryEntry> {
  const [glossary, setGlossary] = useState<Record<string, GlossaryEntry>>({});

  useEffect(() => {
    let cancelled = false;
    fetchGlossary().then((res) => {
      if (!cancelled && res) {
        setGlossary(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return glossary;
}

export interface TermLookupResult {
  term: string;
  lemma: string;
  pos?: string;
  ipa?: string;
  viMeaning: string;
  explanationVi?: string;
  grammarRoleVi?: string;
  exampleEn?: string;
  exampleVi?: string;
  vocabId?: string;
  source: "context" | "glossary";
}

export function lookupTermInGlossary(
  rawToken: string,
  glossary: Record<string, GlossaryEntry>,
  itemAnnotations?: VocabAnnotation[],
): TermLookupResult | null {
  const candidates = normalizeLookupCandidates(rawToken);
  if (candidates.length === 0) return null;

  if (itemAnnotations && itemAnnotations.length > 0) {
    for (const candidate of candidates) {
      const exactContext = itemAnnotations.find((ann) => {
        const t = ann.term.toLowerCase();
        const l = (ann.lemma ?? "").toLowerCase();
        return t === candidate || l === candidate || t.split(/\s+/).includes(candidate);
      });
      if (exactContext) {
        return {
          term: rawToken.trim(),
          lemma: exactContext.lemma ?? exactContext.term,
          pos: exactContext.pos,
          ipa: exactContext.ipa,
          viMeaning: exactContext.viMeaning,
          explanationVi: exactContext.explanationVi,
          grammarRoleVi: exactContext.grammarRoleVi,
          exampleEn: exactContext.exampleEn,
          exampleVi: exactContext.exampleVi,
          vocabId: exactContext.vocabId,
          source: "context",
        };
      }
    }
  }

  for (const candidate of candidates) {
    const entry = glossary[candidate];
    if (entry) {
      return {
        term: rawToken.trim(),
        lemma: entry.lemma,
        pos: entry.pos,
        ipa: entry.ipa,
        viMeaning: entry.viMeaning,
        explanationVi: entry.explanationVi,
        exampleEn: entry.exampleEn,
        exampleVi: entry.exampleVi,
        vocabId: entry.vocabId,
        source: "glossary",
      };
    }
  }

  return null;
}

export async function saveVocabCard(input: {
  vocabId?: string;
  term: string;
  viMeaning?: string;
  explanationVi?: string;
  context?: string;
}): Promise<{ savedType: string; word: string; viMeaning: string }> {
  return apiPost("/api/vocabulary/save-card", input);
}
