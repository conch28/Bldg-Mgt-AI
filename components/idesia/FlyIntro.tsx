"use client";
import { useEffect, useRef, useState } from "react";
import { t, type Lang, type T } from "@/lib/idesia";
import type { Weather } from "./sky";
import type { Flyover } from "./flyover";

const CAPS: { at: number; title: T; sub: T }[] = [
  { at: 0, title: t("Manila Bay to Cavite", "マニラ湾からカビテへ"), sub: t("Real 3D view of the area, from above the bay", "湾の上空から見た実際の3D景観") },
  { at: 0.38, title: t("Dasmariñas, Cavite", "カビテ州ダスマリニャス"), sub: t("About 30 km south of Manila, off Governor's Drive", "マニラの南約30km、ガバナーズ・ドライブ沿い") },
  { at: 0.72, title: t("Idesia Dasmariñas", "Idesia Dasmariñas"), sub: t("Phase 1, Phase 2 and Idesia Heights. Now entering our live model…", "第1期・第2期・Idesia Heights。ライブモデルへ…") },
];

/** Plays the Google 3D flyover over the stage, then fades out and calls onDone. Any failure calls onDone at once. */
export default function FlyIntro({ googleKey, lang, hour, weather, onDone }: { googleKey: string; lang: Lang; hour: number; weather: Weather; onDone: () => void }) {
  const L = (x: T) => x[lang];
  const host = useRef<HTMLDivElement>(null);
  const fly = useRef<Flyover | null>(null);
  const [u, setU] = useState(0);
  const [started, setStarted] = useState(false);
  const [out, setOut] = useState(false);
  const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; setOut(true); setTimeout(onDone, 700); };

  useEffect(() => {
    if (!host.current) return;
    let alive = true, poll = 0;
    const go = () => { if (alive && fly.current) { fly.current.start(); setStarted(true); } };
    // Give the first tiles a moment so the flight opens on imagery, not an empty sky.
    const begin = setTimeout(go, 2200);
    import("./flyover").then(({ createFlyover }) => {
      if (!alive || !host.current) return;
      fly.current = createFlyover({ host: host.current, key: googleKey, hour, weather, onError: (m) => { console.warn("Google 3D flyover:", m); finish(); } });
      poll = window.setInterval(() => { const p = fly.current?.progress() ?? 0; setU(p); if (p >= 1) { clearInterval(poll); finish(); } }, 120);
    }).catch(() => finish());
    return () => { alive = false; clearTimeout(begin); clearInterval(poll); fly.current?.dispose(); fly.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); });

  const cap = [...CAPS].reverse().find((c) => u >= c.at) ?? CAPS[0];
  const wet = weather === "rain" || weather === "storm";
  return (
    <div className={"idz-fly" + (out ? " out" : "") + (wet ? " wet" : "") + (weather === "storm" ? " storm" : "")} role="region" aria-label={L(t("Flyover of the real area", "実際のエリアの空撮"))}>
      <div ref={host} className="idz-fly-gl" />
      {wet && <div className="idz-fly-rain" aria-hidden="true" />}
      <div className="idz-fly-cap" key={cap.title.en} aria-live="polite"><b>{L(cap.title)}</b><span>{started ? L(cap.sub) : L(t("Loading the real 3D view…", "実際の3D景観を読み込み中…"))}</span></div>
      <div className="idz-fly-bar"><i style={{ width: `${Math.round(u * 100)}%` }} /></div>
      <button type="button" className="idz-fly-skip" onClick={finish}>{L(t("Skip", "スキップ"))} ⏭</button>
      <div className="idz-fly-attr">{L(t("Real 3D view © Google. The village model after this is our illustration with sample data.", "実景3D © Google。この後の住宅モデルは当社によるイメージとサンプルデータです。"))}</div>
    </div>
  );
}
