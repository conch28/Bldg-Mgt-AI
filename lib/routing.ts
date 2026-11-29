/**
 * Who should handle a resident's matter: building management, a committee, or the board.
 * Pure functions (no database), so the Ask AI form can show the route live as the resident types.
 *
 * Rules the Skyland board signed off for the demo (2026-11-29):
 * - Cost: up to ₱10,000 management; ₱10,001 to ₱50,000 the relevant committee; over ₱50,000 the board.
 *   Same limits as the spending approvals in lib/procurement.ts.
 * - Safety: management acts at once and the board is alerted.
 * - Neighbour disputes: management first, then the House rules & grievance committee, then the board.
 * - Changing a house rule, or an exception or waiver from one: the board.
 * - The resident always sees where it went, why, and when to expect a reply.
 */

export type Level = "MANAGEMENT" | "COMMITTEE" | "BOARD";
export type CommitteeId = "finance" | "rules" | "security" | "building" | "amenities";
export type MatterKind = "safety" | "dispute" | "policy" | "money" | "building" | "security" | "amenities" | "general";

export const COMMITTEES: Record<CommitteeId, { name: string; covers: string }> = {
  finance: { name: "Finance & audit committee", covers: "dues, billing disputes, budgets, refunds, audits and spending" },
  rules: { name: "House rules & grievance committee", covers: "neighbour disputes, complaints, violations and appeals of penalties" },
  security: { name: "Security & safety committee", covers: "guards, CCTV, access, fire safety and emergency drills" },
  building: { name: "Building & maintenance committee", covers: "common-area repairs, upgrades, lifts, water, power and contractors" },
  amenities: { name: "Amenities & community committee", covers: "pool, gym, function rooms, events and community life" },
};

export const LEVEL_NAME: Record<Level, string> = { MANAGEMENT: "Building management", COMMITTEE: "Committee", BOARD: "Board of directors" };

/** Peso limits. The board can change them with the same env vars as the spending approvals. */
export const ROUTE_LIMITS = { management: 10000, committee: 50000 };

export type Route = {
  level: Level; committee: CommitteeId | null; kind: MatterKind;
  /** Who has it, in plain words, e.g. "Finance & audit committee". */
  to: string;
  /** One sentence the resident sees: why it went there. */
  reason: string;
  /** What happens after, e.g. "If it isn't settled, it goes to the grievance committee." */
  next: string | null;
  urgent: boolean; alertBoard: boolean;
  /** Working days until the first reply (0 = within the hour). */
  replyDays: number;
};

const has = (t: string, words: string[]) => words.some((w) => t.includes(w));
const SAFETY = [" fire ", " fire.", " fire,", "on fire", "fire in", "sunog", "gas smell", "smell gas", "smell of gas", "exposed wire", "live wire", "wires are exposed", "naked wire", "smoke", "usok", "gas leak", "amoy gas", "spark", "electrocut", "kuryente ako", "flood", "baha", "trapped", "stuck in the elevator", "na-stuck", "injur", "nasugatan", "crack in the wall", "structural", "falling", "bumagsak", "collapse", "violence", "threat", "harass", "unsafe", "danger", "delikado", "emergency"];
const POLICY = ["change the rule", "change the house rule", "amend", "new rule", "exception", "exempt", "waive", "waiver", "allow pets", "allow dogs", "rule change", "policy change", "palitan ang rule", "baguhin ang rule", "special permission", "appeal the penalty", "condone", "remove the penalty", "remove the fine", "cancel the penalty", "cancel the fine"];
const DISPUTE = ["neighbor", "neighbour", "kapitbahay", "noise", "maingay", "ingay", "loud", "karaoke", "videoke", "complain about", "complaint against", "reklamo sa", "smoking next door", "cigarette smoke", "leak from upstairs", "leak from the unit above", "tulo galing sa taas", "my slot", "parked in my", "nakaparada sa slot", "dispute", "away", "barking", "tahol"];
const MONEY = ["dues", "billing", "bill ", "charge", "overcharg", "refund", "penalty", "interest", "assessment", "budget", "audit", "financial statement", "deposit", "bayad", "singil", "soa"];
const BUILDING = ["lobby", "hallway", "corridor", "roof", "elevator", "lift", "generator", "water tank", "pump", "paint", "facade", "common area", "parking area", "basement", "renovat", "upgrade", "install", "solar", "ev charger", "cctv"];
const SEC = ["guard", "security", "cctv", "access card", "intruder", "theft", "nakaw", "stolen", "gate", "visitor policy"];
const AMEN = ["pool", "gym", "function room", "clubhouse", "playground", "event", "party", "christmas", "court", "lounge", "amenity", "amenities"];
// "Raise it again" / "still not fixed" means the first step already happened.
const AGAIN = ["again", "ulit", "already reported", "already told", "nireport ko na", "nothing happened", "walang nangyari", "no action", "second time", "third time", "in a row", "paulit-ulit"];
// Taxes, government remittances and permits: the Finance & audit committee checks the filing proof with the accountant.
const COMPLIANCE = [" bir", "tax ", "taxes", "buwis", "remit", " sss", "philhealth", "pag-ibig", "pagibig", "hdmf", "withholding", "2307", "1601", "0619", "1702", "business permit", "mayor's permit", "real property tax", "amilyar", "13th month", "13th-month", "sec filing", "general information sheet", "fsic", "fire safety certificate", "fire safety inspection", "elevator permit", "certificate of operation", "permit to operate", "sanitary permit", "permit expired", "expired permit"];
const LAPSE = ["late", "not paid", "unpaid", "hindi binayaran", "not remitted", "hindi nire-remit", "missed", "overdue", "penalty", "expired", "lapsed", "no permit", "walang permit", "delayed"];
const SAFETY_PERMIT = ["fsic", "fire safety", "elevator permit", "certificate of operation"];
const APPEAL = ["appeal", "committee didn't", "committee did not", "not satisfied with the committee", "elevate to the board", "bring to the board", "board should decide"];

