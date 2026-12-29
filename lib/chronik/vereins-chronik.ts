/**
 * VEREINSCHRONIK MITSCHREIBEN (26.12., Spur Menschen, Paket M13; `docs/regeln/menschen.md`). Kein Bildschirm: die lesbare
 * Chronik kommt in Etappe 4. Hier wird nur gesammelt, damit der Anfang der Geschichte nicht fehlt.
 *
 * Je Klub und Saison bleiben die `CHRONIK_PRO_SAISON` wichtigsten Einträge in `seasonState.vereinsChronik`, nur Kennungen,
 * keine Texte. Alles kommt aus schon gebuchten Daten, nichts wird neu gewertet oder verraten:
 *   derby         ids [Rivale, "sieg" | "remis" | "niederlage"]   Paarung des Spieltags, dieselbe Erkennung wie in der Arena
 *   sensation     ids [Spieler, Disziplin]                        `lib/season/sensation.ts`
 *   abschied      ids [Spieler] oder [Spieler, neuer Klub]        Transferhistorie (Verkauf, Vertragsende)
 *   zugang        ids [Spieler] oder [Spieler, alter Klub]        Transferhistorie (Kauf), ohne den Startdraft
 *   karriereende  ids [Spieler]                                   Karriereende-Buch, erst wenn ausgeführt (Nebel)
 *   aufstieg      ids [neue Liga]                                 Auf- und Abstiegsprotokoll
 *   titel         ids [Liga]                                      Endtabelle im Saison-Schnappschuss, Platz 1 der Liga
 *   freundschaft_bund ids [Spieler, Partner]                     Ereignisbuch: Brief T33 „Zusammengewachsen“ (auch KI-Klubs)
 *   bewaehrung: heute gibt es dafür keine Quelle. M12 trägt sie über `chronikFortschreiben` ein.
 *
 * Titel, Aufstieg und Karriereende entstehen erst nach dem letzten Spieltag. Deshalb schaut jeder Lauf auch in die Vorsaison;
 * sie werden am ersten Spieltag der neuen Saison nachgetragen.
 */
import { derbyGewesen } from "@/lib/rivalries/derby";
import type { ChronikEintrag, GameState } from "@/lib/data/olyDataTypes";
import { derbyIntensitaetZwischen } from "@/lib/arena/arena-stand";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { getLeagueLevel, leagueTierForLevel } from "@/lib/season/league-history";
import type { MenschenKontext } from "@/lib/season/menschen/kontext";
import { sensationenAm } from "@/lib/season/sensation";

/** Speicherrahmen je Klub und Saison: bei Überlauf fällt das Unwichtigste weg. */
export const CHRONIK_PRO_SAISON = 12;

/** Ab dieser Intensität ist eine Paarung ein Derby (wie beim Heimspiel in der Arena). */
const DERBY_AB = 2;

export type ChronikKandidat = { teamId: string; eintrag: ChronikEintrag };

/** Gewicht je Art; die Zuschläge stehen bei den Sammlern. */
export const CHRONIK_GEWICHT = {
  titel: 100,
  aufstieg: 90,
  bewaehrung: 75,
  karriereende: 70,
  freundschaft_bund: 65,
  derby: 44,
  sensation: 40,
  abschied: 35,
  zugang: 30,
} as const satisfies Record<ChronikEintrag["art"], number>;

const saisonNummer = (seasonId: string) => Number(/(\d+)$/.exec(seasonId)?.[1] ?? 0);

/** Derby und Sensation kann es je Saison mehrfach geben, alles andere je Klub und Beteiligten einmal. */
function schluessel(e: ChronikEintrag): string {
  const tag = e.art === "derby" || e.art === "sensation" ? e.matchdayId : "";
  return `${e.seasonId}|${e.art}|${tag}|${e.ids.join(",")}`;
}

/** Saisons im Klub bis zum Abgang: letzter Kauf durch den Klub, ohne Kauf seit Saison 1. */
function saisonsImKlub(gameState: GameState, teamId: string, playerId: string, seasonId: string): number {
  const bis = saisonNummer(seasonId);
  let seit = 1;
  for (const t of gameState.transferHistory ?? []) {
    if (t.playerId !== playerId || t.toTeamId !== teamId || t.transferType !== "buy") continue;
    const nr = saisonNummer(t.seasonId);
    if (nr <= bis && nr > seit) seit = nr;
  }
  return Math.max(0, bis - seit);
}

