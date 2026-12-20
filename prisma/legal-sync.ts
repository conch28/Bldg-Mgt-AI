// Copies the legal library (lib/legallibrary.ts) into LegalSource, and adds any template house rule
// (lib/houserules.ts) that isn't in HouseRule yet. Board edits to house rules are never overwritten.
// Runs on every deploy (scripts/vercel-build.mjs). Safe to run many times.
import { PrismaClient } from "@prisma/client";
import { LIBRARY, LIBRARY_REVIEWED } from "../lib/legallibrary";
import { RULE_TEMPLATES } from "../lib/houserules";
import { routeMatter, addWorkingDays } from "../lib/routing";

const prisma = new PrismaClient();

async function main() {
  for (const e of LIBRARY) {
    const data = { kind: e.kind, citation: e.citation, title: e.title, agency: e.agency, date: e.date ?? null, topics: e.topics, summary: e.summary, plain: e.plain, who: e.who, url: e.url ?? null, verified: e.verified, reviewedAt: LIBRARY_REVIEWED };
    await prisma.legalSource.upsert({ where: { id: e.id }, create: { id: e.id, ...data }, update: data });
  }
  const gone = await prisma.legalSource.deleteMany({ where: { id: { notIn: LIBRARY.map((e) => e.id) } } });
  const added = await prisma.houseRule.createMany({ data: RULE_TEMPLATES.map((r) => ({ id: r.id, section: r.section, chapter: r.chapter, title: r.title, text: r.text, topics: r.topics, basis: r.basis ?? null })), skipDuplicates: true });
  // Demo only: a few resident concerns so the board and committees have something to route on day one.
  if (process.env.DEMO_MODE !== "0" && (await prisma.matter.count()) === 0) {
    const owners = await prisma.user.findMany({ where: { role: "OWNER", active: true, units: { some: {} } }, include: { units: true }, orderBy: { email: "asc" }, take: 5 });
    const samples: [string, string, number | null, number][] = [
      ["Loud karaoke from the unit above after 10 PM", "Third weekend in a row, still going past midnight. I already told the front desk last week and nothing happened.", null, 3],
      ["Proposal: EV chargers in Basement 2", "Four of us on the 20th floor have EVs. Quote from a supplier is about ₱180,000 for two chargers.", 180000, 6],
      ["Please waive the late penalty on my October dues", "I paid two days late because GCash was down. Can the penalty be waived?", null, 2],
      ["Gym treadmill belt worn out, replace it", "Belt slips at higher speeds. Replacement belt is around ₱18,000.", 18000, 1],
      ["Exposed wires near the Tower B pool shower", "A cover plate is missing and the wires are near the wet area. Kids swim there.", null, 0],
      ["Hallway light on 12F keeps flickering", "Near the fire exit. Small thing but it's been a week.", null, 4],
    ];
    let i = 0;
    for (const [title, details, amount, daysAgo] of samples) {
      const o = owners[i++ % Math.max(owners.length, 1)];
      if (!o) break;
      const r = routeMatter(`${title} ${details}`, amount);
      const at = new Date(Date.now() - daysAgo * 86400000);
      await prisma.matter.create({ data: { userId: o.id, unitCode: o.units[0]?.code ?? null, title, details, kind: r.kind, amount, level: r.level, committee: r.level === "MANAGEMENT" && r.kind !== "safety" && r.kind !== "dispute" ? null : r.committee, reason: r.reason, urgent: r.urgent, alertBoard: r.alertBoard, dueAt: addWorkingDays(at, r.replyDays), createdAt: at, status: daysAgo > 3 && r.level === "MANAGEMENT" ? "IN_REVIEW" : "OPEN", timeline: [{ at: at.toISOString(), by: "Ask AI", text: `Sent to ${r.to}. ${r.reason}` }] } });
    }
    console.log(`Demo concerns: ${i} added.`);
  }
  // Demo only: a few incidents so the board sees the 24-hour and 7-day clocks working (one still running).
  const building = await prisma.building.findFirst({ orderBy: { createdAt: "asc" } }).catch(() => null);
  if (process.env.DEMO_MODE !== "0" && building && (await prisma.incident.count()) === 0) {
    const H = 3600000, now = Date.now();
    const t = (hAgo: number) => new Date(now - hAgo * H);
    const step = (hAgo: number, by: string, text: string) => ({ at: t(hAgo).toISOString(), by, text });
    const rows = [
      { kind: "MAINTENANCE", title: "Weekly fire pump test skipped (Tower B)", details: "The Saturday run test of the Tower B fire pump wasn't logged.", employer: "US", found: 960, rep: 954, rc: 900, closed: 880,
        action: "Pump tested the same day: started and held pressure. No risk to residents.", rootCause: "The technician on duty was on leave and no backup was assigned to the task.", fix: "The maintenance calendar now assigns a backup automatically when the owner of a safety task is on leave.", outcome: "NO_LOSS", amount: null },
      { kind: "PROPERTY", title: "Lobby marble chipped by a cleaner's floor machine", details: "Two tiles near the Tower A entrance chipped during night polishing.", employer: "AGENCY", found: 500, rep: 492, rc: 430, closed: 400,
        action: "Area coned off, photos taken, agency supervisor informed the same night.", rootCause: "The agency sent a new operator who wasn't trained on the heavy polisher.", fix: "Agency must use trained operators only; we check the name against the training list before night work.", outcome: "AGENCY", amount: 24000 },
      { kind: "SAFETY", title: "Resident slipped near the Tower A lift lobby", details: "Wet floor after mopping, no warning sign. Minor bruise, resident walked home.", employer: "AGENCY", found: 46, rep: 41, rc: null, closed: null,
        action: "First aid given, guard walked the resident home, warning signs put out on every floor.", rootCause: null, fix: null, outcome: null, amount: null },
      { kind: "MONEY", title: "Amenity deposit refund paid twice", details: "Unit 1508A's ₱5,000 function room deposit was refunded twice by bank transfer.", employer: "US", found: 6, rep: null, rc: null, closed: null,
        action: null, rootCause: null, fix: null, outcome: null, amount: null },
    ];
    for (const r of rows) {
      const timeline = [step(r.found - 0.2, "Engr. Paolo Santos", `Flagged: ${r.title}. Board notified.`)];
      if (r.rep) timeline.push(step(r.rep, "Engr. Paolo Santos", `Full report: ${r.action}`));
      if (r.rc) timeline.push(step(r.rc, "Engr. Paolo Santos", `Root cause: ${r.rootCause} Fix: ${r.fix}`));
      if (r.closed) timeline.push(step(r.closed, "Board president", `Closed by the board: ${r.outcome === "AGENCY" ? "the agency repaid Skyland ₱24,000" : "no loss to Skyland"}.`));
      await prisma.incident.create({ data: {
        buildingId: building.id, kind: r.kind, title: r.title, details: r.details, employer: r.employer, amount: r.amount, discoveredAt: t(r.found), flaggedBy: "Engr. Paolo Santos",
        reportedAt: r.rep ? t(r.rep) : null, action: r.action, rootCause: r.rootCause, fix: r.fix, rootCauseAt: r.rc ? t(r.rc) : null,
        outcome: r.outcome, closedAt: r.closed ? t(r.closed) : null, closedBy: r.closed ? "Board president" : null,
        status: r.closed ? "CLOSED" : r.rc ? "ROOT_CAUSE" : r.rep ? "REPORTED" : "FLAGGED", timeline, createdAt: t(r.found - 0.2),
      } });
    }
    console.log(`Demo incidents: ${rows.length} added.`);
  }
  console.log(`Legal library: ${LIBRARY.length} entries synced, ${gone.count} removed. House rules: ${added.count} template rules added.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
