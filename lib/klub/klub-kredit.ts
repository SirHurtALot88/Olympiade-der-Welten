/**
 * KREDITE IM KLUBGESPRÄCH (KM8, Stempel `kreditGespraech`, Doku `docs/regeln/klub-kredit.md`): leihen am Tisch, Angebot per Anruf,
 * Stundung einer Rate. Satz, Untergrenze, Rahmen und Buchung kommen aus dem Kreditkern (`loan-service`), hier stehen nur die Gesprächsregeln.
 */
import type { GameState, GespraechPosten, KlubAnruf } from "@/lib/data/olyDataTypes";
import { managerCharakterFuer } from "@/lib/ai/manager-charakter";
import { resolveTeamLiquidityBufferTarget } from "@/lib/ai/planner-cash-buffer-policy";
import { istGeldverleiher } from "@/lib/finance/geldverleiher";
import { KREDIT_SPERRE_TEXT, pruefeKreditAufnahme } from "@/lib/finance/kredit-pruefung";
import { ganzeMillionen, saisonKreditBetragFuer } from "@/lib/finance/kredit-konditionen-rein";
import { berechneKreditRahmen, buildLoanOffers, getLendableCash, kreditKonditionen, originateLoan, verleihbarAn } from "@/lib/finance/loan-service";
import { kassenPrognose, laufzeitFuer } from "@/lib/finance/saison-kredit";
import { istKiTeam } from "@/lib/klub/klub-beziehung";
import { stimmungGegen } from "@/lib/klub/klub-handel-bewertung";
import { geldText, interesseStufe, laufendeAbmachungen, offeneGefallen } from "@/lib/klub/klub-handel-lesen";

export const KLUB_KREDIT = {
  laufzeiten: [2, 3, 4, 6, 8, 10],
  /** Laufzeit, die ein Klub am Telefon anbietet. */
  anrufLaufzeit: 4,
  /** Der Vorsichtige verleiht wenig, aber sicher. */
  ruhig: { anteilMax: 0.5, laufzeitMax: 4 },
  /** Der Fuchs will ab diesem Anteil seines Rahmens ein Vorkaufsrecht oder einen Gefallen. */
  taktikerZugabeAbAnteil: 0.5,
  hitzkopfNeinAb: -2,
  /** Zinsnachlass für eine Zugabe des Nehmers, als Anteil vom Banksatz (Deckel und Untergrenze gelten trotzdem). */
  nachlass: { gefallenKlein: 0.05, gefallenGross: 0.1, vorkaufsrecht: 0.1, gefallenEingeloest: 0.3 },
} as const;

const K = KLUB_KREDIT;

/** Zugaben, die den Satz senken dürfen. */
export function istZugabe(posten: GespraechPosten): boolean {
  return posten.art === "gefallen" || posten.art === "vorkaufsrecht" || posten.art === "einloesen";
}

export function zugabeNachlass(zugaben: GespraechPosten[]): number {
  return zugaben.reduce((s, p) => s + (p.art === "vorkaufsrecht" ? K.nachlass.vorkaufsrecht : p.art === "gefallen" ? (p.groesse === "gross" ? K.nachlass.gefallenGross : K.nachlass.gefallenKlein) : p.art === "einloesen" ? K.nachlass.gefallenEingeloest : 0), 0);
}

/** So viel kann dieser Geber dem Nehmer jetzt leihen, in ganzen C. Ein Mensch: was über seinem Puffer liegt. */
export function kreditMax(gameState: GameState, geber: string, nehmer: string): number {
  const kann = istKiTeam(gameState, geber) ? verleihbarAn(gameState, geber, nehmer) : getLendableCash(gameState, geber);
  return Math.max(0, Math.floor(Math.min(kann, berechneKreditRahmen(gameState, nehmer).frei)));
}

/** Was ein KI-Klub sich leihen möchte; 0 = nichts (keine Lücke, oder diese Saison schon geliehen). */
export function kiBedarf(gameState: GameState, ki: string): number {
  if ((gameState.seasonState.loans ?? []).some((l) => l.borrowerTeamId === ki && l.originatedSeasonId === gameState.season.id)) return 0;
  const kasse = gameState.teams.find((t) => t.teamId === ki)?.cash ?? 0;
  const puffer = resolveTeamLiquidityBufferTarget(gameState, ki);
  const tief = kassenPrognose(gameState, ki).tief;
  if (tief >= 0 && kasse >= puffer) return 0;
  return Math.ceil(Math.max(-tief, puffer - kasse, 0) * 1.1 + 1);
}