function derbys(gameState: GameState, klubs: Set<string>, matchdayId: string): ChronikKandidat[] {
  const seasonId = gameState.season.id;
  const paarungen = (gameState.seasonState.schedule ?? []).filter(
    (f) => f.matchdayId === matchdayId && klubs.has(f.homeTeamId) && klubs.has(f.awayTeamId) && f.homeTeamId !== f.awayTeamId,
  );
  if (!paarungen.length) return [];
  const ergebnisIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === seasonId && r.matchdayId === matchdayId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  const punkte = new Map<string, number>();
  for (const z of gameState.seasonState.disciplineResults ?? []) {
    if (ergebnisIds.has(z.matchdayResultId)) punkte.set(z.teamId, (punkte.get(z.teamId) ?? 0) + (z.teamPoints ?? 0));
  }
  // Bucht M4 (Derby mit Wirkung) das Derby selbst, gilt sein Ausgang: ein Spiel, ein Ergebnis.
  const gebucht = new Map(
    (gameState.seasonState.derbyBuch ?? [])
      .filter((d) => d.seasonId === seasonId && d.matchdayId === matchdayId)
      .map((d) => [d.teamId, d.ausgang]),
  );

  const aus: ChronikKandidat[] = [];
  for (const f of paarungen) {
    if (!derbyGewesen(gameState, f.homeTeamId, f.awayTeamId, matchdayId) || !punkte.has(f.homeTeamId) || !punkte.has(f.awayTeamId)) continue;
    const intensitaet = Math.max(DERBY_AB, derbyIntensitaetZwischen(gameState, f.homeTeamId, f.awayTeamId));
    for (const [teamId, rivale] of [
      [f.homeTeamId, f.awayTeamId],
      [f.awayTeamId, f.homeTeamId],
    ] as const) {
      const eigen = punkte.get(teamId)!;
      const fremd = punkte.get(rivale)!;
      const ausgang = gebucht.get(teamId) ?? (eigen > fremd ? "sieg" : eigen < fremd ? "niederlage" : "remis");
      const zuschlag = 2 * intensitaet + (ausgang === "sieg" ? 6 : ausgang === "niederlage" ? 2 : 0);
      aus.push({ teamId, eintrag: { seasonId, matchdayId, art: "derby", ids: [rivale, ausgang], gewicht: CHRONIK_GEWICHT.derby + zuschlag } });
    }
  }
  return aus;
}

function sensationen(gameState: GameState, klubs: Set<string>, matchdayId: string): ChronikKandidat[] {
  return sensationenAm(gameState, matchdayId)
    .filter((s) => klubs.has(s.teamId))
    .map((s) => ({
      teamId: s.teamId,
      eintrag: {
        seasonId: s.seasonId,
        matchdayId,
        art: "sensation",
        ids: [s.playerId, s.disciplineId],
        gewicht: CHRONIK_GEWICHT.sensation + Math.round(20 * s.sprung),
      },
    }));
}

/** Aus den Bund-Briefen (T33). Der Brief liegt vor seinem Spieltag, verbucht wird wie überall der gewertete davor. */
function buende(gameState: GameState, klubs: Set<string>, saisons: Set<string>): ChronikKandidat[] {
  return ereignisEintraege(gameState)
    .filter((e) => e.katalogNr === "T33" && e.platz === "kabine" && e.art === "brief" && saisons.has(e.seasonId) && klubs.has(e.teamId))
    .flatMap((e) =>
      e.spielerId && e.partnerId
        ? [
            {
              teamId: e.teamId,
              eintrag: {
                seasonId: e.seasonId,
                matchdayId: gameState.season.matchdayIds?.[e.spieltag - 2] ?? null,
                art: "freundschaft_bund" as const,
                ids: [e.spielerId, e.partnerId],
                gewicht: CHRONIK_GEWICHT.freundschaft_bund,
              },
            },
          ]
        : [],
    );
}

