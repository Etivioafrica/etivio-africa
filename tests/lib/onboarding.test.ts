import { describe, expect, it } from "vitest";
import { DEFAULT_AGREEMENT, fillAgreement, isOnboardRole, isStep, youtubeId } from "@/lib/onboarding";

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
    expect(fillAgreement("Etivio keeps {commission}%. Again {commission}%.", 20)).toBe("Etivio keeps 20%. Again 20%.");
    expect(fillAgreement(DEFAULT_AGREEMENT.tutor, 25)).toContain("Etivio keeps 25%");
    expect(fillAgreement(DEFAULT_AGREEMENT.coach, 15)).not.toContain("{commission}");
  });

  it("only knows tutor and coach onboarding", () => {
    expect(isOnboardRole("tutor")).toBe(true);
    expect(isOnboardRole("coach")).toBe(true);
    expect(isOnboardRole("super_admin")).toBe(false);
    expect(isStep("agreement")).toBe(true);
    expect(isStep("done")).toBe(false);
  });
});
