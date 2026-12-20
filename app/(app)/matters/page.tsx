import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHead } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { COMMITTEES, LEVEL_NAME, ROUTE_LIMITS, whoName, type Level } from "@/lib/routing";
import { fmtDate, fmtDateTime, peso } from "@/lib/format";
import { askToRaise, updateMatter } from "./actions";

export const dynamic = "force-dynamic";
type Step = { at: string; by: string; text: string };
const STATUS: Record<string, string> = { OPEN: "Waiting", IN_REVIEW: "Being looked at", RESOLVED: "Resolved" };
const LEVELS: Level[] = ["MANAGEMENT", "COMMITTEE", "BOARD"];

/** Concerns raised through Ask AI, and who has each one: building management, a committee or the board. */
export default async function Matters(
  props: { searchParams: Promise<{ ok?: string; error?: string; view?: string; c?: string }> }
) {
  const searchParams = await props.searchParams;
  const u = await requireRole("OWNER", "BOARD", "MANAGER", "ADMIN");
  const owner = u.role === "OWNER";
  const view = LEVELS.includes(searchParams.view as Level) ? (searchParams.view as Level) : null;
  const all = await prisma.matter.findMany({ where: owner ? { userId: u.id } : {}, orderBy: [{ createdAt: "desc" }], take: 200 });
  const open = all.filter((m) => m.status !== "RESOLVED");
  const shown = owner ? all : all.filter((m) => (!view || m.level === view) && (!searchParams.c || m.committee === searchParams.c)).sort((a, b) => Number(b.urgent) - Number(a.urgent) || Number(a.status === "RESOLVED") - Number(b.status === "RESOLVED") || a.dueAt.getTime() - b.dueAt.getTime());
  const now = Date.now();

  return (
    <>
      <PageHead title={owner ? "My concerns" : "Resident concerns"} sub={owner ? "Everything you've raised, who has it, why, and when to expect a reply." : "Routed by Ask AI to building management, a committee or the board. Raise a matter one level when it can't be settled where it is."} />
      <main className="view">
        {searchParams.ok && <div className="ok">{searchParams.ok}</div>}
        {searchParams.error && <div className="err">{searchParams.error}</div>}

        {!owner && (
          <>
            <div className="grid" style={{ marginBottom: 12, gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8 }}>
              {LEVELS.map((l) => {
                const n = open.filter((m) => m.level === l);
                const late = n.filter((m) => m.dueAt.getTime() < now).length;
                return (
                  <Link key={l} href={view === l ? "/matters" : `/matters?view=${l}`} className={"card kpi" + (view === l ? " on" : "")} style={{ textDecoration: "none" }}>
                    <small>{l === "MANAGEMENT" ? "Management" : l === "COMMITTEE" ? "Committees" : "Board"}</small><b style={{ fontSize: 26 }}>{n.length}</b><small>{late ? `${late} past reply date` : "open"}</small>
                  </Link>
                );
              })}
            </div>
            {view === "COMMITTEE" && (
              <nav className="row" style={{ flexWrap: "wrap", gap: 6, marginBottom: 12 }} aria-label="Committees">
                <Link href="/matters?view=COMMITTEE" className={"chip" + (!searchParams.c ? " on" : "")}>All committees</Link>
                {Object.entries(COMMITTEES).map(([id, c]) => <Link key={id} href={`/matters?view=COMMITTEE&c=${id}`} className={"chip" + (searchParams.c === id ? " on" : "")}>{c.name} ({open.filter((m) => m.committee === id && m.level === "COMMITTEE").length})</Link>)}
              </nav>
            )}
          </>
        )}

        <section className="card">
          {!shown.length && <p className="hint">{owner ? <>Nothing raised yet. Tell <Link href="/ask">Ask AI</Link> what&apos;s on your mind, like a noisy neighbour, a charge you disagree with or an idea for the building, and it will send it to the right people.</> : "Nothing here right now. 🎉"}</p>}
          {shown.map((m) => {
            const steps = (m.timeline as Step[]) ?? [];
            const late = m.status !== "RESOLVED" && m.dueAt.getTime() < now;
            return (
              <article className="matter" key={m.id} id={`m-${m.number}`}>
                <div className="row" style={{ gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                  <span className="mono meta">M-{m.number}</span>
                  <span className={"route-pill " + (m.urgent && m.status !== "RESOLVED" ? "urgent" : m.level)}>{m.urgent ? "⚠️ " : ""}{whoName(m.level, m.committee)}</span>
                  <span className={"tag " + (m.status === "RESOLVED" ? "t-ok" : late ? "t-bad" : "t-warn")}>{STATUS[m.status] ?? m.status}</span>
                  {m.alertBoard && m.level !== "BOARD" && <span className="tag">Board alerted</span>}
                  {!owner && m.unitCode && <span className="meta">Unit {m.unitCode}</span>}
                </div>
                <h4>{m.title}</h4>
                {m.details && m.details !== m.title && <p className="hint" style={{ margin: "0 0 4px", whiteSpace: "pre-wrap" }}>{m.details}</p>}
                <p style={{ margin: "4px 0", fontSize: 13.5 }}><b>Why here:</b> {m.reason}{m.amount ? ` (${peso(m.amount)})` : ""}</p>
                <p className="meta" style={{ margin: 0 }}>{m.status === "RESOLVED" ? `Closed ${fmtDate(m.updatedAt)}` : m.urgent && m.level === "MANAGEMENT" ? "Management acts right away." : `${late ? "Reply was due" : "Reply expected by"} ${fmtDate(m.dueAt)}`}</p>
                {steps.length > 0 && <ol className="tl">{steps.map((s, k) => <li key={k}><span className="mono">{fmtDateTime(new Date(s.at))}</span> {s.text}</li>)}</ol>}

                {owner && m.level !== "BOARD" && (
                  <form action={askToRaise} className="row" style={{ marginTop: 8, gap: 8 }}>
                    <input type="hidden" name="id" value={m.id} />
                    <SubmitButton label={m.status === "RESOLVED" ? "Not happy with this? Raise it" : "Not settled? Raise it"} busy="Raising…" cls="btn" small />
                    <span className="meta">Goes to the {m.level === "MANAGEMENT" ? "committee" : "board"} next.</span>
                  </form>
                )}
                {!owner && m.status !== "RESOLVED" && (
                  <details style={{ marginTop: 8 }}>
                    <summary className="btn sm">Work on it</summary>
                    <form action={updateMatter} style={{ display: "grid", gap: 8, marginTop: 8 }}>
                      <input type="hidden" name="id" value={m.id} />
                      <label className="field" style={{ margin: 0 }}><span className="hint">Note for the resident</span><textarea name="note" rows={2} maxLength={1000} placeholder="What you did or decided" /></label>
                      {m.level === "MANAGEMENT" && <label className="field" style={{ margin: 0 }}><span className="hint">If raising: which committee</span>
                        <select name="committee" defaultValue={m.committee ?? (m.kind === "dispute" ? "rules" : "building")}>{Object.entries(COMMITTEES).map(([id, c]) => <option key={id} value={id}>{c.name}</option>)}</select></label>}
                      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                        {m.status === "OPEN" && <button className="btn sm" name="op" value="review">Take it up</button>}
                        <button className="btn sm" name="op" value="note">Send note</button>
                        {m.level !== "BOARD" && <button className="btn sm" name="op" value="raise">Raise to {m.level === "MANAGEMENT" ? "committee" : "board"}</button>}
                        <button className="btn sm pri" name="op" value="resolve">Resolve</button>
                      </div>
                    </form>
                  </details>
                )}
              </article>
            );
          })}
        </section>

        <section className="card" style={{ marginTop: 12 }}>
          <h3>Who handles what</h3>
          <ul className="hint" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            <li><b>Building management:</b> everyday matters and anything up to {peso(ROUTE_LIMITS.management)}. First reply within 2 working days.</li>
            <li><b>A committee:</b> {peso(ROUTE_LIMITS.management + 1)} to {peso(ROUTE_LIMITS.committee)}, proposals, and disputes management couldn&apos;t settle. Reply within 5 working days.</li>
            <li><b>The board:</b> over {peso(ROUTE_LIMITS.committee)}, house rule changes, exceptions and waivers, and appeals. Reply within 10 working days.</li>
            <li><b>Safety:</b> management acts right away and the board is alerted. If anyone is in danger, call local 100 or 911.</li>
            <li><b>Committees:</b> {Object.values(COMMITTEES).map((c) => c.name).join(", ")}.</li>
          </ul>
        </section>
      </main>
    </>
  );
}
