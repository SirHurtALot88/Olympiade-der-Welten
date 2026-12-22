"use client";

import type { AbloeseAnzeige } from "@/lib/market/abloese-modell";
import { pronomen } from "@/lib/text/pronomen";

import { betragC, de } from "./tm-format";
import VermittlerKasten, { gegenKaufpreis, type VermittlerAngebotAnzeige, type VermittlerAuftragAnzeige } from "./VermittlerKasten";

/**
 * VERKAUFEN, ZWEI WEGE (Chris 22.12.: „ich verstehe den ganzen rechenweg nicht“): Marktwert und Kaufpreis, darunter nur die zwei Wege, die es
 * wirklich gibt, jeder mit seinem eigenen Betrag und dem Unterschied zum Kaufpreis: der Spielervermittler (schnell) und selbst verkaufen
 * (Transferliste oder Angebot, „Verkaufswert heute“). Kein Sofortverkauf und kein Rechenweg mit Abzügen. Eine Stelle für Verkaufsseite und
 * Verkaufsfenster; reine Anzeige, alle Zahlen kommen vom Server.
 */
export type PreisGrund = { art: string; text: string; prozent: number };

const GRUND_TEXT: Record<string, string> = {
  bracket: "Platz in der Rangliste",
  vertrag: "Vertrag läuft bald aus",
  abgabedruck: "Kader zu voll",
  nachfrage: "Nachfrage",
  wechselwunsch: "Wechselwunsch",
};

/** Die Abweichungen des Verkaufswerts vom Marktwert als kurze Gründe mit Prozent; 0 % wird nicht genannt. */
export function preisGruendeAus(abloese: AbloeseAnzeige | null | undefined): PreisGrund[] {
  if (!abloese || abloese.abloesefrei) return [];
  return Object.entries(abloese.faktoren)
    .map(([art, faktor]) => ({ art, text: GRUND_TEXT[art] ?? art, prozent: Math.round((Number(faktor) - 1) * 100) }))
    .filter((grund) => grund.prozent !== 0);
}

export default function VerkaufsWege(props: {
  name: string;
  gender?: string | null;
  marktwert: number | null;
  kaufpreis: number | null;
  abloese: AbloeseAnzeige | null | undefined;
  vertragBis: number | null;
  /** „zur Saisonmitte (Spieltag 10)“ bzw. „zum Saisonwechsel“; `null` = das Fenster ist jetzt offen. */
  wechselZeit: string | null;
  vermittler: {
    regelAktiv: boolean;
    angebot: VermittlerAngebotAnzeige | null;
    auftrag: VermittlerAuftragAnzeige | null;
    anzahl: number;
    max: number;
    busy: boolean;
    beauftragen: () => void;
    zurueck: () => void;
  } | null;
  verletzt: boolean;
  darfVerwalten: boolean;
}) {
  const pr = pronomen(props.gender);
  const { abloese, kaufpreis } = props;
  const verkaufswert = abloese && !abloese.abloesefrei ? abloese.richtpreis : null;
  const gruende = preisGruendeAus(abloese);
  const unterschied = verkaufswert != null ? gegenKaufpreis(verkaufswert, verkaufswert, kaufpreis) : null;
  const v = props.vermittler;
  return (
    <>
      <div className="fw" data-testid="tm-verkauf-werte">
        <div className="z" title={`Was ${props.name} heute wert ist: aus Stärke, Leistung, Alter und Potenzial.`}><span>Marktwert</span><b className="t">{betragC(props.marktwert)}</b></div>
        <div className="z" title={`So viel hast du für ${pr.ihn} bezahlt.`}><span>Gekauft für</span><b className="t">{betragC(kaufpreis)}</b></div>
      </div>
      {v?.regelAktiv ? (
        <VermittlerKasten
          name={props.name}
          gender={props.gender}
          angebot={v.angebot}
          vertragBis={props.vertragBis}
          kaufpreis={kaufpreis}
          wechselZeit={props.wechselZeit}
          auftrag={v.auftrag}
          anzahl={v.anzahl}
          max={v.max}
          verletzt={props.verletzt}
          darfVerwalten={props.darfVerwalten}
          busy={v.busy}
          onBeauftragen={v.beauftragen}
          onZurueck={v.zurueck}
        />
      ) : null}
      {abloese ? (
        <div className="vorst vk-weg" data-testid="tm-weg-selbst" title={`Verkaufswert heute ist der Marktwert, angepasst an die Vertragslage: so viel zahlen Klubs ungefähr. ${props.name} kommt dafür auf die Transferliste, oder du wartest auf ein Angebot.`}>
          <span className="vk-weg-kopf"><b>Selbst verkaufen</b><em>Transferliste oder Angebot</em></span>
          <strong className="t">{abloese.abloesefrei ? "ablösefrei" : `etwa ${betragC(verkaufswert)}`}</strong>
          {unterschied ? <small className={`t ${unterschied.minus ? "minus" : "plus"}`}>{unterschied.text}</small> : null}
          <small data-testid="tm-verkaufswert-gruende">
            {abloese.abloesefrei
              ? "Der Vertrag ist ausgelaufen: Es kommt kein Geld zurück."
              : `Verkaufswert heute${gruende.length ? `: ${gruende.map((g) => `${g.text} ${g.prozent > 0 ? "+" : "−"}${de(Math.abs(g.prozent), 0)} %`).join(" · ")}` : ": gleich dem Marktwert"}`}
          </small>
        </div>
      ) : null}
    </>
  );
}
