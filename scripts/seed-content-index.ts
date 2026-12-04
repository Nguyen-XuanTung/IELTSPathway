import { openAppDatabase } from "../server/db/sqlite.js";
import { ContentRepository } from "../server/db/contentRepository.js";

const db = openAppDatabase();
const repo = new ContentRepository();
const indexed = repo.rebuildFtsIndex(db);
console.log(`Seeded FTS5 content index with ${indexed} entries.`);
db.close();
