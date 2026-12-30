/**
 * BESTENLISTE, Rekorde: die Rekordlisten der laufenden Saison und über alle Saisons, dazu der Bestwert je Disziplin.
 *
 * Saison: die Einträge des Rekordbuchs (`league-record-book.ts`) plus Ablöse und Kaderwert. Ewig: aus den Modellen der Bestenliste
 * (Spieler und Teams je Saison), der Transferhistorie und den Schnappschüssen. Reines Lesen, keine neue Wertung. Gezeigt werden nur
 * öffentliche Zahlen: PP, Plätze, Medaillen, Ergebnisse, bezahlte Ablösen und Team-Summen, nie Eignung, Marktwert oder Attribute
 * eines einzelnen Spielers.
 */
import { mitEhemaligen } from "@/lib/alter/ehemalige";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildTeamSquadMarketValues } from "@/lib/foundation/league-season-bests";
import { buildLeagueRecordBook, type RecordBookEntry } from "@/lib/foundation/league-record-book";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { zeigtDieBesten } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import { papierStufe, sensationenAm } from "@/lib/season/sensation";
import { leseSaisonSchnappschuesse } from "@/lib/persistence/foundation-season-history-projection";
import { resolveSeasonSnapshotTeamRecords } from "@/lib/season/season-snapshot-helpers";
import { saisonNr, type BlSaisons } from "@/lib/foundation/bestenlisten/saisons";
import type { BlDisziplin, BlSpieler, BlSpielerModell, BlSpielerSaison } from "@/lib/foundation/bestenlisten/spieler-modell";
import type { BlTeam, BlTeamModell, BlTeamSaison } from "@/lib/foundation/bestenlisten/team-modell";

/** So viele Plätze zeigt jede Rekordliste. */
export const BL_REKORD_LAENGE = 25;
/** Mindestens so viele Einsätze für den besten Schnitt einer Saison. */
export const BL_SCHNITT_MINDEST = 10;

export type BlRekordZeile = {
  key: string;
  playerId: string | null;
  teamId: string | null;
  name: string;
  /** Wann und wo, z. B. „S2 · Tennis“. */
  zusatz: string;
  wert: number;
  anzeige: string;
  /** Rang in der Liste; gleiche Werte teilen sich den Rang. */
  rang?: number;
  /** Wie viele Einträge (auch jenseits der Liste) denselben Wert haben, dieser mitgezählt. */
  gleiche?: number;
};

export type BlRekordGruppe = "Spieltag" | "Serien und Saison" | "Spieler je Saison" | "Karriere" | "Teams" | "Geld und Vorstand";

export type BlRekord = {
  id: string;
  gruppe: BlRekordGruppe;
  titel: string;
  /** Kurzer Titel für die Kopfkachel. */
  kurz: string;
  erklaerung: string;
  art: "spieler" | "team";
  zeilen: BlRekordZeile[];
};

export type BlDiszBestwert = { disziplin: BlDisziplin; spieler: BlRekordZeile[]; teams: BlRekordZeile[] };

export type BlRekorde = { rekorde: BlRekord[]; disziplinen: BlDiszBestwert[] };

const de = (w: number, stellen = 1) => w.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
/** „1.234,5 PP“ → 1234.5 (nur zum Sortieren der Anzeige). */
const zahlAus = (text: string) => Number.parseFloat(text.replace(/\./g, "").replace(",", ".")) || 0;

function nachschlagen(gameState: GameState) {
  const team = new Map(gameState.teams.map((t) => [t.teamId, t] as const));
  const spieler = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  return {
    teamName: (id: string | null | undefined) => (id ? (team.get(id)?.name ?? id) : "ohne Team"),
    spielerName: (id: string) => spieler.get(id) ?? id,
  };
}

const gleichKey = (x: BlRekordZeile) => x.wert.toFixed(4);
const ZAHL = /\d[\d.]*(,\d+)?/;

