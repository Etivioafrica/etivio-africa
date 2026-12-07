import { render, type EmailContent } from "./layout";
import { siteUrl } from "./site";

// Every email's wording, as pure functions: data in, subject + HTML + text out. notify.ts fills them with real data
// and sends; the admin Templates page and the Supabase template build render them with samples.

export type Rendered = { subject: string; html: string; text: string };

const build = (subject: string, content: EmailContent): Rendered => ({ subject, ...render(content) });
const excerpt = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function welcomeEmail({ name }: { name: string }) {
  return build("Welcome to Etivio", {
    preheader: "Your account is ready. Here's how to get the most out of Etivio.",
    banner: "welcome",
    heading: "Welcome to Etivio",
    greeting: name,
    blocks: [
      { p: "Your account is ready. Etivio is where you learn practical skills from instructors across Africa, at your own pace. Here's how to get going:" },
      { list: ["Browse courses and enroll in one that fits your goal", "Learn a little each week and keep your streak going", "Finish a course to earn a certificate anyone can verify"] },
    ],
    cta: { label: "Browse courses", url: `${siteUrl()}/learn/browse` },
    reason: "You're getting this because you created an Etivio account. Need a hand? Just reply to this email.",
  });
}

// A private note an admin writes to one person from Admin → Users. The text is escaped; blank lines make new paragraphs.
export function adminMessageEmail({ name, subject, body, sender }: { name: string; subject: string; body: string; sender: string }) {
  const paragraphs = body.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  return build(subject, {
    preheader: excerpt(paragraphs[0] ?? subject, 110),
    banner: "support_reply",
    heading: subject,
    greeting: name,
    blocks: [...paragraphs.map((p) => ({ p })), { p: "Warm regards," }, { p: `${sender}, Etivio` }],
    cta: { label: "Open Etivio", url: siteUrl() },
    reason: "You're getting this because the Etivio team wrote to you directly. You can reply to this email.",
  });
}

// To someone a tutor or admin added to a course by email (for example a student taught offline) who has no Etivio
// account yet. Signing up with this address enrolls them automatically. `note` is the tutor's own optional message.
export function courseInviteEmail({ name, course, inviter, note, signupUrl }: { name: string | null; course: string; inviter: string; note: string | null; signupUrl: string }) {
  const paragraphs = (note ?? "").split(/\n+/).map((p) => p.trim()).filter(Boolean);
  return build(`${inviter} added you to ${course} on Etivio`, {
    preheader: `Your place in ${course} is waiting. Create your free Etivio account to start.`,
    banner: "invite",
    heading: "Your course is waiting",
    ...(name ? { greeting: name } : {}),
    blocks: [
      { p: `${inviter} has given you access to ${course} on Etivio. Create your free account with this email address and the course will be in your dashboard straight away. There's nothing to pay.` },
      ...paragraphs.map((p) => ({ quote: p })),
      { list: ["Click the button below and sign up with this same email address", "Confirm your email from the message we send you", "Open My courses and start learning"] },
      { p: "Already have an Etivio account with this email? Just sign in at etivio.co/login and the course will be there." },
    ],
    info: { title: course, rows: [["Added by", inviter], ["Price", "Free for you"]] },
    cta: { label: "Create my account", url: signupUrl },
    reason: `You're getting this because ${inviter} added your email address to a course on Etivio. If you weren't expecting it, you can ignore this email.`,
  });
}

// An email an admin sends to a group (Admin › Emails › Send to a group). The text is escaped; blank lines make new
// paragraphs.
export function broadcastEmail({ name, subject, body, ctaLabel, ctaUrl }: { name: string | null; subject: string; body: string; ctaLabel?: string | null; ctaUrl?: string | null }) {
  const paragraphs = body.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  return build(subject, {
    preheader: excerpt(paragraphs[0] ?? subject, 110),
    banner: "announcement",
    heading: subject,
    ...(name ? { greeting: name } : {}),
    // The layout signs off as the Etivio team; the sender's name goes in the inbox preview instead of a second sign-off.
    blocks: paragraphs.map((p) => ({ p })),
    cta: ctaLabel && ctaUrl ? { label: ctaLabel, url: ctaUrl } : { label: "Open Etivio", url: siteUrl() },
    reason: "You're getting this because you're part of Etivio. You can reply to this email.",
  });
}

