"use client";
import "./idesia.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { IdesiaScene } from "./scene";
import {
  HOUSES, AMENITIES, MODELS, CAT, FINANCE, BUYS, GATE, PORTFOLIO, SOURCES, FACTS, ASK, VOICES, DUES_MONTH,
  stats, briefing, t, type Lang, type T, type Lens, type House,
} from "@/lib/idesia";

type Role = "resident" | "board" | "manager" | "hq";
const peso = (v: number) => `₱${Math.round(v).toLocaleString("en-PH")}`;
const pS = (v: number) => (v >= 1e6 ? `₱${(Math.round(v / 1e5) / 10).toLocaleString("en-PH")}M` : v >= 1e4 ? `₱${Math.round(v / 1e3).toLocaleString("en-PH")}k` : peso(v));
const pct = (v: number) => `${Math.round(v * 100)}%`;

function readDark() {
  const th = document.documentElement.getAttribute("data-theme");
  return th ? th === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
}
function canWebGl() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } }

type Cat = { k: string; label: T; color: string };
const LENSES: Record<Lens, { name: T; icon: string; hint: T; cats: Cat[]; of: (h: House) => string; pulse: (h: House) => boolean }> = {
  requests: { name: t("Requests", "依頼"), icon: "🛠️", hint: t("Homes with an open request. Pulsing red = past its deadline.", "対応中の依頼がある住宅。赤く点滅=期限超過。"), cats: [
    { k: "NONE", label: t("No open request", "依頼なし"), color: "#cfd8df" }, { k: "OPEN", label: t("Open, on time", "対応中(期限内)"), color: "#E69F00" }, { k: "LATE", label: t("Past deadline", "期限超過"), color: "#D55E00" },
  ], of: (h) => (!h.ticket ? "NONE" : h.ticket.ageH > h.ticket.slaH ? "LATE" : "OPEN"), pulse: (h) => !!h.ticket && h.ticket.ageH > h.ticket.slaH },
  dues: { name: t("Dues", "管理費"), icon: "💳", hint: t("Association dues this month. Pulsing = 2+ months late; the AI sends friendly reminders first.", "今月の管理費。点滅=2か月以上の滞納。AIがまず丁寧にリマインドします。"), cats: [
    { k: "PAID", label: t("Paid", "支払済"), color: "#009E73" }, { k: "DUE", label: t("Due this month", "今月期限"), color: "#56B4E9" }, { k: "LATE", label: t("Late", "滞納"), color: "#D55E00" },
  ], of: (h) => h.dues, pulse: (h) => h.dues === "LATE" },
  happiness: { name: t("Happiness", "満足度"), icon: "😊", hint: t("Latest 1-tap happiness check-in from each household. Pulsing = unhappy, follow up today.", "各世帯の最新の満足度(ワンタップ回答)。点滅=不満、本日フォロー。"), cats: [
    { k: "5", label: t("Very happy", "とても満足"), color: "#009E73" }, { k: "4", label: t("Happy", "満足"), color: "#7cc8a4" }, { k: "3", label: t("Okay", "普通"), color: "#F0E442" },
    { k: "2", label: t("Unhappy", "不満"), color: "#D55E00" }, { k: "NA", label: t("No answer yet", "未回答"), color: "#cfd8df" },
  ], of: (h) => (h.happy == null ? "NA" : String(Math.max(2, Math.min(5, h.happy)))), pulse: (h) => h.happy != null && h.happy <= 2 },
  models: { name: t("House model", "住宅タイプ"), icon: "🏠", hint: t("The Idesia house models, so warranty and repair parts are matched to each home.", "Idesiaの住宅タイプ。保証や補修部材を住宅ごとに管理。"), cats: (Object.keys(MODELS) as (keyof typeof MODELS)[]).map((k) => ({ k, label: t(`${MODELS[k].name} · ${MODELS[k].kind.en}`, `${MODELS[k].name}・${MODELS[k].kind.ja}`), color: MODELS[k].color })),
    of: (h) => h.model, pulse: () => false },
  occupancy: { name: t("Occupancy", "入居状況"), icon: "🔑", hint: t("Who lives where: owners, renters, empty homes and homes still being built.", "所有者・賃借人・空き家・建築中の住宅。"), cats: [
    { k: "OWNER", label: t("Owner lives here", "所有者が居住"), color: "#0072B2" }, { k: "RENTED", label: t("Rented out", "賃貸中"), color: "#56B4E9" },
    { k: "VACANT", label: t("Empty", "空き家"), color: "#CC79A7" }, { k: "BUILDING", label: t("Being built", "建築中"), color: "#bfb8a8" },
  ], of: (h) => h.occ, pulse: () => false },
};
const LENS_ORDER: Lens[] = ["requests", "dues", "happiness", "models", "occupancy"];

const ROLES: { k: Role; icon: string; name: T; sub: T }[] = [
  { k: "resident", icon: "🏡", name: t("Resident", "住民"), sub: t("The homeowner's phone app", "住民のスマホアプリ") },
  { k: "board", icon: "⭐", name: t("HOA board", "管理組合理事"), sub: t("Happiness, money, fair buying", "満足度・会計・公正な購買") },
  { k: "manager", icon: "🧰", name: t("Anabuki manager", "穴吹 管理担当"), sub: t("Today's work, gate, SLAs", "本日の業務・門・対応期限") },
  { k: "hq", icon: "🏢", name: t("Hankyu Hanshin HQ", "阪急阪神 本社"), sub: t("Monthly report in Japanese", "日本語の月次報告") },
];

