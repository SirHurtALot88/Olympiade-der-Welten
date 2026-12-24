/**
 * BUDGET-HEBEL (13.12.): die Zeilen der vier Hebel-Spalten im Budget-Gespraech. Jede Zeile ist eine Stufe mit dem, was sie an den Toepfen
 * aendert (aus `standFuerWahl`, derselben Rechnung wie die Buchung), ihren Punkten (Zusage gruen, Bitte orange) und der Vertrauensfolge.
 * Gezeigt = gebucht: Anzeige und Buchung lesen `punkteAmbition` / `punkteRuecklage` / `punkteGehaltsrahmen` / `punkteInvestition`.
 */
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";
import type { GameState } from "@/lib/data/olyDataTypes";
import { anzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import {
  AMBITION_FOLGE,
  AMBITION_NAME,
  AMBITION_PLAETZE,
  AMBITION_SCHRITTE,
  quoteFuerSchritt,
  GEHALTSRAHMEN_FOLGE_VERFEHLT,
  GEHALTSRAHMEN_STUFEN,
  INVESTITION_FOLGE,
  INVESTITION_NAME,
  INVESTITION_STUFEN,
  RUECKLAGE_SOFORT,
  RUECKLAGE_STUFEN,
  type AmbitionSchritt,
  type GehaltsrahmenStufe,
  type InvestitionStufe,
} from "@/lib/finance/budget-hebel-tabellen";
import {
  normalisiereHebelWahl,
  punkteAmbition,
  ohneWahl,
  zielRangFuerHoeher,
  punkteGehaltsrahmen,
  punkteInvestition,
  punkteRuecklage,
  standFuerWahl,
  vorstandZielRang,
  type BudgetRuecklage,
  type BudgetWahl,
} from "@/lib/finance/vorstand-budget-gespraech";
import { gespraechCharakter } from "@/lib/finance/vorstand-gespraech";
import { ruecklageImStartdraftFest } from "@/lib/finance/draft-ruecklage";
import { vorstandZielZusageAktivFuer } from "@/lib/resolve/vorstand-ziel-zusage";

export type HebelZeile = {
  /** Eindeutiger Schluessel der Stufe innerhalb des Hebels. */
  schluessel: string;
  name: string;
  /** Eine Zeile Erklaerung (Betrag, Quote, Ziel). */
  text: string;
  /** Die grosse Zahl rechts (Quote oder C), fertig formatiert in `grossEinheit`. */
  gross: number;
  grossEinheit: "%" | "C";
  /** Zusage-Punkte (gruen, +) und Bitte-Punkte (orange, −); beide 0 = neutral. */
  zusage: number;
  bitte: number;
  /** Kleingedrucktes: Vertrauensfolge. */
  folge: string;
  gewaehlt: boolean;
  /** Der Vorschlag des Vorstands (heller Strich links). */
  vorschlag: boolean;
  /** Warum die Stufe nicht geht (null = geht). */
  gesperrt: string | null;
};

export type HebelSpalten = {
  ambition: HebelZeile[];
  ruecklage: HebelZeile[];
  gehaltsrahmen: HebelZeile[];
  investition: HebelZeile[];
};

const f2 = (v: number) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2).replace(".", ",");
const prozent = (q: number) => `${Math.round(q * 100)} %`;

