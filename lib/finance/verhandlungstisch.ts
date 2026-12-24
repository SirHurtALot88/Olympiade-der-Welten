/**
 * VERHANDLUNGSTISCH (24.12., Scheibe 1; Regeltext `docs/regeln/verhandlungstisch.md`): rechnen, die zwei Knöpfe, unterschreiben.
 *
 * Eine Zahl ohne Würfel: Waage = Gewicht (Vertrauen × 1,25) + Angebote − Wünsche. Ab 0 Zusage, bis −12 Gegenvorschlag, darunter Ablehnung.
 * GEZEIGT = GEBUCHT: Seite und Server rechnen dieselbe Funktion; der Bildschirm schickt nur Punkt und Stufe.
 * Nur Menschen sitzen am Tisch: die KI verhandelt wie bisher (`vorstand-budget-gespraech.ts`).
 */
import { frischeVerschobenesZielAuf, START_BEREICH_ZIEL_SOURCE } from "@/lib/board/team-season-objectives-service";
import type { GameState, VerhandlungstischZiel, VorstandBudgetZustand, VorstandZusageArt } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand, lesVorstandZustand, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  budgetGespraechSperre,
  budgetStartWahl,
  ohneWahl,
  schreibeStempel,
  stempelDaten,
  vorstandZielRang,
  wendeWahl,
  type BudgetUnterschrift,
  type BudgetUrteil,
  type BudgetWahl,
} from "@/lib/finance/vorstand-budget-gespraech";
import { gegenangebotSpanneFuer, gespraechCharakter, verhandlungNeuFuer, vertrauensGewicht } from "@/lib/finance/vorstand-gespraech";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { vereinbarteZielVerschiebung } from "@/lib/finance/vereinbartes-ziel";
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";
import { tischAngebot, type TischAngebot, type TischPunkt, type TischPunktId, type TischWahl } from "@/lib/finance/verhandlungstisch-punkte";
import { budgetHebelAktivFuer } from "@/lib/resolve/budget-hebel";
import { verhandlungstischAktivFuer } from "@/lib/resolve/verhandlungstisch";

export type { TischAngebot, TischPunkt, TischPunktId, TischWahl };

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Gilt für diesen Spielstand der Verhandlungstisch (sonst das Gespräch von heute)? */
export function verhandlungstischGilt(gameState: GameState): boolean {
  return verhandlungstischAktivFuer(gameState) && budgetHebelAktivFuer(gameState) && verhandlungNeuFuer(gameState);
}

/** Alles, was für die Waage fest ist: Punkte, Gründe fürs Ausgrauen und sein Grundgewicht. Ohne die aktuelle Wahl gerechnet. */
export type TischLage = {
  angebot: TischAngebot;
  vertrauen: number | null;
  basis: number;
  /** Ab hier abwärts Ablehnung statt Gegenvorschlag. */
  spanne: number;
  q0: number;
  zielRang: number | null;
  sperre: string | null;
};

export function tischLage(gameState: GameState, teamId: string): TischLage {
  const basisGs = ohneWahl(gameState, teamId);
  const stand = berechneVorstandBudgetStand(basisGs, teamId);
  const zielRang = vorstandZielRang(basisGs, teamId);
  const { charakter } = gespraechCharakter(gameState, teamId);
  return {
    angebot: tischAngebot(basisGs, teamId, charakter, zielRang, stand.anteil),
    vertrauen: stand.vertrauen,
    basis: vertrauensGewicht(gameState, stand.vertrauen),
    spanne: gegenangebotSpanneFuer(gameState),
    q0: stand.anteil,
    zielRang,
    sperre: budgetGespraechSperre(gameState, teamId),
  };
}

export function alleTischPunkte(angebot: TischAngebot): TischPunkt[] {
  return [...angebot.gib, ...angebot.nimm];
}

/** Passen die beiden Punkte (mit ihren Stufen) nicht zusammen? */
function beissen(a: TischPunkt, ai: number, b: TischPunkt, bi: number): boolean {
  if (a.schliesstAus.includes(b.id) || b.schliesstAus.includes(a.id)) return true;
  // Das Stimmungsziel kann nicht zweimal auf dem Tisch liegen (als Angebot und als Ersatz fürs Bereichsziel).
  const stimmung = (p: TischPunkt, i: number) => p.id === "moral" || (p.id === "tausch" && p.stufen[i]?.id === "stimmung");
  return stimmung(a, ai) && stimmung(b, bi);
}

