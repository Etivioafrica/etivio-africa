// Types and constants for communities that client components can import too (communities.ts is server-only).

export type JoinMode = "open" | "request" | "course" | "invite";
export type Membership = { role: "owner" | "moderator" | "member"; status: "active" | "pending" | "banned"; muted?: boolean } | null;

export const JOIN_LABEL: Record<JoinMode, string> = {
  open: "Anyone can join",
  request: "Request to join",
  course: "For students of a course",
  invite: "Invite only",
};

export type CommunityCard = { id: string; slug: string; name: string; description: string | null; coverUrl: string | null; joinMode: JoinMode; isOfficial: boolean; members: number; courseTitle: string | null; mine: Membership };

export const CATEGORIES = [
  { id: "discussion", label: "Discussion" },
  { id: "question", label: "Question" },
  { id: "win", label: "Win" },
  { id: "resource", label: "Resource" },
  // Only the owner and moderators can post these; every member is notified.
  { id: "announcement", label: "Announcement" },
] as const;
export type Category = (typeof CATEGORIES)[number]["id"];
export const isCategory = (v: unknown): v is Category => CATEGORIES.some((c) => c.id === v);

export type FeedPost = {
  id: string;
  body: string;
  image: string | null;
  category: Category;
  topic: string | null;
  pendingReview: boolean;
  pinned: boolean;
  hidden: boolean;
  createdAt: string;
  editedAt: string | null;
  comments: number;
  likes: number;
  liked: boolean;
  author: { id: string | null; name: string; avatar: string | null; role?: "owner" | "moderator" | "member" };
};

export const FEED_PAGE = 20;

// What the feed is narrowed to: a post type, one of the owner's topics, a search, or the week's top posts.
export type FeedFilter = { category?: Category; topic?: string; q?: string; top?: boolean };
export const MAX_TOPICS = 8;

export type MemberRow = { userId: string; name: string; avatar: string | null; role: "owner" | "moderator" | "member"; joinedAt: string };
