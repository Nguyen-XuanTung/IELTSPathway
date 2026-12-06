import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createApiApp } from "../../server/app.js";
import { createEphemeralContentFtsDb } from "../../server/db/adapter.js";
import { ContentRepository } from "../../server/db/contentRepository.js";
import { openAppDatabase } from "../../server/db/sqlite.js";
import { exportUserBackup, importUserBackup } from "../../server/db/backup.js";

const cleanups: Array<() => void> = [];

function makeTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ielts-disc-api-"));
  return path.join(dir, "app.sqlite");
}

afterEach(() => {
  while (cleanups.length > 0) {
    cleanups.pop()?.();
  }
});

describe("English Discovery API, Persistence, Contextual FSRS & Search", () => {
  it("persists discovery state with manual override priority, highlights, contextual FSRS card, backup round-trip, and unaccented Vietnamese search", async () => {
    const dbPath = makeTempDbPath();
    const db = await openAppDatabase(dbPath);
    cleanups.push(() => {
      void db.close();
      fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    });

    const contentRepo = new ContentRepository();
    const ftsDb = createEphemeralContentFtsDb();
    contentRepo.rebuildFtsIndex(ftsDb);
    const playbookRoot = path.resolve("content/playbook");
    const playbookLoader = async (relPath: string) => {
      const p = path.resolve(playbookRoot, relPath);
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf-8"));
      return null;
    };
    const discoveryRoot = path.resolve("content/discovery");
    const discoveryLoader = async (relPath: string) => {
      const p = path.resolve(discoveryRoot, relPath);
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf-8"));
      return null;
    };

    const app = createApiApp({
      db,
      contentRepo,
      playbookLoader,
      discoveryLoader,
    });

    // 1. State persistence + manual override priority
    const putManual = await app.request("/api/discovery/states/story%3Ast-001", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemType: "story",
        itemId: "st-001",
        consumeStatus: "completed",
        saved: true,
        manualOverride: true,
        activeLevel: "developing",
      }),
    });
    expect(putManual.status).toBe(200);

    // Passive update without manualOverride must NOT overwrite consumeStatus="completed"
    const putAuto = await app.request("/api/discovery/states/story%3Ast-001", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemType: "story",
        itemId: "st-001",
        consumeStatus: "in_progress",
        manualOverride: false,
      }),
    });
    const autoJson = (await putAuto.json()) as { item: { consumeStatus: string; manualOverride: boolean } };
    expect(autoJson.item.consumeStatus).toBe("completed");
    expect(autoJson.item.manualOverride).toBe(true);

    // 2. Highlight & inline note CRUD
    const addNote = await app.request("/api/discovery/annotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemKey: "story:st-001",
        level: "developing",
        quoteText: "He finally made up his mind.",
        noteText: "Cụm từ tự nhiên nghĩa là quyết định.",
        paragraphIdx: 0,
      }),
    });
    expect(addNote.status).toBe(200);
    const notesRes = await app.request("/api/discovery/annotations/story%3Ast-001");
    const notesJson = (await notesRes.json()) as { items: Array<{ quote_text: string }> };
    expect(notesJson.items).toHaveLength(1);

    // 3. Support level & reader preferences persistence
    const prefRes = await app.request("/api/discovery/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        readingSupportLevel: 3,
        readerTheme: "sepia",
        feedbackAction: "easier",
      }),
    });
    const prefJson = (await prefRes.json()) as { profile: { readingSupportLevel: number; preferredCefr: string } };
    expect(prefJson.profile.readingSupportLevel).toBe(3);
    expect(prefJson.profile.preferredCefr).toBe("foundation");

    // 4. Contextual phrase saved into existing single FSRS scheduler
    const ctxSave = await app.request("/api/discovery/save-context-card", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phraseEn: "run out of",
        originalSentenceEn: "We ran out of milk this morning.",
        simpleEn: "There was no milk left.",
        meaningVi: "hết sạch, dùng cạn",
        sourceItemKey: "phrase:demo",
      }),
    });
    expect(ctxSave.status).toBe(200);
    const ctxData = (await ctxSave.json()) as { cardId: string };
    expect(ctxData.cardId.startsWith("ctx-")).toBe(true);

    const dueRes = await app.request("/api/vocabulary/due?mode=passive");
    const dueJson = (await dueRes.json()) as {
      items: Array<{ card: { vocabId: string }; vocab: { exampleEn: string } }>;
    };
    const ctxDue = dueJson.items.find((x) => x.card.vocabId === ctxData.cardId);
    expect(ctxDue?.vocab.exampleEn).toBe("We ran out of milk this morning.");

    // 5. Unaccented Vietnamese Global Search works on existing FTS + Discovery index
    const searchRes = await app.request("/api/content/search?q=hoc%20viet%20mo%20bai");
    expect(searchRes.status).toBe(200);
    const searchJson = (await searchRes.json()) as { items: Array<{ title: string }> };
    expect(searchJson.items.length).toBeGreaterThan(0);

    // 6. Backup & Restore preserves all Discovery tables alongside core IELTS data
    const backup = await exportUserBackup(db);
    await db.execute("DELETE FROM discovery_item_states");
    await db.execute("DELETE FROM discovery_context_cards");
    await importUserBackup(db, backup);

    const statesAfter = await app.request("/api/discovery/states");
    const statesJson = (await statesAfter.json()) as { items: Array<{ itemKey: string; saved: boolean }> };
    expect(statesJson.items.some((s) => s.itemKey === "story:st-001" && s.saved)).toBe(true);
  });
});
