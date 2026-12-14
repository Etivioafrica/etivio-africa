import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/admin", () => ({ requireAdmin: vi.fn(async () => ({ admin: { id: "a1", email: "ceo@x.co" }, db: {} })), audit: vi.fn(async () => {}) }));
vi.mock("@/lib/email/recipients", () => ({ recipient: vi.fn() }));
vi.mock("@/lib/email/send", () => ({ sendEmail: vi.fn(async () => ({ ok: true })) }));

import { recipient } from "@/lib/email/recipients";
import { sendEmail } from "@/lib/email/send";
import { audit } from "@/lib/admin";
import { sendLetterToUser } from "@/app/admin/(panel)/emails/templates/actions";

const html = "<p>Hi {{name}}</p>";
beforeEach(() => vi.clearAllMocks());

describe("sendLetterToUser", () => {
  it("sends the editor's design to the person, with their name", async () => {
    vi.mocked(recipient).mockResolvedValue({ userId: "u1", email: "ada@x.co", name: "Ada" } as never);
    const res = await sendLetterToUser("welcome", "u1", { subject: "A note", html });
    expect(res.ok).toContain("ada@x.co");
    expect(vi.mocked(sendEmail).mock.calls[0][0]).toMatchObject({ to: "ada@x.co", userId: "u1", kind: "ceo_letter", ref: "welcome", subject: "A note" });
    expect(vi.mocked(sendEmail).mock.calls[0][0].html).toContain("Hi Ada");
    expect(audit).toHaveBeenCalled();
  });
  it("only sends the CEO letters", async () => {
    const res = await sendLetterToUser("enrolled", "u1", { subject: "x", html });
    expect(res.error).toBeTruthy();
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it("refuses someone with no active account", async () => {
    vi.mocked(recipient).mockResolvedValue(null);
    expect((await sendLetterToUser("welcome", "u2", { subject: "x", html })).error).toBeTruthy();
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
