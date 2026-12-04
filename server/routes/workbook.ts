import { Hono } from "hono";
import type { DbAdapter } from "../db/types.js";
import type { ContentStore } from "../db/contentStore.js";
import type { Task1VisualSpec } from "../../shared/schemas/content.js";

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderTask1StaticSvgForPdf(spec: Task1VisualSpec): string {
  if (spec.kind === "table") {
    return `<table style="width:100%;border-collapse:collapse;font-size:11px;margin:8px 0;">
      <thead><tr><th style="border:1px solid #bbb;padding:4px;text-align:left;background:#f3f1ea;">Category</th>${spec.columns
        .map((c) => `<th style="border:1px solid #bbb;padding:4px;text-align:right;background:#f3f1ea;">${escHtml(c)}</th>`)
        .join("")}</tr></thead>
      <tbody>${spec.rows
        .map(
          (r) =>
            `<tr><td style="border:1px solid #bbb;padding:4px;">${escHtml(r.label)}</td>${r.cells
              .map((cell) => `<td style="border:1px solid #bbb;padding:4px;text-align:right;">${escHtml(String(cell))}</td>`)
              .join("")}</tr>`,
        )
        .join("")}</tbody>
    </table>`;
  }

  if (spec.kind === "line" || spec.kind === "bar") {
    const cats = spec.kind === "line" ? spec.xCategories : spec.categories;
    const allVals = spec.series.flatMap((s) => s.values);
    const maxV = Math.max(1, ...allVals);
    const w = 520;
    const h = 210;
    const pad = { l: 42, r: 16, t: 28, b: 44 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const colors = ["#274C3D", "#213A56", "#945D16", "#A33327"];

    const parts: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="width:100%;max-width:520px;border:1px solid #ddd;background:#fff;">`,
      `<text x="${w / 2}" y="18" text-anchor="middle" font-size="11" font-weight="700">${escHtml(spec.title)} (${escHtml(spec.unit)})</text>`,
      `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + ph}" stroke="#333"/>`,
      `<line x1="${pad.l}" y1="${pad.t + ph}" x2="${pad.l + pw}" y2="${pad.t + ph}" stroke="#333"/>`,
    ];

    cats.forEach((cat, i) => {
      const x =
        spec.kind === "line"
          ? pad.l + (i / Math.max(1, cats.length - 1)) * pw
          : pad.l + ((i + 0.5) / cats.length) * pw;
      parts.push(`<text x="${x}" y="${pad.t + ph + 14}" text-anchor="middle" font-size="9">${escHtml(cat)}</text>`);
    });

    if (spec.kind === "line") {
      spec.series.forEach((s, si) => {
        const col = colors[si % colors.length]!;
        const pts = s.values.map((v, i) => [
          pad.l + (i / Math.max(1, cats.length - 1)) * pw,
          pad.t + ph - (v / maxV) * ph,
          v,
        ]);
        const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");
        parts.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="2"/>`);
        pts.forEach((p) => {
          parts.push(`<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${col}"/>`);
          parts.push(`<text x="${p[0]}" y="${(p[1] as number) - 5}" text-anchor="middle" font-size="8.5">${p[2]}</text>`);
        });
      });
    } else {
      cats.forEach((_, ci) => {
        const gw = (pw / cats.length) * 0.7;
        const gl = pad.l + (ci / cats.length) * pw + (pw / cats.length) * 0.15;
        const bw = gw / spec.series.length;
        spec.series.forEach((s, si) => {
          const val = s.values[ci] ?? 0;
          const bh = (val / maxV) * ph;
          const x = gl + si * bw;
          const y = pad.t + ph - bh;
          parts.push(`<rect x="${x}" y="${y}" width="${Math.max(3, bw - 1)}" height="${bh}" fill="${colors[si % colors.length]}"/>`);
        });
      });
    }

    spec.series.forEach((s, si) => {
      const lx = pad.l + (si % 4) * 115;
      const ly = h - 10;
      parts.push(`<rect x="${lx}" y="${ly - 7}" width="8" height="8" fill="${colors[si % colors.length]}"/>`);
      parts.push(`<text x="${lx + 11}" y="${ly}" font-size="8.5">${escHtml(s.name)}</text>`);
    });

    parts.push("</svg>");
    return parts.join("");
  }

  return `<div style="padding:8px;border:1px solid #ccc;font-size:11px;background:#faf8f3;">[Biểu đồ ${escHtml(spec.kind)}: ${escHtml(spec.title)}]</div>`;
}

