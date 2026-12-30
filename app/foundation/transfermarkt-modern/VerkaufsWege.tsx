"use client";

import { TransferlisteKnopf } from "@/app/foundation/transferliste/TransferlisteMarke";
import type { GameState } from "@/lib/data/olyDataTypes";
import { transferlisteMarkenText, transferlisteStandFuer } from "@/lib/foundation/transferliste-anzeige";
import type { AbloeseAnzeige } from "@/lib/market/abloese-modell";
import { pronomen } from "@/lib/text/pronomen";

import { VerkaufsVorschauKarte } from "@/app/foundation/abschluss/AbschlussKarte";
import { abschlussAktiv } from "@/lib/market/abschluss-bestaetigung";
import { verkaufsVorschauFuer } from "@/lib/market/abschluss-profil";
import { ratenAnteilDerSaison } from "@/lib/finance/abloese-raten";

import type { VermittlerBieterAnsicht } from "@/lib/market/vermittler-ansicht";
import { marktGrundText } from "@/lib/market/transfermarkt-gruende";

import { betragC, de } from "./tm-format";
import VermittlerBieterWege from "./VermittlerBieterWege";
import VermittlerKasten, { VERMITTLER_GRUND, chanceText, gegenKaufpreis, type VerkaufsWegeAnzeige, type VermittlerAngebotAnzeige, type VermittlerAuftragAnzeige, type VermittlerImPostfach } from "./VermittlerKasten";

/**
 * VERKAUFEN, ZWEI WEGE (Chris 22.12.: „ich verstehe den ganzen rechenweg nicht“): Marktwert und Kaufpreis, darunter nur die zwei Wege, die es
 * wirklich gibt, jeder mit seinem eigenen Betrag und dem Unterschied zum Kaufpreis: der Spielervermittler (schnell) und selbst verkaufen
 * (Transferliste oder Angebot, „Verkaufswert heute“). Kein Sofortverkauf und kein Rechenweg mit Abzügen. Eine Stelle für Verkaufsseite und
 * Verkaufsfenster; reine Anzeige, alle Zahlen kommen vom Server.
 */
export type PreisGrund = { art: string; prozent: number };

/** Die Abweichungen des Verkaufswerts vom Marktwert, 0 % wird nicht genannt. */
export function preisGruendeAus(abloese: AbloeseAnzeige | null | undefined): PreisGrund[] {
  if (!abloese || abloese.abloesefrei) return [];
  return Object.entries(abloese.faktoren)
    .map(([art, faktor]) => ({ art, prozent: Math.round((Number(faktor) - 1) * 100) }))
    .filter((grund) => grund.prozent !== 0);
}

/** „8 % unter Marktwert, weil der Vertrag nach dieser Saison ausläuft“ (Chris 22.12.: kein Kürzel, ein Satz). */
export function verkaufswertSatz(abloese: AbloeseAnzeige, gender?: string | null): string {
  const pr = pronomen(gender);
  const prozent = abloese.marktwert > 0 ? Math.round((abloese.richtpreis / abloese.marktwert - 1) * 100) : 0;
  const weil: Record<string, string> = {
    bracket: `${pr.er} in der Rangliste dort steht, wo so bezahlt wird`,
    vertrag: abloese.restSaisons <= 1 ? "der Vertrag nach dieser Saison ausläuft" : "der Vertrag nur noch kurz läuft",
    abgabedruck: "dein Kader zu voll ist",
    nachfrage: `mehrere Klubs ${pr.ihn} wollen`,
    wechselwunsch: `${pr.er} weg will`,
  };
  if (prozent === 0) return "so viel wie der Marktwert";
  // Nur die Gruende in Richtung des Ergebnisses; der staerkste zuerst, hoechstens zwei.
  const gruende = preisGruendeAus(abloese)
    .filter((g) => Math.sign(g.prozent) === Math.sign(prozent) && weil[g.art])
    .sort((x, y) => Math.abs(y.prozent) - Math.abs(x.prozent))
    .slice(0, 2)
    .map((g) => weil[g.art]);
  return `${de(Math.abs(prozent), 0)} % ${prozent < 0 ? "unter" : "über"} Marktwert${gruende.length ? `, weil ${gruende.join(" und ")}` : ""}`;
}

