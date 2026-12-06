/**
 * Ask AI, live data: the person's own account (owners) or the building's numbers (board),
 * so the helper can answer "how much do I owe?" or "what needs my signature?" with real figures.
 * Used three ways: the personal greeting, quick keyword answers (works with no API key),
 * and a facts block added to Claude's prompt when the key is set.
 */
import { prisma } from "./db";
import type { SessionUser } from "./auth";
import { peso, fmtDate, fmtDateTime, nowManila, currentPeriod, monthLabel } from "./format";
import { happinessNow, scoreWord } from "./happiness";
import { overdueAccounts, slaStats } from "./metrics";
import { controlFlags } from "./procurement";
import { complianceSummary, deadlineName, dueText, type Deadline } from "./compliance";
import { billProgress, canApproveBill } from "./payables";
import { COMMITTEES } from "./routing";
import { INCIDENT_KINDS, OUTCOMES, nextClock, type IncidentKind } from "./protection";

export type Link = { label: string; href: string };
export type Live = { reply: string; links: Link[]; next: string[] };

const has = (q: string, ...w: (string | RegExp)[]) => w.some((x) => (typeof x === "string" ? q.includes(x) : x.test(q)));

/* ---------------- Owner ---------------- */

async function ownerFacts(user: SessionUser) {
  const now = nowManila();
  const units = await prisma.unit.findMany({ where: { ownerId: user.id }, orderBy: { code: "asc" } });
  const ids = units.map((u) => u.id);
  const [bills, pays, wos, amen, passes, polls, unread, event] = await Promise.all([
    prisma.bill.findMany({ where: { unitId: { in: ids }, status: { not: "PAID" } }, orderBy: { period: "asc" } }),
    prisma.payment.findMany({ where: { bill: { unitId: { in: ids } } }, orderBy: { createdAt: "desc" }, take: 1 }),
    prisma.workOrder.findMany({ where: { OR: [{ reporterId: user.id }, { unitId: { in: ids } }], status: { not: "DONE" } }, orderBy: { createdAt: "desc" }, take: 4 }),
    prisma.amenityBooking.findMany({ where: { userId: user.id, status: "CONFIRMED", start: { gte: now } }, orderBy: { start: "asc" }, take: 3, include: { amenity: true } }),
    prisma.pass.findMany({ where: { userId: user.id, validTo: { gte: now } }, orderBy: { validFrom: "asc" }, take: 3 }),
    prisma.poll.findMany({ where: { closesAt: { gte: now }, votes: { none: { userId: user.id } } }, take: 3 }),
    prisma.delivery.findMany({ where: { userId: user.id, channel: "APP", readAt: null }, orderBy: { createdAt: "desc" }, take: 3, include: { announcement: true } }),
    prisma.event.findFirst({ where: { startsAt: { gte: now } }, orderBy: { startsAt: "asc" } }),
  ]);
  const due = bills.reduce((s, b) => s + Number(b.amount) - Number(b.paid), 0);
  const overdue = bills.some((b) => b.dueDate < now);
  return { units, bills, due, overdue, lastPay: pays[0], wos, amen, passes, polls, unread, event };
}
type OF = Awaited<ReturnType<typeof ownerFacts>>;

const woLine = (w: OF["wos"][number]) => `**${w.title}** (WO-${w.number}): ${w.status.replace("_", " ").toLowerCase()}${w.assignee ? `, with ${w.assignee}` : ""}`;

