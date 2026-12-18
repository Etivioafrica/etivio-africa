// Shared by the server and the browser: how answers to a Highway question are labelled and ranked.
import type { CampusComment } from "@/lib/data/campus";

export type AnswerLabel = "experience" | "source" | "opinion";

export const ANSWER_LABELS: { value: AnswerLabel; label: string; hint: string }[] = [
  { value: "experience", label: "Personal experience", hint: "Something you did or saw yourself" },
  { value: "source", label: "Source-backed", hint: "Add a link to where it comes from" },
  { value: "opinion", label: "Opinion", hint: "What you think" },
];

export const labelName = (v: string | null) => ANSWER_LABELS.find((l) => l.value === v)?.label ?? null;

// Accepted first, then most useful votes, then source-backed, then newest. Nothing can pay to move up.
export function rankAnswers(list: CampusComment[], acceptedId: string | null) {
  return [...list].sort(
    (a, b) =>
      Number(b.id === acceptedId) - Number(a.id === acceptedId) ||
      b.useful - a.useful ||
      Number(b.label === "source") - Number(a.label === "source") ||
      Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

export const ANSWER_RULE = "Criticise claims, not people.";
