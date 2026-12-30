/**
 * „ZU HABEN“ (27.12.): macht aus den Zeilen der Marktsuche die Karten eines Teams. Rein; Seite und Prüfskript (`scripts/zeige-zu-haben.ts`) rechnen hiermit dasselbe.
 * Alles kommt aus dem, was die Seite ohnehin zeigen darf (Marktliste samt Scouting-Nebel); Preis ist der, bei dem der Klub heute Ja sagt.
 */
import { kandidatSpanne } from "@/app/foundation/shared/mein-kader-daten";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istLetzteSaison } from "@/lib/alter/karriere-ende";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { entwicklungsKaderVon } from "@/lib/foundation/entwicklungsplaetze-kader";
import { angeboteAnVerkaeufer, angeboteDerSaison, angebotLebt, angebotReserviert } from "@/lib/market/angebot-lesen";
import { sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { nurNochAbloesefrei } from "@/lib/market/vorvertrag-lesen";
import { getSoldPlayerSeasonBan } from "@/lib/market/transfer-sold-cooldown";
import { spielerSchonBezahlt } from "@/lib/finance/transfer-geld-vorab";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { zugesagteSpieler, zusagenReserviert } from "@/lib/market/kauf-zusage";
import { baueLigaStaerken, bereiteTeamVor, wirkungMitKandidat } from "@/lib/market/transfermarkt-kaderstaerke";
import { baueSpielerSicht } from "@/lib/market/transfermarkt-sicht";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import {
  schwacheDisziplinen,
  waehleZuHaben,
  zuBilligOhneHaken,
  zuHabenGrundKurz,
  zuHabenGrundLang,
  zuHabenHaken,
  type ZuHabenHaken,
  type ZuHabenWahl,
} from "@/lib/market/zu-haben";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";

const DISZIPLINEN = [...officialDisciplineWeightOrder] as string[];
/** So viele der besten Kandidaten bekommen vorab ihr gebuchtes Wunschgehalt. */
export const ZU_HABEN_GEHALT_FUER = 60;

/** Ab diesem Anteil unter dem Preis der Vorrunde zeigt die Karte „Preis gefallen“. */
const PREIS_GEFALLEN_AB = 0.05;

export type ZuHabenEintrag = {
  item: TransfermarktFreeAgentItem;
  klubId: string;
  klub: string;
  preis: number;
  /** Was der Klub eine Marktrunde vorher wollte; `null`, wenn der Preis nicht gefallen ist. */
  preisVorher: number | null;
  /** Handgeld obendrauf, wie der Kauf es rechnet (0 bei Spielern unserer Klubs). */
  handgeld: number;
  /** Warum Ablöse, Handgeld oder Gehalt nicht gehen; `null`, wenn der Kauf geht. */
  sperre: string | null;
  /** Was vom Freigegebenen fehlt (0 = bezahlbar). */
  fehlt: number;
  grundKurz: string;
  grundLang: string;
  haken: ZuHabenHaken;
  wahl: ZuHabenWahl;
  /** Mein laufendes Angebot für ihn. */
  angebot: { id: string; status: string; betrag: number } | null;
  /** Name des Spielers, dessen Angebot auf dem Tisch ihn bezahlen würde. */
  bezahltDurch: string | null;
};

/** Geld, Kaderplatz und das beste Angebot auf dem Tisch dieses Teams. */
export function zuHabenLage(gameState: GameState, teamId: string) {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  // Wie beim Anlegen eines Gebots: was für Vormerkungen und laufende Gebote festgehalten ist, ist nicht mehr frei.
  const festgehalten =
    (gameState.seasonState.kaufVormerkungen ?? []).filter((v) => v.teamId === teamId).reduce((summe, v) => summe + Math.max(0, v.reserviert ?? 0), 0) +
    angebotReserviert(gameState, teamId);
  const frei = stand.gedeckelt ? Math.min(stand.investition.frei, kasse - festgehalten) : kasse - festgehalten;
  const gehaltFrei = stand.gedeckelt ? stand.gehalt.frei : null;
  const erloesFrei = stand.gedeckelt ? stand.erloesFrei : 1;
  const kader = entwicklungsKaderVon(gameState, teamId);
  // Zugesagte Neuzugänge belegen ihren Platz schon (Probelauf 30.12.).
  const zugesagt = zusagenReserviert(gameState, teamId).kader;
  const platz = Math.max(0, (Math.max(0, kader.normalMax - kader.groesse) || kader.frei) - zugesagt);
  const angebot = angeboteAnVerkaeufer(gameState, teamId)
    .filter((a) => a.status === "offen")
    .sort((a, b) => b.betrag - a.betrag)[0];
  return { frei, gehaltFrei, erloesFrei, platz, angebot: angebot ?? null };

}

export type ZuHabenLage = ReturnType<typeof zuHabenLage>;

/** Schritt 1: wer von den Gelisteten in einer schwachen Disziplin hilft (noch ohne gebuchtes Wunschgehalt). */
export function zuHabenVorauswahl(gameState: GameState, teamId: string, items: readonly TransfermarktFreeAgentItem[], lage: ZuHabenLage) {
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p]));
  const meinKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const spieler = gameState.rosters.map((r) => ({ playerId: r.playerId, teamId: r.teamId, ratings: spielerVon.get(r.playerId)?.disciplineRatings ?? {} }));
  const liga = getLeagueOf(gameState, teamId);
  const teamIds = liga ? getLeagueTeamIds(gameState, liga) : gameState.teams.map((t) => t.teamId);
  const vorbereitung = bereiteTeamVor({ spieler, staerken: baueLigaStaerken({ spieler, teamIds, disziplinIds: DISZIPLINEN }), teamId, disziplinIds: DISZIPLINEN });
  const geld = baueGeldFreigabe(gameState, teamId);
  const meine = new Map(angeboteDerSaison(gameState).filter((a) => a.kaeuferTeamId === teamId && angebotLebt(a)).map((a) => [a.playerId, a]));
  const vergeben = new Set(angeboteDerSaison(gameState).filter((a) => a.kaeuferTeamId !== teamId && a.status === "angenommen").map((a) => a.playerId));
  const mitErloesBis = lage.angebot ? lage.frei + lage.angebot.betrag * lage.erloesFrei : lage.frei;

  const schonZugesagt = zugesagteSpieler(gameState);
  let schwach: Set<string> | null = null;
  const liste = items.flatMap((item) => {
    const info = item.transferliste;
    if (!info || info.quelle !== "ki" || info.schnaeppchen == null || meinKader.has(item.playerId) || schonZugesagt.has(item.playerId)) return [];
    const preis = info.nimmtAb ?? info.richtpreis;
    const eigenes = meine.has(item.playerId);
    if (!eigenes) {
      // Manche Gelistete gibt der Klub trotzdem nicht her (Fenstermaß erreicht oder kein Preis); das hat der Markt-Server schon geprüft.
      if (info.nimmtNicht) return [];
      if (preis > mitErloesBis || istLetzteSaison(gameState, item.playerId) || geld.kaderSperre(item.playerId)) return [];
      if (getSoldPlayerSeasonBan({ gameState, playerId: item.playerId, teamId })) return [];
        // Wer nur noch ablösefrei geht, ist nicht gegen Geld zu haben (Kaufweg: `vertrag_endet`).
        const platz = sichtFuerSpieler(gameState, item.playerId).rosters.find((r) => r.playerId === item.playerId);
        if (!platz || !((platz.contractLength ?? 0) > 0) || nurNochAbloesefrei(gameState, platz)) return [];
    }
    const sicht = baueSpielerSicht(item);
    const wirkungen = DISZIPLINEN.map((d) => wirkungMitKandidat(vorbereitung, d, kandidatSpanne(sicht, d)));
    schwach ??= schwacheDisziplinen(wirkungen.map((w) => ({ disziplinId: w.disziplinId, rang: w.vorher })));
    // Vorsichtig gerechnet: die Mitte aus bestem und schlechtestem Rang, sonst gewinnt die Unschärfe.
    const spruenge = wirkungen
      .filter((w) => schwach!.has(w.disziplinId))
      .map((w) => ({ disziplinId: w.disziplinId, vorher: w.vorher, nachher: Math.min(w.vorher, Math.round((w.nachherBest + w.nachherSchlecht) / 2)) }));
    const gewinn = spruenge.reduce((summe, s) => summe + s.vorher - s.nachher, 0);
    if (gewinn <= 0 && !eigenes) return [];
    return [{ item, preis, spruenge, gewinn, eigenes, weg: vergeben.has(item.playerId) || spielerSchonBezahlt(gameState, item.playerId) }];
  });
  return liste.sort((a, b) => Number(b.eigenes) - Number(a.eigenes) || b.gewinn - a.gewinn).slice(0, ZU_HABEN_GEHALT_FUER);

}

