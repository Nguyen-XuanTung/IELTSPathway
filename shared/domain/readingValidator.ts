import type { ReadingFullTest, ReadingPassage } from "../schemas/content.js";
import { countIeltsWords, normalizeAnswer } from "../utils/text.js";
import type { ValidationIssue } from "./chartValidator.js";

export function validateReadingPassage(passage: ReadingPassage): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const paragraphMap = new Map<string, string>();
  for (const p of passage.paragraphs) {
    paragraphMap.set(p.label.toUpperCase(), p.text);
  }

  const seenNumbers = new Set<number>();
  for (const q of passage.questions) {
    if (seenNumbers.has(q.number)) {
      issues.push({
        itemId: passage.id,
        field: `questions[${q.id}].number`,
        message: `Duplicate question number ${q.number}.`,
      });
    }
    seenNumbers.add(q.number);

    // Word limit check
    if (q.wordLimit !== undefined) {
      for (const ans of q.acceptedAnswers) {
        const wc = countIeltsWords(ans);
        if (wc > q.wordLimit) {
          issues.push({
            itemId: passage.id,
            field: `questions[${q.id}].acceptedAnswers`,
            message: `Accepted answer '${ans}' has ${wc} words, exceeding wordLimit ${q.wordLimit}.`,
          });
        }
      }
    }

    const isNotGiven = q.acceptedAnswers.some((a) => normalizeAnswer(a) === "not given");

    if (!isNotGiven) {
      if (!q.evidence.paragraphLabel || !q.evidence.exactQuote) {
        issues.push({
          itemId: passage.id,
          field: `questions[${q.id}].evidence`,
          message: "Non-NOT-GIVEN question must specify paragraphLabel and verbatim exactQuote.",
        });
      } else {
        const paraText = paragraphMap.get(q.evidence.paragraphLabel.toUpperCase());
        if (!paraText) {
          issues.push({
            itemId: passage.id,
            field: `questions[${q.id}].evidence.paragraphLabel`,
            message: `Paragraph '${q.evidence.paragraphLabel}' does not exist in passage.`,
          });
        } else {
          const normPara = paraText.replace(/\s+/g, " ");
          const normQuote = q.evidence.exactQuote.replace(/\s+/g, " ").trim();
          if (!normPara.includes(normQuote)) {
            issues.push({
              itemId: passage.id,
              field: `questions[${q.id}].evidence.exactQuote`,
              message: `Exact quote '${normQuote.slice(0, 60)}...' not found verbatim in paragraph ${q.evidence.paragraphLabel}.`,
            });
          }
        }
      }
    }
  }

  return issues;
}

export function validateReadingFullTest(
  test: ReadingFullTest,
  passagesById: Map<string, ReadingPassage>,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const uniqueIds = new Set(test.passageIds);
  if (uniqueIds.size !== 3) {
    issues.push({
      itemId: test.id,
      field: "passageIds",
      message: "Reading full test must contain 3 distinct passages.",
    });
  }

  let totalQuestions = 0;
  for (const pid of test.passageIds) {
    const passage = passagesById.get(pid);
    if (!passage) {
      issues.push({
        itemId: test.id,
        field: "passageIds",
        message: `Missing passage '${pid}'.`,
      });
    } else {
      totalQuestions += passage.questions.length;
    }
  }

  if (totalQuestions !== 40) {
    issues.push({
      itemId: test.id,
      field: "totalQuestions",
      message: `Reading full test totals ${totalQuestions} questions across 3 passages, expected 40.`,
    });
  }

  return issues;
}
