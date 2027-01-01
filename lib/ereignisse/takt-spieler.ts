/**
 * TAKT UND KI der Spieler-Ereignisse (22.12.). Der Takt selbst bleibt, wie er ist: mehr Vorlagen heisst mehr Abwechslung, nicht mehr Briefe.
 * Hier steht nur, welche Vorlage in den Spieler-Platz kommt, wie KI-Klubs waehlen und wie Spieler-Zusagen abgerechnet werden.
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { beantworteEreignis, istBezahlbar, kostenVon, wirkungFuer } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { aufgestelltAm, ergebnisseAm, saat } from "@/lib/ereignisse/helfer";
import type { EreignisKontext, EreignisNr } from "@/lib/ereignisse/katalog";
import { disziplinenAm, standDrin } from "@/lib/ereignisse/katalog-spieler";
import type { EreignisEintrag, EreignisFolge, EreignisZusage } from "@/lib/ereignisse/typen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { versprechenAktiv } from "@/lib/morale/versprechen-kern";

/** Seltene Anlaesse gehen vor, damit sie nicht an haeufigeren vorbeirutschen; der Rest kommt in fester, je Team gemischter Reihenfolge. */
const SELTEN: EreignisNr[] = ["S11", "S01", "S34", "S30", "S10", "S20"];
const REGULAER: EreignisNr[] = ["S03", "S16", "S04", "S05", "S06", "S07", "S08", "S12", "S15", "S18", "S19", "S21", "S26", "S27", "S28", "S29", "S31", "S33", "S35"];
const NEU: EreignisNr[] = ["S94", "S95", "S96", "S97", "S98"];

export function spielerKandidaten(ctx: EreignisKontext): EreignisNr[] {
  const platz = `${ctx.saveId}|${ctx.seasonId}|${ctx.teamId}|${ctx.halbserie}`;
  const gemischt = [...REGULAER].sort((a, b) => saat(`${platz}|${a}`) - saat(`${platz}|${b}`));
  // BACKSTAGE (01.01.): jeder hoechstens einmal je Saison und nur mit echtem Anlass, sonst greift der uebliche Vorrat.
  const neu = [...NEU].sort((a, b) => saat(`${platz}|${a}`) - saat(`${platz}|${b}`));
  return [...SELTEN, ...neu, ...gemischt, "T07"];
}

/* ---------- KI ---------- */

/** Vorlagen, bei denen die KI nach der Art ihres Sportchefs waehlt (S03 und S16 behalten ihre bisherige Regel). */
const KI_SPIELER = new Set<string>(["S01", "S04", "S05", "S06", "S07", "S11", "S12", "S15", "S18", "S19", "S20", "S21", "S26", "S27", "S28", "S29", "S31", "S34", "S35"]);
/** So viel muss nach der Ausgabe in der Kasse bleiben. */
export const KI_KASSEN_POLSTER = 15;
const KAPITAENSWECHSEL_GEWICHT = 12;

/**
 * Wie ein KI-Klub diese Antwort sieht. Harmonie gewichtet die Stimmung, Popularitaet die Fans, Finanzen das Geld (Werte des Sportchefs, 0 bis 10).
 * Ohne Sportchef zaehlt alles mittel. Versprechen gibt die KI nur mit „Versprechen, die zaehlen“ (dann plant ihre Aufstellung sie ein, M8); auf die
 * Transferliste setzt sie nur nach ihrer eigenen Regel.
 */
export function gmWert(folgen: EreignisFolge[], gm: { harmony?: number; popularity?: number; finances?: number } | null): number {
  const harmonie = (gm?.harmony ?? 5) / 10;
  const beliebt = (gm?.popularity ?? 5) / 10;
  const sparsam = (gm?.finances ?? 5) / 10;
  return folgen.reduce((s, f) => {
    if (f.art === "moral") return s + f.punkte * f.spielerIds.length * (0.3 + 0.5 * harmonie);
    if (f.art === "fans") return s + f.prozent * (0.5 + 1.5 * beliebt);
    if (f.art === "vertrauen") return s + 10 * f.punkte;
    if (f.art === "kasse") return s - f.betrag * (1 + 3 * sparsam);
    // Ein Vorschuss kommt zurueck: er zaehlt nicht als Ausgabe.
    if (f.art === "vorschuss") return s + f.betrag * (1 + 3 * sparsam);
    if (f.art === "beziehung") return s + 0.1 * f.paare.reduce((x, p) => x + p.punkte, 0);
    return s;
  }, 0);
}

