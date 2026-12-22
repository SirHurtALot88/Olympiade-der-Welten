"use client";

import { useEffect, useState } from "react";

import { pronomen } from "@/lib/text/pronomen";
import { betragC, de } from "./tm-format";

/**
 * SPIELERVERMITTLER (Chris 19.12., Stempel `spielervermittler`): zeigt die Preisspanne am unteren Ende des Marktwerts und beauftragt den Vermittler.
 * KEIN garantierter Verkauf (Chris 17:35): er sucht im naechsten Fenster einen echten Klub (KI-Team oder Ausland) mit Bedarf und Geld; findet er keins, bleibt der Spieler.
 * Reine Anzeige; die Zahlen kommen aus `/api/transfermarkt/sell-vermittler`.
 */
export type VermittlerAngebotAnzeige = {
  mwFix: number;
  faktorMin: number;
  faktorMax: number;
  preisMin: number;
  preisMax: number;
  restSaisons: number;
  /** Worauf sich die Prozente beziehen; ohne Angabe der Marktwert. */
  basis?: "marktwert" | "verkaufswert";
};

export type VermittlerAuftragAnzeige = {
  activePlayerId: string;
  preisMin?: number;
  preisMax?: number;
  faktorMin?: number;
  faktorMax?: number;
  /** Echte Klubs (KI-Teams und Ausland) mit Bedarf und Geld, beste zuerst (innerhalb eines Spieltags nach dem Beauftragen geholt). */
  angebote?: Array<{ teamId: string; teamName: string; preis: number }>;
  geprueftAm?: string | null;
};

/** „−17,1 bis −15,6 C gegen den Kaufpreis“; `null` ohne Kaufpreis. */
export function gegenKaufpreis(von: number, bis: number, kaufpreis: number | null | undefined): { text: string; minus: boolean } | null {
  if (kaufpreis == null || !Number.isFinite(kaufpreis)) return null;
  const zahl = (wert: number) => `${wert - kaufpreis >= 0 ? "+" : "−"}${de(Math.abs(wert - kaufpreis), 1)}`;
  const spanne = zahl(von) === zahl(bis) ? zahl(von) : `${zahl(von)} bis ${zahl(bis)}`;
  return { text: `${spanne} C gegen den Kaufpreis`, minus: bis < kaufpreis };
}

export const VERMITTLER_GRUND: Record<string, string> = {
  regel_aus: "Den Spielervermittler gibt es in diesem Spielstand nicht.",
    spieler_nicht_im_team: "Der Spieler gehört nicht zu diesem Team.",
  unverkaeuflich: "Unverkäuflich: Project Suicide gibt Nula nie her.",
  verletzt: "Verletzte nimmt der Vermittler nicht.",
  schon_beauftragt: "Der Vermittler ist schon beauftragt.",
  zu_viele: "Höchstens drei Aufträge gleichzeitig.",
  kein_marktwert: "Für diesen Spieler gibt es keinen Marktwert.",
};

export default function VermittlerKasten(props: {
  name: string;
  /** Geschlecht des Spielers für die Pronomen in den Texten. */
  gender?: string | null;
  angebot: VermittlerAngebotAnzeige | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  kaufpreis: number | null;
  /** „zur Saisonmitte (Spieltag 10)“; `null` = das Fenster ist jetzt offen, dann verkauft er sofort. */
  wechselZeit: string | null;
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
  const pr = pronomen(props.gender);
  const voll = props.anzahl >= props.max;
  const prozent = (f: number) => Math.round(f * 100);
  const [bestaetigen, setBestaetigen] = useState(false);
  useEffect(() => setBestaetigen(false), [props.name]);
  if (auftrag) {
    const liste = auftrag.angebote ?? [];
    return (
      <div className="vorst ok" data-testid="tm-vermittler-beauftragt">
        <b>{liste.length > 0 ? `Vermittler: ${liste.length} ${liste.length === 1 ? "Angebot" : "Angebote"} für ${props.name}` : "Vermittler beauftragt"}</b>
        {liste.length > 0 ? (
          <small data-testid="tm-vermittler-angebote">
            {liste.map((a) => `${a.teamName} ${betragC(a.preis)}`).join(" · ")}. Ausgeführt wird im nächsten Fenster, mit dem Team, das dann am meisten zahlt und kauft.
          </small>
        ) : (
          <small data-testid="tm-vermittler-keine-angebote">
            {auftrag.geprueftAm ? `Zurzeit hat kein Team Bedarf und Geld für ${pr.ihn}. Der Vermittler fragt bei jedem Spieltag neu.` : "Der Vermittler fragt die Teams bis zum nächsten Spieltag."} Findet sich bis zum Fenster keins, bleibt {pr.er} hier.
          </small>
        )}
        <div className="akt">
          <button type="button" className="knopf" disabled={!props.darfVerwalten || props.busy} onClick={props.onZurueck} data-testid="tm-vermittler-zurueck">Auftrag zurücknehmen</button>
        </div>
      </div>
    );
  }
  if (!angebot) return null;
  const jetzt = props.wechselZeit == null;
  const unterschied = gegenKaufpreis(angebot.preisMin, angebot.preisMax, props.kaufpreis);
  const aufVerkaufswert = angebot.basis === "verkaufswert";
  const anteil = aufVerkaufswert ? "des Verkaufswerts" : "des Marktwerts";
  const erklaerung = `Der Vermittler ist der schnelle, bequeme Weg und zahlt deshalb weniger (${prozent(angebot.faktorMin)} bis ${prozent(angebot.faktorMax)} % ${anteil}). ${pr.Er} geht nur zu einem Klub, der ${pr.ihn} braucht und bezahlen kann; findet sich keiner, bleibt ${pr.er} hier.`;
  return (
    <div className="vorst vk-weg vermittler" data-testid="tm-vermittler" title={erklaerung}>
      <span className="vk-weg-kopf"><b>Spielervermittler</b><em>schnell und bequem</em></span>
      <strong className="t">{betragC(angebot.preisMin)} bis {betragC(angebot.preisMax)}</strong>
      {unterschied ? <small className={`t ${unterschied.minus ? "minus" : "plus"}`}>{unterschied.text}</small> : null}
      <small>
        {prozent(angebot.faktorMin)} bis {prozent(angebot.faktorMax)} % {anteil}. {jetzt ? "Verkauft sofort an einen Klub, der zahlt." : `Er sucht einen Klub, ${pr.er} geht ${props.wechselZeit}.`} Keine Garantie.
      </small>
      <div className="akt">
        {bestaetigen ? (
          <>
            <button type="button" className="knopf rot" disabled={props.busy} onClick={() => { setBestaetigen(false); props.onBeauftragen(); }} data-testid="tm-vermittler-bestaetigen">Ja, jetzt verkaufen</button>
            <button type="button" className="knopf" onClick={() => setBestaetigen(false)}>Zurück</button>
          </>
        ) : (
          <button
            type="button"
            className={`knopf${props.verletzt || voll ? " zu" : ""}`}
            disabled={!props.darfVerwalten || props.verletzt || voll || props.busy}
            title={props.verletzt ? VERMITTLER_GRUND.verletzt : voll ? VERMITTLER_GRUND.zu_viele : undefined}
            onClick={jetzt ? () => setBestaetigen(true) : props.onBeauftragen}
            data-testid="tm-vermittler-knopf"
          >
            {jetzt ? "Jetzt verkaufen lassen" : "Vermittler beauftragen"}
          </button>
        )}
      </div>
    </div>
  );
}
