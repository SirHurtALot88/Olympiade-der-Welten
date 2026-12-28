/**
 * KLUBS im Reiter Charakter: reine Anzeige zum Klub-Buch (`klub-buch.ts`).
 *
 * Mit aktiver Regel liest sie das gebuchte Buch. In laufenden Spielständen ohne Regel baut sie einen RÜCKBLICK aus dem, was gespeichert ist
 * (Saisonstände, Transfers, Zusagen, Verlängerungen); Moral von früher ist dort nicht bekannt, alte Abschiede sind nur grob. Nichts wird geschrieben.
 *
 * Wer sieht was (Konzept, Mehrspieler): eigener Spieler Zahl, Stufe, Tagebuch; früherer eigener Spieler Zahl und Tagebuch zum eigenen Klub;
 * fremd und gescoutet nur die Stufe als Wort; ungescoutet nur die Karriere (wo, wie lange).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { extractSeasonNumber, getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import {
  abschiedAnlaesse,
  bucheAbschiedAufPaar,
  istAbschied,
  klubBuchVon,
  klubWert,
  loreFuer,
  neuesPaar,
  saisonAnlaesse,
  type KlubPaar,
} from "@/lib/klub/klub-buch";
import { KLUB_ANLASS, KLUB_LORE, KLUB_VERBLASSEN, klubStufe, type KlubAnlass, type KlubStufeId } from "@/lib/klub/klub-regeln";
import { klubVerhaeltnisAktivFuer, klubVerhaeltnisAusgeblendet } from "@/lib/resolve/klub-verhaeltnis";
import { herzAktiv } from "@/lib/wechsel/herz";

/** Rückblick aus der Vorgeschichte für EINEN Spieler (laufende Spielstände ohne gebuchtes Klub-Buch). */
export function klubRueckblickFuer(gameState: GameState, playerId: string): Record<string, KlubPaar> {
  const jetzt = getCurrentSeasonNumber(gameState) ?? 1;
  const s = gameState.seasonState;
  const klubs = new Set(gameState.teams.map((t) => t.teamId));
  const paare: Record<string, KlubPaar> = {};
  const holen = (teamId: string, saison: number) => (paare[teamId] ??= neuesPaar(playerId, teamId, saison));

  const schnappschuesse = new Map<number, NonNullable<typeof s.seasonSnapshots>[number]>();
  for (const snap of s.seasonSnapshots ?? []) {
    const nummer = extractSeasonNumber({ seasonId: snap.seasonId, seasonName: snap.seasonName });
    if (nummer != null && nummer < jetzt && snap.status !== "dry_run") schnappschuesse.set(nummer, snap);
  }
  const abgaenge = (gameState.transferHistory ?? []).filter((e) => e.playerId === playerId && istAbschied(e) && klubs.has(e.fromTeamId!));

  for (let saison = 1; saison <= jetzt; saison += 1) {
    const snap = schnappschuesse.get(saison);
    const leistung = snap?.playerPerformances.find((p) => p.playerId === playerId);
    const teamId = leistung?.teamId;
    let imKlub: string | null = null;
    if (snap && teamId && klubs.has(teamId)) {
      imKlub = teamId;
      const paar = holen(teamId, saison);
      paar.weg = null;
      paar.abschied = null;
      const anlaesse: KlubAnlass[] = ["saison"];
      const zusage = (gameState.playerRelationshipEvents ?? []).find((e) => e.seasonId === snap.seasonId && e.teamId === teamId && e.playerId === playerId);
      if (zusage) {
        if (zusage.reason.startsWith("promised_role_exceeded")) anlaesse.push("rolle_uebertroffen");
        else if (zusage.reason.startsWith("promised_role_broken")) anlaesse.push("rolle_gebrochen");
        else anlaesse.push("rolle_gehalten");
      }
      if (snap.finalStandings.find((t) => t.teamId === teamId)?.isGold) anlaesse.push("meister");
      const liga = (s.leagueMovementLogs ?? []).find((log) => log.seasonId === snap.seasonId);
      if (liga?.promotedTeamIds.includes(teamId)) anlaesse.push("aufstieg");
      if (liga?.relegatedTeamIds.includes(teamId)) anlaesse.push("abstieg");
      if ((gameState.teamCaptains ?? []).some((c) => c.seasonId === snap.seasonId && c.teamId === teamId && c.playerId === playerId)) anlaesse.push("kapitaen");
      if ((s.contractEvents ?? []).some((e) => e.seasonId === snap.seasonId && e.teamId === teamId && e.playerId === playerId && e.eventType === "contract_renewed")) anlaesse.push("verlaengert");
      for (const anlass of anlaesse) {
        paar.log.push([saison, anlass, KLUB_ANLASS[anlass].punkte]);
        paar.b = Math.max(-100 - paar.f, Math.min(100 - paar.f, paar.b + KLUB_ANLASS[anlass].punkte));
      }
      paar.s += 1;
      paar.von ??= saison;
    }
    for (const eintrag of abgaenge.filter((e) => extractSeasonNumber({ seasonId: e.seasonId }) === saison)) {
      const paar = holen(eintrag.fromTeamId!, saison);
      if (paar.weg === saison) continue;
      paar.von ??= saison;
      bucheAbschiedAufPaar(paar, saison, abschiedAnlaesse(gameState, eintrag, { moral: null, absicht: null }));
    }
    if (saison < jetzt) {
      for (const [klub, paar] of Object.entries(paare)) {
        if (klub !== imKlub && paar.weg != null && paar.weg < saison) paar.b *= KLUB_VERBLASSEN;
      }
    }
  }
  return paare;
}

