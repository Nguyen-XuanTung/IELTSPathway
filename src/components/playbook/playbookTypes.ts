import React from "react";
import type {
  CueCardMapping,
  EmergencyKits,
  IdeaBankIndexEntry,
  IdeaBankItem,
  ParagraphModel,
  PersonalStoryBlueprint,
  PlaybookCheckReport,
  PlaybookDrill,
  PlaybookMasterIndex,
  PlaybookSpeakingPart1Sample,
  PlaybookSpeakingPart3Sample,
  PlaybookTask1Sample,
  PlaybookTask2Sample,
  PlaybookTemplate,
  ReusedMappings,
  SentenceBankItem,
  Task1Banks,
  UnseenTransferPack,
} from "@shared/schemas/playbook";
import type {
  PersonalPlaybookGuidance,
  PlaybookItemStateRecord,
} from "@shared/domain/playbookPersonalizer";

export interface PlaybookIndexResponse {
  index: PlaybookMasterIndex;
  guidance: PersonalPlaybookGuidance;
  states: PlaybookItemStateRecord[];
}

export interface UserTemplateItem {
  id: string;
  baseTemplateId: string | null;
  skill: string;
  groupKey: string;
  level: 1 | 2 | 3;
  title: string;
  roleTag: "default" | "fallback" | "custom";
  isFavorite: boolean;
  sections: Array<{
    key: string;
    labelVi: string;
    purposeVi: string;
    templateEn: string;
    translationVi: string;
    fixedPhrases: string[];
  }>;
  personalNotesVi: string;
  currentVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserTemplateVersion {
  id: string;
  versionNumber: number;
  snapshot: {
    title: string;
    level: number;
    roleTag: string;
    isFavorite: boolean;
    sections: UserTemplateItem["sections"];
    personalNotesVi: string;
  };
  changeNote: string;
  createdAt: string;
}

export interface UserPersonalStoryItem {
  id: string;
  baseStoryId: string | null;
  category: string;
  title: string;
  summaryVi: string;
  slotValues: Record<string, string>;
  oneMinuteNotes: string[];
  customScriptEn: string;
  customScriptVi: string;
  englishKeywords: string[];
  linkedCueCards: string[];
  isFavorite: boolean;
  updatedAt: string;
}

export type PlaybookSectionKey =
  | "overview"
  | "writing"
  | "speaking"
  | "banks"
  | "stories"
  | "practice"
  | "rescue";

export type {
  CueCardMapping,
  EmergencyKits,
  IdeaBankIndexEntry,
  IdeaBankItem,
  ParagraphModel,
  PersonalPlaybookGuidance,
  PersonalStoryBlueprint,
  PlaybookCheckReport,
  PlaybookDrill,
  PlaybookItemStateRecord,
  PlaybookMasterIndex,
  PlaybookSpeakingPart1Sample,
  PlaybookSpeakingPart3Sample,
  PlaybookTask1Sample,
  PlaybookTask2Sample,
  PlaybookTemplate,
  ReusedMappings,
  SentenceBankItem,
  Task1Banks,
  UnseenTransferPack,
};

export const STATUS_LABELS_VI: Record<string, string> = {
  unseen: "Chưa học",
  learning: "Đang học",
  remembered_frame: "Đã nhớ khung",
  practiced_application: "Đã luyện áp dụng",
  can_adapt: "Có thể biến tấu",
  needs_review: "Cần ôn lại",
};

/**
 * Renders template text with subtle distinction between fixed frame prose and replaceable [slot] tokens.
 */
export function renderTemplateWithSlots(text: string): React.ReactNode {
  const parts = text.split(/(\[[a-zA-Z0-9_ :/-]{2,60}\])/g);
  return parts.map((part, idx) => {
    if (/^\[[a-zA-Z0-9_ :/-]{2,60}\]$/.test(part)) {
      return React.createElement(
        "span",
        {
          key: idx,
          className:
            "inline-block px-1.5 py-0.5 mx-0.5 rounded border border-dashed border-[var(--accent-secondary)] bg-[var(--bg-surface)] text-[var(--accent-secondary)] font-sans text-xs font-medium",
        },
        part,
      );
    }
    return React.createElement(React.Fragment, { key: idx }, part);
  });
}

/**
 * Replaces {slot_key} placeholders inside a personal story blueprint with user-customized or illustrative defaults.
 */
export function renderStoryWithSlots(text: string, slotValues: Record<string, string>): string {
  return text.replace(/\{([a-zA-Z0-9_-]+)\}/g, (full, key: string) => {
    const val = slotValues[key];
    return val && val.trim() ? val.trim() : full;
  });
}