/** Wirft raus, was nicht geht: unbekannt, ausgegraut, falsche Stufe, unverträglich. Der Server rechnet nur damit. */
export function bereinigeTischWahl(angebot: TischAngebot, wahl: TischWahl): TischWahl {
  const sauber: TischWahl = {};
  const drin: Array<[TischPunkt, number]> = [];
  for (const p of alleTischPunkte(angebot)) {
    const i = wahl[p.id];
    if (p.zu || typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= p.stufen.length) continue;
    if (drin.some(([q, j]) => beissen(p, i, q, j))) continue;
    drin.push([p, i]);
    sauber[p.id] = i;
  }
  return sauber;
}

/** Punkte, die gerade nicht dazugelegt werden können, weil etwas anderes liegt. */
export function tischGesperrt(angebot: TischAngebot, wahl: TischWahl): Set<TischPunktId> {
  const alle = alleTischPunkte(angebot);
  const liegt = alle.filter((p) => wahl[p.id] != null);
  return new Set(
    alle
      .filter((p) => wahl[p.id] == null && !p.zu && p.stufen.length > 0 && p.stufen.every((_, i) => liegt.some((q) => beissen(p, i, q, wahl[q.id]!))))
      .map((p) => p.id),
  );
}

export type TischWaage = {
  preis: number;
  gewicht: number;
  netto: number;
  urteil: BudgetUrteil["urteil"];
  /** Vertrauen „alles geschafft“ / „alles verfehlt“ aus dem, was auf dem Tisch liegt, und der Teil davon, der sofort gilt. */
  gut: number;
  schlecht: number;
  sofort: number;
  /** Was jeder Punkt in die Waage legt (nach der Abnutzung); „nimm“ als positiver Preis. */
  anteile: Partial<Record<TischPunktId, number>>;
};

export function rechneTisch(lage: TischLage, wahlRoh: TischWahl): TischWaage {
  const wahl = bereinigeTischWahl(lage.angebot, wahlRoh);
  const liegt = (liste: TischPunkt[]) => liste.filter((p) => wahl[p.id] != null).map((p) => ({ p, s: p.stufen[wahl[p.id]!]! }));
  const gib = liegt(lage.angebot.gib);
  const nimm = liegt(lage.angebot.nimm);
  const preis = r1(nimm.reduce((x, e) => x + e.s.gewicht, 0));
  const anteile: Partial<Record<TischPunktId, number>> = {};
  for (const e of [...nimm, ...gib.filter((x) => !x.p.abnutzung)]) anteile[e.p.id] = e.s.gewicht;
  gib
    .filter((e) => e.p.abnutzung)
    .sort((a, b) => b.s.gewicht - a.s.gewicht)
    .forEach((e, i) => {
      anteile[e.p.id] = e.s.gewicht * (i < 2 ? 1 : i < 4 ? 0.5 : 0.25);
    });
  const gewicht = r1(lage.basis + gib.reduce((x, e) => x + anteile[e.p.id]!, 0));
  const netto = r1(gewicht - preis);
  const urteil = lage.sperre ? "ablehnung" : netto >= 0 ? "zustimmung" : netto >= -lage.spanne ? "gegenangebot" : "ablehnung";
  // Der Tausch des Bereichsziels ersetzt nur eine Zeile: kein zusätzliches Vertrauen.
  const alle = [...gib, ...nimm].filter((e) => e.p.id !== "tausch");
  const sofort = r2(alle.reduce((x, e) => x + (e.s.sofort ?? 0), 0));
  return {
    preis,
    gewicht,
    netto,
    urteil,
    sofort,
    anteile,
    gut: r2(sofort + alle.reduce((x, e) => x + (e.s.ok ?? 0), 0)),
    schlecht: r2(sofort + alle.reduce((x, e) => x + (e.s.nein ?? 0), 0)),
  };
}

export type TischZug = { wahl: TischWahl; neu: TischPunktId[] };

