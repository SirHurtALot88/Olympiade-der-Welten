/**
 * KABINENBRIEF B01 (31.12., Regel `bestechung`, Schritt 3, Doku `docs/regeln/bestechung.md`): nach dem Spieltag gesteht der Spieler,
 * dass er den Schiri bezahlt hat, und will das Geld zurueck. Vier Antworten; gebucht wird wie bei jedem Brief in `anwenden.ts`,
 * die Antwort steht danach am Fall in `seasonState.bestechungsBuch` (Neigung, Wiederholung, Praegung).
 * Zahlen aus dem Konzept vom 30.12., ungemessene Vorschlaege.
 */
import type { BestechungsEintrag, GameState, Team } from "@/lib/data/olyDataTypes";
import { bestechungTexte } from "@/lib/ereignisse/bestechung-texte";
import { BESTECHUNG_SCHIRIS, BESTECHUNG_TATEN, type BestechungsTat } from "@/lib/ereignisse/bestechung-texte-daten";
import { kader, saat } from "@/lib/ereignisse/helfer";
import type { EreignisBrief, EreignisKontext } from "@/lib/ereignisse/katalog";
import { disziplinenAm, gegnerAm } from "@/lib/ereignisse/katalog-spieler";
import { kartenHaltung, kartenMoral } from "@/lib/ereignisse/karten-gespraech";
import type { EreignisEintrag, EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { haltungVon, stimmeVon } from "@/lib/text/stimmen";
import { gedaechtnisVon, textSaat } from "@/lib/text/textbausteine";

export const BESTECHUNG_NR = "B01";

/** Moral je Antwort und Haltung (einsichtig / normal / stur). */
export const BESTECHUNG_MORAL: Record<BestechungsTat, { einsichtig: number; normal: number; stur: number }> = {
  1: { einsichtig: 3, normal: 6, stur: 8 },
  2: { einsichtig: 0, normal: -2, stur: -6 },
  3: { einsichtig: -6, normal: -10, stur: -14 },
  4: { einsichtig: -8, normal: -15, stur: -22 },
};
/** Nach einem Sieg kommt beim Nichtzahlen noch das dazu. */
export const BESTECHUNG_SIEG_ZUSCHLAG = -4;
/** So oft leer ausgegangen in einer Saison: er will wechseln. */
export const BESTECHUNG_WECHSEL_AB = 2;
/** Art eines KI-Klubs nach Manieren (0 bis 10). */
export const KI_BESTECHUNG = { bestraft: 8, verbietet: 5.5, lobt: 3 } as const;

const euro = (cent: number) => `${(cent / 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} C`;

const beimWort = (disziplinId: string, name: string) => (disziplinId === "takeshi" ? "bei Takeshi’s Castle" : disziplinId === "showcase" ? "bei der Showcase" : `beim ${name}`);

/** Die Faelle, die am letzten gewerteten Spieltag passiert sind. */
export function bestechungsAnlaesse(gameState: GameState, seasonId: string, matchdayId: string | undefined, teamId: string): BestechungsEintrag[] {
  return (gameState.seasonState.bestechungsBuch?.faelle ?? []).filter((f) => f.seasonId === seasonId && f.matchdayId === matchdayId && f.teamId === teamId && !f.antwort);
}

/** Antwort beim vorigen Mal: derselbe Spieler beim selben Klub. */
function letzteAntwort(gameState: GameState, fall: BestechungsEintrag): BestechungsTat | null {
  const alle = (gameState.seasonState.bestechungsBuch?.faelle ?? []).filter((f) => f.spielerId === fall.spielerId && f.teamId === fall.teamId && f.antwort);
  return (alle.at(-1)?.antwort as BestechungsTat | undefined) ?? null;
}

/** Ergebnis des Duells der Disziplin am Spieltag (1-basiert). */
function ergebnis(gameState: GameState, fall: BestechungsEintrag): "s" | "n" | "u" {
  const md = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === fall.seasonId && r.matchdayId === fall.matchdayId).map((r) => r.id));
  const zeile = (gameState.seasonState.disciplineResults ?? []).find((r) => r.teamId === fall.teamId && r.disciplineId === fall.disziplinId && md.has(r.matchdayResultId));
  const punkte = (zeile as { teamPoints?: number | null } | undefined)?.teamPoints ?? 1;
  return punkte >= 2 ? "s" : punkte >= 1 ? "u" : "n";
}

