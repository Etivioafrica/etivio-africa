import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Project vault secrets are encrypted with AES-256-GCM before they reach the database. The key lives only in the
// VAULT_KEY setting (32 random bytes, base64). Stored as "iv.tag.ciphertext", each part base64.

function key() {
  const raw = process.env.VAULT_KEY;
  const buf = raw ? Buffer.from(raw, "base64") : null;
  if (!buf || buf.length !== 32) throw new Error("VAULT_KEY is missing or not 32 bytes.");
  return buf;
}

export const vaultReady = () => {
  try {
    key();
    return true;
  } catch {
    return false;
  }
};

export function sealSecret(plain: string) {
  if (!plain) return "";
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

export function openSecret(sealed: string) {
  if (!sealed) return "";
  const [iv, tag, data] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString("utf8");
}
