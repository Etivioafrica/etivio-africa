import { featureOnForVisitor } from "@/lib/data/features";
import { FeedbackChat } from "./FeedbackChat";

// The chat box, unless an admin has switched it off (Settings → Features).
export async function ChatGate() {
  return (await featureOnForVisitor("feedback_chat")) ? <FeedbackChat /> : null;
}
