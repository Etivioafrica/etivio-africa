// About, Notes and Vault (Projects phase 3): types and constants shared by the server and the browser.

// "What it is" is the project's existing `goal`; these are the optional sections next to it.
export const ABOUT_SECTIONS = [
  { key: "goals", label: "Goals", hint: "What does done look like? What are you trying to achieve?" },
  { key: "audience", label: "Who it's for", hint: "The users, the client, or the class this is for." },
  { key: "scope", label: "Scope", hint: "What's in, and what's deliberately left out." },
  { key: "dates", label: "Key dates", hint: "Deadlines, demo days, hand-ins. One per line." },
  { key: "links", label: "Important links", hint: "Designs, repositories, documents. One per line." },
] as const;
export type AboutKey = (typeof ABOUT_SECTIONS)[number]["key"];
export type About = Partial<Record<AboutKey, string>>;

export type Note = {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  private: boolean;
  hidden: boolean;
  milestoneId: string | null;
  milestoneTitle: string | null;
  authorId: string | null;
  authorName: string;
  editorName: string | null;
  updatedAt: string;
  createdAt: string;
};

export type VaultKind = "login" | "api" | "env" | "file";
export const VAULT_KINDS: { value: VaultKind; label: string; secret: string }[] = [
  { value: "login", label: "Login", secret: "Password" },
  { value: "api", label: "API key", secret: "Key" },
  { value: "env", label: "Environment settings", secret: "Settings (KEY=value, one per line)" },
  { value: "file", label: "File", secret: "" },
];
export const isVaultKind = (v: string): v is VaultKind => VAULT_KINDS.some((k) => k.value === v);

export type VaultItem = {
  id: string;
  kind: VaultKind;
  label: string;
  url: string;
  username: string;
  note: string;
  hasSecret: boolean;
  fileName: string | null;
  fileSize: number | null;
  createdBy: string | null;
  createdByName: string;
  updatedAt: string;
};

export type VaultLog = { id: string; action: string; itemLabel: string; userName: string; at: string };
