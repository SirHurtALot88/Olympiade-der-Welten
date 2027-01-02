/**
 * VERLETZUNGEN DER AUSLANDSSPIELER (22.12., Stempel `auslandsVerletzungen`, Doku `docs/regeln/verletzungs-quote.md`).
 *
 * Zwei Arten wie bei uns: die Ausdauerverletzung (die Auslandsklubs haben keine Erschoepfung, das Risiko steigt darum mit dem Spieltag; ein Spieltag Pause,
 * in der Disziplin zaehlt die Haelfte) und die echte Verletzung aus DERSELBEN Tabelle und demselben Wurf wie bei unseren Teams (`lib/verletzung`, laengere
 * Pausen, kein Abzug in der laufenden Disziplin). Gespeichert wird ausschliesslich, WER sich verletzt hat (`wertung.verletzungen`, je Verletzung
 * [Spieler, Spieltag, Ausfall in Spieltagen, Diagnose]); gesunde Einsaetze hinterlassen nichts. Eine neue Saison beginnt leer.
 */
import { restSpanne, spanneText } from "@/lib/verletzung/verletzungs-spanne";
import { wuerfleEinsatzVerletzung } from "@/lib/verletzung/verletzungs-wurf";
import { AUSLAND_VERLETZUNG_ERSCHOEPFUNG, AUSLAND_VERLETZUNG_RISIKO_BIS, AUSLAND_VERLETZUNG_RISIKO_VON } from "./schatten-parameter";
import { saatAus, zufall } from "./schatten-kern";
import type { SchattenVerletzung, SchattenWertungDaten } from "./schatten-typen";

/** Risiko (0 bis 1) je Einsatz am Spieltag `spieltag` (1 bis `spieltage`). */
export function auslandsVerletzungsRisiko(spieltag: number, spieltage: number): number {
  const anteil = spieltage > 1 ? Math.max(0, Math.min(1, (spieltag - 1) / (spieltage - 1))) : 0;
  return AUSLAND_VERLETZUNG_RISIKO_VON + (AUSLAND_VERLETZUNG_RISIKO_BIS - AUSLAND_VERLETZUNG_RISIKO_VON) * anteil;
}

export type AuslandsEinsatz = {
  seed: string;
  saison: number;
  spieltag: number;
  spielerId: string;
  seite: "d1" | "d2";
  disziplinId: string;
  /** Risiko der Ausdauerverletzung an diesem Spieltag (`auslandsVerletzungsRisiko`). */
  ausdauerRisiko: number;
  /** Nur mit Stempel `verletzungsFolgen`: Gesundheit und Alter fuer die echte Verletzung; fehlt = es gibt keine echten. */
  echt?: { health: number | null | undefined; alter: number | null; katalog?: "alt" | "neu"; trainingsFaktor?: number } | null;
};

/** Wuerfelt einen Einsatz: `halb` = in dieser Disziplin zaehlt die Haelfte (Ausdauer), `verletzung` = Eintrag (bei beidem die laengere echte Pause). */
export function wuerfleAuslandsEinsatz(e: AuslandsEinsatz): { halb: boolean; verletzung: SchattenVerletzung | null } {
  const halb = zufall(saatAus(`${e.seed}:${e.saison}:${e.spieltag}:verletzung:${e.spielerId}`))() < e.ausdauerRisiko * (e.echt?.trainingsFaktor ?? 1);
  if (e.echt) {
    const wurf = wuerfleEinsatzVerletzung({
      saveId: e.seed,
      seasonId: `${e.saison}`,
      matchdayId: `${e.spieltag}`,
      playerId: e.spielerId,
      seite: e.seite,
      disziplinId: e.disziplinId,
      health: e.echt.health,
      erschoepfung: AUSLAND_VERLETZUNG_ERSCHOEPFUNG,
      alter: e.echt.alter,
      katalog: e.echt.katalog,
      trainingsFaktor: e.echt.trainingsFaktor,
    });
    if (wurf.verletzt) return { halb, verletzung: [e.spielerId, e.spieltag, wurf.dauer, wurf.diagnose] };
  }
  return { halb, verletzung: halb ? [e.spielerId, e.spieltag, 1] : null };
}

/** Fehlt der Spieler wegen dieser Verletzung am Spieltag `spieltag`? (Ab dem Spieltag danach, `dauer` Spieltage lang.) */
export function fehltWegen(v: SchattenVerletzung, spieltag: number): boolean {
  return spieltag > v[1] && spieltag <= v[1] + v[2];
}

/** Alle Spieler, die am Spieltag `spieltag` ausfallen. */
export function auslandsAusfaelle(wertung: Pick<SchattenWertungDaten, "verletzungen"> | undefined, spieltag: number): Set<string> {
  return new Set((wertung?.verletzungen ?? []).filter((v) => fehltWegen(v, spieltag)).map((v) => v[0]));
}

/** Die Verletzung, wegen der der Spieler am Spieltag `spieltag` der Saison `saison` fehlt; `null`, wenn er einsatzfaehig ist. */
export function auslandsVerletzungAm(wertung: SchattenWertungDaten | undefined, spielerId: string, saison: number, spieltag: number): SchattenVerletzung | null {
  if (!wertung || wertung.saison !== saison) return null;
  return wertung.verletzungen?.find((v) => v[0] === spielerId && fehltWegen(v, spieltag)) ?? null;
}

/** Anzeige: „Diagnose, fehlt noch n Spieltage“ fuer den naechsten Spieltag; `null`, wenn der Spieler dann spielt. */
export function auslandsVerletzungsText(wertung: SchattenWertungDaten, spielerId: string): string | null {
  const naechster = wertung.bisSpieltag + 1;
  const v = auslandsVerletzungAm(wertung, spielerId, wertung.saison, naechster);
  if (!v) return null;
  const spanne = restSpanne({ dauer: v[2], vergangen: wertung.bisSpieltag - v[1], schluessel: `${wertung.saison}::${v[0]}::${v[1]}` });
  return `${v[3] ?? "Erschöpfungsverletzung"}, fehlt noch ${spanneText(spanne)}`;
}
