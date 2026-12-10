import { describe, expect, it } from "vitest";
import { AGREEMENT_FIELDS, DEFAULT_AGREEMENT, fillAgreement, isOnboardRole, isStep, youtubeId } from "@/lib/onboarding";

describe("youtubeId", () => {
  it("reads the common YouTube link shapes", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });

  it("ignores anything that isn't YouTube", () => {
    expect(youtubeId("https://vimeo.com/123456")).toBeNull();
    expect(youtubeId("https://evil-youtube.com/watch?v=abc")).toBeNull();
    expect(youtubeId("not a url")).toBeNull();
    expect(youtubeId(null)).toBeNull();
  });
});

describe("agreement", () => {
  it("fills in the commission everywhere it appears", () => {
    expect(fillAgreement("Etivio keeps {commission}%. Again {commission}%.", { commission: "20" })).toBe("Etivio keeps 20%. Again 20%.");
    expect(fillAgreement(DEFAULT_AGREEMENT.coach, { commission: "15" })).not.toContain("{commission}");
  });

  it("names the tutor and leaves unknown placeholders alone", () => {
    const text = fillAgreement(DEFAULT_AGREEMENT.tutor, { tutor_name: "Ada Okafor", tutor_share: "50", commission: "50", date: "10 December 2026" });
    expect(text).toContain("**Ada Okafor**");
    expect(text).toContain("50% to the Tutor and 50% to Etivio");
    expect(text).toContain("made on 10 December 2026");
    expect(fillAgreement("Hi {nobody}", {})).toBe("Hi {nobody}");
  });

  it("uses only placeholders the platform knows", () => {
    const used = new Set([...DEFAULT_AGREEMENT.tutor.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]));
    for (const key of used) expect(AGREEMENT_FIELDS as readonly string[]).toContain(key);
  });

  it("only knows tutor and coach onboarding", () => {
    expect(isOnboardRole("tutor")).toBe(true);
    expect(isOnboardRole("coach")).toBe(true);
    expect(isOnboardRole("super_admin")).toBe(false);
    expect(isStep("agreement")).toBe(true);
    expect(isStep("done")).toBe(false);
  });
});