function abschiede(gameState: GameState, klubs: Set<string>, saisons: Set<string>): ChronikKandidat[] {
  const imKader = new Set(gameState.rosters.map((r) => `${r.teamId}|${r.playerId}`));
  const aus: ChronikKandidat[] = [];
  for (const t of gameState.transferHistory ?? []) {
    if (!saisons.has(t.seasonId) || t.transferType === "buy" || !t.fromTeamId || !klubs.has(t.fromTeamId)) continue;
    // Wer wieder da ist (Verkauf und Rückkauf im selben Fenster), hat sich nicht verabschiedet.
    if (imKader.has(`${t.fromTeamId}|${t.playerId}`)) continue;
    const ziel = t.toTeamId ?? t.zielKlubId;
    // Zuschlag: lange dabei zählt am meisten, der Marktwert gedämpft.
    const zuschlag = 8 * saisonsImKlub(gameState, t.fromTeamId, t.playerId, t.seasonId) + Math.round(2 * Math.log2(1 + Math.max(0, t.marketValue || 0)));
    aus.push({
      teamId: t.fromTeamId,
      eintrag: {
        seasonId: t.seasonId,
        matchdayId: t.matchdayId ?? null,
        art: "abschied",
        ids: ziel ? [t.playerId, ziel] : [t.playerId],
        gewicht: CHRONIK_GEWICHT.abschied + zuschlag,
      },
    });
  }
  return aus;
}

/** Neue Gesichter (W9). Der Startdraft zaehlt nicht: sonst bestuende die erste Saison nur aus ihm. */
function zugaenge(gameState: GameState, klubs: Set<string>, saisons: Set<string>): ChronikKandidat[] {
  const kader = new Map(gameState.rosters.map((r) => [`${r.teamId}|${r.playerId}`, r]));
  const aus: ChronikKandidat[] = [];
  for (const t of gameState.transferHistory ?? []) {
    if (!saisons.has(t.seasonId) || t.transferType !== "buy" || !t.toTeamId || !klubs.has(t.toTeamId) || t.source === "ai_roster_fill") continue;
    const zeile = kader.get(`${t.toTeamId}|${t.playerId}`);
    // Wer nicht mehr da ist, ist kein Zugang mehr wert; wer aus dem Startdraft stammt, auch nicht.
    if (!zeile || zeile.draftPickS1 || /draft/i.test(`${t.phase ?? ""} ${t.source ?? ""}`)) continue;
    const zuschlag = Math.round(2 * Math.log2(1 + Math.max(0, t.marketValue || 0)));
    aus.push({
      teamId: t.toTeamId,
      eintrag: { seasonId: t.seasonId, matchdayId: t.matchdayId ?? null, art: "zugang", ids: t.fromTeamId ? [t.playerId, t.fromTeamId] : [t.playerId], gewicht: CHRONIK_GEWICHT.zugang + zuschlag },
    });
  }
  return aus;
}

function karriereenden(gameState: GameState, klubs: Set<string>, saisons: Set<string>): ChronikKandidat[] {
  const buch = gameState.seasonState.karriereBuch;
  if (!buch?.ausgefuehrt || !saisons.has(buch.seasonId)) return [];
  return buch.entscheidungen
    .filter((e) => e.ende && e.teamId && klubs.has(e.teamId))
    .map((e) => ({
      teamId: e.teamId!,
      eintrag: {
        seasonId: buch.seasonId,
        matchdayId: null,
        art: "karriereende",
        ids: [e.playerId],
        gewicht: CHRONIK_GEWICHT.karriereende + 5 * saisonsImKlub(gameState, e.teamId!, e.playerId, buch.seasonId),
      },
    }));
}

