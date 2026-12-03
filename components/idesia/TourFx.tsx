"use client";
// Presenter-mode visuals for the /idesia 90-second tour: opening title card, big
// count-up stat per chapter, narrated-word highlight, and the sakura finale.
import { useEffect, useMemo, useState } from "react";
import { t, type Lang, type T } from "@/lib/idesia";

export type Stat = { n: number; dec?: number; pre?: string; u?: T | string; l: T };

/** Counts from 0 to n over ~1.1 s (instant when reduced motion is on). */
export function useCount(n: number, key: unknown, dec = 0) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(n); return; }
    let raf = 0; const t0 = performance.now();
    const f = (now: number) => { const k = Math.min(1, (now - t0) / 1100); setV(n * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [n, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return dec ? v.toFixed(dec) : Math.round(v).toLocaleString("en-PH");
}

export function StatCard({ s, lang, k }: { s: Stat; lang: Lang; k: unknown }) {
  const v = useCount(s.n, k, s.dec);
  const u = typeof s.u === "string" ? s.u : s.u?.[lang];
  return <div className="idz-stat" key={String(k)} aria-hidden="true"><b className="num">{s.pre}{v}{u && <small>{u}</small>}</b><span>{s.l[lang]}</span></div>;
}

/** Caption text with the words already spoken lit up (karaoke style). */
export function Spoken({ text, upto, small }: { text: string; upto: number; small?: boolean }) {
  const cut = Math.max(0, Math.min(text.length, Math.round(upto)));
  return <p className={"idz-spoken" + (small ? " small" : "")}><span className="said">{text.slice(0, cut)}</span><span>{text.slice(cut)}</span></p>;
}

export function TitleCard({ lang, out }: { lang: Lang; out: boolean }) {
  const L = (x: T) => x[lang];
  return (
    <div className={"idz-title" + (out ? " out" : "")} aria-live="polite">
      <div className="idz-title-in">
        <span className="idz-title-k">{L(t("Anabuki × Property Mgt AI present", "穴吹 × Property Mgt AI がお届けします"))}</span>
        <h2>Idesia Dasmariñas</h2>
        <span className="idz-title-s">{L(t("A happier village, managed live", "ライブで管理する、笑顔あふれる街"))}</span>
        <i className="idz-title-line" />
        <span className="idz-title-m">{L(t("90-second tour · English voice-over · Japanese captions", "90秒ツアー・英語ナレーション・日本語字幕"))}</span>
      </div>
    </div>
  );
}

const PETALS = 26;
export function Finale({ lang, kpis, onReplay, onExplore, onOtherLang }: { lang: Lang; kpis: Stat[]; onReplay: () => void; onExplore: () => void; onOtherLang: () => void }) {
  const L = (x: T) => x[lang];
  const petals = useMemo(() => Array.from({ length: PETALS }, (_, i) => ({ left: (i * 37) % 100, delay: (i * 0.37) % 6, dur: 6 + ((i * 13) % 7), size: 10 + ((i * 7) % 12), drift: ((i % 5) - 2) * 30 })), []);
  return (
    <div className="idz-finale" role="dialog" aria-label={L(t("Tour finished", "ツアー終了"))}>
      <div className="idz-petals" aria-hidden="true">{petals.map((p, i) => <i key={i} style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, width: p.size, height: p.size * 0.8, ["--dx" as string]: `${p.drift}px` }} />)}</div>
      <div className="idz-finale-in">
        <span className="idz-title-k">Anabuki × Property Mgt AI</span>
        <h2>{lang === "ja" ? <>毎日、<br />住民にもっと笑顔を。</> : "Happier residents, every day."}</h2>
        <div className="idz-finale-kpis">{kpis.map((s, i) => <StatCard key={i} s={s} lang={lang} k={"f" + i} />)}</div>
        <div className="idz-finale-btns">
          <button type="button" className="idz-cta small" onClick={onReplay}><span className="idz-cta-play">↻</span><b>{L(t("Watch again", "もう一度見る"))}</b></button>
          <button type="button" className="idz-ghost" onClick={onOtherLang}>{lang === "en" ? "日本語字幕で見る" : "Watch with English captions"}</button>
          <button type="button" className="idz-ghost" onClick={onExplore}>{L(t("Explore the demo yourself →", "デモを自由に操作する →"))}</button>
        </div>
        <span className="idz-finale-note">{L(t("Concept demo with sample data, prepared for Anabuki and Hankyu Hanshin.", "穴吹・阪急阪神さま向けのサンプルデータによるコンセプトデモです。"))}</span>
      </div>
    </div>
  );
}