/** „Was brauchst du dafür?“: der kleinste einzelne Zusatz, der reicht, sonst bis zu vier Schritte. Nie „Vertrauen einsetzen“. */
export function wasBrauchstDu(lage: TischLage, wahlRoh: TischWahl): TischZug | null {
  let wahl = bereinigeTischWahl(lage.angebot, wahlRoh);
  const neu: TischPunktId[] = [];
  for (let n = 0; n < 4; n += 1) {
    const r = rechneTisch(lage, wahl);
    if (r.netto >= 0) return { wahl, neu };
    const gesperrt = tischGesperrt(lage.angebot, wahl);
    const kandidaten: Array<{ id: TischPunktId; i: number; netto: number }> = [];
    for (const p of lage.angebot.gib) {
      if (p.zu || p.id === "vertrauen" || gesperrt.has(p.id)) continue;
      for (let i = wahl[p.id] != null ? wahl[p.id]! + 1 : 0; i < p.stufen.length; i += 1) {
        const probe = { ...wahl, [p.id]: i };
        if (bereinigeTischWahl(lage.angebot, probe)[p.id] !== i) continue;
        kandidaten.push({ id: p.id, i, netto: rechneTisch(lage, probe).netto });
      }
    }
    if (kandidaten.length === 0) return null;
    const reicht = kandidaten.filter((k) => k.netto >= 0).sort((a, b) => a.netto - b.netto);
    const best = reicht[0] ?? kandidaten.sort((a, b) => b.netto - a.netto)[0]!;
    wahl = { ...wahl, [best.id]: best.i };
    neu.push(best.id);
  }
  return rechneTisch(lage, wahl).netto >= 0 ? { wahl, neu } : null;
}

/** Reihenfolge, in der er etwas drauflegt. */
const ER_GIBT: TischPunktId[] = ["ruecklage", "freigabe"];

/** „Was gibst du mir dafür?“: er legt das Größte dazu, das noch hineinpasst (ein Punkt je Druck). */
export function wasGibstDu(lage: TischLage, wahlRoh: TischWahl): TischZug | null {
  const wahl = bereinigeTischWahl(lage.angebot, wahlRoh);
  if (lage.sperre || rechneTisch(lage, wahl).netto < 0) return null;
  const gesperrt = tischGesperrt(lage.angebot, wahl);
  for (const id of ER_GIBT) {
    const p = lage.angebot.nimm.find((x) => x.id === id);
    if (!p || p.zu || gesperrt.has(id)) continue;
    for (let i = p.stufen.length - 1; i > (wahl[id] ?? -1); i -= 1) {
      const probe = { ...wahl, [id]: i };
      if (bereinigeTischWahl(lage.angebot, probe)[id] === i && rechneTisch(lage, probe).netto >= 0) return { wahl: probe, neu: [id] };
    }
  }
  return null;
}

/** Die Werte des Tisches in der Form der vier Hebel (nur was die schon können; der Rest wird danach gebucht). */
function alsBudgetWahl(angebot: TischAngebot, wahl: TischWahl, umschichtung: number): BudgetWahl {
  const stufe = (id: TischPunktId) => (wahl[id] == null ? null : alleTischPunkte(angebot).find((p) => p.id === id)!.stufen[wahl[id]!]!);
  const ruecklage = stufe("ruecklage");
  return {
    ambition: "ziel",
    ambitionSchritt: 0,
    ruecklage: ruecklage ? (ruecklage.id as "locker" | "mutig") : wahl.voll != null ? "eisern" : "normal",
    umschichtung,
    zusagen: [],
    gehaltsrahmen: wahl.gehalt == null ? "vorschlag" : wahl.gehalt === 0 ? "diszipliniert" : "sparkurs",
    investition: wahl.bau == null ? 0 : ([0.05, 0.1, 0.15] as const)[wahl.bau]!,
  };
}

const ZIEL_PUNKTE = ["rivale", "star", "blamage", "kasse", "haus", "moral"] as const;

