import crypto from "node:crypto";
import readline from "node:readline";
import { hashPassword } from "../server/auth/authService.js";

function readHiddenOrPipedPassword(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      let data = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk) => {
        data += chunk;
      });
      process.stdin.on("end", () => {
        const firstLine = data.split(/\r?\n/)[0] ?? "";
        resolve(firstLine);
      });
      process.stdin.on("error", reject);
      return;
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    process.stdout.write("Nhap mat khau ca nhan (toi thieu 12 ky tu): ");
    const mutableStdout = process.stdout as unknown as {
      _origWrite?: typeof process.stdout.write;
    };
    const origWrite = process.stdout.write.bind(process.stdout);
    mutableStdout._origWrite = origWrite;

    (process.stdout as unknown as { write: (chunk: unknown) => boolean }).write = () => true;

    rl.question("", (answer) => {
      process.stdout.write = origWrite;
      process.stdout.write("\n");
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  const password = await readHiddenOrPipedPassword();
  if (password.length < 12) {
    console.error("Loi: Mat khau phai dai it nhat 12 ky tu.");
    process.exit(1);
  }
  const passwordHash = hashPassword(password);
  const sessionSecret = crypto.randomBytes(32).toString("hex");
  console.log("Copy 2 dong duoi day vao Render Environment Variables (khong luu vao Git):");
  console.log(`AUTH_PASSWORD_HASH=${passwordHash}`);
  console.log(`SESSION_SECRET=${sessionSecret}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
