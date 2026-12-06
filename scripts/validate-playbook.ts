import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { scanObjectForSlop } from "../shared/domain/antiSlop.js";
import { validateVisualSpec } from "../shared/domain/chartValidator.js";
import {
  CueCardMappingSchema,
  EmergencyKitsSchema,
  IdeaBankIndexEntrySchema,
  IdeaBankItemSchema,
  ParagraphModelSchema,
  PersonalStoryBlueprintSchema,
  PlaybookDrillSchema,
  PlaybookMasterIndexSchema,
  PlaybookSpeakingPart1SampleSchema,
  PlaybookSpeakingPart3SampleSchema,
  PlaybookTask1SampleSchema,
  PlaybookTask2SampleSchema,
  PlaybookTemplateSchema,
  ReusedMappingsSchema,
  SentenceBankItemSchema,
  Task1BanksSchema,
  UnseenTransferPackSchema,
} from "../shared/schemas/playbook.js";

const PLAYBOOK_ROOT = path.resolve("content/playbook");
const PILOT_MODE = process.argv.includes("--pilot");
const VIET_DIACRITIC_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const PLAYBOOK_CLICHES = [
  "in this contemporary era",
  "in today's rapidly evolving world",
  "it is an undeniable fact that",
  "every coin has two sides",
  "this essay will shed light on",
  "there are a plethora of reasons",
  "in this day and age",
  "from my perspective, it is undeniable that",
  "guarantee band 7",
  "guarantee band 7.5",
  "guarantee band 8",
  "chắc chắn đạt band 7",
  "bảo đảm đạt band 7",
];

const FAKE_SURVEY_REGEX =
  /\b(according to a (?:recent )?(?:study|survey|report) by (?:harvard|oxford|cambridge|stanford|mit|yale)|9[0-9]% of people surveyed|researchers at harvard found)\b/i;

const errors: string[] = [];

function checkPlaybookTextSafety(val: unknown, label: string): void {
  const slop = scanObjectForSlop(val, label);
  for (const s of slop) {
    errors.push(`[${s.path}] Anti-slop (${s.rule}): "${s.excerpt}"`);
  }
  const walk = (node: unknown, p: string) => {
    if (typeof node === "string") {
      const lower = node.toLowerCase();
      for (const cliché of PLAYBOOK_CLICHES) {
        if (lower.includes(cliché)) {
          errors.push(`[${p}] Prohibited cliché or band guarantee: "${cliché}"`);
        }
      }
      const fakeMatch = FAKE_SURVEY_REGEX.exec(node);
      if (fakeMatch) {
        errors.push(`[${p}] Prohibited fabricated research/survey citation: "${fakeMatch[0]}"`);
      }
      if ((p.endsWith("Vi") || p.endsWith(".vi")) && node.split(/\s+/).length >= 5 && !VIET_DIACRITIC_REGEX.test(node)) {
        errors.push(`[${p}] Vietnamese field missing diacritics: "${node.slice(0, 60)}"`);
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((it, i) => walk(it, `${p}[${i}]`));
      return;
    }
    if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        walk(v, `${p}.${k}`);
      }
    }
  };
  walk(val, label);
}