/** `null`, wenn die Vorlage keine eigene Regel hat. Delegierte Menschen nie mit Geld und nie mit Versprechen; KI-Klubs versprechen nur mit M8. */
export function spielerKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegiert: boolean): string | null {
  if (!KI_SPIELER.has(eintrag.katalogNr)) return null;
  const gm = getTeamGeneralManager(gameState, team.teamId)?.profile ?? null;
  const wahl = (eintrag.optionen ?? [])
    .filter((o) => !o.folgen.some((f) => (f.art === "zusage" && (delegiert || !versprechenAktiv(gameState))) || f.art === "bleibt" || f.art === "vormerken"))
    .filter((o) => {
      const kosten = kostenVon(o.folgen);
      return kosten <= 0 || (!delegiert && (team.cash ?? 0) - kosten >= KI_KASSEN_POLSTER && istBezahlbar(gameState, team.teamId, o));
    })
    .map((o) => ({
      id: o.id,
      // Ein Kapitaenswechsel mitten in der Saison kostet ueber die bestehende Regel Moral beim Kader, die nicht in den Folgen steht.
      wert: gmWert(wirkungFuer(gameState, eintrag, o), gm) - (o.folgen.some((f) => f.art === "kapitaen" && f.rolle === "kapitaen") ? KAPITAENSWECHSEL_GEWICHT : 0),
      standard: o.id === eintrag.standardOptionId,
    }))
    .sort((a, b) => b.wert - a.wert || Number(b.standard) - Number(a.standard));
  return wahl[0]?.id ?? null;
}

/* ---------- Zusagen ---------- */

/** „Schonen“: gebrochen, sobald der Spieler im Fenster doch aufgestellt ist; gehalten, wenn das Fenster ohne Einsatz vorbei ist. */
export function pauseStatus(gameState: GameState, teamId: string, zusage: EreignisZusage, gewertet: number, verfuegbar: boolean): EreignisZusage["status"] {
  for (let t = zusage.abSpieltag; t <= Math.min(gewertet, zusage.bisSpieltag); t += 1) if (einsatzGezaehlt(gameState, teamId, zusage, t)) return "gebrochen";
  if (gewertet < zusage.bisSpieltag) return "offen";
  return verfuegbar ? "gehalten" : "entfallen";
}

/** Hat eine Disziplin, in der der Spieler im Fenster stand, gewonnen (Punkte ab 2)? */
export function disziplinGewonnen(gameState: GameState, teamId: string, zusage: EreignisZusage): boolean {
  for (let t = zusage.abSpieltag; t <= zusage.bisSpieltag; t += 1) {
    if (ergebnisseAm(gameState, teamId, t).some((r) => (r.teamPoints ?? 0) >= 2 && standDrin(gameState, teamId, zusage.spielerId, t, r.disciplineSide))) return true;
  }
  return false;
}

/** VORSCHUSS (S15): je gewertetem Spieltag eine Rate zurueck; mit dem Saisonende ist der Rest faellig. Jede Rate genau einmal. */
export function zahleVorschussZurueck(gameState: GameState, gewertet: number): GameState {
  const saison = aktuelleSaisonId(gameState);
  let stand = gameState;
  for (const e of ereignisEintraege(gameState)) {
    for (const f of e.antwort?.wirkung ?? []) {
      if (f.art !== "vorschuss") continue;
      const schon = e.zurueck ?? 0;
      const faellig = e.seasonId === saison ? Math.min(f.raten, Math.max(0, gewertet - e.antwort!.spieltag + 1)) : f.raten;
      if (faellig <= schon) continue;
      // Ueber die Summe gerechnet, damit am Ende genau der Vorschuss zurueck ist und keine Rundung uebrig bleibt.
      const bis = (n: number) => Math.round(((f.betrag * n) / f.raten) * 100) / 100;
      const rate = bis(faellig) - bis(schon);
      stand = { ...stand, teams: stand.teams.map((t) => (t.teamId === e.teamId ? { ...t, cash: Math.round(((t.cash ?? 0) + rate) * 100) / 100 } : t)) };
      stand = mitEreignisBuch(stand, ereignisEintraege(stand).map((x) => (x.id === e.id ? { ...x, zurueck: faellig } : x)));
    }
  }
  return stand;
}

