import Link from "next/link";
import { requireRole, type SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHead, Kpi } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { AGENCY_ICON, NOT_NEEDED, complianceSummary, deadlineName, dueText, type Deadline } from "@/lib/compliance";
import { CATEGORIES, billProgress, canApproveBill, type Category } from "@/lib/payables";
import { COMMITTEES } from "@/lib/routing";
import { overdueAccounts } from "@/lib/metrics";
import { peso, pesoK, fmtDate, monthLabel, currentPeriod, nowManila } from "@/lib/format";
import { addBill, billAction, markFiled } from "./actions";

export const dynamic = "force-dynamic";
const TABS = [["deadlines", "Deadlines"], ["bills", "Bills to pay"], ["dues", "Dues"]] as const;
type Tab = (typeof TABS)[number][0];

/** Taxes, permits and government deadlines, supplier bills and dues: the accounting side of running Skyland, on one page. */
export default async function Accounting({ searchParams: sp }: { searchParams: { tab?: string; ok?: string; error?: string } }) {
  const u = await requireRole("BOARD", "MANAGER", "ADMIN");
  const tab: Tab = (TABS.map((t) => t[0]) as string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "deadlines";
  const [c, bills, overdue] = await Promise.all([complianceSummary(u.buildingId), prisma.vendorBill.findMany({ orderBy: { dueDate: "asc" } }), overdueAccounts()]);
  const toApprove = bills.filter((b) => b.status === "FOR_APPROVAL");
  const mine = toApprove.filter((b) => canApproveBill(b, u).ok);
  const counts: Record<Tab, string> = { deadlines: c.overdue.length ? `${c.overdue.length} late` : "", bills: mine.length ? `${mine.length} for you` : "", dues: "" };
  return (
    <>
      <PageHead title="Accounting & compliance" sub="Taxes, government remittances, permits, supplier bills and dues. Ask AI knows all of it." />
      <main className="view">
        <div className="tabs" role="tablist">{TABS.map(([k, l]) => <Link key={k} href={`/accounting?tab=${k}`} role="tab" aria-selected={tab === k} className={"chip" + (tab === k ? " on" : "")}>{l}{counts[k] && <span className="tag t-bad" style={{ marginLeft: 4 }}>{counts[k]}</span>}</Link>)}</div>
        {sp.error && <div className="err" style={{ marginTop: 12 }}>{sp.error}</div>}
        {sp.ok && <div className="okmsg" style={{ marginTop: 12 }}>{sp.ok}</div>}
        {tab === "deadlines" && <Deadlines c={c} staff={u.role !== "BOARD"} />}
        {tab === "bills" && <Bills bills={bills} user={u} />}
        {tab === "dues" && <Dues overdue={overdue} />}
      </main>
    </>
  );
}

function Row({ d, staff }: { d: Deadline; staff: boolean }) {
  const cls = d.status === "OVERDUE" ? "t-bad" : d.status === "DUE_SOON" ? "t-warn" : d.status === "DONE" ? "t-ok" : "t-mut";
  const open = d.status === "OVERDUE" || d.status === "DUE_SOON" || d.status === "UPCOMING";
  return (
    <div className="dl-row" id={`d-${d.key}-${d.period}`}>
      <span className="dl-ico" aria-hidden="true">{AGENCY_ICON[d.agency]}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div><b>{deadlineName(d)}</b></div>
        <div className="hint">{fmtDate(d.dueAt)} · {d.who}{d.amount ? ` · ${peso(d.amount)}` : ""}{d.reference ? ` · ref ${d.reference}` : ""}</div>
        {d.status === "OVERDUE" && <div className="dl-route">→ <b>{d.level === "BOARD" ? "Board" : d.committee ? COMMITTEES[d.committee].name : "Building management"}</b>: {d.followUp}<div className="hint">If late: {d.late}</div></div>}
        {open && <details className="dl-more"><summary className="hint">What is this?{staff && d.source !== "permit" ? " · Mark done" : ""}</summary>
          <p className="hint" style={{ margin: "6px 0" }}>{d.what}{d.status !== "OVERDUE" ? ` If late: ${d.late}` : ""}</p>
          {staff && d.source !== "permit" && <form action={markFiled} className="inline-form">
            <input type="hidden" name="key" value={d.key} /><input type="hidden" name="period" value={d.period} />
            <input name="reference" placeholder="Confirmation / OR no." aria-label="Reference number" style={{ width: 170 }} />
            <input name="amount" type="number" step="0.01" min="0" placeholder="Amount (₱)" aria-label="Amount paid" style={{ width: 110 }} defaultValue={d.amount ?? undefined} />
            <SubmitButton label="Mark done" small />
            <button className="btn sm" name="notNeeded" value="1">Not needed</button>
          </form>}
          {d.source === "permit" && d.href && <Link className="hint" href={d.href}>Open in the permits register</Link>}
        </details>}
      </div>
      <span className={"tag " + cls} style={{ whiteSpace: "nowrap" }}>{dueText(d)}</span>
    </div>
  );
}

function Deadlines({ c, staff }: { c: Awaited<ReturnType<typeof complianceSummary>>; staff: boolean }) {
  const now = nowManila().getTime();
  const soon = c.open.filter((d) => d.status !== "OVERDUE" && d.dueAt.getTime() - now < 31 * 86400000);
  const later = c.open.filter((d) => d.status !== "OVERDUE" && d.dueAt.getTime() - now >= 31 * 86400000);
  const done = c.all.filter((d) => d.status === "DONE" || d.status === "NOT_NEEDED").reverse();
  const byMonth = soon.reduce<Record<string, Deadline[]>>((a, d) => { const k = d.dueAt.toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "long", year: "numeric" }); (a[k] ??= []).push(d); return a; }, {});
  return (
    <>
      <div className="grid g3" style={{ marginTop: 12 }}>
        <Kpi k="Late" v={c.overdue.length} cls={c.overdue.length ? "down" : "up"} d={c.overdue.length ? "Followed up by a committee or the board" : "Nothing late 🎉"} />
        <Kpi k="Due in 14 days" v={c.soon.length} cls={c.soon.length ? "amber" : ""} d="Reminders go to whoever prepares it" />
        <Kpi k="Done on time" v={`${c.onTimePct.toFixed(0)}%`} d="Of everything due in the last 4 months" />
      </div>
      {c.overdue.length > 0 && <section className="card" style={{ marginTop: 16, borderColor: "var(--bad)" }}><h3>Late now</h3>{c.overdue.map((d) => <Row key={d.key + d.period} d={d} staff={staff} />)}</section>}
      <section className="card" style={{ marginTop: 16 }}><h3>Next 30 days</h3>
        {Object.entries(byMonth).map(([m, list]) => <div key={m}><div className="dl-month">{m}</div>{list.map((d) => <Row key={d.key + d.period} d={d} staff={staff} />)}</div>)}
        {!soon.length && <p className="hint">Nothing due in the next 30 days.</p>}
        {later.length > 0 && <details style={{ marginTop: 8 }}><summary className="hint">Later ({later.length})</summary>{later.map((d) => <Row key={d.key + d.period} d={d} staff={staff} />)}</details>}
      </section>
      <details className="card" style={{ marginTop: 16 }}><summary><b>Done</b> <span className="hint">({done.length}, with reference numbers)</span></summary>{done.map((d) => <Row key={d.key + d.period} d={d} staff={staff} />)}</details>
      <details className="card" style={{ marginTop: 16 }}><summary><b>Not needed for Skyland</b> <span className="hint">and why</span></summary>
        <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>{NOT_NEEDED.map((n) => <li key={n.form} style={{ marginBottom: 6 }}><b>{n.form}.</b> <span className="hint">{n.why}</span></li>)}</ul></details>
      <p className="hint" style={{ marginTop: 12, fontSize: 12.5 }}>A working calendar for a Makati condominium corporation, not tax advice. The accountant confirms each date every January. Permits and insurance come from the <Link href="/data/compliance">permits register</Link>.</p>
    </>
  );
}

