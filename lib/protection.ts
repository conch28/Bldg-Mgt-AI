/**
 * Protection & accountability: who answers for what when something goes wrong in financial or
 * engineering management, the insurance behind it, and the incident clock (board told within 24 hours,
 * root cause within 7 days).
 *
 * Amounts are placeholders on purpose. The board, its lawyer and we agree them from actual insurer quotes,
 * so nothing here should show a peso figure until COVER is filled in.
 *
 * STAFFING decides who employs the on-site team. Change it with the STAFFING_MODEL env var (no code change):
 *   KEY_STAFF (default): we employ the property manager, accountant and chief engineer; guards and cleaners
 *     come from licensed agencies that answer for their own people and carry their own bonds.
 *   ALL_STAFF: we employ every on-site staff member except agency guards and cleaners.
 */

export type Staffing = "KEY_STAFF" | "ALL_STAFF";
export const STAFFING: Staffing = process.env.STAFFING_MODEL === "ALL_STAFF" ? "ALL_STAFF" : "KEY_STAFF";

export const OUR_NAME = "Building Mgt AI";

/* ---------------- Insurance and limits ---------------- */

export type Cover = { id: string; name: string; what: string; amount: string | null; status: string; proof: string };
/** Set amount to e.g. "₱5,000,000" and status to "Active, policy no. …" once bound. null shows "to be agreed". */
export const COVER: Cover[] = [
  { id: "fidelity", name: "Fidelity guarantee insurance", what: "Pays Skyland if anyone we employ steals or mishandles Skyland's money. Skyland is named as loss payee, so a claim is paid straight to Skyland, not to us.", amount: null, status: "Getting quotes", proof: "Policy and loss-payee endorsement handed to the board before signing" },
  { id: "liability", name: "Professional and general liability insurance", what: "Pays for damage or injury caused by our negligence in running the building, including engineering lapses.", amount: null, status: "Getting quotes", proof: "Certificate given to the board every year" },
  { id: "cap", name: "Yearly cap for ordinary negligence", what: "The most we pay in a year for honest mistakes, tied to our management fee. There is no cap for fraud, wilful misconduct, gross negligence, missing funds or a resident data breach.", amount: null, status: "To agree with the board and lawyers", proof: "Written into the management agreement" },
];
export const amountText = (c: Cover) => c.amount ?? "Amount to be agreed";

/* ---------------- Who employs whom ---------------- */

export type Person = { role: string; employer: "US" | "AGENCY" | "CONTRACTOR"; answers: string };
export function people(model: Staffing = STAFFING): Person[] {
  const ours = (role: string): Person => ({ role, employer: "US", answers: "We do. We repay Skyland first, then deal with our employee ourselves." });
  const key = [ours("Property manager"), ours("Accountant"), ours("Chief engineer")];
  const rest = model === "ALL_STAFF"
    ? [ours("Admin and billing staff"), ours("Technicians, electrician and plumber")]
    : [{ role: "Technicians and specialist contractors", employer: "CONTRACTOR" as const, answers: "Their contractor, under its contract, warranty and insurance. We answer for supervising them and checking their work." }];
  return [
    ...key, ...rest,
    { role: "Security guards", employer: "AGENCY", answers: "The licensed security agency answers for its guards and carries its own bond. We supervise them, report any lapse within 24 hours and pursue the agency for Skyland." },
    { role: "Cleaners and janitors", employer: "AGENCY", answers: "The registered service contractor answers for its people and carries its own bond. We supervise them and pursue the contractor for Skyland." },
  ];
}
export const EMPLOYER_LABEL = { US: "Our staff", AGENCY: "Agency", CONTRACTOR: "Contractor" } as const;

/* ---------------- Who answers for what ---------------- */