/** Pesos mentioned in the text: "₱25,000", "PHP 60k", "15k pesos", "2.5M". Null when none. */
export function amountIn(text: string): number | null {
  const t = text.toLowerCase().replace(/,/g, "");
  const m = t.match(/(?:₱|\bphp|\bp)\s?(\d+(?:\.\d+)?)\s?(k|m|million|thousand)?\b/) ?? t.match(/\b(\d+(?:\.\d+)?)\s?(k|m|million|thousand)?\s?(?:pesos|php|piso)\b/) ?? t.match(/\b(\d+(?:\.\d+)?)\s?(k|m)\b/);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] === "k" || m[2] === "thousand" ? 1000 : m[2] === "m" || m[2] === "million" ? 1_000_000 : 1);
  return isFinite(n) && n > 0 ? Math.round(n) : null;
}

function topicCommittee(t: string, kind: MatterKind): CommitteeId {
  if (kind === "dispute") return "rules";
  if (has(t, SEC)) return "security";
  if (has(t, AMEN)) return "amenities";
  if (has(t, MONEY)) return "finance";
  if (has(t, BUILDING)) return "building";
  return kind === "money" ? "finance" : "building";
}

const peso = (n: number) => "₱" + n.toLocaleString("en-PH");

/** Decides who handles a matter. `stage` lets staff move a dispute one step up (0 = first time). */
export function routeMatter(text: string, amount?: number | null, stage = 0): Route {
  const t = " " + text.toLowerCase() + " ";
  const amt = amount ?? amountIn(text);
  const safe = t.replace(/fire (exits?|extinguishers?|drills?|escape|doors?|safety (inspection )?(certificate|permit|inspection))/g, " ");
  const kind: MatterKind = has(safe, SAFETY) ? "safety" : has(t, POLICY) ? "policy" : has(t, DISPUTE) ? "dispute"
    : has(t, SEC) ? "security" : has(t, MONEY) ? "money" : has(t, AMEN) ? "amenities" : has(t, BUILDING) ? "building" : "general";
  const mk = (level: Level, committee: CommitteeId | null, reason: string, next: string | null, extra: Partial<Route> = {}): Route => ({
    level, committee, kind, reason, next, urgent: false, alertBoard: level === "BOARD",
    to: level === "COMMITTEE" && committee ? COMMITTEES[committee].name : LEVEL_NAME[level],
    replyDays: level === "MANAGEMENT" ? 2 : level === "COMMITTEE" ? 5 : 10, ...extra,
  });

  if (kind === "safety")
    return mk("MANAGEMENT", "security", "Safety comes first, so building management acts on it right away and the board is alerted.", "The Security & safety committee reviews it afterwards so it doesn't happen again.", { urgent: true, alertBoard: true, replyDays: 0 });
  if (kind === "policy")
    return mk("BOARD", null, "Changing a house rule, or an exception or waiver from one, needs a board decision.", "The board takes it up at its next meeting and the decision is posted to you.");
  if (kind === "dispute") {
    const step = Math.max(stage, has(t, APPEAL) ? 2 : has(t, AGAIN) ? 1 : 0);
    if (step >= 2) return mk("BOARD", null, "The grievance committee has already looked at this, so the board makes the final decision.", null);
    if (step === 1) return mk("COMMITTEE", "rules", "Building management has already tried to settle this, so it moves up to the grievance committee.", "If it still isn't settled, the board decides.");
    return mk("MANAGEMENT", "rules", "Neighbour disputes start with building management, who talk to both sides first.", "If it isn't settled, it goes to the House rules & grievance committee, then the board.");
  }
  if (has(t, COMPLIANCE)) {
    const lapse = has(t, LAPSE);
    if (has(t, SAFETY_PERMIT) && lapse)
      return mk("COMMITTEE", "security", "A lapsed fire safety or elevator permit is a safety and legal risk, so the Security & safety committee follows it up and the board is alerted.", "The board gets a daily update until the permit is renewed.", { alertBoard: true, replyDays: 2 });
    if (lapse && amt != null && amt > ROUTE_LIMITS.committee)
      return mk("BOARD", "finance", `A late tax, remittance or permit with about ${peso(amt)} at stake is over the ${peso(ROUTE_LIMITS.committee)} limit, so the board decides.`, null);
    return mk("COMMITTEE", "finance", lapse ? "Late or missed tax filings, government remittances (SSS, PhilHealth, Pag-IBIG) and permits go to the Finance & audit committee, which checks the filing proof with the accountant." : "Questions about the building's taxes, government remittances and permits go to the Finance & audit committee.", lapse ? "If it's more than 15 days late or the penalty could pass ₱50,000, the board takes it up." : null, { replyDays: lapse ? 3 : 5 });
  }
  if (amt != null && amt > ROUTE_LIMITS.committee)
    return mk("BOARD", null, `It involves about ${peso(amt)}, which is over the ${peso(ROUTE_LIMITS.committee)} limit, so the board decides.`, null);
  if (amt != null && amt > ROUTE_LIMITS.management) {
    const c = topicCommittee(t, kind);
    return mk("COMMITTEE", c, `It involves about ${peso(amt)}, between ${peso(ROUTE_LIMITS.management + 1)} and ${peso(ROUTE_LIMITS.committee)}, so the ${COMMITTEES[c].name} reviews it.`, "If the committee can't settle it, it goes to the board.");
  }
  if (/\b(audit|financial statement|budget)\b/.test(t))
    return mk("COMMITTEE", "finance", "Questions about the budget, audit or financial statements go to the Finance & audit committee.", null);
  if (has(t, ["propose", "proposal", "suggest", "mungkahi", "idea", "petition", "improve"]) && kind !== "general")
    return mk("COMMITTEE", topicCommittee(t, kind), `Proposals like this are reviewed by the ${COMMITTEES[topicCommittee(t, kind)].name} first.`, "If it needs money over the limit or a rule change, the committee brings it to the board.");
  return mk("MANAGEMENT", null, amt != null ? `It involves ${peso(amt)}, within the ${peso(ROUTE_LIMITS.management)} that building management can handle on its own.` : "This is everyday building business, which building management handles directly.", "If it needs money above the limit or a rule change, management raises it to a committee or the board.");
}

