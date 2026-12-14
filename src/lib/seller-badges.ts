// Seller milestones. Every paid sale counts; reaching a milestone earns the badge, and some earn a reward too.
// Safe for client and server. To change a reward or add a milestone, edit this list: the database only stores the
// number reached, so names and rewards can change without a migration.

export type Milestone = {
  at: number;
  name: string;
  blurb: string;
  // What Etivio gives for reaching it. `ships` rewards are physical, so the seller is asked for a delivery address.
  reward?: { label: string; ships: boolean };
};

export const MILESTONES: Milestone[] = [
  { at: 1, name: "First sale", blurb: "Your first sale on Etivio." },
  { at: 10, name: "Rising seller", blurb: "10 sales. Buyers are finding you." },
  { at: 50, name: "Trusted seller", blurb: "50 sales from happy buyers." },
  { at: 100, name: "Century seller", blurb: "100 sales.", reward: { label: "A feature in the Etivio newsletter", ships: false } },
  { at: 500, name: "Top seller", blurb: "500 sales. One of the best on Etivio." },
  { at: 1000, name: "Thousand club", blurb: "1,000 sales.", reward: { label: "An Etivio merch pack, sent to you", ships: true } },
  { at: 5000, name: "Market leader", blurb: "5,000 sales." },
  { at: 10000, name: "Etivio Legend", blurb: "10,000 sales.", reward: { label: "The Etivio Legend package, sent to you", ships: true } },
];

export const LADDER = MILESTONES.map((m) => m.at);

export const milestoneAt = (at: number) => MILESTONES.find((m) => m.at === at);

// The badge to show next to a seller's name: the highest one they've earned.
export function topMilestone(earned: number[]): Milestone | null {
  const best = Math.max(0, ...earned);
  return milestoneAt(best) ?? null;
}

// What's next and how far along the seller is.
export function nextMilestone(sales: number): { milestone: Milestone; left: number } | null {
  const next = MILESTONES.find((m) => m.at > sales);
  return next ? { milestone: next, left: next.at - sales } : null;
}

export const STATUS_LABEL = { earned: "Add your address", ready: "We're preparing it", shipped: "Sent" } as const;