/** Bucht den Tisch (ohne zu prüfen, ob er zustimmt). Rein. */
export function wendeTisch(gameState: GameState, teamId: string, lage: TischLage, wahlRoh: TischWahl): { gameState: GameState; gebunden: string[]; wahl: TischWahl; budgetWahl: BudgetWahl } {
  const wahl = bereinigeTischWahl(lage.angebot, wahlRoh);
  const punkte = alleTischPunkte(lage.angebot);
  const stufe = (id: TischPunktId) => (wahl[id] == null ? null : punkte.find((p) => p.id === id)!.stufen[wahl[id]!]!);
  const budgetWahl = alsBudgetWahl(lage.angebot, wahl, budgetStartWahl(gameState, teamId).umschichtung);
  const r = wendeWahl(gameState, teamId, budgetWahl, "mensch");
  let gs = r.gameState;
  const gebunden = [...r.gebunden];

  const ziele: VerhandlungstischZiel[] = ZIEL_PUNKTE.flatMap((punkt) => {
    const s = stufe(punkt);
    return s ? [{ punkt, ok: s.ok ?? 0, nein: s.nein ?? 0, ...(s.wert != null ? { wert: s.wert } : {}), ...(s.id ? { id: s.id } : {}) }] : [];
  });
  const tausch = stufe("tausch");
  const tief = stufe("tief");
  const zustand: VorstandBudgetZustand = {
    ...lesVorstandZustand(gs, teamId),
    ...(stufe("freigabe") ? { quoteSchritte: 1 } : {}),
    ...(tief && lage.zielRang != null
      ? { zielTief: { zielRang: lage.zielRang + tief.wert!, basisRang: lage.zielRang, plaetze: tief.wert!, ausTisch: true, ...(vorstandEinZielAktivFuer(gameState) ? { ersetzt: true } : {}) } }
      : {}),
    tisch: {
      wahl: wahl as Record<string, number>,
      ziele,
      ...(tausch ? { bereich: { art: tausch.id as "stimmung" | "leichter" | "schwerer", ...(tausch.wert != null ? { rang: tausch.wert } : {}) } } : {}),
      ...(stufe("verkauf") ? { lieblingFreigegeben: true } : {}),
    },
  };
  gs = mitZustand(gs, teamId, zustand);
  // Der Gehaltsrahmen misst sich am selben Saisonziel wie alles andere.
  if (zustand.zielTief?.ersetzt && zustand.gehaltsRahmenZielRang != null) {
    gs = mitZustand(gs, teamId, { ...zustand, gehaltsRahmenZielRang: zielRangNach(gs, teamId, lage.zielRang) });
  }
  if (wahl.bau != null) {
    const betrag = berechneVorstandBudgetStand(gs, teamId).hebel?.gebunden ?? 0;
    gs = mitZustand(gs, teamId, { ...lesVorstandZustand(gs, teamId), investitionBetrag: betrag });
  }

  const g = lesVorstandGespraech(gs, teamId);
  const zusagen = [...g.zusagen];
  const binde = (art: VorstandZusageArt, mehr: { playerId?: string; betrag?: number }) => {
    if (zusagen.some((x) => x.art === art)) return;
    zusagen.push({ art, seit: new Date().toISOString(), ...mehr });
    gebunden.push(`budget:${art}`);
  };
  if (stufe("liebling")) binde("binden", { playerId: stufe("liebling")!.id });
  if (stufe("vertrauen")) binde("vertrauen", { betrag: stufe("vertrauen")!.sofort });
  const freigabeNeu = stufe("verkauf") != null;
  if (zusagen.length !== g.zusagen.length || (freigabeNeu && !g.lieblingFreigegeben)) {
    gs = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        vorstandGespraeche: { ...(gs.seasonState.vorstandGespraeche ?? {}), [teamId]: { ...g, zusagen, lieblingFreigegeben: g.lieblingFreigegeben || freigabeNeu } },
      },
    };
  }
  return { gameState: gs, gebunden, wahl, budgetWahl };
}

/** Das Rang-Ziel, das nach dieser Vereinbarung gewertet wird. */
function zielRangNach(nach: GameState, teamId: string, vorstandRang: number | null): number | null {
  return vorstandRang == null ? null : Math.max(1, vorstandRang + vereinbarteZielVerschiebung(nach, teamId));
}

function mitZustand(gameState: GameState, teamId: string, zustand: VorstandBudgetZustand): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, vorstandBudget: { ...(gameState.seasonState.vorstandBudget ?? {}), [teamId]: zustand } } };
}

/** Das Urteil in der Form des Budget-Gesprächs, damit Lage, Entwurf und Vereinbarung dieselben Zahlen lesen. */
export type TischUrteil = BudgetUrteil & { waage: TischWaage; tischWahl: TischWahl };

