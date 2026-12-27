/**
 * VERHANDLUNGSTISCH (24.12., Scheibe 1; Regeltext `docs/regeln/verhandlungstisch.md`): die Punkte, die auf den Tisch kommen können.
 * Hier stehen nur die Zahlen und wann ein Punkt ausgegraut ist. Gerechnet wird in `verhandlungstisch.ts`.
 * „gib“ = das bietet der Manager (bringt Gewicht), „nimm“ = das bietet der Vorstand (kostet Gewicht).
 */
import { getTeamObjectives } from "@/lib/board/team-season-objectives-service";
import { startZielFuer } from "@/lib/board/start-ziele-stand";
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";
import { ligaGroesseVon } from "@/lib/finance/vereinbartes-ziel";
import { lieblingFuerSaison, verlaengertDieseSaison } from "@/lib/board/vorstand-ziele-erweitert";
import type { GameState, VorstandBudgetZustand } from "@/lib/data/olyDataTypes";
import { RUECKLAGE_ANZAPF_ANTEIL, quoteFuerSchritt } from "@/lib/finance/budget-hebel-tabellen";
import { vorOderImStartdraft } from "@/lib/finance/draft-ruecklage";
import { berechneVorstandBudgetStand, investitionAnteilWirksam, S1_QUOTE_UNTERGRENZE } from "@/lib/finance/vorstand-budgetfreigabe";
import { lesVorstandZustand } from "@/lib/finance/vorstand-budgetfreigabe";
import { imFenster, type GespraechCharakter } from "@/lib/finance/vorstand-gespraech";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { getPrimaryTeamRivalry } from "@/lib/rivalries/team-rivalries";

export type TischPunktId =
  | "rivale" | "star" | "blamage" | "kasse" | "gehalt" | "voll" | "bau" | "haus" | "liebling" | "moral" | "vertrauen"
  | "ruecklage" | "freigabe" | "tief" | "tausch" | "verkauf";

/** Wahl auf dem Tisch: je Punkt die gewählte Stufe (Index). Mehr schickt der Bildschirm dem Server nicht. */
export type TischWahl = Partial<Record<TischPunktId, number>>;

export type TischSeite = "gib" | "nimm";
export type TischGruppe = "Erfolg" | "Geld" | "Bauen" | "Kader" | "Vertrauen" | "Freiheit";

export type TischStufe = {
  /** Kurzer Text am Regler („Top 20“, „10 C“). */
  text: string;
  /** Gewicht beim Vorstand: „gib“ bringt es, „nimm“ kostet es. */
  gewicht: number;
  /** Zeile unter dem Titel auf dem Tisch. */
  folge: string;
  /** Halbsatz für seine Antwort („Geben Sie mir …“ / „Dafür bekommen Sie …“). */
  kurz: string;
  /** Vertrauen am Saisonende: geschafft / verfehlt; `sofort` wirkt ohne Bedingung. */
  ok?: number;
  nein?: number;
  sofort?: number;
  /** Zusatzdaten für die Buchung (Zielwert, Gebäude, Anteil, Plätze). */
  wert?: number;
  id?: string;
};

export type TischPunkt<Id extends string = TischPunktId> = {
  id: Id;
  seite: TischSeite;
  gruppe: TischGruppe;
  titel: string;
  hinweis: string;
  stufen: TischStufe[];
  /** Grund, warum der Punkt nicht geht (grau, zählt auch über den Server nicht). */
  zu: string | null;
  /** Zusatzversprechen nutzen sich ab: zwei stärkste voll, dann halb, ab dem fünften ein Viertel. */
  abnutzung: boolean;
  /** Diese Punkte dürfen nicht gleichzeitig liegen. */
  schliesstAus: Id[];
  /** Viele Stufen (Beträge): ein Schieber statt der zwei Knöpfe. */
  regler?: "schieber";
};

type NachTyp<T> = Record<GespraechCharakter, T>;
const typ = <T,>(antreiber: T, kaufmann: T, kassenwart: T): NachTyp<T> => ({ antreiber, kaufmann, kassenwart });