/** Schritt 2: mit Gehalt prüfen, höchstens drei wählen und beschriften. `winterWoche` = 1 außerhalb der Winterpause. */
export function zuHabenEintraege(
  gameState: GameState,
  teamId: string,
  roh: ReturnType<typeof zuHabenVorauswahl>,
  mitGehalt: readonly TransfermarktFreeAgentItem[],
  lage: ZuHabenLage,
  winterWoche: number,
): ZuHabenEintrag[] {
  const geld = baueGeldFreigabe(gameState, teamId);
  const gehaltVon = new Map(mitGehalt.map((item) => [item.playerId, item]));
  const meine = new Map(angeboteDerSaison(gameState).filter((a) => a.kaeuferTeamId === teamId && angebotLebt(a)).map((a) => [a.playerId, a]));
  const kandidaten = roh.map((r) => {
    const item = gehaltVon.get(r.item.playerId) ?? r.item;
    // Verschleiertes Gehalt: mit dem oberen Rand rechnen, sonst verrät die Auswahl den wahren Wert.
    const gehalt = item.gehaltSpanne && !item.gehaltSpanne.exakt ? item.gehaltSpanne.bis : (item.salary ?? 0);
    // Ablöse plus Handgeld, geprüft wie beim Kauf.
    const handgeld = item.handgeldRichtwert?.betrag ?? 0;
    const kosten = Math.round((r.preis + handgeld) * 100) / 100;
    const pruefung = geld.pruefe({ fee: kosten, salary: gehalt, playerId: item.playerId });
    const passt = lage.platz > 0 && kosten <= lage.frei && pruefung.passt;
    return {
      playerId: item.playerId,
      preis: r.preis,
      marktwert: item.transferliste?.marktwert ?? item.marketValue ?? 0,
      spruenge: r.spruenge,
      bezahlbar: passt,
      handgeld,
      sperre: passt ? null : lage.platz <= 0 ? "Kein Kaderplatz frei." : !pruefung.passt ? pruefung.text : null,
      mitErloes: !passt && lage.angebot != null && kosten > lage.frei,
      weg: r.weg,
      item,
      gehalt,
      eigenes: r.eigenes,
    };
  });
  const spielerGender = (playerId: string) => gameState.players.find((p) => p.id === playerId)?.gender ?? "m";
  const hakenVon = (k: (typeof kandidaten)[number]) =>
    zuHabenHaken({
      zuege: k.item.traitsNegative ?? [],
      verdeckt: k.item.hiddenNegativeTraitCount ?? 0,
      verletzt: istVerletzt(gameState, k.playerId, k.item.transferliste!.teamId),
      gehaltBis: k.gehalt > 0 ? k.gehalt : null,
      gehaltFrei: lage.gehaltFrei,
      restSaisons: Math.ceil(k.item.transferliste!.restSaisons),
      gender: spielerGender(k.playerId),
    });
  const gewaehlt = waehleZuHaben(kandidaten.filter((k) => !k.eigenes && !zuBilligOhneHaken(k.preis, k.marktwert, hakenVon(k))));
  // Wofür ich schon biete, bleibt stehen, auch wenn das Geld dafür jetzt gebunden ist.
  const eigene = kandidaten.filter((k) => k.eigenes).map((k): ZuHabenWahl => ({ ...k, bester: [...k.spruenge].sort((x, y) => y.vorher - y.nachher - (x.vorher - x.nachher))[0] ?? { disziplinId: DISZIPLINEN[0]!, vorher: 0, nachher: 0 } }));
  const alle = [...eigene, ...gewaehlt].slice(0, 3);
  if (alle.length === 0) return [];

  const einsaetze = new Map<string, number>();
  for (const e of buildSeasonPointsLedger(gameState, gameState.season.id).pointEntries) {
    if (e.seasonId === gameState.season.id) einsaetze.set(e.playerId, (einsaetze.get(e.playerId) ?? 0) + 1);
  }
  const gespielt = new Set((gameState.seasonState.matchdayResults ?? []).filter((m) => m.seasonId === gameState.season.id).map((m) => m.matchdayId)).size;
  const grundVon = new Map((gameState.seasonState.transferliste ?? []).map((e) => [`${e.teamId}|${e.playerId}`, e]));

  return alle.map((w) => {
    const k = kandidaten.find((x) => x.playerId === w.playerId)!;
    const info = k.item.transferliste!;
    const liste = grundVon.get(`${info.teamId}|${w.playerId}`);
    const kader = gameState.rosters.filter((r) => r.teamId === info.teamId);
    // Erst ein spürbarer Nachlass ist eine Meldung wert („vorher 13,0 C“ bei 12,9 C wirkt wie ein Witz).
    const preisVorher = info.nimmtAbVorher != null && (info.nimmtAbVorher - w.preis) / info.nimmtAbVorher >= PREIS_GEFALLEN_AB ? info.nimmtAbVorher : null;
    const sinkt = liste?.grund === "geld" && (winterWoche > 1 || preisVorher != null);
    const offen = meine.get(w.playerId);
    return {
      item: k.item,
      klubId: info.teamId,
      klub: info.teamName,
      preis: w.preis,
      preisVorher,
      handgeld: k.handgeld,
      sperre: k.sperre,
      fehlt: Math.max(0, Math.round((w.preis + k.handgeld - lage.frei) * 10) / 10),
      grundKurz: w.weg ? "schon weg" : zuHabenGrundKurz(liste?.grund, sinkt, spielerGender(w.playerId)),
      grundLang: zuHabenGrundLang(liste?.grund, {
        klub: info.teamName,
        spieler: k.item.name,
        kader: kader.length,
        // Nur bei unseren Klubs stehen die Einsätze im Spielstand.
        einsaetze: kader.length > 0 && gespielt > 0 ? { gespielt: einsaetze.get(w.playerId) ?? 0, moeglich: gespielt } : null,
        restSaisons: info.restSaisons,
        gender: spielerGender(w.playerId),
      }),
      haken: hakenVon(k),
      wahl: w,
      angebot: offen ? { id: offen.id, status: offen.status, betrag: offen.betrag } : null,
      bezahltDurch: !w.bezahlbar && w.mitErloes && lage.angebot ? (gameState.players.find((p) => p.id === lage.angebot!.playerId)?.name ?? null) : null,
    };
  });

}