/**
 * Gleiche Werte teilen sich den Rang. Sehen zwei VERSCHIEDENE Werte gerundet gleich aus, zeigt die ganze Liste eine
 * Nachkommastelle mehr. `zeilen` sind schon sortiert.
 */
export function mitRang(zeilen: BlRekordZeile[]): BlRekordZeile[] {
  const kollidiert = (liste: BlRekordZeile[]) => liste.some((x, i) => i > 0 && x.anzeige === liste[i - 1]!.anzeige && gleichKey(x) !== gleichKey(liste[i - 1]!));
  let aus = zeilen;
  for (let stellen = 2; stellen <= 4 && kollidiert(aus); stellen += 1) aus = zeilen.map((x) => ({ ...x, anzeige: x.anzeige.replace(ZAHL, de(Math.abs(x.wert), stellen)) }));
  let rang = 1;
  return aus.map((x, i) => {
    if (i > 0 && gleichKey(x) !== gleichKey(aus[i - 1]!)) rang = i + 1;
    return { ...x, rang };
  });
}

const oben = (zeilen: BlRekordZeile[], aufsteigend = false) => {
  const sortiert = [...zeilen].sort((a, b) => (aufsteigend ? a.wert - b.wert : b.wert - a.wert) || a.name.localeCompare(b.name, "de"));
  const anzahl = new Map<string, number>();
  for (const x of sortiert) anzahl.set(gleichKey(x), (anzahl.get(gleichKey(x)) ?? 0) + 1);
  return mitRang(sortiert.slice(0, BL_REKORD_LAENGE).map((x) => ({ ...x, gleiche: anzahl.get(gleichKey(x)) })));
};

/* ---------- Geld (beide Ansichten) ---------- */

/** Bezahlte Ablösen. Kauf und Verkauf desselben Wechsels zählen einmal. */
function abloesen(gameState: GameState, nurSaison: string | null): BlRekordZeile[] {
  const n = nachschlagen(gameState);
  const jeWechsel = new Map<string, BlRekordZeile & { voll: boolean }>();
  for (const t of gameState.transferHistory ?? []) {
    if (t.transferType === "contract_exit" || !Number.isFinite(t.fee) || t.fee <= 0) continue;
    if (nurSaison && t.seasonId !== nurSaison) continue;
    const key = `${t.playerId}|${t.seasonId}|${t.fee.toFixed(2)}`;
    const voll = Boolean(t.fromTeamId && t.toTeamId);
    if (jeWechsel.has(key) && (jeWechsel.get(key)!.voll || !voll)) continue;
    const von = t.fromTeamId ? n.teamName(t.fromTeamId) : "vereinslos";
    const zu = t.toTeamId ? n.teamName(t.toTeamId) : "vereinslos";
    jeWechsel.set(key, {
      key,
      voll,
      playerId: t.playerId,
      teamId: t.toTeamId ?? t.fromTeamId,
      name: t.playerName ?? n.spielerName(t.playerId),
      zusatz: `S${saisonNr(t.seasonId, 1)} · ${von} zu ${zu}`,
      wert: t.fee,
      anzeige: `${de(t.fee)} C`,
    });
  }
  return oben([...jeWechsel.values()]);
}

const abloeseRekord = (gameState: GameState, nurSaison: string | null): BlRekord => ({
  id: "abloese",
  gruppe: "Geld und Vorstand",
  titel: nurSaison ? "Höchste Ablöse der Saison" : "Höchste Ablöse aller Zeiten",
  kurz: "Höchste Ablöse",
  erklaerung: "Die höchsten bezahlten Ablösen. Ablösefreie Wechsel zählen nicht.",
  art: "spieler",
  zeilen: abloesen(gameState, nurSaison),
});

/* ---------- Größte Überraschung (nur Spiele mit Saisonkalender) ---------- */

const PAPIER_WORT: Record<ReturnType<typeof papierStufe>, string> = { spitze: "an der Spitze", vorn: "vorn", mitte: "in der Mitte", hinten: "hinten", ende: "weit hinten", letzte: "ganz hinten" };