export type Duty = { area: "Financial" | "Engineering"; what: string; risk: string; who: string; control: string; href: string; link: string };
export const DUTIES: Duty[] = [
  { area: "Financial", what: "Dues and payments", risk: "Money lost or taken before it reaches the bank", who: "Us, for our staff. No staff member holds cash, so there is little to lose.", control: "Owners pay by GCash, Maya, card or bank deposit straight into Skyland's account. The app refuses cash entries.", href: "/collections", link: "Dues & collections" },
  { area: "Financial", what: "Paying suppliers", risk: "Wrong, double or fake bill paid", who: "Us, if we skipped a check. Money only leaves with two board signatories.", control: "No invoice, no payment. Approval limits by amount, nobody approves their own entry, then two board signatories release it from the bank.", href: "/accounting?tab=bills", link: "Bills to pay" },
  { area: "Financial", what: "Taxes, remittances and permits", risk: "Penalties for late BIR, SSS, PhilHealth or Pag-IBIG", who: "Us. Penalties caused by our lateness are ours to pay.", control: "Every deadline has an owner and a due date. Anything late goes to the board automatically.", href: "/accounting", link: "Tax & permit deadlines" },
  { area: "Financial", what: "Purchasing", risk: "Kickbacks, inflated prices, split orders", who: "Us. A kickback is grounds for immediate termination.", control: "Three quotes above ₱10,000, board sign-off above ₱10,000, AI red flags with the peso amount at stake.", href: "/procurement?tab=controls", link: "Spending red flags" },
  { area: "Financial", what: "Books and bank reconciliation", risk: "Errors hidden until the annual audit", who: "Us, through our accountant.", control: "Monthly reconciliation by the 10th, checked by the board treasurer. Every change is in the audit log.", href: "/reports", link: "Reports & finances" },
  { area: "Engineering", what: "Preventive maintenance", risk: "A skipped check leads to a lift, pump or genset failure", who: "Us, for damage from a task that was on our schedule and missed.", control: "Every asset has a schedule. A missed task turns red and goes to the board, not the yearly audit.", href: "/maintenance", link: "Maintenance calendar" },
  { area: "Engineering", what: "Fire and life safety", risk: "Alarms, sprinklers or fire pump not working when needed", who: "Us. A missed safety-critical task is reported to the board within 24 hours.", control: "Fire safety permit and inspections tracked with due dates. Guard rounds check exits and equipment daily.", href: "/accounting", link: "Permits & deadlines" },
  { area: "Engineering", what: "Lifts, generator and pumps", risk: "Breakdown from poor contractor work", who: "The specialist contractor, under its contract and warranty. We answer for supervising and reporting.", control: "Health readings and early warnings. Service visits logged with photos.", href: "/equipment", link: "Lifts & generator health" },
  { area: "Engineering", what: "Renovations and contractors", risk: "Damage to common areas or neighbouring units", who: "The owner's contractor and its insurance. We check permits and inspect.", control: "Renovation permits, deposits and inspections in the app.", href: "/documents", link: "Permits & documents" },
];

/* ---------------- The 2011 contract vs ours (board only) ---------------- */

/** From the signed 2011 management agreement Skyland has now, and our draft agreement. The board's lawyer should confirm. */
export const COMPARE: { topic: string; now: string; ours: string }[] = [
  { topic: "If the manager is careless", now: "Held harmless except for crimes, dishonesty or wilful negligence (s19). Plain carelessness isn't named.", ours: "We are liable for our own negligence and our staff's. No hold-harmless clause for us." },
  { topic: "Fidelity cover", now: "None", ours: "Fidelity guarantee insurance with Skyland as loss payee" },
  { topic: "Liability insurance", now: "None. The manager only recommends insurance for Skyland to buy.", ours: "Professional and general liability cover, certificate to the board yearly" },
  { topic: "Who holds the money", now: "Staff collect and hold cash for up to 2 banking days (s10)", ours: "No staff holds cash. Dues go straight to Skyland's bank; two board signatories release payments." },
  { topic: "Staff", now: "Manager employs all 12, but is only expressly liable for labor-law compliance (s6)", ours: STAFFING === "ALL_STAFF" ? "We employ the on-site team and answer for their losses. Guards and cleaners come from bonded agencies." : "We employ the key people and answer for them. Guards and cleaners come from licensed, bonded agencies." },
  { topic: "Service levels", now: "None", ours: "Written targets. Miss them 3 months in a row and Skyland may leave on 30 days' notice." },
  { topic: "Time to fix a breach", now: "Up to 90 days (s22)", ours: "30 days. Fraud or kickbacks: immediate termination." },
  { topic: "Incidents", now: "No duty to tell the board", ours: "Board told within 24 hours, root cause in writing within 7 days" },
  { topic: "Records on exit", now: "Software may be erased, records withheld (s17, s21)", ours: "Skyland owns its data: full export and 90 days' read-only access" },
];

