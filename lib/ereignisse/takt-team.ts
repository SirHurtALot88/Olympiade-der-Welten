/**
 * TAKT UND KI DER TEAM-EREIGNISSE (lib/ereignisse/katalog-team.ts). Die Zahl der Briefe bleibt wie in takt.ts festgelegt
 * (je Halbserie ein Team-Brief); hier steht nur, WELCHER es wird, wie die KI antwortet und wie Versprechen abgerechnet werden.
 */
import type { GameState, Team, TeamGeneralManagerArchetype } from "@/lib/data/olyDataTypes";
import { ligaRaenge } from "@/lib/arena/arena-stand";
import { bucheFolgen, istBezahlbar, kostenVon, wirkungFuer } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { kader, saat } from "@/lib/ereignisse/helfer";
import type { EreignisKontext, EreignisNr } from "@/lib/ereignisse/katalog";
import { TEAM_VORLAGEN, kaeufeDieserSaison, rangZiel } from "@/lib/ereignisse/katalog-team";
import { TEAM_VORLAGEN_2 } from "@/lib/ereignisse/katalog-team2";
import type { EreignisEintrag, EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";

/** Anlaesse, die selten und dringend sind: sie gehen vor. */
const DRINGEND: EreignisNr[] = ["T29", "T18", "T12", "T10", "T06"];
/** Die uebrigen: Reihenfolge je Klub und Halbserie aus der Saat, damit nicht jeder dasselbe bekommt. */
const UEBRIGE: EreignisNr[] = ["T17", "T19", "T02", "T01", "T05", "T03", "T08", "T09", "T15", "T22", "T23", "T25", "T26", "T27", "T28"];
/** Berichte ohne Wahl: sie nehmen nie einer Entscheidung den Platz weg, sondern ersetzen nur die ruhige Woche. */
const BERICHTE: EreignisNr[] = ["T11", "T20", "T30", "T07"];
/** So viele Spieltage wartet der Takt auf einen echten Anlass, bevor er „Eine ruhige Woche“ schickt. */
const GEDULD_SPIELTAGE = 2;

/**
 * Kandidaten fuer den Team-Platz, in Reihenfolge. Was der Klub in dieser Saison schon hatte, kommt erst nach allem anderen.
 * `platzSpieltag` = fruehester Spieltag des Platzes (takt.ts); die ruhige Woche wartet noch auf einen Anlass.
 */
export function teamKandidaten(ctx: EreignisKontext, platzSpieltag: number): EreignisNr[] {
  const eigene = new Set(ereignisEintraege(ctx.gameState).filter((e) => e.teamId === ctx.teamId && e.seasonId === ctx.seasonId).map((e) => e.katalogNr));
  const rang = (nr: EreignisNr) => saat(`${ctx.saveId}|${ctx.seasonId}|${ctx.teamId}|${ctx.halbserie}|${nr}`);
  const reihe = [...DRINGEND, ...[...UEBRIGE].sort((a, b) => rang(a) - rang(b))];
  const sortiert = [...reihe.filter((nr) => !eigene.has(nr)), ...reihe.filter((nr) => eigene.has(nr) && (nr === "T05" || nr === "T06"))];
  const laenge = ctx.gameState.season.matchdayIds?.length || 20;
  const spaetestens = ctx.halbserie === 1 ? Math.floor(laenge / 2) - 1 : laenge - 1;
  return ctx.spieltag >= Math.min(platzSpieltag + GEDULD_SPIELTAGE, spaetestens) ? [...sortiert, ...BERICHTE.filter((nr) => nr === "T07" || !eigene.has(nr))] : sortiert;
}

/* ---------- KI ---------- */

type Gewichte = { fans: number; moral: number; vertrauen: number; kasse: number; beziehung: number; kapitaen: number; zustand: number; wetteAbstand: number };

const STANDARD_GEWICHTE: Gewichte = { fans: 1, moral: 0.5, vertrauen: 10, kasse: -2, beziehung: 0.2, kapitaen: -6, zustand: 0.2, wetteAbstand: 2 };

/** Charakter des Sportchefs: was ihm mehr oder weniger wert ist. */
const GM_GEWICHTE: Partial<Record<TeamGeneralManagerArchetype, Partial<Gewichte>>> = {
  culture_keeper: { moral: 1, beziehung: 0.4, kapitaen: -10 },
  talent_builder: { moral: 0.7 },
  bargain_hunter: { kasse: -4 },
  facility_architect: { kasse: -3, zustand: 0.4 },
  depth_spammer: { moral: 0.7, kasse: -3 },
  star_chaser: { fans: 1.5 },
  rivalry_hawk: { fans: 1.3 },
  risk_gambler: { kapitaen: -2, wetteAbstand: 4 },
  elite_curator: { wetteAbstand: 1 },
  systems_tinkerer: { wetteAbstand: 1, vertrauen: 14 },
};

export function gmGewichte(gameState: GameState, teamId: string): Gewichte {
  const archetyp = getTeamGeneralManager(gameState, teamId)?.profile.archetype;
  return { ...STANDARD_GEWICHTE, ...(archetyp ? GM_GEWICHTE[archetyp] : {}) };
}

function wert(folgen: EreignisFolge[], g: Gewichte): number {
  return folgen.reduce((s, f) => {
    if (f.art === "fans") return s + g.fans * f.prozent;
    if (f.art === "moral") return s + g.moral * f.punkte * f.spielerIds.length;
    if (f.art === "vertrauen") return s + g.vertrauen * f.punkte;
    if (f.art === "kasse") return s + g.kasse * f.betrag;
    if (f.art === "beziehung") return s + g.beziehung * f.paare.reduce((x, p) => x + p.punkte, 0);
    if (f.art === "kapitaen") return s + g.kapitaen;
    // Ein abgesperrtes Gebaeude wirkt gar nicht: schlechter als jeder kleine Schaden.
    if (f.art === "zustand") return s + (f.sperren ? -8 : g.zustand * f.punkte);
    return s;
  }, 0);
}

/** Unter dieser Kasse gibt ein KI-Klub fuer ein Team-Ereignis nichts aus. */
const KI_GIBT_AB_KASSE = 20;

/**
 * Antwort der KI (oder des delegierten Bereichs) auf ein Team-Ereignis: nach dem Charakter des Sportchefs, mit denselben Zahlen wie der Mensch.
 * Delegierte Manager nie mit Geld, nie mit einem Versprechen und nie mit einem Kapitaenswechsel. Den Trainingsplan stellt kein Automat um. `null` = kein Team-Ereignis.
 */
export function teamKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegiert: boolean): string | null {
  if (!(eintrag.katalogNr in TEAM_VORLAGEN) && !(eintrag.katalogNr in TEAM_VORLAGEN_2)) return null;
  const g = gmGewichte(gameState, team.teamId);
  const hat = (o: EreignisOption, art: EreignisFolge["art"]) => o.folgen.some((f) => f.art === art);
  const darf = (o: EreignisOption) => {
    if (hat(o, "training")) return false;
    if (delegiert && (kostenVon(o.folgen) > 0 || hat(o, "wette") || hat(o, "kapitaen"))) return false;
    return kostenVon(o.folgen) <= 0 || ((team.cash ?? 0) >= KI_GIBT_AB_KASSE && istBezahlbar(gameState, team.teamId, o));
  };
  const optionen = (eintrag.optionen ?? []).filter(darf);

  // Versprechen nur, wenn es realistisch ist.
  const versprechen = optionen.find((o) => hat(o, "wette"));
  if (versprechen) {
    const wette = versprechen.folgen.find((f) => f.art === "wette");
    if (wette?.art === "wette" && wette.wette.art === "rang") {
      const abstand = (ligaRaenge(gameState).get(team.teamId)?.rang ?? 99) - (rangZiel(gameState, team.teamId) ?? 0);
      if (abstand <= g.wetteAbstand) return versprechen.id;
    } else if (wette?.art === "wette") {
      // Ein Klub, der ohnehin noch kaufen will und sich einen gleichwertigen Spieler leisten kann, verspricht Ersatz.
      const soll = gameState.teamIdentities?.find((i) => i.teamId === team.teamId)?.playerOpt ?? 0;
      const preis = gameState.players.find((p) => p.id === eintrag.spielerId)?.marketValue ?? 0;
      if (kader(gameState, team.teamId).length < soll && (team.cash ?? 0) >= Math.max(KI_GIBT_AB_KASSE, preis)) return versprechen.id;
    }
  }
  const beste = optionen
    .filter((o) => !hat(o, "wette"))
    .map((o) => ({ id: o.id, wert: wert(wirkungFuer(gameState, eintrag, o), g) }))
    .sort((a, b) => b.wert - a.wert)[0];
  return beste?.id ?? eintrag.standardOptionId ?? eintrag.optionen?.[0]?.id ?? "";
}

