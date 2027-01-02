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
import { ABSCHIED_DAUER, verkaufTrifft } from "@/lib/morale/freundschaft-moral";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";
import KaderraengeListe from "./KaderraengeListe";
import { SAISON_MW_ERKLAERUNG } from "@/lib/market/transfermarkt-sale-factor";

import { pronomen } from "@/lib/text/pronomen";
import { betragC, jeSpieltag } from "./tm-format";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { SpielerLink } from "@/components/foundation/broadcast";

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
  /** Der Marktwert steht schon rechts bei den zwei Verkaufswegen (kein Wert doppelt). */
  ohneMarktwert?: boolean;
}) {
  const { subject, laufzeit } = props;
  return (
    <div>
      <div className="buehne-f" style={{ backgroundImage: `url(${einsatzlisteKulisseBild(props.besteDisziplin)})` }}>
        <SpielerBildUndFigur className="bf-paar" playerId={subject.playerId} name={subject.playerName} portraitUrl={props.bild} hoehe="calc(9.5 * var(--u))" />
        <div className="txt">
          <em><KlassenFarbTag className={subject.className} mitAchse={false} /> · {subject.race}</em>
          <h3><SpielerLink id={subject.playerId} als="span">{subject.playerName}</SpielerLink></h3>
        </div>
      </div>
      <div className="dsp">
        <h4>Vertrag heute</h4>
        <div className="gz"><span>Gehalt je Saison</span><b className="t">{betragC(props.gehalt)}<small>{betragC(jeSpieltag(props.gehalt), 2)} je Spieltag</small></b></div>
        <div className="gz"><span>Vertrag</span><b className="t"><VertragsEnde saison={props.vertragBis} />{laufzeit != null && vertragLaeuftAus(laufzeit) ? <small>läuft aus</small> : null}</b></div>
        {/* Zwei Marktwerte, zwei Namen (Chris-Meldung zuxbr3): der Verkauf rechnet gegen den zum Saisonende EINGEFRORENEN Saison-MW, das Profil zeigt den laufenden. */}
        {props.ohneMarktwert ? null : (
          <>
            <div className="gz" title={SAISON_MW_ERKLAERUNG} data-testid="tm-verkauf-saison-mw"><span>Saison-MW</span><b className="t">{betragC(props.mw)}</b></div>
            <div className="gz"><span>MW aktuell</span><b className="t">{betragC(props.mwAktuell ?? props.mw)}</b></div>
          </>
        )}
        {props.vkWeg ? null : <div className="gz"><span>Aktueller VK</span><b className="t">{betragC(props.preis)}</b></div>}
      </div>
    </div>
  );
}

/**
 * WEN ES TRIFFT (26.12.): eine Zeile, wessen Moral der Verkauf drückt. Dieselbe Funktion wie Moral-Buchung und KI
 * (`lib/morale/freundschaft-moral.ts`); ohne Freunde im Kader steht nichts da.
 */
export function AbschiedZeile(props: { gameState: UseMarketSellDerivationsInput["gameState"]; teamId: string; playerId: string }) {
  const { gameState, teamId, playerId } = props;
  const treffer = useMemo(() => verkaufTrifft(gameState as unknown as GameState, playerId, teamId), [gameState, teamId, playerId]);
  if (treffer.length === 0) return null;
  const punkte = (n: number) => `−${Math.abs(n).toLocaleString("de-DE")}`;
  const gezeigt = treffer.slice(0, 4);
  return (
    <div
      className="hin w"
      data-testid="tm-verkauf-freunde"
      title={`Moralpunkte, klingt über ${ABSCHIED_DAUER} Spieltage aus. Auch der Bonus für Freund oder Familie im Kader fällt weg.\n${treffer.map((t) => `${t.name} ${punkte(t.punkte)}`).join("\n")}`}
    >
      <b>Abschied kostet Moral:</b> {gezeigt.map((t) => `${t.name}${t.familie ? ` (${t.familie})` : t.stufe === "bund" ? " (Bund)" : ""} ${punkte(t.punkte)}`).join(", ")}
      {treffer.length > gezeigt.length ? ` und ${treffer.length - gezeigt.length} weitere` : ""}
    </div>
  );
}

