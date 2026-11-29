/**
 * Accounting and compliance calendar for Skyland: every tax return, government remittance, permit and
 * board deadline in one list, with who prepares it, what it costs to be late and who follows up when it slips.
 *
 * The deadlines are the usual ones for a Makati condominium corporation that employs a few staff, pays
 * suppliers and earns some taxable non-dues income (parking, rentals). Dues themselves are not taxed
 * (BIR v. First E-Bank Tower, 2020). This is a working calendar, not tax advice: the accountant confirms
 * each date every January, and eFPS filers may file a few days later than the dates here.
 *
 * Done items live in the Filing table; permits and insurance come from the compliance register
 * (ComplianceItem); the AGM date comes from Meetings. Everything else is computed here.
 */
import { prisma } from "./db";
import { nowManila, peso, fmtDate } from "./format";
import { COMMITTEES, ROUTE_LIMITS, type CommitteeId, type Level } from "./routing";

export type Agency = "BIR" | "SSS" | "PhilHealth" | "Pag-IBIG" | "Makati City" | "DOLE" | "SEC" | "Board" | "Permits" | "Insurance";
export const AGENCY_ICON: Record<Agency, string> = { BIR: "🧾", SSS: "🛡️", PhilHealth: "🏥", "Pag-IBIG": "🏠", "Makati City": "🏛️", DOLE: "👷", SEC: "📑", Board: "⭐", Permits: "🧯", Insurance: "☂️" };
type Freq = "monthly" | "quarterly" | "annual";

export type ComplianceRule = {
  id: string; agency: Agency; form?: string; freq: Freq;
  title: string; // plain words, e.g. "Tax withheld from staff salaries"
  what: string; // one sentence on what it is
  who: string; // who prepares it
  committee: CommitteeId; // who follows up when it is late
  late: string; // what being late costs
  penaltyRate?: number; // rough first-month cost as a share of the amount, for the board escalation check
  /** Due date for a period, or null when there is nothing due for that period. */
  due: (p: Period) => Date | null;
  /** Where the amount comes from, when the app knows it. */
  amountFrom?: "ewt-month" | "ewt-quarter";
};
export type Period = { key: string; y: number; m?: number; q?: number };

/** 11:59 PM Manila on that day. Month is 1-12; day 0 = last day of the previous month. */
const mnl = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 15, 59));
const next = (y: number, m: number) => (m === 12 ? [y + 1, 1] : [y, m + 1]) as [number, number];
const qEnd = (q: number) => q * 3;

const BIR_LATE = "25% surcharge, 12% a year interest and a compromise penalty (10% and 6% if BIR classes Skyland as a micro or small taxpayer).";

