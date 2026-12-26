/**
 * FORM LENKEN (26.12., Spur Menschen M9a, Teil „form“): was der Manager an der Form selbst beeinflussen kann.
 * Chris (26.12.): Form zählt nur dann stärker, wenn man sie besser einbinden und aktiv beeinflussen kann.
 *
 * Vier Hebel, alle in Form-Punkten (0..100, eine Stufe = 15) und zusätzlich zum normalen Schritt:
 *   Lieblingsdisziplin  gespielt in einer der zwei Lieblings-Disziplinen der Saison: das Formziel steigt
 *   Frisch              gespielt und danach kaum erschöpft: das Formziel steigt
 *   Pause               nicht gespielt, gesund und im Tief: die Form kommt schneller zur Mitte zurück
 *   Formwoche           bis zu zwei Spieler je Spieltag (lib/morale/formwoche.ts); kostet Entwicklung, nutzt sich ab
 *
 * Gilt für Mensch und KI gleich und nur mit `menschenTeilAktiv(gameState, "form")`. Jeder Anteil steht im Form-Verlauf
 * (`s`), damit Begründung, Zerlegung und Form-Bilanz genau das zeigen, was gebucht wurde.
 * Die Zahlen sind Vorschläge aus dem Bauplan und ungemessen. Alle Werte sind Schritte, keine Deckel.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { formwocheAngesetzt, formwocheFaktor } from "@/lib/morale/formwoche";
import {
  FORM_LERN_RATE,
  FORM_MORAL_NEUTRAL,
  FORM_RUHE_RUECKFALL,
  type FormLenkung,
  type FormSteuerung,
} from "@/lib/morale/form-moral-modifikator";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { leiteTrainingsVorliebenAb } from "@/lib/training/trainings-vorlieben";

/** So weit steigt das Formziel nach einem Einsatz in einer Lieblings-Disziplin. */
export const FORM_LIEBLING_ZIEL_PUNKTE = 8;
/** So weit steigt das Formziel, wenn der Spieler nach dem Einsatz noch frisch ist. */
export const FORM_FRISCH_ZIEL_PUNKTE = 6;
/** Frisch = Erschöpfung nach dem Spieltag höchstens so hoch (am Abbild vom 26.12. etwa die Hälfte der Kader). */
export const FORM_FRISCH_BIS_ERSCHOEPFUNG = 20;
/** Rückkehr zur Mitte für einen gesunden Pausierten im Tief (sonst `FORM_RUHE_RUECKFALL` = 0,15). */
export const FORM_PAUSE_RUECKFALL_IM_TIEF = 0.35;
/** Formwoche: Punkte bis zur Mitte; darüber weich weniger (bei Form 75 noch die Hälfte, bei 100 nichts). */
export const FORMWOCHE_PUNKTE = 12;

const rund = (wert: number) => Math.round(wert * 10) / 10;

export function formwochePunkte(form: number): number {
  return FORMWOCHE_PUNKTE * Math.max(0, Math.min(1, (100 - form) / (100 - FORM_MORAL_NEUTRAL)));
}

/** Die Lenkung für EINEN Spieltag; `null`, wenn das Spiel den Teil nicht hat (dann rechnet die Form wie vorher). */
export function formLenkungFuerSpieltag(gameState: GameState, matchdayId: string): FormLenkung | null {
  if (!menschenTeilAktiv(gameState, "form", matchdayId)) return null;
  const seasonId = gameState.season.id;
  const ergebnisIds = new Set(
    (gameState.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === seasonId && e.matchdayId === matchdayId).map((e) => e.id),
  );
  const disziplinen = new Map<string, Set<string>>();
  for (const zeile of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ergebnisIds.has(zeile.matchdayResultId)) continue;
    const menge = disziplinen.get(zeile.playerId) ?? new Set<string>();
    menge.add(zeile.disciplineId);
    disziplinen.set(zeile.playerId, menge);
  }
  const mitVorlieben = trainingsVorliebenAktivFuer(gameState);
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));

  return ({ playerId, teamId, vorher, form, eingesetzt, verletzt, erschoepfung }) => {
    const anteile: FormSteuerung = {};
    if (eingesetzt && !verletzt) {
      const player = spieler.get(playerId);
      const gespielt = disziplinen.get(playerId);
      if (mitVorlieben && player && gespielt && leiteTrainingsVorliebenAb(player, seasonId).lieblinge.some((d) => gespielt.has(d))) {
        anteile.l = FORM_LERN_RATE * FORM_LIEBLING_ZIEL_PUNKTE;
      }
      if (erschoepfung <= FORM_FRISCH_BIS_ERSCHOEPFUNG) anteile.f = FORM_LERN_RATE * FORM_FRISCH_ZIEL_PUNKTE;
    } else if (!eingesetzt && !verletzt && vorher < FORM_MORAL_NEUTRAL) {
      anteile.p = (FORM_PAUSE_RUECKFALL_IM_TIEF - FORM_RUHE_RUECKFALL) * (FORM_MORAL_NEUTRAL - vorher);
    }
    if (formwocheAngesetzt(gameState, { playerId, teamId, matchdayId })) {
      anteile.w = formwochePunkte(form) * formwocheFaktor(gameState, playerId, matchdayId);
    }

    // Der Reihe nach aufaddieren; an der Grenze 100 zählt nur, was wirklich ankommt (gezeigt = gebucht).
    let stand = form;
    const gebucht: FormSteuerung = {};
    for (const [art, wert] of Object.entries(anteile) as Array<[keyof FormSteuerung, number]>) {
      const nachher = rund(Math.min(100, stand + wert));
      const anteil = rund(nachher - stand);
      if (anteil <= 0) continue;
      gebucht[art] = anteil;
      stand = nachher;
    }
    return stand === form ? null : { form: stand, anteile: gebucht };
  };
}
