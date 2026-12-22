"use client";

import { useMemo } from "react";

import SpielerBildUndFigur from "@/app/foundation/shared/SpielerBildUndFigur";
import { vertragLaeuftAus } from "@/lib/contracts/vertragslaufzeit";
import { baueVerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { TransfermarktSellPreviewSubject, TransfermarktSellSummary, UseMarketSellDerivationsInput } from "@/lib/foundation/tabs/use-market-sell-derivations";
import { classifySellReasonCategory } from "@/app/foundation/transfermarkt-v2/transfer-sell-view-labels";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import { kaderraengeWennErGeht } from "@/lib/market/abgang-kaderraenge";
import { SAISON_MW_ERKLAERUNG } from "@/lib/market/transfermarkt-sale-factor";

import { pronomen } from "@/lib/text/pronomen";
import { betragC, jeSpieltag, rangText } from "./tm-format";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";

/**
 * GEMEINSAME LESE-SEITE von Verkaufsfenster (`VerkaufsTisch`) und Verkaufs-Einschätzung (`VerkaufsEinschaetzung`, 07.12.): beide zeigen
 * denselben Spieler mit denselben Zahlen — Vorschau des Servers (`/api/transfermarkt/sell`, dryRun) und Verhandlungs-Info
 * (`baueVerhandlungsInfo`). Hier wird nichts gerechnet, nur gelesen und angeordnet; keine zweite Abschrift der linken Spalte.
 */
export function useVerkaufsKontext(args: {
  subject: TransfermarktSellPreviewSubject;
  preview: TransfermarktSellSummary | null;
  gameState: UseMarketSellDerivationsInput["gameState"];
  teamId: string;
}) {
  const { subject, preview, gameState, teamId } = args;
  const player = gameState.players.find((p) => p.id === subject.playerId) ?? null;
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === subject.playerId) ?? null;
  const info = useMemo(
    () => (player && teamId ? baueVerhandlungsInfo({ gameState, viewerTeamId: teamId, player, rosterEntry: eintrag }) : null),
    [gameState, teamId, player, eintrag],
  );
  const besteDisziplin = Object.entries(player?.disciplineRatings ?? {}).sort((a, b) => Number(b[1] ?? 0) - Number(a[1] ?? 0))[0]?.[0] ?? "hockey";
  const bild = player ? getPlayerPortraitBrowserUrl(player.id, player.portraitUrl ?? null, player.portraitPath ?? null) ?? subject.portraitUrl ?? null : subject.portraitUrl ?? null;
  return {
    player,
    eintrag,
    info,
    besteDisziplin,
    bild,
    gehalt: preview?.activePlayer?.salary ?? eintrag?.salary ?? null,
    laufzeit: preview?.activePlayer?.contractLength ?? eintrag?.contractLength ?? null,
    vertragBis: vertragsEndSaisonFuerSpieler(gameState, subject.playerId, teamId),
    mw: preview?.marketValueReference ?? null,
    preis: preview?.salePrice ?? null,
  };
}

/** Linke Spalte beider Fenster: Bühne (Porträt UND Figur) und „Vertrag heute“. */
export function VerkaufsSpielerSpalte(props: {
  subject: TransfermarktSellPreviewSubject;
  besteDisziplin: string;
  bild: string | null;
  gehalt: number | null;
  laufzeit: number | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  mw: number | null;
  mwAktuell: number | null;
  preis: number | null;
  /** VK_WEG (Stempel `vkWeg`): kein „Aktueller VK“, der Preis steht im Fenster als Ablöse. */
  vkWeg?: boolean;
}) {
  const { subject, laufzeit } = props;
  return (
    <div>
      <div className="buehne-f" style={{ backgroundImage: `url(${einsatzlisteKulisseBild(props.besteDisziplin)})` }}>
        <SpielerBildUndFigur className="bf-paar" playerId={subject.playerId} name={subject.playerName} portraitUrl={props.bild} hoehe="calc(9.5 * var(--u))" />
        <div className="txt">
          <em><KlassenFarbTag className={subject.className} mitAchse={false} /> · {subject.race}</em>
          <h3>{subject.playerName}</h3>
        </div>
      </div>
      <div className="dsp">
        <h4>Vertrag heute</h4>
        <div className="gz"><span>Gehalt je Saison</span><b className="t">{betragC(props.gehalt)}<small>{betragC(jeSpieltag(props.gehalt), 2)} je Spieltag</small></b></div>
        <div className="gz"><span>Vertrag</span><b className="t"><VertragsEnde saison={props.vertragBis} />{laufzeit != null && vertragLaeuftAus(laufzeit) ? <small>läuft aus</small> : null}</b></div>
        {/* Zwei Marktwerte, zwei Namen (Chris-Meldung zuxbr3): der Verkauf rechnet gegen den zum Saisonende EINGEFRORENEN Saison-MW, das Profil zeigt den laufenden. */}
        <div className="gz" title={SAISON_MW_ERKLAERUNG} data-testid="tm-verkauf-saison-mw"><span>Saison-MW</span><b className="t">{betragC(props.mw)}</b></div>
        <div className="gz"><span>MW aktuell</span><b className="t">{betragC(props.mwAktuell ?? props.mw)}</b></div>
        {props.vkWeg ? null : <div className="gz"><span>Aktueller VK</span><b className="t">{betragC(props.preis)}</b></div>}
      </div>
    </div>
  );
}