// A personal note from the CEO, sent once when someone creates their coach profile.
export const CEO_NAME = "Nnamdi Obi";
// A personal note from the CEO, sent once to everyone who finishes (or skips) the welcome guide, after the standard welcome.
export function memberWelcomeEmail({ name }: { name: string }) {
  return build(`A note from ${CEO_NAME.split(" ")[0]}, welcome to Etivio`, {
    preheader: "A personal thank you for joining Etivio.",
    banner: "welcome",
    heading: "Welcome to Etivio",
    greeting: name,
    blocks: [
      { p: `I'm ${CEO_NAME.split(" ")[0]}, and I started Etivio so that practical skills are easier to learn and easier to earn from across Africa. Thank you for joining us.` },
      { p: "Start small: pick one course or resource that matches what you want to do next, and finish its first lesson today. Momentum matters more than a perfect plan." },
      { p: "If something is confusing, broken, or missing, tell us. Use the chat box on the site or reply to this email. I read what comes in." },
      { p: "Warm regards," },
      { p: `${CEO_NAME}, Etivio` },
    ],
    cta: { label: "Find something to learn", url: `${siteUrl()}/learn/browse` },
    reason: "You're getting this because you created an Etivio account.",
  });
}

export function coachWelcomeEmail({ name }: { name: string }) {
  return build("A note from Nnamdi, welcome to coaching on Etivio", {
    preheader: "Thank you for joining Etivio as a coach. Here is what to do next.",
    banner: "welcome",
    heading: "Welcome, coach",
    greeting: name,
    blocks: [
      { p: `I'm ${CEO_NAME.split(" ")[0]}, and I'm glad you're here. You've just set up your coaching profile, which tells me you have real experience worth sharing with learners across Africa.` },
      { p: "To start taking bookings:" },
      { list: ["Add your weekly hours so learners can see when you're free", "Check your headline and bio. They are the first thing learners read", "Publish your page when you're ready"] },
      { p: "If anything is unclear, reply to this email or open Support in the app. We want your first session to go well." },
      { p: "Warm regards," },
      { p: `${CEO_NAME}, Etivio` },
    ],
    cta: { label: "Finish setting up", url: `${siteUrl()}/teach/coaching` },
    reason: "You're getting this because you created a coach profile on Etivio.",
  });
}

// `access` is "Lifetime" or the period with its end date, e.g. "6 months (until 27 Apr 2027)".
export function enrolledEmail({ name, course, instructor, courseId, access }: { name: string; course: string; instructor: string | null; courseId: string; access: string }) {
  return build(`You're enrolled: ${course}`, {
    preheader: `You're in. Start ${course} whenever you're ready.`,
    banner: "enrolled",
    heading: "You're enrolled!",
    greeting: name,
    blocks: [{ p: "Great choice. You now have full access to your new course. Work through the lessons in order and mark each one complete, and you'll earn a certificate when you finish." }],
    info: { title: course, rows: [...(instructor ? ([["Instructor", instructor]] as [string, string][]) : []), ["Access", access], ["Certificate", "On completion"]] },
    cta: { label: "Start learning", url: `${siteUrl()}/learn/course/${courseId}` },
    reason: "You're getting this because you enrolled in a course on Etivio.",
  });
}

export function preorderCancelledEmail({ name, product, reason }: { name: string; product: string; reason: string }) {
  return build(`Your pre-order was cancelled: ${product}`, {
    preheader: `${product} won't be released, and you'll be refunded in full.`,
    banner: "receipt",
    heading: "Your pre-order was cancelled",
    greeting: name,
    blocks: [
      { p: `We're sorry: ${product} can't be delivered, so we've cancelled your pre-order and you'll get your money back in full.` },
      { p: `Why: ${reason}` },
      { p: "The part you paid by card or bank goes back to the account you paid with, through Paystack. Paystack says refunds usually arrive within 3 to 10 working days. Any part you paid from your Etivio wallet is already back in your wallet." },
    ],
    info: { title: product, rows: [["Status", "Cancelled, refund on its way"]] },
    cta: { label: "See my library", url: `${siteUrl()}/learn/library` },
    reason: "You're getting this because you pre-ordered this product on Etivio.",
  });
}

