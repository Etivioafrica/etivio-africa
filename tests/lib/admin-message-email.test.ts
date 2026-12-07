import { describe, expect, it } from "vitest";
import { adminMessageEmail } from "@/lib/email/templates";

describe("private admin email", () => {
  const mail = adminMessageEmail({ name: "Ada", subject: "About your coaching page", body: "Hi,\n\nYour page looks great.\nPlease add your hours.", sender: "Bukola" });

  it("uses the subject, greets by name and is signed by the sender", () => {
    expect(mail.subject).toBe("About your coaching page");
    expect(mail.html).toContain("Ada");
    expect(mail.html).toContain("Bukola, Etivio");
    expect(mail.text).toContain("Bukola, Etivio");
  });

  it("keeps every line of the message", () => {
    expect(mail.text).toContain("Your page looks great.");
    expect(mail.text).toContain("Please add your hours.");
  });

  it("escapes HTML typed by the admin", () => {
    const bad = adminMessageEmail({ name: "Ada", subject: "Hi", body: "<script>alert(1)</script> and <b>bold</b>", sender: "Bukola" });
    expect(bad.html).not.toContain("<script>alert(1)</script>");
    expect(bad.html).not.toContain("<b>bold</b>");
  });
});
