import fs from "node:fs";
import path from "node:path";

export const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, "utf8")) as T;

export const readBatches = <T>(dir: string): T[] =>
  fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort().flatMap((f) => {
    const j = readJson<T | T[]>(path.join(dir, f));
    return Array.isArray(j) ? j : [j];
  });

export type Write = (file: string, data: unknown) => void;

export function createWriter(root: string): { write: Write; sizes: Map<string, number> } {
  const sizes = new Map<string, number>();
  return {
    sizes,
    write(file, data) {
      const full = path.join(root, file);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      const body = JSON.stringify(data);
      fs.writeFileSync(full, body);
      sizes.set(file, Buffer.byteLength(body));
    },
  };
}
