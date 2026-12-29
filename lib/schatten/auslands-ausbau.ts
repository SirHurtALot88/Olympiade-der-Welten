/**
 * AUSBAU IM AUSLAND (Chris 22.12., Stempel `geldVerteilung`, Doku `docs/regeln/geld-verteilung.md`): Auslandsklubs haben jetzt eine einfache Ausbaustufe.
 *
 * Sie kostet Geld beim Bauen und jede Saison Unterhalt, hat aber KEINE Wirkung auf Spieler oder Einnahmen. Sie ist nur die Bremse gegen das Horten.
 * Kosten und Unterhalt kommen aus unseren sechs Gebaeuden ohne Einnahmen (Katalog), Stufe fuer Stufe: erst alle Stufe 1, dann alle Stufe 2 und so weiter.
 * Reihenfolge wie bei uns (`kiBaugeld`): erst die Kreditraten der kommenden Saison, dann der Kader, dann die Notreserve, dann bauen. Genau einmal je
 * Saison, nach allen Transfers.
 */
import { kiBaugeld } from "@/lib/ai/ki-gebaeude-luxus";
import { FACILITY_SEASON_DECAY_PAID, FACILITY_MAINTENANCE_COST_FACTOR } from "@/lib/facilities/facility-condition";
import { getFacilityLevelDefinition } from "@/lib/facilities/facility-catalog";
import { GELD_VERTEILUNG } from "@/lib/resolve/geld-verteilung";
import { bucheKonto } from "./kontobuch";
import { gmReserve, gmVonKlub } from "./auslands-gm";
import { kaderWunschVon, runde } from "./schatten-kern";
import { schattenJahresRaten, schattenRestschuld } from "./schatten-kredit";
import { RUECKLAGE_ANTEIL, type SchattenBremseModus } from "./schatten-parameter";
import type { SchattenTeam, SchattenWeltDaten } from "./schatten-typen";

/** Eine Stufe: Baukosten und was sie jede Saison zusaetzlich kostet (Unterhalt plus Pflege des ueblichen Verschleisses). */
export type AusbauStufe = { kosten: number; jeSaison: number };

function baueStufen(): readonly AusbauStufe[] {
  const jeSaison = (id: (typeof GELD_VERTEILUNG.ausland.gebaeude)[number], level: number): number => {
    const d = level > 0 ? getFacilityLevelDefinition(id, level) : null;
    return d ? d.seasonUpkeep + (FACILITY_SEASON_DECAY_PAID / 100) * FACILITY_MAINTENANCE_COST_FACTOR * d.upgradeCost : 0;
  };
  const stufen: AusbauStufe[] = [];
  for (let level = 1; level <= 5; level += 1) {
    const dieserStufe = GELD_VERTEILUNG.ausland.gebaeude
      .map((id) => ({ kosten: getFacilityLevelDefinition(id, level)?.upgradeCost ?? 0, jeSaison: jeSaison(id, level) - jeSaison(id, level - 1) }))
      .filter((s) => s.kosten > 0)
      .sort((a, b) => a.kosten - b.kosten);
    stufen.push(...dieserStufe);
  }
  return stufen;
}

export const AUSBAU_STUFEN: readonly AusbauStufe[] = baueStufen();

/** Was `anzahl` gebaute Stufen jede Saison kosten. */
export function ausbauUnterhalt(anzahl: number): number {
  return runde(AUSBAU_STUFEN.slice(0, Math.max(0, anzahl)).reduce((s, x) => s + x.jeSaison, 0));
}

/** Anteil des Baugelds, den ein Klub in dieser Saison verbaut: der Ausbau-Architekt deutlich mehr, auch Sparer etwas mehr statt zu horten (GM, Stempel `auslandsGm`). */
function ausbauAnteil(team: SchattenTeam): number {
  const architekt = gmVonKlub(team)?.archetype === "facility_architect" ? 1.6 : 1;
  const sparer = (gmVonKlub(team)?.reserve ?? 1) > 1 ? 1.3 : 1;
  return Math.min(1, GELD_VERTEILUNG.ausland.jahresAnteil * architekt * sparer);
}

