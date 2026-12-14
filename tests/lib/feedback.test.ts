import { describe, expect, it } from "vitest";
import { cleanFeedback, matchFaq } from "@/lib/feedback";

describe("cleanFeedback", () => {
  it("keeps a good message and tidies the rest", () => {
    const r = cleanFeedback({ kind: "bug", message: "  The page is slow  ", rating: 4, email: " A@B.co ", page: "/courses/x?token=secret#top", source: "chat", clientId: "ab-12!!" });
    expect(r).toEqual({ ok: { kind: "bug", message: "The page is slow", rating: 4, email: "a@b.co", page: "/courses/x", source: "chat", clientId: "ab-12" } });
  });
  it("falls back on unknown values", () => {
    const r = cleanFeedback({ kind: "nope", message: "Something to say", rating: 9, source: "x" });
    expect(r).toMatchObject({ ok: { kind: "idea", rating: null, source: "page", email: "" } });
  });
  it("refuses a short message and a bad email", () => {
    expect(cleanFeedback({ message: "hi" })).toHaveProperty("error");
    expect(cleanFeedback(null)).toHaveProperty("error");
    expect(cleanFeedback({ message: "A real message", email: "not-an-email" })).toHaveProperty("error");
  });
});

describe("matchFaq", () => {
  it("finds the help answer for a question", () => {
    expect(matchFaq("Is Etivio free to join?")[0]?.q).toBe("Is Etivio free to join?");
  });
  it("returns nothing for an unrelated question", () => {
    expect(matchFaq("what is the weather in Lagos")).toEqual([]);
    expect(matchFaq("")).toEqual([]);
  });
});
