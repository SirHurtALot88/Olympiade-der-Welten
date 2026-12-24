"use client";

import { useEffect, useState } from "react";

import { loescheArenaTakt, setArenaTakt } from "@/lib/foundation/arena-takt-store";

/** Nach so vielen Millisekunden gilt das Laden als gescheitert (wie bei den anderen Skeletten). */
const LADEN_FEHLGESCHLAGEN_NACH_MS = 25_000;

/**
 * DIE ARENA LÄDT (24.12.): statt grauer Kästen eine Seite, die sagt, was passiert. Solange sie steht, zeigt der goldene Knopf im Kopf
 * „Aktion läuft · Arena lädt“ -- vorher stand dort „Arena starten“, führte zur selben Seite und tat damit nichts.
 */
export default function ArenaSeiteLaedt() {
  const [zuLange, setZuLange] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setZuLange(true), LADEN_FEHLGESCHLAGEN_NACH_MS);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (zuLange) return undefined;
    setArenaTakt({ phase: "laden", label: "Arena lädt", title: "Die Arena wird geladen", statusClass: "is-ready", busy: true, onClick: () => {} });
    return () => loescheArenaTakt("laden");
  }, [zuLange]);
  return (
    <div
      data-testid="arena-seite-laedt"
      aria-live="polite"
      aria-busy={zuLange ? undefined : "true"}
      style={{ minHeight: "calc(100vh - 110px)", display: "grid", placeItems: "center", textAlign: "center", background: "radial-gradient(ellipse at 50% 40%, #151c2b 0%, #0a0d14 55%, #06080c 100%)", borderRadius: 14 }}
    >
      <style>{`@keyframes oly-arena-laedt{0%{transform:translateX(-100%)}100%{transform:translateX(340%)}}
        @media (prefers-reduced-motion:reduce){.oly-arena-laedt-balken{animation:none!important}}`}</style>
      {zuLange ? (
        <div role="alert">
          Laden fehlgeschlagen ·{" "}
          <button type="button" className="foundation-panel-skeleton__neu" onClick={() => window.location.reload()}>
            Neu laden
          </button>
        </div>
      ) : (
        <div>
          <div style={{ fontFamily: "var(--schrift-haus)", fontStyle: "italic", fontSize: "clamp(34px, 3.2vw, 64px)", color: "#f4e6c4" }}>Arena</div>
          <div style={{ fontFamily: "var(--schrift-zahl)", fontSize: "clamp(15px, 1.1vw, 22px)", color: "#9aa7ba", margin: "4px 0 18px" }}>Das Spielfeld wird aufgebaut</div>
          <div style={{ width: "min(420px, 60vw)", height: 8, borderRadius: 99, overflow: "hidden", background: "rgba(244,230,196,.13)" }}>
            <i className="oly-arena-laedt-balken" style={{ display: "block", width: "30%", height: "100%", borderRadius: 99, background: "#f0c35a", animation: "oly-arena-laedt 1.2s ease-in-out infinite" }} />
          </div>
        </div>
      )}
    </div>
  );
}
