"use client";

import { useEffect, useRef, useState } from "react";

import type { VermittlerBieterAnsicht } from "@/lib/market/vermittler-ansicht";
import { marktGrundText } from "@/lib/market/transfermarkt-gruende";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";

import { postJson, schreibKontext } from "./tm-daten";
import { VERMITTLER_GRUND, type VerkaufsWegeAnzeige, type VermittlerAngebotAnzeige, type VermittlerAuftragAnzeige, type VermittlerImPostfach } from "./VermittlerKasten";

/** Antwort von `/api/transfermarkt/sell-vermittler` (Stempel `spielervermittler`, Chris 19.12.). */
export type VermittlerAntwort = {
  success?: boolean;
  error?: string;
  regelAktiv?: boolean;
  fensterOffen?: boolean;
  fensterZurMitteOffen?: boolean;
  mittelSpieltag?: number | null;
  max?: number;
  /** Stempel `vermittlerAngebot`: verkauft wird nur nach Zusage. */
  mitZusage?: boolean;
  auftraege?: Array<VermittlerAuftragAnzeige>;
  angebot?: VermittlerAngebotAnzeige | null;
  /** VERKAUFSWEGE: Chancen beider Wege fuer den gewaehlten Spieler. */
  wege?: VerkaufsWegeAnzeige | null;
  /** Grund, aus dem der Vermittler für diesen Spieler gerade nicht losgeschickt werden kann. */
  sperre?: string | null;
  /** Stempel `vermittlerBieter`: Mindestpreis, Chance und Bieter. */
  bieter?: VermittlerBieterAnsicht | null;
  /** Nur nach einem Auftrag im offenen Fenster: was der Vermittler sofort erreicht hat. */
  sofort?: "verkauft" | "kein_kaeufer" | null;
};

type AntwortErgebnis = {
  success?: boolean;
  ok?: boolean;
  error?: string;
  reason?: string;
  ausfuehrungen?: Array<{ angebotId: string; ergebnis: string }>;
  vollzug?: Array<{ angebotId?: string; ergebnis: string }>;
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
  // Die Antwort gehoert genau einem Spieler: nach dem Wechsel gilt nichts Altes, und verspaetete Antworten fallen weg.
  const [stand, setStand] = useState<{ schluessel: string; daten: VermittlerAntwort | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const { aktiv, saveId, teamId, activePlayerId } = input;
  const schluessel = `${saveId}|${teamId}|${activePlayerId}`;
  const aktuell = useRef(schluessel);
  useEffect(() => {
    aktuell.current = schluessel;
  }, [schluessel]);
  const daten = stand?.schluessel === schluessel ? stand.daten : null;

  const anfrage = (url: string, body: Record<string, unknown>) =>
    postJson<VermittlerAntwort>(url, schreibKontext(body, { teamId, controlMode: input.controlMode, roomContext: input.roomContext }));

  async function lade(aktion: "lesen" | "buchen", mindestPreis?: number) {
    if (!saveId || !activePlayerId) return;
    try {
      if (aktion === "buchen") setBusy(true);
      const { daten: antwort } = await anfrage("/api/transfermarkt/sell-vermittler", { saveId, teamId, activePlayerId, aktion, source: input.source, mindestPreis });
      if (aktuell.current === schluessel) setStand({ schluessel, daten: antwort });
      if (aktion === "buchen") {
        if (antwort.success === false) input.onFehler(VERMITTLER_GRUND[antwort.error ?? ""] ?? marktGrundText(antwort.error) ?? "Der Spielervermittler hat nicht geklappt.");
        else {
          if (antwort.sofort === "kein_kaeufer") input.onFehler("Gerade nimmt ihn kein Klub: Es fehlen Bedarf oder Geld. Er bleibt im Kader.");
          await input.onGeaendert?.(antwort);
        }
      }
    } catch {
      if (aktuell.current === schluessel) setStand({ schluessel, daten: null });
      input.onFehler("Der Spielervermittler hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  /** Angebot annehmen oder ablehnen, ueber denselben Weg wie im Postfach. Bei offenem Fenster laeuft der Wechsel gleich. */
  async function antworte(antwort: "annehmen" | "ablehnen", da: VermittlerImPostfach) {
    if (!saveId) return;
    try {
      setBusy(true);
      const { daten: a } = await anfrage(
        da.ausland ? "/api/market/auslands-angebot" : "/api/transfermarkt/angebote",
        { saveId, teamId, angebotId: da.angebotId, source: input.source, ...(da.ausland ? { antwort } : { aktion: antwort }) },
      );
      const ergebnis = a as AntwortErgebnis;
      if (ergebnis.success === false || ergebnis.ok === false) {
        input.onFehler(marktGrundText(ergebnis.error ?? ergebnis.reason) ?? "Die Antwort hat nicht geklappt.");
      } else {
        const verkauft = da.ausland
          ? Boolean(ergebnis.vollzug?.some((v) => v.angebotId === da.angebotId && v.ergebnis === "vollzogen"))
          : Boolean(ergebnis.ausfuehrungen?.some((v) => v.angebotId === da.angebotId && v.ergebnis === "ausgefuehrt"));
        await input.onGeaendert?.({ sofort: verkauft ? "verkauft" : null });
      }
      await lade("lesen");
    } catch {
      input.onFehler("Die Antwort hat nicht geklappt.");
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

  const laedt = aktiv && Boolean(saveId && activePlayerId) && stand?.schluessel !== schluessel;
  return { daten: aktiv ? daten : null, laedt, busy, beauftragen: (mindestPreis?: number) => void lade("buchen", mindestPreis), zurueck: () => void zurueck(), antworte: (antwort: "annehmen" | "ablehnen", da: VermittlerImPostfach) => void antworte(antwort, da) };
}
