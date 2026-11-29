"use client";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";

const ROLES: [string, string, string, string][] = [
  ["🏠", "I'm a unit owner", "Pay dues, report a problem, guest passes, and an AI helper that does it for you", "owner@skyland.test"],
  ["⭐", "I'm on the board", "Resident happiness, what needs your decision, approvals and the numbers", "president@skyland.test"],
  ["🛠️", "I'm the building admin", "Today's to-do list, repairs, resident concerns, and tax and permit deadlines", "manager@skyland.test"],
];

export default function SkylandDemo({ embed, qr, url }: { embed: boolean; qr: string; url: string }) {
  const [mode, setMode] = useState<"pick" | "frame" | null>(null);
  useEffect(() => {
    const framed = window.top !== window.self;
    setMode(embed || framed || window.innerWidth <= 860 ? "pick" : "frame");
  }, [embed]);
  if (mode === null) return <div className="login" />;
  if (mode === "pick") return <Pick />;
  return (
    <div className="sky-stage">
      <div className="sky-side">
        <div className="brand" style={{ padding: 0 }}>
          <div className="logo"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M4 21V8l6-4v17M10 21V10l8 3v8M2 21h20" /></svg></div>
          <div><b style={{ fontFamily: "var(--display)", fontSize: 18 }}>Skyland Plaza</b><small>Managed by Building Mgt AI</small></div>
        </div>
        <h1>The Skyland app, on your phone</h1>
        <p>This is exactly what residents and the board will see. Tap a role inside the phone to try it, then flip between Owner, Board and Admin with the switch at the top. No password, and nothing you do here is real.</p>
        <ul className="sky-points">
          <li><span>😊</span><div><b>Just ask</b>Type or speak in English or Taglish. The AI checks balances, files repairs and books the pool.</div></li>
          <li><span>💚</span><div><b>Happier residents</b>Every resident's mood is tracked, and unhappy ones get a call within a day.</div></li>
          <li><span>✍️</span><div><b>The board decides, AI does the rest</b>Approvals, briefings and every peso in one place.</div></li>
        </ul>
        <div className="sky-qr">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code to open this demo on your phone" width={120} height={120} />
          <div><b>Try it on your own phone</b><span>Scan with your camera, or open<br /><a href={url}>{url.replace(/^https?:\/\//, "")}</a></span></div>
        </div>
      </div>
      <div className="sky-phone" aria-label="Phone preview">
        <div className="sky-notch" aria-hidden="true" />
        <iframe src="/skyland?embed=1" title="Skyland app" allow="microphone; clipboard-write" />
      </div>
    </div>
  );
}

function Pick() {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  async function go(email: string) {
    setBusy(email); setErr("");
    try { sessionStorage.setItem("demo-entry", window.top !== window.self ? "/skyland?embed=1" : "/skyland"); } catch {}
    const r = await signIn("credentials", { email, redirect: false });
    if (r?.ok) window.location.href = "/"; else { setBusy(null); setErr("Couldn't open the demo. Please try again."); }
  }
  return (
    <div className="login">
      <div className="box">
        <div className="brand" style={{ padding: 0, marginBottom: 20 }}>
          <div className="logo"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M4 21V8l6-4v17M10 21V10l8 3v8M2 21h20" /></svg></div>
          <div><b style={{ fontFamily: "var(--display)", fontSize: 17 }}>Skyland Plaza</b><div className="hint">Managed by Building Mgt AI</div></div>
        </div>
        <h2 style={{ fontSize: 23, marginBottom: 4 }}>Try the Skyland app</h2>
        <p className="hint" style={{ margin: "0 0 16px" }}>Pick one. One tap, no password. It&apos;s sample data, so tap anything.</p>
        <div className="roles">{ROLES.map(([i, t, s, e]) => (
          <button type="button" key={e} className="role big" disabled={!!busy} onClick={() => go(e)}>
            <span className="ri" aria-hidden="true">{i}</span><span style={{ flex: 1 }}><b>{t}</b><small>{busy === e ? "Opening…" : s}</small></span><span aria-hidden="true" className="chev">›</span>
          </button>))}
        </div>
        {err && <div className="err" style={{ marginTop: 12 }}>{err}</div>}
        <p className="hint" style={{ marginTop: 16, fontSize: 12.5 }}>A short tour starts when you sign in. Switch between Owner, Board and Admin anytime with the switch at the top.</p>
      </div>
    </div>
  );
}
