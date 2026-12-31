/**
 * TRANSFERLISTE IM MARKT (Scheibe TL1, 19.12., `docs/regeln/transferliste.md`): die gelisteten Spieler FREMDER Teams als Zeilen der Marktsuche
 * samt Spalte „Schnäppchen“ (Richtpreis ÷ Marktwert, aus `abloeseFuer`). EINE Rechenstelle fuer Feed und Test; die Oberflaeche rechnet nichts nach.
 *
 * Schnaeppchen = Richtpreis ÷ Marktwert. Unter 1,00 ist der Spieler guenstiger als sein Marktwert (kurzer Vertrag, schwache Leistung in seiner
 * Stufe), ueber 1,00 teurer. Freie Spieler kosten den Marktwert, also 1,00; die Spalte zeigt dort nichts.
 * NUR ANZEIGE: gekauft wird in dieser Scheibe nichts ueber die Liste (Angebote an Teams kommen mit V1/V7a).
 */
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { stammDerWelt } from "@/lib/schatten/ausland-liga";
import { begrenzeForderung } from "@/lib/market/forderungs-obergrenze";
import schattenTeamsJson from "@/data/source/schatten-teams.json";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { vertragsEndSaison } from "@/lib/contracts/vertragsende";
import { abloeseFuer, abloeseHoverText } from "@/lib/market/abloese-modell";
import { verkaeuferPreis } from "@/lib/market/angebot-preis";
import { sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { listenAnnahmeAb, listenVerkaufFrei, marktRundenZeit } from "@/lib/market/ki-markt-annahme";
import { zuHabenAktivFuer } from "@/lib/resolve/zu-haben";
import { weltKlub } from "@/lib/schatten/schatten-anzeige";
import { TRANSFERLISTE_GRUND_TEXT, alleTransferlisten, gueltigerWunschpreis, listenEintragFuer, transferlisteAktiv, type TransferlisteEintrag } from "@/lib/market/transferliste";

export type TransferlisteMarktInfo = {
  teamId: string;
  teamName: string;
  teamKuerzel: string;
  /** Nur Auslandsklubs: Land und Liga; bei unseren Teams `null`. */
  land: { name: string; liga: 1 | 2; ligaName: string } | null;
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
  /** ZU_HABEN: ab diesem Betrag sagt der KI-Klub heute Ja (nie über dem ausgeschriebenen Preis); fehlt ohne Regel und bei Menschen. */
  nimmtAb?: number;
  /** ZU_HABEN: was er eine Marktrunde vorher wollte, wenn der Preis seitdem gefallen ist. */
  nimmtAbVorher?: number;
  /** „ZU_HABEN“: der Klub gibt ihn diesem Käufer heute zu keinem Preis her. */
  nimmtNicht?: boolean;
  /** Fertiger Hover-Text mit Team, Datum, Grund und allen Faktoren. */
  hover: string;
};

export type GelisteterMarktSpieler = { player: Player; rosterEntry: RosterEntry; info: TransferlisteMarktInfo };

function runde(wert: number, stellen: number) {
  const f = 10 ** stellen;
  return Math.round(wert * f) / f;
}

const LAENDER = new Map((schattenTeamsJson as unknown as { kontinente: Array<{ id: string; name: string }> }).kontinente.map((k) => [k.id, k.name] as const));

function landVon(gameState: GameState, teamId: string): TransferlisteMarktInfo["land"] {
  const stamm = weltKlub(teamId);
  const klub = stamm ? stammDerWelt([stamm], gameState.schattenWelt)[0]! : null;
  return klub ? { name: LAENDER.get(klub.kontinent) ?? klub.kontinent, liga: klub.ligaStufe, ligaName: klub.ligaName } : null;
}

/** Klub und Kaderplatz eines Eintrags: bei unseren Teams der Spielstand selbst, im Ausland die Sicht auf den Klub (nie speichern). */
function platzVon(gameState: GameState, eintrag: TransferlisteEintrag): { stand: GameState; rosterEntry: RosterEntry } | null {
  const stand = sichtFuerVerein(gameState, eintrag.teamId);
  const rosterEntry = stand.rosters.find((r) => r.id === eintrag.activePlayerId);
  return rosterEntry ? { stand, rosterEntry } : null;
}

const de1 = (wert: number) => wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function baueInfo(gameState: GameState, eintrag: TransferlisteEintrag, player: Player, rosterEntry: RosterEntry): TransferlisteMarktInfo | null {
  const ergebnis = abloeseFuer(gameState, player, rosterEntry, { ohneStempel: true });
  if (!ergebnis) return null;
  const team = gameState.teams.find((t) => t.teamId === eintrag.teamId);
  const grund = eintrag.quelle === "ki" && eintrag.grund ? TRANSFERLISTE_GRUND_TEXT[eintrag.grund] : null;
  const teamName = team?.name ?? eintrag.teamId;
  const wunschpreis = ergebnis.abloesefrei ? null : gueltigerWunschpreis(eintrag.wunschpreis);
  // FORDERUNGS_GRENZE (Chris 28.12.): KI-Listenpreise bleiben unter der Obergrenze, der Preis eines Menschen bleibt.
  const roh = wunschpreis ?? ergebnis.richtpreis;
  const preis = wunschpreis != null && eintrag.quelle !== "ki" ? roh : begrenzeForderung(gameState, roh, ergebnis.marktwert);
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
    land: landVon(gameState, eintrag.teamId),
    activePlayerId: eintrag.activePlayerId,
    seit: eintrag.seit,
    quelle: eintrag.quelle,
    grund,
    wunschpreis,
    richtpreis: preis,
    marktwert: ergebnis.marktwert,
    schnaeppchen,
    restSaisons: ergebnis.restSaisons,
    vertragBisSaison: vertragsEndSaison(gameState, rosterEntry),
    hover: wunschpreis != null ? kopf : `${kopf} ${abloeseHoverText(ergebnis, vertragsEndSaison(gameState, rosterEntry))}`,
  };
}

