"use client";

import { useEffect, useState } from "react";

import { ARENA_LADE_KNOPF_NACH_MS, type ArenaLadeZustand } from "@/lib/foundation/battle-arena/arena-lade-zustand";

const TEXT: Record<ArenaLadeZustand, string> = {
  laedt: "Die Wertung dieses Spieltags wird geladen …",
  fehlgeschlagen: "Die Wertung dieses Spieltags konnte nicht geladen werden. Dein Spielstand ist unverändert.",
  ohne_wertung: "Für dieses Spiel liegt noch keine Wertung vor.",
};

/** Erst nach `nachMs` true (s. `ARENA_LADE_KNOPF_NACH_MS`); der Zähler beginnt mit dem Erscheinen. */
function useNachWartezeit(nachMs: number): boolean {
  const [abgelaufen, setAbgelaufen] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setAbgelaufen(true), nachMs);
    return () => window.clearTimeout(timer);
  }, [nachMs]);
  return abgelaufen;
}

/** Knopf „Erneut laden“: sofort (`nachMs={0}`) oder erst nach der Wartezeit. */
export function ArenaErneutLadenKnopf({ onErneut, nachMs = ARENA_LADE_KNOPF_NACH_MS }: { onErneut: () => void; nachMs?: number }) {
  const spaet = useNachWartezeit(nachMs);
  if (nachMs > 0 && !spaet) return null;
  return (
    <button
      type="button"
      data-testid="arena-erneut-laden"
      onClick={onErneut}
      style={{
        display: "block",
        marginTop: 10,
        padding: "8px 16px",
        fontWeight: 800,
        fontSize: 13.5,
        borderRadius: 10,
        border: "1px solid var(--nl-line)",
        background: "transparent",
        color: "inherit",
        cursor: "pointer",
      }}
    >
      ↻ Erneut laden
    </button>
  );
}

export function ArenaLadeHinweis({ zustand, onErneut }: { zustand: ArenaLadeZustand; onErneut: () => void }) {
  return (
    <div data-testid="arena-lade-hinweis" data-zustand={zustand}>
      <span>{TEXT[zustand]}</span>
      {/* `key`: je Zustand beginnt die Wartezeit neu. */}
      <ArenaErneutLadenKnopf key={zustand} onErneut={onErneut} nachMs={zustand === "laedt" ? ARENA_LADE_KNOPF_NACH_MS : 0} />
    </div>
  );
}