export function certificateEmail({ name, course, code }: { name: string; course: string; code: string }) {
  return build(`Your certificate for ${course}`, {
    preheader: `You finished ${course}. Your certificate is ready to share.`,
    banner: "certificate",
    heading: "Congratulations, you did it!",
    greeting: name,
    blocks: [{ p: "You completed every lesson, and your certificate is ready. Anyone can check it's genuine with its ID, so it's ready to add to LinkedIn or your CV." }],
    info: { title: course, rows: [["Certificate ID", code], ["Status", "Verified"]] },
    cta: { label: "View your certificate", url: `${siteUrl()}/certificate/${code}` },
    reason: "You're getting this because you completed a course on Etivio.",
  });
}

export function supportReplyEmail({ name, subject, body }: { name: string; subject: string | null; body: string }) {
  return build("New reply from Etivio support", {
    preheader: excerpt(body, 110),
    banner: "support_reply",
    heading: "You have a new reply",
    greeting: name,
    blocks: [{ p: `The Etivio team replied to your support conversation${subject ? ` about "${subject}"` : ""}:` }, { quote: excerpt(body, 1200) }],
    cta: { label: "Open the conversation", url: `${siteUrl()}/support` },
    reason: "You're getting this because you have support replies turned on.",
    manageLink: true,
  });
}

export function supportResolvedEmail({ name, subject }: { name: string; subject: string | null }) {
  return build("Your support conversation is resolved", {
    preheader: subject ? `We've marked "${excerpt(subject, 60)}" as resolved.` : "We've marked your conversation as resolved.",
    banner: "support_reply",
    heading: "All sorted",
    greeting: name,
    blocks: [
      { p: `The Etivio team marked your support conversation${subject ? ` about "${subject}"` : ""} as resolved. You can still read it any time.` },
      { p: "Need anything else? Start a new conversation from Support and we'll pick it up." },
    ],
    cta: { label: "Go to Support", url: `${siteUrl()}/support` },
    reason: "You're getting this because you have support replies turned on.",
    manageLink: true,
  });
}

// Course reviews by default; product reviews pass their own `url` and `cta`.
export function reviewReplyEmail({ name, course, courseId, reply, url, cta }: { name: string; course: string; courseId: string; reply: string; url?: string; cta?: string }) {
  return build(`Reply to your review of ${course}`, {
    preheader: `Etivio replied to your review of ${course}.`,
    banner: "review_reply",
    heading: "We replied to your review",
    greeting: name,
    blocks: [{ p: `Thank you for reviewing ${course}. Feedback like yours helps us make Etivio better. Here's our reply:` }, { quote: reply }],
    cta: { label: cta ?? "Back to the course", url: url ?? `${siteUrl()}/learn/course/${courseId}` },
    reason: "You're getting this because you have course updates turned on.",
    manageLink: true,
  });
}

const ROLE_NAMES: Record<string, string> = { tutor: "tutor", coach: "coach", event_manager: "event manager", community_owner: "community owner" };
const article = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function applicationEmail({ name, role, approved, note }: { name: string; role: string; approved: boolean; note: string | null }) {
  const r = ROLE_NAMES[role] ?? role.replace(/_/g, " ");
  const a = article(r);
  const noteBlock = note ? [{ p: "A note from the team:" }, { quote: note }] : [];
  const onboard = role === "tutor" || role === "coach";
  return approved
    ? build(`You're approved as an Etivio ${r}`, {
        preheader: `You can now create on Etivio as ${a} ${r}.`,
        banner: "application_approved",
        heading: `Welcome aboard, ${title(r)}!`,
        greeting: name,
        blocks: onboard
          ? [{ p: `Good news: your application to become ${a} ${r} on Etivio was approved. Next, set up your ${r} account: add your professional details, sign the ${r} agreement and see how Etivio works. It takes about ten minutes.` }, ...noteBlock]
          : [{ p: `Good news: your application to become ${a} ${r} on Etivio was approved. Switch to Teach in your dashboard to start building your first course.` }, ...noteBlock],
        info: { title: "Application approved", rows: [["Role", title(r)], ["Next step", onboard ? "Finish your onboarding" : "Create your first course"]] },
        cta: onboard ? { label: "Start your onboarding", url: `${siteUrl()}/onboarding/${role}` } : { label: "Open your Teach dashboard", url: `${siteUrl()}/teach` },
        reason: "You're getting this because you applied to teach on Etivio.",
      })
    : build(`Your Etivio ${r} application`, {
        preheader: `An update on your ${r} application.`,
        banner: "application_rejected",
        heading: "About your application",
        greeting: name,
        blocks: [
          { p: `Thank you for applying to be ${a} ${r} on Etivio. After reviewing it, we aren't able to approve your application right now.` },
          ...noteBlock,
          { p: "You're welcome to apply again later. Reply to this email if you have any questions." },
        ],
        reason: "You're getting this because you applied to teach on Etivio.",
      });
}