/* ---------- Versprechen abrechnen ---------- */

/** Rang-Zusagen nach ihrem Spieltag, Kauf-Versprechen sobald gehalten oder abgelaufen. */
export function rechneWettenAb(gameState: GameState, gewertet: number): GameState {
  const saison = aktuelleSaisonId(gameState);
  let stand = gameState;
  for (const e of ereignisEintraege(gameState)) {
    const w = e.wette;
    if (e.seasonId !== saison || !w || w.status !== "offen") continue;
    let status: "offen" | "gehalten" | "gebrochen" = "offen";
    if (w.art === "kauf") status = kaeufeDieserSaison(stand, e.teamId, w.minStaerke) > (w.kaeufeVorher ?? 0) ? "gehalten" : gewertet >= w.bisSpieltag ? "gebrochen" : "offen";
    else if (gewertet >= w.bisSpieltag) status = (ligaRaenge(stand).get(e.teamId)?.rang ?? 99) <= (w.zielRang ?? 0) ? "gehalten" : "gebrochen";
    if (status === "offen") continue;
    const punkte = w[status];
    const wette = { ...w, status, geschlossenSpieltag: gewertet + 1 };
    stand = mitEreignisBuch(stand, ereignisEintraege(stand).map((x) => (x.id === e.id ? { ...x, wette } : x)));
    if (punkte) stand = bucheFolgen(stand, e, [w.art === "rang" ? { art: "vertrauen", punkte } : { art: "fans", prozent: punkte }], "");
  }
  return stand;
}
