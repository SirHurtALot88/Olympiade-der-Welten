/**
 * KLAUSEL-VERTRAEGE BUCHEN (S7/S8, 21.12., Stempel `verhandlungKlauseln`, Doku `docs/regeln/verhandlung-klauseln.md`).
 *
 * Nach einem Wechsel mit Klauseln steht je Klausel ein Vertrag in `seasonState.klauselVertraege`. Im Spieltagsabschluss (`bucheKlauseln`, neben den Ablöse-Raten) wird gebucht, idempotent:
 *  - `weiterverkauf`: verkauft der Zahler den Spieler weiter (Eintrag in der Transfer-Historie nach dem Vertrag), bekommt der Empfaenger `prozent` vom Gewinn (Verkaufspreis minus Basis, nie Verlust), einmalig.
 *  - `einsatz_bonus`: erreicht der Spieler beim Zahler `einsaetze` Einsaetze, bekommt der Empfaenger `betrag`, einmalig. Verlaesst er den Zahler vorher, verfaellt der Bonus.
 *  - `spieltag_bonus` (Stempel `einsatzBoni`): `betrag` je Spieltag, an dem der Spieler beim Zahler eingesetzt wurde, hoechstens `einsaetze` Spieltage; je Spieltag hoechstens einmal.
 * Offene Boni enden, wenn der Spieler den Zahler verlaesst (Verkauf, Vertragsende, Aufloesung); geschuldet bleibt nur, was bis dahin faellig und gebucht war.
 *  - `gehalt_zuschuss` (Verhandlungstisch): der abgebende Klub (Zahler) zahlt `betrag` je Spieltag an den neuen Klub (Empfaenger), solange der Spieler dort steht, hoechstens `einsaetze` Spieltage.
 *  - `einsatz_praemie` (S8): die Praemie des Spielers selbst, `betrag` je Einsatz in seinen ersten `einsaetze` Einsaetzen (mit `einmalig`: `betrag` einmal bei `einsaetze` Einsaetzen); das Geld geht an niemanden (Senke), der Zahler zahlt.
 * Kasse und Verlauf stehen im Kontoauszug (`gebuchteKlauseln`, Arten `weiterverkauf_anteil`, `einsatz_bonus`, `einsatz_praemie`); Zahlungen zwischen Teams sind Umlauf, die Praemie eine Senke.
 * Nichts davon ist hart gedeckelt: die Kasse darf unter 0 fallen (wie bei den Raten), die Notbremsen der Kassen greifen wie sonst.
 */
import { istAuslandKlubId, mitAuslandKasse, vereinsName } from "@/lib/market/ausland-direktkauf";
import type { AngebotKlauseln, AngebotVorgangRecord, GameLogEntry, GameState, KlauselVertrag } from "@/lib/data/olyDataTypes";
import { erfolgsZielName, erreichteZieleAmSaisonende } from "@/lib/contracts/erfolgsgehalt-spielstand";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { buildPlayerSeasonPerformance } from "@/lib/foundation/player-season-performance";
import { KLAUSELN } from "@/lib/market/klauseln";
import { rueckkaufBasis, rueckkaufPreis } from "@/lib/market/rueckkauf";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/**
 * Einsaetze (Disziplinen) der LAUFENDEN Saison. Ohne eigenen Einsatz liefert `buildPlayerSeasonPerformance` den Schnappschuss der Vorsaison;
 * der zaehlt hier nicht, sonst haetten die Einsaetze vom letzten Jahr am Saisonanfang einen Bonus ausgeloest.
 */
function einsaetzeJetzt(gameState: GameState, playerId: string): number {
  try {
    const leistung = buildPlayerSeasonPerformance(gameState, playerId);
    return !leistung || leistung.sourceLabel === "Season Snapshot" ? 0 : (leistung.appearances ?? 0);
  } catch {
    return 0;
  }
}