/** The next step up when staff raise a matter: management → committee → board. */
export function raiseOne(r: { level: Level; committee: CommitteeId | null; kind: MatterKind }): { level: Level; committee: CommitteeId | null } | null {
  if (r.level === "MANAGEMENT") return { level: "COMMITTEE", committee: r.committee ?? (r.kind === "dispute" ? "rules" : "building") };
  if (r.level === "COMMITTEE") return { level: "BOARD", committee: null };
  return null;
}

export const whoName = (level: string, committee: string | null) => (level === "COMMITTEE" && committee && committee in COMMITTEES ? COMMITTEES[committee as CommitteeId].name : LEVEL_NAME[level as Level] ?? level);
export const replyText = (days: number) => (days === 0 ? "within the hour" : `within ${days} working day${days === 1 ? "" : "s"}`);

/** Adds working days (Mon to Fri) to a date. */
export function addWorkingDays(from: Date, days: number): Date {
  if (days === 0) return new Date(from.getTime() + 3600000);
  const d = new Date(from);
  let left = days;
  while (left > 0) { d.setUTCDate(d.getUTCDate() + 1); const w = new Date(d.getTime() + 8 * 3600000).getUTCDay(); if (w !== 0 && w !== 6) left--; }
  return d;
}

export const ROUTING_FOR_PROMPT = `WHO HANDLES WHAT (Skyland's routing rules; the app applies them when the owner confirms a draft_matter):
- Up to ₱10,000: building management. ₱10,001 to ₱50,000: the relevant committee. Over ₱50,000: the board.
- Safety (fire, smoke, gas, flooding, injuries, threats, structural cracks): management acts at once and the board is alerted. Tell them to call local 100 or 911 first if anyone is in danger.
- Neighbour disputes (noise, smoke, leaks from another unit, parking slots): management first, then the House rules & grievance committee, then the board.
- Changing a house rule, or an exception or waiver (e.g. a penalty waiver): the board.
- Committees: ${Object.values(COMMITTEES).map((c) => `${c.name} (${c.covers})`).join("; ")}.
- Late or missed taxes, government remittances (SSS, PhilHealth, Pag-IBIG) and permits: the Finance & audit committee (a lapsed fire safety or elevator permit: the Security & safety committee, with the board alerted); over ₱50,000 at stake: the board.
- Replies: management within 2 working days, a committee within 5, the board within 10 (at its next meeting).`;