function ownerDues(f: OF): Live {
  if (!f.units.length) return { reply: "No unit is linked to your account yet po. The admin office can link it for you.", links: [], next: [] };
  if (!f.due) return { reply: `You're all paid up po, salamat! 🎉${f.lastPay ? ` Your last payment was ${peso(Number(f.lastPay.amount))} on ${fmtDate(f.lastPay.createdAt)}.` : ""}`, links: [{ label: "See my bills", href: "/my" }], next: ["How are dues computed?", "Where do our dues go?"] };
  const lines = f.bills.map((b) => `- ${monthLabel(b.period)}: ${peso(Number(b.amount) - Number(b.paid))}, due ${fmtDate(b.dueDate)}${b.dueDate < nowManila() ? " (overdue)" : ""}`);
  return {
    reply: `You owe **${peso(f.due)}** po${f.overdue ? ", and part of it is overdue. A 2% monthly penalty applies after 30 days, so it's best to settle soon" : ""}.\n\n${lines.join("\n")}\n\nYou can pay by GCash, Maya or card in a few taps.`,
    links: [{ label: "Pay now", href: "/my" }], next: ["How are dues computed?", "Can I pay in instalments?"],
  };
}
function ownerRepairs(f: OF): Live {
  if (!f.wos.length) return { reply: "You have no open repair tickets po. 👍 If something's broken, just tell me what and where, and I'll draft the ticket.", links: [{ label: "Report a problem", href: "/report" }], next: ["Report a repair", "Who pays for leaks from the unit above?"] };
  return { reply: `You have ${f.wos.length} open ticket${f.wos.length > 1 ? "s" : ""}:\n\n${f.wos.map((w) => "- " + woLine(w)).join("\n")}\n\nYou'll get an update each time the status changes.`, links: [{ label: "See my tickets", href: "/my" }], next: ["Report a repair", "Talk to a person"] };
}
function ownerBookings(f: OF): Live {
  const rows = [...f.amen.map((b) => `- **${b.amenity.name}**, ${fmtDateTime(b.start)}`), ...f.passes.map((p) => `- Guest pass for **${p.name}**, ${fmtDate(p.validFrom)} (code ${p.code})`)];
  if (!rows.length) return { reply: "Nothing booked yet po. Want me to book the pool, the gym or the function room, or make a guest pass?", links: [], next: ["Book the function room", "Guest pass for today"] };
  return { reply: `Here's what you have coming up:\n\n${rows.join("\n")}`, links: [{ label: "Bookings", href: "/amenities" }, { label: "Passes", href: "/passes" }], next: ["Book the function room", "Guest pass for today"] };
}
function ownerNews(f: OF): Live {
  const rows = f.unread.map((d) => `- **${d.announcement.title}**`);
  if (f.event) rows.push(`- Coming up: **${f.event.title}**, ${fmtDateTime(f.event.startsAt)}`);
  if (f.polls.length) rows.push(`- ${f.polls.length} vote${f.polls.length > 1 ? "s" : ""} waiting for you: ${f.polls.map((p) => p.question).join("; ")}`);
  if (!rows.length) return { reply: "All quiet po. No new building updates for you right now.", links: [{ label: "Building updates", href: "/updates" }], next: [] };
  return { reply: `Here's what's new at Skyland:\n\n${rows.join("\n")}`, links: [{ label: "Building updates", href: "/updates" }, ...(f.polls.length ? [{ label: "Vote now", href: "/polls" }] : [])], next: ["What's my balance?"] };
}

async function ownerCompliance(user: SessionUser): Promise<Live> {
  const c = await complianceSummary(user.buildingId);
  const late = c.overdue;
  const permitsOk = !late.some((d) => d.source === "permit");
  return {
    reply: `${late.length ? `Mostly yes po. ${c.onTimePct.toFixed(0)}% of the building's tax returns, government remittances and permit renewals in the last 4 months were done on time. ${late.length} ${late.length === 1 ? "item is" : "items are"} late right now and being followed up: ${late.map((d) => `${d.title.replace(/^Renew: /, "")} (${whoHas(d)})`).join("; ")}.` : `Yes po! 🎉 Everything due in the last 4 months (BIR, SSS, PhilHealth, Pag-IBIG, Makati permits) was filed, and nothing is late.`}${permitsOk ? " All safety permits are valid." : ""}\n\nNext up: ${c.next.slice(0, 2).map((d) => `${d.title} (${fmtDate(d.dueAt)})`).join(", ")}.\n\nIf you think something wasn't paid or filed, tell me and I'll raise it to the Finance & audit committee.`,
    links: [], next: ["Raise a concern about a late remittance", "Are association dues subject to VAT or income tax?"],
  };
}

/* ---------------- Board ---------------- */