/** Legt die Klausel-Vertraege eines ausgefuehrten Angebots an (Weiterverkaufsanteil, Einsatz-Bonus). Rein; dieselbe Referenz ohne Klauseln oder wenn schon angelegt (idempotent ueber die Id). */
export function registriereKlauselVertraege(
  gameState: GameState,
  angebot: Pick<AngebotVorgangRecord, "id" | "playerId" | "kaeuferTeamId" | "verkaeuferTeamId"> & { klauseln?: AngebotKlauseln | null },
  kaufpreis: number,
  jetzt: string = new Date().toISOString(),
): GameState {
  const k = angebot.klauseln;
  if (!k) return gameState;
  const vorhanden = new Set((gameState.seasonState.klauselVertraege ?? []).map((v) => v.id));
  const saisonNr = abloeseSaisonNr(gameState.season.id);
  const spielerName = gameState.players.find((p) => p.id === angebot.playerId)?.name ?? null;
  const basis = { playerId: angebot.playerId, playerName: spielerName, zahlerTeamId: angebot.kaeuferTeamId, empfaengerTeamId: angebot.verkaeuferTeamId, seasonId: gameState.season.id, erstelltAm: jetzt };
  const neu: KlauselVertrag[] = [];
  if ((k.weiterverkaufProzent ?? 0) > 0 && !vorhanden.has(`klausel:${angebot.id}:wv`)) {
    neu.push({ ...basis, id: `klausel:${angebot.id}:wv`, art: "weiterverkauf", bisSaisonNr: saisonNr + KLAUSELN.weiterverkaufSaisons, prozent: k.weiterverkaufProzent, basis: r2(kaufpreis) });
  }
  if (k.einsatzBonus && k.einsatzBonus.betrag > 0 && !vorhanden.has(`klausel:${angebot.id}:bonus`)) {
    neu.push({
      ...basis,
      id: `klausel:${angebot.id}:bonus`,
      art: "einsatz_bonus",
      bisSaisonNr: saisonNr + KLAUSELN.bonusSaisons,
      einsaetze: k.einsatzBonus.einsaetze,
      betrag: k.einsatzBonus.betrag,
      gezaehlt: 0,
      stand: { seasonId: gameState.season.id, einsaetze: einsaetzeJetzt(gameState, angebot.playerId) },
    });
  }
  if (k.spieltagBonus && k.spieltagBonus.betrag > 0 && !vorhanden.has(`klausel:${angebot.id}:spieltag`)) {
    neu.push({
      ...basis,
      id: `klausel:${angebot.id}:spieltag`,
      art: "spieltag_bonus",
      bisSaisonNr: saisonNr + KLAUSELN.bonusSaisons,
      einsaetze: k.spieltagBonus.spieltage,
      betrag: k.spieltagBonus.betrag,
      gezaehlt: 0,
      stand: { seasonId: gameState.season.id, einsaetze: einsaetzeJetzt(gameState, angebot.playerId) },
    });
  }
  if (k.rueckkauf && !vorhanden.has(`klausel:${angebot.id}:rueckkauf`)) {
    neu.push({ ...basis, id: `klausel:${angebot.id}:rueckkauf`, art: "rueckkauf", bisSaisonNr: saisonNr + k.rueckkauf.sommer - 1, basis: rueckkaufBasis(kaufpreis, k), betrag: rueckkaufPreis(rueckkaufBasis(kaufpreis, k), k.rueckkauf) });
  }
  if (neu.length === 0) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klauselVertraege: [...(gameState.seasonState.klauselVertraege ?? []), ...neu] } };
}

/**
 * Gehaltszuschuss aus dem Verhandlungstisch: der abgebende Klub traegt `anteil` vom Saisongehalt, gebucht je Spieltag, fuer die restlichen Spieltage dieser Saison. Rein, idempotent ueber die Id.
 */