/** Zaehlt dieser Spieltag fuer die Zusage? Ohne Disziplin reicht jeder Einsatz. */
export function einsatzGezaehlt(gameState: GameState, teamId: string, zusage: EreignisZusage, spieltag: number): boolean {
  if (!zusage.disziplinId) return aufgestelltAm(gameState, teamId, spieltag)?.has(zusage.spielerId) ?? false;
  return disziplinenAm(gameState, spieltag).some((d) => d.disziplinId === zusage.disziplinId && standDrin(gameState, teamId, zusage.spielerId, spieltag, d.side));
}

/** Kommt die zugesagte Disziplin in der Frist gar nicht dran, kann niemand das Wort halten: dann entfaellt die Zusage. */
export function zusageUnmoeglich(gameState: GameState, zusage: EreignisZusage): boolean {
  if (!zusage.disziplinId) return false;
  for (let t = zusage.abSpieltag; t <= zusage.bisSpieltag; t += 1) if (disziplinenAm(gameState, t).some((d) => d.disziplinId === zusage.disziplinId)) return false;
  return true;
}

/**
 * VERSPRECHEN „bleibt auch naechste Saison“ (S07): abgerechnet am ersten Spieltag der neuen Saison. Gebucht wird als eigener Bericht,
 * damit Moral und Fans sichtbar im Postfach stehen. Jedes Versprechen genau einmal.
 */
export function pruefeVersprechen(gameState: GameState, input: { saveId: string; spieltag: number }): GameState {
  const saison = aktuelleSaisonId(gameState);
  let stand = gameState;
  for (const e of ereignisEintraege(gameState)) {
    if (e.seasonId === saison) continue;
    for (const f of e.antwort?.wirkung ?? []) {
      if (f.art !== "bleibt") continue;
      const id = `${e.id}:nachtrag`;
      if (ereignisEintraege(stand).some((x) => x.id === id)) continue;
      const da = stand.rosters.some((r) => r.teamId === e.teamId && r.playerId === f.spielerId);
      const folgen: EreignisFolge[] = da
        ? [{ art: "moral", spielerIds: [f.spielerId], punkte: 3, wer: f.wer, grund: "du hast Wort gehalten" }]
        : [
            { art: "moral", spielerIds: [f.spielerId], punkte: f.gebrochen, wer: f.wer, grund: "dein Wort galt nicht" },
            { art: "fans", prozent: f.fans },
          ];
      const nachtrag: EreignisEintrag = {
        id,
        katalogNr: e.katalogNr,
        ebene: "spieler",
        absender: "kabine",
        art: "bericht",
        pflicht: false,
        teamId: e.teamId,
        spielerId: f.spielerId,
        seasonId: saison,
        spieltag: input.spieltag,
        matchdayId: stand.season.matchdayIds?.[input.spieltag - 1] ?? "",
        platz: "nachtrag",
        nachtrag: true,
        titel: da ? `Du hast Wort gehalten: ${f.wer}` : `Versprechen gebrochen: ${f.wer}`,
        text: [da ? `Du hattest ${f.wer} zugesagt, dass es hier weitergeht. So ist es gekommen.` : `Du hattest ${f.wer} zugesagt, dass es hier weitergeht. Jetzt ist kein Platz mehr im Kader, und das spricht sich herum.`],
        kacheln: [],
        optionen: [{ id: "nachtrag", label: da ? "Wort gehalten" : "Wort gebrochen", detail: "", folgen }],
        standardOptionId: "nachtrag",
        fristSpieltage: null,
      };
      stand = mitEreignisBuch(stand, [...ereignisEintraege(stand), nachtrag]);
      stand = beantworteEreignis(stand, { eintragId: id, optionId: "nachtrag", von: "ki", saveId: input.saveId, spieltag: input.spieltag }).gameState;
    }
  }
  return stand;
}