/** „Kaderränge, wenn er geht“ (Verkaufsfenster und Einschätzung): dieselbe Rechnung wie der Reiter „Verkauf“ (`kaderraengeWennErGeht`, beste 6, Rang gegen die eigene Liga). */
export function KaderraengeWennErGeht(props: { gameState: UseMarketSellDerivationsInput["gameState"]; teamId: string; playerId: string }) {
  const { gameState, teamId, playerId } = props;
  const pr = pronomen(gameState.players?.find((p) => p.id === playerId));
  const raenge = useMemo(() => kaderraengeWennErGeht(gameState, teamId, playerId), [gameState, teamId, playerId]);
  const teams = useMemo(() => {
    const liga = getLeagueOf(gameState, teamId);
    return liga ? getLeagueTeamIds(gameState, liga).length : gameState.teams.length;
  }, [gameState, teamId]);
  if (raenge.length === 0) return null;
  return (
    <>
      <h4>Kaderränge, wenn der Spieler geht</h4>
      <KaderraengeListe gameState={gameState} wirkungen={raenge} teams={teams} testId="tm-verkauf-raenge" />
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

/** Die Meinung des Vorstands in einem Satz: Richtung aus denselben Zahlen wie die Einschätzung, dazu die zwei ersten Gründe. */
export function vorstandsSatz(coaching: BoardBilanzCoaching, gender?: string | null, ohneSofortPreis = false): { satz: string; details: string } | null {
  const zahlen = boardBilanzZahlen(coaching);
  if (!zahlen) return null;
  // Mit Spielervermittler gibt es keinen Sofortverkauf: Gruende ueber dessen Preis gelten nicht.
  const gilt = (g: string) => !ohneSofortPreis || !/netto|buyout|verkaufspreis/i.test(g);
  const dafuer = (coaching.reasonsToSell ?? []).filter(gilt);
  const dagegen = (coaching.reasonsToKeep ?? []).filter(gilt);
  // Werkstattdeutsch der Gruende im Satz ersetzen.
  const klar = (g: string) => g.replace("schwache lokale Score-Beiträge", "bisher wenig Punkte").replace("starke lokale Score-Beiträge", "bisher viele Punkte");
  const zwei = (liste: string[]) => (liste.length ? `: ${liste.slice(0, 2).map(klar).join(" und ")}` : "");
  const pr = pronomen(gender);
  const satz =
    zahlen.verkaufen >= zahlen.halten * 1.2 && zahlen.verkaufen > 0
      ? `Der Vorstand wäre für den Verkauf${zwei(dafuer)}.`
      : zahlen.halten >= zahlen.verkaufen * 1.2 && zahlen.halten > 0
        ? `Der Vorstand würde ${pr.ihn} lieber behalten${zwei(dagegen)}.`
        : `Der Vorstand ist unentschieden${dafuer.length && dagegen.length ? `: dafür spricht ${klar(dafuer[0])}, dagegen ${klar(dagegen[0])}` : ""}.`;
  const reaktion = coaching.boardReaction ? `${coaching.boardReaction.title}. ${coaching.boardReaction.description}` : "";
  const details = [
    dafuer.length ? `Dafür: ${dafuer.map(klar).join(", ")}.` : "",
    dagegen.length ? `Dagegen: ${dagegen.map(klar).join(", ")}.` : "",
    reaktion,
  ].filter(Boolean).join("\n");
  return { satz, details };
}

/** Der Satz im Verkaufsfenster (Chris 22.12.: ein Satz statt Balken und Schildchen). Reine Information: keine Sperre, keine Strafe. */
export function BoardBilanzZeile({ coaching, gender, ohneSofortPreis }: { coaching: BoardBilanzCoaching | null | undefined; gender?: string | null; ohneSofortPreis?: boolean }) {
  const meinung = coaching ? vorstandsSatz(coaching, gender, ohneSofortPreis) : null;
  if (!meinung) return null;
  return (
    <div className="vk-bilanz" data-testid="tm-verkauf-bilanz" title={meinung.details}>{meinung.satz}</div>
  );
}
