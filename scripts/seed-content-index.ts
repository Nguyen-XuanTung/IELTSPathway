import { createEphemeralContentFtsDb } from "../server/db/adapter.js";
import { ContentRepository } from "../server/db/contentRepository.js";

const ftsDb = createEphemeralContentFtsDb();
const repo = new ContentRepository();
const indexed = repo.rebuildFtsIndex(ftsDb);
console.log(`Built ephemeral FTS5 content index with ${indexed} entries.`);
ftsDb.close();