export const RULES: ComplianceRule[] = [
  /* ---------------- BIR ---------------- */
  { id: "bir-1601c", agency: "BIR", form: "1601-C", freq: "monthly", title: "Tax withheld from staff salaries", what: "Monthly return and payment of the income tax withheld from the building's own staff.", who: "Accountant", committee: "finance", late: BIR_LATE, penaltyRate: 0.26,
    due: ({ y, m }) => { const [ny, nm] = next(y, m!); return mnl(ny, nm, m === 12 ? 15 : 10); } },
  { id: "bir-0619e", agency: "BIR", form: "0619-E", freq: "monthly", title: "Tax withheld from supplier payments", what: "Monthly remittance of the expanded withholding tax taken from supplier and contractor payments (1st and 2nd month of each quarter).", who: "Accountant", committee: "finance", late: BIR_LATE, penaltyRate: 0.26, amountFrom: "ewt-month",
    due: ({ y, m }) => { if (m! % 3 === 0) return null; const [ny, nm] = next(y, m!); return mnl(ny, nm, 10); } },
  { id: "bir-1601eq", agency: "BIR", form: "1601-EQ", freq: "quarterly", title: "Quarterly return of supplier withholding", what: "Quarterly withholding return with the list of payees (QAP); pays the 3rd month's withholding.", who: "Accountant", committee: "finance", late: BIR_LATE, penaltyRate: 0.26, amountFrom: "ewt-quarter",
    due: ({ y, q }) => { const [ny, nm] = next(y, qEnd(q!)); return mnl(ny, nm + 1, 0); } },
  { id: "bir-2307", agency: "BIR", form: "2307", freq: "quarterly", title: "Give BIR 2307 certificates to suppliers", what: "Certificates of tax withheld, so each supplier can claim the credit. The app makes one for every paid bill.", who: "Accountant", committee: "finance", late: "₱1,000 per certificate not issued (NIRC Sec. 252), and suppliers will chase us for them.",
    due: ({ y, q }) => { const [ny, nm] = next(y, qEnd(q!)); return mnl(ny, nm, 20); } },
  { id: "bir-2551q", agency: "BIR", form: "2551Q", freq: "quarterly", title: "Percentage tax on parking and rental income", what: "3% tax on taxable non-dues income (guest parking, space rentals, telco antenna), because Skyland is not VAT-registered.", who: "Accountant", committee: "finance", late: BIR_LATE, penaltyRate: 0.26,
    due: ({ y, q }) => { const [ny, nm] = next(y, qEnd(q!)); return mnl(ny, nm, 25); } },
  { id: "bir-1702q", agency: "BIR", form: "1702Q", freq: "quarterly", title: "Quarterly income tax on non-dues income", what: "Income tax on parking, rental and interest income. Dues are not income (First E-Bank, 2020).", who: "Accountant", committee: "finance", late: BIR_LATE, penaltyRate: 0.26,
    due: ({ y, q }) => (q === 4 ? null : new Date(mnl(y, qEnd(q!) + 1, 0).getTime() + 60 * 86400000)) },
  { id: "bir-1702", agency: "BIR", form: "1702-RT", freq: "annual", title: "Annual income tax return, with audited statements", what: "Year-end income tax return for last year, filed with the audited financial statements.", who: "Accountant + external auditor", committee: "finance", late: BIR_LATE, penaltyRate: 0.26,
    due: ({ y }) => mnl(y, 4, 15) },
  { id: "bir-1604c", agency: "BIR", form: "1604-C", freq: "annual", title: "Year-end report of staff salary withholding", what: "Annual information return and alphalist of employees for last year.", who: "Accountant", committee: "finance", late: "₱1,000 per failure plus compromise penalties.", due: ({ y }) => mnl(y, 1, 31) },
  { id: "bir-2316", agency: "BIR", form: "2316", freq: "annual", title: "Give staff their BIR 2316", what: "Each employee's certificate of pay and tax withheld for last year.", who: "Accountant", committee: "finance", late: "₱1,000 per certificate not given.", due: ({ y }) => mnl(y, 1, 31) },
  { id: "bir-1604e", agency: "BIR", form: "1604-E", freq: "annual", title: "Year-end report of supplier withholding", what: "Annual information return of creditable taxes withheld from suppliers last year.", who: "Accountant", committee: "finance", late: "₱1,000 per failure plus compromise penalties.", due: ({ y }) => mnl(y, 3, 1) },
  { id: "bir-books", agency: "BIR", freq: "annual", title: "Bind and submit last year's books of accounts", what: "Loose-leaf or computerised books for last year, bound and submitted to the RDO.", who: "Accountant", committee: "finance", late: "Compromise penalty, and audit trouble later.", due: ({ y }) => mnl(y, 1, 15) },

  /* ---------------- Staff benefits ---------------- */
  { id: "sss", agency: "SSS", freq: "monthly", title: "SSS contributions for staff", what: "Employer and employee SSS contributions for the building's own staff (agency guards and cleaners are remitted by their agency; we check their proof).", who: "Accountant", committee: "finance", late: "2% a month penalty (RA 11199), and staff can't claim loans or sickness benefits.", penaltyRate: 0.02,
    due: ({ y, m }) => { const [ny, nm] = next(y, m!); return mnl(ny, nm + 1, 0); } },
  { id: "philhealth", agency: "PhilHealth", freq: "monthly", title: "PhilHealth premiums for staff", what: "Monthly PhilHealth premiums for the building's own staff.", who: "Accountant", committee: "finance", late: "Interest on the late premium, and staff can be refused hospital benefits.", penaltyRate: 0.03,
    due: ({ y, m }) => { const [ny, nm] = next(y, m!); return mnl(ny, nm, 15); } },
  { id: "pagibig", agency: "Pag-IBIG", freq: "monthly", title: "Pag-IBIG contributions for staff", what: "Monthly Pag-IBIG savings for the building's own staff (the exact day, 10th to 15th, depends on the employer's name).", who: "Accountant", committee: "finance", late: "1/10 of 1% a day penalty, and staff loans are put on hold.", penaltyRate: 0.03,
    due: ({ y, m }) => { const [ny, nm] = next(y, m!); return mnl(ny, nm, 15); } },
  { id: "pay-13th", agency: "DOLE", freq: "annual", title: "13th-month pay to staff", what: "One-twelfth of the year's basic pay, for every rank-and-file employee.", who: "Accountant + manager", committee: "finance", late: "A labour complaint, and unhappy staff at Christmas.", due: ({ y }) => mnl(y, 12, 24) },
  { id: "dole-13th", agency: "DOLE", freq: "annual", title: "13th-month pay report to DOLE", what: "Report that last year's 13th-month pay was given.", who: "Accountant", committee: "finance", late: "Possible DOLE inspection findings.", due: ({ y }) => mnl(y, 1, 15) },
  { id: "dole-amr", agency: "DOLE", freq: "annual", title: "Annual medical report (workplace safety)", what: "Occupational safety and health report on staff medical exams for last year.", who: "Safety officer", committee: "security", late: "Fines under the OSH law (RA 11058).", due: ({ y }) => mnl(y, 3, 31) },

  /* ---------------- Makati City ---------------- */
  { id: "lgu-barangay", agency: "Makati City", freq: "annual", title: "Barangay clearance", what: "Needed before the business permit is renewed.", who: "Admin officer", committee: "finance", late: "The business permit can't be renewed without it.", due: ({ y }) => mnl(y, 1, 15) },
  { id: "lgu-permit", agency: "Makati City", freq: "annual", title: "Business permit renewal", what: "Mayor's permit for the corporation, with the fire safety inspection fee.", who: "Admin officer", committee: "finance", late: "25% surcharge and 2% a month interest on the permit fees (Local Government Code), and a possible closure notice.", penaltyRate: 0.27, due: ({ y }) => mnl(y, 1, 20) },
  { id: "lgu-ctc", agency: "Makati City", freq: "annual", title: "Community tax certificate (corporate cedula)", what: "Yearly corporate community tax.", who: "Admin officer", committee: "finance", late: "24% a year interest.", due: ({ y }) => mnl(y, 3, 0) },
  { id: "lgu-rpt", agency: "Makati City", freq: "quarterly", title: "Real property tax on the common areas", what: "Quarterly real property tax on the land and common areas owned by the corporation. Paying the whole year by Jan 31 usually earns a discount.", who: "Admin officer", committee: "finance", late: "2% a month interest, up to 36 months (Local Government Code Sec. 255).", penaltyRate: 0.02,
    due: ({ y, q }) => mnl(y, qEnd(q!) + 1, 0) },

  /* ---------------- SEC and the board ---------------- */
  { id: "board-budget", agency: "Board", freq: "annual", title: "Approve next year's budget and dues", what: "The board approves the operating budget, reserve contribution and dues rate for next year.", who: "Treasurer + manager", committee: "finance", late: "Dues can't change on Jan 1, and the reserve fund falls behind.", due: ({ y }) => mnl(y, 11, 30) },
  { id: "board-auditor", agency: "Board", freq: "annual", title: "Appoint the external auditor", what: "Board resolution engaging the independent CPA for this year's audit.", who: "Treasurer", committee: "finance", late: "The audit (and the April 15 tax return) slips.", due: ({ y }) => mnl(y, 12, 15) },
  { id: "board-close", agency: "Board", freq: "annual", title: "Close last year's books", what: "December statements final, bank accounts reconciled, ready for the auditor.", who: "Accountant", committee: "finance", late: "The audit can't start.", due: ({ y }) => mnl(y, 1, 31) },
  { id: "board-afs", agency: "Board", freq: "annual", title: "Audited financial statements signed", what: "The external auditor signs last year's statements; the board approves them.", who: "External auditor + treasurer", committee: "finance", late: "The BIR annual return and the SEC filing are late too.", due: ({ y }) => mnl(y, 3, 31) },
  { id: "sec-afs", agency: "SEC", freq: "annual", title: "File audited statements with the SEC", what: "Last year's audited financial statements. The exact day depends on the last digit of Skyland's SEC registration number.", who: "Corporate secretary", committee: "finance", late: "SEC fines that grow each year, and possible delinquent status.", due: ({ y }) => mnl(y, 5, 15) },
];