function readJsonOptional<T>(relPath: string): T | null {
  const full = path.join(PLAYBOOK_ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  return JSON.parse(fs.readFileSync(full, "utf-8")) as T;
}

function readBatchDir<T extends { id: string }>(
  relDir: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  seenIds: Set<string>,
): T[] {
  const fullDir = path.join(PLAYBOOK_ROOT, relDir);
  if (!fs.existsSync(fullDir)) {
    if (!PILOT_MODE) errors.push(`Missing Playbook directory: content/playbook/${relDir}`);
    return [];
  }
  const files = fs
    .readdirSync(fullDir)
    .filter((f) => f.endsWith(".json") && f !== "index.json")
    .sort();
  if (files.length === 0 && !PILOT_MODE) {
    errors.push(`No JSON files found in content/playbook/${relDir}`);
  }
  const valid: T[] = [];
  for (const f of files) {
    const rawArr = JSON.parse(fs.readFileSync(path.join(fullDir, f), "utf-8")) as unknown[];
    for (let i = 0; i < rawArr.length; i++) {
      const parsed = schema.safeParse(rawArr[i]);
      if (!parsed.success) {
        const iss = parsed.error.issues[0];
        errors.push(`[${relDir}/${f}#${i}] Schema error at ${iss?.path.join(".")}: ${iss?.message}`);
        continue;
      }
      if (seenIds.has(parsed.data.id)) {
        errors.push(`[${relDir}/${f}] Duplicate id "${parsed.data.id}"`);
        continue;
      }
      seenIds.add(parsed.data.id);
      checkPlaybookTextSafety(parsed.data, `${relDir}/${f}:${parsed.data.id}`);
      valid.push(parsed.data);
    }
  }
  return valid;
}

function validateTemplateFile(
  relPath: string,
  seenIds: Set<string>,
): Array<z.infer<typeof PlaybookTemplateSchema>> {
  const raw = readJsonOptional<unknown[]>(relPath);
  if (!raw) {
    if (!PILOT_MODE) errors.push(`Missing template file: ${relPath}`);
    return [];
  }
  const out: Array<z.infer<typeof PlaybookTemplateSchema>> = [];
  for (let i = 0; i < raw.length; i++) {
    const parsed = PlaybookTemplateSchema.safeParse(raw[i]);
    if (!parsed.success) {
      const iss = parsed.error.issues[0];
      errors.push(`[${relPath}#${i}] Schema error at ${iss?.path.join(".")}: ${iss?.message}`);
      continue;
    }
    if (seenIds.has(parsed.data.id)) {
      errors.push(`[${relPath}] Duplicate template id "${parsed.data.id}"`);
      continue;
    }
    seenIds.add(parsed.data.id);
    checkPlaybookTextSafety(parsed.data, `${relPath}:${parsed.data.id}`);
    out.push(parsed.data);
  }
  return out;
}

function main() {
  if (!fs.existsSync(PLAYBOOK_ROOT)) {
    console.error("Missing content/playbook directory.");
    process.exit(1);
  }

  const seenIds = new Set<string>();

  const reusedRaw = readJsonOptional<unknown>("reused-mappings.json");
  const reused = reusedRaw ? ReusedMappingsSchema.safeParse(reusedRaw) : null;
  if (!reused || !reused.success) {
    errors.push(`reused-mappings.json missing or invalid`);
  }

  const wt1Templates = validateTemplateFile("writing-task1-templates.json", seenIds);
  const wt2Templates = validateTemplateFile("writing-task2-templates.json", seenIds);
  const sp1Templates = validateTemplateFile("speaking-part1-templates.json", seenIds);
  const sp2Templates = validateTemplateFile("speaking-part2-templates.json", seenIds);
  const sp3Templates = validateTemplateFile("speaking-part3-templates.json", seenIds);

  const banksRaw = readJsonOptional<unknown>("writing-task1-banks.json");
  if (!banksRaw) {
    if (!PILOT_MODE) errors.push("Missing writing-task1-banks.json");
  } else {
    const parsed = Task1BanksSchema.safeParse(banksRaw);
    if (!parsed.success) {
      errors.push(`writing-task1-banks.json: ${parsed.error.issues[0]?.message}`);
    } else {
      checkPlaybookTextSafety(parsed.data, "writing-task1-banks.json");
    }
  }

  const paraRaw = readJsonOptional<unknown[]>("paragraph-models.json");
  if (!paraRaw) {
    if (!PILOT_MODE) errors.push("Missing paragraph-models.json");
  } else {
    for (let i = 0; i < paraRaw.length; i++) {
      const p = ParagraphModelSchema.safeParse(paraRaw[i]);
      if (!p.success) {
        errors.push(`paragraph-models.json[${i}]: ${p.error.issues[0]?.message}`);
      } else {
        checkPlaybookTextSafety(p.data, `paragraph-models[${p.data.id}]`);
      }
    }
  }

  const kitsRaw = readJsonOptional<unknown>("emergency-kits.json");
  if (!kitsRaw) {
    if (!PILOT_MODE) errors.push("Missing emergency-kits.json");
  } else {
    const parsed = EmergencyKitsSchema.safeParse(kitsRaw);
    if (!parsed.success) {
      errors.push(`emergency-kits.json: ${parsed.error.issues[0]?.message}`);
    } else {
      checkPlaybookTextSafety(parsed.data, "emergency-kits.json");
    }
  }

  const wt1Samples = readBatchDir("writing-task1-samples", PlaybookTask1SampleSchema, seenIds);
  for (const s of wt1Samples) {
    for (const iss of validateVisualSpec(s.id, s.visualSpec)) {
      errors.push(`[writing-task1-samples:${iss.itemId}] ${iss.field}: ${iss.message}`);
    }
  }
  const wt2Samples = readBatchDir("writing-task2-samples", PlaybookTask2SampleSchema, seenIds);
  const ideas = readBatchDir("idea-bank", IdeaBankItemSchema, seenIds);
  const sp1Samples = readBatchDir("speaking-part1-samples", PlaybookSpeakingPart1SampleSchema, seenIds);
  const stories = readBatchDir("personal-stories", PersonalStoryBlueprintSchema, seenIds);
  const cues = readBatchDir("cue-card-mappings", CueCardMappingSchema, seenIds);
  const sp3Samples = readBatchDir("speaking-part3-samples", PlaybookSpeakingPart3SampleSchema, seenIds);
  const sentences = readBatchDir("sentence-bank", SentenceBankItemSchema, seenIds);
  const drills = readBatchDir("drills", PlaybookDrillSchema, seenIds);

  // Verify cue card mappings point to valid personal stories
  const storyIds = new Set(stories.map((s) => s.id));
  if (stories.length > 0) {
    for (const c of cues) {
      if (!storyIds.has(c.primaryStoryId)) {
        errors.push(`[cue:${c.id}] primaryStoryId "${c.primaryStoryId}" not found in personal-stories`);
      }
      if (c.secondaryStoryId && !storyIds.has(c.secondaryStoryId)) {
        errors.push(`[cue:${c.id}] secondaryStoryId "${c.secondaryStoryId}" not found in personal-stories`);
      }
    }
  }

  const unseenRaw = readJsonOptional<unknown>("unseen-transfer.json");
  let unseenCount = 0;
  if (!unseenRaw) {
    if (!PILOT_MODE) errors.push("Missing unseen-transfer.json");
  } else {
    const parsed = UnseenTransferPackSchema.safeParse(unseenRaw);
    if (!parsed.success) {
      errors.push(`unseen-transfer.json: ${parsed.error.issues[0]?.message}`);
    } else {
      checkPlaybookTextSafety(parsed.data, "unseen-transfer.json");
      for (const t1 of parsed.data.task1Prompts) {
        for (const iss of validateVisualSpec(t1.id, t1.visualSpec)) {
          errors.push(`[unseen-transfer:${iss.itemId}] ${iss.field}: ${iss.message}`);
        }
      }
      unseenCount =
        parsed.data.task1Prompts.length +
        parsed.data.task2Prompts.length +
        parsed.data.speakingPrompts.length;
    }
  }

  const ideaIdxRaw = readJsonOptional<unknown[]>("idea-bank/index.json");
  if (!PILOT_MODE && (!ideaIdxRaw || ideaIdxRaw.length < 800)) {
    errors.push(`idea-bank/index.json missing or under 800 entries (${ideaIdxRaw?.length ?? 0})`);
  } else if (ideaIdxRaw) {
    for (let i = 0; i < Math.min(20, ideaIdxRaw.length); i++) {
      const p = IdeaBankIndexEntrySchema.safeParse(ideaIdxRaw[i]);
      if (!p.success) errors.push(`idea-bank/index.json[${i}]: ${p.error.issues[0]?.message}`);
    }
  }

  const masterIdxRaw = readJsonOptional<unknown>("index.json");
  if (!PILOT_MODE) {
    if (!masterIdxRaw) {
      errors.push("Missing content/playbook/index.json");
    } else {
      const p = PlaybookMasterIndexSchema.safeParse(masterIdxRaw);
      if (!p.success) {
        errors.push(`content/playbook/index.json: ${p.error.issues[0]?.message}`);
      }
    }
  }

  const reusedCounts = reused?.success
    ? {
        wt1: reused.data.writingTask1.length,
        wt2: reused.data.writingTask2.length,
        sp1: reused.data.speakingPart1.length,
        sp2: reused.data.speakingPart2.length,
        sp3: reused.data.speakingPart3.length,
      }
    : { wt1: 0, wt2: 0, sp1: 0, sp2: 0, sp3: 0 };

  const uniqueTopics = new Set(ideas.map((x) => x.topicKey));

  const summary = {
    mode: PILOT_MODE ? "pilot" : "full",
    wt1Templates: wt1Templates.length,
    wt2Templates: wt2Templates.length,
    writingTemplatesTotal: wt1Templates.length + wt2Templates.length,
    speakingTemplatesTotal: sp1Templates.length + sp2Templates.length + sp3Templates.length,
    wt1SamplesTotal: reusedCounts.wt1 + wt1Samples.length,
    wt2SamplesTotal: reusedCounts.wt2 + wt2Samples.length,
    ideaTopics: uniqueTopics.size,
    ideas: ideas.length,
    sp1Total: reusedCounts.sp1 + sp1Samples.length,
    stories: stories.length,
    cues: cues.length,
    sp3Total: reusedCounts.sp3 + sp3Samples.length,
    sentences: sentences.length,
    drills: drills.length,
    unseenTransferPrompts: unseenCount,
    errorCount: errors.length,
  };

  if (!PILOT_MODE) {
    if (wt1Templates.length < 36) errors.push(`Need >= 36 WT1 templates, got ${wt1Templates.length}`);
    if (wt2Templates.length < 33) errors.push(`Need >= 33 WT2 templates, got ${wt2Templates.length}`);
    if (sp1Templates.length < 18) errors.push(`Need >= 18 SP1 templates, got ${sp1Templates.length}`);
    if (sp2Templates.length < 12) errors.push(`Need >= 12 SP2 templates, got ${sp2Templates.length}`);
    if (sp3Templates.length < 21) errors.push(`Need >= 21 SP3 templates, got ${sp3Templates.length}`);
    if (summary.wt1SamplesTotal < 120) errors.push(`Need >= 120 WT1 samples, got ${summary.wt1SamplesTotal}`);
    if (summary.wt2SamplesTotal < 240) errors.push(`Need >= 240 WT2 samples, got ${summary.wt2SamplesTotal}`);
    if (uniqueTopics.size < 40) errors.push(`Need >= 40 Idea Bank topics, got ${uniqueTopics.size}`);
    if (ideas.length < 800) errors.push(`Need >= 800 Idea Bank arguments, got ${ideas.length}`);
    if (summary.sp1Total < 400) errors.push(`Need >= 400 SP1 answers, got ${summary.sp1Total}`);
    if (stories.length < 30) errors.push(`Need >= 30 Personal Stories, got ${stories.length}`);
    if (cues.length < 300) errors.push(`Need >= 300 Cue Card mappings, got ${cues.length}`);
    if (summary.sp3Total < 400) errors.push(`Need >= 400 SP3 answers, got ${summary.sp3Total}`);
    if (sentences.length < 600) errors.push(`Need >= 600 Sentence Bank items, got ${sentences.length}`);
    if (drills.length < 1500) errors.push(`Need >= 1500 Playbook drills, got ${drills.length}`);
  }

  console.log("Playbook validation summary:", summary);
  if (errors.length > 0) {
    console.error(`Playbook validation failed with ${errors.length} error(s):`);
    for (const e of errors.slice(0, 40)) {
      console.error(" -", e);
    }
    process.exit(1);
  }
  console.log("Playbook validation PASSED with 0 errors.");
}

main();
