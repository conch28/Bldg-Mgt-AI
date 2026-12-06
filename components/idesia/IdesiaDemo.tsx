"use client";
import "./idesia.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { IdesiaScene, SkyState, Weather } from "./scene";
import FlyIntro from "./FlyIntro";
import { StatCard, Spoken, TitleCard, Finale, type Stat } from "./TourFx";
import {
  HOUSES, AMENITIES, MODELS, CAT, FINANCE, BUYS, GATE, PORTFOLIO, SOURCES, FACTS, ASK, VOICES, DUES_MONTH,
  stats, briefing, t, type Lang, type T, type Lens, type House,
} from "@/lib/idesia";

import { MODULES, ROLE_NOTE, type Role, type Mod, type Tone } from "@/lib/idesiaModules";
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
  { k: "guard", icon: "🛡️", name: t("Guard", "警備員"), sub: t("Gate, rounds, parcels", "門・巡回・荷物") },
  { k: "hq", icon: "🏢", name: t("Hankyu Hanshin HQ", "阪急阪神 本社"), sub: t("Monthly report in Japanese", "日本語の月次報告") },
];

type MTab = "home" | "village" | Role | "about";
const M_TABS: { k: MTab; icon: string; name: T }[] = [
  { k: "home", icon: "🏠", name: t("Home", "ホーム") },
  { k: "village", icon: "🏘️", name: t("3D village", "3D") },
  { k: "resident", icon: "🏡", name: t("Resident", "住民") },
  { k: "board", icon: "⭐", name: t("Board", "理事会") },
  { k: "manager", icon: "🧰", name: t("Manager", "管理担当") },
  { k: "guard", icon: "🛡️", name: t("Guard", "警備") },
  { k: "hq", icon: "🏢", name: t("HQ", "本社") },
  { k: "about", icon: "ℹ️", name: t("About", "概要") },
];

