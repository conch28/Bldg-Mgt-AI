"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole, audit } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notifyUser } from "@/lib/comms";
import { addWorkingDays, raiseOne, replyText, whoName, type CommitteeId, type Level, type MatterKind } from "@/lib/routing";
import { fmtDate } from "@/lib/format";

type Step = { at: string; by: string; text: string };
const back = (m: string, err = false) => redirect(`/matters?${err ? "error" : "ok"}=${encodeURIComponent(m)}`);
const Input = z.object({ id: z.string().min(5).max(40), op: z.enum(["review", "raise", "resolve", "note"]), note: z.string().trim().max(1000).default(""), committee: z.string().max(20).optional() });

/** Management, a committee member or the board works a matter: take it up, raise it one level, add a note, or close it. */
export async function updateMatter(fd: FormData) {
  const u = await requireRole("BOARD", "MANAGER", "ADMIN");
  const p = Input.safeParse(Object.fromEntries(fd));
  if (!p.success) return back("Something was missing. Please try again.", true);
  const m = await prisma.matter.findUnique({ where: { id: p.data.id } });
  if (!m) return back("That matter no longer exists.", true);
  const { op, note } = p.data;
  if ((op === "resolve" || op === "note") && note.length < 3) return back("Please add a short note for the resident.", true);
  const steps = (m.timeline as Step[]) ?? [];
  const now = new Date();
  const data: Record<string, unknown> = {};
  let text = "";
  let tell = "";
  if (op === "review") { data.status = "IN_REVIEW"; text = `${u.name} took this up.${note ? " " + note : ""}`; tell = `${whoName(m.level, m.committee)} is now looking at your concern.`; }
  if (op === "note") { text = `${u.name}: ${note}`; tell = note; }
  if (op === "resolve") { data.status = "RESOLVED"; text = `Resolved by ${u.name}: ${note}`; tell = `Resolved: ${note}`; }
  if (op === "raise") {
    const up = raiseOne({ level: m.level as Level, committee: (m.committee as CommitteeId | null), kind: m.kind as MatterKind });
    if (!up) return back("This is already with the board, the last step.", true);
    const committee = up.level === "COMMITTEE" ? ((p.data.committee as CommitteeId) || up.committee) : null;
    const to = whoName(up.level, committee);
    const days = up.level === "COMMITTEE" ? 5 : 10;
    Object.assign(data, { level: up.level, committee, status: "OPEN", dueAt: addWorkingDays(now, days), reason: `Raised to the ${to} by ${u.name}${note ? `: ${note}` : "."}`, alertBoard: up.level === "BOARD" || m.alertBoard });
    text = `Raised to the ${to} by ${u.name}.${note ? " " + note : ""}`;
    tell = `Your concern moved up to the ${to}. Expect a reply ${replyText(days)}.`;
  }
  await prisma.matter.update({ where: { id: m.id }, data: { ...data, timeline: [...steps, { at: now.toISOString(), by: u.name, text }] } });
  await audit(u.id, "matter", `M-${m.number} ${op}: ${text}`.slice(0, 300));
  await notifyUser(m.userId, `Your concern M-${m.number}`, `${m.title}: ${tell}`, ["APP"]);
  revalidatePath("/matters");
  back(`M-${m.number} updated.`);
}

/** The resident says it isn't settled and asks for the next level (management → committee → board). */
export async function askToRaise(fd: FormData) {
  const u = await requireRole("OWNER");
  const m = await prisma.matter.findUnique({ where: { id: String(fd.get("id") ?? "") } });
  if (!m || m.userId !== u.id) return back("That concern isn't on your account.", true);
  const up = raiseOne({ level: m.level as Level, committee: m.committee as CommitteeId | null, kind: m.kind as MatterKind });
  if (!up) return back("This is already with the board, the last step.", true);
  const to = whoName(up.level, up.committee);
  const days = up.level === "COMMITTEE" ? 5 : 10;
  const now = new Date();
  const due = addWorkingDays(now, days);
  await prisma.matter.update({ where: { id: m.id }, data: {
    level: up.level, committee: up.committee, status: "OPEN", dueAt: due, alertBoard: up.level === "BOARD" || m.alertBoard,
    reason: `You asked to raise it because it wasn't settled at the ${whoName(m.level, m.committee)}.`,
    timeline: [...((m.timeline as Step[]) ?? []), { at: now.toISOString(), by: u.name, text: `Asked to raise it to the ${to}: not settled yet.` }],
  } });
  await audit(u.id, "matter", `M-${m.number} raised by the resident to ${to}`);
  revalidatePath("/matters");
  back(`Raised to the ${to}. Expect a reply by ${fmtDate(due)}.`);
}