/** AGM-based deadlines. The AGM date comes from Meetings (kind AGM). */
const AGM_RULES: (ComplianceRule & { offsetDays: number })[] = [
  { id: "agm-notice", agency: "Board", freq: "annual", title: "Send the AGM notice, agenda and proxy forms", what: "At least 21 days before the meeting unless the by-laws say otherwise (Revised Corporation Code Sec. 49).", who: "Corporate secretary", committee: "finance", late: "The AGM may have to be moved.", offsetDays: -21, due: () => null },
  { id: "agm", agency: "Board", freq: "annual", title: "Annual general meeting", what: "Elect trustees, present the audited statements, budget and plans.", who: "President + corporate secretary", committee: "finance", late: "Owners can ask the SEC to call the meeting.", offsetDays: 0, due: () => null },
  { id: "sec-gis", agency: "SEC", freq: "annual", title: "File the General Information Sheet with the SEC", what: "The new trustees and officers, within 30 days after the AGM.", who: "Corporate secretary", committee: "finance", late: "SEC fines, and banks may refuse new signatories.", offsetDays: 30, due: () => null },
];

/** Things people often ask about that Skyland does not need to file, and why. */
export const NOT_NEEDED: { form: string; why: string }[] = [
  { form: "BIR 2550Q (quarterly VAT)", why: "Skyland is not VAT-registered: dues are VAT-exempt, and taxable income (parking, rentals) is under the ₱3M a year VAT threshold. It turns on if that income passes ₱3M." },
  { form: "DHSUD (ex-HLURB) registration and annual report", why: "Those are for homeowners' associations under RA 9904. Skyland is a condominium corporation registered with the SEC, so it files with the SEC instead." },
  { form: "BIR annual registration fee (Form 0605)", why: "Abolished in 2024 by the Ease of Paying Taxes Act (RA 11976)." },
];