const LATE_I = Math.max(0, HOUSES.findIndex((h) => h.ticket && h.ticket.ageH > h.ticket.slaH));
const LH = HOUSES[LATE_I];
const TS = stats();
/** Seconds per narration clip (public/idesia/vo/manifest.json). */
const VO_SECS: Record<string, number> = { intro: 7.15, "1": 16.49, "2": 12.14, "3": 11.78, "4": 13.42, "5": 11.52, "6": 12.43, "7": 11.18, "8": 16.61, finale: 5.59 };
const FINALE_KPIS: Stat[] = [
  { n: TS.happyScore, u: "/100", l: t("resident happiness", "住民満足度") },
  { n: Math.round(TS.collect * 100), u: "%", l: t("dues paid on time", "管理費の期限内支払率") },
  { n: 4.2, dec: 1, u: t(" h", "時間"), l: t("average time to fix", "平均対応時間") },
  { n: HOUSES.length, l: t("homes, one live map", "戸を1つのライブマップで") },
];
const STEPS: TourStep[] = [
  { lens: "models", sky: "day", cam: [[8, 38, 86], [6, 2, -6]], stat: { n: HOUSES.length, l: t("homes on one live map", "戸の住宅を1つのライブマップで") }, title: t("Welcome to Idesia", "Idesiaへようこそ"),
    text: t("This is Idesia Dasmariñas, the 37-hectare Cavite township by P.A. Properties and Hankyu Hanshin. Every home, street and amenity is here, managed by Anabuki with Property Mgt AI.", "こちらはP.A. Propertiesと阪急阪神不動産によるカビテ州の37ヘクタールの街、Idesia Dasmariñasです。すべての住宅・道路・施設を、穴吹がProperty Mgt AIで管理します。") },
  { lens: "occupancy", sky: "night", cam: [[-18, 20, 34], [-28, 0, -14]], stat: { n: 24, u: "/7", l: t("live: Manila time, Cavite weather, patrols", "ライブ:マニラ時刻・カビテの天気・巡回") }, title: t("A living village", "生きている街"),
    text: t("The model is live. It follows the time in Manila and the weather in Cavite: lights come on at dusk, and the guard patrol and garbage truck move along their real routes.", "このモデルはライブです。マニラの時刻とカビテの天気に連動し、夕方には明かりが灯り、警備の巡回車やゴミ収集車が実際のルートを走ります。") },
  { lens: "requests", sky: "day", pick: LATE_I, cam: [[LH.x + 30, 42, LH.z + 56], [LH.x, 0, LH.z]], stat: { n: 4.2, dec: 1, u: t(" h", "時間"), l: t("average time to fix", "平均対応時間") }, title: t("Every request on the map", "すべての依頼を地図に"),
    text: t("Residents report a problem with one photo. AI sorts it and sends the right person. Orange is in progress; red pulsing means past its deadline, so nothing is forgotten.", "住民は写真1枚で不具合を報告。AIが分類し、適切な担当者を手配します。オレンジは対応中、赤の点滅は期限超過。何ひとつ見落としません。") },
  { lens: "happiness", sky: "day", cam: [[0, 72, 58], [0, 0, -4]], stat: { n: TS.happyScore, u: "/100", l: t("resident happiness, every week", "毎週の住民満足度") }, title: t("Happier residents, measured", "住民の満足度を見える化"),
    text: t("Each week residents answer one tap: how is life in Idesia? Unhappy homes pulse, and a person calls them the same day. That is our real goal: happier residents.", "毎週、住民はワンタップで回答します。点滅は不満のサイン。当日中に担当者が電話します。私たちの本当の目標は、住民の笑顔です。") },
  { lens: "dues", sky: "sunset", cam: [[-14, 22, 50], [-28, 0, 14]], stat: { n: Math.round(TS.collect * 100), u: "%", l: t("dues paid on time", "管理費の期限内支払率") }, title: t("Dues without the awkwardness", "気まずさのない管理費回収"),
    text: t("Dues are paid by GCash, Maya or card. Late homes get polite reminders and payment plans first, and the board sees every peso and every receipt.", "管理費はGCash・Maya・カードで。滞納世帯にはまず丁寧なリマインドと分割払いを提案。理事会はすべてのお金と領収書を確認できます。") },
  { lens: "requests", sky: "typhoon", cam: [[-24, 24, 54], [-33, 0, 16]], stat: { n: 23, l: t("elderly and PWD homes called first", "高齢者・障がい者世帯へ優先連絡") }, title: t("Ready for typhoons", "台風への備え"),
    text: t("When PAGASA raises a signal, typhoon mode starts: drains in the low part of Phase 2 are watched, elderly residents are called first, and everyone gets updates by SMS.", "PAGASAが警報を出すと台風モードが起動。第2期の低地の側溝を監視し、高齢者へ優先連絡、全住民へSMSで情報を届けます。") },
  { lens: "occupancy", sky: "sunset", cam: [[40, 14, 34], [26, 0, 8]], stat: { n: 0, u: t(" min", "分"), l: t("waiting at the gate with QR passes", "QRパスで門での待ち時間") }, title: t("Community life", "コミュニティの暮らし"),
    text: t("The clubhouse, pools and courts are booked by QR. Guests get QR passes, so nobody waits at the gate, and events bring neighbours together.", "クラブハウス・プール・コートはQRで予約。来客にもQRパスを発行し門で待たせません。イベントでご近所がつながります。") },
  { lens: "happiness", sky: "live", cam: [[70, 48, 92], [6, 0, -6]], stat: { n: 2, l: t("languages, one set of live numbers", "言語、同じライブ数値") }, title: t("Anabuki × Property Mgt AI", "穴吹 × Property Mgt AI"),
    text: t("Japanese-standard care on site, AI behind the scenes, and the same live numbers for the HOA, for Anabuki and for Hankyu Hanshin in Osaka, in English or Japanese. Happier residents, every day.", "現場には日本品質のケア、裏方にはAI。管理組合・穴吹・大阪の阪急阪神が同じライブ数値を英語でも日本語でも。毎日、住民にもっと笑顔を。") },
];

