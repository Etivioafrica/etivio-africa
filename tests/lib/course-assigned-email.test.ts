import { describe, expect, it } from "vitest";
import { courseAssignedEmail, sampleEmails } from "@/lib/email/templates";
import { templateDef } from "@/lib/email/registry";

describe("course assigned to an author", () => {
  const mail = courseAssignedEmail({ name: "Ada", course: "Intro to Web Design", courseId: "abc-123" });

  it("names the course, greets the author and links to it in Teach", () => {
    expect(mail.subject).toContain("Intro to Web Design");
    expect(mail.html).toContain("Ada");
    expect(mail.html).toContain("/teach/courses/abc-123");
    expect(mail.text).toContain("Draft");
  });

  it("escapes HTML in a course title", () => {
    const bad = courseAssignedEmail({ name: "Ada", course: "<script>alert(1)</script>", courseId: "x" });
    expect(bad.html).not.toContain("<script>alert(1)</script>");
  });

  it("is editable in Admin, Emails, Templates and shows in previews", () => {
    expect(templateDef("course_assigned")).toBeTruthy();
    expect(sampleEmails().some((e) => e.key === "course_assigned")).toBe(true);
  });
});
