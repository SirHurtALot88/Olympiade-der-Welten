"use client";

import { useEffect, useRef, useState } from "react";

import type { VermittlerBieterAnsicht } from "@/lib/market/vermittler-ansicht";
import { marktGrundText } from "@/lib/market/transfermarkt-gruende";
import { vermittlerAblehnungSatz } from "@/lib/market/vermittler-ablehnung";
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
  ausfuehrungen?: Array<{ angebotId: string; ergebnis: string; grund?: string }>;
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
  /** Nach Beauftragen oder Zurücknehmen (Vormerkungen neu lesen, Spielstand neu laden). */
  onGeaendert?: (antwort: VermittlerAntwort | null) => void | Promise<void>;
}) {
  // Die Antwort gehoert genau einem Spieler: nach dem Wechsel gilt nichts Altes, und verspaetete Antworten fallen weg.
  const [stand, setStand] = useState<{ schluessel: string; daten: VermittlerAntwort | null } | null>(null);
  const [busy, setBusy] = useState(false);
  // Ablehnungen stehen direkt beim Vermittler (30.12.: unten in der Spalte sah man sie nicht, der Klick tat scheinbar nichts).
  const [meldung, setMeldung] = useState<{ schluessel: string; text: string } | null>(null);
  const { aktiv, saveId, teamId, activePlayerId } = input;
  const schluessel = `${saveId}|${teamId}|${activePlayerId}`;
  const aktuell = useRef(schluessel);
  useEffect(() => {
    aktuell.current = schluessel;
  }, [schluessel]);
  const daten = stand?.schluessel === schluessel ? stand.daten : null;

  const anfrage = (url: string, body: Record<string, unknown>) =>
    postJson<VermittlerAntwort>(url, schreibKontext(body, { teamId, controlMode: input.controlMode, roomContext: input.roomContext }));

  const melde = (text: string) => setMeldung({ schluessel, text });

  async function lade(aktion: "lesen" | "buchen", mindestPreis?: number) {
    if (!saveId || !activePlayerId) return;
    try {
      if (aktion === "buchen") {
        setBusy(true);
        setMeldung(null);
      }
      const { daten: antwort } = await anfrage("/api/transfermarkt/sell-vermittler", { saveId, teamId, activePlayerId, aktion, source: input.source, mindestPreis });
      if (aktuell.current === schluessel) setStand({ schluessel, daten: antwort });
      if (aktion === "buchen") {
        if (antwort.success === false) melde(VERMITTLER_GRUND[antwort.error ?? ""] ?? marktGrundText(antwort.error) ?? "Der Spielervermittler hat nicht geklappt.");
        else {
          if (antwort.sofort === "kein_kaeufer") melde("Gerade nimmt ihn kein Klub: Es fehlen Bedarf oder Geld. Er bleibt im Kader.");
          await input.onGeaendert?.(antwort);
        }
      }
    } catch {
      if (aktuell.current === schluessel) setStand({ schluessel, daten: null });
      melde("Der Spielervermittler hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  /** Angebot annehmen oder ablehnen, ueber denselben Weg wie im Postfach. Bei offenem Fenster laeuft der Wechsel gleich. */
  async function antworte(antwort: "annehmen" | "ablehnen", da: VermittlerImPostfach) {
    if (!saveId) return;
    try {
      setBusy(true);
      setMeldung(null);
      const { daten: a } = await anfrage(
        da.ausland ? "/api/market/auslands-angebot" : "/api/transfermarkt/angebote",
        { saveId, teamId, angebotId: da.angebotId, source: input.source, ...(da.ausland ? { antwort } : { aktion: antwort }) },
      );
      const ergebnis = a as AntwortErgebnis;
      if (ergebnis.success === false || ergebnis.ok === false) {
        melde(vermittlerAblehnungSatz(ergebnis.error ?? ergebnis.reason, da.ausland));
      } else {
        const verkauft = da.ausland
          ? Boolean(ergebnis.vollzug?.some((v) => v.angebotId === da.angebotId && v.ergebnis === "vollzogen"))
          : Boolean(ergebnis.ausfuehrungen?.some((v) => v.angebotId === da.angebotId && v.ergebnis === "ausgefuehrt"));
        const geplatzt = ergebnis.ausfuehrungen?.find((v) => v.angebotId === da.angebotId && v.ergebnis === "gescheitert");
        if (geplatzt) melde(vermittlerAblehnungSatz(geplatzt.grund, false));
        await input.onGeaendert?.({ sofort: verkauft ? "verkauft" : null });
      }
      await lade("lesen");
    } catch {
      melde("Die Antwort hat nicht geklappt.");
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
      melde("Zurücknehmen hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!aktiv) return;
    void lade("lesen");
  }, [aktiv, saveId, teamId, activePlayerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const laedt = aktiv && Boolean(saveId && activePlayerId) && stand?.schluessel !== schluessel;
  return { daten: aktiv ? daten : null, meldung: meldung?.schluessel === schluessel ? meldung.text : null, laedt, busy, beauftragen: (mindestPreis?: number) => void lade("buchen", mindestPreis), zurueck: () => void zurueck(), antworte: (antwort: "annehmen" | "ablehnen", da: VermittlerImPostfach) => void antworte(antwort, da) };
}