/**
 * Die gelisteten Spieler anderer Teams (fuer die Sicht von `teamId`; die eigenen stehen in Kader und Verkaufs-Ansicht, nicht im Markt).
 * Leer, wenn die Regel nicht gilt. Sortiert nach Marktwert absteigend, damit der Feed stabil bleibt.
 */
export function gelisteteMarktSpieler(gameState: GameState, teamId: string | null | undefined): GelisteterMarktSpieler[] {
  // Reine Ansicht, synchron und ohne Änderung am Stand: im Rechen-Merker, sonst prüft jede Preisfrage alle Listen aller Klubs neu.
  return mitRechenMerker(() => rechneGelisteteMarktSpieler(gameState, teamId));
}

function rechneGelisteteMarktSpieler(gameState: GameState, teamId: string | null | undefined): GelisteterMarktSpieler[] {
  if (!transferlisteAktiv(gameState)) return [];
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const zuHaben = zuHabenAktivFuer(gameState);
  const ergebnis: GelisteterMarktSpieler[] = [];
  for (const eintrag of alleTransferlisten(gameState)) {
    if (eintrag.teamId === teamId) continue;
    const player = spielerNachId.get(eintrag.playerId);
    const platz = player ? platzVon(gameState, eintrag) : null;
    if (!player || !platz) continue;
    const info = baueInfo(platz.stand, eintrag, player, platz.rosterEntry);
    if (!info) continue;
    if (zuHaben && eintrag.quelle === "ki" && info.schnaeppchen != null) {
      // Dieselben Aufrufe wie beim Annehmen (`antwortDerVerkaeuferKi`): gezeigt = gebucht. Aufgerundet, damit ein Gebot in dieser Höhe sicher reicht.
      const rechnet =
        listenVerkaufFrei(platz.stand, eintrag.teamId, eintrag.playerId) &&
        verkaeuferPreis(platz.stand, eintrag.teamId, eintrag.playerId).ok;

      if (rechnet) {
        const ab = (rundeFrueher: boolean) => Math.ceil(listenAnnahmeAb(platz.stand, eintrag.teamId, eintrag.playerId, info.richtpreis, { rundeFrueher }) * 10 - 1e-6) / 10;
        info.nimmtAb = ab(false);
        const vorher = marktRundenZeit(platz.stand) > 0 ? ab(true) : info.nimmtAb;
        if (vorher > info.nimmtAb) info.nimmtAbVorher = vorher;
      } else info.nimmtNicht = true;
    }
    ergebnis.push({ player, rosterEntry: platz.rosterEntry, info });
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
  const platz = player ? platzVon(gameState, eintrag) : null;
  if (!player || !platz) return null;
  const info = baueInfo(platz.stand, eintrag, player, platz.rosterEntry);
  return info && info.schnaeppchen != null ? info.richtpreis : null;
}

/** Eine Zeile fuer die Verkaufs-Ansicht des eigenen Teams: wer steht auf der Liste, mit Datum. */
export function eigeneTransferliste(gameState: GameState, teamId: string) {
  return {
    aktiv: transferlisteAktiv(gameState),
    eintraege: alleTransferlisten(gameState)
      .filter((e) => e.teamId === teamId)
      .map((e) => ({ activePlayerId: e.activePlayerId, playerId: e.playerId, seit: e.seit, quelle: e.quelle, wunschpreis: gueltigerWunschpreis(e.wunschpreis) })),
  };
}
