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
  console.log(`Legal library: ${LIBRARY.length} entries synced, ${gone.count} removed. House rules: ${added.count} template rules added.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