async function boardFacts(user: SessionUser) {
  const period = currentPeriod();
  const [hap, overdue, sla, sign, escalated, openWO, bills, flags, comp, vbills, incidents] = await Promise.all([
    happinessNow(), overdueAccounts(), slaStats(30),
    prisma.purchaseRequest.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 5 }),
    prisma.workOrder.findMany({ where: { status: "ESCALATED" }, take: 3, orderBy: { createdAt: "desc" } }),
    prisma.workOrder.count({ where: { status: { not: "DONE" } } }),
    prisma.bill.aggregate({ where: { period }, _sum: { amount: true, paid: true } }),
    controlFlags().catch(() => []),
    complianceSummary(user.buildingId).catch(() => null),
    prisma.vendorBill.findMany({ where: { status: { in: ["FOR_APPROVAL", "APPROVED"] } }, orderBy: { dueDate: "asc" } }).catch(() => []),
    prisma.incident.findMany({ where: { buildingId: user.buildingId }, orderBy: { discoveredAt: "desc" }, take: 20 }).catch(() => []),
  ]);
  const myBills = vbills.filter((b) => canApproveBill(b, user).ok);
  const billed = Number(bills._sum.amount ?? 0), paid = Number(bills._sum.paid ?? 0);
  const openInc = incidents.filter((i) => i.status !== "CLOSED");
  return { hap, overdue, sla, sign, escalated, openWO, billed, paid, pct: billed ? (paid / billed) * 100 : 0, period, flags, comp, vbills, myBills, incidents, openInc };
}
type BF = Awaited<ReturnType<typeof boardFacts>>;

const prTitle = (p: BF["sign"][number]) => `${p.title} (PR-${p.number}, from ${p.requester})`;