type BillRow = Awaited<ReturnType<typeof prisma.vendorBill.findMany>>[number];
function Bills({ bills, user }: { bills: BillRow[]; user: SessionUser }) {
  const staff = user.role !== "BOARD";
  const toApprove = bills.filter((b) => b.status === "FOR_APPROVAL"), toPay = bills.filter((b) => b.status === "APPROVED");
  const period = currentPeriod();
  const paid = bills.filter((b) => b.status === "PAID").sort((a, b) => (b.paidAt?.getTime() ?? 0) - (a.paidAt?.getTime() ?? 0));
  const ewtMonth = paid.filter((b) => b.paidAt && currentPeriod(b.paidAt) === period).reduce((s, b) => s + Number(b.ewt), 0);
  const sum = (l: BillRow[]) => l.reduce((s, b) => s + Number(b.amount), 0);
  const now = nowManila().getTime();
  const Line = ({ b }: { b: BillRow }) => {
    const pr = billProgress(b), can = canApproveBill(b, user);
    const late = b.status !== "PAID" && b.dueDate.getTime() < now;
    return (
      <div className="dl-row">
        <span className="dl-ico" aria-hidden="true">🧾</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div><b>{b.vendorName}</b> · {b.description}</div>
          <div className="hint">B-{b.number} · invoice {b.invoiceNo} · {late ? <span style={{ color: "var(--bad)" }}>was due {fmtDate(b.dueDate)}</span> : `due ${fmtDate(b.dueDate)}`}</div>
          <div className="hint">{peso(Number(b.amount))}{Number(b.ewt) > 0 ? ` − ${peso(Number(b.ewt))} withheld (${(Number(b.ewtRate) * 100).toFixed(0)}% of ${b.vendorVat ? "the amount before VAT" : "the amount"}) = pay ${peso(Number(b.netPay))}` : " · no withholding"}</div>
          {b.status === "FOR_APPROVAL" && <div className="hint">{pr.rule.label}. {pr.needs.length ? `Needs ${pr.needs.join(" and ")}.` : ""}{(b.approvals as { name: string }[]).length ? ` Approved by ${(b.approvals as { name: string }[]).map((a) => a.name).join(", ")}.` : ""}</div>}
          {b.status === "PAID" && <div className="hint">Paid {b.paidAt ? fmtDate(b.paidAt) : ""}, ref {b.paidRef}{b.form2307At ? " · BIR 2307 issued" : ""}</div>}
          {can.ok && <form action={billAction} className="inline-form" style={{ marginTop: 6 }}><input type="hidden" name="id" value={b.id} /><button className="btn sm pri" name="op" value="approve">Approve</button><button className="btn sm" name="op" value="reject">Reject</button></form>}
          {staff && b.status === "APPROVED" && <form action={billAction} className="inline-form" style={{ marginTop: 6 }}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="op" value="pay" /><input name="ref" placeholder="Bank release ref" aria-label="Payment reference" style={{ width: 150 }} /><SubmitButton label={`Pay ${peso(Number(b.netPay))}`} small /></form>}
        </div>
        <span className={"tag " + (b.status === "PAID" ? "t-ok" : b.status === "APPROVED" ? "t-acc" : b.status === "REJECTED" ? "t-mut" : can.ok ? "t-bad" : "t-warn")} style={{ whiteSpace: "nowrap" }}>{b.status === "FOR_APPROVAL" ? (can.ok ? "Your approval" : "Approving") : b.status === "APPROVED" ? "Ready to pay" : b.status === "PAID" ? "Paid" : "Rejected"}</span>
      </div>
    );
  };
  return (
    <>
      <div className="grid g3" style={{ marginTop: 12 }}>
        <Kpi k="Waiting for approval" v={toApprove.length} d={pesoK(sum(toApprove))} cls={toApprove.length ? "amber" : ""} />
        <Kpi k="Approved, to pay" v={toPay.length} d={pesoK(sum(toPay))} />
        <Kpi k={`Tax withheld in ${monthLabel(period)}`} v={pesoK(ewtMonth)} d="Goes to BIR with 0619-E by the 10th" />
      </div>
      <div className="tip" style={{ marginTop: 16 }} role="note"><div><b>The rules.</b> No invoice, no payment. Up to {peso(10000)} the manager approves; up to {peso(50000)} the manager and one board member; above that two board members. Nobody approves a bill they entered. Money leaves Skyland&apos;s bank only with two board signatories, never in cash. Withholding is taken out automatically and every supplier gets a BIR 2307.</div></div>
      <section className="card" style={{ marginTop: 16 }}><h3>Waiting for approval</h3>{toApprove.map((b) => <Line key={b.id} b={b} />)}{!toApprove.length && <p className="hint">Nothing waiting. 👍</p>}</section>
      <section className="card" style={{ marginTop: 16 }}><h3>Approved, ready to pay</h3>{toPay.map((b) => <Line key={b.id} b={b} />)}{!toPay.length && <p className="hint">Nothing to pay right now.</p>}</section>
      <details className="card" style={{ marginTop: 16 }}><summary><b>Paid</b> <span className="hint">({paid.length})</span></summary>{paid.slice(0, 30).map((b) => <Line key={b.id} b={b} />)}</details>
      {staff && <details className="card" style={{ marginTop: 16 }}><summary><b>Enter a supplier bill</b></summary>
        <form action={addBill} className="inline-form" style={{ marginTop: 12, flexWrap: "wrap" }}>
          <input name="vendorName" required placeholder="Supplier" aria-label="Supplier" />
          <input name="description" required placeholder="What for" aria-label="Description" />
          <select name="category" aria-label="Type">{(Object.keys(CATEGORIES) as Category[]).map((k) => <option key={k} value={k}>{CATEGORIES[k].label} ({(CATEGORIES[k].rate * 100).toFixed(0)}%)</option>)}</select>
          <input name="invoiceNo" required placeholder="Invoice no." aria-label="Invoice number" style={{ width: 120 }} />
          <input name="amount" required type="number" step="0.01" min="1" placeholder="Invoice total (₱)" aria-label="Amount" style={{ width: 140 }} />
          <input name="dueDate" required type="date" aria-label="Due date" />
          <label className="hint"><input type="checkbox" name="vendorVat" value="1" defaultChecked /> VAT-registered supplier</label>
          <SubmitButton label="Add bill" small />
        </form></details>}
    </>
  );
}