/**
 * Die größten Sensationen der laufenden Saison (dieselbe Definition wie Arenabote und Spieltags-Seite, `lib/season/sensation.ts`).
 * NEBEL: wo jemand auf dem Papier stand, steht nur als Stufe da, nie als Zahl. Rang und Reihenfolge folgen dem Sprung.
 */
function ueberraschungen(gameState: GameState, disziplinen: BlDisziplin[]): BlRekordZeile[] {
  const n = nachschlagen(gameState);
  const saison = gameState.season.id;
  const spieltage = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === saison).map((r) => r.matchdayId));
  const disziplinName = new Map(disziplinen.map((d) => [d.id, d.name] as const));
  const alle = [...spieltage]
    .flatMap((matchdayId) => sensationenAm(gameState, matchdayId, saison))
    .sort((a, b) => b.sprung - a.sprung || a.platz - b.platz || a.playerId.localeCompare(b.playerId));
  const anzahl = new Map<number, number>();
  for (const a of alle) anzahl.set(a.sprung, (anzahl.get(a.sprung) ?? 0) + 1);
  let rang = 1;
  return alle.slice(0, BL_REKORD_LAENGE).map((a, i) => {
    if (i > 0 && a.sprung !== alle[i - 1]!.sprung) rang = i + 1;
    const nr = spieltagNummer(a.matchdayId);
    return {
      key: `${a.matchdayId}-${a.disciplineId}-${a.playerId}`,
      playerId: a.playerId,
      teamId: a.teamId,
      name: n.spielerName(a.playerId),
      zusatz: [disziplinName.get(a.disciplineId) ?? a.disciplineId, nr != null ? `Spieltag ${nr}` : "", `auf dem Papier ${PAPIER_WORT[papierStufe(a.rangNachWert, a.feld)]}`].filter(Boolean).join(" · "),
      wert: a.sprung,
      anzeige: `${a.platz}. von ${a.feld}`,
      rang,
      gleiche: anzahl.get(a.sprung),
    };
  });
}

/* ---------- Saison ---------- */

const SAISON_EINTRAEGE: Array<{ id: string; gruppe: BlRekordGruppe; kurz: string; art: "spieler" | "team" }> = [
  { id: "best-appearance-points", gruppe: "Spieltag", kurz: "PP je Einsatz", art: "spieler" },
  { id: "best-player-matchday", gruppe: "Spieltag", kurz: "PP am Spieltag", art: "spieler" },
  { id: "best-team-points-matchday", gruppe: "Spieltag", kurz: "Team-PP am Spieltag", art: "team" },
  { id: "best-team-discipline", gruppe: "Spieltag", kurz: "Team-Ergebnis", art: "team" },
  { id: "closest-discipline-win", gruppe: "Spieltag", kurz: "Knappster Sieg", art: "team" },
  { id: "best-form-boost", gruppe: "Spieltag", kurz: "Form-Schub", art: "team" },
  { id: "most-support-single-game", gruppe: "Spieltag", kurz: "Hilfen je Spiel", art: "spieler" },
  { id: "longest-team-win-streak", gruppe: "Serien und Saison", kurz: "Siegesserie", art: "team" },
  { id: "longest-player-top10-streak", gruppe: "Serien und Saison", kurz: "Top-10-Serie", art: "spieler" },
  { id: "most-helpful-player-season", gruppe: "Serien und Saison", kurz: "Hilfsbereitester", art: "spieler" },
  { id: "most-cards-player-season", gruppe: "Serien und Saison", kurz: "Meiste Karten", art: "spieler" },
  { id: "most-red-cards-career", gruppe: "Serien und Saison", kurz: "Rote Karten", art: "spieler" },
];