function boardSummary(f: BF): Live {
  const late = f.overdue.filter((o) => o.days > 60);
  return {
    reply: [
      `Here's Skyland today:`, "",
      `- **Happiness ${f.hap.score.toFixed(0)}/100** (${scoreWord(f.hap.score)}), ${f.hap.score >= f.hap.lastMonth ? "up" : "down"} from ${f.hap.lastMonth.toFixed(0)} last month. ${f.hap.detractors} resident${f.hap.detractors === 1 ? "" : "s"} unhappy.`,
      `- **${f.sign.length} spending request${f.sign.length === 1 ? "" : "s"}** waiting for sign-off.`,
      `- **${monthLabel(f.period)} dues ${f.pct.toFixed(0)}% collected** (${peso(f.paid)} of ${peso(f.billed)}). ${late.length} unit${late.length === 1 ? "" : "s"} over 60 days late.`,
      `- **${f.openWO} open repairs**, ${f.sla.pct.toFixed(0)}% done on time${f.escalated.length ? `, ${f.escalated.length} escalated` : ""}.`,
      ...(f.comp ? [f.comp.overdue.length ? `- **${f.comp.overdue.length} government deadline${f.comp.overdue.length > 1 ? "s" : ""} late**: ${f.comp.overdue.slice(0, 2).map((d) => `${deadlineName(d)}, ${whoHas(d)}`).join("; ")}.` : `- **Taxes, remittances and permits: nothing late.**${f.comp.next[0] ? ` Next: ${deadlineName(f.comp.next[0])}, ${dueText(f.comp.next[0])}.` : ""}`] : []),
      ...(f.myBills.length ? [`- **${f.myBills.length} supplier bill${f.myBills.length > 1 ? "s" : ""}** waiting for your approval (${peso(f.myBills.reduce((s, b) => s + Number(b.amount), 0))}).`] : []),
      ...(f.flags.length ? [`- **${f.flags.length} spending red flag${f.flags.length > 1 ? "s" : ""}** worth a look.`] : []),
      ...(f.openInc.length ? [`- **${f.openInc.length} open incident${f.openInc.length > 1 ? "s" : ""}**: ${f.openInc.slice(0, 2).map(incLine).join("; ")}.`] : []),
    ].join("\n"),
    links: [{ label: "Building overview", href: "/board" }, { label: "Accounting & compliance", href: "/accounting" }], next: ["What needs my approval?", "Any late taxes or permits?", "Who is behind on dues?"],
  };
}
function boardApprovals(f: BF): Live {
  if (f.myBills.length) {
    const pr = f.sign.length ? `\n\nAlso ${f.sign.length} purchase request${f.sign.length > 1 ? "s" : ""}: ${f.sign.map((p) => prTitle(p)).join("; ")}.` : "";
    return { reply: `${f.myBills.length} supplier bill${f.myBills.length > 1 ? "s need" : " needs"} your approval before payment:\n\n${f.myBills.map(billLine).join("\n")}${pr}`, links: [{ label: "Approve bills", href: "/accounting?tab=bills" }, ...(f.sign.length ? [{ label: "Purchase requests", href: "/procurement" }] : [])], next: ["How much tax do we withhold from suppliers?", "Any late taxes or permits?"] };
  }
  if (!f.sign.length) return { reply: "Nothing is waiting for your signature right now. 👍", links: [{ label: "Spending", href: "/procurement" }], next: ["Any spending red flags?"] };
  return { reply: `${f.sign.length} request${f.sign.length > 1 ? "s are" : " is"} waiting for sign-off:\n\n${f.sign.map((p) => `- **${prTitle(p)}**`).join("\n")}\n\nEach one shows the quotes compared and who already approved.`, links: [{ label: "Review and sign", href: "/procurement" }], next: ["Any spending red flags?", "How much did we save this year?"] };
}
function boardHappiness(f: BF): Live {
  return { reply: `Resident happiness is **${f.hap.score.toFixed(0)}/100** (${scoreWord(f.hap.score)}), from ${f.hap.responses} ratings in the last 30 days. Last month it was ${f.hap.lastMonth.toFixed(0)}. ${f.hap.promoters} residents gave 5 stars and ${f.hap.detractors} gave 1-2 stars; the manager follows up with each unhappy resident within a day.`, links: [{ label: "Resident happiness", href: "/happiness" }], next: ["What makes residents unhappy?", "Give me today's summary"] };
}
function boardDues(f: BF): Live {
  const late = f.overdue.filter((o) => o.days > 60);
  const total = f.overdue.reduce((s, o) => s + o.amount, 0);
  return { reply: `${monthLabel(f.period)} dues are **${f.pct.toFixed(0)}% collected** (${peso(f.paid)} of ${peso(f.billed)}). ${f.overdue.length} unit${f.overdue.length === 1 ? "" : "s"} owe ${peso(total)} in past balances; ${late.length} are more than 60 days late. Reminders go out automatically, and the house rules set the penalty and next steps.`, links: [{ label: "Dues & collections", href: "/collections" }], next: ["Can we post the delinquent owners list?", "Give me today's summary"] };
}
function boardRepairs(f: BF): Live {
  return { reply: `There are **${f.openWO} open repairs**. In the last 30 days ${f.sla.closed} were closed, ${f.sla.pct.toFixed(0)}% within deadline, rated ${f.sla.rating.toFixed(1)}/5 by owners.${f.escalated.length ? `\n\nEscalated:\n${f.escalated.map((w) => `- **${w.title}** (${w.location})`).join("\n")}` : ""}`, links: [{ label: "Repairs", href: "/work-orders" }], next: ["Give me today's summary"] };
}
function boardFlags(f: BF): Live {
  if (!f.flags.length) return { reply: "No spending red flags right now. 👍", links: [{ label: "Spending controls", href: "/procurement?tab=controls" }], next: [] };
  return { reply: `${f.flags.length} spending red flag${f.flags.length > 1 ? "s" : ""}, ${peso(f.flags.reduce((s, x) => s + x.atStake, 0))} at stake. Top ones:\n\n${f.flags.slice(0, 3).map((x) => `- ${x.title}`).join("\n")}`, links: [{ label: "Review", href: "/procurement?tab=controls" }], next: ["What needs my approval?"] };
}

const whoHas = (d: Deadline) => (d.level === "BOARD" ? "with the board" : d.committee ? `with the ${COMMITTEES[d.committee].name}` : "with building management");
const billLine = (b: BF["vbills"][number]) => `- **${b.vendorName}**, ${b.description}: ${peso(Number(b.amount))}${Number(b.ewt) > 0 ? ` (pay ${peso(Number(b.netPay))} after ${peso(Number(b.ewt))} withholding)` : ""}, due ${fmtDate(b.dueDate)}. ${billProgress(b).rule.label}.`;

