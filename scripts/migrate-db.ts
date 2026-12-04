import { openAppDatabase } from "../server/db/sqlite.js";

async function main() {
  const db = await openAppDatabase();
  try {
    const rows = await db.queryAll<{ version: number; name: string; applied_at: string }>(
      "SELECT version, name, applied_at FROM schema_migrations ORDER BY version ASC",
    );
    console.log(
      `Database ready (mode: ${db.mode}). Applied migrations: ${rows
        .map((r) => `${r.version}:${r.name}`)
        .join(", ")}`,
    );
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