export function baueSaisonRekorde(gameState: GameState, disziplinen: BlDisziplin[]): BlRekorde {
  gameState = mitEhemaligen(gameState);
  const n = nachschlagen(gameState);
  const ledger = buildSeasonPointsLedger(gameState);
  const buch = buildLeagueRecordBook(gameState, ledger);
  const eintraege = new Map<string, RecordBookEntry>(
    [...buch.spieltagsSuperlative, ...buch.playerPoints, ...buch.serien].map((e) => [e.id, e] as const),
  );

  const rekorde: BlRekord[] = SAISON_EINTRAEGE.flatMap((def) => {
    const e = eintraege.get(def.id);
    if (!e) return [];
    return [{
      id: def.id,
      gruppe: def.gruppe,
      titel: e.label,
      kurz: def.kurz,
      erklaerung: e.beschreibung,
      art: def.art,
      zeilen: mitRang((e.liste ?? [e]).map((z, i) => {
        const anzeige = z.displayValue.replace(/PPs/g, "PP");
        return {
          key: `${def.id}-${i}`,
          playerId: z.playerId,
          teamId: z.teamId,
          name: z.halter,
          zusatz: [z.kontext, z.laeuftNoch ? "läuft noch" : null].filter(Boolean).join(" · "),
          wert: z.roh ?? zahlAus(anzeige),
          anzeige,
          gleiche: z.gleiche,
        };
      })),
    }];
  });

  // Mit Saisonkalender steht statt „Meiste PP in einem Einsatz“ (dort standen am Ende nur Fünfen) die größte Überraschung.
  if (zeigtDieBesten(gameState)) {
    rekorde.unshift({
      id: "groesste-ueberraschung",
      gruppe: "Spieltag",
      titel: "Größte Überraschung",
      kurz: "Größte Überraschung",
      erklaerung: "Wer am weitesten vor dem gelandet ist, was die Werte erwarten ließen.",
      art: "spieler",
      zeilen: ueberraschungen(gameState, disziplinen),
    });
  }

  const ablöse = abloeseRekord(gameState, gameState.season.id);
  if (ablöse.zeilen.length) rekorde.push(ablöse);
  const kader = oben(
    buildTeamSquadMarketValues(gameState).map((t) => ({ key: t.teamId, playerId: null, teamId: t.teamId, name: t.teamName, zusatz: "Stand heute", wert: t.total, anzeige: `${de(t.total)} C` })),
  );
  if (kader.length) {
    rekorde.push({ id: "kaderwert", gruppe: "Geld und Vorstand", titel: "Höchster Kaderwert", kurz: "Höchster Kaderwert", erklaerung: "Die Marktwerte aller Kaderspieler zusammen, Stand heute.", art: "team", zeilen: kader });
  }

  // Bestwert je Disziplin: bester Einsatz eines Spielers, beste Team-PP an einem Spieltag.
  const jeSpieltag = new Map<string, { teamId: string; disziplinId: string; matchdayId: string; pp: number }>();
  const eigene = ledger.pointEntries.filter((e) => e.seasonId === gameState.season.id && e.points > 0);
  for (const e of eigene) {
    const key = `${e.teamId}|${e.disciplineId}|${e.matchdayId ?? e.matchdayResultId}`;
    const bisher = jeSpieltag.get(key) ?? { teamId: e.teamId, disziplinId: e.disciplineId, matchdayId: e.matchdayId ?? "", pp: 0 };
    bisher.pp += e.points;
    jeSpieltag.set(key, bisher);
  }
  const spieltag = (matchdayId: string | null | undefined) => {
    const nr = spieltagNummer(matchdayId);
    return nr != null ? `Spieltag ${nr}` : "";
  };
  const teamZeilen = [...jeSpieltag.entries()];

  return {
    rekorde,
    disziplinen: disziplinen.map((disziplin) => ({
      disziplin,
      spieler: oben(
        eigene
          .filter((e) => e.disciplineId === disziplin.id)
          .map((e, i) => ({ key: `${e.playerId}-${i}`, playerId: e.playerId, teamId: e.teamId, name: n.spielerName(e.playerId), zusatz: [spieltag(e.matchdayId), n.teamName(e.teamId)].filter(Boolean).join(" · "), wert: e.points, anzeige: `${de(e.points)} PP` })),
      ),
      teams: oben(
        teamZeilen
          .filter(([, v]) => v.disziplinId === disziplin.id)
          .map(([key, v]) => ({ key, playerId: null, teamId: v.teamId, name: n.teamName(v.teamId), zusatz: spieltag(v.matchdayId), wert: v.pp, anzeige: `${de(v.pp)} PP` })),
      ),
    })),
  };
}