/** „Kaderränge, wenn er geht“ (Verkaufsfenster und Einschätzung): dieselbe Rechnung wie der Reiter „Verkauf“ (`kaderraengeWennErGeht`, beste 6, Rang gegen die eigene Liga). */
export function KaderraengeWennErGeht(props: { gameState: UseMarketSellDerivationsInput["gameState"]; teamId: string; playerId: string }) {
  const { gameState, teamId, playerId } = props;
  const pr = pronomen(gameState.players?.find((p) => p.id === playerId));
  const raenge = useMemo(() => kaderraengeWennErGeht(gameState, teamId, playerId), [gameState, teamId, playerId]);
  const disziplinNamen = useMemo(() => Object.fromEntries((gameState.disciplines ?? []).map((d) => [d.id, d.name] as const)), [gameState.disciplines]);
  if (raenge.length === 0) return null;
  return (
    <>
      <h4>Kaderränge, wenn {pr.er} geht</h4>
      <div className="rw" data-testid="tm-verkauf-raenge">
        {raenge.filter((w) => w.nachherBest !== w.vorher).slice(0, 8).map((w) => (
          <div key={w.disziplinId}><span>{disziplinNamen[w.disziplinId] ?? w.disziplinId}</span><b className="t">{w.vorher}. → <span className="minus">{rangText(w.nachherBest, w.nachherSchlecht)}</span></b></div>
        ))}
        {raenge.every((w) => w.nachherBest === w.vorher) ? <div style={{ gridColumn: "1 / -1" }}><span>Kein Rang ändert sich.</span></div> : null}
      </div>
    </>
  );
}

/**
 * BOARD-BILANZ (Zahlen): die EINE Stelle, die aus dem Coaching der Verkaufs-Vorschau „Verkaufen X · Halten Y“ und den Anteil für den
 * Balken macht. Die Einschätzung (Spalte „Dafür/Dagegen“) und die Zeile im Verkaufsfenster lesen beide hier; nichts wird neu bewertet.
 */
export type BoardBilanzCoaching = NonNullable<TransfermarktSellSummary["coaching"]>;
export function boardBilanzZahlen(coaching: BoardBilanzCoaching | null | undefined): { verkaufen: number; halten: number; anteil: number } | null {
  if (!coaching || (coaching.sellIntentScore == null && coaching.keepIntentScore == null)) return null;
  const verkaufen = coaching.sellIntentScore ?? 0;
  const halten = coaching.keepIntentScore ?? 0;
  const anteil = verkaufen + halten > 0 ? Math.round((verkaufen / (verkaufen + halten)) * 1000) / 10 : 50;
  return { verkaufen, halten, anteil };
}

/** Kategorie-Tags einer Seite: dieselbe Einordnung wie in der Einschätzung (`classifySellReasonCategory`), je Kategorie einmal mit Anzahl. */
function kategorieTags(gruende: string[]): { kategorie: string; anzahl: number }[] {
  const zaehler = new Map<string, number>();
  for (const g of gruende) {
    const k = classifySellReasonCategory(g);
    zaehler.set(k, (zaehler.get(k) ?? 0) + 1);
  }
  return [...zaehler.entries()].map(([kategorie, anzahl]) => ({ kategorie, anzahl }));
}

/**
 * Kompakte Zeile „Board-Bilanz: Verkaufen X · Halten Y“ im Verkaufsfenster (zurück seit 07.12., Chris „ok“). Reine Information: keine
 * Sperre, keine Bremse, keine Strafe. Neutrale Marker (`--acht` für Verkaufen, `--gast` für Halten), kein Grün/Amber/Rot.
 */
export function BoardBilanzZeile({ coaching }: { coaching: BoardBilanzCoaching | null | undefined }) {
  const zahlen = boardBilanzZahlen(coaching);
  if (!coaching || !zahlen) return null;
  const dafuer = kategorieTags(coaching.reasonsToSell ?? []);
  const dagegen = kategorieTags(coaching.reasonsToKeep ?? []);
  return (
    <div className="vk-bilanz" data-testid="tm-verkauf-bilanz">
      <div className="vk-bilanz-kopf">
        <span>Board-Bilanz:</span>
        <span className="bz-v"><i />Verkaufen <b className="t">{zahlen.verkaufen}</b></span>
        <span className="bz-h"><i />Halten <b className="t">{zahlen.halten}</b></span>
      </div>
      <div className="chance" role="img" aria-label={`Verkaufs-Gewichtung ${zahlen.verkaufen} zu ${zahlen.halten}`}>
        <i className="bz-v" style={{ flexBasis: `${zahlen.anteil}%` }} />
        <i className="bz-h" style={{ flexBasis: `${100 - zahlen.anteil}%` }} />
      </div>
      {dafuer.length || dagegen.length ? (
        <div className="vk-bilanz-tags">
          {dafuer.map((t) => <small key={`v-${t.kategorie}`} className="bz-v" title="Spricht für den Verkauf">Dafür · {t.kategorie}{t.anzahl > 1 ? ` ×${t.anzahl}` : ""}</small>)}
          {dagegen.map((t) => <small key={`h-${t.kategorie}`} className="bz-h" title="Spricht fürs Halten">Dagegen · {t.kategorie}{t.anzahl > 1 ? ` ×${t.anzahl}` : ""}</small>)}
        </div>
      ) : null}
    </div>
  );
}