export function bestechungsBrief(gameState: GameState, ctx: EreignisKontext, fall: BestechungsEintrag): (EreignisBrief & { spielerId: string }) | null {
  const p = kader(gameState, ctx.teamId).find((x) => x.id === fall.spielerId);
  const schiri = fall.schiriId.replace(/^schiri-/, "");
  const spieler = gameState.players.find((x) => x.id === fall.spielerId);
  if (!p || !spieler || !BESTECHUNG_SCHIRIS[schiri]) return null;
  const spieltag = (gameState.season.matchdayIds ?? []).indexOf(fall.matchdayId) + 1;
  const disziplin = disziplinenAm(gameState, spieltag).find((d) => d.disziplinId === fall.disziplinId);
  const gegnerId = gegnerAm(gameState, ctx.teamId, spieltag);
  const gegner = gameState.teams.find((t) => t.teamId === gegnerId)?.name ?? "den Gegner";
  const erg = ergebnis(gameState, fall);
  const haltung = haltungVon(spieler);
  const moralHeute = kartenMoral(gameState, p.id, ctx.teamId);
  const mit = disziplin
    ? (gameState.seasonState.lineupDrafts ?? [])
        .find((d) => d.teamId === ctx.teamId && d.seasonId === fall.seasonId && d.matchdayId === fall.matchdayId)
        ?.entries.filter((e) => e.disciplineId === fall.disziplinId && e.playerId !== p.id)
        .map((e) => gameState.players.find((x) => x.id === e.playerId)?.name)
        .filter((n): n is string => Boolean(n))[0]
    : undefined;
  const letzte = letzteAntwort(gameState, fall);
  const texte = bestechungTexte(
    {
      saat: `${ctx.saveId}|${fall.seasonId}|${fall.matchdayId}|${p.id}`,
      name: p.name,
      stimme: stimmeVon(spieler, textSaat(p.id)),
      haltung,
      moral: moralHeute >= 65 ? "gut" : moralHeute < 40 ? "schlecht" : "mittel",
      erg,
      wirk: fall.ausgang === "auffliegt" ? "a" : fall.ausgang === "geld-weg" ? "v" : "g",
      letzte,
      schiri,
      gegner,
      beim: beimWort(fall.disziplinId, disziplin?.name ?? "Spiel"),
      betrag: euro(fall.preisCent),
      mitspieler: mit ?? null,
      imSpiel: fall.zeitpunkt === "im-spiel",
    },
    gedaechtnisVon(gameState, ctx.teamId),
  );
  if (!texte) return null;

  const optionen: EreignisOption[] = texte.antworten.map(({ tat, satz, reaktion }) => {
    const zahlt = BESTECHUNG_TATEN[tat].kostet;
    const punkte = BESTECHUNG_MORAL[tat][haltung] + (!zahlt && erg === "s" ? BESTECHUNG_SIEG_ZUSCHLAG : 0);
    const folgen: EreignisFolge[] = [
      ...(zahlt ? [{ art: "kasse" as const, betrag: fall.preisCent / 100, an: `an ${p.name}` }] : []),
      ...(punkte ? [{ art: "moral" as const, spielerIds: [p.id], punkte, wer: p.name }] : []),
      {
        art: "bestechung",
        seasonId: fall.seasonId,
        matchdayId: fall.matchdayId,
        spielerId: p.id,
        wer: p.name,
        antwort: tat,
        haltung: kartenHaltung(p).haltung,
        ...(tat === 4 ? { strafeCent: fall.preisCent } : {}),
      },
    ];
    return { id: String(tat), label: BESTECHUNG_TATEN[tat].label[0]!, detail: "", folgen, ...(satz ? { satz } : {}), ...(reaktion ? { reaktion } : {}) };
  });

  return {
    spielerId: p.id,
    titel: texte.titel,
    text: texte.absaetze,
    textIds: texte.ids,
    kacheln: [
      { label: "Preis", wert: euro(fall.preisCent) },
      { label: "Ergebnis", wert: erg === "s" ? "Sieg" : erg === "n" ? "Niederlage" : "Remis" },
      { label: "Aufgeflogen", wert: fall.ausgang === "auffliegt" ? "ja" : "nein" },
      { label: "Moral", wert: String(moralHeute) },
    ],
    optionen,
    standardOptionId: "3",
  };
}

/** KI-Klubs antworten nach ihren Manieren, delegierte Manager zahlen nie. */
export function bestechungKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegierterMensch: boolean): string {
  if (delegierterMensch) return "3";
  const manieren = gameState.teamIdentities?.find((t) => t.teamId === team.teamId)?.manners ?? 5 + (saat(team.teamId) % 2);
  const wahl = manieren >= KI_BESTECHUNG.bestraft ? "4" : manieren >= KI_BESTECHUNG.verbietet ? "2" : manieren <= KI_BESTECHUNG.lobt ? "1" : "3";
  const kosten = eintrag.optionen?.find((o) => o.id === wahl)?.folgen.reduce((s, f) => s + (f.art === "kasse" ? f.betrag : 0), 0) ?? 0;
  return kosten > (team.cash ?? 0) ? "3" : wahl;
}
