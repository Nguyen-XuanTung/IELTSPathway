import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { hashPasswordPbkdf2 } from "../server/auth/authService.js";

const PROD_URL = "https://ielts-pathway.hanpath.workers.dev";

function readPlainLine(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (ans) => {
      rl.close();
      resolve(ans.trim());
    });
  });
}

function readHiddenLine(question: string): Promise<string> {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
    return new Promise((resolve, reject) => {
      process.stdout.write(question);
      let data = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk: string) => {
        data += chunk;
      });
      process.stdin.on("end", () => {
        resolve((data.split(/\r?\n/)[0] ?? "").trimEnd());
      });
      process.stdin.on("error", reject);
      process.stdin.resume();
    });
  }

  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setEncoding("utf8");
    stdin.setRawMode(true);
    stdin.resume();

    const chars: string[] = [];

    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
    };

    const onData = (chunk: string) => {
      if (chunk.startsWith("\x1b")) {
        return;
      }
      for (const ch of chunk) {
        if (ch === "\u0003") {
          cleanup();
          process.stdout.write("\nDa huy thiet lap.\n");
          process.exit(130);
        }
        if (ch === "\r" || ch === "\n") {
          cleanup();
          process.stdout.write("\n");
          resolve(chars.join(""));
          return;
        }
        if (ch === "\b" || ch === "\x7f") {
          if (chars.length > 0) {
            chars.pop();
            process.stdout.write("\b \b");
          }
          continue;
        }
        const code = ch.codePointAt(0) ?? 0;
        if (code >= 32) {
          chars.push(ch);
          process.stdout.write("*");
        }
      }
    };

    stdin.on("data", onData);
  });
}

function putSecret(name: string, value: string): void {
  const res = spawnSync("npx", ["wrangler", "secret", "put", name], {
    input: `${value}\n`,
    encoding: "utf-8",
    stdio: ["pipe", "inherit", "inherit"],
    shell: process.platform === "win32",
  });
  if (res.status !== 0) {
    throw new Error(`Không thể lưu secret ${name} lên Cloudflare Workers.`);
  }
}

async function waitForAuthConfigured(baseUrl: string): Promise<boolean> {
  for (let i = 0; i < 8; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/auth/status`);
      if (res.ok) {
        const data = (await res.json()) as { configured?: boolean };
        if (data.configured === true) {
          return true;
        }
      }
    } catch {
      // ignore transient network check during edge propagation
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

async function main() {
  console.log("=== Cau hinh tai khoan ca nhan IELTS Pathway 7.5 ===");
  console.log(`Dich trien khai: ${PROD_URL}\n`);

  const username = await readPlainLine("Nhap ten dang nhap ca nhan (toi thieu 2 ky tu): ");
  if (username.length < 2) {
    console.error("Loi: Ten dang nhap qua ngan.");
    process.exit(1);
  }

  const password = await readHiddenLine("Nhap mat khau ca nhan (toi thieu 12 ky tu, hien *): ");
  if (password.length < 12) {
    console.error("Loi: Mat khau phai dai it nhat 12 ky tu.");
    process.exit(1);
  }

  const confirm = await readHiddenLine("Nhap lai mat khau de xac nhan: ");
  if (confirm !== password) {
    console.error("Loi: Mat khau nhap lai khong khop.");
    process.exit(1);
  }

  const passwordHash = await hashPasswordPbkdf2(password);
  const sessionSecret = crypto.randomBytes(32).toString("hex");

  console.log("\nDang day AUTH_USERNAME, AUTH_PASSWORD_HASH va SESSION_SECRET len Cloudflare Workers...");
  putSecret("AUTH_USERNAME", username);
  putSecret("AUTH_PASSWORD_HASH", passwordHash);
  putSecret("SESSION_SECRET", sessionSecret);

  console.log("\nDang cho Cloudflare Workers kich hoat cau hinh xac thuc...");
  const ready = await waitForAuthConfigured(PROD_URL);
  if (!ready) {
    console.error("Canh bao: /api/auth/status chua kip bao configured=true. Thu chay npm run verify:prod sau vai giay.");
    process.exit(1);
  }

  console.log("Dang kiem tra dang nhap, luu tien do, dong bo mobile va dang xuat tren URL production...");
  const verifyRes = spawnSync("npm", ["run", "verify:prod"], {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      PROD_URL,
      PROD_USERNAME: username,
      PROD_PASSWORD: password,
      PROD_SCREENSHOT_DIR: path.join(os.tmpdir(), "ielts-prod-verify"),
    },
  });

  if (verifyRes.status !== 0) {
    console.error("Loi khi chay kiem tra production. Vui long kiem tra thong bao phia tren.");
    process.exit(verifyRes.status ?? 1);
  }

  console.log(`\nHoan tat! Website da san sang cho ban dang nhap va hoc ngay tai: ${PROD_URL}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