/** Gewichte je Vorstandstyp (Antreiber, Kaufmann, Kassenwart). Kaufmann-Werte ohne Vorgabe sind die Mitte. */
export const TISCH_GEWICHT = {
  rivale: typ(5, 4, 2),
  star: typ([5, 8], [3.5, 5.5], [2, 3]),
  blamage: typ([3, 5], [2, 3.5], [1, 2]),
  kasse: typ([1, 2, 3], [1.5, 3, 4.5], [2, 4, 6]),
  kasseBetrag: typ([10, 20, 30], [15, 25, 35], [20, 30, 40]),
  gehalt: typ([2, 4], [4, 7], [6, 10]),
  voll: typ(2, 5, 8),
  bau: typ([1, 2, 3], [3, 5, 7], [4, 7, 10]),
  haus: typ([5, 3, 3], [3.5, 2.5, 3], [2, 2, 3]),
  liebling: typ(3, 4, 5),
  moral: typ([3, 5], [2, 3.5], [1, 2]),
  vertrauen: typ([3, 6], [3, 6], [3, 6]),
  ruecklage: typ(4, 5, 8),
  freigabe: typ(14, 14, 14),
  tief: typ([16, 24], [10, 15], [6, 9]),
  tausch: typ([13, 18, 6], [11, 13.5, 5], [9, 9, 4]),
  verkauf: typ(11.7, 9, 6.3),
} as const;