function Dues({ overdue }: { overdue: Awaited<ReturnType<typeof overdueAccounts>> }) {
  const total = overdue.reduce((s, o) => s + o.amount, 0);
  const buckets = [[0, 30, "1–30 days"], [31, 60, "31–60 days"], [61, 90, "61–90 days"], [91, 1e6, "Over 90 days"]] as const;
  const max = Math.max(1, ...buckets.map(([a, b]) => overdue.filter((o) => o.days >= a && o.days <= b).reduce((s, o) => s + o.amount, 0)));
  return (
    <>
      <div className="grid g3" style={{ marginTop: 12 }}>
        <Kpi k="Owed by owners" v={pesoK(total)} cls="amber" d={`${overdue.length} units`} />
        <Kpi k="Over 90 days" v={overdue.filter((o) => o.days > 90).length} d="Demand letter, then the Sec. 20 lien" />
        <Kpi k="Reminded in 30 days" v={`${overdue.filter((o) => o.lastReminder && Date.now() - o.lastReminder.getTime() < 30 * 86400000).length}/${overdue.length}`} d="Viber, SMS or email, from Dues & collections" />
      </div>
      <section className="card" style={{ marginTop: 16 }}><h3>How late</h3>
        {buckets.map(([a, b, l]) => { const g = overdue.filter((o) => o.days >= a && o.days <= b); const s = g.reduce((x, o) => x + o.amount, 0); return (
          <div key={l} style={{ marginTop: 10 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span><b>{l}</b> · <span className="hint">{g.length} units</span></span><span className="num">{peso(s)}</span></div><div className="hbar" style={{ marginTop: 4 }}><span style={{ width: `${(s / max) * 100}%`, background: a > 60 ? "var(--bad)" : a > 30 ? "var(--warn)" : "var(--accent)" }} /></div></div>); })}
        <Link href="/collections" className="btn" style={{ marginTop: 14, display: "inline-flex" }}>Open dues & collections</Link>
      </section>
    </>
  );
}