/* ---------- Ewig ---------- */

export function baueEwigeRekorde(gameState: GameState, spielerModell: BlSpielerModell, teamModell: BlTeamModell, ownTeamId: string | null = null): BlRekorde {
  gameState = mitEhemaligen(gameState);
  const n = nachschlagen(gameState);
  const saisons: BlSaisons = spielerModell.saisons;
  const wann = (nr: number, laufend: boolean) => `S${nr}${laufend ? " (läuft)" : ""}`;

  const spielerSaisons = spielerModell.spieler.flatMap((s) => s.saisons.map((x) => ({ s, x })));
  const jeSpielerSaison = (wert: (x: BlSpielerSaison) => number, anzeige: (w: number) => string, filter: (x: BlSpielerSaison) => boolean = () => true) =>
    oben(
      spielerSaisons.flatMap(({ s, x }) => {
        if (!filter(x)) return [];
        const w = wert(x);
        if (!(w > 0)) return [];
        return [{ key: `${s.key}-${x.nr}`, playerId: s.playerId, teamId: x.teamId, name: s.name, zusatz: `${wann(x.nr, x.laufend)} · ${n.teamName(x.teamId)} · ${x.e} ${x.e === 1 ? "Einsatz" : "Einsätze"}`, wert: w, anzeige: anzeige(w) }];
      }),
    );
  const karriere = (wert: (s: BlSpieler) => number, anzeige: (w: number) => string) =>
    oben(
      spielerModell.spieler.flatMap((s) => {
        const w = wert(s);
        if (!(w > 0)) return [];
        return [{ key: s.key, playerId: s.playerId, teamId: s.teamId, name: s.name, zusatz: `S${s.von}${s.bis !== s.von ? `–S${s.bis}` : ""} · ${s.teamId ? n.teamName(s.teamId) : "heute ohne Team"}`, wert: w, anzeige: anzeige(w) }];
      }),
    );

  const teamSaisons = teamModell.teams.flatMap((t) => t.saisons.map((x) => ({ t, x })));
  const jeTeamSaison = (wert: (x: BlTeamSaison) => number | null, anzeige: (w: number) => string, aufsteigend = false) =>
    oben(
      teamSaisons.flatMap(({ t, x }) => {
        const w = wert(x);
        if (w == null || (!aufsteigend && !(w > 0))) return [];
        const liga = teamModell.zweiLigen && x.liga ? ` · Liga ${x.liga}` : "";
        return [{ key: `${t.teamId}-${x.nr}`, playerId: null, teamId: t.teamId, name: t.name, zusatz: `${wann(x.nr, x.laufend)}${liga}`, wert: w, anzeige: anzeige(w) }];
      }),
      aufsteigend,
    );
  const jeTeam = (wert: (t: BlTeam) => number, anzeige: (w: number) => string) =>
    oben(
      teamModell.teams.flatMap((t) => {
        const w = wert(t);
        if (!(w > 0)) return [];
        const nr = t.saisons.filter((x) => x.meister).map((x) => `S${x.nr}`).join(", ");
        return [{ key: t.teamId, playerId: null, teamId: t.teamId, name: t.name, zusatz: nr, wert: w, anzeige: anzeige(w) }];
      }),
    );

  const pp = (w: number) => `${de(w)} PP`;
  const anzahl = (w: number) => String(w);

  const schnappschuesse = saisons.archivFehlt ? [] : leseSaisonSchnappschuesse(gameState).filter((s) => s.status !== "dry_run");
  const kader = oben(
    schnappschuesse.flatMap((s, i) =>
      resolveSeasonSnapshotTeamRecords(s).flatMap((row) => {
        const w = row.marketValueTotalEnd ?? row.marketValueEnd ?? null;
        if (w == null || !Number.isFinite(w) || w <= 0) return [];
        return [{ key: `${row.teamId}-${s.seasonId}`, playerId: null, teamId: row.teamId, name: n.teamName(row.teamId), zusatz: `S${saisonNr(s.seasonId, i + 1)} · Saisonende`, wert: w, anzeige: `${de(w)} C` }];
      }),
    ),
  );
  const vorstand = oben(
    schnappschuesse.flatMap((s, i) =>
      (s.gmAssignments ?? []).flatMap((gm) => {
        const w = gm.boardConfidenceValue;
        // Nebel: das Vorstandsvertrauen fremder Teams nie als Zahl, deshalb nur der eigene Klub.
        if (gm.teamId !== ownTeamId || w == null || !Number.isFinite(w)) return [];
        return [{ key: `${gm.teamId}-${s.seasonId}`, playerId: null, teamId: gm.teamId, name: n.teamName(gm.teamId), zusatz: `S${saisonNr(s.seasonId, i + 1)} · ${gm.gmName}`, wert: w, anzeige: de(w) }];
      }),
    ),
  );

  const alle: Array<Omit<BlRekord, "erklaerung"> & { erklaerung: string }> = [
    { id: "saison-pp", gruppe: "Spieler je Saison", titel: "Meiste PP in einer Saison", kurz: "PP in einer Saison", erklaerung: "Alle Player Points eines Spielers in einer Saison.", art: "spieler", zeilen: jeSpielerSaison((x) => x.pp, pp) },
    { id: "saison-schnitt", gruppe: "Spieler je Saison", titel: "Bester Schnitt einer Saison", kurz: "Schnitt je Einsatz", erklaerung: `Player Points je Einsatz, mindestens ${BL_SCHNITT_MINDEST} Einsätze in der Saison.`, art: "spieler", zeilen: jeSpielerSaison((x) => x.pp / x.e, (w) => `${de(w, 2)} PP`, (x) => x.e >= BL_SCHNITT_MINDEST) },
    { id: "saison-gold", gruppe: "Spieler je Saison", titel: "Meiste erste Plätze in einer Saison", kurz: "Gold in einer Saison", erklaerung: "Wie oft ein Spieler in einer Saison bester seiner Disziplin war.", art: "spieler", zeilen: jeSpielerSaison((x) => x.plaetze.gold ?? 0, anzahl) },
    { id: "saison-punkte", gruppe: "Spieler je Saison", titel: "Meiste Medaillenpunkte in einer Saison", kurz: "Punkte in einer Saison", erklaerung: "Medaillenpunkte plus Award-Punkte einer Saison, wie in der ewigen Rangliste.", art: "spieler", zeilen: jeSpielerSaison((x) => Math.round((x.mp + x.awards.reduce((a, w) => a + w.punkte, 0)) * 10) / 10, (w) => de(w)) },
    { id: "saison-sds", gruppe: "Spieler je Saison", titel: "Meiste „Spieler des Spieltags“", kurz: "Spieler des Spieltags", erklaerung: "Wie oft ein Spieler in einer Saison Spieler des Spieltags war.", art: "spieler", zeilen: jeSpielerSaison((x) => x.sds ?? 0, anzahl) },
    { id: "karriere-schalen", gruppe: "Karriere", titel: "Meiste Meisterschalen", kurz: "Meisterschalen", erklaerung: "Saisons, in denen der Spieler zur Meistermannschaft gehörte.", art: "spieler", zeilen: karriere((s) => s.meisterschalen.length, anzahl) },
    { id: "karriere-awards", gruppe: "Karriere", titel: "Meiste Auszeichnungen", kurz: "Auszeichnungen", erklaerung: "Alle Awards eines Spielers über seine Laufbahn.", art: "spieler", zeilen: karriere((s) => s.awards.length, anzahl) },
    { id: "karriere-einsaetze", gruppe: "Karriere", titel: "Meiste Einsätze", kurz: "Einsätze", erklaerung: "Alle Einsätze eines Spielers über alle Saisons.", art: "spieler", zeilen: karriere((s) => s.e, anzahl) },
    { id: "team-punkte", gruppe: "Teams", titel: "Meiste Tabellenpunkte in einer Saison", kurz: "Tabellenpunkte", erklaerung: "Punkte der Saisontabelle. Liga 1 und Liga 2 stehen in derselben Liste.", art: "team", zeilen: jeTeamSaison((x) => x.punkte, (w) => de(w, w % 1 ? 1 : 0)) },
    { id: "team-pp", gruppe: "Teams", titel: "Meiste Team-PP in einer Saison", kurz: "Team-PP", erklaerung: "Die Player Points aller Spieler eines Teams in einer Saison.", art: "team", zeilen: jeTeamSaison((x) => x.pp, pp) },
    { id: "team-siege", gruppe: "Teams", titel: "Meiste Siege in einer Saison", kurz: "Siege", erklaerung: "Gewonnene Disziplin-Duelle (3- und 2-Punkte-Siege).", art: "team", zeilen: jeTeamSaison((x) => (x.bilanz ? x.bilanz[0] + x.bilanz[1] : null), anzahl) },
    { id: "team-niederlagen", gruppe: "Teams", titel: "Wenigste Niederlagen in einer Saison", kurz: "Wenigste Niederlagen", erklaerung: "Nur abgeschlossene Saisons.", art: "team", zeilen: jeTeamSaison((x) => (!x.laufend && x.bilanz ? x.bilanz[3] : null), anzahl, true) },
    { id: "team-disziplinen", gruppe: "Teams", titel: "Meiste Disziplinen gewonnen", kurz: "Disziplin-Siege", erklaerung: "Disziplinen, in denen das Team in der Saisonwertung (PP) vorn lag, über alle Teams.", art: "team", zeilen: jeTeamSaison((x) => [...x.platzDisz.values()].filter((p) => p === 1).length, anzahl) },
    { id: "team-titel", gruppe: "Teams", titel: "Meiste Meisterschaften", kurz: "Meisterschaften", erklaerung: "Gewonnene Meisterschalen.", art: "team", zeilen: jeTeam((t) => t.saisons.filter((x) => x.meister).length, anzahl) },
    abloeseRekord(gameState, null),
    { id: "kaderwert", gruppe: "Geld und Vorstand", titel: "Höchster Kaderwert am Saisonende", kurz: "Höchster Kaderwert", erklaerung: "Die Marktwerte aller Kaderspieler zusammen, am Ende einer Saison.", art: "team", zeilen: kader },
    { id: "vorstand", gruppe: "Geld und Vorstand", titel: "Bestes Vertrauen deines Vorstands", kurz: "Vorstandsvertrauen", erklaerung: "Dein Klub am Ende jeder Saison, von 10. Das Vertrauen fremder Vorstände bleibt verdeckt.", art: "team", zeilen: vorstand },
  ];

  return {
    rekorde: alle,
    disziplinen: spielerModell.disziplinen.map((disziplin) => ({
      disziplin,
      spieler: oben(
        spielerSaisons.flatMap(({ s, x }) => {
          const zelle = x.disz.get(disziplin.id);
          if (!zelle || !(zelle.pp > 0)) return [];
          return [{ key: `${s.key}-${x.nr}`, playerId: s.playerId, teamId: x.teamId, name: s.name, zusatz: `${wann(x.nr, x.laufend)} · ${n.teamName(x.teamId)} · ${zelle.e} ${zelle.e === 1 ? "Einsatz" : "Einsätze"}`, wert: zelle.pp, anzeige: pp(zelle.pp) }];
        }),
      ),
      teams: oben(
        teamSaisons.flatMap(({ t, x }) => {
          const w = x.ppDisz.get(disziplin.id) ?? 0;
          if (!(w > 0)) return [];
          return [{ key: `${t.teamId}-${x.nr}`, playerId: null, teamId: t.teamId, name: t.name, zusatz: wann(x.nr, x.laufend), wert: w, anzeige: pp(w) }];
        }),
      ),
    })),
  };
}
