"use client";

import { useEffect, useState } from "react";

import { marktGrundText } from "@/lib/market/transfermarkt-gruende";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";

import { postJson, schreibKontext } from "./tm-daten";
import { VERMITTLER_GRUND, type VermittlerAngebotAnzeige, type VermittlerAuftragAnzeige } from "./VermittlerKasten";

/** Antwort von `/api/transfermarkt/sell-vermittler` (Stempel `spielervermittler`, Chris 19.12.). */
export type VermittlerAntwort = {
  success?: boolean;
  error?: string;
  regelAktiv?: boolean;
  fensterOffen?: boolean;
  fensterZurMitteOffen?: boolean;
  mittelSpieltag?: number | null;
  max?: number;
  auftraege?: Array<VermittlerAuftragAnzeige>;
  angebot?: VermittlerAngebotAnzeige | null;
  /** Nur nach einem Auftrag im offenen Fenster: was der Vermittler sofort erreicht hat. */
  sofort?: "verkauft" | "kein_kaeufer" | null;
};

/**
 * Lesen und Schreiben des Spielervermittlers für EINEN Spieler. Eine Stelle für die Verkaufsseite (`KaderAnsichten`) und das Verkaufsfenster
 * (`VerkaufsTisch`): beide zeigen dieselbe Spanne und buchen denselben Auftrag.
 */
export function useVermittler(input: {
  aktiv: boolean;
  saveId: string | null;
  teamId: string;
  activePlayerId: string | null;
  source: string;
  controlMode: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  onFehler: (text: string) => void;
  /** Nach Beauftragen oder Zurücknehmen (Vormerkungen neu lesen, Spielstand neu laden). */
  onGeaendert?: (antwort: VermittlerAntwort | null) => void | Promise<void>;
}) {
  const [daten, setDaten] = useState<VermittlerAntwort | null>(null);
  const [busy, setBusy] = useState(false);
  const { aktiv, saveId, teamId, activePlayerId } = input;

  const anfrage = (url: string, body: Record<string, unknown>) =>
    postJson<VermittlerAntwort>(url, schreibKontext(body, { teamId, controlMode: input.controlMode, roomContext: input.roomContext }));

  async function lade(aktion: "lesen" | "buchen") {
    if (!saveId || !activePlayerId) return;
    try {
      if (aktion === "buchen") setBusy(true);
      const { daten: antwort } = await anfrage("/api/transfermarkt/sell-vermittler", { saveId, teamId, activePlayerId, aktion, source: input.source });
      setDaten(antwort);
      if (aktion === "buchen") {
        if (antwort.success === false) input.onFehler(VERMITTLER_GRUND[antwort.error ?? ""] ?? marktGrundText(antwort.error) ?? "Der Spielervermittler hat nicht geklappt.");
        else {
          if (antwort.sofort === "kein_kaeufer") input.onFehler("Gerade nimmt ihn kein Klub: Es fehlen Bedarf oder Geld. Er bleibt im Kader.");
          await input.onGeaendert?.(antwort);
        }
      }
    } catch {
      input.onFehler("Der Spielervermittler hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  async function zurueck() {
    if (!saveId || !activePlayerId) return;
    try {
      setBusy(true);
      await anfrage("/api/transfermarkt/sell-vormerken", { saveId, teamId, activePlayerId, aktion: "zuruecknehmen", source: input.source });
      await input.onGeaendert?.(null);
      await lade("lesen");
    } catch {
      input.onFehler("Zurücknehmen hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!aktiv) return;
    void lade("lesen");
  }, [aktiv, saveId, teamId, activePlayerId]); // eslint-disable-line react-hooks/exhaustive-deps

  return { daten: aktiv ? daten : null, busy, beauftragen: () => void lade("buchen"), zurueck: () => void zurueck() };
}