function boardCompliance(f: BF): Live {
  const c = f.comp;
  if (!c) return { reply: "I couldn't load the compliance calendar just now po. Please open Accounting & compliance.", links: [{ label: "Accounting & compliance", href: "/accounting" }], next: [] };
  const late = c.overdue.map((d) => `- **${deadlineName(d)}**: ${dueText(d)}, ${whoHas(d)}. ${d.followUp}`);
  const next = c.next.slice(0, 4).map((d) => `- ${deadlineName(d)}: ${fmtDate(d.dueAt)} (${dueText(d)})`);
  return {
    reply: `${late.length ? `**${late.length} late:**\n${late.join("\n")}` : "**Nothing late.** 👍"}\n\n**Coming up:**\n${next.join("\n")}\n\n${c.onTimePct.toFixed(0)}% of everything due in the last 4 months was done on time.`,
    links: [{ label: "All deadlines", href: "/accounting" }], next: ["What taxes and government filings does our condo corporation have?", "What needs my approval?"],
  };
}
function boardPayables(f: BF): Live {
  const forApproval = f.vbills.filter((b) => b.status === "FOR_APPROVAL"), toPay = f.vbills.filter((b) => b.status === "APPROVED");
  if (!f.vbills.length) return { reply: "No supplier bills waiting right now. 👍", links: [{ label: "Bills to pay", href: "/accounting?tab=bills" }], next: [] };
  return {
    reply: `${forApproval.length} bill${forApproval.length === 1 ? "" : "s"} waiting for approval (${peso(forApproval.reduce((s, b) => s + Number(b.amount), 0))}), ${f.myBills.length} of them need${f.myBills.length === 1 ? "s" : ""} you. ${toPay.length} approved and ready to pay.\n\n${forApproval.slice(0, 4).map(billLine).join("\n")}\n\nWithholding is taken out automatically and each supplier gets a BIR 2307.`,
    links: [{ label: "Bills to pay", href: "/accounting?tab=bills" }], next: ["How much tax do we withhold from suppliers?", "Any late taxes or permits?"],
  };
}

const incLine = (i: BF["incidents"][number]) => { const c = nextClock(i); return `IR-${i.number} ${i.title}${c ? ` (${c.label.toLowerCase()}: ${c.left})` : " (root cause in, board to decide)"}`; };
function boardIncidents(f: BF): Live {
  const closed = f.incidents.filter((i) => i.status === "CLOSED").slice(0, 3);
  const open = f.openInc.map((i) => `- ${INCIDENT_KINDS[i.kind as IncidentKind]?.icon ?? ""} **${incLine(i)}**${i.amount ? `, ${peso(Number(i.amount))} at stake` : ""}`);
  return {
    reply: `${open.length ? `**${open.length} open incident${open.length > 1 ? "s" : ""}:**\n${open.join("\n")}` : "**No open incidents.** 👍"}${closed.length ? `\n\n**Recently closed:**\n${closed.map((i) => `- IR-${i.number} ${i.title}: ${OUTCOMES[i.outcome as keyof typeof OUTCOMES] ?? "closed"}`).join("\n")}` : ""}\n\nEvery loss, injury or missed safety check reaches the board within 24 hours, with the root cause in writing within 7 days.`,
    links: [{ label: "Incidents", href: "/protection?tab=incidents" }], next: ["Who pays if staff steal our dues?", "Give me today's summary"],
  };
}

/* ---------------- Public API ---------------- */