export function registriereGehaltZuschuss(
  gameState: GameState,
  angebot: Pick<AngebotVorgangRecord, "id" | "playerId" | "kaeuferTeamId" | "verkaeuferTeamId">,
  eingabe: { anteil: number; gehalt: number },
  jetzt: string = new Date().toISOString(),
): GameState {
  const spieltage = gameState.season.matchdayIds?.length ?? 0;
  if (!(eingabe.anteil > 0) || !(eingabe.gehalt > 0) || spieltage <= 0) return gameState;
  const id = `klausel:${angebot.id}:zuschuss`;
  if ((gameState.seasonState.klauselVertraege ?? []).some((v) => v.id === id)) return gameState;
  const rest = Math.max(0, spieltage - Math.max(0, Number(gameState.season.currentMatchday) || 0));
  if (rest <= 0) return gameState;
  const vertrag: KlauselVertrag = {
    id,
    art: "gehalt_zuschuss",
    playerId: angebot.playerId,
    playerName: gameState.players.find((p) => p.id === angebot.playerId)?.name ?? null,
    zahlerTeamId: angebot.verkaeuferTeamId,
    empfaengerTeamId: angebot.kaeuferTeamId,
    seasonId: gameState.season.id,
    erstelltAm: jetzt,
    bisSaisonNr: abloeseSaisonNr(gameState.season.id),
    betrag: r2((eingabe.gehalt * eingabe.anteil) / spieltage),
    einsaetze: rest,
    gezaehlt: 0,
  };
  return { ...gameState, seasonState: { ...gameState.seasonState, klauselVertraege: [...(gameState.seasonState.klauselVertraege ?? []), vertrag] } };
}

/** Legt die Einsatzpraemie des Spielers an (S8): `betrag` je Einsatz in seinen ersten `einsaetze` Einsaetzen beim Zahler. Idempotent ueber die Id. */
export function registriereEinsatzPraemie(
  gameState: GameState,
  eingabe: { id: string; playerId: string; zahlerTeamId: string; betrag: number; einsaetze: number; bisSaisonNr?: number; frei?: boolean; einmalig?: boolean },
  jetzt: string = new Date().toISOString(),
): GameState {
  if ((gameState.seasonState.klauselVertraege ?? []).some((v) => v.id === eingabe.id)) return gameState;
  const vertrag: KlauselVertrag = {
    id: eingabe.id,
    art: "einsatz_praemie",
    playerId: eingabe.playerId,
    playerName: gameState.players.find((p) => p.id === eingabe.playerId)?.name ?? null,
    zahlerTeamId: eingabe.zahlerTeamId,
    empfaengerTeamId: null,
    seasonId: gameState.season.id,
    erstelltAm: jetzt,
    bisSaisonNr: eingabe.bisSaisonNr ?? abloeseSaisonNr(gameState.season.id) + 1,
    einsaetze: eingabe.einsaetze,
    betrag: eingabe.betrag,
    ...(eingabe.frei ? { frei: true } : {}),
    ...(eingabe.einmalig ? { einmalig: true } : {}),
    gezaehlt: 0,
    stand: { seasonId: gameState.season.id, einsaetze: einsaetzeJetzt(gameState, eingabe.playerId) },
  };
  return { ...gameState, seasonState: { ...gameState.seasonState, klauselVertraege: [...(gameState.seasonState.klauselVertraege ?? []), vertrag] } };
}

function logZeile(gameState: GameState, vertrag: KlauselVertrag, text: string, jetzt: string): GameLogEntry {
  return { id: `klausel-${vertrag.id}-${gameState.logs.length}`, type: "transfer", message: text, createdAt: jetzt };
}

/**
 * Bucht faellige Klauseln im Spieltagsabschluss. Idempotent (`gebucht` steht am Vertrag, `erledigt` beendet ihn). Rein; dieselbe Referenz ohne Aenderung.
 * Mit `verhandlungKlauseln` auf `alt-sofort` ruft der Aufrufer diese Funktion gar nicht erst.
 */
