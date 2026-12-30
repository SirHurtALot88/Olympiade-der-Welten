/**
 * EICHUNG TRAININGSGEBAEUDE (24.12., Stempel `gebaeudeWerte`, Gesamtpaket Scheibe 4). Kein Saisonlauf, der Spielstand wird nicht veraendert.
 * Rechnet je Spieler die Saisonprognose mit denselben Funktionen wie die Buchung (`prognostiziereSaisonEntwicklung`, ganze Saison, Training mittel,
 * Gebaeudezustand 100) einmal ohne und einmal mit Gebaeude, alte gegen neue Werte. „Punkte“ = Summe der zwoelf Attribute je Spieler und Saison.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/eiche-trainingsgebaeude.ts [--save "Oly 0.5 S-C"] [--team S-C] [--stufen 1,2,3,4,5] [--nur akademie,trakt,zentrum,korridor,stronghold]
 *   Zum Eichen ohne Codeaenderung: --akademie 20,40,60,80,100 --trakt 35,60,85,110,130 (Prozent je Stufe), --stapel 0.25 (Anteil jedes weiteren Gebaeudes).
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import { SPECIALIST_WING_VARIANTS, type FacilityId, type SpecialistWingVariant } from "@/lib/facilities/facility-catalog";
import { akademieTrifft, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { chooseSpecialistWingVariantForTeam } from "@/lib/facilities/specialist-wing-variant-choice";
import { GEBAEUDE_WERTE } from "@/lib/resolve/gebaeude-werte";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { baueTrainingsZielKontext, bestimmeTrainingsZiel, routeFuerProfil, trainingsProfilFuerZiel } from "@/lib/training/spieltag-training";

const arg = (name: string, standard: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? standard) : standard;
};
const STUFEN = arg("--stufen", "1,2,3,4,5").split(",").map(Number);
const NUR = new Set(arg("--nur", "akademie,trakt,zentrum,korridor,stronghold").split(","));
const VARIANTEN = Object.keys(SPECIALIST_WING_VARIANTS) as SpecialistWingVariant[];
const r = (x: number, n = 1) => (Math.round(x * 10 ** n) / 10 ** n).toFixed(n);
const median = (werte: number[]) => {
  if (!werte.length) return 0;
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const mittel = (werte: number[]) => (werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0);
const summe = (werte: number[]) => werte.reduce((a, b) => a + b, 0);

// Probewerte zum Eichen: ueberschreiben die Zahlen nur in diesem Lauf.
for (const [option, feld] of [["--akademie", "akademiePct"], ["--trakt", "spezialtraktPct"]] as const) {
  const roh = arg(option, "");
  if (roh) (GEBAEUDE_WERTE as unknown as Record<string, number[]>)[feld] = roh.split(",").map(Number);
}

if (arg("--stapel", "")) (GEBAEUDE_WERTE as unknown as { stapelAnteil: number }).stapelAnteil = Number(arg("--stapel", ""));

const persistence = createPersistenceService();
const saveName = arg("--save", "Oly 0.5 S-C");
const eintrag = persistence.listSaves().find((s) => s.name === saveName || s.saveId === saveName);
if (!eintrag) throw new Error(`Spielstand nicht gefunden: ${saveName} (vorhanden: ${persistence.listSaves().map((s) => s.name).join(", ")})`);
const basis = persistence.getSaveById(eintrag.saveId)!.gameState;

const teamIds = basis.teams.map((t) => t.teamId);
const spielerById = new Map(basis.players.map((p) => [p.id, p] as const));
const kader = basis.rosters.filter((e) => spielerById.has(e.playerId)).map((e) => ({ teamId: e.teamId, player: { ...spielerById.get(e.playerId)!, fatigue: 0, trainingMode: "mittel" as const } }));
const meinTeam = basis.teams.find((t) => t.shortCode === arg("--team", "S-C") || t.teamId === arg("--team", "S-C"))!;

type Bau = Partial<Record<"training_center" | "academy" | "specialist_wing", number>>;

/** Stempel setzen und jedem Klub genau diese Gebaeude (Zustand 100) hinstellen. */
function welt(werte: "alt" | "neu", bau: Bau, variante?: SpecialistWingVariant): GameState {
  const teamFacilities: Record<string, TeamFacilityCollection> = {};
  for (const teamId of teamIds) {
    const facilities: TeamFacilityCollection["facilities"] = {};
    for (const [id, level] of Object.entries(bau) as Array<[FacilityId, number]>) {
      const v = id === "specialist_wing" ? (variante ?? chooseSpecialistWingVariantForTeam(basis, teamId)) : undefined;
      facilities[id] = { level, enabled: true, conditionPct: 100, ...(v ? { activeVariant: v } : {}) } as never;
    }
    teamFacilities[teamId] = { facilities };
  }
  const seasonId = basis.seasonState.seasonId;
  return {
    ...basis,
    seasonState: { ...basis.seasonState, teamFacilities, sponsorLeihgabenByTeamId: {}, gebaeudeWerte: { seasonId, wechsel: [{ ab: null, format: werte }] } },
  } as GameState;
}

const zielKontext = baueTrainingsZielKontext(basis);
const ziele = new Map(kader.map((e) => [e.player.id, bestimmeTrainingsZiel(zielKontext, e.player)] as const));
const routeVon = (player: Player) => {
  const ziel = ziele.get(player.id)?.ziel;
  return ziel ? routeFuerProfil(trainingsProfilFuerZiel(ziel, "alt")) : null;
};