export function applicationReceivedEmail({ name, role, message, url }: { name: string; role: string; message: string; url: string }) {
  const r = ROLE_NAMES[role] ?? role.replace(/_/g, " ");
  return build(`New ${r} application: ${name}`, {
    preheader: `${name} wants to be ${article(r)} ${r} on Etivio.`,
    banner: "product_review",
    heading: `A new ${r} application`,
    blocks: [{ p: `${name} applied to be ${article(r)} ${r}. Approve them so they can start onboarding straight away.` }, { quote: excerpt(message, 600) }],
    info: { title: name, rows: [["Role", title(r)]] },
    cta: { label: "Review it", url },
    reason: "You're getting this because you manage applications on Etivio.",
  });
}

export function announcementEmail({ name, title: heading, summary }: { name: string; title: string; summary: string }) {
  return build(heading, {
    preheader: excerpt(summary, 110),
    banner: "announcement",
    heading,
    greeting: name,
    blocks: [{ p: excerpt(summary, 600) }],
    cta: { label: "Read the announcement", url: `${siteUrl()}/learn/announcements` },
    reason: "You're getting this because you have course updates turned on.",
    manageLink: true,
  });
}

export function receiptEmail({ name, item, amount, reference, date, url, cta }: { name: string; item: string; amount: string; reference: string; date: string; url: string; cta: string }) {
  return build(`Receipt: ${item}`, {
    preheader: `Payment received for ${item}. Here's your receipt.`,
    banner: "receipt",
    heading: "Payment received",
    greeting: name,
    blocks: [{ p: "Thank you for your purchase. Your payment went through and it's ready for you now." }],
    info: { title: item, rows: [["Amount paid", amount], ["Reference", reference], ["Date", date]] },
    cta: { label: cta, url },
    reason: "This is your receipt for a purchase on Etivio. Keep it for your records.",
  });
}

