/**
 * AUSRUESTUNG: KI (Phase 1a, 22.11., Konzept §55). DIESELBEN Regeln und Funktionen wie der Mensch, je Bereich eine feste
 * Reihenfolge, keine Suche ueber Kombinationen.
 *
 * Phase 1a deckt davon ab: Truhen oeffnen, Fund waehlen, Lager halten (zerlegen ueber der Schwelle). Ausruesten, Reparieren,
 * Haendler, Schmiede folgen mit ihren Phasen.
 *
 *   Truhen oeffnen:  Gutscheine zuerst (Gold, Eisen, Holz), dann Ruhm: Gold, wenn erlaubt, sonst Eisen, sonst Holz — hoechstens
 *                    drei Kisten je Runde.
 *   RUHM-REGEL 2 (05.12.): die KI SPART statt jedes Mal die erstbeste Truhe zu nehmen (`kiWahlTruhe`). Gutscheine zuerst, mit Teilen aufgewertet,
 *                    wenn sie reichen (Holz 8, Eisen 16). Fuer Ruhm: ab 45 Gold; zwischen 20 und 45 Eisen, ausser ein Team mit hoher Risikobereitschaft
 *                    (Strategie-Profil, ab 7) kann die Goldtruhe vor Saisonende noch erreichen und spart weiter; Holz (10 bis 19) nur, solange weniger
 *                    als vier Ausruestungsteile im Lager liegen, sonst wird auf Eisen gespart. Aufwerten, sobald die Teile reichen.
 *   Wahl aus drei:   Wunschlisten-Material vor hoechster Stufe vor hoechstem `Bonus x Matrixgewicht` (Teilwert); bei Gleichstand der
 *                    erste Fund. Passt der Fund nicht ins Lager, zerlegt die KI zuerst das wertloseste Teil, sonst verwirft sie.
 *   Lager halten:    steht es ueber 12 von 16, wird das Teil mit dem kleinsten Gesamtwert zerlegt (nie Wunschlisten-Material).
 *   Wunschliste:     die Materialien der zwei Familien, deren bevorzugte Attribute in den Disziplinen der zwei staerksten Farben des Teams
 *                    (Team-Identitaet pow/spe/men/soc) das groesste Matrixgewicht tragen.
 *
 * WER SPIELT: KI-Teams und Menschen, die den Bereich `ausruestung` delegiert haben (Halbautomatik = KI, `isBereichDelegiert`).
 * „Mensch ueberschreibt, KI respektiert das“: eine OFFENE Kiste eines selbst fuehrenden Menschen fasst die KI nie an.
 *
 * MATRIX-STAND: alle Gewichte kommen aus der Matrix des jeweiligen Spiels (`matrixStandFuer`), wie bei der Wirkung der Teile.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { matrixStandFuer, matrixZeile, type MatrixStand } from "@/lib/player-generator/matrix-stand";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { AUFWERTEN_TEILE, DISZIPLIN_FARBE, FAMILIEN, SELTENHEITEN, TRUHEN } from "@/lib/ausruestung/ausruestung-katalog";
import { leseTeam, schreibeTeam, teileImLager, zerlegeTeil, mitVerlauf } from "@/lib/ausruestung/ausruestung-lager";
import { automatischAusruesten } from "@/lib/ausruestung/ausruestung-ausruesten";
import { oeffneKiste, truhenStatus, verwerfeKiste, waehleFund, type AusruestungRegelSicht } from "@/lib/ausruestung/ausruestung-truhen";
import type { DisziplinFarbe, Fund, MaterialId, Teil, TruhenArt } from "@/lib/ausruestung/ausruestung-typen";

/** Ueber dieser Belegung raeumt die KI das Lager auf (Konzept §55: ueber 12 von 16). */
export const KI_LAGER_SCHWELLE = 12;
/** Hoechstens so viele Kisten oeffnet die KI je Runde (je Spieltag). */
export const KI_KISTEN_JE_RUNDE = 3;

/**
 * Summe der Matrixgewichte eines Attributs ueber alle zwanzig Disziplinen (je Attribut 166 oder 167: die Matrix ist ausgeglichen).
 * Kein Matrix-Stand aendert diese Summen (`tests/matrix-stand.test.ts`), deshalb reicht die offizielle Fassung.
 */