export type Status = "DONE" | "NOT_NEEDED" | "OVERDUE" | "DUE_SOON" | "UPCOMING";
export type Deadline = {
  key: string; period: string; periodLabel: string; agency: Agency; form?: string; title: string; what: string; who: string; late: string;
  dueAt: Date; status: Status; daysLeft: number; amount: number | null; reference?: string | null; filedBy?: string; filedAt?: Date;
  /** Who follows up, and why, when it is late. */
  level: Level; committee: CommitteeId | null; followUp: string; href?: string; source: "rule" | "permit" | "agm";
};

const QN = ["", "Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"];
const MN = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function periodsFor(freq: Freq, now: Date): Period[] {
  const y = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric" }).format(now));
  const mo = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", month: "numeric" }).format(now));
  const out: Period[] = [];
  if (freq === "monthly") for (let i = -5; i <= 4; i++) { const d = new Date(Date.UTC(y, mo - 1 + i, 1)); out.push({ key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 }); }
  if (freq === "quarterly") { const q0 = Math.ceil(mo / 3); for (let i = -3; i <= 2; i++) { const n = y * 4 + q0 - 1 + i; out.push({ key: `${Math.floor(n / 4)}-Q${(n % 4) + 1}`, y: Math.floor(n / 4), q: (n % 4) + 1 }); } }
  if (freq === "annual") for (let i = -1; i <= 1; i++) out.push({ key: String(y + i), y: y + i });
  return out;
}
const periodLabel = (r: { freq: Freq; id: string }, p: Period) =>
  r.freq === "monthly" ? `${MN[p.m!]} ${p.y}` : r.freq === "quarterly" ? `${QN[p.q!]} ${p.y}` : /^(bir-(1702|1604|2316|books)|dole-13th|dole-amr|board-(close|afs)|sec-afs)/.test(r.id) ? `Year ${p.y - 1}` : String(p.y);

