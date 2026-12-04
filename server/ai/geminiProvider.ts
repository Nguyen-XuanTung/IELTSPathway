import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { TutorMode } from "../../shared/schemas/ai.js";
import type { AIProvider, AiCompletionResult } from "./provider.js";

const SECRETS_PATH = path.resolve("data/.secrets.json");

export function readServerGeminiApiKey(): string | null {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (fs.existsSync(SECRETS_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SECRETS_PATH, "utf-8")) as {
        geminiApiKey?: string;
      };
      if (parsed.geminiApiKey?.trim()) return parsed.geminiApiKey.trim();
    } catch {
      return null;
    }
  }
  return null;
}

export function writeServerGeminiApiKey(apiKey: string | null): void {
  fs.mkdirSync(path.dirname(SECRETS_PATH), { recursive: true });
  if (!apiKey || !apiKey.trim()) {
    if (fs.existsSync(SECRETS_PATH)) {
      fs.unlinkSync(SECRETS_PATH);
    }
    return;
  }
  fs.writeFileSync(
    SECRETS_PATH,
    JSON.stringify({ geminiApiKey: apiKey.trim(), updatedAt: new Date().toISOString() }, null, 2),
    { encoding: "utf-8", mode: 0o600 },
  );
}

export interface GeminiProviderOptions {
  db: DatabaseSync;
  model?: string;
  timeoutMs?: number;
  maxRetries?: number;
  minIntervalMs?: number;
  fetchImpl?: typeof fetch;
}

export class GeminiApiProvider implements AIProvider {
  readonly name = "gemini_api" as const;
  private lastCallAt = 0;
  private model: string;
  private timeoutMs: number;
  private maxRetries: number;
  private minIntervalMs: number;
  private fetchImpl: typeof fetch;

  constructor(private opts: GeminiProviderOptions) {
    this.model = opts.model ?? "gemini-2.5-flash";
    this.timeoutMs = opts.timeoutMs ?? 30000;
    this.maxRetries = opts.maxRetries ?? 2;
    this.minIntervalMs = opts.minIntervalMs ?? 1200;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    const key = readServerGeminiApiKey();
    const profile = this.opts.db
      .prepare("SELECT ai_live_enabled FROM learner_profile WHERE id = 'default'")
      .get() as { ai_live_enabled: number } | undefined;
    return Boolean(key && profile?.ai_live_enabled === 1);
  }

  getMonthlySpendUsd(): number {
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const row = this.opts.db
      .prepare(
        "SELECT COALESCE(SUM(estimated_cost_usd), 0) AS total FROM ai_usage_log WHERE created_at LIKE ?",
      )
      .get(`${monthPrefix}%`) as { total: number };
    return Number(row.total ?? 0);
  }

  getMonthlyBudgetUsd(): number {
    const row = this.opts.db
      .prepare("SELECT ai_budget_monthly_usd FROM learner_profile WHERE id = 'default'")
      .get() as { ai_budget_monthly_usd: number } | undefined;
    return Number(row?.ai_budget_monthly_usd ?? 5);
  }

  async complete(
    systemPrompt: string,
    userPrompt: string,
    mode: TutorMode,
  ): Promise<AiCompletionResult> {
    const apiKey = readServerGeminiApiKey();
    if (!apiKey) {
      throw new Error("Gemini API key chưa được cấu hình ở phía server.");
    }

    const profile = this.opts.db
      .prepare("SELECT ai_live_enabled, ai_budget_monthly_usd FROM learner_profile WHERE id = 'default'")
      .get() as { ai_live_enabled: number; ai_budget_monthly_usd: number } | undefined;

    if (!profile || profile.ai_live_enabled !== 1) {
      throw new Error("Chế độ gọi Gemini API trực tiếp đang tắt trong Cài đặt.");
    }

    const spent = this.getMonthlySpendUsd();
    const budget = Number(profile.ai_budget_monthly_usd ?? 5);
    if (spent >= budget) {
      throw new Error(
        `Đã chạm ngưỡng ngân sách tháng ($${spent.toFixed(4)} / $${budget.toFixed(2)}). Hãy dùng chế độ Gemini Ultra thủ công hoặc điều chỉnh ngân sách.`,
      );
    }

    // Check cache first
    const cacheKey = crypto
      .createHash("sha256")
      .update(`${this.model}|${mode}|${systemPrompt}|${userPrompt}`)
      .digest("hex");

    const cachedRow = this.opts.db
      .prepare("SELECT response_json FROM ai_cache WHERE cache_key = ?")
      .get(cacheKey) as { response_json: string } | undefined;

    if (cachedRow) {
      const parsed = JSON.parse(cachedRow.response_json) as { text: string };
      return {
        text: parsed.text,
        model: this.model,
        promptTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        cached: true,
        provider: "gemini_api",
      };
    }

    // Simple token-bucket / cooldown rate limit
    const elapsed = Date.now() - this.lastCallAt;
    if (elapsed < this.minIntervalMs) {
      await new Promise((r) => setTimeout(r, this.minIntervalMs - elapsed));
    }
    this.lastCallAt = Date.now();

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`;
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.35 },
    });

    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await this.fetchImpl(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body,
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (res.status === 429 || res.status >= 500) {
          if (attempt < this.maxRetries) {
            await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
            continue;
          }
          throw new Error(`Gemini API trả về mã lỗi ${res.status}`);
        }

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 200)}`);
        }

        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };

        const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        if (!text.trim()) {
          throw new Error("Gemini API trả về phản hồi rỗng.");
        }

        const promptTokens = Number(data.usageMetadata?.promptTokenCount ?? 0);
        const outputTokens = Number(data.usageMetadata?.candidatesTokenCount ?? 0);
        // Conservative estimate for flash pricing ($0.15/1M input, $0.60/1M output)
        const estimatedCostUsd = Number(
          ((promptTokens * 0.15 + outputTokens * 0.6) / 1_000_000).toFixed(6),
        );

        const nowIso = new Date().toISOString();
        this.opts.db
          .prepare(
            `INSERT INTO ai_usage_log (id, mode, model, prompt_tokens, output_tokens, estimated_cost_usd, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            `ai-${crypto.randomUUID().slice(0, 8)}`,
            mode,
            this.model,
            promptTokens,
            outputTokens,
            estimatedCostUsd,
            nowIso,
          );

        this.opts.db
          .prepare("INSERT OR REPLACE INTO ai_cache (cache_key, response_json, created_at) VALUES (?, ?, ?)")
          .run(cacheKey, JSON.stringify({ text }), nowIso);

        return {
          text,
          model: this.model,
          promptTokens,
          outputTokens,
          estimatedCostUsd,
          cached: false,
          provider: "gemini_api",
        };
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        if (attempt < this.maxRetries) {
          await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
          continue;
        }
      }
    }

    throw lastErr instanceof Error ? lastErr : new Error("Không thể kết nối Gemini API.");
  }
}