function netto(g: GameState, player: Player): number {
  const ziel = ziele.get(player.id);
  const p = prognostiziereSaisonEntwicklung({ gameState: g, player, ziel: ziel?.ziel ?? null, quelle: ziel?.quelle ?? "ki", modus: "mittel", abSaisonstart: true });
  return p?.nettoSumme ?? 0;
}

const ohneWelt = welt("neu", {});
const ohne = new Map(kader.map((e) => [e.player.id, netto(ohneWelt, e.player)] as const));
const plus = (g: GameState, liste: typeof kader) => liste.map((e) => ({ ...e, plus: netto(g, e.player) - ohne.get(e.player.id)! }));
/** Median ueber die, denen das Gebaeude etwas bringt, plus Anzahl (Zielgruppe / davon mit Wirkung). */
const zeile = (werte: number[]) => `${r(median(werte.filter((w) => w > 0.05)))} (${werte.filter((w) => w > 0.05).length}/${werte.length}, Schnitt ${r(mittel(werte.filter((w) => w > 0.05)))})`;

const alterBekannt = kader.filter((e) => alterVonSpieler(basis, e.player.id) != null).length;
console.log(`Spielstand ${eintrag.name}: ${teamIds.length} Klubs, ${kader.length} Kaderspieler, ${alterBekannt} mit Alter, ${kader.filter((e) => (alterVonSpieler(basis, e.player.id) ?? 99) <= 23).length} bis 23 Jahre.`);

if (NUR.has("zentrum")) {
  console.log("\nTrainingszentrum (Median Punkte je Spieler mit Wirkung)");
  for (const s of STUFEN) console.log(`  Stufe ${s}: ${zeile(plus(welt("neu", { training_center: s }), kader).map((e) => e.plus))}`);
}

if (NUR.has("akademie")) {
  const gruppe = (werte: "alt" | "neu") => {
    const g = welt(werte, { academy: 1 });
    return kader.filter((e) => {
      const sammlung = getTeamFacilityState(g, e.teamId);
      const rating = e.player.rating ?? 0;
      return akademieTrifft(rating < 45 ? "D" : "C", sammlung, alterVonSpieler(g, e.player.id));
    });
  };
  for (const werte of ["alt", "neu"] as const) {
    const liste = gruppe(werte);
    console.log(`\nAkademie ${werte} (Zielgruppe ${liste.length})`);
    for (const s of STUFEN) console.log(`  Stufe ${s}: ${zeile(plus(welt(werte, { academy: s }), liste).map((e) => e.plus))}`);
  }
}

if (NUR.has("trakt")) {
  for (const werte of ["alt", "neu"] as const) {
    console.log(`\nSpezialtrakt ${werte} (alle vier Richtungen zusammen, Zielgruppe = Trainingsziel passt)`);
    for (const s of STUFEN) {
      const alle: number[] = [];
      for (const v of VARIANTEN) {
        const achse = SPECIALIST_WING_VARIANTS[v].focusAxis.toUpperCase();
        const passend = kader.filter((e) => routeVon(e.player) === achse);
        alle.push(...plus(welt(werte, { specialist_wing: s }, v), passend).map((e) => e.plus));
      }
      console.log(`  Stufe ${s}: ${zeile(alle)}`);
    }
  }
}

if (NUR.has("korridor")) {
  console.log("\nKorridor: Netto-Punkte je Spieler und Saison, alle Kaderspieler");
  const liga = (teamId: string) => basis.seasonState.leagueByTeamId?.[teamId];
  const ligen = [...new Set(kader.map((e) => liga(e.teamId)))].sort();
  const zeig = (name: string, werte: Map<string, number>) => {
    const jeLiga = ligen.map((l) => `Liga ${l} ${r(mittel(kader.filter((e) => liga(e.teamId) === l).map((e) => werte.get(e.player.id)!)))}`);
    console.log(`  ${name}: beide ${r(mittel([...werte.values()]), 2)} (${jeLiga.join(", ")})`);
  };
  zeig("ohne Gebäude", ohne);
  const stufen: Array<[string, Bau]> = [
    ["nur Trainingszentrum 5", { training_center: 5 }],
    ["nur Akademie 5", { academy: 5 }],
    ["nur Spezialtrakt 5", { specialist_wing: 5 }],
    ["alle voll ausgebaut", { training_center: 5, academy: 5, specialist_wing: 5 }],
  ];
  for (const werte of ["alt", "neu"] as const) {
    for (const [name, bau] of stufen) {
      const g = welt(werte, bau);
      zeig(`${name} ${werte}`, new Map(kader.map((e) => [e.player.id, netto(g, e.player)] as const)));
    }
  }
}

if (NUR.has("stronghold") && meinTeam) {
  const liste = kader.filter((e) => e.teamId === meinTeam.teamId);
  console.log(`\n${meinTeam.name} (${liste.length} Spieler, ${liste.filter((e) => (alterVonSpieler(basis, e.player.id) ?? 99) <= 23).length} bis 23): Punkte fuer den ganzen Kader, Stufe 5`);
  const kaderSumme = (g: GameState) => summe(plus(g, liste).map((e) => e.plus));
  console.log(`  Trainingszentrum 5: ${r(kaderSumme(welt("neu", { training_center: 5 })))}`);
  for (const werte of ["alt", "neu"] as const) {
    console.log(`  Akademie 5 ${werte}: ${r(kaderSumme(welt(werte, { academy: 5 })))}`);
    console.log(`  Spezialtrakt 5 ${werte}: ${VARIANTEN.map((v) => `${SPECIALIST_WING_VARIANTS[v].label} ${r(kaderSumme(welt(werte, { specialist_wing: 5 }, v)))}`).join(" · ")}`);
  }
}