export function guestAccessEmail({ name, item, email, password, accessUrl, loginUrl }: { name: string; item: string; email: string; password: string; accessUrl: string; loginUrl: string }) {
  return build(`Your Etivio login: ${item}`, {
    preheader: `You're in. Here's how to get to ${item}.`,
    banner: "welcome",
    heading: "Your purchase is ready",
    greeting: name,
    blocks: [
      { p: "Thanks for your purchase. We've created an Etivio account for you so you can get to it any time, on any device." },
      { p: "Tap the button to go straight in (it works for the next hour). After that, sign in with the details below. The first time you sign in, you'll choose your own password." },
    ],
    info: { title: item, rows: [["Sign-in email", email], ["Temporary password", password], ["Sign in at", loginUrl.replace(/^https?:\/\//, "")]] },
    cta: { label: "Go to my purchase", url: accessUrl },
    reason: "You're getting this because you bought something on Etivio without an account. Didn't make this purchase? Reply to this email.",
  });
}

// A new author whose account Etivio staff created, usually to hand them a course we built for them.
export function authorAccessEmail({ name, email, password, accessUrl, loginUrl }: { name: string; email: string; password: string; accessUrl: string; loginUrl: string }) {
  return build("Your Etivio author account is ready", {
    preheader: "Etivio set up your author account. Here's how to sign in.",
    banner: "welcome",
    heading: "Welcome to Etivio",
    greeting: name,
    blocks: [
      { p: "The Etivio team has set up an author account for you. Courses we publish under your name show up in your Teach dashboard, with your students, reviews and earnings." },
      { p: "Tap the button to go straight in (it works for the next hour). After that, sign in with the details below. The first time you sign in, you'll choose your own password." },
      { p: "Share your own course links from Teach, Courses: you keep the bigger share of every sale they bring in." },
    ],
    info: { title: "Your sign-in", rows: [["Sign-in email", email], ["Temporary password", password], ["Sign in at", loginUrl.replace(/^https?:\/\//, "")]] },
    cta: { label: "Go to my Teach dashboard", url: accessUrl },
    reason: "You're getting this because the Etivio team created an author account for you. Not expecting it? Reply to this email.",
  });
}

// Tells an author what happened to their price change request.
export function priceDecisionEmail({ name, course, approved, price, note, url }: { name: string; course: string; approved: boolean; price: string; note: string; url: string }) {
  return build(approved ? `New price approved: ${course}` : `Price change not approved: ${course}`, {
    preheader: approved ? `${course} now sells for ${price}.` : `Your price request for ${course} wasn't approved.`,
    banner: approved ? "application_approved" : "welcome",
    heading: approved ? "Your new price is live" : "Price change not approved",
    greeting: name,
    blocks: [{ p: approved ? `The Etivio team approved your request. ${course} now sells for ${price}.` : `The Etivio team looked at your request to change the price of ${course} to ${price} and kept the current price for now.` }, ...(note ? [{ p: note }] : [])],
    info: { title: course, rows: [["Price", approved ? price : `${price} requested`]] },
    cta: { label: "Open your course", url },
    reason: "You're getting this because you asked to change a course price on Etivio.",
  });
}

// Abandoned checkout, sent up to 4 times over 2 days. The wording moves from a nudge to a final reminder.
const REMINDER_COPY = [
  { subject: "You left something in your cart", heading: "Your order is waiting", p: "Looks like your payment didn't go through. Your items are saved, so you can pick up right where you left off." },
  { subject: "Still thinking it over?", heading: "Still interested?", p: "Your cart is still saved. Finish your order in a minute and start learning today." },
  { subject: "Your cart is waiting for you", heading: "Don't miss out", p: "Everything you picked is still here, ready when you are. It only takes a moment to finish." },
  { subject: "Last reminder about your cart", heading: "Last reminder", p: "This is the last email we'll send about this order. Complete it now to get access." },
] as const;

export function checkoutReminderEmail({ name, items, total, resumeUrl, attempt }: { name: string; items: string[]; total: string; resumeUrl: string; attempt: number }) {
  const copy = REMINDER_COPY[Math.min(Math.max(attempt, 1), 4) - 1];
  return build(copy.subject, {
    preheader: `${items[0]}${items.length > 1 ? ` and ${items.length - 1} more` : ""} is still in your cart.`,
    banner: "receipt",
    heading: copy.heading,
    greeting: name,
    blocks: [{ p: copy.p }, { list: items }],
    info: { title: "Your order", rows: [["Items", String(items.length)], ["Total", total]] },
    cta: { label: "Complete your purchase", url: resumeUrl },
    reason: "You're getting this because you started a checkout on Etivio and didn't finish paying. We send at most 4 reminders, then stop.",
  });
}

export function saleEmail({ name, item, amount, earning, url }: { name: string; item: string; amount: string; earning: string; url: string }) {
  return build(`You made a sale: ${item}`, {
    preheader: `Someone just bought ${item}. You earned ${earning}.`,
    banner: "receipt",
    heading: "You made a sale!",
    greeting: name,
    blocks: [{ p: "Someone just bought from you on Etivio. Your share has been added to your earnings and will be included in your next payout." }],
    info: { title: item, rows: [["Price paid", amount], ["Your earning", earning]] },
    cta: { label: "See your earnings", url },
    reason: "You're getting this because you sell on Etivio.",
  });
}

export function payoutPaidEmail({ name, amount, reference, url }: { name: string; amount: string; reference: string; url: string }) {
  return build(`You've been paid ${amount}`, {
    preheader: `Etivio just sent you ${amount}.`,
    banner: "receipt",
    heading: "You've been paid",
    greeting: name,
    blocks: [{ p: "Etivio has sent your payout. It should reach your bank account shortly, depending on your bank." }],
    info: { title: "Payout", rows: [["Amount", amount], ...(reference ? ([["Reference", reference]] as [string, string][]) : [])] },
    cta: { label: "See your earnings", url },
    reason: "You're getting this because you sell on Etivio.",
  });
}

export function productApprovedEmail({ name, product, url }: { name: string; product: string; url: string }) {
  return build(`Your product is live: ${product}`, {
    preheader: `${product} is now on the Etivio marketplace.`,
    banner: "application_approved",
    heading: "Your product is live!",
    greeting: name,
    blocks: [{ p: "Good news: the Etivio team approved your product and it's now listed on the marketplace. Share the link with your audience to get your first sales." }],
    info: { title: product, rows: [["Status", "Live on the marketplace"]] },
    cta: { label: "View your product", url },
    reason: "You're getting this because you submitted a product to the Etivio marketplace.",
  });
}

export function productChangesEmail({ name, product, note, url }: { name: string; product: string; note: string; url: string }) {
  return build(`Changes requested: ${product}`, {
    preheader: `A few changes are needed before ${product} goes live.`,
    banner: "application_rejected",
    heading: "A few changes needed",
    greeting: name,
    blocks: [{ p: `Thanks for submitting ${product}. Before it goes live on the marketplace, the Etivio team asked for a few changes:` }, { quote: note }, { p: "Make the changes, then submit it again from Teach, then Products." }],
    cta: { label: "Edit your product", url },
    reason: "You're getting this because you submitted a product to the Etivio marketplace.",
  });
}

export function productSubmittedEmail({ product, creator, kind, url }: { product: string; creator: string; kind: string; url: string }) {
  return build(`New product to review: ${product}`, {
    preheader: `${creator} submitted ${product} for the marketplace.`,
    banner: "product_review",
    heading: "A product is waiting for review",
    blocks: [{ p: `${creator} submitted a product for the Etivio marketplace. Approve it to publish it, or request changes with a note.` }],
    info: { title: product, rows: [["Type", kind], ["Creator", creator]] },
    cta: { label: "Review it", url },
    reason: "You're getting this because you're an Etivio admin.",
  });
}

export function courseApprovedEmail({ name, course, url }: { name: string; course: string; url: string }) {
  return build(`Your course is live: ${course}`, {
    preheader: `${course} is now live on Etivio.`,
    banner: "application_approved",
    heading: "Your course is live!",
    greeting: name,
    blocks: [{ p: "Good news: the Etivio team reviewed your course and it's now live. Learners can find it, enrol and start learning. Share the link with your audience to get your first students." }],
    info: { title: course, rows: [["Status", "Live"]] },
    cta: { label: "View your course", url },
    reason: "You're getting this because you submitted a course for review on Etivio.",
  });
}

export function courseChangesEmail({ name, course, note, url }: { name: string; course: string; note: string; url: string }) {
  return build(`Changes requested: ${course}`, {
    preheader: `A few changes are needed before ${course} goes live.`,
    banner: "application_rejected",
    heading: "A few changes needed",
    greeting: name,
    blocks: [{ p: `Thanks for submitting ${course}. Before it goes live, the Etivio team asked for a few changes:` }, { quote: note }, { p: "Make the changes, then submit it for review again from Teach." }],
    cta: { label: "Edit your course", url },
    reason: "You're getting this because you submitted a course for review on Etivio.",
  });
}

export function courseSubmittedEmail({ course, tutor, url }: { course: string; tutor: string; url: string }) {
  return build(`New course to review: ${course}`, {
    preheader: `${tutor} submitted ${course} for review.`,
    banner: "product_review",
    heading: "A course is waiting for review",
    blocks: [{ p: `${tutor} submitted a course for review. Approve it to make it live, or request changes with a note.` }],
    info: { title: course, rows: [["Tutor", tutor]] },
    cta: { label: "Review it", url },
    reason: "You're getting this because you review courses on Etivio.",
  });
}

export function testEmail() {
  return build("Etivio test email", {
    preheader: "Your Etivio email setup works.",
    banner: "test",
    heading: "Email is working",
    blocks: [{ p: "This is a test from the Etivio admin. If you can read it, the app can send email, and it should land in the inbox rather than spam." }],
    cta: { label: "Open Etivio", url: siteUrl() },
    reason: "You're getting this because someone pressed 'Send a test email' in Etivio admin.",
  });
}

// Supabase Auth emails. `{{ .ConfirmationURL }}` and friends are filled in by Supabase when it sends.
const AUTH = {
  confirmation: {
    subject: "Confirm your Etivio account",
    heading: "Confirm your email",
    pre: "One click and your Etivio account is ready.",
    p: "Thanks for signing up to Etivio. Confirm your email address to finish creating your account.",
    cta: "Confirm my email",
    reason: "You're getting this because this address was used to sign up to Etivio. If that wasn't you, you can ignore this email.",
  },
  recovery: {
    subject: "Reset your Etivio password",
    heading: "Reset your password",
    pre: "Use this link to choose a new password.",
    p: "We got a request to reset the password for your Etivio account. The link below works once and expires soon.",
    cta: "Choose a new password",
    reason: "If you didn't ask to reset your password, you can ignore this email. Your password won't change.",
  },
  email_change: {
    subject: "Confirm your new email address",
    heading: "Confirm your new email",
    pre: "Confirm the change to your Etivio sign-in email.",
    p: "You asked to change the email address you sign in with. Confirm below to finish the change.",
    cta: "Confirm new email",
    reason: "If you didn't ask for this change, ignore this email and consider changing your password.",
  },
  magic_link: {
    subject: "Your Etivio sign-in link",
    heading: "Sign in to Etivio",
    pre: "Your one-time sign-in link.",
    p: "Use the button below to sign in. The link works once and expires soon.",
    cta: "Sign in",
    reason: "If you didn't try to sign in, you can ignore this email.",
  },
  invite: {
    subject: "You've been invited to Etivio",
    heading: "You're invited to Etivio",
    pre: "Accept your invite to join Etivio.",
    p: "You've been invited to join Etivio, a place to learn practical skills from instructors across Africa. Accept the invite to set up your account.",
    cta: "Accept invite",
    reason: "If you weren't expecting this invite, you can ignore this email.",
  },
} as const;

export type AuthEmail = keyof typeof AUTH;
export const AUTH_EMAILS = Object.keys(AUTH) as AuthEmail[];

// `vars` swaps the placeholders: Supabase's tags for the real templates, sample values for previews.
export function authEmail(kind: AuthEmail, vars: { url: string; email: string; newEmail: string }) {
  const t = AUTH[kind];
  const rendered = build(t.subject, {
    preheader: t.pre,
    banner: kind,
    heading: t.heading,
    blocks: [{ p: t.p }],
    info: kind === "email_change" ? { title: "Email change", rows: [["Current email", "{{EMAIL}}"], ["New email", "{{NEW_EMAIL}}"]] } : undefined,
    cta: { label: t.cta, url: "__URL__" },
    reason: t.reason,
  });
  const fill = (s: string) => s.replaceAll("__URL__", vars.url).replaceAll("{{EMAIL}}", vars.email).replaceAll("{{NEW_EMAIL}}", vars.newEmail);
  return { subject: rendered.subject, html: fill(rendered.html), text: fill(rendered.text) };
}

// Sample data for previews, one entry per email Etivio can send.
export function sampleEmails(): { key: string; label: string; group: "App" | "Sign-in (Supabase)"; when: string; email: Rendered }[] {
  const courseId = "00000000-0000-0000-0000-000000000000";
  const auth = (kind: AuthEmail) => authEmail(kind, { url: `${siteUrl()}/auth/callback`, email: "ada@example.com", newEmail: "ada.okafor@example.com" });
  return [
    { key: "welcome", label: "Welcome", group: "App", when: "First time someone finishes or skips the welcome guide", email: welcomeEmail({ name: "Ada" }) },
    { key: "member_welcome", label: "Message from the CEO (new member)", group: "App", when: "Someone finishes or skips the welcome guide", email: memberWelcomeEmail({ name: "Ada" }) },
    { key: "coach_welcome", label: "Message from the CEO (new coach)", group: "App", when: "Someone creates their coach profile", email: coachWelcomeEmail({ name: "Ada" }) },
    { key: "enrolled", label: "Enrolled", group: "App", when: "Enrolling in a course", email: enrolledEmail({ name: "Ada", course: "Introduction To Web-Design", instructor: "Nnamdi Obi", courseId, access: "Lifetime" }) },
    { key: "certificate", label: "Certificate earned", group: "App", when: "Finishing every lesson and quiz in a course", email: certificateEmail({ name: "Ada", course: "Introduction To Web-Design", code: "K7M2QX9P" }) },
    {
      key: "support_reply",
      label: "Support reply",
      group: "App",
      when: "Staff reply in Chats (at most one email per conversation every 15 minutes)",
      email: supportReplyEmail({ name: "Ada", subject: "Can't see my certificate", body: "Hi Ada, thanks for flagging this. Your certificate is now showing under Profile, then Certificates. Let us know if anything else looks off!" }),
    },
    {
      key: "support_resolved",
      label: "Support resolved",
      group: "App",
      when: "Staff mark a support conversation resolved",
      email: supportResolvedEmail({ name: "Ada", subject: "Can't see my certificate" }),
    },
    {
      key: "review_reply",
      label: "Review reply",
      group: "App",
      when: "Admin replies to a course review",
      email: reviewReplyEmail({ name: "Ada", course: "Introduction To Web-Design", courseId, reply: "Thank you, Ada! We're adding a module on responsive layouts next month based on feedback like yours." }),
    },
    { key: "application_approved", label: "Tutor approved", group: "App", when: "Admin approves a tutor application", email: applicationEmail({ name: "Ada", role: "tutor", approved: true, note: "Loved your portfolio. Welcome aboard!" }) },
    { key: "application_rejected", label: "Tutor declined", group: "App", when: "Admin declines a tutor application", email: applicationEmail({ name: "Ada", role: "tutor", approved: false, note: "We'd love to see a short sample lesson when you reapply." }) },
    {
      key: "announcement",
      label: "Announcement",
      group: "App",
      when: "An announcement is published, or its scheduled time arrives",
      email: announcementEmail({ name: "Ada", title: "New: course details pages", summary: "You can now open any course to see its full outline, what's included, reviews from other learners, and the instructor, before you enroll. Head to Browse courses to try it." }),
    },
    {
      key: "course_invite",
      label: "Added to a course",
      group: "App",
      when: "A tutor or admin adds someone without an account to a course by email",
      email: courseInviteEmail({ name: "Ada", course: "Introduction To Web-Design", inviter: "Nnamdi Obi", note: "Thanks for joining my Saturday class. All our lessons are now on Etivio.", signupUrl: `${siteUrl()}/signup?email=ada%40example.com` }),
    },
    {
      key: "broadcast",
      label: "Email to a group",
      group: "App",
      when: "An admin sends an email from Admin › Emails › Send to a group",
      email: broadcastEmail({ name: "Ada", subject: "New courses this month", body: "We've added three new courses on design, data and freelancing.\n\nThey're free to preview, so take a look this week." }),
    },
    {
      key: "guest_access",
      label: "Guest login details",
      group: "App",
      when: "Someone buys without an account and one is created for them",
      email: guestAccessEmail({ name: "Ada", item: "Introduction To Web-Design", email: "ada@example.com", password: "k7MpQ2xRw9Td", accessUrl: `${siteUrl()}/auth/confirm`, loginUrl: `${siteUrl()}/login` }),
    },
    {
      key: "checkout_reminder",
      label: "Checkout reminder",
      group: "App",
      when: "A checkout isn't paid: right away if payment fails or is cancelled (else after 30 minutes), then about 6, 24 and 47 hours later",
      email: checkoutReminderEmail({ name: "Ada", items: ["Introduction To Web-Design", "Startup Pitch Deck Template"], total: "₦15,100", resumeUrl: `${siteUrl()}/checkout/resume`, attempt: 1 }),
    },
    { key: "test", label: "Test email", group: "App", when: "Admin presses Send a test email", email: testEmail() },
    { key: "confirmation", label: "Confirm sign-up", group: "Sign-in (Supabase)", when: "Someone creates an account", email: auth("confirmation") },
    { key: "recovery", label: "Reset password", group: "Sign-in (Supabase)", when: "Forgot password, or an admin sends a reset", email: auth("recovery") },
    { key: "email_change", label: "Change email", group: "Sign-in (Supabase)", when: "Someone changes their sign-in email", email: auth("email_change") },
    { key: "magic_link", label: "Magic link", group: "Sign-in (Supabase)", when: "Passwordless sign-in", email: auth("magic_link") },
    { key: "invite", label: "Invite", group: "Sign-in (Supabase)", when: "An admin invites someone by email", email: auth("invite") },
  ];
}