export default function IdesiaDemo() {
  const [lang, setLang] = useState<Lang>("en");
  const [role, setRole] = useState<Role>("manager");
  const [toast, setToast] = useState("");
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const l = q.get("lang") ?? localStorage.getItem("idesia-lang");
      if (l === "ja" || l === "en") setLang(l);
      const r = q.get("view");
      if (r && ROLES.some((x) => x.k === r)) setRole(r as Role);
    } catch { /* storage blocked: keep English */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("idesia-lang", lang); } catch { /* ignore */ }
  }, [lang]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(""), 3800); return () => clearTimeout(id); }, [toast]);
  const L = (x: T) => x[lang];
  const s = useMemo(() => stats(), []);

  return (
    <div className="idz" lang={lang}>
      <header className="idz-top">
        <div className="idz-brand">
          <span className="idz-mark" aria-hidden="true">A</span>
          <span><b>Anabuki</b><small>{L(t("Property Management · Philippines", "プロパティマネジメント・フィリピン"))}</small></span>
        </div>
        <div className="idz-top-r">
          <span className="idz-powered">{L(t("powered by", "Powered by"))} <b>Property Mgt AI</b></span>
          <div className="idz-lang" role="group" aria-label="Language / 言語">
            <button type="button" className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
            <button type="button" className={lang === "ja" ? "on" : ""} aria-pressed={lang === "ja"} onClick={() => setLang("ja")}>日本語</button>
          </div>
        </div>
      </header>

      <section className="idz-hero">
        <div className="idz-hero-in">
          <span className="idz-pill">🌸 {L(t("P.A. Properties × Hankyu Hanshin Properties", "P.A. Properties × 阪急阪神不動産"))}</span>
          <h1>Idesia Dasmariñas<small> · {L(t("San Agustin, Dasmariñas, Cavite", "カビテ州ダスマリニャス市サン・アグスティン"))}</small></h1>
          <p>{L(t("Happier residents in every Idesia home. Anabuki's Japanese-standard community care, with AI that answers residents in seconds, fixes problems before they grow, and shows every peso to the HOA.",
            "すべてのIdesiaの住まいに、もっと笑顔を。穴吹の日本品質のコミュニティ管理に、住民へ数秒で応えるAI、問題が大きくなる前の対応、そして管理組合へのお金の完全な見える化を。"))}</p>
          <div className="idz-kpis">
            <Kpi v={`${s.happyScore}`} u="/100" l={L(t("resident happiness", "住民満足度"))} />
            <Kpi v={pct(s.collect)} l={L(t("dues paid on time", "管理費の期限内支払率"))} />
            <Kpi v={`${s.open}`} l={L(t(`open requests · ${s.late} late`, `対応中の依頼・期限超過${s.late}件`))} />
            <Kpi v="4.2" u={L(t(" h", "時間"))} l={L(t("average time to fix", "平均対応時間"))} />
          </div>
        </div>
        <div className="idz-note">{L(t("Concept demo prepared for Anabuki and Hankyu Hanshin. Sample data, not an official product.", "穴吹・阪急阪神さま向けのコンセプトデモです。サンプルデータであり、公式の製品ではありません。"))}</div>
      </section>

      <nav className="idz-roles" aria-label={L(t("View as", "表示する立場"))}>
        {ROLES.map((r) => (
          <button key={r.k} type="button" className={role === r.k ? "on" : ""} aria-pressed={role === r.k} onClick={() => setRole(r.k)}>
            <span aria-hidden="true">{r.icon}</span><span><b>{L(r.name)}</b><small>{L(r.sub)}</small></span>
          </button>))}
      </nav>

      <Twin lang={lang} onToast={setToast} />
      <Briefing lang={lang} />

      {role === "resident" && <Resident lang={lang} onToast={setToast} />}
      {role === "board" && <Board lang={lang} onToast={setToast} />}
      {role === "manager" && <Manager lang={lang} onToast={setToast} />}
      {role === "hq" && <Hq lang={lang} />}

      <section className="card idz-src">
        <h3>{L(t("Sources and assumptions", "出典と前提"))}</h3>
        <ul className="idz-facts">{Object.values(FACTS).map((f) => <li key={f.en}>{L(f)}</li>)}</ul>
        <p className="hint">{L(t(`The 3D village shows ${HOUSES.length} sample homes on a simplified street plan, not the real subdivision. Every household, name, request, peso figure, score and bid is illustrative. Public facts above come from:`,
          `3Dの街並みは簡略化した区画にサンプル住宅${HOUSES.length}戸を配置したもので、実際の区画図ではありません。世帯・氏名・依頼・金額・スコア・入札はすべて例示です。上記の公開情報の出典:`))}</p>
        <ul className="idz-links">{SOURCES.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.label}</a></li>)}</ul>
        <p className="hint">{L(t("Concept demo prepared for Anabuki and Hankyu Hanshin. Sample data, not an official product. Anabuki, Idesia and Hankyu Hanshin names belong to their owners.", "穴吹・阪急阪神さま向けのコンセプトデモです。サンプルデータであり、公式の製品ではありません。穴吹・Idesia・阪急阪神の名称は各社に帰属します。"))}</p>
      </section>
      {toast && <div className="idz-toast" role="status">{toast}</div>}
    </div>
  );
}