export interface WorkbookRequest {
  skills: string[];
  topic?: string;
  difficulty?: string;
  count?: number;
}

export async function buildWorkbookHtml(
  contentRepo: ContentStore,
  db: DbAdapter,
  req: WorkbookRequest,
): Promise<string> {
  const skills = req.skills.length > 0 ? req.skills : ["grammar", "vocabulary", "writing_task_1"];
  const limit = Math.min(24, Math.max(3, req.count ?? 8));
  const topicFilter = req.topic && req.topic !== "all" ? req.topic : undefined;
  const diffFilter = req.difficulty && req.difficulty !== "all" ? req.difficulty : undefined;

  const frontSections: string[] = [];
  const answerSections: string[] = [];
  let itemIdx = 1;

  for (const sk of skills) {
    if (sk === "grammar" || sk === "vocabulary" || sk === "collocation" || sk === "paraphrase" || sk === "translation") {
      const target =
        sk === "collocation" ? "vocabulary" : sk === "paraphrase" ? "paraphrasing" : sk === "translation" ? "grammar" : sk;
      const takeCount = Math.max(2, Math.floor(limit / skills.length) + 1);
      const pool = await contentRepo.getFirstItems("exercises", {
        subType: target,
        topic: topicFilter,
        difficulty: diffFilter,
        limit: takeCount,
      });
      for (const ex of pool) {
        frontSections.push(`
          <div class="q-block">
            <div class="q-meta">Bài ${itemIdx} | ${escHtml(sk)} | Band ${escHtml(ex.difficulty)}</div>
            <div class="q-prompt">${escHtml(ex.promptVi)}</div>
            <div class="q-stim">${escHtml(ex.stimulusEn)}</div>
            ${ex.options ? `<div class="q-opts">${ex.options.map((o) => `<span>[ ] ${escHtml(o)}</span>`).join(" &nbsp;&nbsp; ")}</div>` : `<div class="write-line"></div>`}
          </div>
        `);
        answerSections.push(`
          <div class="ans-block">
            <strong>Bài ${itemIdx}:</strong> ${escHtml(ex.acceptedAnswers[0] ?? "")}
            <div class="ans-exp">${escHtml(ex.explanationVi)}</div>
          </div>
        `);
        itemIdx++;
      }
    } else if (sk === "writing_task_1" || sk === "overview") {
      const pool = await contentRepo.getFirstItems("writingTask1", {
        topic: topicFilter,
        difficulty: diffFilter,
        limit: 2,
      });
      for (const w1 of pool) {
        frontSections.push(`
          <div class="q-block">
            <div class="q-meta">Bài ${itemIdx} | Writing Task 1 (${escHtml(w1.chartType)}) | Band ${escHtml(w1.difficulty)}</div>
            <div class="q-stim">${escHtml(w1.promptEn)}</div>
            <div>${renderTask1StaticSvgForPdf(w1.visualSpec)}</div>
            <div class="write-lines">${Array.from({ length: sk === "overview" ? 4 : 9 }).map(() => `<div class="write-line"></div>`).join("")}</div>
          </div>
        `);
        answerSections.push(`
          <div class="ans-block">
            <strong>Bài ${itemIdx} (Overview & Điểm chính):</strong> ${escHtml(w1.outlineVi.overview)}
            <div class="ans-exp">${escHtml(w1.explanationVi)}</div>
          </div>
        `);
        itemIdx++;
      }
    } else if (sk === "writing_task_2" || sk === "argument") {
      const pool = await contentRepo.getFirstItems("writingTask2", {
        topic: topicFilter,
        difficulty: diffFilter,
        limit: 2,
      });
      for (const w2 of pool) {
        frontSections.push(`
          <div class="q-block">
            <div class="q-meta">Bài ${itemIdx} | Writing Task 2 (${escHtml(w2.questionType)}) | Band ${escHtml(w2.difficulty)}</div>
            <div class="q-stim">${escHtml(w2.promptEn)}</div>
            <div class="q-prompt">${sk === "argument" ? "Viết 1 luận điểm + giải thích + 1 ví dụ:" : "Lập dàn ý và viết bài luận tối thiểu 250 từ:"}</div>
            <div class="write-lines">${Array.from({ length: 8 }).map(() => `<div class="write-line"></div>`).join("")}</div>
          </div>
        `);
        answerSections.push(`
          <div class="ans-block">
            <strong>Bài ${itemIdx} (Phân tích & Hướng tiếp cận):</strong> ${escHtml(w2.promptAnalysisVi.requirement)}
            <div class="ans-exp">${escHtml(w2.explanationVi)}</div>
          </div>
        `);
        itemIdx++;
      }
    } else if (sk === "reading") {
      const pool = await contentRepo.getFirstItems("readingPassages", {
        topic: topicFilter,
        difficulty: diffFilter,
        limit: 1,
      });
      const passage = pool[0] ?? (await contentRepo.getFirstItems("readingPassages", { limit: 1 }))[0];
      if (passage) {
        frontSections.push(`
          <div class="q-block">
            <div class="q-meta">Bài ${itemIdx} | Academic Reading | ${escHtml(passage.title)}</div>
            ${passage.paragraphs.slice(0, 3).map((p) => `<p class="rd-p"><strong>[${escHtml(p.label)}]</strong> ${escHtml(p.text)}</p>`).join("")}
            ${passage.questions.slice(0, 5).map((q) => `<div class="q-prompt">Q${q.number}. ${escHtml(q.prompt)}<div class="write-line"></div></div>`).join("")}
          </div>
        `);
        answerSections.push(`
          <div class="ans-block">
            <strong>Bài ${itemIdx} (${escHtml(passage.title)}):</strong>
            ${passage.questions.slice(0, 5).map((q) => `<div>Q${q.number}: <strong>${escHtml(q.acceptedAnswers[0] ?? "")}</strong> (${escHtml(q.evidence.explanationVi)})</div>`).join("")}
          </div>
        `);
        itemIdx++;
      }
    } else if (sk === "speaking_cue_cards") {
      const pool = await contentRepo.getFirstItems("speakingPart2", {
        difficulty: diffFilter,
        limit: 3,
      });
      for (const card of pool) {
        frontSections.push(`
          <div class="q-block">
            <div class="q-meta">Bài ${itemIdx} | Speaking Part 2 Cue Card | ${escHtml(card.category)}</div>
            <div class="q-stim">${escHtml(card.cuePromptEn)}</div>
            <ul>${card.bulletPointsEn.map((b) => `<li>${escHtml(b)}</li>`).join("")}</ul>
            <div class="q-prompt">Ghi chú từ khóa 1 phút:</div>
            <div class="write-lines">${Array.from({ length: 3 }).map(() => `<div class="write-line"></div>`).join("")}</div>
          </div>
        `);
        answerSections.push(`
          <div class="ans-block">
            <strong>Bài ${itemIdx} (Gợi ý kể chuyện):</strong> ${escHtml(card.storytellingGuideVi)}
          </div>
        `);
        itemIdx++;
      }
    } else if (sk === "personal_errors") {
      const errs = await db.queryAll<{
        original_text: string;
        correction: string;
        explanation_vi: string;
        category: string;
      }>("SELECT * FROM error_notebook WHERE resolved = 0 ORDER BY recurrence_count DESC LIMIT 6");
      for (const err of errs) {
        frontSections.push(`
          <div class="q-block">
            <div class="q-meta">Bài ${itemIdx} | Ôn lỗi cá nhân (${escHtml(err.category)})</div>
            <div class="q-prompt">Sửa lại lỗi đã mắc sau đây:</div>
            <div class="q-stim">${escHtml(err.original_text)}</div>
            <div class="write-line"></div>
          </div>
        `);
        answerSections.push(`
          <div class="ans-block">
            <strong>Bài ${itemIdx}:</strong> ${escHtml(err.correction)}
            <div class="ans-exp">${escHtml(err.explanation_vi)}</div>
          </div>
        `);
        itemIdx++;
      }
    }
  }

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<title>IELTS Pathway 7.5 Printable Workbook</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #1c1f22; font-size: 12px; line-height: 1.5; }
  h1 { font-size: 18px; margin: 0 0 4px 0; color: #274C3D; }
  .subtitle { font-size: 11px; color: #555c65; margin-bottom: 14px; border-bottom: 1px solid #ccc; padding-bottom: 8px; }
  .q-block { margin-bottom: 14px; padding: 10px; border: 1px solid #ddd7ca; border-radius: 4px; page-break-inside: avoid; }
  .q-meta { font-size: 10px; font-weight: 700; color: #213A56; margin-bottom: 4px; }
  .q-prompt { font-weight: 600; margin-bottom: 4px; }
  .q-stim { margin-bottom: 6px; }
  .q-opts { font-size: 11px; margin-top: 4px; }
  .rd-p { font-size: 11px; margin: 4px 0; }
  .write-line { border-bottom: 1px dashed #aaa; height: 22px; margin-top: 4px; }
  .page-break { page-break-before: always; }
  .ans-block { margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #eee; page-break-inside: avoid; }
  .ans-exp { font-size: 11px; color: #4b525a; margin-top: 2px; }
</style>
</head>
<body>
  <h1>IELTS Pathway 7.5 | Phiếu bài tập in A4</h1>
  <div class="subtitle">Kỹ năng: ${escHtml(skills.join(", "))} | Ngày tạo: ${new Date().toISOString().slice(0, 10)} | Mặt trước: Đề bài & không gian viết | Mặt sau: Đáp án & giải thích</div>
  ${frontSections.join("") || "<p>Không có bài tập khớp bộ lọc đã chọn.</p>"}
  <div class="page-break"></div>
  <h1>Đáp án và giải thích ngắn gọn</h1>
  <div class="subtitle">Đối chiếu sau khi đã tự làm xong phần mặt trước.</div>
  ${answerSections.join("")}
</body>
</html>`;
}

export function createWorkbookRoutes(contentRepo: ContentStore, db: DbAdapter) {
  const app = new Hono();

  app.post("/preview", async (c) => {
    const body = (await c.req.json()) as WorkbookRequest;
    const html = await buildWorkbookHtml(contentRepo, db, body);
    return c.html(html);
  });

  app.post("/pdf", async (c) => {
    const body = (await c.req.json()) as WorkbookRequest;
    const html = await buildWorkbookHtml(contentRepo, db, body);

    try {
      const isNodeRuntime = typeof process !== "undefined" && Boolean(process.versions?.node);
      if (!isNodeRuntime) {
        throw new Error("No Chromium on edge worker");
      }
      const playwrightPkg = "@playwright/" + "test";
      const { chromium } = (await import(/* @vite-ignore */ playwrightPkg)) as typeof import("@playwright/test");
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "load" });
        const pdfBuffer = await page.pdf({
          format: "A4",
          printBackground: true,
          margin: { top: "14mm", right: "14mm", bottom: "14mm", left: "14mm" },
        });
        return new Response(new Uint8Array(pdfBuffer), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="ielts-pathway-workbook.pdf"`,
          },
        });
      } finally {
        await browser.close();
      }
    } catch {
      return c.json(
        {
          error:
            "Máy chủ hiện chưa cài trình duyệt Chromium để xuất PDF trực tiếp. Hãy dùng nút Xem trước bản in rồi chọn In hoặc Lưu thành PDF trên trình duyệt.",
        },
        503,
      );
    }
  });

  return app;
}
