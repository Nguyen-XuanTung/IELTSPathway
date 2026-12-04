import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import readline from "node:readline";
import { hashPasswordPbkdf2 } from "../server/auth/authService.js";

function promptLine(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    if (!hidden) {
      rl.question(question, (ans) => {
        rl.close();
        resolve(ans.trim());
      });
      return;
    }
    process.stdout.write(question);
    const origWrite = process.stdout.write.bind(process.stdout);
    (process.stdout as unknown as { write: (chunk: unknown) => boolean }).write = () => true;
    rl.question("", (ans) => {
      process.stdout.write = origWrite;
      process.stdout.write("\n");
      rl.close();
      resolve(ans);
    });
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

async function main() {
  const username = await promptLine("Nhap ten dang nhap ca nhan (toi thieu 2 ky tu): ", false);
  if (username.length < 2) {
    console.error("Loi: Ten dang nhap qua ngan.");
    process.exit(1);
  }
  const password = await promptLine("Nhap mat khau ca nhan (toi thieu 12 ky tu): ", true);
  if (password.length < 12) {
    console.error("Loi: Mat khau phai dai it nhat 12 ky tu.");
    process.exit(1);
  }
  const confirm = await promptLine("Nhap lai mat khau de xac nhan: ", true);
  if (confirm !== password) {
    console.error("Loi: Mat khau nhap lai khong khop.");
    process.exit(1);
  }

  const passwordHash = await hashPasswordPbkdf2(password);
  const sessionSecret = crypto.randomBytes(32).toString("hex");

  console.log("Dang day AUTH_USERNAME, AUTH_PASSWORD_HASH va SESSION_SECRET len Cloudflare Workers...");
  putSecret("AUTH_USERNAME", username);
  putSecret("AUTH_PASSWORD_HASH", passwordHash);
  putSecret("SESSION_SECRET", sessionSecret);
  console.log("Hoan tat! Ban co the dang nhap vao website ngay bay gio.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
