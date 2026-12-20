import Link from "next/link";
import { requireRole, type SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHead, Kpi } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import AskBar from "@/components/AskBar";
import { CASH_RULES, COMPARE, COVER, DUTIES, EMPLOYER_LABEL, INCIDENT_KINDS, OUTCOMES, STAFFING, STATUS_LABEL, amountText, clocks, nextClock, people, type Clock, type IncidentKind } from "@/lib/protection";
import { peso, fmtDateTime, nowManila } from "@/lib/format";
import { closeIncident, flagIncident, reportIncident, rootCauseIncident } from "./actions";
import type { Incident } from "@prisma/client";

export const dynamic = "force-dynamic";
const TABS = [["cover", "Who answers"], ["incidents", "Incidents"], ["compare", "Old vs new contract"]] as const;
type Tab = (typeof TABS)[number][0];

/** Protection & accountability: who answers for what when money or the building goes wrong, the insurance behind it, and the 24-hour incident clock. */
export default async function Protection({ searchParams: sp }: { searchParams: { tab?: string; ok?: string; error?: string } }) {
  const u = await requireRole("OWNER", "BOARD", "MANAGER", "ADMIN", "GUARD");
  if (u.role === "OWNER") return <OwnerView />;
  const tabs = u.role === "GUARD" ? TABS.filter(([k]) => k === "incidents") : TABS;
  const tab: Tab = u.role === "GUARD" ? "incidents" : (tabs.map((t) => t[0]) as string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "cover";
  const incidents = await prisma.incident.findMany({ where: { buildingId: u.buildingId }, orderBy: { discoveredAt: "desc" }, take: 60 });
  const open = incidents.filter((i) => i.status !== "CLOSED");
  const now = new Date();
  const overdue = open.filter((i) => nextClock(i, now)?.state === "overdue").length;
  return (
    <>
      <PageHead title="Protection & accountability" sub="Who answers when money or the building goes wrong, the insurance behind it, and every incident on a clock." />
      <main className="view">
        {tabs.length > 1 && <div className="tabs" role="tablist">{tabs.map(([k, l]) => <Link key={k} href={`/protection?tab=${k}`} role="tab" aria-selected={tab === k} className={"chip" + (tab === k ? " on" : "")}>{l}{k === "incidents" && open.length > 0 && <span className={"tag " + (overdue ? "t-bad" : "t-warn")} style={{ marginLeft: 4 }}>{open.length} open</span>}</Link>)}</div>}
        {sp.error && <div className="err" style={{ marginTop: 12 }}>{sp.error}</div>}
        {sp.ok && <div className="okmsg" style={{ marginTop: 12 }}>{sp.ok}</div>}
        {tab === "cover" && <CoverTab />}
        {tab === "incidents" && <Incidents list={incidents} user={u} />}
        {tab === "compare" && <CompareTab />}
      </main>
    </>
  );
}

function CoverTab() {
  const ppl = people();
  return (
    <>
      <div className="card" style={{ marginTop: 16 }}>
        <span className="ai-badge">In one line</span>
        <h3 style={{ marginTop: 6 }}>If something goes wrong, Skyland deals with one party: us.</h3>
        <p className="hint" style={{ marginTop: 6 }}>We answer for our own negligence and for the people we employ, and we repay Skyland first. {STAFFING === "ALL_STAFF" ? "We employ the on-site team." : "We employ the property manager, accountant and chief engineer."} Guards and cleaners come from licensed agencies that answer for their own people and carry their own bonds. Insurance backs all of it, with Skyland paid directly.</p>
      </div>

      <h3 style={{ margin: "20px 0 8px" }}>The money behind the promise</h3>
      <div className="grid g3">
        {COVER.map((c) => (
          <div className="card" key={c.id}>
            <div className="hint">{c.name}</div>
            <div style={{ fontSize: 22, fontWeight: 700, margin: "4px 0" }}>{amountText(c)}</div>
            <span className={"tag " + (c.amount ? "t-ok" : "t-warn")}>{c.status}</span>
            <p className="hint" style={{ marginTop: 8 }}>{c.what}</p>
            <p className="hint" style={{ marginTop: 4 }}><b>Proof:</b> {c.proof}</p>
          </div>
        ))}
      </div>
      <p className="hint" style={{ marginTop: 6 }}>Amounts are left blank on purpose. The board, its lawyer and we agree them from actual insurer quotes before signing.</p>

      {(["Financial", "Engineering"] as const).map((area) => (
        <section className="card" style={{ marginTop: 16 }} key={area}>
          <h3>{area === "Financial" ? "💰 Financial management" : "🛠️ Engineering and safety"}</h3>
          <div className="list" style={{ marginTop: 6 }}>
            {DUTIES.filter((d) => d.area === area).map((d) => (
              <div className="li" key={d.what} style={{ alignItems: "flex-start" }}>
                <span className="dot" style={{ background: d.who.startsWith("Us") ? "var(--accent)" : "var(--warn)", marginTop: 7 }} />
                <div style={{ minWidth: 0 }}>
                  <b>{d.what}</b> <span className="hint">· risk: {d.risk}</span>
                  <div style={{ marginTop: 2 }}><b>Who answers:</b> {d.who}</div>
                  <div className="hint" style={{ marginTop: 2 }}><b>How the app prevents it:</b> {d.control} <Link href={d.href} style={{ color: "var(--accent)" }}>{d.link}</Link></div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="grid g2" style={{ marginTop: 16 }}>
        <section className="card">
          <h3>Who employs whom</h3>
          <div className="list" style={{ marginTop: 6 }}>
            {ppl.map((p) => (
              <div className="li" key={p.role} style={{ alignItems: "flex-start" }}>
                <span className={"tag " + (p.employer === "US" ? "t-acc" : "t-mut")} style={{ whiteSpace: "nowrap" }}>{EMPLOYER_LABEL[p.employer]}</span>
                <div><b>{p.role}</b><div className="hint">{p.answers}</div></div>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <h3>🚫💵 No cash, ever</h3>
          <div className="list" style={{ marginTop: 6 }}>
            {CASH_RULES.map((r) => <div className="li" key={r}><span className="dot" style={{ background: "var(--ok)" }} /><div>{r}</div></div>)}
          </div>
          <p className="hint" style={{ marginTop: 8 }}>The app enforces this: staff can&apos;t record a cash payment, and a bill can&apos;t be paid until it is fully approved.</p>
        </section>
      </div>
      <div style={{ marginTop: 16 }}><AskBar hint="“Who pays if a staff member steals dues?” · “Who is liable if the lift fails?”" /></div>
    </>
  );
}

function CompareTab() {
  return (
    <>
      <div className="tip" style={{ marginTop: 16 }} role="note"><div><b>Side by side.</b> What Skyland&apos;s current 2011 management agreement says about negligence, next to what we would sign. Section numbers are from the 2011 agreement. This is our reading, not legal advice: please have the board&apos;s lawyer confirm it.</div></div>
      <div className="list" style={{ marginTop: 12 }}>
        {COMPARE.map((c) => (
          <div className="card" key={c.topic} style={{ padding: 14 }}>
            <b>{c.topic}</b>
            <div className="grid g2" style={{ marginTop: 8, gap: 10 }}>
              <div><div className="hint" style={{ fontWeight: 600 }}>2011 agreement</div><div style={{ color: "var(--muted)" }}>{c.now}</div></div>
              <div><div className="hint" style={{ fontWeight: 600, color: "var(--ok)" }}>With us</div><div>{c.ours}</div></div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

const CLOCK_CLS: Record<Clock["state"], string> = { met: "t-ok", running: "t-warn", late: "t-bad", overdue: "t-bad" };
function ClockTag({ c }: { c: Clock }) {
  return <span className={"tag " + CLOCK_CLS[c.state]} style={{ whiteSpace: "nowrap" }}>{c.state === "running" ? "⏱ " : c.state === "met" ? "✓ " : "⚠ "}{c.label}: {c.left}</span>;
}

function Incidents({ list, user }: { list: Incident[]; user: SessionUser }) {
  const now = new Date();
  const open = list.filter((i) => i.status !== "CLOSED");
  const closed = list.filter((i) => i.status === "CLOSED");
  const year = nowManila().getFullYear();
  const thisYear = list.filter((i) => i.discoveredAt.getFullYear() === year);
  const reported = thisYear.filter((i) => i.reportedAt);
  const onTime = reported.filter((i) => clocks(i).report.state === "met").length;
  const repaid = closed.filter((i) => i.outcome && i.outcome !== "NO_LOSS").reduce((s, i) => s + Number(i.amount ?? 0), 0);
  const staff = user.role === "MANAGER" || user.role === "ADMIN";
  const local = new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 16);
  return (
    <>
      <div className="grid g4" style={{ marginTop: 16 }}>
        <Kpi k="Open incidents" v={open.length} d={<span className="hint">{open.filter((i) => nextClock(i, now)?.state === "overdue").length} past their clock</span>} />
        <Kpi k="Board told within 24 h" v={reported.length ? `${Math.round((onTime / reported.length) * 100)}%` : "–"} d={<span className="hint">{year}, {reported.length} reports</span>} />
        <Kpi k="Closed this year" v={closed.filter((i) => i.closedAt && i.closedAt.getFullYear() === year).length} />
        <Kpi k="Made good to Skyland" v={peso(repaid)} d={<span className="hint">repaid or claimed</span>} />
      </div>

      {user.role !== "BOARD" && (
        <details className="card" style={{ marginTop: 16 }} open={open.length === 0 || undefined}>
          <summary><b>⚠️ Flag an incident</b> <span className="hint">· money lost, someone hurt, a safety check missed. One step; the board is told at once.</span></summary>
          <form action={flagIncident} style={{ marginTop: 12 }}>
            <div className="field"><label htmlFor="ik">What happened</label><select id="ik" name="kind">{(Object.keys(INCIDENT_KINDS) as IncidentKind[]).map((k) => <option key={k} value={k}>{INCIDENT_KINDS[k].icon} {INCIDENT_KINDS[k].label}</option>)}</select></div>
            <div className="field"><label htmlFor="it">In a few words</label><input id="it" name="title" required minLength={5} maxLength={120} placeholder="e.g. Fire pump weekly test skipped" /></div>
            <div className="field"><label htmlFor="id">Details (optional)</label><textarea id="id" name="details" rows={2} maxLength={1000} /></div>
            <div className="field"><label htmlFor="if">When was it found?</label><input id="if" name="found" type="datetime-local" defaultValue={local} max={local} /></div>
            <SubmitButton label="Flag and tell the board" />
          </form>
        </details>
      )}

      <h3 style={{ margin: "20px 0 8px" }}>Open</h3>
      {open.length ? open.map((i) => <IncidentCard key={i.id} i={i} user={user} staff={staff} />) : <div className="card hint">No open incidents. 👍</div>}

      {closed.length > 0 && (
        <details className="more-detail" style={{ marginTop: 16 }}>
          <summary><b>Closed ({closed.length})</b><span className="hint">Who paid, and how fast each one was reported</span></summary>
          {closed.map((i) => <IncidentCard key={i.id} i={i} user={user} staff={staff} />)}
        </details>
      )}
      <p className="hint" style={{ marginTop: 12 }}>The clocks run from when the incident was found: full report to the board within 24 hours, root cause and fix in writing within 7 days. Every step is in the audit log.</p>
    </>
  );
}

function IncidentCard({ i, user, staff }: { i: Incident; user: SessionUser; staff: boolean }) {
  const c = clocks(i);
  const k = INCIDENT_KINDS[i.kind as IncidentKind] ?? INCIDENT_KINDS.PROPERTY;
  const steps = (i.timeline as { at: string; by: string; text: string }[]) ?? [];
  return (
    <div className="card" style={{ marginTop: 10 }} id={`ir-${i.number}`}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <b>{k.icon} IR-{i.number} · {i.title}</b>
          <div className="hint">{k.label} · found {fmtDateTime(i.discoveredAt)} · flagged by {i.flaggedBy}{i.amount ? ` · ${peso(Number(i.amount))} at stake` : ""}{i.reportedAt ? ` · ${EMPLOYER_LABEL[i.employer as keyof typeof EMPLOYER_LABEL] ?? "No one's staff"}` : ""}</div>
        </div>
        <span className={"tag " + (i.status === "CLOSED" ? "t-ok" : "t-acc")}>{STATUS_LABEL[i.status] ?? i.status}</span>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: "wrap", marginTop: 8 }}><ClockTag c={c.report} /><ClockTag c={c.root} /></div>
      {i.details && <p style={{ marginTop: 8 }}>{i.details}</p>}
      {i.action && <p className="hint" style={{ marginTop: 6 }}><b>Done straight away:</b> {i.action}</p>}
      {i.rootCause && <p className="hint" style={{ marginTop: 4 }}><b>Root cause:</b> {i.rootCause}</p>}
      {i.fix && <p className="hint" style={{ marginTop: 4 }}><b>Fix:</b> {i.fix}</p>}
      {i.outcome && <p style={{ marginTop: 6 }}><b>Outcome:</b> {OUTCOMES[i.outcome as keyof typeof OUTCOMES] ?? i.outcome}{i.closedBy ? ` (board: ${i.closedBy})` : ""}</p>}

      {staff && i.status === "FLAGGED" && (
        <form action={reportIncident} style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={i.id} />
          <div className="field"><label>What was done straight away</label><textarea name="action" rows={2} required minLength={5} maxLength={1000} /></div>
          <div className="inline-form">
            <input name="amount" type="number" step="0.01" min="0" placeholder="Amount at stake (₱)" aria-label="Amount at stake" style={{ width: 170 }} />
            <select name="employer" aria-label="Whose people were involved"><option value="US">Our staff</option><option value="AGENCY">Agency (guards, cleaners)</option><option value="CONTRACTOR">A contractor</option><option value="NONE">No one&apos;s staff</option></select>
            <SubmitButton label="Send full report" small />
          </div>
        </form>
      )}
      {staff && i.status === "REPORTED" && (
        <form action={rootCauseIncident} style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={i.id} />
          <div className="field"><label>Root cause</label><textarea name="rootCause" rows={2} required minLength={10} maxLength={1500} /></div>
          <div className="field"><label>Fix so it doesn&apos;t happen again</label><textarea name="fix" rows={2} required minLength={5} maxLength={1000} /></div>
          <SubmitButton label="Send root cause" small />
        </form>
      )}
      {user.role === "BOARD" && i.status === "ROOT_CAUSE" && (
        <form action={closeIncident} style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={i.id} />
          <div className="field"><label>Who makes Skyland whole?</label><select name="outcome" defaultValue={i.employer === "AGENCY" || i.employer === "CONTRACTOR" ? "AGENCY" : Number(i.amount ?? 0) > 0 ? "WE_REPAY" : "NO_LOSS"}>{Object.entries(OUTCOMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="inline-form"><input name="note" placeholder="Note (optional)" aria-label="Note" maxLength={600} style={{ flex: 1, minWidth: 160 }} /><SubmitButton label="Close incident" small /></div>
        </form>
      )}
      {user.role === "BOARD" && i.status !== "ROOT_CAUSE" && i.status !== "CLOSED" && <p className="hint" style={{ marginTop: 8 }}>Waiting on management. You can close it once the root cause is in.</p>}
      {steps.length > 0 && <details style={{ marginTop: 8 }}><summary className="hint">Timeline ({steps.length})</summary><div className="list">{steps.map((s, n) => <div className="li" key={n}><span className="dot" style={{ background: "var(--accent)" }} /><div><span className="hint">{fmtDateTime(new Date(s.at))}</span> · {s.text}</div></div>)}</div></details>}
    </div>
  );
}

/** Residents see the short version: their money goes straight to Skyland, nobody takes cash, and it's insured. */
function OwnerView() {
  const fidelity = COVER.find((c) => c.id === "fidelity")!;
  const points = [
    ["🏦", "Your dues go straight to Skyland's bank", "Pay by GCash, Maya or card in the app, or deposit to Skyland's account. The money never passes through us or the staff."],
    ["🚫", "Staff never accept cash", "If anyone asks you for cash for dues, fees or fines, please don't pay and tell us through My concerns. Thank you po!"],
    ["🛡️", "Insured, with Skyland paid directly", `A ${fidelity.name.toLowerCase()} policy names Skyland as the one paid if anyone we employ mishandles money. ${fidelity.amount ? `Cover: ${fidelity.amount}.` : "The amount is being agreed with the board."}`],
    ["⏱", "Problems reach the board within 24 hours", "Any loss, injury or missed safety check is reported to the board within a day, with the cause and the fix in writing within a week."],
    ["✍️", "Two board signatures to spend", "Payments to suppliers leave Skyland's bank only after approval in the app and two board signatories."],
  ];
  return (
    <>
      <PageHead title="Your money & protection" sub="How your dues are kept safe, and who answers if something goes wrong." back="/home" />
      <main className="view">
        <div className="list">
          {points.map(([icon, t, d]) => (
            <div className="card" key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span style={{ fontSize: 26, lineHeight: 1 }} aria-hidden="true">{icon}</span>
              <div><b>{t}</b><div className="hint" style={{ marginTop: 2 }}>{d}</div></div>
            </div>
          ))}
        </div>
        <div className="row" style={{ gap: 8, marginTop: 16, flexWrap: "wrap" }}>
          <Link className="btn pri" href="/my">Pay my dues</Link>
          <Link className="btn" href="/matters">Raise a concern</Link>
        </div>
        <div style={{ marginTop: 16 }}><AskBar hint="“Is it safe to pay the guard in cash?” · “Who pays if dues go missing?”" /></div>
      </main>
    </>
  );
}