/**
 * Ein Klub, eine Saison: erst Unterhalt (was er nicht bezahlen kann, wird stillgelegt), dann bauen aus `jahresAnteil` des Baugelds.
 * `saison` ist die eben abgeschlossene Saison.
 */
export function ausbauJahr(team: SchattenTeam, saison: number, bremse: SchattenBremseModus | undefined, saisonLuecke: number | null = null, nurVolleKasse = false): SchattenTeam {
  let stufe = Math.min(AUSBAU_STUFEN.length, team.ausbau ?? 0);
  let kasse = team.kasse;
  while (stufe > 0 && ausbauUnterhalt(stufe) > Math.max(0, kasse)) stufe -= 1;
  const unterhalt = ausbauUnterhalt(stufe);
  if (unterhalt > 0) bucheKonto(team.id, "gebaeude_unterhalt", -unterhalt);
  kasse = runde(kasse - unterhalt);
  const gehaelter = team.spieler.reduce((a, v) => a + v.g, 0);
  const ziel = kaderWunschVon(team.k, bremse, team);
  const mindestKader = Math.min(GELD_VERTEILUNG.bau.mindestKader, Math.floor(ziel));
  // SAISON_KREDIT (22.12., `saisonLuecke` gesetzt): mit offenem Kredit wird nicht gebaut, und was die kommende Saison ueber den Einnahmen kostet, bleibt liegen.
  const kreditSperre = saisonLuecke != null && schattenRestschuld(team) > 0.004;
  let rest = kreditSperre ? 0 :
    ausbauAnteil(team) *
    kiBaugeld({
      // Die Raten der kommenden Saison sind schon vergeben (`bedieneKredite` zieht sie am naechsten Abschluss ab) und werden nicht verbaut.
      kasse: kasse - Math.max(schattenJahresRaten(team), saisonLuecke ?? 0),
      ruecklage: RUECKLAGE_ANTEIL * gmReserve(team) * gehaelter,
      gehaelter,
      kader: team.spieler.length,
      mindestKader,
      zielKader: Math.max(mindestKader, Math.floor(ziel)),
      auslaufendeGehaelter: team.spieler.filter((v) => v.e <= saison + 1).reduce((a, v) => a + v.g, 0),
      kaufziele: false,
    });
  // STARS_HALTEN: gebaut wird nur, was ueber einem ganzen Jahresgehalt in der Kasse liegt.
  if (nurVolleKasse) rest = Math.min(rest, Math.max(0, kasse - gehaelter));
  let gebaut = 0;
  while (stufe < AUSBAU_STUFEN.length && AUSBAU_STUFEN[stufe]!.kosten <= rest) {
    rest -= AUSBAU_STUFEN[stufe]!.kosten;
    gebaut += AUSBAU_STUFEN[stufe]!.kosten;
    stufe += 1;
  }
  if (gebaut > 0) bucheKonto(team.id, "gebaeude_bau", -gebaut);
  kasse = runde(kasse - gebaut);
  return { ...team, kasse, ausbau: stufe };
}

/** Die ganze Welt nach dem Jahresabschluss `saison`; die Kontinent-Zeilen des Verlaufs ziehen Kasse und Vermoegen mit. */
export function auslandAusbauJahr(welt: SchattenWeltDaten, saison: number, bremse: SchattenBremseModus | undefined, luecken: ReadonlyMap<string, number> | null = null, nurVolleKasse = false): SchattenWeltDaten {
  const teams = welt.teams.map((t) => ausbauJahr(t, saison, bremse, luecken ? luecken.get(t.id) ?? 0 : null, nurVolleKasse));
  const ausgegeben = new Map<string, number>();
  teams.forEach((t, i) => ausgegeben.set(t.k, (ausgegeben.get(t.k) ?? 0) + welt.teams[i]!.kasse - t.kasse));
  const verlauf = welt.verlauf.map((z) => {
    const weg = z.saison === saison ? (ausgegeben.get(z.k) ?? 0) : 0;
    return weg ? { ...z, kasse: runde(z.kasse - weg), vermoegen: runde(z.vermoegen - weg) } : z;
  });
  return { ...welt, teams, verlauf };
}