const GEWICHT_SUMME_JE_ATTRIBUT: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  for (const d of officialDisciplineWeightOrder) {
    for (const [attr, w] of Object.entries(matrixZeile(d, "alt"))) out[attr] = (out[attr] ?? 0) + (w ?? 0);
  }
  return out;
})();

/**
 * Gesamtwert eines Teils: Summe aus Affix-Wert mal Matrixgewicht des Attributs ueber alle zwanzig Disziplinen; Abzuege aus der
 * Zweischneidigkeit zaehlen negativ, eingeschraenkte Affixe nur anteilig (Farbe: Disziplinen dieser Farbe, einzeln: eine).
 */
export function teilGesamtwert(teil: Teil, stand: MatrixStand = "alt"): number {
  let summe = 0;
  for (const a of teil.affixe) {
    if (a.art !== "attribut") continue;
    let gewicht = GEWICHT_SUMME_JE_ATTRIBUT[a.attribut] ?? 0;
    if (a.nur) {
      gewicht = 0;
      for (const d of officialDisciplineWeightOrder) {
        const gilt = "farbe" in a.nur ? DISZIPLIN_FARBE[d] === a.nur.farbe : d === a.nur.disziplin;
        if (gilt) gewicht += matrixZeile(d, stand)[a.attribut] ?? 0;
      }
    }
    summe += (a.wert * gewicht) / 100;
    if (a.malus) summe += (a.malus.wert * (GEWICHT_SUMME_JE_ATTRIBUT[a.malus.attribut] ?? 0)) / 100;
  }
  return summe;
}

/** Die Materialien der Wunschliste des Teams (zwei Familien nach den zwei staerksten Farben). */
export function wunschMaterialien(
  gameState: Pick<GameState, "teamIdentities"> & { seasonState?: { matrixStand?: string | null } },
  teamId: string,
): MaterialId[] {
  const stand = matrixStandFuer(gameState);
  const id = gameState.teamIdentities.find((t) => t.teamId === teamId);
  const farben: Array<[DisziplinFarbe, number]> = [
    ["pow", id?.pow ?? 0],
    ["spe", id?.spe ?? 0],
    ["men", id?.men ?? 0],
    ["soc", id?.soc ?? 0],
  ];
  const staerkste = new Set(farben.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 2).map(([f]) => f));
  const punkte = FAMILIEN.map((f) => {
    let p = 0;
    for (const d of officialDisciplineWeightOrder) {
      if (!staerkste.has(DISZIPLIN_FARBE[d]!)) continue;
      for (const a of f.bevorzugt) p += matrixZeile(d, stand)[a] ?? 0;
    }
    return { material: f.material, p, id: f.id };
  }).sort((a, b) => b.p - a.p || a.id.localeCompare(b.id));
  return [...new Set(punkte.slice(0, 2).map((x) => x.material))];
}

function fundRang(f: Fund, wunsch: ReadonlySet<MaterialId>, stand: MatrixStand): [number, number, number] {
  if (f.art === "material") return [wunsch.has(f.material) ? 1 : 0, -1, 0];
  return [0, SELTENHEITEN.indexOf(f.teil.seltenheit), teilGesamtwert(f.teil, stand)];
}

/** Die Wahl der KI aus drei Funden: Wunschlisten-Material, dann hoechste Stufe, dann hoechster Gesamtwert, sonst der erste. */
export function kiWaehleIndex(
  funde: readonly [Fund, Fund, Fund],
  wunsch: ReadonlySet<MaterialId>,
  stand: MatrixStand = "alt",
): number {
  let bester = 0;
  let besterRang = fundRang(funde[0], wunsch, stand);
  for (let i = 1; i < 3; i += 1) {
    const r = fundRang(funde[i]!, wunsch, stand);
    if (r[0] > besterRang[0] || (r[0] === besterRang[0] && (r[1] > besterRang[1] || (r[1] === besterRang[1] && r[2] > besterRang[2])))) {
      bester = i;
      besterRang = r;
    }
  }
  return bester;
}

