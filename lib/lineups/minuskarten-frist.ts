/**
 * MINUSKARTEN-FRIST (Chris, 22.12.): offene Minuskarten sind kein Grund zum sofortigen Handeln. Gemeldet wird erst, wenn
 * HEUTE mindestens eine gelegt werden muss, weil sonst nicht mehr alle bis Saisonende unterkommen. Vorher gibt es nur den
 * ruhigen Hinweis, ab welchem Spieltag das so ist.
 *
 * Platz je Spieltag: eine Minuskarte je Disziplin (D1 und D2, nur der erste Kartenplatz; der zweite nimmt nur Pluskarten).
 * Eine schon gewertete Disziplin und eine Disziplin, auf der heute schon eine Minuskarte liegt, bieten keinen Platz mehr.
 * Gespielt ist eine Karte, sobald sie in einer Einsatzliste steckt (`getTeamFormCardOptions`, dieselbe Quelle wie die
 * Strafe am Saisonende).
 */
import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import { getTeamFormCardOptions, normalizeLineupDraftModifiers } from "@/lib/lineups/legacy-lineup-modifiers";
import { getMatchdayScoringProgress, getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

export type MinuskartenFrist = {
  /** Ungespielte Minuskarten dieser Saison. */
  offen: number;
  /** Strafe am Saisonende, wenn keine davon mehr gelegt wird. */
  strafpunkte: number;
  /** Erster Spieltag (Nummer), ab dem jedes Mal mindestens eine gelegt werden muss. `null`: passt gar nicht mehr unter. */
  abSpieltag: number | null;
  spieltagHeute: number;
  /** So viele müssen heute noch gelegt werden (0: heute besteht kein Zwang). */
  heutePflicht: number;
  /** So viele Disziplinen können heute noch eine aufnehmen. */
  heuteFrei: number;
  /** Strafe, die auch bei bestem Legen ab jetzt nicht mehr zu vermeiden ist. */
  sicherePunkte: number;
  /** Was mindestens fällig wird, wenn die heutigen Pflichtkarten liegen bleiben (die kleinsten offenen Werte). */
  verpasstPunkte: number;
};

const SEITEN = ["d1", "d2"] as const;

function seitenJeSpieltag(gameState: GameState, matchdayId: string): number {
  const eintrag = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
  const belegt = [eintrag?.discipline1?.disciplineId, eintrag?.discipline2?.disciplineId].filter(Boolean).length;
  return belegt > 0 ? belegt : SEITEN.length;
}

/** Die Einsatzliste rechnet mit dem, was gerade auf dem Schirm liegt, auch bevor es gespeichert ist. */
export function mitHeutigerWahl(gameState: GameState, teamId: string, modifiers: LineupDraftModifiers): GameState {
  const seasonId = gameState.season.id;
  const matchdayId = gameState.matchdayState.matchdayId;
  const drafts = gameState.seasonState.lineupDrafts ?? [];
  const istHeute = (d: (typeof drafts)[number]) => d.seasonId === seasonId && d.matchdayId === matchdayId && d.teamId === teamId;
  const heute = drafts.find(istHeute) ?? ({ lineupId: "bildschirm", seasonId, matchdayId, teamId, entries: [] } as unknown as (typeof drafts)[number]);
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, lineupDrafts: [...drafts.filter((d) => !istHeute(d)), { ...heute, modifiers }] },
  };
}

