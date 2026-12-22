/**
 * TRANSFERLISTE IM MARKT (Scheibe TL1, 19.12., `docs/regeln/transferliste.md`): die gelisteten Spieler FREMDER Teams als Zeilen der Marktsuche
 * samt Spalte „Schnäppchen“ (Richtpreis ÷ Marktwert, aus `abloeseFuer`). EINE Rechenstelle fuer Feed und Test; die Oberflaeche rechnet nichts nach.
 *
 * Schnaeppchen = Richtpreis ÷ Marktwert. Unter 1,00 ist der Spieler guenstiger als sein Marktwert (kurzer Vertrag, schwache Leistung in seiner
 * Stufe), ueber 1,00 teurer. Freie Spieler kosten den Marktwert, also 1,00; die Spalte zeigt dort nichts.
 * NUR ANZEIGE: gekauft wird in dieser Scheibe nichts ueber die Liste (Angebote an Teams kommen mit V1/V7a).
 */
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { endSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { abloeseFuer, abloeseHoverText } from "@/lib/market/abloese-modell";
import { TRANSFERLISTE_GRUND_TEXT, alleTransferlisten, gueltigerWunschpreis, listenEintragFuer, transferlisteAktiv, transferlisteMaxFuer, type TransferlisteEintrag } from "@/lib/market/transferliste";

export type TransferlisteMarktInfo = {
  teamId: string;
  teamName: string;
  teamKuerzel: string;
  /** Kader-Eintrag, nur zur Zuordnung. */
  activePlayerId: string;
  seit: string | null;
  quelle: "mensch" | "ki";
  grund: string | null;
  /** Freiwilliger Wunschpreis des Managers (C); `null` = Preis offen. */
  wunschpreis: number | null;
  /** Der ausgeschriebene Preis: Wunschpreis, sonst der Richtpreis der Abloese. */
  richtpreis: number;
  marktwert: number;
  /** Richtpreis ÷ Marktwert auf 2 Stellen; `null`, wenn der Spieler ablösefrei ist oder keinen Marktwert hat. */
  schnaeppchen: number | null;
  restSaisons: number;
  /** Letzte Saison des Vertrags (Nummer, „bis Ende Saison N“); `null`, wo sie nicht zu bestimmen ist. Nur Anzeige. */
  vertragBisSaison: number | null;
  /** Fertiger Hover-Text mit Team, Datum, Grund und allen Faktoren. */
  hover: string;
};

export type GelisteterMarktSpieler = { player: Player; rosterEntry: RosterEntry; info: TransferlisteMarktInfo };

function runde(wert: number, stellen: number) {
  const f = 10 ** stellen;
  return Math.round(wert * f) / f;
}

const de1 = (wert: number) => wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function baueInfo(gameState: GameState, eintrag: TransferlisteEintrag, player: Player, rosterEntry: RosterEntry): TransferlisteMarktInfo | null {
  const ergebnis = abloeseFuer(gameState, player, rosterEntry, { ohneStempel: true });
  if (!ergebnis) return null;
  const team = gameState.teams.find((t) => t.teamId === eintrag.teamId);
  const grund = eintrag.quelle === "ki" && eintrag.grund ? TRANSFERLISTE_GRUND_TEXT[eintrag.grund] : null;
  const teamName = team?.name ?? eintrag.teamId;
  const wunschpreis = ergebnis.abloesefrei ? null : gueltigerWunschpreis(eintrag.wunschpreis);
  const preis = wunschpreis ?? ergebnis.richtpreis;
  const schnaeppchen = ergebnis.abloesefrei || ergebnis.marktwert <= 0 ? null : runde(preis / ergebnis.marktwert, 2);
  const kopf = [
    `Auf der Transferliste von ${teamName}${eintrag.seit ? ` seit ${eintrag.seit}` : ""}${eintrag.quelle === "mensch" ? ", vom Manager gesetzt" : ""}.`,
    grund ?? "",
    wunschpreis != null ? `Wunschpreis ${de1(wunschpreis)} C.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    teamId: eintrag.teamId,
    teamName,
    teamKuerzel: team?.shortCode ?? teamName.slice(0, 3).toUpperCase(),
    activePlayerId: eintrag.activePlayerId,
    seit: eintrag.seit,
    quelle: eintrag.quelle,
    grund,
    wunschpreis,
    richtpreis: preis,
    marktwert: ergebnis.marktwert,
    schnaeppchen,
    restSaisons: ergebnis.restSaisons,
    vertragBisSaison: endSaisonNummer(rosterEntry, gameState, { alterungBereitsGelaufen: hasSeasonEndContractTickApplied(gameState) }),
    hover: wunschpreis != null ? kopf : `${kopf} ${abloeseHoverText(ergebnis)}`,
  };
}

/**
 * Die gelisteten Spieler anderer Teams (fuer die Sicht von `teamId`; die eigenen stehen in Kader und Verkaufs-Ansicht, nicht im Markt).
 * Leer, wenn die Regel nicht gilt. Sortiert nach Marktwert absteigend, damit der Feed stabil bleibt.
 */
export function gelisteteMarktSpieler(gameState: GameState, teamId: string | null | undefined): GelisteterMarktSpieler[] {
  if (!transferlisteAktiv(gameState)) return [];
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const ergebnis: GelisteterMarktSpieler[] = [];
  for (const eintrag of alleTransferlisten(gameState)) {
    if (eintrag.teamId === teamId) continue;
    const player = spielerNachId.get(eintrag.playerId);
    const rosterEntry = gameState.rosters.find((r) => r.id === eintrag.activePlayerId);
    if (!player || !rosterEntry) continue;
    const info = baueInfo(gameState, eintrag, player, rosterEntry);
    if (info) ergebnis.push({ player, rosterEntry, info });
  }
  return ergebnis.sort((a, b) => b.info.marktwert - a.info.marktwert || a.player.id.localeCompare(b.player.id));
}

/**
 * DER AUSGESCHRIEBENE PREIS eines gelisteten Spielers: sein Wunschpreis, sonst der Richtpreis, den die Marktliste als „Zu zahlen“ zeigt.
 * `null`, wenn er nicht gelistet ist oder abloesefrei geht. Eine KI als Verkaeufer nimmt ein Gebot auf oder ueber diesem Preis an.
 */
export function ausgeschriebenerPreis(gameState: GameState, teamId: string, playerId: string): number | null {
  const eintrag = listenEintragFuer(gameState, teamId, playerId);
  if (!eintrag) return null;
  const player = gameState.players.find((p) => p.id === playerId);
  const rosterEntry = gameState.rosters.find((r) => r.id === eintrag.activePlayerId);
  if (!player || !rosterEntry) return null;
  const info = baueInfo(gameState, eintrag, player, rosterEntry);
  return info && info.schnaeppchen != null ? info.richtpreis : null;
}

/** Eine Zeile fuer die Verkaufs-Ansicht des eigenen Teams: wer steht auf der Liste, mit Datum. */
export function eigeneTransferliste(gameState: GameState, teamId: string) {
  return {
    aktiv: transferlisteAktiv(gameState),
    max: transferlisteMaxFuer(gameState, teamId),
    eintraege: alleTransferlisten(gameState)
      .filter((e) => e.teamId === teamId)
      .map((e) => ({ activePlayerId: e.activePlayerId, playerId: e.playerId, seit: e.seit, quelle: e.quelle, wunschpreis: gueltigerWunschpreis(e.wunschpreis) })),
  };
}