/* ---------------- No-cash rules ---------------- */

export const CASH_RULES = [
  "No staff member accepts cash, for dues, fees, deposits or fines.",
  "Owners pay by GCash, Maya or card in the app, or deposit to Skyland's bank account with the unit number as reference.",
  "Payments to suppliers leave Skyland's bank only with two board signatories, after approval in the app.",
  "No petty cash fund. Small buys go on a Skyland purchase card with a board-set limit, receipts photographed the same day.",
  "Any loss or safety incident is reported to the board within 24 hours, with the root cause in writing within 7 days.",
];
/** Payment methods staff may record. Cash is not one of them. */
export const RECORD_METHODS = ["Bank deposit", "Bank transfer", "Cheque deposited to Skyland's account", "GCash", "Maya"] as const;

/* ---------------- Incidents ---------------- */

export const INCIDENT_KINDS = {
  MONEY: { label: "Money lost or missing", icon: "💸" },
  SAFETY: { label: "Safety incident or injury", icon: "🦺" },
  MAINTENANCE: { label: "Missed safety-critical maintenance", icon: "🛠️" },
  PROPERTY: { label: "Damage to property", icon: "🏢" },
  DATA: { label: "Resident data exposed", icon: "🔐" },
} as const;
export type IncidentKind = keyof typeof INCIDENT_KINDS;
export const isIncidentKind = (k: string): k is IncidentKind => k in INCIDENT_KINDS;

export const OUTCOMES = {
  WE_REPAY: "We repay Skyland in full",
  INSURANCE: "Claim on the fidelity or liability policy (Skyland is paid directly)",
  AGENCY: "The agency or contractor repays Skyland",
  NO_LOSS: "No loss to Skyland",
} as const;
export type Outcome = keyof typeof OUTCOMES;

export const REPORT_HOURS = 24;
export const ROOT_CAUSE_DAYS = 7;
const H = 3600000;

export type Clock = { label: string; dueAt: Date; doneAt: Date | null; state: "met" | "late" | "running" | "overdue"; left: string };
const span = (ms: number) => {
  const h = Math.abs(ms) / H;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} days`;
};
function clock(label: string, dueAt: Date, doneAt: Date | null, now: Date): Clock {
  if (doneAt) return { label, dueAt, doneAt, state: doneAt <= dueAt ? "met" : "late", left: doneAt <= dueAt ? "on time" : `${span(doneAt.getTime() - dueAt.getTime())} late` };
  const d = dueAt.getTime() - now.getTime();
  return { label, dueAt, doneAt, state: d >= 0 ? "running" : "overdue", left: d >= 0 ? `${span(d)} left` : `${span(d)} overdue` };
}

type Inc = { discoveredAt: Date; reportedAt: Date | null; rootCauseAt: Date | null; status: string };
/** The two clocks on every incident: full report to the board within 24 hours of discovery, root cause within 7 days. */
export function clocks(i: Inc, now = new Date()) {
  return {
    report: clock("Full report to the board", new Date(i.discoveredAt.getTime() + REPORT_HOURS * H), i.reportedAt, now),
    root: clock("Root cause and fix in writing", new Date(i.discoveredAt.getTime() + ROOT_CAUSE_DAYS * 24 * H), i.rootCauseAt, now),
  };
}
/** The clock that matters now: the report until it's in, then the root cause. */
export function nextClock(i: Inc, now = new Date()): Clock | null {
  if (i.status === "CLOSED") return null;
  const c = clocks(i, now);
  return !i.reportedAt ? c.report : !i.rootCauseAt ? c.root : null;
}
export const STATUS_LABEL: Record<string, string> = { FLAGGED: "Flagged, report due", REPORTED: "Reported, root cause due", ROOT_CAUSE: "Waiting for the board", CLOSED: "Closed" };