export type KlubZeile = {
  teamId: string;
  name: string;
  jetzt: boolean;
  /** `null` = der Betrachter darf keine Zahl sehen. */
  wert: number | null;
  /** `null` = der Betrachter darf nicht einmal die Stufe sehen (nur Karriere). */
  stufe: { id: KlubStufeId; name: string } | null;
  abschiedWert: number | null;
  von: number | null;
  saisons: number;
  text: string;
  abschiedGrund: string | null;
  /** Die wievielte Saison beim Klub gerade läuft (nur beim aktuellen Klub aussagekräftig). */
  laufend: number;
  grund: string | null;
};

export type KlubTagebuchSpalte = { saison: number; laeuft: boolean; zeilen: Array<{ name: string; punkte: number }>; summe: number };

export type KlubSicht = {
  art: "zahl" | "wort" | "karriere";
  /** Aus der Vorgeschichte nachgetragen (laufendes Spiel ohne Regel). */
  rueckblick: boolean;
  /** Teil `herz`: das Verhältnis zählt beim Wechsel und beim Gehalt. */
  wirkt: boolean;
  zeilen: KlubZeile[];
  tagebuch: { teamId: string; name: string; spalten: KlubTagebuchSpalte[] } | null;
};

function gruppiert(eintraege: ReadonlyArray<[number, KlubAnlass, number]>): Array<{ name: string; punkte: number }> {
  const summen = new Map<KlubAnlass, { punkte: number; anzahl: number }>();
  for (const [, anlass, punkte] of eintraege) {
    const alt = summen.get(anlass) ?? { punkte: 0, anzahl: 0 };
    summen.set(anlass, { punkte: alt.punkte + punkte, anzahl: alt.anzahl + 1 });
  }
  return [...summen].map(([anlass, x]) => ({ name: x.anzahl > 1 ? `${KLUB_ANLASS[anlass].name} (${x.anzahl}x)` : KLUB_ANLASS[anlass].name, punkte: x.punkte }));
}

