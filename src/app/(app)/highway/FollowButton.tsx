"use client";
import { useState, useTransition } from "react";
import { Check, Plus } from "lucide-react";
import { toggleFollow } from "./actions";

// Follow / Following toggle used on posts and in "People to follow".
export function FollowButton({ userId, following, small = true }: { userId: string; following: boolean; small?: boolean }) {
  const [on, setOn] = useState(following);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={`et-cps-follow${on ? " is-on" : ""}${small ? "" : " is-lg"}`}
      onClick={() =>
        start(async () => {
          const res = await toggleFollow(userId);
          if (res.following !== undefined) setOn(res.following);
        })
      }
    >
      {on ? <Check size={14} /> : <Plus size={14} />} {on ? "Following" : "Follow"}
    </button>
  );
}
