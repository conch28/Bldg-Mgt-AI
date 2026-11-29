/**
 * Demo only (DEMO_MODE != 0): supplier bills and a filing history for the accounting & compliance page,
 * added on deploy only when those tables are empty. Most deadlines are done on time; one remittance is
 * left late on purpose so the board can see how a late item is followed up.
 */
import { prisma } from "../lib/db";
import { deadlines } from "../lib/compliance";
import { withholding, type Category } from "../lib/payables";

const D = 86400000;
async function main() {
  if (process.env.DEMO_MODE === "0") return;
  const b = await prisma.building.findFirst();
  if (!b) return;
  const [manager, president, treasurer] = await Promise.all(["manager@skyland.test", "president@skyland.test", "treasurer@skyland.test"].map((email) => prisma.user.findUnique({ where: { email } })));
  if (!manager || !president || !treasurer) { console.log("Accounting demo skipped: demo users missing."); return; }
  const now = Date.now();
  const ap = (u: typeof manager, daysAgo: number) => ({ id: u.id, name: u.name, role: u.role, at: new Date(now - daysAgo * D).toISOString() });

  if ((await prisma.vendorBill.count()) === 0) {
    // [vendor, category, what, amount, due in days (negative = past), VAT, status, paidDaysAgo?, approvals?]
    const rows: [string, Category, string, number, number, boolean, "PAID" | "APPROVED" | "FOR_APPROVAL", number | null, ReturnType<typeof ap>[]][] = [
      ["Guardian Shield Security", "SERVICES", "Security agency fee, September", 38080, -55, true, "PAID", 58, [ap(manager, 62), ap(president, 61)]],
      ["Guardian Shield Security", "SERVICES", "Security agency fee, October", 38080, -25, true, "PAID", 27, [ap(manager, 32), ap(treasurer, 31)]],
      ["LiftCare Elevators", "SERVICES", "Elevator maintenance (4 cars), October", 67200, -24, true, "PAID", 26, [ap(president, 31), ap(treasurer, 30)]],
      ["CleanPro Facility Services", "SERVICES", "Janitorial agency fee, October", 29120, -24, true, "PAID", 25, [ap(manager, 30), ap(treasurer, 29)]],
      ["PowerGen Services", "SERVICES", "Genset starter battery and service", 24640, -40, true, "PAID", 41, [ap(manager, 46), ap(president, 45)]],
      ["GreenShield Pest Control", "SERVICES", "Quarterly pest control, common areas", 9520, -33, true, "PAID", 34, [ap(manager, 38)]],
      ["Atty. R. Mendoza", "PROFESSIONAL", "Legal retainer, October", 25000, -20, false, "PAID", 21, [ap(manager, 25), ap(treasurer, 24)]],
      ["Ace Hardware Makati", "GOODS", "LED tubes and fixtures for hallways", 7850, -12, true, "PAID", 13, [ap(manager, 15)]],
      ["Meralco", "UTILITIES", "Common-area electricity, October", 412600, -6, true, "PAID", 8, [ap(president, 10), ap(treasurer, 10)]],
      ["AquaSafe Water Systems", "SERVICES", "Water tank cleaning and lab test", 18500, 3, true, "APPROVED", null, [ap(manager, 2), ap(treasurer, 1)]],
      ["Meralco", "UTILITIES", "Common-area electricity, November", 398450, 6, true, "FOR_APPROVAL", null, [ap(treasurer, 1)]],
      ["LiftCare Elevators", "SERVICES", "Elevator maintenance (4 cars), November", 67200, 5, true, "FOR_APPROVAL", null, []],
      ["Guardian Shield Security", "SERVICES", "Security agency fee, November", 38080, 4, true, "FOR_APPROVAL", null, [ap(manager, 1)]],
      ["Atty. R. Mendoza", "PROFESSIONAL", "Legal retainer, November", 25000, 9, false, "FOR_APPROVAL", null, [ap(manager, 1)]],
      ["Ace Hardware Makati", "GOODS", "Paint for Tower B stairwell", 6240, 10, true, "FOR_APPROVAL", null, []],
    ];
    let n = 0;
    for (const [vendorName, category, description, amount, dueIn, vat, status, paidAgo, approvals] of rows) {
      const w = withholding(amount, category, vat);
      const paidAt = paidAgo != null ? new Date(now - paidAgo * D) : null;
      await prisma.vendorBill.create({ data: {
        vendorName, category, description, amount, vendorVat: vat, ewtRate: w.rate, ewt: w.ewt, netPay: w.netPay, status, approvals,
        invoiceNo: `SI-${String(10234 + n * 37).padStart(6, "0")}`, invoiceDate: new Date(now + (dueIn - 30) * D), dueDate: new Date(now + dueIn * D),
        enteredBy: "Admin officer", paidAt, paidRef: paidAt ? `BDO-${String(88120 + n).padStart(7, "0")}` : null, form2307At: paidAt && w.ewt > 0 ? paidAt : null,
      } });
      n++;
    }
    console.log(`Accounting demo: ${n} supplier bills.`);
  }

  if ((await prisma.filing.count()) === 0) {
    const all = await deadlines(b.id, { back: 150, ahead: 0 });
    const AMT: Record<string, number> = { "bir-1601c": 18420, sss: 41250, philhealth: 9800, pagibig: 1200, "bir-2551q": 10800, "bir-1702q": 14650, "lgu-rpt": 96400 };
    const LATE = new Set(["philhealth|2026-10"]); // left late on purpose
    let n = 0;
    for (const d of all) {
      if (d.source === "permit" || d.dueAt.getTime() >= now || LATE.has(`${d.key}|${d.period}`)) continue;
      const amount = d.amount ?? AMT[d.key] ?? null;
      await prisma.filing.create({ data: { buildingId: b.id, key: d.key, period: d.period, dueAt: d.dueAt, status: "FILED", amount, reference: `${d.agency === "BIR" ? "eFPS" : d.agency.replace(/\W/g, "").toUpperCase()}-${d.period.replace(/\W/g, "")}-${String(1000 + n * 7)}`, filedBy: d.agency === "Board" ? "Board secretary" : "Accountant", filedAt: new Date(d.dueAt.getTime() - (2 + (n % 4)) * D) } });
      n++;
    }
    console.log(`Accounting demo: ${n} past filings marked done.`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