export function baueHebelSpalten(gameState: GameState, teamId: string, wahl: BudgetWahl, q0: number, alles: boolean): HebelSpalten {
  const saison = Number(/(\d+)\s*$/.exec(gameState.season.id)?.[1] ?? 1);
  const { charakter } = gespraechCharakter(gameState, teamId);
  const zielRang = vorstandZielRang(gameState, teamId);
  const w = normalisiereHebelWahl(wahl);
  // Nur Anzeige: im Startdraft zeigen die Stufen dieselben Toepfe wie die Kacheln (ohne den Sperrwert, s. draft-kassen-anzeige).
  const mit = (p: Partial<BudgetWahl>) => {
    const stand = standFuerWahl(gameState, teamId, { ...wahl, ...p });
    return stand && anzeigeBudgetStand(gameState, stand);
  };
  const sperrAlles = alles ? "Ersetzt durch den Sonderantrag" : null;

  const ohneGeld = vorstandZielZusageAktivFuer(gameState);
  const hoeherAb = zielRangFuerHoeher(ohneWahl(gameState, teamId), teamId, zielRang);
  const ambition: HebelZeile[] = AMBITION_SCHRITTE.map((schritt) => {
    const p = punkteAmbition(schritt, charakter, q0, saison, schritt > 0 ? hoeherAb : zielRang, ohneGeld);
    const plaetze = AMBITION_PLAETZE[schritt];
    const ziel = zielRang != null ? ` (Rang ${Math.max(1, zielRang - plaetze)})` : "";
    // Weniger Geldstufen als Zielschritte (Regel VORSTAND_ZIEL_ZUSAGE): die Zeile sagt, was es nicht gibt.
    const geld = p != null && schritt > 0 && p.geldStufen < schritt ? (p.geldStufen === 0 ? " · kein Geld extra" : ` · Geld nur bis ${prozent(p.quote)}`) : "";
    const text =
      schritt === 0 ? "sein Vorschlag" : plaetze > 0 ? `Ziel ${plaetze} ${plaetze === 1 ? "Platz" : "Plätze"} besser${ziel}${geld}` : `Ziel ${-plaetze} Plätze tiefer${ziel}`;
    const f = AMBITION_FOLGE[schritt];
    return {
      schluessel: String(schritt),
      name: AMBITION_NAME[schritt],
      text,
      gross: Math.round((p?.quote ?? 0) * 100),
      grossEinheit: "%" as const,
      zusage: p?.zusage ?? 0,
      bitte: p?.bitte ?? 0,
      folge: schritt === 0 ? "zählt nach Endplatz" : vorstandEinZielAktivFuer(gameState) ? "ersetzt sein Ziel" : `dazu erreicht ${f2(f.ok)} · verfehlt ${f2(f.nein)}`,
      gewaehlt: !alles && w.schritt === schritt,
      vorschlag: schritt === 0,
      gesperrt:
        sperrAlles ??
        (p == null ? (schritt > 0 ? (ohneGeld ? (zielRang === 1 ? "er erwartet schon Rang 1" : zielRang == null ? "es gibt kein Rang-Ziel" : "höher als Rang 1 geht nicht") : saison <= 2 && (quoteFuerSchritt(q0, schritt, 3) ?? 0) > 1 ? "ab Saison 3: Vorgriff auf die Rücklage erst, wenn sie voll ist" : "über 110 % geht es nicht") : saison <= 1 ? "in Saison 1 nicht unter 80 %" : "nicht unter 70 %") : null),
    };
  });
  // Die Quote einer gesperrten Stufe ist 0: dann zeigt die Zeile den Gedankenstrich im UI, nicht „0 %“.

  const ruecklageText: Record<BudgetRuecklage, string> = {
    eisern: "Rücklage plus ein Viertel",
    vorsichtig: "volle Rücklage",
    normal: "Regel des Vorstands",
    locker: "ein Viertel anzapfen",
    mutig: "die Hälfte anzapfen",
  };
  // Im Startdraft aendert die Stufe nichts: ganze Spalte fest auf „Normal“, nur dort steht eine Zahl, keine Punkte.
  const ruecklageFest = ruecklageImStartdraftFest(gameState);
  const ruecklage: HebelZeile[] = RUECKLAGE_STUFEN.map((stufe) => {
    const nurNormal = ruecklageFest && stufe !== "normal";
    const stand = alles || nurNormal ? null : mit({ ruecklage: stufe });
    const pk = ruecklageFest ? 0 : punkteRuecklage(stufe, charakter);
    return {
      schluessel: stufe,
      name: { eisern: "Eisern", vorsichtig: "Vorsichtig", normal: "Normal", locker: "Locker", mutig: "Mutig" }[stufe],
      text: ruecklageText[stufe],
      gross: stand?.investition.gesamt ?? 0,
      grossEinheit: "C" as const,
      zusage: pk > 0 ? pk : 0,
      bitte: pk < 0 ? -pk : 0,
      folge: RUECKLAGE_SOFORT[stufe] === 0 ? "ohne Folge" : `Vertrauen ${f2(RUECKLAGE_SOFORT[stufe])} sofort`,
      gewaehlt: !alles && (ruecklageFest ? stufe === "normal" : w.ruecklage === stufe),
      vorschlag: stufe === "normal",
      gesperrt: sperrAlles ?? (ruecklageFest ? (stufe === "normal" ? "im Startdraft fest" : "erst nach dem Draft") : null),
    };
  });

  const rahmenText: Record<GehaltsrahmenStufe, [string, string, string]> = {
    stars: ["Stars holen", "Gehaltstopf +10 %", `Ziel verfehlt: zusätzlich ${f2(GEHALTSRAHMEN_FOLGE_VERFEHLT.stars)}`],
    grosszuegig: ["Großzügig", "Gehaltstopf +5 %", `Ziel verfehlt: zusätzlich ${f2(GEHALTSRAHMEN_FOLGE_VERFEHLT.grosszuegig)}`],
    vorschlag: ["Vorschlag", "Rahmen des Vorstands", "ohne Folge"],
    diszipliniert: ["Diszipliniert", "Topf wächst nicht mit", "Schieber nur Richtung Transfer"],
    sparkurs: ["Sparkurs", "Gehaltstopf −10 %", "Schieber nur Richtung Transfer"],
  };
  const gehaltsrahmen: HebelZeile[] = GEHALTSRAHMEN_STUFEN.map((stufe: GehaltsrahmenStufe) => {
    const stand = mit({ gehaltsrahmen: stufe });
    const pk = punkteGehaltsrahmen(stufe, charakter);
    const ums = w.umschichtung > 1e-9 && (stufe === "diszipliniert" || stufe === "sparkurs");
    return {
      schluessel: stufe,
      name: rahmenText[stufe][0],
      text: rahmenText[stufe][1],
      gross: stand?.gehalt.gesamt ?? 0,
      grossEinheit: "C" as const,
      zusage: pk > 0 ? pk : 0,
      bitte: pk < 0 ? -pk : 0,
      folge: rahmenText[stufe][2],
      gewaehlt: w.gehaltsrahmen === stufe,
      vorschlag: stufe === "vorschlag",
      gesperrt: ums ? "erst den Schieber auf Transfer stellen" : null,
    };
  });

  const investition: HebelZeile[] = INVESTITION_STUFEN.map((stufe: InvestitionStufe) => {
    const stand = stufe === 0 ? null : mit({ investition: stufe });
    const pk = punkteInvestition(stufe, charakter);
    return {
      schluessel: String(stufe),
      name: INVESTITION_NAME[stufe],
      text: stufe === 0 ? "nichts gebunden" : `${Math.round((stand?.hebel?.anteil ?? stufe) * 100)} % fest für Ausbau`,
      gross: stufe === 0 ? 0 : stand?.hebel?.gebunden ?? 0,
      grossEinheit: "C" as const,
      zusage: pk,
      bitte: 0,
      folge: stufe === 0 ? "ohne Folge" : `gehalten ${f2(INVESTITION_FOLGE[stufe])} · nicht ${f2(-INVESTITION_FOLGE[stufe])}`,
      gewaehlt: w.investition === stufe,
      vorschlag: stufe === 0,
      gesperrt: null,
    };
  });

  return { ambition, ruecklage, gehaltsrahmen, investition };
}
