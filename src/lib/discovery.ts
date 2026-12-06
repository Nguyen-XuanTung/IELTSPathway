import type {
  CefrBandEstimate,
  ContextualPhraseEntry,
  DiscoveryCatalogSummary,
  DiscoveryMasterIndex,
  DiscoveryStory,
  DiscoveryVideo,
  DiscoveryVisualAsset,
  KnowledgeArticle,
  MeaningExerciseItem,
  RetellDiscussItem,
  SerialStory,
  ShadowingDrillItem,
  SupportLevel,
} from "@shared/schemas/discovery";
import type { DiscoveryStateSnapshot } from "@shared/domain/thinkInEnglish";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "./api";

export interface DiscoveryProfileClient {
  readingSupportLevel: SupportLevel;
  videoSupportLevel: SupportLevel;
  speakingSupportLevel: SupportLevel;
  preferredCefr: CefrBandEstimate;
  preferredTopics: string[];
  mutedTopics: string[];
  readerFontScale: number;
  readerLineSpacing: number;
  readerTheme: "paper" | "sepia" | "dark";
  justReadDefault: boolean;
  updatedAt: string;
}

export interface DiscoveryFullState extends DiscoveryStateSnapshot {
  itemType: string;
  itemId: string;
  position: Record<string, unknown>;
  comprehensionScore: number | null;
}

export interface DiscoveryBootstrapResponse {
  index: DiscoveryMasterIndex;
  profile: DiscoveryProfileClient;
  states: DiscoveryFullState[];
  continueItems: Array<{ summary: DiscoveryCatalogSummary; state: DiscoveryStateSnapshot }>;
  recommended: DiscoveryCatalogSummary[];
  personalCollections: Array<{
    id: string;
    title: string;
    description: string;
    itemKeys: string[];
    updatedAt: string;
  }>;
}

const packCache = new Map<string, unknown>();

export async function fetchDiscoveryBootstrap(): Promise<DiscoveryBootstrapResponse> {
  return apiGet<DiscoveryBootstrapResponse>("/api/discovery/index");
}

export async function fetchDiscoveryPack<T>(relPath: string): Promise<T[]> {
  if (packCache.has(relPath)) {
    return packCache.get(relPath) as T[];
  }
  const res = await apiGet<{ file: string; items: T[] }>(`/api/discovery/pack/${relPath}`);
  packCache.set(relPath, res.items);
  return res.items;
}

export async function fetchAllPacksForKind<T>(files: string[]): Promise<T[]> {
  const batches = await Promise.all(files.map((f) => fetchDiscoveryPack<T>(f)));
  return batches.flat();
}

export async function fetchDiscoveryVisualsMap(): Promise<Map<string, DiscoveryVisualAsset>> {
  const items = await fetchDiscoveryPack<DiscoveryVisualAsset>("visuals/manifest.json");
  return new Map(items.map((v) => [v.id, v]));
}

export async function updateDiscoveryState(
  itemKey: string,
  payload: {
    itemType:
      | "video"
      | "story"
      | "serial"
      | "discover_world"
      | "what_if"
      | "phrase"
      | "shadowing"
      | "retell"
      | "exercise";
    itemId: string;
    consumeStatus?: "unseen" | "in_progress" | "completed";
    practiced?: boolean;
    saved?: boolean;
    revisitRequested?: boolean;
    manualOverride?: boolean;
    activeLevel?: CefrBandEstimate;
    position?: Record<string, unknown>;
    comprehensionScore?: number | null;
  },
): Promise<{ item: DiscoveryFullState | null }> {
  return apiPut(`/api/discovery/states/${encodeURIComponent(itemKey)}`, payload);
}

export async function fetchDiscoveryAnnotations(itemKey: string) {
  return apiGet<{
    items: Array<{
      id: string;
      item_key: string;
      level: string;
      quote_text: string;
      note_text: string;
      color_tag: string;
      paragraph_idx: number;
      created_at: string;
    }>;
  }>(`/api/discovery/annotations/${encodeURIComponent(itemKey)}`);
}

export async function createDiscoveryAnnotation(payload: {
  itemKey: string;
  level: CefrBandEstimate;
  quoteText: string;
  noteText: string;
  colorTag?: "amber" | "emerald" | "sky" | "rose";
  paragraphIdx?: number;
}) {
  return apiPost<{ id: string; createdAt: string }>("/api/discovery/annotations", payload);
}

export async function deleteDiscoveryAnnotation(id: string) {
  return apiDelete<{ ok: boolean }>(`/api/discovery/annotations/${id}`);
}

export async function patchDiscoveryProfile(
  patch: Partial<DiscoveryProfileClient> & {
    feedbackAction?: "easier" | "harder" | "more_topic" | "less_topic" | "simpler_explanation";
    topicKey?: string;
  },
) {
  return apiPatch<{ profile: DiscoveryProfileClient }>("/api/discovery/profile", patch);
}

export async function saveContextPhraseToFsrs(payload: {
  phraseEn: string;
  originalSentenceEn: string;
  simpleEn?: string;
  meaningVi: string;
  collocations?: string[];
  sourceItemKey?: string;
  mode?: "passive" | "active";
}) {
  return apiPost<{
    cardId: string;
    stats: { total: number; due: number };
  }>("/api/discovery/save-context-card", payload);
}

export async function createPersonalCollection(payload: {
  title: string;
  description?: string;
  itemKeys: string[];
}) {
  return apiPost<{ item: { id: string; title: string; itemKeys: string[] } }>(
    "/api/discovery/collections",
    payload,
  );
}

export type DiscoveryDetailItem =
  | { kind: "video"; item: DiscoveryVideo }
  | { kind: "story"; item: DiscoveryStory }
  | { kind: "serial"; item: SerialStory }
  | { kind: "discover_world" | "what_if"; item: KnowledgeArticle };

export type {
  ContextualPhraseEntry,
  DiscoveryCatalogSummary,
  DiscoveryMasterIndex,
  DiscoveryStory,
  DiscoveryVideo,
  DiscoveryVisualAsset,
  KnowledgeArticle,
  MeaningExerciseItem,
  RetellDiscussItem,
  SerialStory,
  ShadowingDrillItem,
};
