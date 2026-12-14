import { describe, expect, it } from "vitest";
import { CEO_NAME, coachWelcomeEmail, sampleEmails } from "@/lib/email/templates";
import { TEMPLATES, templateDef } from "@/lib/email/registry";

describe("CEO welcome email for new coaches", () => {
  it("greets the coach by name and is signed by the CEO", () => {
    const mail = coachWelcomeEmail({ name: "Ada" });
    expect(mail.subject).toContain("coaching");
    expect(mail.html).toContain("Ada");
    expect(mail.html).toContain(`${CEO_NAME}, Etivio`);
    expect(mail.text).toContain(`${CEO_NAME}, Etivio`);
    expect(mail.html).toContain("/teach/coaching");
  });

  it("escapes a name that contains HTML", () => {
    const mail = coachWelcomeEmail({ name: "<script>alert(1)</script>" });
    expect(mail.html).not.toContain("<script>alert(1)</script>");
  });

  it("is registered so it can be edited in Admin, Emails, Templates", () => {
    const def = templateDef("coach_welcome");
    expect(def).toBeTruthy();
    expect(TEMPLATES.filter((t) => t.key === "coach_welcome")).toHaveLength(1);
    expect(def?.placeholders.map((p) => p.tag)).toEqual(expect.arrayContaining(["name", "coaching_url"]));
  });

  it("shows up in the admin preview list", () => {
    expect(sampleEmails().some((e) => e.key === "coach_welcome")).toBe(true);
  });
});

describe("The Welcome email is a letter from the CEO", () => {
  it("greets by name, is signed by the CEO and escapes HTML", async () => {
    const { welcomeEmail } = await import("@/lib/email/templates");
    const mail = welcomeEmail({ name: "Ada" });
    expect(mail.subject).toContain("Nnamdi");
    expect(mail.html).toContain("Ada");
    expect(mail.html).toContain(`${CEO_NAME}, Etivio`);
    expect(welcomeEmail({ name: "<script>x</script>" }).html).not.toContain("<script>x</script>");
  });
  it("is still the one registered Welcome template, signed by the CEO", () => {
    expect(TEMPLATES.filter((t) => t.key === "welcome")).toHaveLength(1);
    expect(TEMPLATES.some((t) => t.key === "member_welcome")).toBe(false);
    expect(JSON.stringify(templateDef("welcome")?.starter)).toContain("Nnamdi Obi, Etivio");
  });
});

describe("From the CEO tab", () => {
  it("gathers exactly the CEO letters, which stay app emails", () => {
    const ceo = TEMPLATES.filter((t) => t.from === "ceo").map((t) => t.key).sort();
    expect(ceo).toEqual(["ceo_letter", "coach_welcome", "welcome"]);
    expect(TEMPLATES.filter((t) => t.from === "ceo").every((t) => t.group === "app")).toBe(true);
  });
});

describe("Letter from the CEO (written by hand)", () => {
  it("is a CEO template with a starter letter and a name placeholder", () => {
    const def = templateDef("ceo_letter");
    expect(def?.from).toBe("ceo");
    expect(def?.placeholders.map((p) => p.tag)).toContain("name");
    expect(JSON.stringify(def?.starter)).toContain("Nnamdi Obi, Etivio");
  });
});
