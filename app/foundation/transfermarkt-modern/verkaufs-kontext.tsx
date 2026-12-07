"use client";

import { useMemo } from "react";

import SpielerBildUndFigur from "@/app/foundation/shared/SpielerBildUndFigur";
import { vertragLaeuftAus } from "@/lib/contracts/vertragslaufzeit";
import { baueVerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { TransfermarktSellPreviewSubject, TransfermarktSellSummary, UseMarketSellDerivationsInput } from "@/lib/foundation/tabs/use-market-sell-derivations";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import { kaderraengeWennErGeht } from "@/lib/market/abgang-kaderraenge";
import { SAISON_MW_ERKLAERUNG } from "@/lib/market/transfermarkt-sale-factor";

import { betragC, jeSpieltag, rangText } from "./tm-format";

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
  mw: number | null;
  mwAktuell: number | null;
  preis: number | null;
}) {
  const { subject, laufzeit } = props;
  return (
    <div>
      <div className="buehne-f" style={{ backgroundImage: `url(${einsatzlisteKulisseBild(props.besteDisziplin)})` }}>
        <SpielerBildUndFigur className="bf-paar" playerId={subject.playerId} name={subject.playerName} portraitUrl={props.bild} hoehe="calc(9.5 * var(--u))" />
        <div className="txt">
          <em>{subject.className} · {subject.race}</em>
          <h3>{subject.playerName}</h3>
        </div>
      </div>
      <div className="dsp">
        <h4>Vertrag heute</h4>
        <div className="gz"><span>Gehalt je Saison</span><b className="t">{betragC(props.gehalt)}<small>{betragC(jeSpieltag(props.gehalt), 2)} je Spieltag</small></b></div>
        <div className="gz"><span>Restlaufzeit</span><b className="t">{laufzeit == null ? "—" : vertragLaeuftAus(laufzeit) ? "läuft aus" : `${laufzeit} ${laufzeit === 1 ? "Saison" : "Saisons"}`}</b></div>
        {/* Zwei Marktwerte, zwei Namen (Chris-Meldung zuxbr3): der Verkauf rechnet gegen den zum Saisonende EINGEFRORENEN Saison-MW, das Profil zeigt den laufenden. */}
        <div className="gz" title={SAISON_MW_ERKLAERUNG} data-testid="tm-verkauf-saison-mw"><span>Saison-MW</span><b className="t">{betragC(props.mw)}</b></div>
        <div className="gz"><span>MW aktuell</span><b className="t">{betragC(props.mwAktuell ?? props.mw)}</b></div>
        <div className="gz"><span>Aktueller VK</span><b className="t">{betragC(props.preis)}</b></div>
      </div>
    </div>
  );
}

/** „Kaderränge, wenn er geht“ (Verkaufsfenster und Einschätzung): dieselbe Rechnung wie der Reiter „Verkauf“ (`kaderraengeWennErGeht`, beste 6, Rang gegen die eigene Liga). */
export function KaderraengeWennErGeht(props: { gameState: UseMarketSellDerivationsInput["gameState"]; teamId: string; playerId: string }) {
  const { gameState, teamId, playerId } = props;
  const raenge = useMemo(() => kaderraengeWennErGeht(gameState, teamId, playerId), [gameState, teamId, playerId]);
  const disziplinNamen = useMemo(() => Object.fromEntries((gameState.disciplines ?? []).map((d) => [d.id, d.name] as const)), [gameState.disciplines]);
  if (raenge.length === 0) return null;
  return (
    <>
      <h4>Kaderränge, wenn er geht</h4>
      <div className="rw" data-testid="tm-verkauf-raenge">
        {raenge.filter((w) => w.nachherBest !== w.vorher).slice(0, 8).map((w) => (
          <div key={w.disziplinId}><span>{disziplinNamen[w.disziplinId] ?? w.disziplinId}</span><b className="t">{w.vorher}. → <span className="minus">{rangText(w.nachherBest, w.nachherSchlecht)}</span></b></div>
        ))}
        {raenge.every((w) => w.nachherBest === w.vorher) ? <div style={{ gridColumn: "1 / -1" }}><span>Kein Rang ändert sich.</span></div> : null}
      </div>
    </>
  );
}
