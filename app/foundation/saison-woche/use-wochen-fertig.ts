"use client";

import { useEffect, useState } from "react";

import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

/** „Fertig“ melden oder zurücknehmen (`POST /api/kalender/fertig`), danach den Stand neu laden. Der einzige Weg, eine Woche zu beenden. */
export function useWochenFertig(input: { saveId: string; teamId: string; source: string; laden: () => Promise<unknown> }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  // Die Seite ist offen: der Server darf die nächste Marktrunde schon rechnen (`lib/season/markt-vorrat.ts`). Fehler sind egal.
  useEffect(() => {
    if (input.source !== "sqlite" || !input.saveId) return;
    void fetch("/api/kalender/vorrechnen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ saveId: input.saveId }) })?.catch(() => undefined);
  }, [input.saveId, input.source]);

  async function melde(wocheNr: number, fertig: boolean, runde?: number | null) {
    if (laeuft) return;
    setLaeuft(true);
    setFehler(null);
    try {
      const antwort = await fetch("/api/kalender/fertig", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody(
            { saveId: input.saveId, teamId: input.teamId, activeManagerTeamId: input.teamId, wocheNr, fertig, source: input.source, ...(runde != null ? { runde } : {}) },
            readFoundationRoomContextFromLocation(),
          ),
        ),
      });
      const payload = (await antwort.json().catch(() => ({}))) as { ok?: boolean; reason?: string; meldung?: string };
      await input.laden();
      // „Woche vorbei“ ist kein Fehler: der Mitspieler war schneller, der neu geladene Stand zeigt die nächste Woche.
      if ((!antwort.ok || !payload.ok) && payload.reason !== "woche_vorbei") setFehler(payload.meldung ?? "Das hat nicht geklappt.");
    } catch {
      setFehler("Keine Verbindung zum Server.");
    } finally {
      setLaeuft(false);
    }
  }

  return { melde, laeuft, fehler };
}