/** A quick answer from live data when the question is clearly about the person's own account or the building's numbers. */
export async function liveAnswer(user: SessionUser, question: string): Promise<Live | null> {
  const q = question.toLowerCase();
  if (user.role === "OWNER") {
    const law = has(q, "who pays", "sino magbabayad", "rule", "law", "allowed", "pwede ba", "can i", "computed", "instal", "where do our dues");
    if (law) return null;
    if (has(q, "balance", "magkano", "how much do i owe", "owe", "utang", "my bill", "my dues", "soa", "statement", "bayaran ko", "babayaran")) return ownerDues(await ownerFacts(user));
    if (has(q, "my ticket", "my repair", "repair status", "status ng", "status of my", "kumusta ang repair", "is my", "technician coming", "open ticket")) return ownerRepairs(await ownerFacts(user));
    if (has(q, "my booking", "my reservation", "what did i book", "booked", "my passes", "my guest", "expected guest")) return ownerBookings(await ownerFacts(user));
    if (!has(q, "raise", "concern", "complain", "reklamo", "not remitted", "hindi nire-remit", "not paid", "unpaid", "expired")) if (has(q, "up to date on", "taxes paid", "pay its tax", "paid its tax", "pay the tax", "its filings", "remittances", "remitted", "permits valid", "fire safety certificate", "fsic", "business permit", "bayad ba ang buwis", "nagbabayad ba ng buwis")) return ownerCompliance(user);
    if (has(q, "what's new", "whats new", "news", "announcement", "update", "balita", "anything new")) return ownerNews(await ownerFacts(user));
    return null;
  }
  if (user.role === "BOARD" || user.role === "MANAGER" || user.role === "ADMIN") {
    if (has(q, "incident", "any losses", "open losses", "safety incidents") && !has(q, "how fast", "who pays", "who is liable", "what happens")) return boardIncidents(await boardFacts(user));
    const legal = has(q, "can we", "pwede ba", "allowed", "law", "liable", "quorum", "proxy", "vat", "delinquent owners list", "list of");
    if (legal) return null;
    const comp = has(q, " bir", "bir ", "tax", "deadline", "filing", "file the", "remit", "sss", "philhealth", "pag-ibig", "pagibig", "permit", "compliance", "lgu", "1601", "0619", "2307", "1702", "2551", "dole", "13th", "gis", "late taxes", "government");
    const pay = has(q, "bills to pay", "payable", "supplier bill", "vendor bill", "supplier", "withhold", "ewt", "bills waiting", "pay the supplier");
    if (pay && !has(q, "how much tax do we withhold", "what is a 2307")) return boardPayables(await boardFacts(user));
    if (comp && !has(q, "what taxes", "what filings", "do we register", "dhsud", "hlurb", "how much tax")) return boardCompliance(await boardFacts(user));
    const pick = has(q, "summary", "how is the building", "how's the building", "today", "kumusta ang building", "overview", "what needs me", "what should i know", "brief")
      ? boardSummary : has(q, "approv", "sign", "pending", "purchase", "waiting for me")
      ? boardApprovals : has(q, "happy", "happiness", "satisf", "unhappy", "mood", "residents feel")
      ? boardHappiness : has(q, "collection", "dues", "arrear", "behind on", "overdue", "delinquen")
      ? boardDues : has(q, "repair", "work order", "ticket", "escalat", "maintenance")
      ? boardRepairs : has(q, "red flag", "flag", "suspicious", "fraud", "leak of money", "overpa")
      ? boardFlags : null;
    return pick ? pick(await boardFacts(user)) : null;
  }
  return null;
}

/** One line for the greeting, plus three starter questions that fit what is going on for this person right now. */
export async function greeting(user: SessionUser): Promise<{ hello: string; starters: string[] }> {
  const first = user.name.split(" ")[0];
  if (user.role === "OWNER") {
    const f = await ownerFacts(user);
    const bits: string[] = [];
    if (f.due) bits.push(`you have **${peso(f.due)}** due${f.overdue ? " (part overdue)" : ` by ${fmtDate(f.bills[f.bills.length - 1].dueDate)}`}`);
    if (f.wos.length) bits.push(`${f.wos.length} repair${f.wos.length > 1 ? "s" : ""} in progress`);
    if (f.polls.length) bits.push(`${f.polls.length} vote${f.polls.length > 1 ? "s" : ""} waiting`);
    const hello = `Hi ${first}! 👋 ${bits.length ? `Quick heads-up: ${bits.join(", ")}.` : "Everything looks good on your account."} What can I do for you po?`;
    const starters = [f.due ? "What's my balance?" : "What's new in the building?", "Report a repair", "Guest pass for today"];
    return { hello, starters };
  }
  const f = await boardFacts(user);
  const hello = `Hi ${first}! 👋 Happiness is at **${f.hap.score.toFixed(0)}/100**, ${f.sign.length} request${f.sign.length === 1 ? "" : "s"} wait${f.sign.length === 1 ? "s" : ""} for sign-off, and dues are ${f.pct.toFixed(0)}% collected this month.${f.comp?.overdue.length ? ` ${f.comp.overdue.length} government deadline${f.comp.overdue.length > 1 ? "s are" : " is"} late.` : ""} Ask me anything about the building, the law, taxes or the house rules.`;
  return { hello, starters: ["Give me today's summary", "What needs my approval?", f.comp?.overdue.length ? "Any late taxes or permits?" : "Can we post the delinquent owners list?"] };
}