/** Titel und Aufstieg abgeschlossener Saisons (nie der laufenden). */
function saisonErfolge(gameState: GameState, klubs: Set<string>, saisons: Set<string>): ChronikKandidat[] {
  const aus: ChronikKandidat[] = [];
  const abgeschlossen = (seasonId: string) => saisons.has(seasonId) && seasonId !== gameState.season.id;
  const ligaDamals = new Map<string, string | null>();
  for (const s of gameState.seasonState.seasonSnapshots ?? []) {
    if (!abgeschlossen(s.seasonId) || s.status === "dry_run") continue;
    for (const zeile of s.finalStandings) {
      ligaDamals.set(`${s.seasonId}|${zeile.teamId}`, zeile.leagueTier ?? null);
      if (zeile.rank !== 1 || !klubs.has(zeile.teamId)) continue;
      const ids = zeile.leagueTier ? [zeile.leagueTier] : [];
      // Der Meister der ersten Liga wiegt am schwersten.
      const gewicht = CHRONIK_GEWICHT.titel - ((getLeagueLevel(zeile.leagueTier) ?? 1) - 1) * 5;
      aus.push({ teamId: zeile.teamId, eintrag: { seasonId: s.seasonId, matchdayId: null, art: "titel", ids, gewicht } });
    }
  }
  for (const log of gameState.seasonState.leagueMovementLogs ?? []) {
    if (!abgeschlossen(log.seasonId)) continue;
    for (const teamId of log.promotedTeamIds) {
      if (!klubs.has(teamId)) continue;
      const stufe = getLeagueLevel(ligaDamals.get(`${log.seasonId}|${teamId}`));
      const ids = stufe && stufe > 1 ? [leagueTierForLevel(stufe - 1)] : [];
      aus.push({ teamId, eintrag: { seasonId: log.seasonId, matchdayId: null, art: "aufstieg", ids, gewicht: CHRONIK_GEWICHT.aufstieg } });
    }
  }
  return aus;
}

/** Was nach diesem Spieltag in die Chronik gehört (aller Klubs, noch ungekürzt). */
export function chronikKandidaten(gameState: GameState, kontext: MenschenKontext): ChronikKandidat[] {
  const klubs = new Set(gameState.teams.map((t) => t.teamId));
  const nr = saisonNummer(gameState.season.id);
  const saisons = new Set([gameState.season.id]);
  if (nr > 1) saisons.add(gameState.season.id.replace(/\d+$/, String(nr - 1)));
  return [
    ...saisonErfolge(gameState, klubs, saisons),
    ...karriereenden(gameState, klubs, saisons),
    ...derbys(gameState, klubs, kontext.matchdayId),
    ...abschiede(gameState, klubs, saisons),
    ...zugaenge(gameState, klubs, saisons),
    ...buende(gameState, klubs, saisons),
    ...sensationen(gameState, klubs, kontext.matchdayId),
  ];
}

/**
 * Trägt Kandidaten ein: nichts doppelt, je Klub und Saison bleiben die `CHRONIK_PRO_SAISON` schwersten (bei Gleichstand das
 * ältere). Die Reihenfolge des Eintragens bleibt. Ohne Änderung dieselbe Referenz. Auch der Weg für M5 und M12.
 */
export function chronikFortschreiben(gameState: GameState, kandidaten: readonly ChronikKandidat[]): GameState {
  const bisher = gameState.seasonState.vereinsChronik ?? {};
  const neuJeKlub = new Map<string, ChronikEintrag[]>();
  for (const k of kandidaten) {
    const liste = neuJeKlub.get(k.teamId);
    if (liste) liste.push(k.eintrag);
    else neuJeKlub.set(k.teamId, [k.eintrag]);
  }

  const buch: Record<string, ChronikEintrag[]> = { ...bisher };
  let geaendert = false;
  for (const [teamId, neue] of neuJeKlub) {
    const alt = bisher[teamId] ?? [];
    const bekannt = new Set(alt.map(schluessel));
    const alle = [...alt];
    for (const e of neue) {
      const s = schluessel(e);
      if (bekannt.has(s)) continue;
      bekannt.add(s);
      alle.push(e);
    }
    if (alle.length === alt.length) continue;

    const bleibt = new Set<ChronikEintrag>();
    const jeSaison = new Map<string, number>();
    // Stabile Sortierung: bei gleichem Gewicht bleibt, was zuerst da war.
    for (const e of [...alle].sort((a, b) => b.gewicht - a.gewicht)) {
      const anzahl = jeSaison.get(e.seasonId) ?? 0;
      if (anzahl >= CHRONIK_PRO_SAISON) continue;
      jeSaison.set(e.seasonId, anzahl + 1);
      bleibt.add(e);
    }
    const liste = alle.filter((e) => bleibt.has(e));
    if (liste.length === alt.length && liste.every((e, i) => e === alt[i])) continue;
    buch[teamId] = liste;
    geaendert = true;
  }
  return geaendert ? { ...gameState, seasonState: { ...gameState.seasonState, vereinsChronik: buch } } : gameState;
}
