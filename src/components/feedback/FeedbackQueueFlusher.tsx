"use client";
import { useEffect } from "react";
import { flushFeedbackQueue, queuedCount } from "@/lib/feedback-queue";

// Sends feedback that was written offline, when any page loads with a connection and whenever it comes back.
export function FeedbackQueueFlusher() {
  useEffect(() => {
    const run = () => {
      if (queuedCount() && navigator.onLine) void flushFeedbackQueue();
    };
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, []);
  return null;
}