/** Was der Betrachter in Spieler-Akte „Klubs“ sieht; `null`, wenn die Anzeige abgeschaltet ist. */
export function klubSichtFuer(eingabe: {
  gameState: GameState;
  playerId: string;
  betrachterTeamId: string | null;
  /** 3 = eigener Spieler; 1/2 = gescoutet; 0 = unbekannt (dieselbe Stufe wie beim Charakter). */
  stufe: number;
}): KlubSicht | null {
  const { gameState, playerId, betrachterTeamId, stufe } = eingabe;
  if (klubVerhaeltnisAusgeblendet(gameState)) return null;
  const aktiv = klubVerhaeltnisAktivFuer(gameState);
  const paare: Record<string, KlubPaar> = aktiv ? (klubBuchVon(gameState)?.paare[playerId] ?? {}) : klubRueckblickFuer(gameState, playerId);
  const jetzt = getCurrentSeasonNumber(gameState) ?? 1;
  const eigen = stufe === 3;
  const aktuellerKlub = gameState.rosters.find((r) => r.playerId === playerId)?.teamId ?? null;
  const teamName = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  const art: KlubSicht["art"] = eigen ? "zahl" : stufe >= 1 ? "wort" : "karriere";

  const ids = new Set<string>(Object.keys(paare));
  if (aktuellerKlub) ids.add(aktuellerKlub);
  for (const l of KLUB_LORE) if (l.playerId === playerId) ids.add(l.teamId);

  const zeilen: KlubZeile[] = [...ids]
    .filter((teamId) => teamName.has(teamId))
    .map((teamId) => {
      const paar = paare[teamId] ?? neuesPaar(playerId, teamId, jetzt);
      const wert = klubWert(paar);
      const hier = teamId === aktuellerKlub;
      const eigenerKlub = teamId === betrachterTeamId && (paar.s > 0 || paar.weg != null);
      const sichtbar: KlubSicht["art"] = eigen || eigenerKlub ? "zahl" : art;
      const abschied = !hier && paar.weg != null ? paar.log.filter(([s, a]) => s === paar.weg && a.startsWith("ab_")) : [];
      const laufend = hier ? paar.s + (aktiv && klubBuchVon(gameState)?.saisons.includes(gameState.season.id) ? 0 : 1) : paar.s;
      const zeit = hier
        ? `jetzt · seit Saison ${paar.von ?? jetzt} · ${laufend}. Saison`
        : paar.von != null && paar.weg != null && paar.von !== paar.weg
          ? `Saison ${paar.von}–${paar.weg}`
          : paar.weg != null || paar.s > 0
            ? `Saison ${paar.weg ?? paar.von ?? "?"}`
            : "nie dort gespielt";
      const grund = abschied[0] && sichtbar !== "karriere" ? KLUB_ANLASS[abschied[0][1]].name : null;
      return {
        teamId,
        laufend,
        name: teamName.get(teamId)!,
        jetzt: hier,
        wert: sichtbar === "zahl" ? wert : null,
        stufe: sichtbar === "karriere" ? null : klubStufe(wert),
        abschiedWert: sichtbar === "zahl" && !hier ? (paar.abschied ?? null) : null,
        von: paar.von,
        saisons: paar.s,
        text: grund ? `${zeit} · ${grund.split(",")[0]}` : zeit,
        abschiedGrund: grund,
        grund: paar.s === 0 && paar.weg == null ? (loreFuer(playerId, teamId)?.grund ?? null) : null,
      };
    })
    // Ungescoutet zeigt nur, wo er wirklich war: die Lore-Zeile ohne Laufbahn verriete den Wert.
    .filter((z) => z.stufe != null || z.jetzt || z.saisons > 0 || paare[z.teamId]?.weg != null)
    .sort((a, b) => Number(b.jetzt) - Number(a.jetzt) || (b.wert ?? 0) - (a.wert ?? 0) || (b.von ?? 0) - (a.von ?? 0) || a.name.localeCompare(b.name, "de"));

  const buchKlub = eigen ? aktuellerKlub : zeilen.find((z) => z.teamId === betrachterTeamId && z.wert != null)?.teamId ?? null;
  let tagebuch: KlubSicht["tagebuch"] = null;
  if (buchKlub) {
    const log = paare[buchKlub]?.log ?? [];
    const spalten: KlubTagebuchSpalte[] = [...new Set(log.map(([s]) => s))]
      .sort((a, b) => a - b)
      .map((saison) => {
        const zeilenSaison = gruppiert(log.filter(([s]) => s === saison));
        return { saison, laeuft: false, zeilen: zeilenSaison, summe: zeilenSaison.reduce((sum, z) => sum + z.punkte, 0) };
      });
    const gebucht = aktiv && (klubBuchVon(gameState)?.saisons.includes(gameState.season.id) ?? false);
    if (buchKlub === aktuellerKlub && !gebucht) {
      const vorschau = gruppiert(saisonAnlaesse(gameState, playerId, buchKlub, false).map((a) => [jetzt, a, KLUB_ANLASS[a].punkte] as [number, KlubAnlass, number]));
      const schonDa = spalten.find((s) => s.saison === jetzt);
      if (!schonDa) spalten.push({ saison: jetzt, laeuft: true, zeilen: vorschau, summe: vorschau.reduce((sum, z) => sum + z.punkte, 0) });
    }
    tagebuch = { teamId: buchKlub, name: teamName.get(buchKlub) ?? buchKlub, spalten: spalten.slice(-3) };
  }
  return { art, rueckblick: !aktiv, wirkt: herzAktiv(gameState), zeilen, tagebuch };
}