export type KreditRechnung = { zins: number; jeSaison: number; rateJeSpieltag: number | null; ratenGesamt: number | null; gesamtZinsen: number };
type Rechnung = { ok: true; rechnung: KreditRechnung } | { ok: false; grund: string };

type KreditFrage = { geber: string; nehmer: string; betrag: number; laufzeit: number; zugaben?: GespraechPosten[]; zugesagterZins?: number };

function bucheOderPruefe(gameState: GameState, f: KreditFrage, execute: boolean) {
  return originateLoan(
    gameState,
    { borrowerTeamId: f.nehmer, lenderType: "team", lenderTeamId: f.geber, principal: f.betrag, termSeasons: f.laufzeit },
    { execute, geberZugestimmt: !istKiTeam(gameState, f.geber), zusatzNachlass: zugabeNachlass(f.zugaben ?? []), zugesagterZins: f.zugesagterZins },
  );
}

const GRUND_TEXT: Record<string, string> = {
  lender_insufficient_cash: "So viel kann der Geber gerade nicht verleihen.",
  lender_hostile_relationship: "Bei dieser Stimmung gibt es keinen Kredit.",
  over_capacity: "Dafür reicht der Kreditrahmen nicht.",
  debt_cap_income: "Deine Schulden wären dann höher als deine festen Einnahmen einer Saison. Zahl erst Kredite ab.",
  defaulted_debt: "Mit einem geplatzten Kredit gibt es keinen neuen.",
};

/** Die Rechnung für genau diesen Kredit, ohne etwas zu buchen. Gezeigt = gebucht: gebucht wird mit demselben Aufruf. */
export function rechneKredit(gameState: GameState, f: KreditFrage): Rechnung {
  if (!Number.isInteger(f.betrag) || f.betrag < 1) return { ok: false, grund: "Geliehen wird in ganzen C, mindestens 1 C." };
  if (!(K.laufzeiten as readonly number[]).includes(f.laufzeit)) return { ok: false, grund: "Diese Laufzeit gibt es nicht." };
  const ergebnis = bucheOderPruefe(gameState, f, false);
  if (!ergebnis.ok || !ergebnis.terms || !ergebnis.loan) return { ok: false, grund: GRUND_TEXT[ergebnis.reason ?? ""] ?? "Dieser Kredit geht so nicht." };
  const zins = ergebnis.terms.interestRatePerSeason;
  const k = kreditKonditionen(gameState, ergebnis.loan.principalOriginal, zins, f.laufzeit);
  const vorstand = pruefeKreditAufnahme(gameState, f.nehmer, k.installmentPerSeason);
  if (!vorstand.ok) return { ok: false, grund: istKiTeam(gameState, f.nehmer) ? "Ihr Vorstand erlaubt diesen Kredit nicht." : KREDIT_SPERRE_TEXT[vorstand.reason!] };
  return { ok: true, rechnung: { zins, jeSaison: k.installmentPerSeason, rateJeSpieltag: k.rateJeSpieltag ?? null, ratenGesamt: k.ratenGesamt ?? null, gesamtZinsen: k.gesamtZinsen } };
}

/** Bucht den Kredit; `null`, wenn er heute nicht mehr geht. */
export function bucheKredit(gameState: GameState, f: KreditFrage): GameState | null {
  if (!rechneKredit(gameState, f).ok) return null;
  const ergebnis = bucheOderPruefe(gameState, f, true);
  return ergebnis.ok ? ergebnis.gameState : null;
}

