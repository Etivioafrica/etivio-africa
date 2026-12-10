// Tutor and coach onboarding: the steps, the default agreement text and the how-to guides. Pure data, safe anywhere.
// The server side (reading and saving progress) lives in lib/data/onboarding.ts.

export const ONBOARD_ROLES = ["tutor", "coach"] as const;
export type OnboardRole = (typeof ONBOARD_ROLES)[number];
export const isOnboardRole = (r: string): r is OnboardRole => (ONBOARD_ROLES as readonly string[]).includes(r);

export const STEPS = [
  { key: "profile", label: "Your profile", sub: "Who you are and what you know" },
  { key: "payout", label: "Get paid", sub: "Where your earnings go" },
  { key: "agreement", label: "Agreement", sub: "Read and sign" },
  { key: "learn", label: "How Etivio works", sub: "A quick walkthrough" },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];
export const isStep = (s: string): s is StepKey => STEPS.some((x) => x.key === s);

export const ROLE_WORD: Record<OnboardRole, string> = { tutor: "tutor", coach: "coach" };

// Used when the admin hasn't written their own agreement in Settings → Onboarding. {commission} is filled with the
// live commission for the role.
export const DEFAULT_AGREEMENT: Record<OnboardRole, string> = {
  tutor: `ETIVIO TUTOR AGREEMENT

This agreement is between Etivio Africa ("Etivio") and you, the tutor. By signing it you agree to the terms below.

1. Your content
You keep ownership of the courses, books and other products you create. You give Etivio the right to host, show, promote and sell them on Etivio for as long as they are published. You confirm you have the rights to everything you upload, including videos, images, music and documents.

2. Review and quality
Every course and product is reviewed before it goes live. Etivio may ask for changes, decline content, or unpublish content that breaks these terms or Etivio's community rules.

3. Pricing and earnings
You suggest a price for each course or product. For every sale, Etivio keeps {commission}% as its commission and the rest is credited to your Etivio earnings. Sales made through your own author link may follow a different split, shown in your Teach dashboard.

4. Payouts
Earnings become available to withdraw after a short holding period, to allow for refunds. You can withdraw to the Nigerian bank account you add in your settings. You are responsible for any taxes on your earnings.

5. Refunds
If a learner is refunded, the matching earnings are removed from your balance.

6. Conduct
You agree to treat learners with respect, answer their questions in good faith, and not take payments for Etivio courses outside Etivio.

7. Ending the agreement
You can stop teaching at any time by unpublishing your content. Etivio can end this agreement if you break these terms. Earnings already available will still be paid out.

8. Changes
Etivio may update these terms. If it does, you will be asked to read and sign the new version.`,
  coach: `ETIVIO COACH AGREEMENT

This agreement is between Etivio Africa ("Etivio") and you, the coach. By signing it you agree to the terms below.

1. Your sessions
You set your own hours, session length and price. Learners can only book times you have marked as free.

2. Review and quality
Your coach page is reviewed before it goes live. Etivio may ask for changes or pause your page if it breaks these terms or Etivio's community rules.

3. Earnings
For every paid session, Etivio keeps {commission}% as its commission and the rest is credited to your Etivio earnings once the session time has passed.

4. Payouts
You can withdraw your earnings to the Nigerian bank account you add in your settings. You are responsible for any taxes on your earnings.

5. Cancellations and no-shows
If you cancel a session, the learner gets their money back in full. Repeated cancellations or missed sessions may lead to your page being paused.

6. Conduct
You agree to be on time, treat learners with respect, keep what they share with you private, and not take payments for Etivio sessions outside Etivio.

7. Ending the agreement
You can stop coaching at any time by unpublishing your page. Etivio can end this agreement if you break these terms. Earnings already available will still be paid out.

8. Changes
Etivio may update these terms. If it does, you will be asked to read and sign the new version.`,
};

export const fillAgreement = (text: string, commission: number) => text.replaceAll("{commission}", String(commission));

export type Guide = { title: string; body: string; steps?: string[] };

export const GUIDES: Record<OnboardRole, Guide[]> = {
  tutor: [
    {
      title: "Courses, books and products",
      body: "A course is a set of lessons learners work through, with progress tracking and a certificate. A book is an e-book or physical book you sell. A product is anything else people download, like templates, guides or worksheets. You can sell all three from one account.",
    },
    {
      title: "Create your first course",
      body: "From your Teach dashboard, choose New course.",
      steps: ["Give it a clear title and a one-line summary.", "Upload a cover image, 1600 × 900 pixels.", "Pick a category and level, then set your price (or make it free)."],
    },
    {
      title: "Add topics and lessons",
      body: "Topics group your lessons, like chapters in a book.",
      steps: [
        "Add a topic, then add lessons inside it.",
        "For each lesson pick a type: Video, Text or File.",
        "Attach notes, images or downloadable files (like a PDF) to any lesson.",
      ],
    },
    {
      title: "Add a book or product",
      body: "Go to Products in Teach and choose what you're selling.",
      steps: ["Upload the file buyers will download, or set it up as a physical book.", "Add a cover, description and price.", "You can offer pre-orders and pay-what-you-want pricing."],
    },
    {
      title: "Submit for review",
      body: "When it's ready, submit it. Our team checks it, usually within a day, then it goes live on Etivio. If something needs fixing we'll tell you exactly what.",
    },
    {
      title: "Get paid",
      body: "Every sale shows in Earnings. Once the holding period ends you can withdraw to your bank account.",
    },
  ],
  coach: [
    {
      title: "Set up your coach page",
      body: "Go to Coaching in Teach and fill in your profile.",
      steps: ["Write a headline and a short bio learners will read before booking.", "Add the topics you coach on.", "Choose a session length and your price per session."],
    },
    {
      title: "Set your hours",
      body: "Add the days and times you're free each week, and block out days off. Learners can only book those times, and two sessions never overlap.",
    },
    {
      title: "Publish",
      body: "Publish your page when your profile and hours are ready. Our team may check it before it's shown to everyone.",
    },
    {
      title: "Run your sessions",
      body: "Booked sessions show in Teach with the learner's note. Bookings, payments, reminders and the call link are handled for you.",
    },
    {
      title: "Get paid",
      body: "Your share of each session shows in Earnings once the session time has passed. Withdraw to your bank account from there.",
    },
  ],
};

// "https://youtu.be/abc", "https://www.youtube.com/watch?v=abc", "/embed/abc" or "/shorts/abc" → "abc".
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (!/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) return null;
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{6,})/);
    return m ? m[2] : null;
  } catch {
    return null;
  }
}