/** `null`: nichts offen (oder die Strafe dieser Saison ist schon gebucht). */
export function minuskartenFristFuer(
  eingabe: GameState,
  teamId: string,
  optionen?: { heuteModifiers?: LineupDraftModifiers | null },
): MinuskartenFrist | null {
  const gameState = optionen?.heuteModifiers ? mitHeutigerWahl(eingabe, teamId, optionen.heuteModifiers) : eingabe;
  const seasonId = gameState.season.id;
  if ((gameState.seasonState.formCardPenaltyAppliedSeasonIds ?? []).includes(seasonId)) return null;

  const karten = getTeamFormCardOptions({ gameState, seasonId, teamId });
  const offeneWerte = karten
    .filter((k) => k.value < 0 && !k.isUsed)
    .map((k) => Math.abs(k.value))
    .sort((a, b) => a - b);
  const offen = offeneWerte.length;
  if (offen === 0) return null;

  const spieltage = gameState.season.matchdayIds ?? [];
  const heuteId = gameState.matchdayState.matchdayId;
  const heuteIndex = Math.max(0, spieltage.indexOf(heuteId));

  const stand = getMatchdayScoringProgress(gameState, heuteId);
  const draft = (gameState.seasonState.lineupDrafts ?? []).find(
    (d) => d.seasonId === seasonId && d.matchdayId === heuteId && d.teamId === teamId,
  );
  const gelegt = normalizeLineupDraftModifiers(draft?.modifiers);
  const minusIds = new Set(karten.filter((k) => k.value < 0).map((k) => k.id));
  const heuteFrei = SEITEN.filter((seite) => {
    const s = stand[seite];
    if (stand.completion === "complete" || s.scored) return false;
    if (!s.required && (stand.d1.required || stand.d2.required)) return false;
    return !minusIds.has(gelegt[seite].primaryFormCardId ?? "");
  }).length;

  // Plätze NACH Spieltag i, von hinten aufsummiert.
  const platzNach: number[] = new Array(spieltage.length).fill(0);
  for (let i = spieltage.length - 2; i >= 0; i -= 1) {
    platzNach[i] = platzNach[i + 1]! + seitenJeSpieltag(gameState, spieltage[i + 1]!);
  }
  const spaeter = platzNach[heuteIndex] ?? 0;

  let abSpieltag: number | null = null;
  if (offen <= heuteFrei + spaeter) {
    abSpieltag = heuteIndex + 1;
    if (offen <= spaeter) {
      const index = platzNach.findIndex((platz, i) => i > heuteIndex && offen > platz);
      abSpieltag = (index < 0 ? spieltage.length - 1 : index) + 1;
    }
  }

  const zuViele = Math.max(0, offen - heuteFrei - spaeter);
  const punkte = (werte: number[]) => Math.round(werte.reduce((s, w) => s + w * 0.5, 0));
  return {
    offen,
    strafpunkte: punkte(offeneWerte),
    abSpieltag,
    spieltagHeute: heuteIndex + 1,
    heutePflicht: Math.min(heuteFrei, Math.max(0, offen - spaeter)),
    heuteFrei,
    sicherePunkte: punkte(offeneWerte.slice(0, zuViele)),
    verpasstPunkte: punkte(offeneWerte.slice(0, Math.min(heuteFrei, Math.max(0, offen - spaeter)))),
  };
}

const karten = (n: number) => (n === 1 ? "1 Minuskarte" : `${n} Minuskarten`);

/** Titel und Satz der Meldung, wenn heute etwas gelegt werden muss; sonst `null`. */
export function minuskartenPflichtText(frist: MinuskartenFrist | null): { titel: string; satz: string } | null {
  if (!frist || frist.heutePflicht <= 0) return null;
  const titel = frist.heutePflicht === 1 ? "Heute eine Minuskarte legen" : `Heute ${frist.heutePflicht} Minuskarten legen`;
  // Kurz halten (23.12.): die Startseite zeigt den Satz ganz; wie viele heute, steht schon im Titel.
  const kosten = frist.strafpunkte > 0 ? `, liegen lassen kostet ${frist.strafpunkte} Strafpunkte.` : ".";
  const sicher = frist.sicherePunkte > 0 ? ` ${frist.sicherePunkte} Strafpunkte sind schon sicher.` : "";
  return { titel, satz: `${karten(frist.offen)} noch offen${kosten} Lege sie in der Aufstellung bei den Formkarten.${sicher}` };
}

/** Warnung beim Abgeben, wenn heute Pflichtkarten fehlen; sonst `null`. */
export function pflichtKartenWarnung(anzahl: number, punkte: number): string | null {
  if (anzahl <= 0) return null;
  const fehlt = anzahl === 1 ? "1 Pflichtkarte fehlt" : `${anzahl} Pflichtkarten fehlen`;
  return punkte > 0 ? `${fehlt} · kostet am Saisonende ${punkte} Punkte` : fehlt;
}

/** Erklärung zur Warnung, nur beim Zeigen mit der Maus. */
export const PFLICHTKARTEN_ERKLAERUNG =
  "Jede Minuskarte muss bis Saisonende gelegt werden. Je Spieltag passt nur eine je Disziplin, was heute fehlt, lässt sich nicht nachholen.";

/** Ab jetzt muss gelegt werden (oder es passen schon nicht mehr alle unter): der Hinweis wird in Warnfarbe gezeigt. */
export function minuskartenDringend(frist: MinuskartenFrist | null): boolean {
  return Boolean(frist && (frist.heutePflicht > 0 || frist.abSpieltag == null));
}

/** Ruhiger Zähler am Ort, wo man Formkarten legt. */
export function minuskartenHinweis(frist: MinuskartenFrist | null): string | null {
  if (!frist) return null;
  const offen = `${frist.offen} offen`;
  // Was liegen bleibt, kostet am Saisonende Punkte (23.12.): das gehört an den Zähler, nicht erst in die Abrechnung.
  const kosten = frist.strafpunkte > 0 ? ` · liegen lassen kostet ${frist.strafpunkte} P.` : "";
  if (frist.heutePflicht > 0) return `${offen}, ab jetzt Pflicht${kosten}`;
  if (frist.abSpieltag == null) return `${offen}, passen nicht mehr alle${kosten}`;
  return `${offen}, Pflicht ab Spieltag ${frist.abSpieltag}${kosten}`;
}
