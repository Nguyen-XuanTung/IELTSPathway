import fs from "node:fs";
import path from "node:path";
import { LEARNER_SIM_PROFILES, simulateLearnerProfile } from "../shared/domain/learningSimulator.js";

const results = LEARNER_SIM_PROFILES.map((p) => simulateLearnerProfile(p, 180));

console.log("IELTS Pathway 7.5 Multi-Day Simulation Summary (30 / 60 / 90 / 180 days)");
console.log("Disclaimer: Software simulation checks scheduling & throttling logic only; not human efficacy proof.\n");

for (const res of results) {
  const h180 = res.horizons[res.horizons.length - 1]!;
  console.log(
    `- ${res.profileId.padEnd(22)} active180=${String(h180.activeStudyDays).padStart(3)} ` +
      `peakBacklog=${String(h180.peakDueBacklog).padStart(3)} throttledDays=${String(h180.daysThrottled).padStart(3)} ` +
      `avgMin=${String(h180.avgPlannedMinutes).padStart(2)} mastered=${String(h180.vocabTrulyMastered).padStart(3)}/${String(h180.totalVocabStudied).padStart(3)} ` +
      `errResolved=${h180.errorsResolved}/${h180.errorsLogged} bounded=${res.invariants.workloadBounded}`,
  );
  if (!res.invariants.workloadBounded || !res.invariants.throttledWhenBacklogged || !res.invariants.hiatusRecoveryClean) {
    console.error("Simulation invariant failed for", res.profileId, res.invariants);
    process.exit(1);
  }
}

fs.mkdirSync(path.resolve("docs"), { recursive: true });
fs.writeFileSync("docs/simulation-summary.json", JSON.stringify(results, null, 2), "utf-8");
console.log("\nWrote docs/simulation-summary.json successfully.");
