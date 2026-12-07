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
