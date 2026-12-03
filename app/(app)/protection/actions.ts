"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole, audit } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendSms } from "@/lib/notify";
import { INCIDENT_KINDS, OUTCOMES, isIncidentKind, type Outcome } from "@/lib/protection";
import { peso, fmtDateTime } from "@/lib/format";

type Step = { at: string; by: string; text: string };
const back = (m: string, err = false) => redirect(`/protection?tab=incidents&${err ? "error" : "ok"}=${encodeURIComponent(m)}`);

/** Text every active board member, so the board hears about an incident from us first. */
async function tellBoard(text: string) {
  const board = await prisma.user.findMany({ where: { role: "BOARD", active: true }, select: { phone: true } });
  await Promise.all(board.map((b) => sendSms(b.phone, text).catch(() => null)));
  return board.length;
}

/** "datetime-local" values are Manila time. */
const manila = (s: string) => new Date(`${s}:00+08:00`);

const Flag = z.object({ kind: z.string(), title: z.string().trim().min(5).max(120), details: z.string().trim().max(1000).default(""), found: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional().or(z.literal("")) });

/** Anyone on staff flags an incident in one step. The board is told at once and the 24-hour clock starts from when it was found. */
export async function flagIncident(fd: FormData) {
  const u = await requireRole("MANAGER", "ADMIN", "GUARD");
  const p = Flag.safeParse(Object.fromEntries(fd));
  if (!p.success || !isIncidentKind(p.data.kind)) return back("Please pick what happened and describe it in a few words.", true);
  const now = new Date();
  const found = p.data.found ? manila(p.data.found) : now;
  if (isNaN(found.getTime()) || found > new Date(now.getTime() + 5 * 60000)) return back("The time it was found can't be in the future.", true);
  const i = await prisma.incident.create({ data: {
    buildingId: u.buildingId, kind: p.data.kind, title: p.data.title, details: p.data.details, discoveredAt: found, flaggedBy: u.name,
    timeline: [{ at: now.toISOString(), by: u.name, text: `Flagged: ${p.data.title}. Found ${fmtDateTime(found)}. Board notified.` }],
  } });
  const n = await tellBoard(`Skyland incident IR-${i.number} (${INCIDENT_KINDS[p.data.kind].label}): ${p.data.title}. Full report within 24 hours. Details in the app under Protection.`);
  await audit(u.id, "incident", `IR-${i.number} flagged (${p.data.kind}): ${p.data.title}; ${n} board member${n === 1 ? "" : "s"} notified`);
  revalidatePath("/protection"); revalidatePath("/board");
  back(`IR-${i.number} flagged and the board was notified. The full report is due within 24 hours of when it was found.`);
}

const Report = z.object({
  id: z.string().min(5).max(40), action: z.string().trim().min(5).max(1000), amount: z.string().optional(),
  employer: z.enum(["US", "AGENCY", "CONTRACTOR", "NONE"]),
});

/** The manager's full report: what was done straight away, how much is at stake, and whose people were involved. */
export async function reportIncident(fd: FormData) {
  const u = await requireRole("MANAGER", "ADMIN");
  const p = Report.safeParse(Object.fromEntries(fd));
  if (!p.success) return back("Say what was done straight away (at least a few words).", true);
  const i = await prisma.incident.findUnique({ where: { id: p.data.id } });
  if (!i || i.buildingId !== u.buildingId) return back("That incident no longer exists.", true);
  if (i.reportedAt) return back(`IR-${i.number} was already reported.`, true);
  const amount = p.data.amount && Number(p.data.amount) > 0 ? Math.min(Number(p.data.amount), 1e9) : null;
  const now = new Date();
  const text = `Full report by ${u.name}: ${p.data.action}${amount ? ` Amount at stake ${peso(amount)}.` : ""}`;
  await prisma.incident.update({ where: { id: i.id }, data: { reportedAt: now, action: p.data.action, amount, employer: p.data.employer, status: "REPORTED", timeline: [...((i.timeline as Step[]) ?? []), { at: now.toISOString(), by: u.name, text }] } });
  await tellBoard(`Skyland IR-${i.number} full report is in: ${i.title}.${amount ? ` ${peso(amount)} at stake.` : ""} Root cause due within 7 days.`);
  await audit(u.id, "incident", `IR-${i.number} reported${amount ? `, ${peso(amount)} at stake` : ""}`);
  revalidatePath("/protection"); revalidatePath("/board");
  back(`IR-${i.number} report sent to the board. Root cause and fix are due within 7 days of discovery.`);
}

const Root = z.object({ id: z.string().min(5).max(40), rootCause: z.string().trim().min(10).max(1500), fix: z.string().trim().min(5).max(1000) });

/** Root cause and the fix that stops it happening again, in writing. */
export async function rootCauseIncident(fd: FormData) {
  const u = await requireRole("MANAGER", "ADMIN");
  const p = Root.safeParse(Object.fromEntries(fd));
  if (!p.success) return back("Write the root cause and the fix in a sentence or two each.", true);
  const i = await prisma.incident.findUnique({ where: { id: p.data.id } });
  if (!i || i.buildingId !== u.buildingId) return back("That incident no longer exists.", true);
  if (!i.reportedAt) return back("Send the full report first.", true);
  const now = new Date();
  await prisma.incident.update({ where: { id: i.id }, data: { rootCause: p.data.rootCause, fix: p.data.fix, rootCauseAt: now, status: "ROOT_CAUSE", timeline: [...((i.timeline as Step[]) ?? []), { at: now.toISOString(), by: u.name, text: `Root cause: ${p.data.rootCause} Fix: ${p.data.fix}` }] } });
  await audit(u.id, "incident", `IR-${i.number} root cause submitted`);
  revalidatePath("/protection"); revalidatePath("/board");
  back(`IR-${i.number} root cause sent. The board decides who pays and closes it.`);
}

const Close = z.object({ id: z.string().min(5).max(40), outcome: z.string(), note: z.string().trim().max(600).default("") });

/** A board member closes the incident and records who makes Skyland whole. */
export async function closeIncident(fd: FormData) {
  const u = await requireRole("BOARD");
  const p = Close.safeParse(Object.fromEntries(fd));
  if (!p.success || !(p.data.outcome in OUTCOMES)) return back("Pick who makes Skyland whole.", true);
  const i = await prisma.incident.findUnique({ where: { id: p.data.id } });
  if (!i || i.buildingId !== u.buildingId) return back("That incident no longer exists.", true);
  if (!i.rootCauseAt) return back("Management still owes the root cause in writing.", true);
  const now = new Date();
  const o = p.data.outcome as Outcome;
  await prisma.incident.update({ where: { id: i.id }, data: { outcome: o, status: "CLOSED", closedAt: now, closedBy: u.name, timeline: [...((i.timeline as Step[]) ?? []), { at: now.toISOString(), by: u.name, text: `Closed by the board: ${OUTCOMES[o]}.${p.data.note ? " " + p.data.note : ""}` }] } });
  await audit(u.id, "incident", `IR-${i.number} closed: ${OUTCOMES[o]}${i.amount ? ` (${peso(Number(i.amount))})` : ""}`);
  revalidatePath("/protection"); revalidatePath("/board");
  back(`IR-${i.number} closed: ${OUTCOMES[o]}.`);
}