/** Warum der KI-Klub das Geld nicht nimmt; `null` = er nimmt es. */
export function kiNimmtNicht(gameState: GameState, ki: string, betrag: number, laufzeit: number, zins: number): string | null {
  const bedarf = kiBedarf(gameState, ki);
  if (bedarf <= 0) return "Sie brauchen gerade kein Geld.";
  if (betrag > bedarf) return `Mehr als ${geldText(bedarf)} wollen sie sich nicht leihen.`;
  // Nicht länger als nötig: sonst zahlt die KI über viele Saisons Zinsen, die sie nicht müsste.
  const hoechstens = Math.max(K.anrufLaufzeit, laufzeitFuer(gameState, ki, betrag));
  if (laufzeit > hoechstens) return `Länger als ${hoechstens} Saisons wollen sie sich nicht binden.`;
  const bank = originateLoan(gameState, { borrowerTeamId: ki, lenderType: "bank", principal: betrag, termSeasons: laufzeit }, { execute: false });
  if (bank.terms && zins > bank.terms.interestRatePerSeason + 1e-9) return "Bei der Bank bekommen sie es billiger.";
  return null;
}

/** Was der Manager eines KI-Gebers an diesem Kredit stört (Charakter); `null` = er macht es. */
export function charakterNein(gameState: GameState, geber: string, nehmer: string, betrag: number, laufzeit: number, zugaben: GespraechPosten[]): { stufe: "fehlt" | "keine_chance"; grund: string } | null {
  // Wer seinen großen Gefallen einlöst (Regel `klubPaket`), bekommt den Kredit ohne Charakterfrage.
  if (zugaben.some((p) => p.art === "einloesen")) return null;
  const charakter = managerCharakterFuer(gameState, geber);
  const max = kreditMax(gameState, geber, nehmer);
  if (charakter === "hitzkopf" && stimmungGegen(gameState, geber, nehmer) <= K.hitzkopfNeinAb) return { stufe: "keine_chance", grund: "Von mir gibt es bei dieser Stimmung kein Geld." };
  if (charakter === "ruhig") {
    const grenze = Math.max(1, Math.floor(max * K.ruhig.anteilMax));
    if (betrag > grenze) return { stufe: "fehlt", grund: `So viel verleihe ich nicht auf einmal, höchstens ${geldText(grenze)}.` };
    if (laufzeit > K.ruhig.laufzeitMax) return { stufe: "fehlt", grund: `Länger als ${K.ruhig.laufzeitMax} Saisons verleihe ich nichts.` };
  }
  if (charakter === "taktiker" && betrag > max * K.taktikerZugabeAbAnteil && !zugaben.some(istZugabe)) return { stufe: "fehlt", grund: "Bei dieser Summe will ich ein Vorkaufsrecht oder einen Gefallen." };
  return null;
}

/** Eine Zugabe, die der Klub von diesem Menschen gern nähme; `null`, wenn gerade keine geht. */
function wunschZugabe(gameState: GameState, ki: string, mensch: string, zuerstGefallen: boolean): GespraechPosten | null {
  const recht = gameState.rosters.find(
    (r) => r.teamId === mensch && interesseStufe(gameState, ki, r.playerId) >= 2 && !laufendeAbmachungen(gameState, mensch, ki).some((a) => a.art === "vorkaufsrecht" && a.playerId === r.playerId),
  );
  const vorkauf: GespraechPosten | null = recht ? { art: "vorkaufsrecht", playerId: recht.playerId } : null;
  const gefallen: GespraechPosten | null = offeneGefallen(gameState, mensch, ki).schuldig.length < 2 ? { art: "gefallen", groesse: zuerstGefallen ? "gross" : "klein" } : null;
  return zuerstGefallen ? (gefallen ?? vorkauf) : (vorkauf ?? gefallen);
}

export type KreditAnrufEntwurf = { vonTeamId: string; gebe: GespraechPosten[]; bekomme: GespraechPosten[]; satz: string };

