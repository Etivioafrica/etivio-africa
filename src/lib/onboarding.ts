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

// Used when the admin hasn't written their own agreement in Settings → Onboarding. Placeholders like {tutor_name}
// and {commission} are filled with the creator's details and the live commission (see AGREEMENT_FIELDS).
export const DEFAULT_AGREEMENT: Record<OnboardRole, string> = {
  tutor: `ETIVIO TUTOR PARTNERSHIP AGREEMENT

**This Agreement** is made on {date} (the "Effective Date")

**ETIVIO.CO**, a company registered in Nigeria{etivio_company} ("**Etivio**");

AND

**{tutor_name}**, of {tutor_address}, email {tutor_email} (the "**Tutor**").

Etivio and the Tutor are each a "Party" and together the "Parties".

Background
A. Etivio operates an online learning platform at etivio.co (the "Platform") on which learners enrol in paid courses taught by experienced professionals.
B. The Tutor has professional experience and expertise in {tutor_field} and wishes to create courses for the Platform.
C. The Parties have agreed that the Tutor will create courses and that Etivio will curate, host, market and sell them, sharing the revenue, on the terms below.

1. Definitions
**"Course"** means each course the Tutor creates and submits on the Platform, as described in Schedule A, including all lessons, videos, audio, slides, written materials, assessments and other content the Tutor supplies for it.
**"Course Content"** means everything the Tutor supplies or creates for a Course.
**"Gross Revenue"** means the total amount paid by learners for a Course.
**"Net Revenue"** means Gross Revenue less (a) payment processing and gateway fees, (b) taxes charged on the sale (such as VAT), and (c) refunds and chargebacks.
**"Launch Date"** means the date a Course first becomes available to learners on the Platform.
**"Term"** has the meaning in clause 15.

2. Appointment
2.1 Etivio appoints the Tutor, and the Tutor agrees, to create Courses and make them available through the Platform on the terms of this Agreement.
2.2 This Agreement does not oblige Etivio to publish a Course if it does not meet the standard in clause 10, and does not oblige the Tutor to create any particular number of Courses. Every Course the Tutor submits on the Platform is covered by this Agreement.

3. The Tutor's responsibilities
The Tutor will:
3.1 write and prepare each Course, including the curriculum, lessons, materials and recordings;
3.2 deliver the Course Content by uploading it to the Platform, in the formats the Platform accepts;
3.3 make reasonable revisions requested by Etivio during curation;
3.4 keep each Course accurate and up to date, and update it where it becomes materially out of date;
3.5 respond to learner questions about a Course within 3 working days, if the Course includes learner interaction; and
3.6 where comfortable doing so, share each Course with their own audience when it goes live.

4. Etivio's responsibilities
Etivio will:
4.1 curate, review and package each Course so that it fits the Platform's standards and learning path;
4.2 host each Course on the Platform and keep the Platform reasonably available and secure;
4.3 market and promote each Course to attract learners, through channels Etivio chooses, such as email, social media, campaigns and partnerships;
4.4 handle learner enrolment, payment collection, certificates and learner support;
4.5 provide the Tutor with access to sales reporting as set out in clause 7; and
4.6 provide production guidance through the Platform.
Etivio does not guarantee any minimum number of learners or any minimum revenue.

5. Pricing
5.1 Etivio sets and may change the price of each Course, including discounts and promotions, based on market data and what it believes will best serve sales.
5.2 The Tutor suggests a price when submitting a Course, and Etivio will take it into account before the Launch Date. The final decision on price rests with Etivio. After the Launch Date the Tutor may ask for a price change from their dashboard.
5.3 Etivio will not run a discount deeper than 50% on a Course without informing the Tutor in advance.

6. Revenue share
6.1 Net Revenue from sales of each Course will be shared **{tutor_share}% to the Tutor and {commission}% to Etivio**.
6.2 The split in clause 6.1 applies to Net Revenue from sales of a Course made through the Platform. Sales made through the Tutor's own author link are shared {link_tutor_share}% to the Tutor and {link_commission}% to Etivio. Where a Course is sold in a bundle, the Tutor's share is calculated on the part of the bundle price that relates to the Course, in proportion to the list prices of the items in the bundle.
6.3 Free trials, free access given for promotion, and complimentary enrolments do not generate revenue and are not shared.
6.4 If a refund is paid after the Tutor has been paid for that sale, Etivio may deduct the Tutor's share of the refund from future payments.
6.5 Books and other products the Tutor sells on the Platform are covered by this Agreement in the same way as Courses, except that their revenue is shared {book_tutor_share}% to the Tutor and {book_commission}% to Etivio.

7. Payments and reporting
7.1 The Tutor's share of each sale is credited to their earnings on the Platform and becomes available to withdraw after a holding period of 7 days, to allow for refunds. The Tutor may then withdraw it to the account in Schedule B, up to once a week.
7.2 The Tutor will have access to a sales dashboard showing enrolments, Gross Revenue, deductions and the Tutor's share.
7.3 Withdrawals below ₦1,000 are not processed; the balance stays in the Tutor's earnings until it reaches that amount.
7.4 The Tutor is responsible for their own taxes on the amounts they receive. Etivio may deduct withholding tax where the law requires and will give the Tutor the relevant evidence.
7.5 The Tutor may, on 30 days' written notice and not more than once a year, ask to review the sales records relating to their Courses. If an underpayment of more than 5% is found, Etivio will cover the reasonable cost of the review.

8. Intellectual property and licence
8.1 **Ownership.** The Tutor keeps all intellectual property rights in the Course Content. Nothing in this Agreement transfers ownership of the Course Content to Etivio.
8.2 **Licence to Etivio.** The Tutor grants Etivio a non-exclusive, worldwide, royalty-free licence during the Term to host, reproduce, display, distribute, sell, promote and make each Course available on the Platform and its related channels, and to make reasonable edits for curation, formatting, translation, captioning and quality, as agreed in clause 10.
8.3 **Promotional use.** Etivio may use short extracts, trailers, screenshots and descriptions of a Course for marketing, in a way that fairly represents the Course.
8.4 **Etivio's property.** Etivio keeps all rights in the Platform, its brand, software, design, learner data (subject to clause 14) and any materials it creates, such as marketing assets and the Platform's course templates.
8.5 **Learner access after the Term.** Learners who enrolled during the Term keep access to a Course for the period they paid for after the Term ends, and Etivio's licence continues for that purpose only.

9. Exclusivity
The Tutor may offer a Course, or similar courses, on other platforms or on their own channels, but agrees not to sell it elsewhere at a price lower than on the Platform.

10. Curation, quality and approval
10.1 Etivio will review the Course Content before publication. It may request changes for accuracy, clarity, consistency, legal compliance and Platform standards, and it may decline to publish a Course that does not meet them after giving the Tutor a reasonable chance to fix the issues.
10.2 Etivio will not make significant changes to the substance of the Course Content without the Tutor's approval. Approval is not to be unreasonably withheld or delayed, and is treated as given if the Tutor does not respond within 5 working days.
10.3 Where the Course Content is found to be inaccurate, harmful or in breach of this Agreement, Etivio may temporarily suspend the Course while the issue is resolved, and will tell the Tutor promptly.

11. The Tutor's promises
The Tutor promises that:
11.1 the Course Content is their own original work, or they hold all rights needed to use it, and it does not infringe anyone else's copyright or other rights;
11.2 the Tutor has the experience and qualifications they describe, and information about them given to Etivio is accurate;
11.3 the Course Content is lawful, not defamatory, and does not contain confidential information belonging to a third party, including a current or former employer;
11.4 the Tutor is free to enter this Agreement and is not bound by another agreement that conflicts with it; and
11.5 where a Course gives professional guidance (for example health, legal or financial), it is educational and general in nature, and the Tutor will say so clearly and not present it as individual professional advice.

12. Name, likeness and branding
12.1 The Tutor allows Etivio to use their name, photo, approved biography, logo and professional title to promote their Courses and the Platform during the Term and for a reasonable wind-down period afterwards.
12.2 Etivio will use only materials approved by the Tutor, or materials that fairly reflect what the Tutor has supplied or said.
12.3 Neither Party will say or imply that the other endorses anything other than the Courses.

13. Confidentiality
13.1 Each Party will keep confidential the other Party's non-public business information received under this Agreement, including pricing strategy, sales figures, and business plans, and will use it only for this Agreement.
13.2 This does not apply to information that is public, that the receiving Party already knew, or that must be disclosed by law or a regulator.
13.3 This clause continues for two years after the Agreement ends.

14. Data protection
14.1 Etivio controls the personal data of learners on the Platform and will process it in line with its privacy policy and applicable data protection law, including the Nigeria Data Protection Act 2023 where it applies.
14.2 Where the Tutor receives any learner personal data through the Platform, they will use it only to deliver the Course and will not use it to market other products or services, or share it, without the learner's consent.

15. Term and termination
15.1 This Agreement starts on the Effective Date and continues for 12 months, then renews automatically for successive periods of 12 months unless either Party gives at least 60 days' written notice before the end of the then-current period (the "Term").
15.2 Either Party may end this Agreement before the end of the Term by giving 60 days' written notice.
15.3 Either Party may end this Agreement immediately by written notice if the other Party commits a material breach and, where it can be fixed, does not fix it within 14 days of being told. Etivio may also end it immediately if the Tutor's conduct or Course Content is seriously harmful to learners or to Etivio's reputation, or breaks the law.
15.4 **What happens after termination:**
(a) Etivio stops selling the Courses to new learners within 30 days, or at the end of the notice period;
(b) learners already enrolled keep access as set out in clause 8.5;
(c) Etivio will pay the Tutor's share of revenue earned up to termination and any later sales to enrolled learners, in line with clause 7; and
(d) clauses that by their nature should continue (including 6, 7, 8.1, 8.4, 8.5, 11, 13, 14, 17, 18 and this clause 15.4) survive.

16. Relationship of the Parties
16.1 The Tutor is an independent contractor. Nothing in this Agreement makes the Tutor an employee, partner or agent of Etivio, and neither Party may bind the other.
16.2 The Tutor decides how to create each Course, subject to the quality requirements in this Agreement, and is responsible for their own costs of creating it unless the Parties agree otherwise in writing.

17. Liability and indemnity
17.1 Each Party is responsible for its own acts and omissions.
17.2 The Tutor will compensate Etivio for losses, claims and reasonable legal costs arising from a claim that the Course Content infringes someone else's rights or breaches clause 11.
17.3 Etivio will compensate the Tutor for losses, claims and reasonable legal costs arising from Etivio's own content, marketing materials or Platform, or from Etivio's use of the Course Content outside what this Agreement permits.
17.4 Neither Party is liable to the other for indirect or consequential loss, or for loss of expected profits, except where the law does not allow this limit. Etivio's total liability to the Tutor under this Agreement is limited to the amount of the Tutor's share of revenue for the previous 12 months, except for unpaid sums owed under clause 7.
17.5 Etivio provides the Platform "as is" and does not guarantee uninterrupted availability.

18. Governing law and disputes
18.1 This Agreement is governed by the laws of the Federal Republic of Nigeria.
18.2 The Parties will first try to resolve any dispute through good-faith discussion for 14 days. If that fails, they will try mediation, and if that fails the dispute will be settled by arbitration under the Arbitration and Mediation Act 2023, seated in Lagos.

19. General
19.1 **Entire agreement.** This Agreement, with its Schedules, is the whole agreement on its subject and replaces earlier proposals and discussions, including the Etivio tutor partnership proposal.
19.2 **Changes.** Changes must be in writing and agreed by both Parties. Etivio may propose an updated version of this Agreement through the Platform; it applies once the Tutor signs it. Email confirmation from both Parties is enough for changes to a Schedule.
19.3 **Assignment.** The Tutor may not transfer this Agreement without Etivio's written consent. Etivio may transfer it only to a successor of its business, and will tell the Tutor.
19.4 **Notices.** Notices must be written and sent to the email addresses above, or others later notified in writing.
19.5 **Severability.** If part of this Agreement is found unenforceable, the rest continues.
19.6 **No waiver.** Delay in enforcing a right is not a waiver of it.
19.7 **Force majeure.** Neither Party is in breach for delay caused by events beyond its reasonable control.
19.8 **Counterparts and e-signature.** This Agreement may be signed in counterparts and by electronic signature, each of which counts as an original.

Schedule A: Courses
Each course the Tutor submits through their Teach dashboard on the Platform is a Course under this Agreement. Its title, subject and level, description, outline, format and suggested price are as entered in the dashboard when it is submitted. Its review period is set out in clause 10, and its Launch Date is the date Etivio publishes it.

Schedule B: Payment details
Account name: {account_name}
Bank: {bank_name}
Account number: {account_number}
Payment frequency: withdrawals up to once a week, as set out in clause 7
Tax identification number: {tin}`,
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

// Every {placeholder} the agreement text can use. Unknown placeholders are left as they are.
export const AGREEMENT_FIELDS = [
  "date", "tutor_name", "tutor_email", "tutor_address", "tutor_field", "commission", "tutor_share", "link_commission", "link_tutor_share",
  "book_commission", "book_tutor_share", "etivio_company", "account_name", "bank_name", "account_number", "tin",
] as const;
export type AgreementVars = Partial<Record<(typeof AGREEMENT_FIELDS)[number], string>>;

export const fillAgreement = (text: string, vars: AgreementVars) =>
  text.replace(/\{([a-z_]+)\}/g, (whole, key: string) => {
    const v = vars[key as keyof AgreementVars];
    return v === undefined ? whole : v;
  });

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