const C = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1).replace(".", ",")} C`;

export const GEBAEUDE_WAHL = [
  { id: "training_center", text: "Training", kurz: "ein Trainingszentrum" },
  { id: "scouting_office", text: "Scouting", kurz: "ein Scouting-Büro" },
  { id: "fan_shop", text: "Fanshop", kurz: "einen Fanshop" },
] as const;
export const GEBAEUDE_MAX_STUFE = 5;

export const BEREICH_WORT: Record<"pow" | "spe" | "men" | "soc", string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };

/** Rang-Plätze, um die „leichter“ bzw. „schwerer“ das Bereichsziel verschiebt. */
export const BEREICH_SCHRITT = 3;

/** Der Rang-Spielraum der Liga (20er-Liga; nur als Obergrenze für leichtere Ziele). */

export type TischAngebot = {
  charakter: GespraechCharakter;
  gib: TischPunkt[];
  nimm: TischPunkt[];
};

export function tischAngebot(gameState: GameState, teamId: string, charakter: GespraechCharakter, zielRang: number | null, q0: number): TischAngebot {
  const draft = vorOderImStartdraft(gameState);
  const saison = Number(/(\d+)\s*$/.exec(gameState.season?.id ?? "")?.[1] ?? 1);
  // Ziele, die der Vorstand schon stellt (ohne die vom Tisch selbst): kein zweiter Lohn für dasselbe.
  const vorhandene = new Set(getTeamObjectives(gameState, teamId).filter((o) => !o.objectiveId.startsWith("vorstand-tisch-")).map((o) => o.objectiveId));
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const roster = gameState.rosters.filter((r) => r.teamId === teamId).length;
  const liebling = roster > 0 ? lieblingFuerSaison(gameState, teamId) : null;
  const lieblingName = liebling?.playerName ?? "Liebling";
  const gespraech = lesVorstandGespraech(gameState, teamId);
  const start = startZielFuer(gameState, teamId);
  const g = TISCH_GEWICHT;
  const punkt = (p: Omit<TischPunkt, "zu" | "abnutzung" | "schliesstAus"> & Partial<Pick<TischPunkt, "zu" | "abnutzung" | "schliesstAus">>): TischPunkt => ({
    zu: null,
    abnutzung: false,
    schliesstAus: [],
    ...p,
  });

  /* ---------------------------------------------------------------- gib */
  const rivalry = getPrimaryTeamRivalry(gameState, teamId);
  const rivalId = rivalry ? (rivalry.teamAId === teamId ? rivalry.teamBId : rivalry.teamAId) : null;
  const rival = rivalId ? gameState.teams.find((t) => t.teamId === rivalId) ?? null : null;
  const achse = rivalry?.theme === "power" ? "Power" : rivalry?.theme === "speed" ? "Speed" : rivalry?.theme === "mental" ? "Mental" : rivalry?.theme === "social" ? "Social" : null;
  const rivaleP = punkt({
    id: "rivale",
    seite: "gib",
    gruppe: "Erfolg",
    titel: rival ? `${rival.name} schlagen` : "Rivalen schlagen",
    hinweis: "dein Rivale",
    stufen: [
      {
        text: "",
        gewicht: g.rivale[charakter],
        folge: achse ? `in ${achse} vor deinem Rivalen landen` : "vor deinem Rivalen landen",
        kurz: rival ? `${rival.name} geschlagen` : "den Rivalen geschlagen",
        ok: achse ? 0.55 : 0.5,
        nein: -0.2,
      },
    ],
    abnutzung: true,
    zu: !rivalry || !rival ? "Du hast keinen Rivalen." : vorhandene.has("pool-rivale") || [...vorhandene].some((id) => id.startsWith(`rivalry-${rivalId}-`)) ? "Steht schon in deinen Saisonzielen." : null,
  });

  const starStufen: TischStufe[] = [
    { text: "Top 50", gewicht: g.star[charakter][0]!, folge: "ein Spieler deines Kaders", kurz: "einen Top-50-Spieler", ok: 0.35, nein: -0.2, wert: 50 },
    { text: "Top 20", gewicht: g.star[charakter][1]!, folge: "ein Spieler deines Kaders", kurz: "einen Top-20-Spieler", ok: 0.45, nein: -0.3, wert: 20 },
  ];
  const starP = punkt({
    id: "star",
    seite: "gib",
    gruppe: "Erfolg",
    titel: "Einen Star stellen",
    hinweis: "Top 50 oder Top 20",
    stufen: starStufen,
    abnutzung: true,
    zu: vorhandene.has("player-top50-season") ? "Steht schon in deinen Saisonzielen." : null,
  });

  const blamageP = punkt({
    id: "blamage",
    seite: "gib",
    gruppe: "Erfolg",
    titel: "Keine Blamagen",
    hinweis: "gegen Schwächere",
    stufen: [
      { text: "höchstens 2", gewicht: g.blamage[charakter][0]!, folge: "Niederlagen gegen Schwächere", kurz: "keine Blamagen", ok: 0.3, nein: -0.2, wert: 2 },
      { text: "höchstens 1", gewicht: g.blamage[charakter][1]!, folge: "Niederlagen gegen Schwächere", kurz: "keine Blamagen", ok: 0.3, nein: -0.3, wert: 1 },
    ],
    abnutzung: true,
    zu: vorhandene.has("sport-upset-avoidance") ? "Steht schon in deinen Saisonzielen." : null,
  });

  const kasseP = punkt({
    id: "kasse",
    seite: "gib",
    gruppe: "Geld",
    titel: "Geld am Saisonende",
    hinweis: `${g.kasseBetrag[charakter][0]} bis ${g.kasseBetrag[charakter][2]} C`,
    stufen: g.kasseBetrag[charakter].map((b, i) => ({ text: `${b} C`, gewicht: g.kasse[charakter][i]!, folge: "mindestens in der Kasse", kurz: `${b} C in der Kasse`, ok: 0.25, nein: -0.2, wert: b })),
    abnutzung: true,
  });

  const gehaltP = punkt({
    id: "gehalt",
    seite: "gib",
    gruppe: "Geld",
    titel: "Beim Gehalt sparen",
    hinweis: draft ? "nach dem Draft" : "2 Stufen",
    stufen: [
      { text: "einfrieren", gewicht: g.gehalt[charakter][0]!, folge: "kein Transfergeld ins Gehalt schieben", kurz: "ein eingefrorenes Gehalt", nein: -0.3 },
      { text: "kürzen", gewicht: g.gehalt[charakter][1]!, folge: "weniger Gehaltstopf, nichts ins Gehalt schieben", kurz: "weniger Gehalt", nein: -0.3 },
    ],
    zu: draft ? "Im Draft zählt nur die Kasse." : lesVorstandZustand(gameState, teamId).umschichtung > 1e-9 ? "Du hast schon Transfergeld ins Gehalt geschoben." : null,
  });

  const vollP = punkt({
    id: "voll",
    seite: "gib",
    gruppe: "Geld",
    titel: "Rücklage aufstocken",
    hinweis: draft ? "nach dem Draft" : "bleibt mehr liegen",
    stufen: [{ text: "", gewicht: g.voll[charakter], folge: `mehr als die volle Rücklage bleibt liegen`, kurz: "eine größere Rücklage", sofort: 0.3 }],
    zu: draft ? "Sie bleibt im Draft ohnehin liegen." : null,
    schliesstAus: ["ruecklage"],
  });

  const topf = stand.investition.gesamt;
  // Gezeigt = gebunden: in Saison 1 bindet jede Zusage nur ein Drittel (`investitionAnteilWirksam`), sonst verspricht der Tisch das Dreifache.
  const bauBetrag = (a: number) => Math.round(topf * investitionAnteilWirksam(gameState, a) * 10) / 10;
  const bauP = punkt({
    id: "bau",
    seite: "gib",
    gruppe: "Bauen",
    titel: "Geld für Gebäude",
    hinweis: topf > 0.05 ? `bis ${C(bauBetrag(0.15))}` : "kein Geld da",
    stufen: ([0.05, 0.1, 0.15] as const).map((a, i) => ({
      text: C(bauBetrag(a)),
      gewicht: g.bau[charakter][i]!,
      folge: draft ? "fehlt dir im Draft" : "fehlt dir für Ablösen",
      kurz: `${C(bauBetrag(a))} für Gebäude`,
      ok: [0.1, 0.15, 0.2][i],
      nein: -[0.1, 0.15, 0.2][i]!,
      wert: a,
    })),
    zu: topf > 0.05 ? null : "Es gibt gerade kein Geld zu binden.",
  });

  const gebaeudeStufe = (id: string) => gameState.seasonState.teamFacilities?.[teamId]?.facilities?.[id as never]?.level ?? 0;
  const hausStufen: TischStufe[] = GEBAEUDE_WAHL.flatMap((b, i) => {
    const jetzt = gebaeudeStufe(b.id);
    if (jetzt >= GEBAEUDE_MAX_STUFE) return [];
    return [{ text: b.text, gewicht: g.haus[charakter][i]!, folge: `bis Saisonende Stufe ${jetzt + 1}`, kurz: b.kurz, ok: 0.2, nein: -0.2, id: b.id, wert: jetzt + 1 }];
  });
  const hausP = punkt({
    id: "haus",
    seite: "gib",
    gruppe: "Bauen",
    titel: "Ein Gebäude bauen",
    hinweis: "du wählst welches",
    stufen: hausStufen,
    abnutzung: true,
    zu: hausStufen.length ? null : "Alles ist schon ausgebaut.",
  });

  // Was das Office-Gespräch schon gebunden hat, bucht der Tisch kein zweites Mal: dann darf es hier auch nichts bringen.
  const schonGebunden = (art: "binden" | "vertrauen") => gespraech.zusagen.some((z) => z.art === art);
  const lieblingZu = draft && roster === 0 ? "Du hast noch keinen Kader." : !liebling ? "Du hast keinen Lieblingsspieler." : null;
  const lieblingP = punkt({
    id: "liebling",
    seite: "gib",
    gruppe: "Kader",
    titel: liebling ? `${lieblingName} verlängern` : "Liebling verlängern",
    hinweis: draft ? "nach dem Draft" : "sein Liebling",
    stufen: [{ text: "", gewicht: g.liebling[charakter], folge: "neuer Vertrag bis Saisonende", kurz: `den Vertrag mit ${lieblingName}`, ok: 0.3, nein: -0.5, id: liebling?.playerId }],
    zu: draft ? "Du hast noch keinen Kader." : lieblingZu ?? (schonGebunden("binden") ? "Schon im Gespräch zugesagt." : verlaengertDieseSaison(gameState, teamId, liebling!.playerId) ? "Schon verlängert." : null),
    schliesstAus: ["verkauf"],
  });

  const moralP = punkt({
    id: "moral",
    seite: "gib",
    gruppe: "Kader",
    titel: "Gute Stimmung halten",
    hinweis: "Moral ab 60",
    stufen: [
      { text: "Moral ab 60", gewicht: g.moral[charakter][0]!, folge: "im Schnitt am Saisonende", kurz: "gute Stimmung in der Kabine", ok: 0.3, nein: -0.2, wert: 60 },
      { text: "Moral ab 70", gewicht: g.moral[charakter][1]!, folge: "im Schnitt am Saisonende", kurz: "gute Stimmung in der Kabine", ok: 0.4, nein: -0.3, wert: 70 },
    ],
    abnutzung: true,
    zu: vorhandene.has("morale-team-average") ? "Steht schon in deinen Saisonzielen." : null,
  });

  const vertrauenWert = stand.vertrauen;
  const vertrauenP = punkt({
    id: "vertrauen",
    seite: "gib",
    gruppe: "Vertrauen",
    titel: "Vertrauen einsetzen",
    hinweis: "sofort weg",
    stufen: ([0.25, 0.5] as const).map((v, i) => ({
      text: v.toFixed(2).replace(".", ","),
      gewicht: g.vertrauen[charakter][i]!,
      folge: vertrauenWert != null ? `von deinen ${vertrauenWert.toFixed(1).replace(".", ",")}, sofort weg` : "sofort weg",
      kurz: i === 0 ? "etwas Vertrauen" : "viel Vertrauen",
      sofort: -v,
    })),
    zu: schonGebunden("vertrauen") ? "Schon im Gespräch eingesetzt." : null,
  });

  /* ---------------------------------------------------------------- nimm */
  const ruecklageZiel = stand.herleitung.ruecklageZiel;
  const ruecklageZu = draft
    ? "Im Draft liegt sie fest."
    : !stand.gedeckelt
      ? "Die Rücklage gibt es erst ab Saison 2."
      : !imFenster(gameState)
        ? "Nur im Transferfenster."
        : ruecklageZiel <= 0.05
          ? "Es gibt keine Rücklage."
          : null;
  const ruecklageP = punkt({
    id: "ruecklage",
    seite: "nimm",
    gruppe: "Geld",
    titel: "Rücklage anzapfen",
    hinweis: ruecklageZu ? "nach dem Draft" : `bis ${C(ruecklageZiel * 0.5)}`,
    stufen: (["locker", "mutig"] as const).map((r, i) => {
      const betrag = ruecklageZiel * RUECKLAGE_ANZAPF_ANTEIL[r];
      return { text: C(betrag), gewicht: g.ruecklage[charakter] * (i + 1), folge: "sofort im Transfertopf", kurz: `${C(betrag)} aus der Rücklage`, sofort: -0.25 * (i + 1), id: r };
    }),
    zu: ruecklageZu,
    schliesstAus: ["voll"],
  });

  const freigabeQuote = quoteFuerSchritt(q0, 1, saison, S1_QUOTE_UNTERGRENZE);
  const freigabeZu = draft ? "Vor dem Draft gibt er schon 100 % frei." : freigabeQuote == null ? "Mehr gibt er in dieser Saison nicht frei." : null;
  const freigabeP = punkt({
    id: "freigabe",
    seite: "nimm",
    gruppe: "Geld",
    titel: "Mehr Transfergeld",
    hinweis: freigabeZu ? "nach dem Draft" : `${Math.round(q0 * 100)} auf ${Math.round(freigabeQuote! * 100)} %`,
    stufen: [{ text: "", gewicht: g.freigabe[charakter], folge: freigabeQuote != null ? `${Math.round(freigabeQuote * 100)} statt ${Math.round(q0 * 100)} % Freigabe` : "mehr Freigabe", kurz: freigabeQuote != null ? `${Math.round(freigabeQuote * 100)} Prozent Freigabe` : "mehr Freigabe" }],
    zu: freigabeZu,
  });

  const einZiel = vorstandEinZielAktivFuer(gameState);
  const letzter = ligaGroesseVon(gameState, teamId);
  const tiefStufen: TischStufe[] = zielRang == null
    ? []
    : ([2, 3] as const).flatMap((plaetze, i) => {
        const rang = zielRang + plaetze;
        const basis = { text: `Rang ${rang}`, gewicht: g.tief[charakter][i]!, wert: plaetze };
        // EIN ZIEL: das leichtere Ziel ersetzt seines, ohne Zusatzwette. Ohne die Regel kommt es wie früher nur dazu.
        if (einZiel) return rang > letzter ? [] : [{ ...basis, folge: `ersetzt Rang ${zielRang}`, kurz: `Rang ${rang} statt Rang ${zielRang}` }];
        return rang > letzter ? [] : [{ ...basis, folge: `zusätzlich, Rang ${zielRang} gilt weiter`, kurz: `Rang ${rang} als Zusatzziel`, ok: i === 0 ? 0.3 : 0.2, nein: i === 0 ? -0.4 : -0.3 }];
      });
  const tiefP = punkt({
    id: "tief",
    seite: "nimm",
    gruppe: "Freiheit",
    titel: "Leichteres Saisonziel",
    hinweis: tiefStufen.length ? tiefStufen.map((s) => s.text).join(" oder ") : "kein Rang-Ziel",
    stufen: tiefStufen,
    zu: tiefStufen.length ? null : "Es gibt kein Rang-Ziel, das leichter ginge.",
  });

  const achsenName = start ? BEREICH_WORT[start.bereich] : null;
  const bereichRang = start?.bereichRang ?? null;
  const tauschStufen: TischStufe[] = !start || bereichRang == null
    ? []
    : [
        { text: "Stimmung", gewicht: g.tausch[charakter][0]!, folge: `Moral ab 60 statt ${achsenName} Top ${bereichRang}`, kurz: "ein Stimmungsziel", ok: 0.55, nein: -0.45, id: "stimmung" },
        // Unter den letzten Platz der Liga gibt es nichts.
        ...(bereichRang + BEREICH_SCHRITT <= ligaGroesseVon(gameState, teamId) ? [{ text: `Top ${bereichRang + BEREICH_SCHRITT}`, gewicht: g.tausch[charakter][1]!, folge: `${achsenName} Top ${bereichRang + BEREICH_SCHRITT} statt Top ${bereichRang}`, kurz: "ein leichteres Bereichsziel", ok: 0.55, nein: -0.45, id: "leichter", wert: bereichRang + BEREICH_SCHRITT }] : []),
        ...(bereichRang > 1 ? [{ text: `Top ${Math.max(1, bereichRang - BEREICH_SCHRITT)}`, gewicht: g.tausch[charakter][2]!, folge: `${achsenName} Top ${Math.max(1, bereichRang - BEREICH_SCHRITT)} statt Top ${bereichRang}`, kurz: "ein anderes Bereichsziel", ok: 0.55, nein: -0.45, id: "schwerer", wert: Math.max(1, bereichRang - BEREICH_SCHRITT) }] : []),
      ];
  const tauschP = punkt({
    id: "tausch",
    seite: "nimm",
    gruppe: "Freiheit",
    titel: achsenName ? `${achsenName}-Ziel tauschen` : "Bereichsziel tauschen",
    hinweis: tauschStufen.length ? `${tauschStufen.length} Angebote` : "kein Bereichsziel",
    stufen: tauschStufen,
    zu: tauschStufen.length ? null : "Es gibt kein Bereichsziel zum Tauschen.",
  });

  const verkaufP = punkt({
    id: "verkauf",
    seite: "nimm",
    gruppe: "Freiheit",
    titel: liebling ? `${lieblingName} verkaufen` : "Liebling verkaufen dürfen",
    hinweis: draft ? "nach dem Draft" : "sein Liebling",
    stufen: [{ text: "", gewicht: g.verkauf[charakter], folge: "ohne Vertrauensverlust", kurz: `dass Sie ${lieblingName} verkaufen dürfen` }],
    zu: draft ? "Du hast noch keinen Kader." : lieblingZu ?? (gespraech.lieblingFreigegeben && !tischHatFreigabe(gameState, teamId) ? "Der Verkauf ist schon freigegeben." : null),
    schliesstAus: ["liebling"],
  });

  return {
    charakter,
    gib: [rivaleP, starP, blamageP, kasseP, gehaltP, vollP, bauP, hausP, lieblingP, moralP, vertrauenP],
    nimm: [ruecklageP, freigabeP, tiefP, tauschP, verkaufP],
  };
}

/** Kommt die Freigabe des Lieblings-Verkaufs vom Tisch (dann darf sie neu verhandelt werden)? */
export function tischHatFreigabe(gameState: GameState, teamId: string): boolean {
  const z: VorstandBudgetZustand | undefined = gameState.seasonState.vorstandBudget?.[teamId];
  return Boolean(z && z.seasonId === gameState.season.id && z.tisch?.lieblingFreigegeben);
}
