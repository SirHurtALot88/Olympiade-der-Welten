"use client";

import { useCallback, useEffect, useState } from "react";

import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import type { VormerkUebersicht, VormerkZeile } from "@/lib/market/vormerk-liste";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { postJson, schreibKontext } from "./tm-daten";
import { betragC } from "./tm-format";
import { SpielerLink } from "@/components/foundation/broadcast";

/**
 * LISTE „VORGEMERKT“ (Chris 19.12., Stempel `transferImmer`, Doku `docs/regeln/transfer-immer.md`): alle Vormerkungen des Teams (Kauf, Verkauf,
 * Verlaengerung) in einer Liste. Jede Zeile sagt, WANN sie laeuft, und laesst sich stornieren. Oben: Kasse, was fuer vorgemerkte Kaeufe schon
 * reserviert ist (gebucht wird erst bei der Ausfuehrung) und was frei bleibt. Gelesen und geschrieben ueber `/api/transfermarkt/vormerkungen`.
 */
type Antwort = Partial<VormerkUebersicht> & { success?: boolean; error?: string };

const ART_TEXT: Record<VormerkZeile["art"], string> = { kauf: "Kauf", verkauf: "Verkauf", verlaengerung: "Verlängerung", angebot: "Kauf" };

const GRUPPEN: Array<{ id: VormerkZeile["gruppe"]; titel: string }> = [
  { id: "zugesagt", titel: "Fest zugesagt" },
  { id: "offen", titel: "Noch offen" },
  { id: "ohne_kaeufer", titel: "Noch kein Käufer" },
];