function Kpi({ v, u, l }: { v: string; u?: string; l: string }) {
  return <div className="idz-kpi"><b className="num">{v}{u && <small>{u}</small>}</b><span>{l}</span></div>;
}

// ---------- 3D village ----------
function Twin({ lang, onToast }: { lang: Lang; onToast: (s: string) => void }) {
  const L = (x: T) => x[lang];
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<IdesiaScene | null>(null);
  const [lens, setLens] = useState<Lens>("requests");
  const [sel, setSel] = useState<number | null>(null);
  const [am, setAm] = useState<string | null>(null);
  const [view, setView] = useState<"3d" | "2d" | null>(null);
  const [dark, setDark] = useState(false);
  const lx = LENSES[lens];
  const names = useMemo(() => [L(t("Phase 1", "第1期")), L(t("Phase 2", "第2期")), L(t("Idesia Heights", "Idesia Heights")), "Idesia Avenue",
    ...["gate", "club", "pond", "comm", "bridge", "water"].map((id) => L(AMENITIES.find((a) => a.id === id)!.name))], [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setDark(readDark());
    setView(canWebGl() ? "3d" : "2d");
    const mo = new MutationObserver(() => setDark(readDark()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const mq = window.matchMedia("(prefers-color-scheme: dark)"); const on = () => setDark(readDark()); mq.addEventListener("change", on);
    return () => { mo.disconnect(); mq.removeEventListener("change", on); };
  }, []);
  useEffect(() => {
    if (view !== "3d" || !host.current) return;
    let alive = true;
    import("./scene").then(({ createIdesiaScene }) => {
      if (!alive || !host.current) return;
      try {
        sceneRef.current = createIdesiaScene({ host: host.current, houses: HOUSES, amenities: AMENITIES, names, dark: readDark(), motion: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onPick: (i) => { setSel(i); setAm(null); }, onAmenity: (id) => { setAm(id); setSel(null); } });
        paint();
      } catch (e) { console.error("3D failed", e); setView("2d"); }
    }).catch(() => setView("2d"));
    return () => { alive = false; sceneRef.current?.dispose(); sceneRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  const colorOf = (h: House) => lx.cats.find((c) => c.k === lx.of(h))?.color || "#cfd8df";
  function paint() { sceneRef.current?.paint(HOUSES.map((h) => { const c = colorOf(h); return { color: c, pulse: lx.pulse(h), roof: c !== "#cfd8df" }; })); }
  useEffect(() => { paint(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [lens]);
  useEffect(() => { sceneRef.current?.select(sel); }, [sel]);
  useEffect(() => { sceneRef.current?.setTheme(dark); }, [dark]);
  useEffect(() => { sceneRef.current?.setLabels(names); }, [names]);
  const h = sel != null ? HOUSES[sel] : null;
  const a = am ? AMENITIES.find((x) => x.id === am) : null;
  const counts = new Map<string, number>(); for (const q of HOUSES) counts.set(lx.of(q), (counts.get(lx.of(q)) ?? 0) + 1);
  const jumpLate = () => { const i = HOUSES.findIndex((x) => lx.pulse(x)); if (i >= 0) { setSel(i); setAm(null); } };

  return (
    <section className="card idz-twin">
      <div className="idz-row">
        <div><h3>{L(t("Live 3D village", "ライブ3Dビレッジ"))}</h3><div className="hint">{L(t("Pick a lens, then tap any home or amenity. Drag to turn, pinch or scroll to zoom.", "表示を選び、住宅や施設をタップ。ドラッグで回転、ピンチ・スクロールで拡大。"))}</div></div>
        <div className="idz-row" style={{ gap: 6 }}>
          <button type="button" className={"chip" + (view === "3d" ? " on" : "")} onClick={() => setView("3d")}>3D</button>
          <button type="button" className={"chip" + (view === "2d" ? " on" : "")} onClick={() => setView("2d")}>{L(t("Map", "地図"))}</button>
          {view === "3d" && <button type="button" className="chip" onClick={() => sceneRef.current?.reset()}>↺ {L(t("Reset", "リセット"))}</button>}
        </div>
      </div>
      <div className="idz-lenses" role="tablist">{LENS_ORDER.map((k) => (
        <button key={k} type="button" role="tab" aria-selected={lens === k} className={"chip" + (lens === k ? " on" : "")} onClick={() => setLens(k)}>{LENSES[k].icon} {L(LENSES[k].name)}</button>))}
      </div>
      <div className="hint" style={{ margin: "6px 0 8px" }}>{L(lx.hint)}</div>
      <div className="idz-stage">
        {view === "3d" ? <div ref={host} className="idz-canvas" aria-label={L(t("3D model of Idesia Dasmariñas", "Idesia Dasmariñasの3Dモデル"))} />
          : view === "2d" ? <Plan2d colorOf={colorOf} pulse={lx.pulse} sel={sel} onPick={(i) => { setSel(i); setAm(null); }} /> : <div className="idz-canvas" />}
        <aside className="idz-side">
          <div className="idz-legend">{lx.cats.map((c) => <span key={c.k}><i style={{ background: c.color }} />{L(c.label)} <b className="num">{counts.get(c.k) ?? 0}</b></span>)}</div>
          {h ? <HouseCard h={h} lang={lang} onToast={onToast} onClose={() => setSel(null)} />
            : a ? <div className="idz-detail"><div className="idz-row"><b>{L(a.name)}</b><button type="button" className="idz-x" onClick={() => setAm(null)} aria-label="Close">×</button></div>
              <span className={"tag " + (a.ok ? "t-ok" : "t-warn")}>{a.ok ? L(t("All good", "異常なし")) : L(t("Needs attention", "要対応"))}</span><p>{L(a.status)}</p>
              {(a.id === "club" || a.id === "pool" || a.id === "court" || a.id === "badm") && <button type="button" className="btn" onClick={() => onToast(L(t("Booked. The resident gets a QR confirmation by Messenger.", "予約しました。住民にMessengerでQR確認を送信します。")))}>📅 {L(t("Book for a resident", "住民の代わりに予約"))}</button>}</div>
              : <div className="idz-detail idz-empty"><p>{L(t("Tap a home to see the household, their open request, dues and last happiness check-in.", "住宅をタップすると、世帯・対応中の依頼・管理費・最新の満足度が見られます。"))}</p>
                {LENSES[lens].cats.some((c) => c.k === "LATE" || c.k === "2") && <button type="button" className="btn" onClick={jumpLate}>⚡ {L(t("Show me the most urgent", "最優先の住宅を表示"))}</button>}</div>}
        </aside>
      </div>
    </section>
  );
}

function Plan2d({ colorOf, pulse, sel, onPick }: { colorOf: (h: House) => string; pulse: (h: House) => boolean; sel: number | null; onPick: (i: number) => void }) {
  // Top-down sketch from the same coordinates as the 3D model.
  return (
    <svg className="idz-canvas idz-plan" viewBox="-64 -44 140 80" role="img" aria-label="Village map">
      <rect x="-64" y="-2.75" width="136" height="5.5" fill="#9aa3ad" />
      <rect x="66.5" y="-44" width="7" height="88" fill="#6fa8d6" />
      {AMENITIES.map((a) => <rect key={a.id} x={a.x - a.w / 2} y={a.z - a.d / 2} width={a.w} height={a.d} rx="0.6" fill={a.kind === "pool" || a.kind === "pond" ? "#3fa9d8" : "#e6e1d6"} stroke="#8a948f" strokeWidth="0.15" />)}
      {HOUSES.map((h, i) => <rect key={h.id} x={h.x - h.w / 2} y={h.z - h.d / 2} width={h.w * 0.94} height={h.d} fill={colorOf(h)} stroke={sel === i ? "#d6336c" : pulse(h) ? "#ff2a2a" : "#ffffff"} strokeWidth={sel === i ? 0.6 : 0.15} className={pulse(h) ? "idz-blink" : ""} onClick={() => onPick(i)} style={{ cursor: "pointer" }} />)}
    </svg>
  );
}

function HouseCard({ h, lang, onToast, onClose }: { h: House; lang: Lang; onToast: (s: string) => void; onClose: () => void }) {
  const L = (x: T) => x[lang];
  const m = MODELS[h.model];
  const occ: Record<House["occ"], T> = { OWNER: t("Owner lives here", "所有者が居住"), RENTED: t("Rented out", "賃貸中"), VACANT: t("Empty", "空き家"), BUILDING: t("Being built", "建築中") };
  return (
    <div className="idz-detail">
      <div className="idz-row"><b>{L(t(`Block ${h.block}, Lot ${h.lot}`, `${h.block}ブロック ${h.lot}区画`))}</b><button type="button" className="idz-x" onClick={onClose} aria-label="Close">×</button></div>
      <div className="hint">{m.name} · {L(m.kind)} · {m.floor} m² · {L(occ[h.occ])}</div>
      {h.occ !== "BUILDING" && h.occ !== "VACANT" && <div style={{ marginTop: 6 }}>👤 {h.owner} {h.occ === "RENTED" && <span className="hint">({L(t("owner; tenant registered", "所有者・賃借人登録済み"))})</span>}</div>}
      <dl className="idz-dl">
        <dt>{L(t("Dues", "管理費"))}</dt><dd>{h.dues === "PAID" ? <span className="tag t-ok">{L(t("Paid", "支払済"))}</span> : h.dues === "DUE" ? <span className="tag t-acc">{L(t(`${peso(DUES_MONTH)} due on the 10th`, `${peso(DUES_MONTH)}・10日期限`))}</span> : <span className="tag t-bad">{L(t(`${peso(h.owed)} late`, `${peso(h.owed)} 滞納`))}</span>}</dd>
        <dt>{L(t("Happiness", "満足度"))}</dt><dd>{h.happy == null ? <span className="hint">{L(t("No answer yet", "未回答"))}</span> : <span>{"★".repeat(h.happy)}<span className="hint">{"★".repeat(5 - h.happy)}</span></span>}</dd>
        <dt>{L(t("Request", "依頼"))}</dt><dd>{h.ticket ? <span><b>{L(CAT[h.ticket.cat])}</b>: {L(h.ticket.note)}<br /><span className={"tag " + (h.ticket.ageH > h.ticket.slaH ? "t-bad" : "t-warn")}>{L(t(`${h.ticket.ageH} h open · deadline ${h.ticket.slaH} h`, `経過${h.ticket.ageH}時間・期限${h.ticket.slaH}時間`))}</span></span> : <span className="hint">{L(t("None open", "なし"))}</span>}</dd>
      </dl>
      <div className="idz-row" style={{ gap: 6, flexWrap: "wrap", justifyContent: "flex-start" }}>
        {h.ticket && <button type="button" className="btn pri" onClick={() => onToast(L(t(`Technician assigned to ${h.id}. The resident sees the ETA in the app.`, `${h.id}に技術者を手配しました。住民はアプリで到着予定を確認できます。`)))}>🧰 {L(t("Send a technician", "技術者を手配"))}</button>}
        {h.dues === "LATE" && <button type="button" className="btn" onClick={() => onToast(L(t("Friendly reminder sent with a GCash pay link. No penalty talk on the first message.", "GCash支払いリンク付きの丁寧なリマインドを送信しました。初回は延滞金に触れません。")))}>💬 {L(t("Friendly reminder", "丁寧なリマインド"))}</button>}
        {h.happy != null && h.happy <= 2 && <button type="button" className="btn" onClick={() => onToast(L(t("Follow-up call booked for today 4 PM. The manager will call personally.", "本日16時にフォロー電話を予約。担当者が直接お電話します。")))}>📞 {L(t("Call them today", "本日電話する"))}</button>}
      </div>
    </div>
  );
}

// ---------- AI briefing ----------
function Briefing({ lang }: { lang: Lang }) {
  const L = (x: T) => x[lang];
  const text = briefing(lang);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => { try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } }, []);
  useEffect(() => { try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } setSpeaking(false); }, [lang]);
  const play = () => {
    const ss = window.speechSynthesis; if (!ss) return;
    if (speaking) { ss.cancel(); setSpeaking(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "ja" ? "ja-JP" : "en-US"; u.rate = lang === "ja" ? 1.05 : 1;
    const v = ss.getVoices().find((x) => x.lang.startsWith(lang === "ja" ? "ja" : "en")); if (v) u.voice = v;
    u.onend = () => setSpeaking(false); ss.speak(u); setSpeaking(true);
  };
  return (
    <section className="card idz-brief">
      <div className="idz-row"><h3>🎙️ {L(t("AI morning briefing for the manager", "管理担当へのAI朝の報告"))}</h3>
        <button type="button" className="btn pri" onClick={play}>{speaking ? "■ " + L(t("Stop", "停止")) : "▶ " + L(t("Play", "再生"))}</button></div>
      <p>{text}</p>
      <div className="hint">{L(t("Written by AI every morning from the live data, in English or Japanese.", "毎朝、ライブデータからAIが英語または日本語で作成します。"))}</div>
    </section>
  );
}

// ---------- Resident ----------
function Resident({ lang, onToast }: { lang: Lang; onToast: (s: string) => void }) {
  const L = (x: T) => x[lang];
  const [ask, setAsk] = useState<number | null>(null);
  return (
    <section className="idz-grid">
      <div className="idz-phone" aria-label={L(t("Resident app on a phone", "スマホの住民アプリ"))}>
        <div className="idz-phone-in">
          <div className="idz-ph-top"><b>Idesia</b><span>Anabuki</span></div>
          <div className="idz-ph-hi">{L(t("Magandang umaga, Grace! 🌸", "おはようございます、Graceさん 🌸"))}<small>{L(t("Block 3, Lot 14 · Gaia", "3ブロック14区画・Gaia"))}</small></div>
          <div className="idz-ph-card"><span>{L(t("December dues", "12月分 管理費"))}</span><b className="num">{peso(DUES_MONTH)}</b><small>{L(t("Due Dec 10", "12月10日期限"))}</small>
            <button type="button" className="btn pri" onClick={() => onToast(L(t("Paid with GCash. Receipt sent, and the HOA ledger updated instantly.", "GCashで支払い完了。領収書を送信し、管理組合の帳簿も即時更新。")))}>GCash · Maya · {L(t("Card", "カード"))}</button></div>
          <div className="idz-ph-btns">
            <button type="button" onClick={() => onToast(L(t("Photo received. AI read it as a clogged drain and opened a request, ETA today 3 PM.", "写真を受信。AIが側溝の詰まりと判断し依頼を作成、本日15時に対応予定。")))}>📷<span>{L(t("Report with a photo", "写真で報告"))}</span></button>
            <button type="button" onClick={() => onToast(L(t("Guest QR pass created and sent by Messenger. The guard scans it at the gate.", "ゲストQRパスを作成しMessengerで送信。門で警備員が読み取ります。")))}>🎟️<span>{L(t("Guest pass", "来客パス"))}</span></button>
            <button type="button" onClick={() => onToast(L(t("Clubhouse held for Sunday 2–6 PM. Confirm to pay the ₱1,500 deposit.", "日曜14–18時でクラブハウスを仮予約。確定で保証金₱1,500を支払い。")))}>🏊<span>{L(t("Book amenity", "施設予約"))}</span></button>
            <button type="button" onClick={() => onToast(L(t("SOS sent. The nearest guard is on the way and your emergency contact was texted.", "SOSを送信。最寄りの警備員が向かい、緊急連絡先にもSMSを送信。")))}>🚨<span>SOS</span></button>
          </div>
          <div className="idz-ph-ask"><b>✨ {L(t("Ask AI", "AIに質問"))}</b>
            <div className="idz-ph-qs">{ASK.map((x, i) => <button key={i} type="button" className={"chip" + (ask === i ? " on" : "")} onClick={() => setAsk(i)}>{L(x.q)}</button>)}</div>
            {ask != null && <div className="idz-bubble">{L(ASK[ask].a)}</div>}
          </div>
          <div className="idz-ph-pulse">{L(t("How's life in Idesia this week?", "今週のIdesiaでの暮らしはいかが?"))}
            <span>{["😞", "😐", "🙂", "😊", "🤩"].map((e, i) => <button key={e} type="button" aria-label={`${i + 1}`} onClick={() => onToast(L(t("Thank you po! Your answer helps us improve.", "ありがとうございます!今後の改善に役立てます。")))}>{e}</button>)}</span></div>
        </div>
      </div>
      <div className="card">
        <h3>{L(t("Built around the resident", "住民を中心に設計"))}</h3>
        <ul className="idz-ul">
          <li>{L(t("English, Filipino and Japanese in one app, plus Messenger and Viber for residents who don't install apps.", "英語・フィリピン語・日本語に対応。アプリを入れない住民にはMessenger・Viberでも対応。"))}</li>
          <li>{L(t("Report a problem with one photo; AI sorts it, assigns it and tells the resident when help arrives.", "写真1枚で報告。AIが分類・手配し、到着時刻を住民へお知らせ。"))}</li>
          <li>{L(t("Pay dues by GCash, Maya or card, with the receipt and the HOA ledger updated at once.", "GCash・Maya・カードで管理費を支払い、領収書と帳簿を即時更新。"))}</li>
          <li>{L(t("QR guest and delivery passes, so visitors don't wait at the gate.", "来客・配達用QRパスで門での待ち時間ゼロ。"))}</li>
          <li>{L(t("A 1-tap happiness check-in each week. Unhappy answers reach a person the same day.", "毎週ワンタップの満足度チェック。不満の声は当日中に担当者へ。"))}</li>
        </ul>
        <h3 style={{ marginTop: 14 }}>{L(t("What residents said this week", "今週の住民の声"))}</h3>
        {VOICES.map((v) => <div key={v.who} className="idz-voice"><span>{"★".repeat(v.score)}</span> “{L(v.text)}” <small>{v.who}</small></div>)}
      </div>
    </section>
  );
}

// ---------- HOA board ----------
function Board({ lang, onToast }: { lang: Lang; onToast: (s: string) => void }) {
  const L = (x: T) => x[lang];
  const s = stats();
  const tb = FINANCE.lines.reduce((a, l) => a + l.budget, 0), ta = FINANCE.lines.reduce((a, l) => a + l.actual, 0);
  const max = Math.max(...FINANCE.lines.map((l) => Math.max(l.budget, l.actual)));
  return (
    <>
      <section className="idz-grid">
        <div className="card">
          <h3>{L(t("HOA money, ", "管理組合の会計・"))}{L(FINANCE.month)}</h3>
          <div className="hint">{L(t("Budget vs actual, updated every day from receipts. Any board member can open any receipt.", "予算と実績を領収書から毎日更新。理事は誰でもすべての領収書を閲覧できます。"))}</div>
          <div className="idz-bars">{FINANCE.lines.map((l) => (
            <div key={l.k.en} className="idz-bar"><span>{L(l.k)}</span>
              <div><i className="b" style={{ width: `${(l.budget / max) * 100}%` }} /><i className={"a" + (l.actual > l.budget ? " over" : "")} style={{ width: `${(l.actual / max) * 100}%` }} /></div>
              <b className="num">{pS(l.actual)}</b></div>))}
          </div>
          <div className="idz-row" style={{ marginTop: 10 }}><span>{L(t("Total", "合計"))}: <b className="num">{pS(ta)}</b> / {pS(tb)} {L(t("budget", "予算"))}</span><span className="tag t-ok">{L(t(`${pS(tb - ta)} under budget`, `予算比 ${pS(tb - ta)} 削減`))}</span></div>
          <div className="hint" style={{ marginTop: 6 }}>{L(t(`Reserve fund ${pS(FINANCE.reserve)} of ${pS(FINANCE.reserveTarget)} target · ${pS(s.arrears)} in late dues being collected politely`, `修繕積立金 ${pS(FINANCE.reserve)}(目標${pS(FINANCE.reserveTarget)})・滞納 ${pS(s.arrears)} を丁寧に回収中`))}</div>
        </div>
        <div className="card">
          <h3>{L(t("Resident happiness", "住民満足度"))}</h3>
          <div className="idz-big num">{s.happyScore}<small>/100</small></div>
          <div className="hint">{L(t(`${s.responses} households answered this month · goal 85 by June`, `今月${s.responses}世帯が回答・6月までに85点が目標`))}</div>
          <ul className="idz-ul" style={{ marginTop: 8 }}>
            <li>{L(t("Top worry: street drains in Phase 2 during heavy rain → declogging moved to before each storm.", "最大の不安:大雨時の第2期の側溝 → 台風前の清掃を前倒し。"))}</li>
            <li>{L(t("Top praise: same-night streetlight fixes and QR guest passes.", "好評:街灯の即日修理とQRゲストパス。"))}</li>
          </ul>
        </div>
      </section>
      <FairBuying lang={lang} onToast={onToast} />
    </>
  );
}

function FairBuying({ lang, onToast }: { lang: Lang; onToast: (s: string) => void }) {
  const L = (x: T) => x[lang];
  const saved = BUYS.reduce((a, b) => a + b.saved, 0);
  return (
    <section className="card">
      <div className="idz-row"><div><h3>🔍 {L(t("Fair-price buying, built in", "公正な購買(標準機能)"))}</h3>
        <div className="hint">{L(t("Every purchase gets 3+ quotes, a market price check and automatic red flags. The board sees all of it before it votes.", "すべての購買で3社以上の見積・市場価格チェック・自動の警告。理事会は投票前にすべてを確認できます。"))}</div></div>
        <span className="tag t-ok">{L(t(`${pS(saved)} saved this quarter`, `今四半期 ${pS(saved)} 削減`))}</span></div>
      <div className="idz-buys">{BUYS.map((b) => (
        <div key={b.id} className="idz-buy">
          <div className="idz-row"><b>{L(b.item)}</b><span className="hint mono">{b.id}</span></div>
          <div className="hint">{L(t("Market benchmark", "市場基準価格"))}: {peso(b.benchmark)} {L(b.unit)}</div>
          <table><tbody>{b.bids.map((x) => (
            <tr key={x.vendor} className={x.vendor === b.pick ? "pick" : ""}><td>{x.vendor === b.pick ? "✓ " : ""}{x.vendor}{x.flag && <div className="idz-flag">⚠ {L(x.flag)}</div>}</td>
              <td className="num">{peso(x.price)}</td><td className="num">{x.score.toFixed(1)}★</td></tr>))}</tbody></table>
          <div className="hint">{L(t("Why", "選定理由"))}: {L(b.why)}</div>
          <div className="idz-row"><span className="tag t-acc">{L(b.status)}</span>
            <button type="button" className="btn" onClick={() => onToast(L(t(`Your vote on ${b.id} is recorded with your name and time. Residents can see the result.`, `${b.id}への投票を氏名・時刻とともに記録しました。結果は住民も閲覧できます。`)))}>🗳️ {L(t("Vote", "投票"))}</button></div>
        </div>))}
      </div>
    </section>
  );
}

// ---------- Manager ----------
function Manager({ lang, onToast }: { lang: Lang; onToast: (s: string) => void }) {
  const L = (x: T) => x[lang];
  const open = HOUSES.filter((h) => h.ticket).sort((a, b) => (b.ticket!.ageH / b.ticket!.slaH) - (a.ticket!.ageH / a.ticket!.slaH));
  return (
    <>
      <section className="card">
        <div className="idz-row"><div><h3>{L(t("Today's requests, most urgent first", "本日の依頼(緊急度順)"))}</h3>
          <div className="hint">{L(t("AI sorts every message, photo and call into a request with a deadline. Residents see progress live.", "メッセージ・写真・電話をAIが期限付きの依頼に整理。住民は進捗をリアルタイムで確認。"))}</div></div></div>
        <div className="idz-table"><table><thead><tr><th>{L(t("Home", "住宅"))}</th><th>{L(t("Request", "依頼"))}</th><th>{L(t("Time open", "経過"))}</th><th /></tr></thead><tbody>
          {open.map((h) => { const late = h.ticket!.ageH > h.ticket!.slaH; return (
            <tr key={h.id}><td className="mono">{h.id}</td><td><b>{L(CAT[h.ticket!.cat])}</b><div className="hint">{L(h.ticket!.note)}</div></td>
              <td><span className={"tag " + (late ? "t-bad" : "t-warn")}>{h.ticket!.ageH}h / {h.ticket!.slaH}h</span></td>
              <td><button type="button" className="btn" onClick={() => onToast(L(t(`Assigned. ${h.owner.split(" ")[0]} gets an SMS with the ETA.`, `手配しました。${h.owner.split(" ")[0]}さんに到着予定をSMSで送信。`)))}>{L(t("Assign", "手配"))}</button></td></tr>); })}
        </tbody></table></div>
      </section>
      <section className="idz-grid">
        <div className="card">
          <h3>🛡️ {L(t("Gate and security", "門・防犯"))}</h3>
          <div className="idz-minis">
            <Mini k={L(t("Entries today", "本日の入場"))} v={`${GATE.entriesToday}`} />
            <Mini k={L(t("Guest QR passes", "来客QRパス"))} v={`${GATE.guestPasses}`} />
            <Mini k={L(t("Guard rounds", "巡回"))} v={`${GATE.rounds.done}/${GATE.rounds.due}`} />
            <Mini k={L(t("Cameras online", "稼働中カメラ"))} v={`${GATE.cctv.online}/${GATE.cctv.total}`} warn />
          </div>
          <ul className="idz-log">{GATE.events.map((e) => <li key={e.time} className={e.ok ? "" : "warn"}><span className="mono">{e.time}</span> {L(e.e)}</li>)}</ul>
        </div>
        <div className="card">
          <h3>🌀 {L(t("Typhoon and flood readiness", "台風・洪水への備え"))}</h3>
          <div className="hint">{L(t("PAGASA alerts trigger this checklist automatically. Residents get bilingual updates by SMS.", "PAGASAの警報でこのチェックリストを自動起動。住民へは2か国語でSMS配信。"))}</div>
          <ul className="idz-check">
            <li className="ok">✓ {L(t("Street drains in Phase 2 cleared (Nov 28)", "第2期の側溝清掃 完了(11/28)"))}</li>
            <li className="ok">✓ {L(t("Generator for gate, pumps and CCTV tested", "門・ポンプ・カメラ用発電機 試運転済み"))}</li>
            <li className="ok">✓ {L(t("Elderly and PWD households list updated (23 homes)", "高齢者・障がい者世帯リスト更新(23戸)"))}</li>
            <li>○ {L(t("Trim trees along Idesia Avenue before December", "12月までにIdesia Avenueの街路樹剪定"))}</li>
          </ul>
          <button type="button" className="btn" onClick={() => onToast(L(t("Typhoon mode test sent to the staff group only.", "台風モードのテスト通知をスタッフにのみ送信しました。")))}>🌀 {L(t("Test typhoon mode", "台風モードをテスト"))}</button>
        </div>
      </section>
    </>
  );
}

function Mini({ k, v, warn }: { k: string; v: string; warn?: boolean }) {
  return <div className={"idz-mini" + (warn ? " warn" : "")}><b className="num">{v}</b><span>{k}</span></div>;
}

// ---------- Hankyu Hanshin HQ ----------
function Hq({ lang }: { lang: Lang }) {
  const L = (x: T) => x[lang];
  const s = stats();
  const rows = PORTFOLIO.map((p) => (p.here ? { ...p, happy: s.happyScore, collect: s.collect, open: s.open } : p));
  return (
    <>
      <section className="card idz-report">
        <div className="idz-row"><div><h3>📑 {L(t("Monthly report for Osaka HQ", "大阪本社向け 月次管理報告書"))}</h3>
          <div className="hint">{L(t("Written by AI on the 1st of every month. Tap 日本語 at the top to read it in Japanese.", "毎月1日にAIが作成。上部の English をタップすると英語でも読めます。"))}</div></div>
          <span className="tag t-acc">{L(FINANCE.month)}</span></div>
        <div className="idz-paper">
          <h4>{L(t("Idesia Dasmariñas: Community Management Report", "Idesia Dasmariñas 管理運営報告書"))}</h4>
          <ol>
            <li><b>{L(t("Summary", "概況"))}</b>: {L(t(`Resident happiness ${s.happyScore}/100 (+3 vs last month). Dues paid on time ${pct(s.collect)}. Spending under budget. No safety incidents.`, `住民満足度${s.happyScore}点(前月比+3)。管理費の期限内支払率${pct(s.collect)}。支出は予算内。安全上の事故なし。`))}</li>
            <li><b>{L(t("Requests", "依頼対応"))}</b>: {L(t(`412 requests closed, average 4.2 h to fix; ${s.open} open, ${s.late} past deadline (drainage, now assigned).`, `412件完了、平均対応時間4.2時間。対応中${s.open}件、期限超過${s.late}件(排水・手配済み)。`))}</li>
            <li><b>{L(t("Money", "会計"))}</b>: {L(t("Operating spend 4.6% under budget; reserve fund at 81% of target. Three purchases went through fair-price checks, saving ₱119k.", "運営費は予算比4.6%減。修繕積立金は目標の81%。3件の購買で公正価格チェックを実施し₱119k削減。"))}</li>
            <li><b>{L(t("Risks", "リスク"))}</b>: {L(t("Water pump 2 vibration (inspection booked); camera 17 offline; Phase 2 drains in heavy rain.", "2号給水ポンプの振動(点検予約済み)、カメラ17オフライン、大雨時の第2期側溝。"))}</li>
            <li><b>{L(t("Next month", "来月の予定"))}</b>: {L(t("CCTV upgrade 15 Dec, Christmas event at the clubhouse, HOA board election notice.", "12/15 防犯カメラ更新、クラブハウスでのクリスマス行事、理事選挙の告知。"))}</li>
          </ol>
        </div>
      </section>
      <section className="card">
        <h3>{L(t("Every Idesia community, one screen", "全Idesiaコミュニティを1画面で"))}</h3>
        <div className="hint">{L(t("Community names are real; every number is a sample.", "コミュニティ名は実在、数値はすべてサンプルです。"))}</div>
        <div className="idz-table"><table><thead><tr><th>{L(t("Community", "コミュニティ"))}</th><th>{L(t("Homes", "戸数"))}</th><th>{L(t("Happiness", "満足度"))}</th><th>{L(t("Dues on time", "期限内支払"))}</th><th>{L(t("Open requests", "対応中の依頼"))}</th></tr></thead><tbody>
          {rows.map((r) => <tr key={r.name} className={r.here ? "pick" : ""}><td><b>{r.name}</b><div className="hint">{L(r.where)}</div></td><td className="num">{r.homes}</td>
            <td><div className="idz-meter"><i style={{ width: `${r.happy}%` }} /></div><span className="num">{r.happy}</span></td><td className="num">{pct(r.collect)}</td><td className="num">{r.open}</td></tr>)}
        </tbody></table></div>
      </section>
      <section className="card">
        <h3>{L(t("Why Anabuki with Property Mgt AI", "穴吹 × Property Mgt AI の価値"))}</h3>
        <div className="idz-why">
          <div><b>{L(t("Japanese standards, local warmth", "日本品質と現地の温かさ"))}</b><p>{L(t("Anabuki's site teams stay in charge; AI takes the paperwork, follow-ups and translation off their plate.", "現場は穴吹のチームが担当。書類・フォロー・翻訳はAIが引き受けます。"))}</p></div>
          <div><b>{L(t("One view for Osaka and Manila", "大阪とマニラで同じ画面"))}</b><p>{L(t("Same live numbers in Japanese and English, so HQ never waits for a monthly Excel.", "同じライブ数値を日本語と英語で。本社が月次Excelを待つ必要はありません。"))}</p></div>
          <div><b>{L(t("Every peso visible", "1ペソまで見える化"))}</b><p>{L(t("Fair-price buying and open receipts build trust with homeowners and the HOA board.", "公正な購買と領収書の公開で、住民・理事会からの信頼を高めます。"))}</p></div>
        </div>
      </section>
    </>
  );
}
