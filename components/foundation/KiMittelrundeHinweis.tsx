"use client";

/**
 * Laeuft die KI-Einkaufsrunde zur Saisonmitte, zeigt ein kleiner Hinweis in der Kopfzeile den Fortschritt. Alles andere bleibt bedienbar, nur der naechste Spieltag wartet.
 * Ist sie fertig, wird der Spielstand einmal neu geladen, damit die Kaeufe der KI sichtbar sind.
 */
import { useEffect, useRef, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { mittelRunde, type KiMittelRundenFortschritt } from "@/lib/ai/ki-mittelrunde";
import { pausiereStandAbgleich } from "@/lib/foundation/stand-abgleich";

const TAKT_MS = 3_000;

const SCHRITT: Record<KiMittelRundenFortschritt["schritt"], string> = {
  planen: "Die KI-Klubs planen",
  verkaufen: "Die KI-Klubs verkaufen",
  kaufen: "Die KI-Klubs kaufen",
  nachkaufen: "Die KI-Klubs kaufen nach",
  abschluss: "Die KI-Klubs rechnen ab",
};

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

  if (!laeuft) return null;
  return (
    <div className="foundation-action-feedback is-toast is-info is-ki-runde" role="status" aria-live="polite" data-testid="ki-mittelrunde-hinweis">
      <div className="foundation-ai-preseason-copy">
        <strong>
          {fortschritt && fortschritt.schritt !== "planen" ? `${SCHRITT[fortschritt.schritt]}: ${fortschritt.erledigt} von ${fortschritt.gesamt} Klubs` : "Die KI-Klubs handeln"}
        </strong>
        <span className="muted">Weiterspielen geht, nur der nächste Spieltag wartet.</span>
      </div>
    </div>
  );
}
