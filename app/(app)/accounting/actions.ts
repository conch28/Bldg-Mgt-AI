"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole, audit } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ruleById, deadlines } from "@/lib/compliance";
import { billProgress, canApproveBill, isCategory, withholding, type BillApproval } from "@/lib/payables";
import { peso } from "@/lib/format";

const back = (tab: string, m: string, err = false) => redirect(`/accounting?tab=${tab}&${err ? "error" : "ok"}=${encodeURIComponent(m)}`);

/** Staff mark a return, remittance or report as done, with the confirmation number. */
export async function markFiled(fd: FormData) {
  const u = await requireRole("MANAGER", "ADMIN");
  const p = z.object({ key: z.string().max(40), period: z.string().max(12), reference: z.string().trim().max(80).default(""), amount: z.string().optional(), notNeeded: z.string().optional() }).safeParse(Object.fromEntries(fd));
  if (!p.success) return back("deadlines", "Something was missing.", true);
  const r = ruleById(p.data.key);
  if (!r) return back("deadlines", "Unknown deadline.", true);
  const d = (await deadlines(u.buildingId)).find((x) => x.key === p.data.key && x.period === p.data.period);
  if (!d) return back("deadlines", "That deadline isn't on the calendar.", true);
  const notNeeded = p.data.notNeeded === "1";
  if (!notNeeded && p.data.reference.length < 3) return back("deadlines", "Add the confirmation or reference number (no proof, not done).", true);
  const amount = p.data.amount && !isNaN(Number(p.data.amount)) && Number(p.data.amount) > 0 ? Number(p.data.amount) : d.amount;
  await prisma.filing.upsert({
    where: { buildingId_key_period: { buildingId: u.buildingId, key: r.id, period: p.data.period } },
    create: { buildingId: u.buildingId, key: r.id, period: p.data.period, dueAt: d.dueAt, status: notNeeded ? "NOT_NEEDED" : "FILED", amount, reference: p.data.reference || null, filedBy: u.name },
    update: { status: notNeeded ? "NOT_NEEDED" : "FILED", amount, reference: p.data.reference || null, filedBy: u.name, filedAt: new Date() },
  });
  await audit(u.id, "compliance", `${notNeeded ? "Marked not needed" : "Filed"}: ${r.form ? r.agency + " " + r.form + " " : ""}${r.title} (${d.periodLabel})${amount ? `, ${peso(amount)}` : ""}${p.data.reference ? `, ref ${p.data.reference}` : ""}`);
  revalidatePath("/accounting");
  back("deadlines", `${r.form ? r.agency + " " + r.form : r.title} (${d.periodLabel}) marked ${notNeeded ? "not needed" : "done"}.`);
}

const BillIn = z.object({
  vendorName: z.string().trim().min(2).max(80), vendorTin: z.string().trim().max(20).default(""), category: z.string(),
  description: z.string().trim().min(3).max(200), invoiceNo: z.string().trim().min(2).max(40),
  amount: z.coerce.number().positive().max(1e8), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), vendorVat: z.string().optional(),
});

/** Staff enter a supplier bill from the invoice. Withholding is computed; approval follows the spending limits. */
export async function addBill(fd: FormData) {
  const u = await requireRole("MANAGER", "ADMIN");
  const p = BillIn.safeParse(Object.fromEntries(fd));
  if (!p.success || !isCategory(p.data.category)) return back("bills", "Please fill in the supplier, invoice number, amount and due date.", true);
  const vat = p.data.vendorVat === "1";
  const w = withholding(p.data.amount, p.data.category, vat);
  const b = await prisma.vendorBill.create({ data: {
    vendorName: p.data.vendorName, vendorTin: p.data.vendorTin || null, vendorVat: vat, category: p.data.category, description: p.data.description,
    invoiceNo: p.data.invoiceNo, invoiceDate: new Date(), dueDate: new Date(p.data.dueDate + "T15:59:00Z"), amount: p.data.amount, ewtRate: w.rate, ewt: w.ewt, netPay: w.netPay, enteredBy: u.name,
  } });
  await audit(u.id, "payables", `Entered bill B-${b.number}: ${b.vendorName} ${peso(p.data.amount)} (withholding ${peso(w.ewt)})`);
  revalidatePath("/accounting");
  back("bills", `Bill B-${b.number} entered. ${billProgress(b).rule.label}.`);
}

/** Approve, reject or pay a bill. Paying records the reference and issues the BIR 2307 when tax was withheld. */
export async function billAction(fd: FormData) {
  const u = await requireRole("BOARD", "MANAGER", "ADMIN");
  const p = z.object({ id: z.string().max(40), op: z.enum(["approve", "reject", "pay"]), ref: z.string().trim().max(60).default("") }).safeParse(Object.fromEntries(fd));
  if (!p.success) return back("bills", "Something was missing.", true);
  const b = await prisma.vendorBill.findUnique({ where: { id: p.data.id } });
  if (!b) return back("bills", "That bill no longer exists.", true);
  const tag = `B-${b.number} (${b.vendorName}, ${peso(Number(b.amount))})`;
  if (p.data.op === "approve" || p.data.op === "reject") {
    const can = canApproveBill(b, u);
    if (!can.ok) return back("bills", can.why ?? "You can't approve this one.", true);
    if (p.data.op === "reject") {
      await prisma.vendorBill.update({ where: { id: b.id }, data: { status: "REJECTED" } });
      await audit(u.id, "payables", `Rejected ${tag}`);
      revalidatePath("/accounting");
      return back("bills", `${tag} rejected. Management will check it with the supplier.`);
    }
    const approvals = [...(b.approvals as BillApproval[]), { id: u.id, name: u.name, role: u.role, at: new Date().toISOString() }];
    const done = billProgress({ amount: b.amount, approvals }).done;
    await prisma.vendorBill.update({ where: { id: b.id }, data: { approvals, status: done ? "APPROVED" : "FOR_APPROVAL" } });
    await audit(u.id, "payables", `Approved ${tag}${done ? " (fully approved)" : ""}`);
    revalidatePath("/accounting");
    return back("bills", done ? `${tag} approved. Ready to pay.` : `Your approval is in. ${tag} still needs ${billProgress({ amount: b.amount, approvals }).needs.join(" and ")}.`);
  }
  if (u.role === "BOARD") return back("bills", "Payments are released by building management after approval.", true);
  if (b.status !== "APPROVED") return back("bills", "Only fully approved bills can be paid.", true);
  if (p.data.ref.length < 3) return back("bills", "Add the bank transfer or cheque number.", true);
  const withheld = Number(b.ewt) > 0;
  await prisma.vendorBill.update({ where: { id: b.id }, data: { status: "PAID", paidAt: new Date(), paidRef: p.data.ref, form2307At: withheld ? new Date() : null } });
  await audit(u.id, "payables", `Paid ${tag}: net ${peso(Number(b.netPay))}, withheld ${peso(Number(b.ewt))}, ref ${p.data.ref}`);
  revalidatePath("/accounting");
  back("bills", `Paid ${peso(Number(b.netPay))} to ${b.vendorName}.${withheld ? ` ${peso(Number(b.ewt))} withheld for BIR; the 2307 is ready to send.` : ""}`);
}