/** Who follows up on a deadline that is not done, using the same levels as resident concerns (lib/routing.ts). */
export function followUpFor(d: { status: Status; daysLeft: number; committee: CommitteeId; amount: number | null; penaltyRate?: number; safety?: boolean }): { level: Level; committee: CommitteeId | null; followUp: string } {
  const c = COMMITTEES[d.committee].name;
  if (d.status === "DONE" || d.status === "NOT_NEEDED") return { level: "MANAGEMENT", committee: null, followUp: "Done." };
  if (d.status !== "OVERDUE") return { level: "MANAGEMENT", committee: null, followUp: d.daysLeft <= 7 ? "Building management is on it; the preparer gets daily reminders." : "On the calendar; reminders start 7 days before." };
  const late = -d.daysLeft;
  const penalty = d.amount && d.penaltyRate ? d.amount * d.penaltyRate : 0;
  if (d.safety) return { level: "BOARD", committee: d.committee, followUp: `A safety permit has lapsed, so the board is alerted and the ${c} follows up daily.` };
  if (late > 15) return { level: "BOARD", committee: d.committee, followUp: `More than 15 days late, so it goes to the board.` };
  if (penalty > ROUTE_LIMITS.committee) return { level: "BOARD", committee: d.committee, followUp: `The penalty could pass ${peso(ROUTE_LIMITS.committee)}, so it goes to the board.` };
  return { level: "COMMITTEE", committee: d.committee, followUp: `It's late, so the ${c} follows up with the preparer until it's filed.` };
}

const PERMIT_COMMITTEE = (title: string): { committee: CommitteeId; safety: boolean } =>
  /fire|fsic|evacuation|elevator/i.test(title) ? { committee: "security", safety: /fire|fsic|elevator/i.test(title) } : /insurance/i.test(title) ? { committee: "finance", safety: false } : { committee: "building", safety: false };

/** Supplier withholding by month paid, from paid bills: { "2026-10": 1234.5 }. */
async function ewtByMonth(): Promise<Record<string, number>> {
  const bills = await prisma.vendorBill.findMany({ where: { status: "PAID", paidAt: { not: null } }, select: { paidAt: true, ewt: true } });
  const out: Record<string, number> = {};
  for (const b of bills) { const k = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(b.paidAt!).slice(0, 7); out[k] = (out[k] ?? 0) + Number(b.ewt); }
  return out;
}

