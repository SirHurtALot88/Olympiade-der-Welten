"use client";

import { useState } from "react";

import { betragC, de } from "./tm-format";

/**
 * SPIELERVERMITTLER (Chris 19.12., Stempel `spielervermittler`): zeigt die Preisspanne am unteren Ende des Marktwerts und sagt den Verkauf zu.
 * Die Zusage ist verbindlich und geht im naechsten Fenster raus (kein Sofortverkauf). Reine Anzeige; die Zahlen kommen aus `/api/transfermarkt/sell-vermittler`.
 */
export type VermittlerAngebotAnzeige = {
  mwFix: number;
  faktorMin: number;
  faktorMax: number;
  preisMin: number;
  preisMax: number;
  restSaisons: number;
};

export type VermittlerZusageAnzeige = { activePlayerId: string; preis?: number; faktor?: number; mwFix?: number; faktorMin?: number; faktorMax?: number };

export const VERMITTLER_GRUND: Record<string, string> = {
  regel_aus: "Den Spielervermittler gibt es in diesem Spielstand nicht.",
  fenster_offen_direkt_verkaufen: "Das Fenster ist offen: Der Spieler lässt sich direkt verkaufen.",
  spieler_nicht_im_team: "Der Spieler gehört nicht zu diesem Team.",
  verletzt: "Verletzte nimmt der Vermittler nicht.",
  schon_zugesagt: "Der Verkauf ist schon zugesagt.",
  zu_viele: "Höchstens drei Zusagen gleichzeitig.",
  kein_marktwert: "Für diesen Spieler gibt es keinen Marktwert.",
};

export default function VermittlerKasten(props: {
  name: string;
  angebot: VermittlerAngebotAnzeige | null;
  zusage: VermittlerZusageAnzeige | null;
  anzahl: number;
  max: number;
  verletzt: boolean;
  darfVerwalten: boolean;
  busy: boolean;
  onZusagen: () => void;
}) {
  const [sicher, setSicher] = useState(false);
  const { angebot, zusage } = props;
  const voll = props.anzahl >= props.max;
  const prozent = (f: number) => Math.round(f * 100);
  if (zusage) {
    return (
      <div className="vorst ok" data-testid="tm-vermittler-zugesagt">
        <b>Beim Vermittler: Verkauf zugesagt</b>
        <small>
          {zusage.preis != null ? `${betragC(zusage.preis)} garantiert` : "Preis garantiert"}, {props.name} geht im nächsten Fenster raus, ob er bis dahin mehr oder weniger wert ist. Verbindlich, nicht zurücknehmbar.
        </small>
      </div>
    );
  }
  if (!angebot) return null;
  return (
    <div className="vorst vermittler" data-testid="tm-vermittler" title={`Der Vermittler nimmt ${props.name} zu einem festen Preis am unteren Ende des Marktwerts. Der Preis steht heute fest (Marktwert ${betragC(angebot.mwFix)}), der Verkauf ist garantiert und geht im nächsten Fenster raus, zur Saisonmitte oder am Saisonende. Verbindlich: Danach lässt sich das nicht zurücknehmen.`}>
      <b>Spielervermittler: {betragC(angebot.preisMin)} bis {betragC(angebot.preisMax)}</b>
      <small>
        {prozent(angebot.faktorMin)} bis {prozent(angebot.faktorMax)} % des Marktwerts ({de(angebot.restSaisons, 0)} {angebot.restSaisons === 1 ? "Saison" : "Saisons"} Vertrag). Garantierter Verkauf im nächsten Fenster, Preis steht heute fest.
      </small>
      <div className="akt">
        {!sicher ? (
          <button
            type="button"
            className={`knopf${props.verletzt || voll ? " zu" : ""}`}
            disabled={!props.darfVerwalten || props.verletzt || voll || props.busy}
            title={props.verletzt ? VERMITTLER_GRUND.verletzt : voll ? VERMITTLER_GRUND.zu_viele : undefined}
            onClick={() => setSicher(true)}
            data-testid="tm-vermittler-knopf"
          >
            Spielervermittler
          </button>
        ) : (
          <>
            <button
              type="button"
              className="knopf haupt"
              disabled={props.busy}
              onClick={() => {
                setSicher(false);
                props.onZusagen();
              }}
              data-testid="tm-vermittler-bestaetigen"
            >
              Ja, {props.name} zusagen (verbindlich)
            </button>
            <button type="button" className="knopf" onClick={() => setSicher(false)}>Abbrechen</button>
          </>
        )}
      </div>
    </div>
  );
}