export default function IdesiaDemo({ googleKey, phone, forceMobile }: { googleKey?: string; phone?: boolean; forceMobile?: boolean }) {
  const [lang, setLang] = useState<Lang>("en");
  const [role, setRole] = useState<Role>("manager");
  const [toast, setToast] = useState("");
  // Desktop / Mobile switch (beside the language switch). Phones open in Mobile; ?layout=desktop|mobile or /idesia/mobile force one.
  const [mobile, setMobile] = useState(!!(forceMobile || phone));
  const [tab, setTab] = useState<MTab>("home");
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const l = q.get("lang") ?? localStorage.getItem("idesia-lang");
      if (l === "ja" || l === "en") setLang(l);
      const r = q.get("view");
      if (r && ROLES.some((x) => x.k === r)) { setRole(r as Role); setTab(r as Role); }
      const tb = q.get("tab");
      if (tb && (tb === "home" || tb === "village" || tb === "about")) setTab(tb);
      const lay = q.get("layout");
      if (lay === "mobile" || lay === "desktop") setMobile(lay === "mobile");
      else if (!forceMobile && !phone && window.matchMedia("(max-width: 640px)").matches) setMobile(true);
    } catch { /* storage blocked: keep English */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pickLayout = (m: boolean) => {
    setMobile(m);
    try { const u = new URL(window.location.href); u.searchParams.set("layout", m ? "mobile" : "desktop"); window.history.replaceState(null, "", u.toString()); } catch { /* ignore */ }
    window.scrollTo(0, 0);
  };
  const openTab = (k: MTab) => { setTab(k); if (k !== "home" && k !== "village" && k !== "about") setRole(k); window.scrollTo(0, 0); };
  const tabBar = useRef<HTMLDivElement>(null);
  useEffect(() => { tabBar.current?.querySelector<HTMLElement>("button.on")?.scrollIntoView({ inline: "center", block: "nearest" }); }, [tab, mobile]);
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("idesia-lang", lang); } catch { /* ignore */ }
  }, [lang]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(""), 3800); return () => clearTimeout(id); }, [toast]);
  const L = (x: T) => x[lang];
  const s = useMemo(() => stats(), []);
  // ---- Presenter mode: title card (+ Google 3D flyover) → 8 narrated chapters → sakura finale ----
  const [step, setStep] = useState<number | null>(null);
  const [phase, setPhase] = useState<"off" | "intro" | "steps" | "finale">("off");
  const [titleOut, setTitleOut] = useState(false);
  const [voice, setVoice] = useState(true);
  const [said, setSaid] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Narration: pre-recorded female English voice-over (public/idesia/vo, made by scripts/idesia-vo.py).
  // One <audio> element is reused so the first tap unlocks playback on phones. Captions follow the page language.
  const audio = useRef<HTMLAudioElement | null>(null);
  const hush = () => { const a = audio.current; if (a) { a.onended = null; a.ontimeupdate = null; a.onerror = null; a.pause(); } try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } };
  const play = (id: string, onEnd?: () => void, onTime?: (k: number) => void) => {
    if (!voice) return false;
    try {
      const a = audio.current ?? (audio.current = new Audio());
      hush();
      a.src = `/idesia/vo/${id}.mp3`; a.preload = "auto";
      if (onEnd) { a.onended = onEnd; a.onerror = onEnd; }
      if (onTime) a.ontimeupdate = () => { if (a.duration) onTime(a.currentTime / a.duration); };
      const p = a.play(); if (p) p.catch(() => onEnd?.());
      return true;
    } catch { return false; }
  };
  useEffect(() => () => hush(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const stop = () => { if (timer.current) clearTimeout(timer.current); hush(); setStep(null); setPhase("off"); document.body.style.overflow = ""; };
  const start = () => {
    if (timer.current) clearTimeout(timer.current); hush();
    setPhase("intro"); setTitleOut(false); setStep(0); document.body.style.overflow = "hidden"; setTab("village");
    play("intro");
    // Title card for 3.2 s; then the Google flyover (if any) carries on underneath, else chapter 1 starts.
    timer.current = setTimeout(() => { setTitleOut(true); if (!googleKey) setPhase("steps"); }, 3200);
  };
  const go = (n: number | null) => {
    if (timer.current) clearTimeout(timer.current); hush();
    if (n == null) return stop();
    if (n >= STEPS.length) { setPhase("finale"); play("finale"); return; }
    setStep(Math.max(0, n)); setPhase("steps");
  };
  useEffect(() => {
    if (step == null || phase !== "steps") return;
    let done = false; setSaid(0);
    const ms = (VO_SECS[String(step + 1)] ?? 12) * 1000;
    const next = () => { if (done) return; done = true; setSaid(1); timer.current = setTimeout(() => go(step + 1), 1300); };
    // Safety net in case the audio stalls; normally the clip's end moves the tour on.
    const fallback = setTimeout(next, ms + (voice ? 4000 : 0));
    let heard = false; const t0 = performance.now();
    const pace = setInterval(() => { if (!heard) setSaid(Math.min(1, (performance.now() - t0) / ms)); }, 120);
    const on = play(String(step + 1), () => { clearTimeout(fallback); next(); }, (k) => { heard = true; setSaid(k); });
    if (!on) { clearTimeout(fallback); timer.current = setTimeout(next, ms); }
    return () => { done = true; clearTimeout(fallback); clearInterval(pace); hush(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, phase, voice]);
  useEffect(() => {
    if (phase === "off") return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") stop(); if (phase === "steps" && step != null) { if (e.key === "ArrowRight") go(step + 1); if (e.key === "ArrowLeft") go(step - 1); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, phase]);
  // Floating "watch the tour" button once the hero button scrolls away.
  const heroCta = useRef<HTMLButtonElement>(null);
  const [fab, setFab] = useState(false);
  useEffect(() => {
    if (!heroCta.current) return;
    const io = new IntersectionObserver(([e]) => setFab(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(heroCta.current); return () => io.disconnect();
  }, [mobile, tab]);
  const liveWx = useLiveWx();
  // "Watch in the other language" restarts the tour once the new language has rendered.
  const restartIn = useRef(false);
  useEffect(() => { if (restartIn.current) { restartIn.current = false; start(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [lang]);

  const header = (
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
        <div className="idz-lang idz-lay" role="group" aria-label={L(t("Layout", "表示"))}>
          <button type="button" className={!mobile ? "on" : ""} aria-pressed={!mobile} onClick={() => pickLayout(false)}><span aria-hidden="true">🖥️</span> {L(t("Desktop", "デスクトップ"))}</button>
          <button type="button" className={mobile ? "on" : ""} aria-pressed={mobile} onClick={() => pickLayout(true)}><span aria-hidden="true">📱</span> {L(t("Mobile", "モバイル"))}</button>
        </div>
      </div>
    </header>
  );
  const hero = (
    <section className="idz-hero">
      <div className="idz-hero-in">
        <span className="idz-pill">🌸 {L(t("P.A. Properties × Hankyu Hanshin Properties", "P.A. Properties × 阪急阪神不動産"))}</span>
        <h1>Idesia Dasmariñas<small> · {L(t("San Agustin, Dasmariñas, Cavite", "カビテ州ダスマリニャス市サン・アグスティン"))}</small></h1>
        <p>{L(t("Happier residents in every Idesia home. Anabuki's Japanese-standard community care, with AI that answers residents in seconds, fixes problems before they grow, and shows every peso to the HOA.",
          "すべてのIdesiaの住まいに、もっと笑顔を。穴吹の日本品質のコミュニティ管理に、住民へ数秒で応えるAI、問題が大きくなる前の対応、そして管理組合へのお金の完全な見える化を。"))}</p>
        <button type="button" ref={heroCta} className="idz-cta" onClick={start}>
          <span className="idz-cta-play" aria-hidden="true">▶</span>
          <span><b>{L(t("Watch the 90-second tour", "90秒ツアーを見る"))}</b><small>{L(t(googleKey ? "English voice-over · Japanese captions · real 3D flyover" : "English voice-over · Japanese captions · live 3D", googleKey ? "英語ナレーション・日本語字幕・実景3D空撮" : "英語ナレーション・日本語字幕・ライブ3D"))}</small></span>
        </button>
        <div className="idz-kpis">
          <Kpi v={`${s.happyScore}`} u="/100" l={L(t("resident happiness", "住民満足度"))} />
          <Kpi v={pct(s.collect)} l={L(t("dues paid on time", "管理費の期限内支払率"))} />
          <Kpi v={`${s.open}`} l={L(t(`open requests · ${s.late} late`, `対応中の依頼・期限超過${s.late}件`))} />
          <Kpi v="4.2" u={L(t(" h", "時間"))} l={L(t("average time to fix", "平均対応時間"))} />
        </div>
      </div>
      <div className="idz-note">{L(t("Concept demo prepared for Anabuki and Hankyu Hanshin. Sample data, not an official product.", "穴吹・阪急阪神さま向けのコンセプトデモです。サンプルデータであり、公式の製品ではありません。"))}</div>
    </section>
  );
  const roleNav = (cur: Role, pick: (r: Role) => void) => (
    <nav className="idz-roles" aria-label={L(t("View as", "表示する立場"))}>
      {ROLES.map((r) => (
        <button key={r.k} type="button" className={cur === r.k ? "on" : ""} aria-pressed={cur === r.k} onClick={() => pick(r.k)}>
          <span aria-hidden="true">{r.icon}</span><span><b>{L(r.name)}</b><small>{L(r.sub)}</small></span>
        </button>))}
    </nav>
  );
  const twin = (
    <Twin lang={lang} onToast={setToast} tour={phase !== "off" && step != null ? STEPS[step] : null} googleKey={googleKey}>
      {phase !== "off" && <div className="idz-bars" aria-hidden="true" />}
      {phase === "intro" && googleKey && <FlyIntro googleKey={googleKey} lang={lang} hour={manilaHour()} weather={liveWx?.weather ?? "clear"} onDone={() => setPhase((p) => (p === "intro" ? "steps" : p))} />}
      {phase === "intro" && <TitleCard lang={lang} out={titleOut} />}
      {phase === "intro" && <button type="button" className="idz-tour-x" onClick={stop} aria-label={L(t("Stop", "終了"))}>✕</button>}
      {phase === "steps" && step != null && <>
        <div className="idz-chapter" key={"c" + step + lang}><span>{L(t("Chapter", "チャプター"))} {step + 1}/{STEPS.length}</span><b>{L(STEPS[step].title)}</b></div>
        <StatCard s={STEPS[step].stat} lang={lang} k={step + lang} />
        <div className="idz-cap" role="region" aria-live="polite">
          <div className="idz-cap-top"><b>{step + 1}/{STEPS.length} · {L(STEPS[step].title)}</b>
            <span className="idz-cap-btns">
              <button type="button" onClick={() => setVoice((v) => !v)} aria-label={L(t("Voice-over on or off", "ナレーションのオン・オフ"))}>{voice ? "🔊" : "🔇"}</button>
              <button type="button" onClick={() => go(step - 1)} disabled={step === 0} aria-label={L(t("Back", "戻る"))}>◀</button>
              <button type="button" onClick={() => go(step + 1)} aria-label={L(t("Next", "次へ"))}>▶</button>
              <button type="button" onClick={stop} aria-label={L(t("Stop", "終了"))}>✕</button>
            </span></div>
          {lang === "ja" ? <><p className="idz-sub-ja">{STEPS[step].text.ja}</p><Spoken text={STEPS[step].text.en} upto={said * STEPS[step].text.en.length} small /></>
            : <><Spoken text={STEPS[step].text.en} upto={said * STEPS[step].text.en.length} /><p className="idz-sub-ja small">{STEPS[step].text.ja}</p></>}
          <div className="idz-dots">{STEPS.map((_, i) => <i key={i} className={i === step ? "on" : i < step ? "done" : ""} />)}</div>
        </div></>}
      {phase === "finale" && <Finale lang={lang} kpis={FINALE_KPIS} onReplay={start} onExplore={stop} onOtherLang={() => { restartIn.current = true; setLang(lang === "en" ? "ja" : "en"); }} />}
    </Twin>
  );
  const panel = (r: Role) => <>
    {r === "resident" && <Resident lang={lang} onToast={setToast} />}
    {r === "board" && <Board lang={lang} onToast={setToast} />}
    {r === "manager" && <Manager lang={lang} onToast={setToast} />}
    {r === "hq" && <Hq lang={lang} />}
    <Modules role={r} lang={lang} onToast={setToast} />
  </>;
  const sources = (
    <section className="card idz-src">
      <h3>{L(t("Sources and assumptions", "出典と前提"))}</h3>
      <ul className="idz-facts">{Object.values(FACTS).map((f) => <li key={f.en}>{L(f)}</li>)}</ul>
      <p className="hint">{L(t(`The 3D village shows ${HOUSES.length} sample homes on a simplified street plan, not the real subdivision. Every household, name, request, peso figure, score and bid is illustrative. Public facts above come from:`,
        `3Dの街並みは簡略化した区画にサンプル住宅${HOUSES.length}戸を配置したもので、実際の区画図ではありません。世帯・氏名・依頼・金額・スコア・入札はすべて例示です。上記の公開情報の出典:`))}</p>
      <ul className="idz-links">{SOURCES.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.label}</a></li>)}</ul>
      <p className="hint">{L(t("Concept demo prepared for Anabuki and Hankyu Hanshin. Sample data, not an official product. Anabuki, Idesia and Hankyu Hanshin names belong to their owners.", "穴吹・阪急阪神さま向けのコンセプトデモです。サンプルデータであり、公式の製品ではありません。穴吹・Idesia・阪急阪神の名称は各社に帰属します。"))}</p>
    </section>
  );
  const toastEl = toast && <div className="idz-toast" role="status">{toast}</div>;

  if (mobile) {
    const roleTab = tab !== "home" && tab !== "village" && tab !== "about" ? tab : null;
    return (
      <div className={"idz idz-m" + (phone ? " on-phone" : "")} lang={lang}>
        <div className="idz-mbar">
          {header}
          <div className="idz-tabs" role="tablist" aria-label={L(t("Sections", "セクション"))} ref={tabBar}>
            {M_TABS.map((x) => (
              <button key={x.k} type="button" role="tab" aria-selected={tab === x.k} className={tab === x.k ? "on" : ""} onClick={() => openTab(x.k)}>
                <span aria-hidden="true">{x.icon}</span>{L(x.name)}
              </button>))}
          </div>
        </div>
        {tab === "home" && <>
          {hero}
          <section className="card idz-m-pick">
            <h3>{L(t("Try it as…", "立場を選んでお試しください"))}</h3>
            {roleNav(role, (r) => openTab(r))}
            <button type="button" className="btn" onClick={() => openTab("village")}>🏘️ {L(t("Open the live 3D village", "ライブ3Dビレッジを開く"))}</button>
          </section>
          <Briefing lang={lang} />
        </>}
        {tab === "village" && twin}
        {roleTab && panel(roleTab)}
        {tab === "about" && sources}
        {toastEl}
      </div>
    );
  }

  return (
    <div className="idz" lang={lang}>
      {header}
      {hero}
      {roleNav(role, setRole)}
      {twin}
      {fab && phase === "off" && <button type="button" className="idz-fab" onClick={start}><span className="idz-cta-play" aria-hidden="true">▶</span>{L(t("90-second tour", "90秒ツアー"))}</button>}
      <Briefing lang={lang} />
      {panel(role)}
      {sources}
      {toastEl}
    </div>
  );
}

function Kpi({ v, u, l }: { v: string; u?: string; l: string }) {
  return <div className="idz-kpi"><b className="num">{v}{u && <small>{u}</small>}</b><span>{l}</span></div>;
}

// ---------- 3D village ----------
// ---------- Live sky: Manila time + Dasmariñas weather (Open-Meteo, free, no key), with a demo switch ----------
type SkyMode = "live" | "day" | "sunset" | "night" | "rain" | "typhoon" | "lapse";
const SKY_MODES: { k: SkyMode; icon: string; name: T }[] = [
  { k: "live", icon: "🔴", name: t("Live", "ライブ") }, { k: "day", icon: "☀️", name: t("Day", "昼") }, { k: "sunset", icon: "🌇", name: t("Sunset", "夕方") },
  { k: "night", icon: "🌙", name: t("Night", "夜") }, { k: "rain", icon: "🌧️", name: t("Rain", "雨") }, { k: "typhoon", icon: "🌀", name: t("Typhoon", "台風") },
  { k: "lapse", icon: "⏩", name: t("24 h in 30 s", "24時間を30秒で") },
];
export type LiveWx = { weather: Weather; temp: number; code: number; wind: number } | null;
export function manilaHour(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  return Number(p.find((x) => x.type === "hour")?.value ?? 12) + Number(p.find((x) => x.type === "minute")?.value ?? 0) / 60;
}
const wxOf = (code: number): Weather => (code >= 95 ? "storm" : (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ? "rain" : code >= 2 ? "cloudy" : "clear");
const WX_NAME: Record<Weather, T> = { clear: t("Clear", "晴れ"), cloudy: t("Cloudy", "くもり"), rain: t("Rain", "雨"), storm: t("Thunderstorm", "雷雨") };
const fmtHour = (h: number, lang: Lang) => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return lang === "ja" ? `${hh}:${String(mm).padStart(2, "0")}` : `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`; };
export function useLiveWx() {
  const [wx, setWx] = useState<LiveWx>(null);
  useEffect(() => {
    let alive = true;
    const get = () => fetch("https://api.open-meteo.com/v1/forecast?latitude=14.33&longitude=120.94&current=temperature_2m,weather_code,wind_speed_10m&timezone=Asia%2FManila")
      .then((r) => r.json()).then((j) => { if (!alive || !j?.current) return; const c = j.current; setWx({ weather: wxOf(Number(c.weather_code)), temp: Number(c.temperature_2m), code: Number(c.weather_code), wind: Number(c.wind_speed_10m) }); })
      .catch(() => { /* offline: live mode still follows the clock */ });
    get(); const id = setInterval(get, 10 * 60 * 1000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  return wx;
}

export type TourStep = { lens: Lens; sky: SkyMode; cam: [[number, number, number], [number, number, number]]; pick?: number | null; text: T; title: T; stat: Stat };
let flownOnce = false; // the photoreal opening plays once per page visit, even if the 3D tab is reopened
function Twin({ lang, onToast, tour, googleKey, children }: { lang: Lang; onToast: (s: string) => void; tour?: TourStep | null; googleKey?: string; children?: React.ReactNode }) {
  const L = (x: T) => x[lang];
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<IdesiaScene | null>(null);
  const [lens, setLens] = useState<Lens>("requests");
  const [sel, setSel] = useState<number | null>(null);
  const [am, setAm] = useState<string | null>(null);
  const [view, setView] = useState<"3d" | "2d" | null>(null);
  const [dark, setDark] = useState(false);
  const lx = LENSES[lens];
  const wx = useLiveWx();
  const [skyMode, setSkyMode] = useState<SkyMode>("live");
  const [clock, setClock] = useState(() => manilaHour());
  const lapseStart = useRef(0);
  useEffect(() => {
    if (skyMode === "lapse") { lapseStart.current = performance.now(); let raf = 0; const step = () => { setClock((6 + ((performance.now() - lapseStart.current) / 30000) * 24) % 24); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); const stop = setTimeout(() => setSkyMode("live"), 30000); return () => { cancelAnimationFrame(raf); clearTimeout(stop); }; }
    setClock(manilaHour()); const id = setInterval(() => setClock(manilaHour()), 30000); return () => clearInterval(id);
  }, [skyMode]);
  const skyState: SkyState = skyMode === "live" ? { hour: clock, weather: wx?.weather ?? "clear" } : skyMode === "day" ? { hour: 10.5, weather: "clear" } : skyMode === "sunset" ? { hour: 17.9, weather: "clear" }
    : skyMode === "night" ? { hour: 21, weather: "clear" } : skyMode === "rain" ? { hour: 15, weather: "rain" } : skyMode === "typhoon" ? { hour: 16, weather: "storm" } : { hour: clock, weather: "clear" };
  const skyRef = useRef(skyState); skyRef.current = skyState;
  const tourRef = useRef(tour); tourRef.current = tour;
  // Photoreal opening: plays once when the village first scrolls into view (Google key only), and on "Fly in".
  const [flying, setFlying] = useState(false);
  const flown = useRef(flownOnce);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!googleKey || view !== "3d" || flown.current || !wrap.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !flown.current && !tour) { flown.current = flownOnce = true; setFlying(true); io.disconnect(); } }, { threshold: 0.55 });
    io.observe(wrap.current); return () => io.disconnect();
  }, [googleKey, view, tour]);
  useEffect(() => { if (tour) setFlying(false); }, [tour]);
  // Presenter mode drives the lens, sky, camera and selection.
  useEffect(() => {
    if (!tour) { sceneRef.current?.setAutoRotate(false); return; }
    setLens(tour.lens); setSkyMode(tour.sky); setSel(tour.pick ?? null); setAm(null);
    sceneRef.current?.setAutoRotate(false);
    const s2 = sceneRef.current; if (!s2) return;
    const a1 = setTimeout(() => s2.flyTo(tour.cam[0], tour.cam[1], 3), 60);
    const a2 = setTimeout(() => s2.setAutoRotate(true), 3400); // slow cinematic orbit once the camera lands
    return () => { clearTimeout(a1); clearTimeout(a2); };
  }, [tour]);
  useEffect(() => { if (tour && view !== "3d") setView("3d"); }, [tour, view]);
  useEffect(() => { sceneRef.current?.setSky(skyState); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [skyState.hour, skyState.weather]);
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
        paint(); sceneRef.current.setSky(skyRef.current);
        const tr = tourRef.current, sc = sceneRef.current; // tour started before the 3D loaded (Mobile layout): land on its camera
        if (tr) setTimeout(() => sc.flyTo(tr.cam[0], tr.cam[1], 3), 60);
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
    <section className={"card idz-twin" + (tour ? " present" : "")}>
      <div className="idz-row">
        <div><h3>{L(t("Live 3D village", "ライブ3Dビレッジ"))}</h3><div className="hint">{L(t("Pick a lens, then tap any home or amenity. Drag to turn, pinch or scroll to zoom.", "表示を選び、住宅や施設をタップ。ドラッグで回転、ピンチ・スクロールで拡大。"))}</div></div>
        <div className="idz-row" style={{ gap: 6 }}>
          <button type="button" className={"chip" + (view === "3d" ? " on" : "")} onClick={() => setView("3d")}>3D</button>
          <button type="button" className={"chip" + (view === "2d" ? " on" : "")} onClick={() => setView("2d")}>{L(t("Map", "地図"))}</button>
          {view === "3d" && <button type="button" className="chip" onClick={() => sceneRef.current?.reset()}>↺ {L(t("Reset", "リセット"))}</button>}
          {view === "3d" && googleKey && !tour && <button type="button" className="chip" onClick={() => { flown.current = flownOnce = true; setFlying(true); }}>🛰️ {L(t("Fly in from Manila Bay", "マニラ湾から空撮"))}</button>}
        </div>
      </div>
      <div className="idz-lenses" role="tablist">{LENS_ORDER.map((k) => (
        <button key={k} type="button" role="tab" aria-selected={lens === k} className={"chip" + (lens === k ? " on" : "")} onClick={() => setLens(k)}>{LENSES[k].icon} {L(LENSES[k].name)}</button>))}
      </div>
      <div className="hint" style={{ margin: "6px 0 8px" }}>{L(lx.hint)}</div>
      <div className="idz-stage">
        {view === "3d" ? <div className="idz-canvas-wrap" ref={wrap}><div ref={host} className="idz-canvas" aria-label={L(t("3D model of Idesia Dasmariñas", "Idesia Dasmariñasの3Dモデル"))} />
          <div className="idz-skybadge">{skyMode === "live" ? <><i className="idz-live" />{L(t("LIVE", "ライブ"))} · {fmtHour(clock, lang)} {L(t("Manila", "マニラ"))}{wx ? ` · ${Math.round(wx.temp)}°C · ${L(WX_NAME[wx.weather])}` : ""}</>
            : <>{SKY_MODES.find((m) => m.k === skyMode)!.icon} {L(t("Demo sky", "デモ表示"))} · {fmtHour(skyState.hour, lang)}{skyMode === "typhoon" ? ` · ${L(t("Typhoon mode on", "台風モード作動中"))}` : ""}</>}</div>
          {skyMode === "typhoon" && <div className="idz-typhoon">🌀 {L(t("Signal No. 2: gates on generator, Phase 2 drains watched, 23 elderly and PWD homes called, residents updated by SMS in English and Filipino.", "警報レベル2:門は発電機稼働、第2期の側溝を監視、高齢者・障がい者23世帯へ連絡済み、住民へ英語・フィリピン語でSMS配信。"))}</div>}
          {flying && googleKey && <FlyIntro googleKey={googleKey} lang={lang} hour={skyState.hour} weather={skyState.weather} onDone={() => { setFlying(false); sceneRef.current?.reset(); }} />}
          <div className="idz-skybar" role="group" aria-label={L(t("Sky", "空模様"))}>{SKY_MODES.map((m) => (
            <button key={m.k} type="button" className={skyMode === m.k ? "on" : ""} aria-pressed={skyMode === m.k} onClick={() => setSkyMode(m.k)} title={L(m.name)}><span aria-hidden="true">{m.icon}</span><span className="idz-sky-l">{L(m.name)}</span></button>))}
          </div></div>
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
      {children}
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

// ---------- All modules (Skyland's full app, re-told for a village) ----------
const TONE: Record<Tone, string> = { ok: "t-ok", warn: "t-warn", bad: "t-bad", acc: "t-acc", mut: "t-mut" };
function Modules({ role, lang, onToast }: { role: Role; lang: Lang; onToast: (s: string) => void }) {
  const L = (x: T) => x[lang];
  const list = MODULES.filter((m) => m.roles.includes(role));
  const [open, setOpen] = useState<Mod | null>(null);
  useEffect(() => { setOpen(null); }, [role]);
  return (
    <section className="card">
      <div className="idz-row"><div><h3>{L(t("Everything in the app", "アプリのすべての機能"))} <span className="tag t-acc">{list.length}</span></h3>
        <div className="hint">{L(ROLE_NOTE[role])} {L(t("Tap any module to try it.", "各機能をタップしてお試しください。"))}</div></div></div>
      <div className="idz-mods">{list.map((m) => (
        <button key={m.id} type="button" className="idz-mod" onClick={() => setOpen(m)}>
          <span className="idz-mod-i" aria-hidden="true">{m.icon}</span><span><b>{L(m.name)}</b><small>{L(m.desc)}</small></span>
        </button>))}
      </div>
      {open && <Sheet m={open} lang={lang} onToast={onToast} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Sheet({ m, lang, onToast, onClose }: { m: Mod; lang: Lang; onToast: (s: string) => void; onClose: () => void }) {
  const L = (x: T) => x[lang];
  const [pick, setPick] = useState(0);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); document.body.style.overflow = "hidden"; return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; }; }, [onClose]);
  return (
    <div className="idz-scrim" onClick={onClose}>
      <div className="idz-sheet" role="dialog" aria-modal="true" aria-label={L(m.name)} onClick={(e) => e.stopPropagation()}>
        <div className="idz-row"><h3><span aria-hidden="true">{m.icon}</span> {L(m.name)}</h3><button type="button" className="idz-x" onClick={onClose} aria-label={L(t("Close", "閉じる"))}>×</button></div>
        <div className="hint">{L(m.desc)}</div>
        {m.kpis && <div className="idz-minis" style={{ gridTemplateColumns: `repeat(${Math.min(3, m.kpis.length)}, minmax(0,1fr))` }}>{m.kpis.map(([v, k]) => <div key={k.en} className="idz-mini"><b className="num">{v}</b><span>{L(k)}</span></div>)}</div>}
        {m.form && <div className="idz-form">
          <label>{L(m.form.label)}</label>
          <div className="idz-opts">{m.form.options.map((o, i) => <button key={o.en} type="button" className={"chip" + (pick === i ? " on" : "")} onClick={() => setPick(i)}>{L(o)}</button>)}</div>
          <button type="button" className="btn pri" onClick={() => onToast(L(m.form!.toast))}>{L(m.form.button)}</button>
        </div>}
        {m.rows && <>{m.rowsTitle && <h4 className="idz-h4">{L(m.rowsTitle)}</h4>}
          <ul className="idz-rows">{m.rows.map((r) => <li key={r.title.en}><span style={{ minWidth: 0 }}><b>{L(r.title)}</b>{r.sub && <small>{L(r.sub)}</small>}</span>
            <span className="idz-rr">{r.right && <b className="num">{r.right}</b>}{r.tag && <span className={"tag " + TONE[r.tag[1]]}>{L(r.tag[0])}</span>}</span></li>)}</ul></>}
        {m.actions && <div className="idz-acts">{m.actions.map((a) => <button key={a.label.en} type="button" className={"btn" + (a.pri ? " pri" : "")} onClick={() => onToast(L(a.toast))}>{L(a.label)}</button>)}</div>}
        {m.note && <p className="hint" style={{ marginTop: 10 }}>{L(m.note)}</p>}
        <p className="hint" style={{ marginTop: 10, fontSize: 11 }}>{L(t("Sample data for this concept demo. Nothing is saved.", "コンセプトデモ用のサンプルデータです。保存はされません。"))}</p>
      </div>
    </div>
  );
}