/** Stempel `abschlussBestaetigung`: das „Annehmen“ beim Vermittler-Angebot ist die Bestätigung, darum steht dort das Profil. */
function vermittlerVorschau(liste: { gameState: GameState; playerId: string } | null | undefined, auftrag: VermittlerAuftragAnzeige | null | undefined) {
  const da = auftrag?.mitZusage ? auftrag.imPostfach : null;
  if (!liste || da?.status !== "offen" || !abschlussAktiv(liste.gameState)) return null;
  const vorgang = liste.gameState.seasonState.angebote?.find((a) => a.id === da.angebotId);
  if (!vorgang) return null;
  return verkaufsVorschauFuer(liste.gameState, vorgang.verkaeuferTeamId, liste.playerId, {
    klubId: vorgang.kaeuferTeamId,
    betrag: vorgang.betrag,
    vermittler: vorgang.vermittler,
    raten: vorgang.raten,
    sofort: vorgang.sofort,
  });
}

/** Kommt die Ablöse in Raten, wie viel davon in dieser Saison (sonst `null`): damit „Kasse danach“ zur Rechnung passt. */
function diesesJahr(liste: { gameState: GameState } | null | undefined, da: VermittlerImPostfach | null | undefined): number | null {
  if (!liste || da?.status !== "offen") return null;
  const vorgang = liste.gameState.seasonState.angebote?.find((a) => a.id === da.angebotId);
  if (!vorgang) return null;
  const jetzt = ratenAnteilDerSaison(liste.gameState, { betrag: vorgang.betrag, raten: vorgang.raten, sofort: vorgang.sofort }).dieseSaison;
  return jetzt < vorgang.betrag ? jetzt : null;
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
    /** VERKAUFSWEGE: Chancen und Preisrahmen beider Wege. */
    wege?: VerkaufsWegeAnzeige | null;
    auftrag: VermittlerAuftragAnzeige | null;
    anzahl: number;
    max: number;
    busy: boolean;
    /** Ablehnung bzw. Fehler der letzten Aktion, direkt beim Vermittler. */
    meldung?: string | null;
    beauftragen: (mindestPreis?: number) => void;
    /** Stempel `vermittlerBieter`. */
    bieter?: VermittlerBieterAnsicht | null;
    /** Server-Grund, warum er gerade nicht losgeschickt werden kann. */
    sperre?: string | null;
    zurueck: () => void;
    /** Stempel `vermittlerAngebot`: erst Angebot, dann Annehmen. */
    mitZusage?: boolean;
    antworte: (antwort: "annehmen" | "ablehnen", angebot: VermittlerImPostfach) => void;
  } | null;
  verletzt: boolean;
  darfVerwalten: boolean;
  /** Der Knopf „Auf die Transferliste“ sitzt im Kasten „Selbst verkaufen“; ohne `onOeffnen` (nur ansehen) nur der Stand. */
  transferliste?: { gameState: GameState; playerId: string; onOeffnen: (() => void) | undefined } | null;
}) {
  const pr = pronomen(props.gender);
  const { abloese, kaufpreis } = props;
  const verkaufswert = abloese && !abloese.abloesefrei ? abloese.richtpreis : null;
  const liste = props.transferliste ? transferlisteStandFuer(props.transferliste.gameState, props.transferliste.playerId) : null;
  const unterschied = verkaufswert != null ? gegenKaufpreis(verkaufswert, verkaufswert, kaufpreis) : null;
  const v = props.vermittler;
  const vorschau = vermittlerVorschau(props.transferliste, v?.auftrag);
  const wege = !abloese?.abloesefrei ? (v?.wege ?? null) : null;
  const meldung = v?.meldung ? <div className="hin w" role="alert" data-testid="tm-vermittler-meldung">{v.meldung}</div> : null;
  // VERMITTLER_BIETER (27.12.): ein Weg-Wähler statt der zwei Preiskästen, damit nur eine Rechnung Zahlen nennt.
  if (v?.regelAktiv && v.bieter && !abloese?.abloesefrei) {
    return (
      <>
      {meldung}
      <VermittlerBieterWege
        name={props.name}
        gender={props.gender}
        ansicht={v.bieter}
        imPostfach={v.auftrag?.imPostfach ?? null}
        kaufpreis={kaufpreis}
        dieseSaison={diesesJahr(props.transferliste, v.auftrag?.imPostfach)}
        gameState={props.transferliste?.gameState ?? null}
        playerId={props.transferliste?.playerId ?? null}
        onTransferliste={props.transferliste?.onOeffnen}
        wechselZeit={props.wechselZeit}
        anzahl={v.anzahl}
        max={v.max}
        verletzt={props.verletzt}
        darfVerwalten={props.darfVerwalten}
        sperrGrund={v.sperre ? (VERMITTLER_GRUND[v.sperre] ?? marktGrundText(v.sperre)) : null}
        busy={v.busy}
        vorschau={vorschau ? <VerkaufsVorschauKarte vorschau={vorschau} /> : null}
        onLosschicken={(mindestPreis) => v.beauftragen(mindestPreis)}
        onZurueck={v.zurueck}
        onAntwort={v.antworte}
      />
      </>
    );
  }
  return (
    <>
      <div className="fw" data-testid="tm-verkauf-werte">
        <div className="z" title={`Was ${props.name} heute wert ist: aus Stärke, Leistung, Alter und Potenzial.`}><span>Marktwert</span><b className="t">{betragC(props.marktwert)}</b></div>
        <div className="z" title={`So viel hast du für ${pr.ihn} bezahlt.`}><span>Gekauft für</span><b className="t">{betragC(kaufpreis)}</b></div>
      </div>
      {meldung}
      {v?.regelAktiv ? (
        <VermittlerKasten
          name={props.name}
          gender={props.gender}
          angebot={v.angebot}
          wege={v.wege}
          vertragBis={props.vertragBis}
          kaufpreis={kaufpreis}
          wechselZeit={props.wechselZeit}
          auftrag={v.auftrag}
          vorschau={vorschau ? <VerkaufsVorschauKarte vorschau={vorschau} /> : null}
          anzahl={v.anzahl}
          max={v.max}
          verletzt={props.verletzt}
          darfVerwalten={props.darfVerwalten}
          busy={v.busy}
          onBeauftragen={() => v.beauftragen()}
          onZurueck={v.zurueck}
          mitZusage={v.mitZusage}
          onAntwort={v.antworte}
        />
      ) : null}
      {abloese || liste ? (
        <div className="vorst vk-weg" data-testid="tm-weg-selbst" title={`Verkaufswert heute ist der Marktwert, angepasst an die Vertragslage: so viel zahlen Klubs ungefähr. ${props.name} kommt dafür auf die Transferliste, oder du wartest auf ein Angebot.`}>
          <span className="vk-weg-kopf"><b>Selbst verkaufen</b><em>{wege ? "Transferliste: mehr Geld möglich, weniger sicher" : "Transferliste oder Angebot"}</em></span>
          {wege ? (
            <>
              <strong className="t">{betragC(wege.listeMin)} bis {betragC(wege.listeMax)}</strong>
              <small className={`t ${gegenKaufpreis(wege.listeMin, wege.listeMax, kaufpreis)?.minus ? "minus" : "plus"}`}>{gegenKaufpreis(wege.listeMin, wege.listeMax, kaufpreis)?.text}</small>
              <small data-testid="tm-liste-chance">{chanceText(wege.chanceListe)}</small>
              <small data-testid="tm-verkaufswert-gruende">Verkaufswert heute: {abloese ? verkaufswertSatz(abloese, props.gender) : ""}. Keine Gebühr.</small>
            </>
          ) : abloese ? (
            <>
              <strong className="t">{abloese.abloesefrei ? "ablösefrei" : `etwa ${betragC(verkaufswert)}`}</strong>
              {unterschied ? <small className={`t ${unterschied.minus ? "minus" : "plus"}`}>{unterschied.text}</small> : null}
              <small data-testid="tm-verkaufswert-gruende">
                {abloese.abloesefrei ? "Der Vertrag ist ausgelaufen: Es kommt kein Geld zurück." : `Verkaufswert heute: ${verkaufswertSatz(abloese, props.gender)}.`}
              </small>
            </>
          ) : null}
          {liste ? (
            <div className="akt" data-testid="tm-transferliste" title="Transferliste heißt „zu verkaufen“: andere Klubs sehen das und bieten in den Transferfenstern. Es verkauft nichts und kostet nichts.">
              {liste.gelistet ? <small>{transferlisteMarkenText(liste) + (liste.wunschpreis == null ? " · Preis offen" : "")}</small> : null}
              <TransferlisteKnopf gameState={props.transferliste!.gameState} playerId={props.transferliste!.playerId} onOeffnen={props.transferliste!.onOeffnen} className="knopf" />
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