export function beurteileTisch(gameState: GameState, teamId: string, lage: TischLage, wahlRoh: TischWahl): TischUrteil {
  const basisGs = ohneWahl(gameState, teamId);
  const standVorschlag = berechneVorstandBudgetStand(basisGs, teamId);
  const waage = rechneTisch(lage, wahlRoh);
  const nach = wendeTisch(gameState, teamId, lage, wahlRoh);
  const antrag: VorstandBudgetStand = berechneVorstandBudgetStand(nach.gameState, teamId);
  // Gezeigt werden die Töpfe mit dem Tisch, sobald die Waage aufgeht (auch wenn nach Käufen nichts mehr unterschrieben werden kann).
  const zu = waage.netto >= 0;
  const { wahl } = nach;
  const posten = (liste: TischPunkt[]) => liste.filter((p) => wahl[p.id] != null).map((p) => ({ text: p.titel, punkte: r1(waage.anteile[p.id] ?? 0) }));
  const bauStufe = wahl.bau == null ? null : lage.angebot.gib.find((p) => p.id === "bau")!.stufen[wahl.bau]!;
  return {
    charakter: lage.angebot.charakter,
    vertrauen: lage.vertrauen,
    quoteBasis: lage.q0,
    bitten: posten(lage.angebot.nimm),
    zusagen: posten(lage.angebot.gib),
    preis: waage.preis,
    basis: lage.basis,
    gewicht: waage.gewicht,
    luecke: r1(Math.max(0, -waage.netto)),
    urteil: waage.urteil,
    vorschlag: [],
    sperre: lage.sperre,
    // EIN ZIEL: gezeigt wird das Rang-Ziel, das nach der Unterschrift gewertet wird.
    zielRang: zielRangNach(nach.gameState, teamId, lage.zielRang),
    folge: { ok: waage.gut, nein: waage.schlecht, sofort: waage.sofort },
    stand: zu ? antrag : standVorschlag,
    standVorschlag,
    wirksam: nach.budgetWahl,
    hebel: true,
    gegenangebot: [],
    standAntrag: antrag,
    investFolge: bauStufe ? { ok: bauStufe.ok!, nein: bauStufe.nein! } : null,
    waage,
    tischWahl: wahl,
  };
}

/** Ziele, die vom Tisch oder vom Gespräch stammen und nach einer neuen Unterschrift frisch entstehen müssen. */
const TISCH_QUELLEN = new Set(["verhandlungstisch", "vorstand_budget_gespraech", "vorstand_ruecklage_angezapft"]);

function raeumeZiele(gameState: GameState, teamId: string, auchBereich: boolean): GameState {
  const alle = gameState.seasonState.teamSeasonObjectives;
  if (!alle?.length) return gameState;
  const bleibt = alle.filter(
    (o) => !(o.teamId === teamId && o.seasonId === gameState.season.id && (TISCH_QUELLEN.has(o.source) || (auchBereich && o.source === START_BEREICH_ZIEL_SOURCE))),
  );
  return bleibt.length === alle.length ? gameState : { ...gameState, seasonState: { ...gameState.seasonState, teamSeasonObjectives: bleibt } };
}

/** Der Mensch schließt ab. Nur ein zugesagter Tisch wird gestempelt. */
export function unterschreibeTisch(gameState: GameState, teamId: string, wahl: TischWahl, ownerId: string | null): BudgetUnterschrift {
  if (!verhandlungstischGilt(gameState)) return { ok: false, reason: "tisch_nicht_aktiv", meldung: "In diesem Spiel gibt es den Verhandlungstisch nicht.", gameState };
  const sperre = budgetGespraechSperre(gameState, teamId);
  if (sperre) return { ok: false, reason: "budget_gespraech_gesperrt", meldung: sperre, gameState };
  const lage = tischLage(gameState, teamId);
  if (rechneTisch(lage, wahl).urteil !== "zustimmung") {
    return { ok: false, reason: "vorstand_stimmt_nicht_zu", meldung: "Er stimmt dem Tisch so nicht zu: leg mehr dazu oder nimm etwas weg.", gameState };
  }
  const vorher = lesVorstandZustand(gameState, teamId).tisch;
  const r = wendeTisch(gameState, teamId, lage, wahl);
  const neu = raeumeZiele(r.gameState, teamId, Boolean(vorher?.bereich || r.wahl.tausch != null));
  const st = stempelDaten(neu, teamId, r.budgetWahl, r.gebunden, "mensch", ownerId, lage.q0);
  return {
    ok: true,
    reason: null,
    meldung: "Vereinbart. Die zwei Töpfe gelten ab dem ersten Pick.",
    gameState: frischeVerschobenesZielAuf(gameState, schreibeStempel(neu, teamId, { ...st, ...(r.wahl.tief != null ? { ambition: "tief" as const } : {}) }), teamId),
  };
}
