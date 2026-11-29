"use client";
/** A big "ask anything" bar for home screens. Tapping it opens the AI helper sheet. */
export default function AskBar({ hint }: { hint: string }) {
  return (
    <button type="button" className="askbar" onClick={() => dispatchEvent(new Event("open-ask"))}>
      <span className="askbar-face" aria-hidden="true">😊</span>
      <span className="askbar-t"><b>Ask AI anything</b><span>{hint}</span></span>
      <span className="askbar-go" aria-hidden="true">›</span>
    </button>
  );
}
