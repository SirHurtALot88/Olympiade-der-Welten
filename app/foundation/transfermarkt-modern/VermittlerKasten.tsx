"use client";

import { betragC, de } from "./tm-format";

/**
 * SPIELERVERMITTLER (Chris 19.12., Stempel `spielervermittler`): zeigt die Preisspanne am unteren Ende des Marktwerts und beauftragt den Vermittler.
 * KEIN garantierter Verkauf (Chris 17:35): er sucht im naechsten Fenster ein echtes KI-Team mit Bedarf und Geld; findet er keins, bleibt der Spieler.
 * Reine Anzeige; die Zahlen kommen aus `/api/transfermarkt/sell-vermittler`.
 */
export type VermittlerAngebotAnzeige = {
  mwFix: number;
  faktorMin: number;
  faktorMax: number;
  preisMin: number;
  preisMax: number;
  restSaisons: number;
};

export type VermittlerAuftragAnzeige = { activePlayerId: string; preisMin?: number; preisMax?: number; faktorMin?: number; faktorMax?: number };

export const VERMITTLER_GRUND: Record<string, string> = {
  regel_aus: "Den Spielervermittler gibt es in diesem Spielstand nicht.",
  fenster_offen_direkt_verkaufen: "Das Fenster ist offen: Der Spieler lässt sich direkt verkaufen.",
  spieler_nicht_im_team: "Der Spieler gehört nicht zu diesem Team.",
  verletzt: "Verletzte nimmt der Vermittler nicht.",
  schon_beauftragt: "Der Vermittler ist schon beauftragt.",
  zu_viele: "Höchstens drei Aufträge gleichzeitig.",
  kein_marktwert: "Für diesen Spieler gibt es keinen Marktwert.",
};

export default function VermittlerKasten(props: {
  name: string;
  angebot: VermittlerAngebotAnzeige | null;
  auftrag: VermittlerAuftragAnzeige | null;
  anzahl: number;
  max: number;
  verletzt: boolean;
  darfVerwalten: boolean;
  busy: boolean;
  onBeauftragen: () => void;
  onZurueck: () => void;
}) {
  const { angebot, auftrag } = props;
  const voll = props.anzahl >= props.max;
  const prozent = (f: number) => Math.round(f * 100);
  if (auftrag) {
    return (
      <div className="vorst ok" data-testid="tm-vermittler-beauftragt">
        <b>Vermittler beauftragt</b>
        <small>
          Im nächsten Fenster sucht er ein Team, das {props.name} wirklich nimmt{auftrag.preisMin != null && auftrag.preisMax != null ? `, heute ${betragC(auftrag.preisMin)} bis ${betragC(auftrag.preisMax)}` : ""}. Findet sich keins, bleibt er hier.
        </small>
        <div className="akt">
          <button type="button" className="knopf" disabled={!props.darfVerwalten || props.busy} onClick={props.onZurueck} data-testid="tm-vermittler-zurueck">Auftrag zurücknehmen</button>
        </div>
      </div>
    );
  }
  if (!angebot) return null;
  return (
    <div className="vorst vermittler" data-testid="tm-vermittler" title={`Der Vermittler bietet ${props.name} im nächsten Fenster (Saisonmitte oder Saisonende) den KI-Teams an, zu einem Preis am unteren Ende des Marktwerts (heute ${betragC(angebot.mwFix)}). Er geht nur zu einem Team, das Bedarf UND Geld hat und ihn wirklich kauft. Keine Garantie: Findet sich keins, bleibt der Spieler.`}>
      <b>Spielervermittler: {betragC(angebot.preisMin)} bis {betragC(angebot.preisMax)}</b>
      <small>
        {prozent(angebot.faktorMin)} bis {prozent(angebot.faktorMax)} % des Marktwerts ({de(angebot.restSaisons, 0)} {angebot.restSaisons === 1 ? "Saison" : "Saisons"} Vertrag). Sucht im nächsten Fenster ein Team, das ihn wirklich nimmt. Keine Garantie.
      </small>
      <div className="akt">
        <button
          type="button"
          className={`knopf${props.verletzt || voll ? " zu" : ""}`}
          disabled={!props.darfVerwalten || props.verletzt || voll || props.busy}
          title={props.verletzt ? VERMITTLER_GRUND.verletzt : voll ? VERMITTLER_GRUND.zu_viele : undefined}
          onClick={props.onBeauftragen}
          data-testid="tm-vermittler-knopf"
        >
          Spielervermittler
        </button>
      </div>
    </div>
  );
}