/** Ein Klub bietet einen Kredit an, bevor die Kasse ins Minus läuft. Höchstens ein solcher Anruf je Saison. */
export function kreditAnrufEntwurf(gameState: GameState, mensch: string, anrufe: KlubAnruf[], saison: number): KreditAnrufEntwurf | null {
  if (anrufe.some((a) => a.anTeamId === mensch && a.seasonNr === saison && a.bekomme.some((p) => p.art === "kredit"))) return null;
  const kasse = gameState.teams.find((t) => t.teamId === mensch)?.cash ?? 0;
  const fehlt = Math.max(-kasse, -kassenPrognose(gameState, mensch).tief);
  if (!(fehlt > 0.5)) return null;
  const betrag = ganzeMillionen(saisonKreditBetragFuer(fehlt));
  const angebote = buildLoanOffers(gameState, mensch, betrag, K.anrufLaufzeit)
    .filter((o) => o.lenderType === "team" && o.lenderTeamId != null && o.maxAmount >= betrag && gameState.teams.some((t) => t.teamId === o.lenderTeamId) && istKiTeam(gameState, o.lenderTeamId))
    // Der Geldverleiher ruft zuerst an, sonst der billigste.
    .sort((a, b) => Number(istGeldverleiher(gameState, b.lenderTeamId!)) - Number(istGeldverleiher(gameState, a.lenderTeamId!)) || a.interestRatePerSeason - b.interestRatePerSeason);
  for (const o of angebote) {
    const geber = o.lenderTeamId!;
    let zugaben: GespraechPosten[] = [];
    let nein = charakterNein(gameState, geber, mensch, betrag, K.anrufLaufzeit, zugaben);
    if (nein && managerCharakterFuer(gameState, geber) === "taktiker") {
      const zugabe = wunschZugabe(gameState, geber, mensch, false);
      if (zugabe) zugaben = [zugabe];
      nein = charakterNein(gameState, geber, mensch, betrag, K.anrufLaufzeit, zugaben);
    }
    if (nein) continue;
    const r = rechneKredit(gameState, { geber, nehmer: mensch, betrag, laufzeit: K.anrufLaufzeit, zugaben });
    if (!r.ok) continue;
    return {
      vonTeamId: geber,
      gebe: zugaben,
      bekomme: [{ art: "kredit", betrag, laufzeit: K.anrufLaufzeit, zins: r.rechnung.zins }],
      satz: `Eure Kasse sieht eng aus. Ich leihe euch ${geldText(betrag)}, bevor es teuer wird.`,
    };
  }
  return null;
}

/** Kann dieser Kredit (noch) gestundet werden? Nur Raten-Kredite von einem Klub, höchstens einmal. */
export function stundungMoeglich(gameState: GameState, loanId: string, geber: string, nehmer: string): boolean {
  return (gameState.seasonState.loans ?? []).some(
    (l) => l.loanId === loanId && l.status === "active" && l.lenderTeamId === geber && l.borrowerTeamId === nehmer && l.stundung == null && (l.ratenOffen ?? 0) > 0,
  );
}

export function sageStundungZu(gameState: GameState, loanId: string): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, loans: (gameState.seasonState.loans ?? []).map((l) => (l.loanId === loanId ? { ...l, stundung: "zugesagt" as const } : l)) } };
}

/** Wer die nächste Rate nicht zahlen kann, bekommt statt der Strafe einen Anruf: eine Runde später gegen eine Zugabe. Einmal je Kredit. */
export function stundungAnrufEntwurf(gameState: GameState, mensch: string, anrufe: KlubAnruf[]): KreditAnrufEntwurf | null {
  const offen = (gameState.seasonState.loans ?? []).filter(
    (l) => l.borrowerTeamId === mensch && l.lenderTeamId != null && stundungMoeglich(gameState, l.loanId, l.lenderTeamId, mensch) && (l.ratenOffen ?? 0) > 1 && gameState.teams.some((t) => t.teamId === l.lenderTeamId) && istKiTeam(gameState, l.lenderTeamId!) && !anrufe.some((a) => a.bekomme.some((p) => p.art === "stundung" && p.loanId === l.loanId)),
  );
  if (!offen.length) return null;
  const naechster = kassenPrognose(gameState, mensch).naechster;
  if (naechster == null || naechster >= -0.049) return null;
  for (const loan of offen) {
    const geber = loan.lenderTeamId!;
    if (stimmungGegen(gameState, geber, mensch) <= -4) continue;
    const zugabe = wunschZugabe(gameState, geber, mensch, managerCharakterFuer(gameState, geber) !== "taktiker");
    if (!zugabe) continue;
    return { vonTeamId: geber, gebe: [zugabe], bekomme: [{ art: "stundung", loanId: loan.loanId }], satz: "Die nächste Rate wird bei euch knapp. Ich warte eine Runde, wenn du mir entgegenkommst." };
  }
  return null;
}