export default function VormerkListe(props: {
  saveId: string;
  teamId: string;
  controlMode: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  darfVerwalten: boolean;
  /** Meldet die Zahl der Zeilen nach oben (Plakette am Reiter). */
  onAnzahl?: (anzahl: number) => void;
}) {
  const [daten, setDaten] = useState<Antwort | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const rufe = useCallback(
    async (body: Record<string, unknown>) => {
      const { daten: antwort } = await postJson<Antwort>(
        "/api/transfermarkt/vormerkungen",
        schreibKontext({ saveId: props.saveId, teamId: props.teamId, source: "sqlite", ...body }, { teamId: props.teamId, controlMode: props.controlMode, roomContext: props.roomContext }),
      );
      setDaten(antwort);
      props.onAnzahl?.(antwort.zeilen?.filter((z) => z.gruppe === "zugesagt").length ?? 0);
    },
    [props],
  );

  /** Angebote an andere Teams (Stempel `angebotVorgang`): Schreibweg ueber `/api/transfermarkt/angebote`, danach die Liste neu lesen. */
  const rufeAngebot = useCallback(
    async (body: Record<string, unknown>) => {
      await postJson<{ success?: boolean; error?: string }>(
        "/api/transfermarkt/angebote",
        schreibKontext({ saveId: props.saveId, teamId: props.teamId, source: "sqlite", ...body }, { teamId: props.teamId, controlMode: props.controlMode, roomContext: props.roomContext }),
      );
      await rufe({ aktion: "lesen" });
    },
    [props, rufe],
  );

  useEffect(() => {
    // KI-Teams: der Server gibt die Liste nicht heraus, also gar nicht erst fragen.
    if (!props.saveId || props.saveId === "loading-save" || !props.teamId || !props.darfVerwalten || props.controlMode === "ai" || props.controlMode === "passive") return;
    void rufe({ aktion: "lesen" }).catch(() => undefined);
  }, [props.saveId, props.teamId, props.darfVerwalten, props.controlMode]); // eslint-disable-line react-hooks/exhaustive-deps

  async function storno(zeile: VormerkZeile) {
    setBusy(zeile.id);
    try {
      if (zeile.art === "angebot") await rufeAngebot({ aktion: "zuruecknehmen", angebotId: zeile.angebotId });
      else await rufe({ aktion: "zuruecknehmen", art: zeile.art, playerId: zeile.playerId, activePlayerId: zeile.activePlayerId });
    } finally {
      setBusy(null);
    }
  }

  /** Antwort auf eine Gegenforderung (Annehmen setzt den Betrag auf die Forderung, das Budget muss reichen). */
  async function gegenforderung(zeile: VormerkZeile, annehmen: boolean) {
    setBusy(zeile.id);
    try {
      await rufeAngebot({ aktion: annehmen ? "gegen_annehmen" : "gegen_ablehnen", angebotId: zeile.angebotId });
    } finally {
      setBusy(null);
    }
  }

  const zeilen = daten?.zeilen ?? [];
  const reserviert = daten?.reserviert ?? 0;
  const festVerkauft = daten?.festVerkauft ?? 0;
  const festGekauft = daten?.festGekauft ?? 0;
  const offenReserviert = Math.max(0, reserviert - festGekauft);
  const minusText = (wert: number) => (wert > 0 ? `−${betragC(wert).replace("−", "")}` : betragC(0));
  return (
    <div className="vml" data-testid="tm-vormerkliste">
      <section className="pan" aria-label="Zugesagt">
        <div className="pk">
          <h2>Zugesagt</h2>
          <span className="sp" />
          <span className="gk">{zeilen.length} {zeilen.length === 1 ? "Vorgang" : "Vorgänge"}</span>
        </div>
        <div className="vml-kopf">
          <div title="Aktuelle Kasse des Teams"><span>Kasse</span><b className="t">{betragC(daten?.kasse ?? null)}</b></div>
          <div title="Erlös der fest zugesagten Verkäufe, gerechnet wie am Verhandlungstisch."><span>Fest verkauft</span><b className="t">{festVerkauft > 0 ? `+${betragC(festVerkauft)}` : betragC(0)}</b></div>
          <div title="Zugesagte Käufe: Ablöse und Handgeld. Gebucht wird erst bei der Ausführung im Fenster."><span>Fest gekauft</span><b className="t">{minusText(festGekauft)}</b></div>
          {offenReserviert > 0.004 ? (
            <div title="Offene Angebote und geplante Käufe halten dieses Geld schon fest."><span>Für Offenes reserviert</span><b className="t">{minusText(offenReserviert)}</b></div>
          ) : null}
          <div title="Kasse plus fest verkauft, minus Reserviertes"><span>Frei</span><b className={`t${(daten?.frei ?? 0) < 0 ? " minus" : ""}`}>{betragC(daten?.frei ?? null)}</b></div>
        </div>
        {daten?.kaderHinweis ? <div className="hin w" data-testid="tm-vormerk-kader-warnung"><b>{daten.kaderHinweis}</b></div> : null}
        {zeilen.length === 0 ? (
          <div className="hin" data-testid="tm-vormerkliste-leer" title="Kauf, Verkauf und Verlängerung gehen jederzeit: ist gerade kein Fenster offen, läuft es im nächsten Fenster (Saisonmitte, Saisonwechsel), ohne Abschlag. Wer schon verhandelt hat, kommt genau zu den vereinbarten Konditionen.">
            Nichts zugesagt.
          </div>
        ) : (
          GRUPPEN.filter((gruppe) => zeilen.some((z) => z.gruppe === gruppe.id)).map((gruppe) => (
          <div key={gruppe.id} data-testid={`tm-vormerkgruppe-${gruppe.id}`}>
          <h3 className="vml-gruppe">{gruppe.titel}</h3>
          <ul className="vml-liste">
            {zeilen.filter((z) => z.gruppe === gruppe.id).map((z) => (
              <li key={z.id} data-testid="tm-vormerkzeile" data-art={z.art}>
                <span className={`tag ${z.art === "verkauf" ? "w" : ""}`}>{z.aufloesung ? "Auflösung" : ART_TEXT[z.art]}</span>
                <SpielerLink id={z.playerId} als="span" className="durch-link"><OptimizedMediaImage className="vml-bild" src={z.portraitUrl} alt={z.spielerName} width={32} height={32} loading="lazy" fetchPriority="low" fallbackLabel={z.spielerName.slice(0, 2).toUpperCase()} /></SpielerLink>
                <b className="vml-name"><SpielerLink id={z.playerId} als="span">{z.spielerName}</SpielerLink></b>
                <span className="vml-klub">{z.klub ?? ""}</span>
                <span className="vml-wann">{z.bestaetigen ? "wartet auf Bestätigung" : z.gruppe === "ohne_kaeufer" ? "erst mit Käufer" : z.gruppe === "offen" && z.art === "verkauf" ? "noch nicht zugesagt" : z.art === "angebot" && z.angebotStatus !== "angenommen" ? z.fensterText : `läuft ${z.fensterText}`}</span>
                <span className="vml-detail t">{z.detail ?? ""}</span>
                <span className="vml-betrag t">{z.betrag == null ? "" : z.betrag >= 0 ? `+${betragC(z.betrag)}` : minusText(-z.betrag)}</span>
                <span className="sp" />
                {z.angebotStatus === "gegenforderung" ? (
                  <>
                    <button type="button" className="knopf klein haupt" disabled={!props.darfVerwalten || busy === z.id} onClick={() => void gegenforderung(z, true)} data-testid="tm-angebot-gegen-annehmen" title="Du zahlst die Gegenforderung. Das Budget muss reichen, gebucht wird im Fenster.">
                      Gegenforderung annehmen
                    </button>
                    <button type="button" className="knopf klein" disabled={!props.darfVerwalten || busy === z.id} onClick={() => void gegenforderung(z, false)} data-testid="tm-angebot-gegen-ablehnen">
                      Ablehnen
                    </button>
                  </>
                ) : z.ohneStorno ? null : (
                  <button type="button" className="knopf klein" disabled={!props.darfVerwalten || busy === z.id} onClick={() => void storno(z)} data-testid="tm-vormerk-storno">
                    {z.art === "angebot" ? "Zurücknehmen" : "Stornieren"}
                  </button>
                )}
              </li>
            ))}
          </ul>
          </div>
          ))
        )}
        {daten?.regelAktiv === false ? <div className="hin w">Die Vormerk-Regel ist in diesem Spielstand aus.</div> : null}
      </section>
    </div>
  );
}