/** Facts block for Claude's prompt, so answers use real numbers. */
export async function factsForPrompt(user: SessionUser): Promise<string> {
  try {
    if (user.role === "OWNER") {
      const f = await ownerFacts(user);
      return [
        `Units: ${f.units.map((u) => u.code).join(", ") || "none"}`,
        `Amount due: ${peso(f.due)}${f.overdue ? " (part overdue)" : ""}`,
        `Open repairs: ${f.wos.map((w) => `WO-${w.number} ${w.title} [${w.status}]`).join("; ") || "none"}`,
        `Upcoming bookings: ${f.amen.map((b) => `${b.amenity.name} ${fmtDateTime(b.start)}`).join("; ") || "none"}`,
        `Active guest passes: ${f.passes.map((p) => `${p.name} ${fmtDate(p.validFrom)}`).join("; ") || "none"}`,
        `Open votes: ${f.polls.map((p) => p.question).join("; ") || "none"}`,
        `Unread building updates: ${f.unread.map((d) => d.announcement.title).join("; ") || "none"}`,
        await complianceSummary(user.buildingId).then((c) => `Building's tax, remittance and permit status: ${c.onTimePct.toFixed(0)}% on time in 4 months; late now: ${c.overdue.map((d) => `${d.title} (${whoHas(d)})`).join("; ") || "none"}`).catch(() => ""),
      ].join("\n");
    }
    const f = await boardFacts(user);
    return [
      `Resident happiness: ${f.hap.score.toFixed(0)}/100 (last month ${f.hap.lastMonth.toFixed(0)}), ${f.hap.responses} ratings, ${f.hap.detractors} unhappy`,
      `Spending requests waiting for sign-off: ${f.sign.map((p) => prTitle(p)).join("; ") || "none"}`,
      `${monthLabel(f.period)} dues collected: ${f.pct.toFixed(0)}% (${peso(f.paid)} of ${peso(f.billed)}); ${f.overdue.length} units with past balances`,
      `Open repairs: ${f.openWO}; ${f.sla.pct.toFixed(0)}% on time in 30 days; escalated: ${f.escalated.map((w) => w.title).join("; ") || "none"}`,
      `Spending red flags: ${f.flags.length}`,
      `Open incidents (loss, safety, missed maintenance): ${f.openInc.map(incLine).join("; ") || "none"}`,
      ...(f.comp ? [`Government deadlines late: ${f.comp.overdue.map((d) => `${deadlineName(d)} (${dueText(d)}, ${whoHas(d)})`).join("; ") || "none"}`, `Next deadlines: ${f.comp.next.map((d) => `${deadlineName(d)} ${fmtDate(d.dueAt)}`).join("; ")}`, `Done on time (last 4 months): ${f.comp.onTimePct.toFixed(0)}%`] : []),
      `Supplier bills waiting for approval: ${f.vbills.filter((b) => b.status === "FOR_APPROVAL").map((b) => `B-${b.number} ${b.vendorName} ${peso(Number(b.amount))} (${billProgress(b).needs.join(" and ") || "approved"})`).join("; ") || "none"}; ${f.myBills.length} need this person's approval`,
    ].join("\n");
  } catch { return ""; }
}