/** The calendar from 4 months back to 5 months ahead, soonest first, with done items included. */
export async function deadlines(buildingId: string, opts: { back?: number; ahead?: number } = {}): Promise<Deadline[]> {
  const now = nowManila();
  const from = now.getTime() - (opts.back ?? 120) * 86400000, to = now.getTime() + (opts.ahead ?? 150) * 86400000;
  const [filings, permits, agm, ewt] = await Promise.all([
    prisma.filing.findMany({ where: { buildingId } }),
    prisma.complianceItem.findMany({ where: { buildingId, mandatory: true, expiresAt: { not: null } } }),
    prisma.meeting.findFirst({ where: { kind: "AGM" }, orderBy: { startsAt: "desc" } }).catch(() => null),
    ewtByMonth(),
  ]);
  const done = new Map(filings.map((f) => [`${f.key}|${f.period}`, f]));
  const mday = (d: Date) => Math.floor((d.getTime() + 8 * 3600000) / 86400000); // calendar day in Manila
  const days = (d: Date) => mday(d) - mday(now);
  const statusOf = (dueAt: Date, f?: (typeof filings)[number]): Status => f ? (f.status === "NOT_NEEDED" ? "NOT_NEEDED" : "DONE") : dueAt.getTime() < now.getTime() ? "OVERDUE" : days(dueAt) <= 14 ? "DUE_SOON" : "UPCOMING";
  const out: Deadline[] = [];

  const push = (r: ComplianceRule, p: Period, dueAt: Date, source: Deadline["source"]) => {
    if (dueAt.getTime() < from || dueAt.getTime() > to) return;
    const f = done.get(`${r.id}|${p.key}`);
    let amount: number | null = f?.amount != null ? Number(f.amount) : null;
    if (amount == null && r.amountFrom === "ewt-month" && p.m) amount = ewt[p.key] ?? null;
    if (amount == null && r.amountFrom === "ewt-quarter" && p.q) { const m3 = `${p.y}-${String(qEnd(p.q)).padStart(2, "0")}`; amount = ewt[m3] ?? null; }
    const status = statusOf(dueAt, f);
    const fu = followUpFor({ status, daysLeft: days(dueAt), committee: r.committee, amount, penaltyRate: r.penaltyRate });
    out.push({ key: r.id, period: p.key, periodLabel: periodLabel(r, p), agency: r.agency, form: r.form, title: r.title, what: r.what, who: r.who, late: r.late, dueAt, status, daysLeft: days(dueAt), amount, reference: f?.reference, filedBy: f?.filedBy, filedAt: f?.filedAt, ...fu, source });
  };
  for (const r of RULES) for (const p of periodsFor(r.freq, now)) { const d = r.due(p); if (d) push(r, p, d, "rule"); }
  if (agm) {
    const y = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric" }).format(agm.startsAt));
    for (const r of AGM_RULES) push(r, { key: String(y), y }, new Date(agm.startsAt.getTime() + r.offsetDays * 86400000), "agm");
  }
  for (const c of permits) {
    const dueAt = c.expiresAt!;
    if (dueAt.getTime() < from || dueAt.getTime() > to) continue;
    const { committee, safety } = PERMIT_COMMITTEE(c.title);
    const status: Status = dueAt.getTime() < now.getTime() ? "OVERDUE" : days(dueAt) <= 30 ? "DUE_SOON" : "UPCOMING";
    const fu = followUpFor({ status, daysLeft: days(dueAt), committee, amount: null, safety });
    out.push({ key: `permit-${c.id}`, period: fmtDate(dueAt), periodLabel: `Expires ${fmtDate(dueAt)}`, agency: c.kind === "INSURANCE" ? "Insurance" : "Permits", title: `Renew: ${c.title}`, what: c.renewal || `Issued by ${c.authority}.`, who: c.ownerName ?? "Operations head", late: safety ? "The building operates without a valid safety permit: BFP or the Building Official can fine or close the facility, and insurance may not pay." : c.kind === "INSURANCE" ? "No cover if something happens after expiry." : "Fines and a possible notice of violation.", dueAt, status, daysLeft: days(dueAt), amount: null, ...fu, href: `/data/compliance#c-${c.id}`, source: "permit" });
  }
  return out.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
}

export const ruleById = (id: string) => [...RULES, ...AGM_RULES].find((r) => r.id === id);

