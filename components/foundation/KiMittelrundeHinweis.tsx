"use client";

/**
 * Laeuft die KI-Einkaufsrunde zur Saisonmitte, zeigt ein kleiner Hinweis in der Kopfzeile den Fortschritt. Alles andere bleibt bedienbar, nur der naechste Spieltag wartet.
 * Ist sie fertig, wird der Spielstand einmal neu geladen, damit die Kaeufe der KI sichtbar sind.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { mittelRunde, type KiMittelRundenFortschritt } from "@/lib/ai/ki-mittelrunde";
import { pausiereStandAbgleich } from "@/lib/foundation/stand-abgleich";

const TAKT_MS = 3_000;

const SCHRITT: Record<KiMittelRundenFortschritt["schritt"], string> = {
  planen: "KI-Klubs planen",
  verkaufen: "KI-Klubs verkaufen",
  kaufen: "KI-Klubs kaufen",
  nachkaufen: "KI-Klubs kaufen nach",
  abschluss: "KI-Klubs rechnen ab",
};

/**
 * Kurzfassung fuer schmale Bildschirme: dort ist in der Kopfzeile kein Platz, deshalb steht der Fortschritt im Saison-Feld.
 * Eigener kleiner Speicher, damit nur die Kopfzeile neu zeichnet und nicht die ganze Seite.
 */
let kurzText: string | null = null;
const kurzHoerer = new Set<() => void>();
function setzeKurzText(text: string | null) {
  if (text === kurzText) return;
  kurzText = text;
  kurzHoerer.forEach((melde) => melde());
}
export function useKiRundeKurz(): string | null {
  return useSyncExternalStore(
    (melde) => {
      kurzHoerer.add(melde);
      return () => kurzHoerer.delete(melde);
    },
    () => kurzText,
    () => null,
  );
}

export function KiMittelrundeHinweis({ saveId, gameState, onFertig }: { saveId: string; gameState: GameState; onFertig: () => void }) {
  const marke = mittelRunde(gameState);
  const offen = marke?.status === "offen";
  const [fortschritt, setFortschritt] = useState<KiMittelRundenFortschritt | null>(null);
  const [laeuft, setLaeuft] = useState(offen);
  const onFertigRef = useRef(onFertig);
  onFertigRef.current = onFertig;

  useEffect(() => {
    if (!offen) {
      setLaeuft(false);
      return undefined;
    }
    setLaeuft(true);
    // Solange die Runde bucht, aendert sich der Stand laufend: nicht bei jeder Buchung den ganzen Spielstand neu laden.
    const fortsetzen = pausiereStandAbgleich();
    let beendet = false;
    const frage = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const antwort = await fetch(`/api/season/ki-mittelrunde?saveId=${encodeURIComponent(saveId)}`, { cache: "no-store" });
        if (!antwort.ok || beendet) return;
        const daten = (await antwort.json()) as { offen: boolean; fortschritt: KiMittelRundenFortschritt | null };
        if (beendet) return;
        setFortschritt(daten.fortschritt);
        if (!daten.offen) {
          beendet = true;
          setLaeuft(false);
          window.clearInterval(takt);
          fortsetzen();
          onFertigRef.current();
        }
      } catch {
        // Kurz nicht erreichbar (z. B. Neustart): der naechste Takt fragt wieder.
      }
    };
    const takt = window.setInterval(() => void frage(), TAKT_MS);
    void frage();
    return () => {
      beendet = true;
      window.clearInterval(takt);
      fortsetzen();
    };
  }, [offen, saveId]);

  const titel = !laeuft
    ? null
    : fortschritt && fortschritt.schritt !== "planen"
      ? `${SCHRITT[fortschritt.schritt]}: ${fortschritt.erledigt} von ${fortschritt.gesamt}`
      : "KI-Klubs handeln";
  useEffect(() => {
    setzeKurzText(titel);
    return () => setzeKurzText(null);
  }, [titel]);

  if (!titel) return null;
  return (
    <div className="foundation-action-feedback is-info is-ki-runde" role="status" aria-live="polite" data-testid="ki-mittelrunde-hinweis">
      <div className="foundation-ai-preseason-copy">
        <strong>{titel}</strong>
        <span className="muted">Nur der nächste Spieltag wartet.</span>
      </div>
    </div>
  );
}
