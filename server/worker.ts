import type { D1Database, Fetcher } from "@cloudflare/workers-types";
import { createApiApp } from "./app.js";
import { D1CloudAdapter } from "./db/d1Adapter.js";
import { D1ContentRepository } from "./db/d1ContentRepository.js";

export interface WorkerEnv {
  DB: D1Database;
  ASSETS: Fetcher;
  NODE_ENV?: string;
  AUTH_REQUIRED?: string;
  AUTH_USERNAME?: string;
  AUTH_PASSWORD_HASH?: string;
  SESSION_SECRET?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  CF_ACCESS_ALLOWED_EMAIL?: string;
  GEMINI_API_KEY?: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (
      url.pathname.startsWith("/_translations/") ||
      url.pathname.startsWith("/_playbook/") ||
      url.pathname.startsWith("/_discovery/")
    ) {
      return new Response("Not Found", { status: 404 });
    }

    if (url.pathname.startsWith("/api/")) {
      const db = new D1CloudAdapter(env.DB);
      const contentRepo = new D1ContentRepository(env.DB);
      const authEnv: Record<string, string | undefined> = {
        NODE_ENV: env.NODE_ENV ?? "production",
        CF_WORKER: "true",
        DB_MODE: "cloudflare_d1",
        AUTH_REQUIRED: env.AUTH_REQUIRED ?? "true",
        AUTH_USERNAME: env.AUTH_USERNAME,
        AUTH_PASSWORD_HASH: env.AUTH_PASSWORD_HASH,
        SESSION_SECRET: env.SESSION_SECRET,
        CF_ACCESS_TEAM_DOMAIN: env.CF_ACCESS_TEAM_DOMAIN,
        CF_ACCESS_AUD: env.CF_ACCESS_AUD,
        CF_ACCESS_ALLOWED_EMAIL: env.CF_ACCESS_ALLOWED_EMAIL,
        GEMINI_API_KEY: env.GEMINI_API_KEY,
      };
      const translationLoader = async (relPath: string): Promise<unknown | null> => {
        const cleanPath = relPath.replace(/^\/+/, "");
        const assetUrl = new URL(`/_translations/${cleanPath}`, request.url);
        const res = await env.ASSETS.fetch(new Request(assetUrl));
        if (!res.ok) return null;
        return res.json();
      };
      const playbookLoader = async (relPath: string): Promise<unknown | null> => {
        const cleanPath = relPath.replace(/^\/+/, "");
        const assetUrl = new URL(`/_playbook/${cleanPath}`, request.url);
        const res = await env.ASSETS.fetch(new Request(assetUrl));
        if (!res.ok) return null;
        return res.json();
      };
      const discoveryLoader = async (relPath: string): Promise<unknown | null> => {
        const cleanPath = relPath.replace(/^\/+/, "");
        const assetUrl = new URL(`/_discovery/${cleanPath}`, request.url);
        const res = await env.ASSETS.fetch(new Request(assetUrl));
        if (!res.ok) return null;
        return res.json();
      };
      const app = createApiApp({
        db,
        contentRepo,
        authEnv,
        translationLoader,
        playbookLoader,
        discoveryLoader,
      });
      return app.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