/** Das wertloseste Teil im Lager (kleinster Gesamtwert, Gleichstand: das aelteste, also zuerst abgelegte). */
export function wertlosestesTeil(
  gameState: Pick<GameState, "ausruestung"> & { seasonState?: { matrixStand?: string | null } },
  teamId: string,
): Teil | null {
  const stand = matrixStandFuer(gameState);
  const teile = teileImLager(leseTeam(gameState, teamId));
  if (teile.length === 0) return null;
  return teile.reduce((a, b) => (teilGesamtwert(b, stand) < teilGesamtwert(a, stand) ? b : a));
}

/** Welche Truhe die KI jetzt oeffnen wuerde (Gold vor Eisen vor Holz, Gutschein oder Ruhm), oder `null`. */
export function kiNaechsteTruhe(gameState: Pick<GameState, "ausruestung">, teamId: string): TruhenArt | null {
  for (const art of ["gold", "eisen", "holz"] as const) {
    if (truhenStatus(gameState, teamId, art).moeglich) return art;
  }
  return null;
}

/** Ruhm je Spieltag, mit dem die KI beim Sparen rechnet (Antritt 3 plus etwa zwei Punkte): bewusst vorsichtig, damit sie nicht auf Gold hofft, das nicht kommt. */
export const KI_RUHM_JE_SPIELTAG = 5;
/** Risikobereitschaft (Strategie-Profil 0 bis 10), ab der die KI auf die Goldtruhe spart. */
export const KI_GOLD_SPAREN_AB_RISIKO = 7;
/** So viele Ausruestungsteile im Lager reichen der KI: darueber wird fuer Ruhm keine Holztruhe mehr geoeffnet, sondern auf Eisen gespart. */
export const KI_HOLZ_BIS_TEILE = 4;

export type KiTruhe = { art: TruhenArt; aufwerten: boolean };

/** Was die KI-Regel 2 jetzt oeffnen wuerde (Truhe und ob mit Teilen aufgewertet), oder `null`: dann wird gespart. */
export function kiWahlTruhe(
  gameState: Pick<GameState, "ausruestung">,
  teamId: string,
  kontext: { risiko: number; spieltageRest: number },
): KiTruhe | null {
  const team = leseTeam(gameState, teamId);
  if (team.offeneKiste) return null;
  const kannAuf = (art: TruhenArt): boolean => art !== "gold" && team.teile >= AUFWERTEN_TEILE[art];
  // Gutscheine: bezahlt sind sie schon, also ohne Abwaegen oeffnen; reichen die Teile, wird aufgewertet (Teile haben sonst keinen Zweck).
  for (const art of ["gold", "eisen", "holz"] as const) {
    if (team.gutscheine[art] > 0) return { art, aufwerten: kannAuf(art) };
  }
  const ruhm = team.ruhm;
  if (ruhm >= TRUHEN.gold.ruhm) return { art: "gold", aufwerten: false };
  if (ruhm >= TRUHEN.eisen.ruhm) {
    const bisGold = TRUHEN.gold.ruhm - ruhm;
    const erreichbar = bisGold <= KI_RUHM_JE_SPIELTAG * Math.max(0, kontext.spieltageRest - 1);
    if (kontext.risiko >= KI_GOLD_SPAREN_AB_RISIKO && erreichbar) return null;
    return { art: "eisen", aufwerten: kannAuf("eisen") };
  }
  if (ruhm >= TRUHEN.holz.ruhm) {
    const teileImLagerAnzahl = teileImLager(team).length;
    // Mit genug Teilen lohnt sich schon die Holztruhe: sie wird zur Eisentruhe.
    if (kannAuf("holz")) return { art: "holz", aufwerten: true };
    if (teileImLagerAnzahl < KI_HOLZ_BIS_TEILE) return { art: "holz", aufwerten: false };
  }
  return null;
}