export function bucheKlauseln(gameState: GameState, matchdayId: string, jetzt: string = new Date().toISOString()): GameState {
  const vertraege = gameState.seasonState.klauselVertraege ?? [];
  if (vertraege.length === 0 || vertraege.every((v) => v.erledigt)) return gameState;
  const saisonNr = abloeseSaisonNr(gameState.season.id);
  const delta = new Map<string, number>();
  const logs: GameLogEntry[] = [];
  let geaendert = false;
  const buche = (vertrag: KlauselVertrag, betrag: number, text: string, grund: string): NonNullable<KlauselVertrag["gebucht"]>[number] => {
    delta.set(vertrag.zahlerTeamId, (delta.get(vertrag.zahlerTeamId) ?? 0) - betrag);
    if (vertrag.empfaengerTeamId) delta.set(vertrag.empfaengerTeamId, (delta.get(vertrag.empfaengerTeamId) ?? 0) + betrag);
    logs.push(logZeile({ ...gameState, logs: [...gameState.logs, ...logs] }, vertrag, text, jetzt));
    return { seasonId: gameState.season.id, matchdayId, createdAt: jetzt, betrag, grund };
  };
  const teamName = (id: string | null) => (id ? (istAuslandKlubId(id) || gameState.teams.some((t) => t.teamId === id) ? vereinsName(gameState, id) : "ein Team") : "ein Team");
  const erreicht = vertraege.some((v) => v.art === "erfolgs_bonus" && !v.erledigt) ? erreichteZieleAmSaisonende(gameState, matchdayId) : null;
  const neu = vertraege.map((v) => {
    if (v.erledigt) return v;
    const spieler = v.playerName ?? gameState.players.find((p) => p.id === v.playerId)?.name ?? "Spieler";
    if (saisonNr > v.bisSaisonNr) {
      geaendert = true;
      return { ...v, erledigt: true };
    }
    if (v.art === "weiterverkauf") {
      const verkauf = (gameState.transferHistory ?? []).find(
        (t) => t.transferType === "sell" && t.playerId === v.playerId && t.fromTeamId === v.zahlerTeamId && t.happenedAt > v.erstelltAm,
      );
      if (!verkauf) return v;
      geaendert = true;
      const gewinn = Math.max(0, verkauf.fee - (v.basis ?? 0));
      const betrag = r2(((v.prozent ?? 0) / 100) * gewinn);
      if (betrag <= 0) return { ...v, erledigt: true, gebucht: [...(v.gebucht ?? []), { seasonId: gameState.season.id, matchdayId, createdAt: jetzt, betrag: 0, grund: "kein_gewinn" }] };
      const text = `${spieler}: ${v.prozent} % vom Gewinn des Weiterverkaufs (${r2(verkauf.fee)} − ${r2(v.basis ?? 0)} C) gehen von ${teamName(v.zahlerTeamId)} an ${teamName(v.empfaengerTeamId)}.`;
      return { ...v, erledigt: true, gebucht: [...(v.gebucht ?? []), buche(v, betrag, text, "weiterverkauf")] };
    }
    if (v.art === "rueckkauf") {
      // Verlaesst er den neuen Klub auf anderem Weg, ist das Recht weg.
      if (gameState.rosters.some((r) => r.playerId === v.playerId && r.teamId === v.zahlerTeamId)) return v;
      if (istAuslandKlubId(v.zahlerTeamId)) return v;
      geaendert = true;
      return { ...v, erledigt: true };
    }
    if (v.art === "gehalt_zuschuss") {
      const beimKlub = gameState.rosters.some((r) => r.playerId === v.playerId && r.teamId === v.empfaengerTeamId);
      if (!beimKlub) {
        geaendert = true;
        return { ...v, erledigt: true };
      }
      const bezahlt = v.gezaehlt ?? 0;
      const ziel = v.einsaetze ?? 0;
      if ((v.gebucht ?? []).some((g) => g.seasonId === gameState.season.id && g.matchdayId === matchdayId) || bezahlt >= ziel) return v;
      geaendert = true;
      const betrag = r2(v.betrag ?? 0);
      const text = `${spieler}: ${teamName(v.zahlerTeamId)} trägt ${betrag} C vom Gehalt und zahlt sie an ${teamName(v.empfaengerTeamId)} (Spieltag ${bezahlt + 1} von ${ziel}).`;
      return { ...v, gezaehlt: bezahlt + 1, ...(bezahlt + 1 >= ziel ? { erledigt: true } : {}), gebucht: [...(v.gebucht ?? []), buche(v, betrag, text, "gehalt_zuschuss")] };
    }
    // Boni und Einsatzpraemie: zaehlen nur, solange der Spieler beim Zahler im Kader steht (auch ein Rueckkauf belebt sie nicht).
    const imKader = gameState.rosters.some((r) => r.playerId === v.playerId && r.teamId === v.zahlerTeamId);
    const verkauft = (gameState.transferHistory ?? []).some((t) => t.transferType === "sell" && t.playerId === v.playerId && t.fromTeamId === v.zahlerTeamId && t.happenedAt > v.erstelltAm);
    if (!imKader || verkauft) {
      geaendert = true;
      return { ...v, erledigt: true };
    }
    if (v.art === "erfolgs_bonus") {
      // Erfolgsgehalt: einmal je Saison, am letzten Spieltag, nur wenn das Ziel erreicht ist.
      if (!erreicht || !v.ziel || !erreicht(v.zahlerTeamId, v.ziel) || (v.gebucht ?? []).some((g) => g.seasonId === gameState.season.id)) return v;
      geaendert = true;
      const betrag = r2(v.betrag ?? 0);
      const text = `${spieler}: Erfolgsbonus ${erfolgsZielName(v.ziel)}, ${betrag} C von ${teamName(v.zahlerTeamId)}.`;
      return { ...v, gebucht: [...(v.gebucht ?? []), buche(v, betrag, text, "erfolgs_bonus")] };
    }
    const einsaetzeNun = einsaetzeJetzt(gameState, v.playerId);
    const stand = v.stand ?? { seasonId: gameState.season.id, einsaetze: einsaetzeNun };
    const delta1 = stand.seasonId === gameState.season.id ? Math.max(0, einsaetzeNun - stand.einsaetze) : einsaetzeNun;
    const neuerStand = { seasonId: gameState.season.id, einsaetze: einsaetzeNun };
    const standGeaendert = stand.seasonId !== neuerStand.seasonId || stand.einsaetze !== neuerStand.einsaetze || v.stand == null;
    if (delta1 <= 0) {
      if (standGeaendert) geaendert = true;
      return standGeaendert ? { ...v, stand: neuerStand } : v;
    }
    geaendert = true;
    const ziel = v.einsaetze ?? 0;
    if (v.art === "spieltag_bonus") {
      // Je Spieltag einmal, egal wie viele Disziplinen; ein zweiter Lauf desselben Spieltags zahlt nicht noch einmal.
      const schonBezahlt = (v.gebucht ?? []).some((g) => g.seasonId === gameState.season.id && g.matchdayId === matchdayId);
      const bezahlt = v.gezaehlt ?? 0;
      if (schonBezahlt || bezahlt >= ziel) return { ...v, stand: neuerStand, ...(bezahlt >= ziel ? { erledigt: true } : {}) };
      const betrag = r2(v.betrag ?? 0);
      const text = `${spieler} hat für ${teamName(v.zahlerTeamId)} gespielt: ${betrag} C Bonus an ${teamName(v.empfaengerTeamId)} (Spieltag ${bezahlt + 1} von höchstens ${ziel}).`;
      return { ...v, gezaehlt: bezahlt + 1, stand: neuerStand, ...(bezahlt + 1 >= ziel ? { erledigt: true } : {}), gebucht: [...(v.gebucht ?? []), buche(v, betrag, text, "spieltag_bonus")] };
    }
    const gezaehlt = (v.gezaehlt ?? 0) + delta1;
    if (v.art === "einsatz_bonus") {
      if (gezaehlt < ziel) return { ...v, gezaehlt, stand: neuerStand };
      const text = `${spieler} hat ${ziel} Einsätze für ${teamName(v.zahlerTeamId)}: der Bonus von ${r2(v.betrag ?? 0)} C geht an ${teamName(v.empfaengerTeamId)}.`;
      return { ...v, gezaehlt, stand: neuerStand, erledigt: true, gebucht: [...(v.gebucht ?? []), buche(v, r2(v.betrag ?? 0), text, "einsatz_bonus")] };
    }
    // einsatz_praemie als einmalige Summe (frei gewaehlt): erst und nur einmal bei `ziel` Einsaetzen
    if (v.einmalig) {
      if (gezaehlt < ziel) return { ...v, gezaehlt, stand: neuerStand };
      const summe = r2(v.betrag ?? 0);
      const satz = `${spieler} hat ${ziel} Einsätze: ${summe} C Einsatzprämie von ${teamName(v.zahlerTeamId)}.`;
      return { ...v, gezaehlt, stand: neuerStand, erledigt: true, gebucht: [...(v.gebucht ?? []), buche(v, summe, satz, "einsatz_praemie")] };
    }
    // einsatz_praemie: je Einsatz, bis `ziel` Einsaetze ausgezahlt sind
    const bezahlbar = Math.max(0, Math.min(ziel, gezaehlt) - Math.min(ziel, v.gezaehlt ?? 0));
    const fertig = gezaehlt >= ziel;
    if (bezahlbar <= 0) return { ...v, gezaehlt, stand: neuerStand, ...(fertig ? { erledigt: true } : {}) };
    const betrag = r2(bezahlbar * (v.betrag ?? 0));
    const text = `${spieler} bekommt ${r2(v.betrag ?? 0)} C je Einsatz: ${bezahlbar} ${bezahlbar === 1 ? "Einsatz" : "Einsätze"}, ${betrag} C von ${teamName(v.zahlerTeamId)}.`;
    return { ...v, gezaehlt, stand: neuerStand, ...(fertig ? { erledigt: true } : {}), gebucht: [...(v.gebucht ?? []), buche(v, betrag, text, "einsatz_praemie")] };
  });
  if (!geaendert) return gameState;
  return mitAuslandKasse(
    {
      ...gameState,
      teams: gameState.teams.map((team) => (delta.has(team.teamId) ? { ...team, cash: r2(team.cash + (delta.get(team.teamId) ?? 0)) } : team)),
      logs: logs.length > 0 ? [...gameState.logs, ...logs] : gameState.logs,
      seasonState: { ...gameState.seasonState, klauselVertraege: neu },
    },
    delta,
  );
}

/** Alle gebuchten Klausel-Zahlungen als flache Liste (fuer Kontoauszug, Kontobuch und Pruefung der Kasse). Zahlungen von 0 (kein Gewinn) bleiben draussen. */
export function gebuchteKlauseln(gameState: Pick<GameState, "seasonState">): Array<{ vertrag: KlauselVertrag; betrag: number; seasonId: string; matchdayId: string; createdAt: string }> {
  const liste: Array<{ vertrag: KlauselVertrag; betrag: number; seasonId: string; matchdayId: string; createdAt: string }> = [];
  for (const vertrag of gameState.seasonState?.klauselVertraege ?? []) {
    for (const g of vertrag.gebucht ?? []) {
      if (g.betrag > 0) liste.push({ vertrag, betrag: g.betrag, seasonId: g.seasonId, matchdayId: g.matchdayId, createdAt: g.createdAt });
    }
  }
  return liste;
}