/** The short version, for the board's Ask AI and the home screen. */
export async function complianceSummary(buildingId: string) {
  const all = await deadlines(buildingId);
  const open = all.filter((d) => d.status === "OVERDUE" || d.status === "DUE_SOON" || d.status === "UPCOMING");
  const overdue = all.filter((d) => d.status === "OVERDUE");
  const soon = all.filter((d) => d.status === "DUE_SOON");
  const doneCount = all.filter((d) => d.status === "DONE" && d.dueAt.getTime() < nowManila().getTime()).length;
  const pastDue = all.filter((d) => d.dueAt.getTime() < nowManila().getTime() && d.status !== "NOT_NEEDED").length;
  return { all, open, overdue, soon, next: open.filter((d) => d.status !== "OVERDUE").slice(0, 5), onTimePct: pastDue ? (doneCount / pastDue) * 100 : 100 };
}

export const dueText = (d: Deadline) => d.status === "DONE" ? `done${d.filedAt ? ` ${fmtDate(d.filedAt)}` : ""}` : d.status === "NOT_NEEDED" ? "not needed" : d.daysLeft < 0 ? `${-d.daysLeft} day${d.daysLeft === -1 ? "" : "s"} late` : d.daysLeft === 0 ? "due today" : d.daysLeft === 1 ? "due tomorrow" : `due in ${d.daysLeft} days`;
export const deadlineName = (d: Deadline) => `${d.form ? `${d.agency} ${d.form}: ` : ""}${d.title}${d.source === "permit" || /^\d{4}$/.test(d.periodLabel) ? "" : ` (${d.periodLabel})`}`;

export const COMPLIANCE_FOR_PROMPT = `ACCOUNTING & COMPLIANCE (Skyland's working calendar; the accountant confirms dates each January):
- Dues are not income and not subject to VAT (BIR v. First E-Bank Tower, 2020). Taxable: parking, space rentals, antenna leases, interest.
- Skyland is a withholding agent: BIR 1601-C (staff tax, 10th of next month, Dec on Jan 15); 0619-E (supplier withholding, 10th of next month, months 1-2 of each quarter); 1601-EQ (last day of the month after the quarter); 2307 certificates to suppliers by the 20th after the quarter; 1604-C and 2316 by Jan 31; 1604-E by Mar 1.
- Non-VAT, so 2551Q (3% percentage tax on non-dues income, 25th after the quarter), 1702Q (60 days after Q1-Q3) and 1702-RT with audited statements by Apr 15. 2550Q (VAT) is not needed unless taxable income passes ₱3M a year. The ₱500 BIR registration fee was abolished in 2024 (RA 11976).
- Staff: SSS by the last day of the next month (2%/month penalty); PhilHealth and Pag-IBIG by the 15th of the next month; 13th-month pay by Dec 24, DOLE report by Jan 15. Agency guards and cleaners are remitted by their agency; management checks the agency's proof monthly.
- Makati: barangay clearance (Jan 15), business permit (Jan 20; 25% surcharge + 2%/month if late), corporate cedula (end Feb), real property tax on common areas quarterly (Mar 31, Jun 30, Sep 30, Dec 31; discount for paying the year by Jan 31).
- Permits (FSIC, elevator certificates, genset permit, sanitary, water tests) and insurance come from the compliance register; a lapsed safety permit alerts the board.
- SEC (not DHSUD; DHSUD is for homeowners' associations): audited statements around May, General Information Sheet within 30 days after the AGM. AGM notice at least 21 days before (RCC Sec. 49).
- Supplier bills: withholding 2% on services and contractors (incl. security and janitorial agency fees), 5% rent, 10% professional fees (15% for firms paid over ₱720k a year), none on ordinary goods unless BIR names Skyland a top withholding agent. Tax base excludes 12% VAT. Payment approval: up to ₱10,000 the manager; ₱10,001-₱50,000 manager + one board member (the treasurer, for the Finance & audit committee); over ₱50,000 two board members. No invoice, no payment.
- Who follows up on a late filing or remittance: management while it's on time; the Finance & audit committee once it's late (permits: Building or Security & safety committee); the board if it's over 15 days late, the penalty could pass ₱50,000, or a safety permit lapsed.`;