/** Eine KI-Runde fuer ein Team: Kiste offen, Fund waehlen, Lager halten. Rein; gibt den neuen Spielstand zurueck. */
export function kiAusruestungsRunde(
  gameState: GameState,
  teamId: string,
  regel: AusruestungRegelSicht,
  verlaufBehalten = false,
  /** Phase 2: nach Truhen und vor dem Lager-Halten auch ausruesten (nur nach einem vollstaendig gebuchten Spieltag, nie mitten im Spieltag). */
  opts: { ausruesten?: boolean; env?: Record<string, string | undefined> } = {},
): GameState {
  const env = opts.env ?? process.env;
  if (!regel.besitz) return gameState;
  const wunsch = new Set(wunschMaterialien(gameState, teamId));
  let aktuell = gameState;

  const waehle = (): GameState => {
    const kiste = leseTeam(aktuell, teamId).offeneKiste;
    if (!kiste) return aktuell;
    const index = kiWaehleIndex(kiste.funde, wunsch, matrixStandFuer(aktuell));
    let r = waehleFund(aktuell, teamId, index, verlaufBehalten);
    // Lager voll: das wertloseste Teil zerlegen und noch einmal waehlen; gibt es keines, wird die Kiste verworfen.
    while (!r.ok && r.grund === "lager_voll") {
      const opfer = wertlosestesTeil(aktuell, teamId);
      if (!opfer) { r = verwerfeKiste(aktuell, teamId, verlaufBehalten); break; }
      const z = zerlegeTeil(leseTeam(aktuell, teamId), opfer.id);
      if (!z.ok) break;
      aktuell = schreibeTeam(aktuell, teamId, z.team);
      r = waehleFund(aktuell, teamId, index, verlaufBehalten);
    }
    if (r.ok) aktuell = r.gameState;
    return aktuell;
  };

  // Eine liegengebliebene Kiste (Spielstand aus einer Unterbrechung oder delegierter Bereich) zuerst abarbeiten.
  waehle();
  for (let i = 0; i < KI_KISTEN_JE_RUNDE; i += 1) {
    let wahl: KiTruhe | null;
    if (regel.ruhm2) {
      const ids = aktuell.season.matchdayIds ?? [];
      const gebucht = new Set((aktuell.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === aktuell.season.id).map((r) => r.matchdayId));
      const spieltageRest = ids.filter((id) => !gebucht.has(id)).length;
      let risiko = 5;
      try {
        risiko = getTeamStrategyProfile(aktuell, teamId)?.bias?.riskTolerance ?? 5;
      } catch {
        risiko = 5;
      }
      wahl = kiWahlTruhe(aktuell, teamId, { risiko, spieltageRest });
    } else {
      const art = kiNaechsteTruhe(aktuell, teamId);
      wahl = art ? { art, aufwerten: false } : null;
    }
    if (!wahl) break;
    const auf = oeffneKiste(aktuell, teamId, wahl.art, regel, verlaufBehalten, { aufwerten: wahl.aufwerten });
    if (!auf.ok) break;
    aktuell = auf.gameState;
    waehle();
  }

  // PHASE 2 (06.12.): AUSRUESTEN mit derselben Funktion wie der Knopf „Automatisch ausruesten“ (gierig, nur freie Plaetze, nie ueber
  // einen gesetzten Platz des Menschen). Vor dem Lager-Halten, damit getragene Teile nicht zerlegt werden. Gesperrt ab Abgabe der
  // Einsatzliste (ausruestenGrund), also nie unter einer abgegebenen Liste.
  if (opts.ausruesten) {
    const r = automatischAusruesten(aktuell, teamId, { verlauf: verlaufBehalten, env });
    if (r.ok) aktuell = r.gameState;
  }

  // Lager halten: ueber der Schwelle wird das wertloseste Teil zerlegt (Wunschlisten-Material liegt als Stapel dort und ist kein Teil).
  while (leseTeam(aktuell, teamId).lager.length > KI_LAGER_SCHWELLE) {
    const opfer = wertlosestesTeil(aktuell, teamId);
    if (!opfer) break;
    const z = zerlegeTeil(leseTeam(aktuell, teamId), opfer.id);
    if (!z.ok) break;
    aktuell = schreibeTeam(aktuell, teamId, mitVerlauf(z.team, aktuell.ausruestung?.spieltage ?? 0, `Zerlegt: ${opfer.name} (+${z.teile} Teile)`, verlaufBehalten));
  }
  return aktuell;
}

/** Spielt die KI dieses Team? KI-Teams ja; Menschen nur, wenn sie den Bereich `ausruestung` delegiert haben. Passive Teams nie. */
export function ausruestungSpieltDieKi(gameState: GameState, teamId: string): boolean {
  const kontrolle = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const e = kontrolle[teamId];
  if (!e) return false;
  if (e.controlMode === "ai") return true;
  return e.controlMode === "manual" && isBereichDelegiert(e, "ausruestung");
}
