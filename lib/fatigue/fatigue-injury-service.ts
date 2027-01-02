import { verweigertAmSpieltag } from "@/lib/leiden/leiden-verweigerung-stand";
import { schicksalAbgestellt, schicksalErholungFaktor } from "@/lib/schicksal/schicksal-kern";
import type {
  BelastungsPauseRecord,
  GameState,
  InjuryEventRecord,
  LineupDraft,
  Player,
  PlayerAvailabilityStateRecord,
  PlayerInjuryRiskRollRecord,
  PlayerInjuryStatus,
} from "@/lib/data/olyDataTypes";
import { findeMitIndex } from "@/lib/foundation/finde-mit-index";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { auslandsVerletzungAm } from "@/lib/schatten/schatten-verletzungen";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { applyRecoveryFacilityModifiers, getFacilityLevel, getRecoveryInjuryReductionPct, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import {
  appendPlayerInjuryHistory,
  injuryEventToPlayerHistoryRecord,
} from "@/lib/foundation/player-injury-history";
import {
  FATIGUE_INJURY_RISK_ANCHORS,
  getInjuryPerformanceMultiplier,
  getInjuryRiskBand,
  getInjuryRiskPercent,
  injuryRiskBands,
  type InjuryRiskBand,
  type VerletzungsQuote,
} from "@/lib/fatigue/fatigue-calibration";
import { verletzungsQuoteWirksam } from "@/lib/resolve/verletzungs-quote";
import { altersTrainingFaktorFuer, trainingsVerletzungsRisikoFuer, wuerfleTrainingsVerletzung } from "@/lib/verletzung/alters-training-risiko";
import {
  BELASTUNG_PAUSE_NACH_SPIELTAG,
  BELASTUNG_V2_AKTIVE_ERHOLUNG,
  berechneEinsatzLast,
  istBelastungsStufe,
  projiziereEinsatzErschoepfung,
  type BelastungsRegelVersion,
  type BelastungsStufe,
} from "@/lib/fatigue/belastung-regel";
import { belastungsRegelFuer } from "@/lib/fatigue/belastung-regel-stempel";
import {
  resolveSlotRolesForDiscipline,
  type MatchdayIntensityStage,
  type MatchdaySlotRoleDefinition,
} from "@/lib/lineups/matchday-slot-roles";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { slimInjuryEvent } from "@/lib/persistence/save-payload-slimming";
import { getSeasonDisciplineScheduleEntry, isDoubledBattleSeason } from "@/lib/season/season-discipline-schedule";
import { applyTrainingRecoveryImpact } from "@/lib/training/training-recovery-impact";
import { trainingsSchichtVorSpieltag } from "@/lib/training/trainings-schicht";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { getPlayerFatigueLoadMultiplier } from "@/lib/traits/cosmetic-trait-soft-effects";
import { kapitaensHaerteFaktor } from "@/lib/morale/kapitaens-binde";
import { sperreFuer } from "@/lib/resolve/schiri-karten";
import { verletzungsFolgenAktivFuer } from "@/lib/resolve/verletzungs-folgen";
import { rehaMinderungWirktFuer } from "@/lib/resolve/reha-verletzung";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { ARTEN } from "@/lib/verletzung/verletzungs-arten";
import { SCHWERE_NAME } from "@/lib/verletzung/verletzungs-tabelle";
import { halbiertAmSpieltag } from "@/lib/verletzung/verletzungs-anzeige";
import { restSpanne, spanneText, SPANNE_GENAU_BIS } from "@/lib/verletzung/verletzungs-spanne";
import { ausdauerDiagnose, ausdauerMoment, wuerfleEinsatzVerletzung, type EinsatzWurfErgebnis } from "@/lib/verletzung/verletzungs-wurf";
import { verletzungsMomentAktivFuer } from "@/lib/resolve/verletzungs-moment";
import { tdmFormatIdFuer } from "@/lib/resolve/tdm-format";
import { staffelGrossAktivFuer } from "@/lib/resolve/staffel-format";
import { hockeyModusFuer } from "@/lib/resolve/hockey-modus";
import { MOMENT_DISZIPLINEN, planFuerSpieler, planeVerletzungsMoment, type ArenaVerletzungsPlan, type ArenaVorfall, type VerletzungsMomentWurf } from "@/lib/verletzung/verletzungs-moment";
import { NACH_DEM_MOMENT } from "@/lib/verletzung/verletzungs-tabelle";
import { verletzungsKatalogFuer } from "@/lib/resolve/verletzungs-katalog";
import { istPlayoffSpieltagId, playoffSicht } from "@/lib/season/playoff-spielstand";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export const FATIGUE_INJURY_SOURCE = "fatigue_injury_risk_v1" as const;
export const FATIGUE_INJURY_REHEARSAL_SOURCE = "fatigue_injury_rehearsal_v1" as const;
// Fatigue-Kalibrierung (Balancing): Recovery/Last-Ratio eng genug, dass Fatigue ein GLATTER,
// universeller Constraint ist (auch für Rotierer, nicht nur Dauerspieler) und echte Kadertiefe
// belohnt — aber NICHT so hart, dass Verletzungen explodieren. Ratio ~1,67 (20/12): ein Ruhetag
// (Recovery) löscht ~1,7 Spieltage (Last) — enger als die alten 2,2 (24/11, wo ein Ruhetag zwei
// Spieltage tilgte und Fatigue für Rotierer wirkungslos war), aber load 15 hatte überschossen
// (Verletzungen ~verdoppelt, 22/32 Teams rot). `BASE_MATCHDAY_RECOVERY = 20` ist die Basis, für die
// die REHA-Recovery-Leiter designt war (L5 = 20 + 12 = 32 absolut, siehe RECOVERY_FLAT_BONUS_BY_LEVEL).
//
// Owner-Entscheidung (2026-07): push bleibt bei 1.4 (siehe INTENSITY_FATIGUE_MULT unten) -- statt
// push zurueckzudrehen, senkt der Owner den GENERELLEN Verbrauch, um die Saison-Verletzungszahl auf
// ~200 (Ziel-Korridor) zu bringen. Sweep bei Push=1.4: Load 12 ergab 268/297 (Mittel ~283, klar
// drueber); Load 10 ergab 234/184 (Mittel 209, im Korridor) -- siehe PR fuer den vollen Sweep und
// die Multi-Season-Gegenprobe. ENV-tunable (OLY_FATIGUE_MATCHDAY_LOAD) fuer weiteres Tuning ohne
// Code-Aenderung.
function envNumber(name: string, fallback: number) {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * LAST JE EINSATZ — 2026-08 von 10 auf 16 angehoben (Owner-Entscheidung).
 *
 * GEMELDET VON CHRIS: „ich habe das gefühl es ist zu einfach auch mit 9 spielern verletzungen zu
 * vermeiden! sonst muss ein einsatz auf allen 3 stufen etwas mehr kosten." — und nach dem
 * Simulations-Sweep unten: „erhöhe mal um 30% auf allen Stufen … ich meine von 10 auf 13 usw" —
 * und final: „mach fatigue last auf 16 im standard, weil man kann ja die gebäude zur erholung noch
 * pimpen".
 *
 * Angehoben wird die BASIS; alle drei Intensitätsstufen skalieren automatisch mit (siehe
 * `INTENSITY_FATIGUE_MULT`): schonen 7,5 → 12, normal 10 → 16, pushen 14 → 22,4. Das Verhältnis
 * zwischen den Stufen bleibt exakt erhalten, die 2026-07 austarierte Score-je-Fatigue-Abwägung
 * also auch.
 *
 * WARUM ES NÖTIG WURDE — die Kalibrierung oben ist ÜBERHOLT, nicht falsch. Sie stammt aus einer
 * Zeit mit STEILERER Risikokurve. Danach wurde die Kurve zweimal auf Chris' Wunsch abgeflacht:
 * erst die Schutzzone bis Fatigue 25 (Risiko dort exakt 0), dann der Anker bei 50 von 10 % auf 3 %
 * (beides in `fatigue-calibration.ts` dokumentiert). Beide Änderungen waren richtig — ein frischer
 * Spieler soll sich nicht grundlos verletzen. Nur hat danach niemand die LAST nachgezogen, und
 * damit fiel die Verletzungszahl mit durch: mit Last 10 stand ein Spieler nach ZWEI Einsätzen bei
 * Fatigue 20, also unter der Schutzzone — Risiko exakt null. Mit 16 sind es 32, und die Kurve
 * greift.
 *
 * GEMESSEN, mit `scripts/export-injury-balance-audit.ts` gegen den echten Spielstand (32 Teams,
 * 10 Spieltage, Rotation nach niedrigster Fatigue):
 *
 *   Last 10 →  63 Verletzungen   (die Kalibrierung oben nannte für Last 10 noch 234/184
 *                                 — derselbe Simulator, aber die alte, steilere Kurve)
 *   Last 13 → 124      Last 14 → 166
 *   Last 15 → 199   (Ziel-Korridor „~200" der ursprünglichen Kalibrierung)
 *   Last 16 → 236  ← hier
 *   Last 18 → 321      Last 20 → 378
 *
 * Der Simulator läuft rund 1,7× heisser als die echte Saison — er kennt die
 * Trainingsmodus-Erholung nicht (`base_recovery_20_plus_facilities` steht in seiner eigenen
 * Annahmen-Liste) und besetzt beide Disziplinen an JEDEM Spieltag, während real auch halb
 * gewertete Spieltage vorkamen. Auf Chris' echte Saison 1 (38 Verletzungen bei Last 10)
 * hochgerechnet liegt 16 bei rund 142.
 *
 * BEWUSST ÜBER DEM ALTEN KORRIDOR, mit der Begründung des Owners: „weil man kann ja die gebäude
 * zur erholung noch pimpen."
 *
 * Das trägt, und zwar deutlich: die Erholung ist keine feste Größe. Das Reha-Zentrum gibt einen
 * FLACHEN Aufschlag je Ausbaustufe (`RECOVERY_FLAT_BONUS_BY_LEVEL` = 0/2/4/6/9/12), die Basis 20
 * wird damit bis 32. Obendrauf multipliziert der Trainingsmodus (`TRAINING_RECOVERY_IMPACT`,
 * „leicht" × 1,2). Voll ausgebaut und schonend trainiert stehen also bis zu 38,4 Erholung gegen
 * 16 Last — mehr als das Doppelte. Im Spielstand liegen die tatsächlichen Werte heute bei 15 bis 24,
 * da ist also reichlich Luft nach oben.
 *
 * DESHALB IST 236 DIE ZAHL FÜR EIN TEAM, DAS NICHTS TUT. Wer in Reha investiert oder schonender
 * trainiert, drückt sie für sich selbst — genau das macht die Last zu einer Entscheidung statt zu
 * einer Pauschalsteuer. Der Simulator rechnet mit dem HEUTIGEN Ausbaustand der 32 Teams
 * (`calculateTeamRecovery` zieht die Gebäude mit ein), nicht mit einem ausgebauten.
 *
 * DIE SCHUTZZONE BLEIBT LÜCKENLOS: die höchste Stufe kommt aus dem Stand auf 22,4 (16 × 1,4) und
 * damit unter die 25 — ein frischer Spieler trägt auf KEINER Stufe Risiko, auch beim Pushen nicht.
 * Ab einer Basis über 17,8 wäre das nicht mehr so (17,8 × 1,4 = 24,9 ist die Obergrenze, bis zu der
 * Chris' Regel „bis 25 soll die Wahrscheinlichkeit einfach 0 % sein" für alle drei Stufen hält) —
 * ein Test in `tests/fatigue-last-drei-stufen.test.ts` ist die Bremse dagegen.
 *
 * GEWOLLTE NEBENWIRKUNG: Kadertiefe zählt wieder. 15 von 32 Teams geraten mindestens einmal in
 * Aufstellungs-Not (bei Last 10 waren es 8), und 21 Teams haben mindestens einmal zwei Verletzte
 * gleichzeitig. Bei Last 18 stiege die Aufstellungs-Not auf 21 Teams, bei 20 auf 25 — dort wäre es
 * keine Belohnung für Kadertiefe mehr, sondern Unfähigkeit aufzustellen. 16 liegt bewusst davor.
 *
 * WEITER TUNEN ohne Code-Änderung: `OLY_FATIGUE_MATCHDAY_LOAD`, und der Sweep oben ist mit
 * `OLY_FATIGUE_MATCHDAY_LOAD=<n> npx tsx scripts/export-injury-balance-audit.ts` reproduzierbar.
 */
/**
 * ZURUECKGEDREHT AUF 11 (von 16) — Chris: „bitte fatigue wieder um die 30% zurueckschrauben! das ist
 * jetzt zu heftig - der fehler war ja eher der dass die 2. diszi keine fatigue bekommen hat."
 *
 * WARUM DIE 16 UEBERHOLT IST, OHNE DASS SIE FALSCH KALIBRIERT WAR. Der Simulator, an dem sie
 * gemessen wurde, „besetzt beide Disziplinen an JEDEM Spieltag" (steht in seiner eigenen
 * Annahmen-Liste, siehe oben). Das SPIEL tat das nicht: die zweite Disziplin buchte keine Fatigue —
 * ein Fehler, der inzwischen behoben ist. Die Last gilt JE EINSATZ, also trug ein Spieler mit zwei
 * Einsaetzen real 16 statt der angenommenen 32. Mit der Reparatur holt die Wirklichkeit die
 * Kalibrierung ein, und dieselbe Zahl wirkt doppelt so hart wie vorher erlebt.
 *
 * GEMESSEN mit `scripts/export-injury-balance-audit.ts` am Live-Abbild (32 Teams, 10 Spieltage):
 *
 *   Last  Ø-Fatigue nach MD10   Verletzungen   Spieler ueber 70   Teams in Aufstellungs-Not
 *     16          79,8               426             234                    20
 *     12          65,8               323             169                    19
 *     11          61,6               281             147                    18
 *     10          56,9               247             121                    18
 *
 * 11 ist die woertliche Umsetzung von „um die 30% zurueck": 16 × 0,7 = 11,2. Die ERLEBTE Fatigue
 * sinkt dabei um 23 %, nicht um 30 % — die Erholung ist ein fester Abzug (Basis 20 plus Reha), das
 * Verhaeltnis ist also nicht linear. Wer die vollen 30 % am Fatigue-STAND will, nimmt 10 (−29 %).
 * Beides ohne Code-Aenderung erreichbar: `OLY_FATIGUE_MATCHDAY_LOAD`.
 *
 * DIE SCHUTZZONE BLEIBT: hoechste Stufe aus dem Stand 11 × 1,4 = 15,4, weit unter der 25, bis zu der
 * Chris' Regel „bis 25 soll die Wahrscheinlichkeit einfach 0 % sein" gilt. Der Waechter
 * `tests/fatigue-last-drei-stufen.test.ts` haelt ausdruecklich NICHT die Zahl fest, sondern das
 * Verhaeltnis der drei Stufen — Nachtunen ist dort vorgesehen.
 */
export const MATCHDAY_FATIGUE_LOAD = envNumber("OLY_FATIGUE_MATCHDAY_LOAD", 16);
/**
 * ERHOLUNG 20 -> 28. Chris' Entscheidung, aus einer Auswahl mit gemessenen Folgen.
 *
 * SEINE KLAGE: „bitte fatigue wieder um die 30% zurueckschrauben! das ist jetzt zu heftig - der
 * fehler war ja eher der dass die 2. diszi keine fatigue bekommen hat." Und, mit 8 Spielern im
 * eigenen Kader: „2 haben sich verletzt und alle anderen haben keine pause."
 *
 * WARUM NICHT AN DER LAST GEDREHT WURDE, obwohl das die woertliche Bitte war. Die Last zu senken
 * senkt die Verletzungen UEBERPROPORTIONAL — die Risikokurve ist oberhalb der Schutzzone steil.
 * Gemessen mit `tests/injury-basisfall-korridor.test.ts` (Basisfall, keine Gebaeude) und
 * `scripts/export-injury-balance-audit.ts` (Ø-Fatigue nach 10 Spieltagen am Live-Abbild):
 *
 *   Last / Erholung    Ø-Fatigue MD10      Verletzungen je Saison
 *      16 / 20              79,8              150-200  (Stand vorher, Chris' Korridor)
 *      13 / 24              64,1                 88
 *      11 / 20              61,6                 57
 *      10 / 20              56,9                 42
 *      16 / 28              68,8                145   <- gewaehlt
 *
 * 30 % weniger Fatigue waeren nur ueber die Last zu holen gewesen, und das haette die Verletzungen
 * auf ein Viertel des Korridors gedrueckt, den Chris einen Tag zuvor selbst gesetzt hatte
 * („Verletzungen -> ich fände ohne gebäude frische boosts etc 150-200 ok"). Die Erholung trifft
 * dagegen genau seine Klage — die DAUERLAST zwischen den Spieltagen — und laesst das Risiko eines
 * einzelnen Einsatzes unangetastet. Entlastung 14 % statt 30 %, dafuer bleibt der Korridor nahezu
 * stehen: 145 statt ~180.
 *
 * DER KORRIDOR WURDE DESHALB AUF 140 UNTERGRENZE NACHGEZOGEN, nicht der Wert hierher gebogen.
 *
 * FUER DEN SPIELER AENDERT SICH DAMIT: wer nicht eingesetzt wird, ist schneller wieder frisch —
 * Rotation lohnt sich mehr, ohne dass ein Einsatz harmloser wird. Das ist die Richtung, die auch
 * der Rotations-Hinweis in der Einsatzliste und die KI-Kadertiefe verfolgen.
 */
export const BASE_MATCHDAY_RECOVERY = envNumber("OLY_FATIGUE_RECOVERY", 28);

/**
 * DIE ERHOLUNG ZERFÄLLT IN ZWEI TEILE — und der erste gilt künftig auch für den, der spielt.
 *
 * BEFUND (Designplan `docs/design/fatigue-saisonlaenge-plan.md`, Abschnitt B.2): Wer nie rotiert
 * wird, bekommt HEUTE an keinem einzigen Spieltag Erholung — die Recovery-Schleife in
 * `applyFatigueAndInjuryAfterMatchday` überspringt Einsatz-Spieler komplett. Fatigue ist für ihn
 * ein reiner Aufwärts-Ratchet: `min(100, 16·n)`, die Kappungsgrenze fällt nach sieben Spieltagen.
 * Bei zehn Spieltagen verbringt er die letzten drei (30 %) durchgehend im höchsten Risikoband,
 * ohne dass er daran etwas ändern könnte — genau das, was Chris als „2. Saisonhälfte =
 * Verletzungswelle" meldet. Es ist kein Fehler, sondern die Rechnung: SPIELEN GIBT NIE ERHOLUNG,
 * NUR BANKZEIT TUT DAS.
 *
 * DIE ZERLEGUNG: der heutige Bank-Wert bleibt, was er ist, wird aber benannt statt gerechnet —
 *
 *   BASE_MATCHDAY_RECOVERY (28)
 *     = MATCHDAY_ACTIVE_RECOVERY      (11, gilt künftig für ALLE, auch für Einsatz-Spieler)
 *     + MATCHDAY_BENCH_BONUS_RECOVERY (17, nur für Bank/verletzt — der Rotations-Aufschlag)
 *
 * Für Bank und Verletzte ist das bit-identisch zu heute (11 + 17 = 28); dort ändert sich NICHTS.
 * Neu ist allein, dass `MATCHDAY_ACTIVE_RECOVERY` auch dem gutgeschrieben wird, der aufläuft,
 * bevor seine Last angerechnet wird:
 *
 *   Einsatz schonen   12   − 11  =  +1   netto je Spieltag
 *   Einsatz normal    16   − 11  =  +5
 *   Einsatz pushen    22,4 − 11  = +11,4
 *   Bank / verletzt        −28        (unverändert)
 *
 * Der Dauerstarter erreicht die Kappungsgrenze damit nach 20 statt nach 7 Spieltagen, ein
 * Dauer-Pusher nach 9 — die Bänder werden über die Saison durchlaufen statt in ihrem ersten Drittel
 * verbraucht. Rotation SENKT die Fatigue weiterhin (Bank bleibt 5,6× stärker als der Normal-Load
 * netto), statt sie nur langsamer steigen zu lassen.
 *
 * (Das war die PLAN-Rechnung mit 11. Vermessen an einer Liga trägt 11 Chris' Verletzungskorridor
 * nicht — der gültige Wert ist 4,5, die Tabelle wird damit +7,5 / +11,5 / +17,9 / −28. Begründung
 * und Messung an `MATCHDAY_ACTIVE_RECOVERY` unten.)
 *
 * WARUM DER BANK-BONUS ABGELEITET IST statt eingetippt: `BASE_MATCHDAY_RECOVERY` hängt an
 * `OLY_FATIGUE_RECOVERY`. Stünde hier eine feste 17, würde jede ENV-Verstellung der Basis die
 * Summe auseinanderlaufen lassen und die Bank-Erholung still verändern. So bleibt
 * `aktiv + bank-bonus === BASE_MATCHDAY_RECOVERY` per Konstruktion, egal wie getunt wird.
 *
 * ZWEI ÄHNLICHE ENV-NAMEN, ZWEI VERSCHIEDENE DINGE:
 *   OLY_FATIGUE_ACTIVE_RECOVERY        — der SCHALTER, siehe unten. Ohne ENV entscheidet der
 *                                        Spielstand (AN nur in einer 20-Spieltage-Battle-Saison).
 *   OLY_FATIGUE_ACTIVE_RECOVERY_VALUE  — die ZAHL (4,5, vermessen), zum Nachtunen ohne Code-Änderung.
 */
/**
 * 11 -> 4,5 — VERMESSEN, NICHT GESETZT (Fatigue-Plan PR2, `docs/design/fatigue-aktive-erholung-
 * korridor-16-10.md`, Werkzeug `scripts/messe-erholungskorridor.ts`).
 *
 * Die 11 aus dem Plan (B.4) war eine Rechnung am DAUERSTARTER, nie eine Messung an einer Liga. In
 * der Basisfall-Liga (32 Kader wie im Live-Spielstand, echter Spielplan, Rotation „niedrigste
 * Fatigue zuerst") drückt sie die Verletzungen einer 20-Spieltage-Saison auf 2 — Chris hat aber am
 * 30.08. entschieden (Plan E.1): „gleiche absolute Zielzahl 150-200 je Saison, auch bei 20
 * Spieltagen". Gemessen, Basisfall, zwei unabhängige Saatstämme à 16 Spielpläne:
 *
 *   aktiv      10 Spieltage     20 Spieltage
 *   (aus)      112 / 106        482 / 461     <- ohne aktive Erholung: Faktor 4,3 statt 2
 *    11          0 /   0          2 /   2
 *     5         25 /  23        135 / 130
 *   4,5         30 /  28        159 / 154     <- hier: mitten in 150-200
 *     4         35 /  32        184 / 181
 *
 * Gilt NUR, wo der Schalter greift — heute ausschliesslich in einer Battle-Mode-Saison mit 20
 * Spieltagen (`isFatigueActiveRecoveryEnabled`). Für jeden Manager-Spielstand und jede laufende
 * 10-Spieltage-Saison bleibt die Zahl ungenutzt, und die Bank-Erholung (Summe beider Teile) ist
 * ohnehin unverändert 28.
 */
export const MATCHDAY_ACTIVE_RECOVERY = Math.min(
  BASE_MATCHDAY_RECOVERY,
  envNumber("OLY_FATIGUE_ACTIVE_RECOVERY_VALUE", 4.5),
);

/** Der Rotations-Aufschlag: was ein Bank-/Verletzten-Spieltag ÜBER die aktive Erholung hinaus gibt. */
export const MATCHDAY_BENCH_BONUS_RECOVERY = round(BASE_MATCHDAY_RECOVERY - MATCHDAY_ACTIVE_RECOVERY);

/**
 * Die aktive Erholung DIESER Saison: 4,0 in einer Saison mit Belastungsregel v2 (Chris 21.11., gleicht
 * die Pause nach Spieltag 10 aus), sonst `MATCHDAY_ACTIVE_RECOVERY` (4,5) — bit-identisch für jede
 * Saison ohne Stempel. Die Bank-Erholung (Summe beider Teile) bleibt in beiden Fällen 28.
 */
export function getMatchdayActiveRecoveryValue(
  gameState?: Parameters<typeof belastungsRegelFuer>[0] | null,
): number {
  return belastungsRegelFuer(gameState) === "v2"
    ? Math.min(BASE_MATCHDAY_RECOVERY, BELASTUNG_V2_AKTIVE_ERHOLUNG)
    : MATCHDAY_ACTIVE_RECOVERY;
}

/** Dreiwertig: explizit an, explizit aus, oder nicht gesetzt (dann entscheidet der Spielstand). */
function envSwitch(name: string): boolean | null {
  const raw = process.env[name];
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  if (value === "1" || value === "true" || value === "on" || value === "yes") return true;
  if (value === "0" || value === "false" || value === "off" || value === "no") return false;
  return null;
}

/**
 * DER SCHALTER — an genau dort, wo die Saison doppelt so lang ist, sonst nirgends.
 *
 * Fatigue-Plan Teil C: 20 Spieltage dürfen nicht ohne aktive Erholung laufen (ohne sie: 482 statt
 * 112 Verletzungen, Faktor 4,3 — siehe `MATCHDAY_ACTIVE_RECOVERY`). Umgekehrt darf die aktive
 * Erholung KEINE laufende Saison verändern: auf dem Server läuft Chris' Manager-Spielstand mitten in
 * einer 10-Spieltage-Saison, deren Verletzungsmodell auf die Ratchet-Formel kalibriert ist.
 *
 * Deshalb kein globaler Default-Wechsel, sondern dasselbe Muster wie Liga-Split und Spielmodus
 * (`isLeagueSplitActive`, `isBattleModeSave`): der Spielstand entscheidet. AN genau dann, wenn
 * `isDoubledBattleSeason(gameState)` — Battle-Mode-Save UND die laufende Saison trägt 20
 * Spieltage. Eine solche Saison entsteht nur bei Anlage eines neuen Battle-Saves (und erbt sich
 * von dort in die Folgesaisons); sie trägt die aktive Erholung vom ersten Spieltag an. Jeder
 * Manager-Spielstand und jede Battle-Saison mit 10 Spieltagen (Alt-Saves) bleibt bit-identisch.
 *
 * `OLY_FATIGUE_ACTIVE_RECOVERY` bleibt als Mess-/Notschalter: „1" erzwingt AN, „0" erzwingt AUS
 * (beides für jeden Spielstand), nicht gesetzt = der Spielstand entscheidet.
 *
 * Bewusst eine FUNKTION, die die Umgebung bei jedem Aufruf liest, damit Test und Mess-Skript beide
 * Welten in EINEM Lauf gegeneinanderstellen können.
 */
export function isFatigueActiveRecoveryEnabled(
  gameState?: Pick<GameState, "scenarioMeta" | "season" | "disciplines"> | null,
) {
  const forced = envSwitch("OLY_FATIGUE_ACTIVE_RECOVERY");
  if (forced !== null) return forced;
  return gameState ? isDoubledBattleSeason(gameState) : false;
}

/**
 * Discipline-side INTENSITY (Schonen/conserve, normal, Pushen/push) must scale the per-player
 * matchday fatigue load, not just the match score. Conserve saves ~25 % load (a real reason to
 * rotate down when leverage is low); push costs 40 % more (a deliberate, sparing gamble that
 * trades stamina + injury risk for score). Moderate + ENV-tunable so the fatigue-validation sim
 * can retune without a code change (OLY_FATIGUE_INTENSITY_CONSERVE / OLY_FATIGUE_INTENSITY_PUSH).
 * Normal stays exactly 1.0 so the standard path is byte-identical to the pre-change behaviour.
 *
 * Owner-Entscheidung (2026-07): push war strikt dominant -- +3 Score fuer nur +1,8 Fatigue
 * (Load 12 * 0.15) sind 1,67 Score/Fatigue-Punkt, waehrend Schonen -2 Score kostet, um 3 Fatigue
 * zu sparen (0,67 Score/Fatigue-Punkt). Pushen war damit ~2,5x effizienter als Schonen -- die
 * Intensitaets-Wahl war keine echte Entscheidung. Bei 1.4 (Load 12 * 0.4 = 4,8 Mehr-Fatigue) liegt
 * das Verhaeltnis bei 3 / 4,8 = 0,63 Score/Fatigue-Punkt -- nah an Schonen, also ein echter Trade-off.
 * push BLEIBT bei 1.4 (siehe MATCHDAY_FATIGUE_LOAD oben fuer den Injury-Korridor-Fix).
 */
function envMultiplier(name: string, fallback: number) {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const INTENSITY_FATIGUE_MULT: Record<MatchdayIntensityStage, number> = {
  conserve: envMultiplier("OLY_FATIGUE_INTENSITY_CONSERVE", 0.75),
  normal: 1.0,
  push: envMultiplier("OLY_FATIGUE_INTENSITY_PUSH", 1.4),
};

/**
 * Higher-load ordering (push > normal > conserve) used to dedup a player who appears on both
 * discipline sides of the same team: the harsher intensity governs their fatigue accrual.
 */
const INTENSITY_LOAD_RANK: Record<MatchdayIntensityStage, number> = {
  conserve: 0,
  normal: 1,
  push: 2,
};

function normalizeIntensityStage(value: unknown): MatchdayIntensityStage {
  return value === "conserve" || value === "push" || value === "normal" ? value : "normal";
}

/**
 * Deterministische Phasendauern der Verletzungs-Timeline (in Spieltagen), gemessen relativ zum
 * Spieltag, an dem sich der Spieler verletzt hat (`injuredAtMatchdayId`).
 *
 * - INJURY_UNAVAILABLE_MATCHDAYS: Ausfallzeit — Spieltage nach der Verletzung, an denen der
 *   Spieler gesperrt ist (`injured` + unavailable). Deckungsgleich mit `unavailableForMatchdays`.
 * - INJURY_RECOVERING_MATCHDAYS: anschließendes Erholungsfenster — der Spieler ist wieder
 *   einsatzfähig, aber noch als `recovering` markiert, bevor er auf `healthy` zurückfällt.
 *
 * Der Status wird ausschließlich aus diesen Spieltags-Fenstern abgeleitet und hängt NICHT davon
 * ab, dass ein späterer Spieltag-Apply eine Status-Transition anstößt. Dadurch (a) friert eine
 * Verletzung am letzten Spieltag der Saison nicht dauerhaft als `injured` ein und (b) kehrt
 * `recovering` nach Ablauf des Fensters innerhalb der Saison zu `healthy` zurück.
 */
export const INJURY_UNAVAILABLE_MATCHDAYS = 1;
export const INJURY_RECOVERING_MATCHDAYS = 1;

export { getInjuryRiskBand, getInjuryRiskPercent, injuryRiskBands, type InjuryRiskBand };
export const FATIGUE_INJURY_RISK_CURVE = FATIGUE_INJURY_RISK_ANCHORS;

export type PlayerAvailabilityView = PlayerAvailabilityStateRecord & {
  isUnavailable: boolean;
  blocker: "player_injured_unavailable" | null;
  /**
   * SPERRE (16.12., lib/resolve/schiri-karten.ts): Rot bzw. die fuenfte Gelbe der Schiedsrichter sperrt fuer einen Spieltag. Gesperrt = nicht einsetzbar wie verletzt
   * (`isUnavailable` und `blocker` tragen es mit, damit Aufstellung, Wertung und KI ihn ausschliessen), aber NICHT verletzt: `injuryStatus` bleibt, Training laeuft weiter.
   * Nur fuer die Anzeige und die Texte („Gesperrt“ statt „Verletzt“). Fehlt ohne Sperre.
   */
  gesperrt?: { grund: "rot" | "gelb5" | "bestechung" | "neuzugang" | "leiden" | "torwache" } | null;
};

export type PlayerAvailabilityViewOptions = {
  /**
   * Buchhaltungssicht der Fatigue-Verrechnung: nur die Spieltags-FENSTER zaehlen, die
   * Sperre fuer die noch offene Disziplin desselben Spieltags bleibt aussen vor.
   *
   * Wer an Spieltag N verletzt wird, ist an N GELAUFEN — die Verrechnung muss ihm dort
   * Belastung statt Erholung zuschreiben, und ein forceReplace-Re-Apply desselben
   * Spieltags muss genau dieselbe Klassifikation treffen, sonst kippt die Idempotenz
   * (siehe `restorePreMatchdayAvailability`). Nur die vier Aufrufer INNERHALB dieser
   * Datei setzen das Flag; alles, was ueber die AUFSTELLBARKEIT entscheidet, nimmt den
   * Normalfall.
   */
  matchdayBookkeeping?: boolean;
  /** Nur Tempo: die Zeilen DIESES Spielers aus `playerAvailabilityState`, in Listenreihenfolge (wer viele fragt, sucht nicht je Spieler die ganze Liste ab). */
  eintraegeDesSpielers?: NonNullable<GameState["seasonState"]["playerAvailabilityState"]>;
};

/**
 * Welche Disziplin-Seiten des Spieltags sind bereits gebucht?
 *
 * Die Arena wertet pro Disziplin und bucht nach D1 ein Teil-Ergebnis (siehe
 * `commitThroughSide` in lib/resolve/legacy-matchday-result-apply-service.ts). Solange
 * nicht beide Seiten geschrieben sind, laeuft der Spieltag noch — und genau dann darf ein
 * in D1 verletzter Spieler in der Folgedisziplin nicht mehr auflaufen.
 */
function isMatchdayFullyCommitted(gameState: GameState, matchdayId: string) {
  const matchdayResultIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((entry) => entry.matchdayId === matchdayId && entry.status !== "voided")
      .map((entry) => entry.id),
  );
  if (matchdayResultIds.size === 0) {
    return false;
  }
  const committedSides = new Set(
    (gameState.seasonState.disciplineResults ?? [])
      .filter((entry) => matchdayResultIds.has(entry.matchdayResultId))
      .map((entry) => entry.disciplineSide),
  );
  return committedSides.has("d1") && committedSides.has("d2");
}

export type InjuryRehearsalOptions = {
  enabled: boolean;
  seed?: string;
  maxInjuries?: number;
  riskPercentOverride?: number;
};

/** Ein Platz, auf dem der Spieler an diesem Spieltag steht (nur unter Belastungsregel v2 befüllt). */
type MatchdayUseSlot = {
  intensity: MatchdayIntensityStage;
  stufe: BelastungsStufe;
  strainAttribute: PlayerGeneratorAttributeKey;
};

type MatchdayUse = {
  teamId: string;
  playerId: string;
  intensity: MatchdayIntensityStage;
  /** Unter v2 die Plätze des Spielers (eine Seite oder beide); unter der alten Regel leer. */
  slots: MatchdayUseSlot[];
  /** Die Disziplin-Seiten, auf denen der Spieler steht (d1 vor d2); VERLETZUNGS_FOLGEN wuerfelt je Seite. */
  seiten: Array<"d1" | "d2">;
};

export type MatchdayInjuryRollKey = `${string}::${string}`;

export type MatchdayInjuryPerformanceRef = {
  injuredThisMatchday: boolean;
  multiplier: number;
};

export type MatchdayInjuryRollMap = Map<MatchdayInjuryRollKey, PlayerInjuryRiskRollRecord>;

/**
 * VERLETZUNG ALS MOMENT (Regel `verletzungsMoment`): was der Spieltag je Spieler über die Würfe hinaus weiß. Nicht am Wurf-Objekt selbst, das wird als
 * `injuryRiskLastRoll` gespeichert. Berechnet aus dem GANZEN Spieltag, damit Vorschau, Arena und Teil-Buchung denselben Wurf sehen.
 */
type SpielerVorfall = {
  einsatz: (Extract<EinsatzWurfErgebnis, { verletzt: true }> & { seite: "d1" | "d2" }) | null;
  moment: VerletzungsMomentWurf | null;
  plan: ArenaVerletzungsPlan | null;
};

const VORFAELLE_JE_ROLLMAP = new WeakMap<MatchdayInjuryRollMap, Map<MatchdayInjuryRollKey, SpielerVorfall>>();

function clampFatigue(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Number(value.toFixed(2))));
}

function round(value: number, digits = 2) {
  return Number(value.toFixed(digits));
}

/**
 * Per-matchday fatigue load for a specific player: the flat
 * `MATCHDAY_FATIGUE_LOAD` nudged by a small trait-driven multiplier (see
 * lib/traits/cosmetic-trait-soft-effects.ts). This is the single choke
 * point where cosmetic traits touch fatigue accrual.
 *
 * The player's discipline-side INTENSITY additionally scales the load (see
 * INTENSITY_FATIGUE_MULT): conserve saves load, push costs more. Deterministic — no Math.random,
 * so the forceReplace/replay path stays idempotent (same intensity -> same load ->
 * same fatigueBeforeRoll). Defaults to "normal" (multiplier 1.0) when unspecified.
 */
function getPlayerMatchdayFatigueLoad(
  player: Pick<Player, "traitsPositive" | "traitsNegative">,
  intensity: MatchdayIntensityStage = "normal",
  haerteFaktor = 1,
) {
  return berechneEinsatzLast({
    regel: "alt",
    altGrundlast: MATCHDAY_FATIGUE_LOAD,
    traitMultiplikator: mitHaerte(getPlayerFatigueLoadMultiplier(player), haerteFaktor),
    einsatzMultiplikator: INTENSITY_FATIGUE_MULT[intensity],
  });
}

/**
 * Die Last eines EINSATZES über die eine Formel (`berechneEinsatzLast`, lib/fatigue/belastung-regel.ts).
 *
 * Alte Regel (jede Saison ohne Stempel): unverändert `getPlayerMatchdayFatigueLoad` — 16 × Trait ×
 * Einsatz der härteren Seite. Regel v2: je Platz (Grundlast der Stufe + Resistenz-Zusatz) × Trait ×
 * Einsatz dieser Seite; steht der Spieler auf beiden Seiten, gilt — wie bisher bei der Intensität — die
 * härtere Last.
 */
function getPlayerMatchdayFatigueLoadForUse(
  player: Pick<Player, "traitsPositive" | "traitsNegative" | "attributeSheetStats">,
  use: Pick<MatchdayUse, "intensity" | "slots">,
  haerteFaktor = 1,
) {
  if (use.slots.length === 0) {
    return getPlayerMatchdayFatigueLoad(player, use.intensity, haerteFaktor);
  }
  const traitMultiplikator = mitHaerte(getPlayerFatigueLoadMultiplier(player), haerteFaktor);
  let last = 0;
  for (const slot of use.slots) {
    const kandidat = berechneEinsatzLast({
      regel: "v2",
      altGrundlast: MATCHDAY_FATIGUE_LOAD,
      traitMultiplikator,
      einsatzMultiplikator: INTENSITY_FATIGUE_MULT[slot.intensity],
      slot: { stufe: slot.stufe, resistenz: player.attributeSheetStats?.[slot.strainAttribute] ?? null },
    });
    if (kandidat > last) last = kandidat;
  }
  return last;
}

/** Trait-Multiplikator mal Haerte-Faktor des Kapitaens; Faktor 1 laesst die Zahl bit-gleich. */
function mitHaerte(traitMultiplikator: number, haerteFaktor: number): number {
  return haerteFaktor === 1 ? traitMultiplikator : traitMultiplikator * haerteFaktor;
}

/** Der Trait-Multiplikator der Last — für die Einsatzlisten-Vorschau, die die Last je Platz selbst rechnet. */
export function getPlayerFatigueLoadTraitMultiplier(player: Pick<Player, "traitsPositive" | "traitsNegative">) {
  return getPlayerFatigueLoadMultiplier(player);
}

/**
 * DIE EINE NETTO-RECHNUNG EINES EINSATZES: Last minus aktiver Erholung.
 *
 * Drei Stellen buchen den Spieltag eines Einsatz-Spielers — die Roll-Map (`fatigueBeforeRoll`),
 * der Apply (`matchFatigueNachEinsatz`) und die Replay-Rücknahme (`restorePreMatchdayAvailability`,
 * die den Delta invertiert). Alle drei MÜSSEN dieselbe Zahl sehen; deshalb steht sie hier einmal.
 *
 * Bei ausgeschaltetem Schalter ist der Kredit exakt 0 und diese Funktion gibt die unveränderte
 * Last zurück — kein zweites Runden, kein Gleitkomma-Rest, byte-identisch zu vorher.
 */
function getPlayerMatchdayFatigueDelta(input: {
  gameState: GameState;
  player: Player;
  teamId: string;
  use: Pick<MatchdayUse, "intensity" | "slots">;
}) {
  // KAPITAENS-PROFIL (07.12.): Haerte des Saison-Kapitaens (1,5 % je Stufe weniger Aufbau; Regel "alt" = Faktor 1, Zahl unveraendert).
  const load = getPlayerMatchdayFatigueLoadForUse(input.player, input.use, kapitaensHaerteFaktor(input.gameState, input.teamId));
  const credit = getPlayerActiveRecoveryCredit(input.gameState, input.teamId, input.player.trainingMode);
  return credit === 0 ? load : round(load - credit);
}

export type MatchdayInjuryRiskProjection = {
  /** Fatigue, bei der der Wurf tatsaechlich stattfaende: aktuelle Fatigue + Netto-Delta des Einsatzes. */
  fatigueBeforeRoll: number;
  /** Spieltags-Last, die VOR dem Wurf aufgeschlagen wird (trait- und intensitaetsskaliert). */
  matchdayLoad: number;
  /** Aktive Erholung, die im selben Zug gutgeschrieben wird (0, solange der Schalter aus ist). */
  activeRecovery: number;
  riskPercent: number;
  bandLabel: InjuryRiskBand["label"];
};

/**
 * Projiziert das Verletzungsrisiko eines EINSATZES — also genau die Zahl, gegen die der
 * Spieltags-Wurf in `buildMatchdayInjuryRollMap` spaeter wirklich wuerfelt.
 *
 * Warum eine eigene Funktion statt `getInjuryRiskPercent(aktuelleFatigue)` in der Anzeige:
 * Der echte Wurf passiert NICHT auf der aktuellen Fatigue, sondern auf
 * `fatigueBeforeRoll = aktuelleFatigue + Spieltags-Last` (siehe die identische Rechnung im
 * Roll-Loop). Eine Anzeige auf der aktuellen Fatigue unterschlaegt die Last systematisch —
 * gemessen am echten Spielstand ~2,5 % angezeigt vs. ~4,5 % gewuerfelt im Mittel — und zeigt
 * fuer ausgeruhte Spieler faelschlich 0 %, obwohl jeder Einsatz ein Restrisiko traegt
 * (Minimum bei Fatigue 0, normaler Intensitaet: Wurf bei Fatigue ~10 => ~1,7 %). Genau diese
 * unsichtbare Restwahrscheinlichkeit wurde als "Bug" gemeldet ("Ruhetag davor und trotzdem
 * verletzt").
 *
 * Die Einsatzliste (und jede andere Anzeige) MUSS hierueber gehen, damit Anzeige und
 * Wurf nie auseinanderdriften: gleiche Last-Funktion, gleiche Klemmung, gleiche Kurve.
 */
export function projectMatchdayInjuryRisk(input: {
  player: Pick<Player, "traitsPositive" | "traitsNegative">;
  currentFatigue: number | null | undefined;
  intensity?: MatchdayIntensityStage;
  /**
   * Die aktive Erholung dieses Spielers (aus `calculatePlayerRecovery(...).activeRecovery`), damit
   * die ANZEIGE dieselbe Netto-Rechnung zeigt wie der Wurf. Ohne Angabe: 0 — das ist zugleich der
   * Wert bei ausgeschaltetem Schalter, die Anzeige bleibt also unverändert, solange nichts
   * eingeschaltet ist. Wer den Wert übergibt, muss ihn über `getPlayerActiveRecoveryCredit` holen,
   * damit Anzeige und Buchhaltung nie auseinanderdriften.
   */
  activeRecovery?: number;
  /**
   * Belastungsregel v2: der Platz, auf dem der Einsatz stattfände (Stufe und Resistenzwert). Ohne
   * Angabe oder unter der alten Regel: die platzunabhängige Last (16 × Trait × Einsatz).
   */
  regel?: BelastungsRegelVersion;
  slot?: { stufe: BelastungsStufe; resistenz: number | null | undefined } | null;
  /** KAPITAENS-PROFIL: Haerte-Faktor des Teams (`kapitaensHaerteFaktor`), damit Anzeige und Buchung dieselbe Last sehen. Ohne Angabe 1. */
  haerteFaktor?: number;
  /** Risikokurve des Spielstands (`verletzungsQuoteWirksam`), damit Anzeige und Wurf dieselbe Kurve sehen. Ohne Angabe die alte. */
  quote?: VerletzungsQuote;
  /** ALTERS_RISIKO: derselbe Faktor wie beim Wurf (`altersTrainingFaktorFuer`). Ohne Angabe 1. */
  trainingsFaktor?: number;
}): MatchdayInjuryRiskProjection {
  const intensity = input.intensity ?? "normal";
  const matchdayLoad =
    input.regel === "v2" && input.slot && istBelastungsStufe(input.slot.stufe)
      ? berechneEinsatzLast({
          regel: "v2",
          altGrundlast: MATCHDAY_FATIGUE_LOAD,
          traitMultiplikator: mitHaerte(getPlayerFatigueLoadMultiplier(input.player), input.haerteFaktor ?? 1),
          einsatzMultiplikator: INTENSITY_FATIGUE_MULT[intensity],
          slot: input.slot,
        })
      : getPlayerMatchdayFatigueLoad(input.player, intensity, input.haerteFaktor ?? 1);
  const activeRecovery = Math.max(0, input.activeRecovery ?? 0);
  // Gleiche Rechnung wie im Roll-Loop: getPlayerCurrentFatigue klemmt die aktuelle Fatigue,
  // danach klemmt die Summe erneut — beides hier gespiegelt, damit Randfaelle (>100) identisch fallen.
  const fatigueBeforeRoll = projiziereEinsatzErschoepfung({
    aktuelleFatigue: input.currentFatigue,
    last: matchdayLoad,
    aktiveErholung: activeRecovery,
  });
  return {
    fatigueBeforeRoll,
    matchdayLoad,
    activeRecovery,
    riskPercent: Math.min(100, getInjuryRiskPercent(fatigueBeforeRoll, input.quote) * (input.trainingsFaktor ?? 1)),
    bandLabel: getInjuryRiskBand(fatigueBeforeRoll).label,
  };
}

function stableHash(input: string) {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getMatchdayIndex(gameState: GameState, matchdayId: string) {
  return gameState.season.matchdayIds?.findIndex((entry) => entry === matchdayId) ?? -1;
}

function getNextMatchdayId(gameState: GameState, matchdayId: string) {
  const index = getMatchdayIndex(gameState, matchdayId);
  return index >= 0 ? gameState.season.matchdayIds[index + 1] ?? null : null;
}

/**
 * VERLETZUNGS_FOLGEN (V1): das Ende der Sperre einer Verletzung mit `dauer` Ausfall-Spieltagen (Spieltag der Verletzung + dauer). Endet die Saison vorher, wird am letzten Spieltag
 * abgeschnitten (`normalizeAvailabilityForNewSeason` stellt zum Saisonwechsel ohnehin auf gesund); was darueber hinausgeht, steht als `ueberhang` im Ereignis (V4/V7 fuehren es fort).
 * Bei Dauer 1 genau der bisherige Folge-Spieltag.
 */
function ausfallEnde(gameState: GameState, matchdayId: string, dauer: number): { bis: string | null; ueberhang: number } {
  const ids = gameState.season.matchdayIds ?? [];
  const index = ids.indexOf(matchdayId);
  if (index < 0) return { bis: null, ueberhang: 0 };
  const ziel = index + dauer;
  if (ziel <= ids.length - 1) return { bis: ids[ziel] ?? null, ueberhang: 0 };
  if (index >= ids.length - 1) return { bis: null, ueberhang: dauer };
  return { bis: ids[ids.length - 1], ueberhang: ziel - (ids.length - 1) };
}

function getRosterTeamForPlayer(gameState: GameState, playerId: string) {
  return findeMitIndex(gameState.rosters, playerId, (entry) => entry.playerId)?.teamId ?? null;
}

function isActiveRosterPlayer(gameState: GameState, playerId: string, teamId: string) {
  return gameState.rosters.some((entry) => entry.playerId === playerId && entry.teamId === teamId);
}

export function isPlayerAvailabilityInjured(
  entry: Pick<PlayerAvailabilityStateRecord, "injuryStatus"> & { status?: string },
): boolean {
  return entry.injuryStatus === "injured" || entry.status === "injured";
}

export function countTeamInjuredPlayers(gameState: GameState, teamId: string) {
  return (gameState.seasonState.playerAvailabilityState ?? []).filter(
    (entry) => entry.teamId === teamId && isPlayerAvailabilityInjured(entry),
  ).length;
}

/**
 * DIE TRAININGSSCHICHT — der Teil der Erschöpfung, der nicht vom Spieltag kommt.
 *
 * Sie wird je Saison in `player.seasonTrainingAccumulator` mitgeführt und beim Spieltags-Commit
 * auf `player.fatigue` gelegt (`matchday-training-accumulator.ts`). Das KONTO
 * (`playerAvailabilityState[].fatigue`) trägt sie bewusst NICHT: es wird je Spieltag
 * fortgeschrieben (Last drauf, Erholung ab), und eine mitgeführte Trainingsschicht würde sich
 * dabei aufsummieren — genau der Fehler, der in `matchday-training-accumulator.ts` beschrieben
 * und gemessen ist (eine Schicht zuviel, 2,2 Punkte bei Modus „hart" auf zehn Spieltage).
 */
export function getPlayerTrainingFatigueShare(player: Player | null | undefined, seasonId: string): number {
  const accumulator = player?.seasonTrainingAccumulator;
  if (!accumulator || accumulator.seasonId !== seasonId) return 0;
  const share = accumulator.accumulatedTrainingFatigue;
  return typeof share === "number" && Number.isFinite(share) ? Math.max(0, share) : 0;
}

/**
 * DIE EINE ERSCHÖPFUNGSZAHL: Match-Fatigue aus dem Konto PLUS die Trainingsschicht.
 *
 * ENTSCHIEDEN VON CHRIS, nachdem eine Messung zwei Quellen zutage förderte, die bei 328 Spielern
 * um median 9,4 Punkte auseinanderlagen und bei 33 von ihnen die 65er-Marke unterschiedlich
 * entschieden: „Gesamt, überall." Trainingslast soll wirklich wirken, nicht nur angezeigt werden.
 *
 * WARUM NICHT EINFACH `player.fatigue` — das ist rechnerisch dasselbe (an Chris' Spielstand bei
 * 307 von 328 Spielern auf die Nachkommastelle), aber nur ZWISCHEN den Spieltagen. Während einer
 * Buchung steht `player.fatigue` zeitweise auf reiner Match-Fatigue, weil die Trainingsschicht
 * erst danach wieder aufgelegt wird. Aus Konto + Schicht gerechnet stimmt die Zahl zu jedem
 * Zeitpunkt.
 */
export function getPlayerGesamtFatigue(gameState: GameState, player: Player, teamId: string): number {
  return clampFatigue(
    getPlayerCurrentFatigue(gameState, player, teamId) +
      getPlayerTrainingFatigueShare(player, gameState.season.id),
  );
}

function getPlayerCurrentFatigue(gameState: GameState, player: Player, teamId: string) {
  if (!isActiveRosterPlayer(gameState, player.id, teamId)) {
    return 0;
  }
  const availability = gameState.seasonState.playerAvailabilityState?.find(
    (entry) => entry.playerId === player.id && entry.teamId === teamId,
  );
  return clampFatigue(availability?.fatigue ?? player.fatigue ?? 0);
}

export function rollInjuryRisk(input: {
  saveId: string;
  seasonId: string;
  matchdayId: string;
  playerId: string;
  fatigueBefore: number;
  quote?: VerletzungsQuote;
  trainingsFaktor?: number;
}): PlayerInjuryRiskRollRecord {
  const riskPercent = round(Math.min(100, getInjuryRiskPercent(input.fatigueBefore, input.quote) * (input.trainingsFaktor ?? 1)), 2);
  const seed = `${input.saveId}:${input.seasonId}:${input.matchdayId}:${input.playerId}:${FATIGUE_INJURY_SOURCE}`;
  const roll = round((stableHash(seed) % 10_000) / 100, 2);
  return {
    fatigueBefore: clampFatigue(input.fatigueBefore),
    riskPercent,
    roll,
    result: riskPercent > 0 && roll < riskPercent ? "injured" : "healthy",
    source: FATIGUE_INJURY_SOURCE,
  };
}

function rollInjuryRiskForRehearsal(input: {
  saveId: string;
  seasonId: string;
  matchdayId: string;
  playerId: string;
  fatigueBefore: number;
  options: InjuryRehearsalOptions;
  quote?: VerletzungsQuote;
  trainingsFaktor?: number;
}): PlayerInjuryRiskRollRecord {
  const riskPercent = Math.max(
    0,
    Math.min(100, input.options.riskPercentOverride ?? getInjuryRiskPercent(input.fatigueBefore, input.quote) * (input.trainingsFaktor ?? 1)),
  );
  const seed = `${input.saveId}:${input.seasonId}:${input.matchdayId}:${input.playerId}:${FATIGUE_INJURY_REHEARSAL_SOURCE}:${input.options.seed ?? "default"}`;
  const roll = round((stableHash(seed) % 10_000) / 100, 2);
  return {
    fatigueBefore: clampFatigue(input.fatigueBefore),
    riskPercent,
    roll,
    result: riskPercent > 0 && roll < riskPercent ? "injured" : "healthy",
    source: FATIGUE_INJURY_REHEARSAL_SOURCE,
  };
}

/**
 * WIE SCHNELL SICH EIN VERLETZTER ERHOLT — im Verhaeltnis zu einem gesunden Ersatzspieler.
 *
 * ENTSCHEIDUNG VON CHRIS: „die verletzten erholung auf 1,0 gesetzt werden!"
 *
 * Vorher stand hier 0,5, und das erzeugte eine Spirale statt einer Pause. Gemessen am
 * Live-Spielstand: 20 % ALLER Verletzungen sind Wiederholungstreffer, und zwar bei praktisch
 * identischer Ermuedung (Folgeverletzung im Mittel 79,2, Erstverletzung 78,4). Der Ablauf war
 * jedes Mal derselbe — bei 95 verletzt, 14 statt 28 abgebaut, kommt bei 81 zurueck, spielt, steht
 * bei 97 und wuerfelt wieder gegen 25 %.
 *
 * Die Zwangspause soll den Spieler zuruecksetzen, nicht ihn zusaetzlich bestrafen: er faellt
 * ohnehin aus und bringt dem Team in dieser Zeit nichts. Mit 1,0 erholt er sich wie ein
 * Bankspieler — die Strafe ist der Ausfall, nicht ein zweiter Ausfall.
 *
 * WARUM NICHT STATTDESSEN DIE GRUNDERHOLUNG ANHEBEN: die trifft alle 32 Teams zugleich und
 * verschenkt die Entlastung an gesunde Dauerspieler. Sie haette ausserdem den Verletzungskorridor
 * gerissen, den Chris selbst gesetzt hat („ohne gebaeude frische boosts etc 150-200 ok", auf 140
 * Untergrenze nachgezogen). Dieser Faktor trifft die Spirale statt der Giesskanne.
 *
 * WARUM DIE ZAHL EXPORTIERT IST UND HIER OBEN STEHT: sie stand vorher unter
 * `calculateTeamRecovery`, und genau deshalb ging Chris' Entscheidung an drei Stellen vorbei —
 * `calculateTeamRecovery` rechnete weiter mit einer eingetippten 0,5 (und damit die beiden
 * Mess-Skripte, die die Balance BEWERTEN sollen), der Spieler-Drawer schrieb „Regeneration 50%"
 * unter einen Wert, der 100 % ist, und die Verletzungshistorie fiel auf 50 zurueck. Ein Faktor,
 * der an vier Stellen getippt wird, ist kein Faktor, sondern vier Meinungen.
 */
export const INJURY_RECOVERY_FACTOR = 1.0;

/** Fuer die Anzeige: „Regeneration 100%" statt einer eingetippten Prozentzahl. */
export const INJURY_RECOVERY_PCT = Math.round(INJURY_RECOVERY_FACTOR * 100);

/**
 * Zerlegt eine fertig modifizierte Gesamt-Erholung in ihre zwei Bestandteile.
 *
 * DIE GEBÄUDE WIRKEN AUF BEIDE TEILE, nicht nur auf den Bank-Anteil (Designplan B.4,
 * „Facility-Interaktion"): der Reha-Aufschlag wird ANTEILIG mitgeteilt, statt zweimal voll
 * addiert zu werden. Das ist die einzige Zerlegung, die zugleich
 *
 *   (a) die Bank-Erholung bit-identisch lässt — `aktiv + bankBonus === gesamt`, also weiterhin
 *       genau `(28 + Reha-Aufschlag) × Trainingsmodus`, und
 *   (b) Reha-Investment für JEDEN Spieler wertvoller macht, nicht nur für den, der aussetzt:
 *       Stufe 5 (Aufschlag 24) hebt die aktive Erholung von 11 auf 11/28 × 52 = 20,4.
 *
 * Ein zweimal VOLL aufgeschlagener Bonus (11+24 und 17+24) würde die Bank-Erholung still auf
 * 28 + 2×24 anheben und damit genau den gebäudelosen Verletzungs-Korridor reißen, den der
 * Aufschlag laut `facility-effects.ts` bewusst unangetastet lässt.
 */
function splitRecovery(totalRecovery: number, activeRecoveryValue: number = MATCHDAY_ACTIVE_RECOVERY) {
  const activeShare =
    BASE_MATCHDAY_RECOVERY > 0 ? activeRecoveryValue / BASE_MATCHDAY_RECOVERY : 0;
  const activeRecovery = round(totalRecovery * activeShare, 2);
  return {
    activeRecovery,
    benchBonusRecovery: round(totalRecovery - activeRecovery, 2),
  };
}

export function calculateTeamRecovery(gameState: GameState, teamId: string, matchdayId?: string | null) {
  const facilities = getTeamFacilityState(gameState, teamId);
  // SCHICKSALSTAGE: die Missernte drueckt die Erholung (Faktor 1 ohne laufendes Ereignis).
  const faktor = schicksalErholungFaktor(gameState, teamId, matchdayId);
  const ungedaempft = applyRecoveryFacilityModifiers(BASE_MATCHDAY_RECOVERY, facilities).after;
  const normalRecovery = faktor === 1 ? ungedaempft : round(ungedaempft * faktor, 2);
  return {
    normalRecovery,
    injuryRecovery: round(normalRecovery * INJURY_RECOVERY_FACTOR, 2),
    ...splitRecovery(normalRecovery, getMatchdayActiveRecoveryValue(gameState)),
  };
}

export function calculatePlayerRecovery(
  gameState: GameState,
  teamId: string,
  trainingMode: PlayerTrainingMode | null | undefined,
  matchdayId?: string | null,
) {
  const teamRecovery = calculateTeamRecovery(gameState, teamId, matchdayId);
  const modeRecovery = applyTrainingRecoveryImpact(teamRecovery.normalRecovery, trainingMode ?? "mittel");
  return {
    teamNormalRecovery: teamRecovery.normalRecovery,
    normalRecovery: modeRecovery.after,
    injuryRecovery: round(modeRecovery.after * INJURY_RECOVERY_FACTOR, 2),
    // Der Trainingsmodus multipliziert die GESAMTE Erholung; die Zerlegung folgt ihm anteilig,
    // damit „schonend trainieren" auch dem hilft, der spielt — und die Summe die Bank-Erholung
    // weiterhin exakt trifft.
    ...splitRecovery(modeRecovery.after, getMatchdayActiveRecoveryValue(gameState)),
    trainingMode: trainingMode ?? "mittel",
    trainingRecoveryModifierPct: modeRecovery.modifierPct,
    trainingRecoveryLabel: modeRecovery.label,
  };
}

/**
 * Wieviel Erholung wird einem EINSATZ-Spieler an diesem Spieltag wirklich gutgeschrieben?
 *
 * Die EINE Stelle, an der der Schalter über die Buchhaltung entscheidet — Roll-Map, Apply, die
 * Replay-Rücknahme UND die Anzeige in der Einsatzliste müssen denselben Wert sehen, sonst driften
 * Wurf, Konto, Idempotenz und Anzeige auseinander. Schalter aus: exakt 0, und die Erholung wird
 * gar nicht erst nachgeschlagen (ein Gebäude-Lookup je Spieler und Spieltag, der nichts zu sagen
 * hätte).
 */
export function getPlayerActiveRecoveryCredit(
  gameState: GameState,
  teamId: string,
  trainingMode: PlayerTrainingMode | null | undefined,
) {
  if (!isFatigueActiveRecoveryEnabled(gameState)) {
    return 0;
  }
  return calculatePlayerRecovery(gameState, teamId, trainingMode).activeRecovery;
}

export function getPlayerAvailabilityView(
  gameState: GameState,
  playerId: string,
  teamId: string,
  matchdayId: string,
  options?: PlayerAvailabilityViewOptions,
): PlayerAvailabilityView {
  const player = findeMitIndex(gameState.players, playerId, (entry) => entry.id) ?? null;
  // Verletzungen aus dem Ausland (Stempel `auslandsVerletzungen`) fuehrt die Schnell-Wertung; sie gelten auch noch, wenn der Spieler inzwischen bei uns spielt.
  const spieltag = getMatchdayIndex(gameState, matchdayId) + 1;
  const ausland = spieltag > 0 ? auslandsVerletzungAm(gameState.schattenWelt?.wertung, playerId, parseSeasonNumber(gameState.season.id), spieltag) : null;
  if (ausland) {
    const ids = gameState.season.matchdayIds ?? [];
    return {
      playerId,
      teamId,
      fatigue: 0,
      injuryStatus: "injured",
      injuryUntilMatchday: ids[ausland[1] + ausland[2] - 1],
      injuredAtSeasonId: gameState.season.id,
      injuredAtMatchdayId: ids[ausland[1] - 1],
      injuryReason: undefined,
      injuryRiskLastRoll: undefined,
      isUnavailable: true,
      blocker: "player_injured_unavailable",
    };
  }
  const activeTeamId = getRosterTeamForPlayer(gameState, playerId);
  const isActive = Boolean(teamId && activeTeamId === teamId);
  if (!isActive) {
    return {
      playerId,
      teamId,
      fatigue: 0,
      injuryStatus: "healthy",
      injuryUntilMatchday: undefined,
      injuredAtSeasonId: undefined,
      injuredAtMatchdayId: undefined,
      injuryReason: undefined,
      injuryRiskLastRoll: undefined,
      isUnavailable: false,
      blocker: null,
    };
  }
  const eintraege = options?.eintraegeDesSpielers ?? gameState.seasonState.playerAvailabilityState;
  const storedImTeam = eintraege?.find(
    (entry) => entry.playerId === playerId && entry.teamId === teamId,
  );
  // Eine Verletzung gehört dem SPIELER, nicht dem Team: Wechselt ein Verletzter mitten in der Saison das
  // Team (Verkauf, Kauf), steht sein Verfügbarkeits-Eintrag weiter unter dem alten Team. Ohne diesen
  // Rückgriff wäre er beim neuen Team sofort „gesund“ und aufstellbar (Chris 28.11.: Verletzte NIE).
  const stored =
    storedImTeam && storedImTeam.injuryStatus !== "healthy"
      ? storedImTeam
      : (eintraege?.find(
          (entry) => entry.playerId === playerId && entry.teamId !== teamId && entry.injuryStatus !== "healthy",
        ) ?? storedImTeam);
  const currentIndex = getMatchdayIndex(gameState, matchdayId);
  const injuredAtIndex = stored?.injuredAtMatchdayId ? getMatchdayIndex(gameState, stored.injuredAtMatchdayId) : -1;
  const explicitUntilIndex = stored?.injuryUntilMatchday ? getMatchdayIndex(gameState, stored.injuryUntilMatchday) : -1;
  // Effektives Ende der Ausfallzeit (letzter Spieltag, an dem der Spieler gesperrt ist):
  // bevorzugt der persistierte `injuryUntilMatchday`; fehlt dieser (Verletzung am LETZTEN
  // Spieltag der Saison -> kein Folge-Spieltag, `injuryUntilMatchday` ist unbestimmt), wird die
  // Ausfalldauer deterministisch aus dem Verletzungs-Spieltag + INJURY_UNAVAILABLE_MATCHDAYS
  // abgeleitet. So folgt der Status der Timeline, statt als "injured" einzufrieren.
  const unavailableUntilIndex =
    explicitUntilIndex >= 0
      ? explicitUntilIndex
      : injuredAtIndex >= 0
        ? injuredAtIndex + INJURY_UNAVAILABLE_MATCHDAYS
        : -1;
  // Ende des Erholungsfensters: nach der Ausfallzeit ist der Spieler wieder einsatzfähig, bleibt
  // aber INJURY_RECOVERING_MATCHDAYS Spieltage lang "recovering", danach "healthy".
  const recoveryUntilIndex = unavailableUntilIndex >= 0 ? unavailableUntilIndex + INJURY_RECOVERING_MATCHDAYS : -1;
  const hasActiveInjury = stored?.injuryStatus === "injured" || stored?.injuryStatus === "recovering";

  // Gesperrt: ab dem Spieltag NACH der Verletzung bis einschließlich Ende der Ausfallzeit.
  const isUnavailableInLaterMatchday =
    stored?.injuryStatus === "injured" &&
    currentIndex >= 0 &&
    injuredAtIndex >= 0 &&
    unavailableUntilIndex >= 0 &&
    currentIndex > injuredAtIndex &&
    currentIndex <= unavailableUntilIndex;
  // Gesperrt AUCH in der Folgedisziplin desselben Spieltags. Ein Spieltag hat zwei
  // Disziplinen; verletzt sich der Spieler in D1, stand er in D2 bisher weiter zur
  // Auswahl, weil die Sperre erst ab `currentIndex > injuredAtIndex` galt — also erst am
  // naechsten Spieltag. Der Eintrag entsteht mit dem D1-Commit, ab da ist die Verletzung
  // Tatsache und die noch offene Seite fuer ihn zu.
  //
  // Die Klammer `!isMatchdayFullyCommitted` haelt das auf die LAUFENDE Wertung begrenzt:
  // Ist der Spieltag komplett gebucht, gibt es keine Folgedisziplin mehr, und ein
  // Rueckblick auf denselben Spieltag (Arena-Tabelle, Bereitschaft, Historie) soll nicht
  // nachtraeglich behaupten, der Spieler haette nicht antreten duerfen.
  const isBlockedForRemainingDisciplineSide =
    !options?.matchdayBookkeeping &&
    stored?.injuryStatus === "injured" &&
    currentIndex >= 0 &&
    injuredAtIndex === currentIndex &&
    !isMatchdayFullyCommitted(gameState, matchdayId);
  // KARTEN-SPERRE (16.12.): ein Spieltag Sperre nach Rot bzw. fuenf Gelben; ohne Eintrag im Kartenkonto (Stempel aus) immer null.
  // Auch in der Buchhaltung: wer gesperrt zuschaut, ist nicht gelaufen und erholt sich (die Sperre gilt nur fuer einen Folgespieltag, nie fuer den gerade gebuchten).
  const kartenSperre = sperreFuer(gameState, playerId, matchdayId);
  // Regel `vereinslosSofort`: wer unterschrieben hat, während der Spieltag schon feststand, darf erst ab dem nächsten (wie eine Sperre, nicht wie eine Verletzung).
  const kaderzeile = findeMitIndex(gameState.rosters, playerId, (entry) => entry.playerId);
  const ab = (kaderzeile?.teamId === teamId ? kaderzeile : gameState.rosters.find((entry) => entry.playerId === playerId && entry.teamId === teamId))?.spielberechtigtAb;
  const neuzugang = Boolean(ab && ab.seasonId === gameState.season.id && currentIndex >= 0 && currentIndex + 1 < ab.matchdayIndex);
  // VERWEIGERUNG (Stempel `leidenBehandlung`): angekuendigt nach dem Spieltag davor, wirkt wie eine Sperre.
  const verweigert = verweigertAmSpieltag(gameState, playerId, teamId, matchdayId);
  // SCHICKSALSTAGE: wer am Tor von Drokon Wache haelt, fehlt wie ein Gesperrter.
  const amTor = schicksalAbgestellt(gameState, playerId, teamId, matchdayId);
  const sperre = kartenSperre ? { grund: kartenSperre.grund } : neuzugang ? { grund: "neuzugang" as const } : verweigert ? { grund: "leiden" as const } : amTor ? { grund: "torwache" as const } : null;
  const isUnavailable = isUnavailableInLaterMatchday || isBlockedForRemainingDisciplineSide || sperre !== null;
  // Ausfallzeit vorbei, aber Erholungsfenster noch offen -> "recovering" (einsatzfähig).
  const inRecoveryWindow =
    hasActiveInjury &&
    currentIndex >= 0 &&
    unavailableUntilIndex >= 0 &&
    currentIndex > unavailableUntilIndex &&
    currentIndex <= recoveryUntilIndex;
  // Erholungsfenster abgelaufen -> Rückkehr zu "healthy" INNERHALB der Saison, statt in
  // "recovering" zu verharren.
  const recovered =
    hasActiveInjury &&
    currentIndex >= 0 &&
    recoveryUntilIndex >= 0 &&
    currentIndex > recoveryUntilIndex;

  const resolvedInjuryStatus: PlayerInjuryStatus = recovered
    ? "healthy"
    : inRecoveryWindow
      ? "recovering"
      : stored?.injuryStatus ?? "healthy";

  return {
    playerId,
    teamId,
    /**
     * DIE GESAMTZAHL — Konto plus Trainingsschicht (Chris: „Gesamt, überall").
     *
     * Alle Leser dieser Sicht fragen „wie erschöpft ist er", nicht „was steht im Konto". Vorher
     * stand hier `stored?.fatigue ?? player?.fatigue` und damit die reine Match-Fatigue, sobald
     * ein Konto-Eintrag existierte — also bei jedem Kaderspieler. Der Training-Reiter las
     * derweil `player.fatigue` und zeigte die Gesamtzahl: zwei Bildschirme, zwei Zahlen für
     * denselben Spieler.
     *
     * Die BUCHFÜHRUNG liest bewusst nicht hier, sondern `getPlayerCurrentFatigue` — sie muss auf
     * dem Konto rechnen, sonst summiert sich die Trainingsschicht über die Spieltage auf.
     */
    fatigue: clampFatigue(
      (stored?.fatigue ?? player?.fatigue ?? 0) +
        (stored ? getPlayerTrainingFatigueShare(player, gameState.season.id) : 0),
    ),
    injuryStatus: resolvedInjuryStatus,
    injuryUntilMatchday: stored?.injuryUntilMatchday,
    injuredAtSeasonId: stored?.injuredAtSeasonId,
    injuredAtMatchdayId: stored?.injuredAtMatchdayId,
    injuryReason: stored?.injuryReason,
    injuryRiskLastRoll: stored?.injuryRiskLastRoll,
    isUnavailable,
    blocker: isUnavailable ? "player_injured_unavailable" : null,
    ...(sperre ? { gesperrt: sperre } : {}),
  };
}

/**
 * DIE zentrale Frage „darf dieser Spieler an diesem Spieltag aufgestellt und gewertet werden?“ (Chris 28.11.:
 * „Verletzte Spieler können nicht eingesetzt werden!! NIE!“). Einsatzfähig sind Gesunde und Genesende; gesperrt ist,
 * wer laut Verfügbarkeit `isUnavailable` ist (Folgespieltag der Verletzung, auch nach Teamwechsel, und die noch offene
 * Seite desselben Spieltags). Aufstellungswege, Validator, Bereitschaft und Wertung lesen dieselbe Sicht.
 */
export function istEinsetzbar(gameState: GameState, playerId: string, teamId: string, matchdayId: string): boolean {
  return !getPlayerAvailabilityView(gameState, playerId, teamId, matchdayId).isUnavailable;
}

export function buildPlayerAvailabilityMap(gameState: GameState, matchdayId: string) {
  return new Map(
    gameState.rosters.map((roster) => [
      roster.playerId,
      getPlayerAvailabilityView(gameState, roster.playerId, roster.teamId, matchdayId),
    ] as const),
  );
}

/**
 * Normalisiert Verletzungs-Zustände beim Saisonwechsel: jede offene Verletzung (`injured` oder
 * `recovering`) wird auf `healthy` zurückgesetzt und die zugehörigen Verletzungs-Metadaten
 * (Ausfallfenster, Ursache, Herkunft) werden entfernt. Fatigue/Ausdauer bleibt unangetastet.
 *
 * Hintergrund: Die maximale Verletzungsdauer (Ausfall + Erholung =
 * INJURY_UNAVAILABLE_MATCHDAYS + INJURY_RECOVERING_MATCHDAYS Spieltage) ist deutlich kürzer als
 * die Pause zwischen zwei Saisons. Eine am LETZTEN Spieltag zugezogene Verletzung hat innerhalb
 * der Saison keinen Folge-Spieltag mehr, an dem sie weiterlaufen könnte; zu Saisonbeginn ist sie
 * jedoch längst ausgeheilt. Diese Funktion stellt sicher, dass ein solcher Spieler nicht mit
 * eingefrorenem `injured`/`recovering`-Status in die neue Saison übernommen wird.
 *
 * Rein funktional und deterministisch (kein Zufall). Vorgesehener Aufrufer: der Saison-Setup-Pfad,
 * der `seasonState.playerAvailabilityState` für die neue Saison aufbaut
 * (siehe lib/season/preseason-workflow-service.ts).
 */
export function normalizeAvailabilityForNewSeason(
  entries: PlayerAvailabilityStateRecord[] | undefined | null,
): PlayerAvailabilityStateRecord[] {
  return (entries ?? []).map((entry) => {
    if (entry.injuryStatus !== "injured" && entry.injuryStatus !== "recovering") {
      return entry;
    }
    return {
      playerId: entry.playerId,
      teamId: entry.teamId,
      fatigue: entry.fatigue,
      injuryStatus: "healthy",
    };
  });
}

function collectMatchdayUses(
  gameState: GameState,
  seasonId: string,
  matchdayId: string,
  /**
   * Bis zu welcher Disziplin-Seite gebucht wurde. Die Arena wertet pro Disziplin, und
   * die Ermuedung soll dem folgen: Nach D1 traegt nur, wer in D1 gelaufen ist. Ohne
   * Angabe zaehlt der ganze Spieltag — das Verhalten aller bisherigen Aufrufer.
   *
   * Der Endzustand bleibt davon unberuehrt: Der D2-Commit setzt zuerst auf den
   * Vor-Spieltags-Stand zurueck und wendet dann beide Seiten an, kommt also auf
   * denselben Wert wie ein Voll-Apply in einem Rutsch (kein F + 2*Load).
   */
  commitThroughSide: "d1" | "d2" = "d2",
): MatchdayUse[] {
  // Insertion-ordered map so the returned order matches the previous Set-based dedup exactly
  // (determinism for the injury roll loop). A player selected on BOTH discipline sides is deduped
  // to a single use whose intensity is the HIGHER-load side (push > normal > conserve).
  const byKey = new Map<string, MatchdayUse>();
  const drafts = (gameState.seasonState.lineupDrafts ?? []).filter(
    (draft) => draft.seasonId === seasonId && draft.matchdayId === matchdayId,
  );
  // Belastungsregel v2: die Last hängt am Platz. Nur dann werden die Rollen aufgelöst — unter der
  // alten Regel bleibt `slots` leer und die Rechnung bit-identisch.
  const slotRolle = belastungsRegelFuer(gameState) === "v2" ? buildMatchdaySlotRoleResolver(gameState, matchdayId) : null;
  for (const draft of drafts) {
    for (const entry of draft.entries) {
      if (commitThroughSide === "d1" && entry.disciplineSide !== "d1") continue;
      if (!isActiveRosterPlayer(gameState, entry.playerId, draft.teamId)) continue;
      const key = `${draft.teamId}::${entry.playerId}`;
      // Each entry carries its discipline side; the side's intensity lives in the draft modifiers.
      const intensity = normalizeIntensityStage(draft.modifiers?.[entry.disciplineSide]?.intensity);
      const slot: MatchdayUseSlot | null = slotRolle ? toUseSlot(slotRolle(draft, entry), intensity) : null;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, { teamId: draft.teamId, playerId: entry.playerId, intensity, slots: slot ? [slot] : [], seiten: [entry.disciplineSide] });
        continue;
      }
      if (!existing.seiten.includes(entry.disciplineSide)) {
        existing.seiten.push(entry.disciplineSide);
        existing.seiten.sort();
      }
      if (INTENSITY_LOAD_RANK[intensity] > INTENSITY_LOAD_RANK[existing.intensity]) {
        existing.intensity = intensity;
      }
      if (slot) existing.slots.push(slot);
    }
  }
  return [...byKey.values()];
}

function toUseSlot(role: MatchdaySlotRoleDefinition | null, intensity: MatchdayIntensityStage): MatchdayUseSlot {
  return {
    intensity,
    stufe: role && istBelastungsStufe(role.fatigueProfile) ? role.fatigueProfile : "medium",
    strainAttribute: role?.strainAttribute ?? "stamina",
  };
}

/**
 * Löst die Slot-Rolle eines Entwurfs-Eintrags auf — dieselbe Rollentabelle wie Einsatzliste und
 * Wertung (`resolveSlotRolesForDiscipline` mit der Kadergröße des Spielplans, Rückfall: höchster
 * besetzter Platz bzw. Zahl der Einträge der Seite, wie `calculateSideSlotRoleModifierBreakdown`).
 */
export function buildMatchdaySlotRoleResolver(gameState: GameState, matchdayId: string) {
  const scheduleEntry = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
  const cache = new Map<string, MatchdaySlotRoleDefinition[]>();
  return (
    draft: Pick<LineupDraft, "entries">,
    entry: Pick<LineupDraft["entries"][number], "disciplineId" | "disciplineSide" | "slotIndex">,
  ): MatchdaySlotRoleDefinition | null => {
    const scheduleSlot = entry.disciplineSide === "d1" ? scheduleEntry?.discipline1 : scheduleEntry?.discipline2;
    const sideEntries = draft.entries.filter(
      (other) => other.disciplineSide === entry.disciplineSide && other.disciplineId === entry.disciplineId,
    );
    const highest = sideEntries.reduce((max, other) => Math.max(max, other.slotIndex), 0);
    const scheduled =
      scheduleSlot?.disciplineId === entry.disciplineId && typeof scheduleSlot.playerCount === "number"
        ? scheduleSlot.playerCount
        : null;
    const slotCount = scheduled ?? Math.max(highest + 1, sideEntries.length);
    const cacheKey = `${entry.disciplineId}::${slotCount}`;
    let roles = cache.get(cacheKey);
    if (!roles) {
      roles = resolveSlotRolesForDiscipline(entry.disciplineId, entry.disciplineId, slotCount, matrixStandFuer(gameState));
      cache.set(cacheKey, roles);
    }
    return roles[entry.slotIndex] ?? null;
  };
}

function updateAvailability(
  entries: PlayerAvailabilityStateRecord[],
  nextEntry: PlayerAvailabilityStateRecord,
) {
  return [
    ...entries.filter((entry) => !(entry.playerId === nextEntry.playerId && entry.teamId === nextEntry.teamId)),
    nextEntry,
  ];
}

function buildMatchdayUseKey(teamId: string, playerId: string): MatchdayInjuryRollKey {
  return `${teamId}::${playerId}`;
}

function resolveMatchdayInjuryRoll(input: {
  saveId: string;
  seasonId: string;
  matchdayId: string;
  playerId: string;
  fatigueBeforeRoll: number;
  injuryRehearsal?: InjuryRehearsalOptions | null;
  allowInjury?: boolean;
  quote: VerletzungsQuote;
  /** ALTERS_RISIKO: Faktor aus Alter und Trainingshaerte; ohne Wert 1. */
  trainingsFaktor?: number;
}): PlayerInjuryRiskRollRecord {
  const riskPercent = getInjuryRiskPercent(input.fatigueBeforeRoll, input.quote) * (input.trainingsFaktor ?? 1);
  if (riskPercent <= 0) {
    return {
      fatigueBefore: clampFatigue(input.fatigueBeforeRoll),
      riskPercent: 0,
      roll: 0,
      result: "healthy",
      source: FATIGUE_INJURY_SOURCE,
    };
  }
  const initialRoll = input.injuryRehearsal?.enabled
    ? rollInjuryRiskForRehearsal({
        saveId: input.saveId,
        seasonId: input.seasonId,
        matchdayId: input.matchdayId,
        playerId: input.playerId,
        fatigueBefore: input.fatigueBeforeRoll,
        options: input.injuryRehearsal,
        quote: input.quote,
        trainingsFaktor: input.trainingsFaktor,
      })
    : rollInjuryRisk({
        saveId: input.saveId,
        seasonId: input.seasonId,
        matchdayId: input.matchdayId,
        playerId: input.playerId,
        fatigueBefore: input.fatigueBeforeRoll,
        quote: input.quote,
        trainingsFaktor: input.trainingsFaktor,
      });
  if (initialRoll.result === "injured" && input.allowInjury === false) {
    return { ...initialRoll, result: "healthy" as const };
  }
  return initialRoll;
}

function disziplinJeSeite(gameState: GameState, matchdayId: string): (seite: "d1" | "d2") => string | null {
  const planEintrag = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
  return (seite) => (seite === "d1" ? planEintrag?.discipline1?.disciplineId : planEintrag?.discipline2?.disciplineId) ?? null;
}

/** Angeschlossene Disziplinen dieses Spieltags: TDM nur im Respawn-Format, Staffel nur als Große Staffel, Hockey nicht als Penaltyschießen (die anderen Formate lesen keinen Plan). */
function momentDisziplinenFuer(gameState: GameState, matchdayId: string): ReadonlySet<string> {
  const aus = new Set<string>();
  if (tdmFormatIdFuer(gameState, matchdayId) !== "respawn") aus.add("tdm");
  if (!staffelGrossAktivFuer(gameState, matchdayId)) aus.add("staffel");
  if (hockeyModusFuer(gameState, matchdayId) === "shootout") aus.add("hockey");
  return aus.size === 0 ? MOMENT_DISZIPLINEN : new Set([...MOMENT_DISZIPLINEN].filter((id) => !aus.has(id)));
}

/** REHA_VERLETZUNG: relative Minderung je Team (Reha-Stufe mal Zustand), je Team einmal gelesen; 0 ohne Stempel. */
function rehaLeser(gameState: GameState, matchdayId: string): (teamId: string) => number {
  const aktiv = rehaMinderungWirktFuer(gameState, matchdayId);
  const jeTeam = new Map<string, number>();
  return (teamId) => {
    if (!aktiv) return 0;
    let wert = jeTeam.get(teamId);
    if (wert === undefined) {
      wert = getRecoveryInjuryReductionPct(getTeamFacilityState(gameState, teamId));
      jeTeam.set(teamId, wert);
    }
    return wert;
  };
}

/** VERLETZUNGS_FOLGEN (V1): ein Wurf je Disziplin-Seite; die erste Seite mit Treffer zählt (wer in D1 ausfällt, spielt D2 nicht mehr). */
function einsatzWurfFuer(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  use: MatchdayUse;
  health: number | null | undefined;
  erschoepfung: number;
  rehaMinderungPct: number;
  disziplinFuerSeite: (seite: "d1" | "d2") => string | null;
  katalog: "alt" | "neu";
  trainingsFaktor?: number;
}): (Extract<EinsatzWurfErgebnis, { verletzt: true }> & { seite: "d1" | "d2" }) | null {
  const alter = alterVonSpieler(input.gameState, input.use.playerId);
  for (const seite of input.use.seiten) {
    const wurf = wuerfleEinsatzVerletzung({
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      playerId: input.use.playerId,
      seite,
      disziplinId: input.disziplinFuerSeite(seite),
      health: input.health,
      erschoepfung: input.erschoepfung,
      alter,
      intensitaet: input.use.intensity,
      rehaMinderungPct: input.rehaMinderungPct,
      katalog: input.katalog,
      trainingsFaktor: input.trainingsFaktor,
    });
    if (wurf.verletzt) return { ...wurf, seite };
  }
  return null;
}

export function buildMatchdayInjuryRollMap(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  injuryRehearsal?: InjuryRehearsalOptions | null;
  /**
   * forceReplace-Re-Apply desselben Spieltags: der übergebene `gameState` trägt in
   * `playerAvailabilityState` bereits die NACH-Spieltags-Fatigue aus dem ersten Apply.
   * Ist das Flag gesetzt, wird der Vor-Spieltags-Stand rekonstruiert, damit
   * `fatigueBeforeRoll` (und damit riskPercent/roll) identisch zum ersten Apply bleibt.
   */
  isMatchdayReplay?: boolean;
}): MatchdayInjuryRollMap {
  const gameState = restorePreMatchdayAvailability({
    gameState: input.gameState,
    seasonId: input.seasonId,
    matchdayId: input.matchdayId,
    isMatchdayReplay: Boolean(input.isMatchdayReplay),
  });
  const injuryRehearsal = input.injuryRehearsal?.enabled ? input.injuryRehearsal : null;
  const maxRehearsalInjuries = injuryRehearsal ? Math.max(0, injuryRehearsal.maxInjuries ?? 3) : Number.POSITIVE_INFINITY;
  let rehearsalInjuriesCreated = 0;
  const rollMap: MatchdayInjuryRollMap = new Map();
  const usedPlayers = collectMatchdayUses(gameState, input.seasonId, input.matchdayId);
  const momentAktiv = verletzungsMomentAktivFuer(gameState, input.matchdayId);
  const vorfaelle = new Map<MatchdayInjuryRollKey, SpielerVorfall>();
  const disziplinFuerSeite = momentAktiv ? disziplinJeSeite(gameState, input.matchdayId) : () => null;
  const rehaMinderungFuer = momentAktiv ? rehaLeser(gameState, input.matchdayId) : () => 0;
  const angeschlossen = momentAktiv ? momentDisziplinenFuer(gameState, input.matchdayId) : new Set<string>();

  for (const use of usedPlayers) {
    const availabilityView = getPlayerAvailabilityView(
      gameState,
      use.playerId,
      use.teamId,
      input.matchdayId,
      { matchdayBookkeeping: true },
    );
    if (availabilityView.isUnavailable) continue;

    const player = gameState.players.find((entry) => entry.id === use.playerId);
    if (!player) continue;

    /**
     * ZWEI ZAHLEN, WEIL SIE ZWEI DINGE SIND — und genau hier trennt sich der Weg.
     *
     * `matchFatigueNachEinsatz` ist der KONTO-Stand nach diesem Spieltag: Konto + Netto-Delta des
     * Einsatzes (Last minus aktiver Erholung, siehe `getPlayerMatchdayFatigueDelta`), ohne
     * Trainingsschicht. Er wird nach dem Wurf in `playerAvailabilityState` UND in
     * `player.fatigue` zurueckgeschrieben, und die Trainingsschicht legt sich anschliessend
     * wieder darauf. Traege er sie schon, kaeme sie doppelt — der in
     * `matchday-training-accumulator.ts` beschriebene und gemessene Fehler.
     *
     * `risikoFatigue` ist, wie erschoepft der Spieler WIRKLICH in den Spieltag geht. Chris:
     * „Gesamt, ueberall" — Trainingslast soll auf das Verletzungsrisiko wirken, nicht nur
     * angezeigt werden. Der Wurf misst deshalb dagegen.
     */
    const matchFatigueNachEinsatz = clampFatigue(
      getPlayerCurrentFatigue(gameState, player, use.teamId) +
        getPlayerMatchdayFatigueDelta({ gameState, player, teamId: use.teamId, use }),
    );
    const risikoFatigue = clampFatigue(
      matchFatigueNachEinsatz + trainingsSchichtVorSpieltag(gameState, player, use.teamId, input.matchdayId),
    );
    const fatigueBeforeRoll = risikoFatigue;
    const allowInjury = !injuryRehearsal || rehearsalInjuriesCreated < maxRehearsalInjuries;
    const trainingsFaktor = altersTrainingFaktorFuer(gameState, player, null, input.matchdayId);
    const roll = resolveMatchdayInjuryRoll({
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      playerId: use.playerId,
      fatigueBeforeRoll,
      injuryRehearsal,
      allowInjury,
      quote: verletzungsQuoteWirksam(gameState, input.matchdayId),
      trainingsFaktor,
    });
    if (roll.result === "injured" && injuryRehearsal) {
      rehearsalInjuriesCreated += 1;
    }
    rollMap.set(buildMatchdayUseKey(use.teamId, use.playerId), roll);

    if (momentAktiv) {
      const einsatz = einsatzWurfFuer({
        gameState,
        saveId: input.saveId,
        seasonId: input.seasonId,
        matchdayId: input.matchdayId,
        use,
        health: player.attributeSheetStats?.health,
        erschoepfung: fatigueBeforeRoll,
        rehaMinderungPct: rehaMinderungFuer(use.teamId),
        disziplinFuerSeite,
        katalog: verletzungsKatalogFuer(gameState, input.matchdayId),
        trainingsFaktor,
      });
      const letzteDisziplin = disziplinFuerSeite(use.seiten[use.seiten.length - 1] ?? "d1");
      const bezug = { saveId: input.saveId, seasonId: input.seasonId, matchdayId: input.matchdayId, playerId: use.playerId };
      const moment = planeVerletzungsMoment({
        angeschlossen,
        einsatz,
        ausdauer:
          roll.result === "injured"
            ? { disziplinId: letzteDisziplin, diagnose: ausdauerDiagnose({ ...bezug, disziplinId: letzteDisziplin }), moment: ausdauerMoment(bezug) }
            : null,
      });
      if (einsatz || moment) {
        vorfaelle.set(buildMatchdayUseKey(use.teamId, use.playerId), {
          // Gebucht wird der Name, den die Arena zeigt (der Moment kann eine weiterspielbare Diagnose einsetzen).
          einsatz: einsatz && moment?.ursache === "einsatz" ? { ...einsatz, diagnose: moment.name } : einsatz,
          moment,
          plan: moment ? planFuerSpieler(moment, use.seiten, disziplinFuerSeite, angeschlossen) : null,
        });
      }
    }
  }

  if (momentAktiv) VORFAELLE_JE_ROLLMAP.set(rollMap, vorfaelle);
  return rollMap;
}

export function buildInjuryPerformanceMapForTeam(
  teamId: string,
  rollMap: MatchdayInjuryRollMap,
): Record<string, MatchdayInjuryPerformanceRef> | null {
  const entries: Record<string, MatchdayInjuryPerformanceRef> = {};
  let hasAny = false;
  const vorfaelle = VORFAELLE_JE_ROLLMAP.get(rollMap);
  for (const [key, roll] of rollMap.entries()) {
    if (!key.startsWith(`${teamId}::`)) continue;
    hasAny = true;
    const playerId = key.slice(teamId.length + 2);
    // Moment in der Arena: die Halbierung wirkt erst ab dem Moment und nur im Motor, nicht vorab über die ganze Disziplin.
    const injuredThisMatchday = roll.result === "injured" && !vorfaelle?.get(key)?.moment;
    entries[playerId] = {
      injuredThisMatchday,
      multiplier: getInjuryPerformanceMultiplier(injuredThisMatchday),
    };
  }
  return hasAny ? entries : null;
}

export function attachMatchdayInjuryPerformanceToContexts(
  contexts: Array<{ teamId: string; injuryByPlayerId?: Record<string, MatchdayInjuryPerformanceRef> | null; injurySourceStatus?: "mapped" | "not_applied" }>,
  rollMap: MatchdayInjuryRollMap,
) {
  for (const context of contexts) {
    context.injuryByPlayerId = buildInjuryPerformanceMapForTeam(context.teamId, rollMap);
    context.injurySourceStatus = context.injuryByPlayerId ? "mapped" : "not_applied";
  }
}

/**
 * VERLETZUNG IM MOTOR (Chris, 18.11., woertlich: „Verletzt ist nicht nur −10, sondern gar nicht
 * einsetzbar! Und IN der Disziplin, wo er sich verletzt hat, hat er nur 50 % seiner Basisleistung
 * bzw. Eignung/Score."; docs/design/verletzung-regel-18-11.md, Luecke D und B).
 *
 * Was eine Arena-Disziplin ueber die Verletzungen dieses Spieltags wissen muss, BEVOR der Motor
 * laeuft. Beide Mengen sind `teamId::playerId`:
 *
 *   - `heuteVerletzt`: der Verletzungswurf dieses Spieltags trifft ihn. Er tritt mit
 *     INJURY_PERFORMANCE_MULTIPLIER seiner Eignung und Attribute an (`buildArenaTeam`).
 *   - `gesperrt`: die Sperre stammt aus einem VORSPIELTAG (`istVerletzungsgesperrtAusVorspieltag`,
 *     legacy-score-engine.ts). Er tritt gar nicht an (`buildArenaTeam` laesst ihn weg,
 *     `buildArenaAufstellung` gibt ihm keinen Platz).
 *
 * DERSELBE WURF WIE BEI DER BUCHUNG. `heuteVerletzt` kommt aus `buildMatchdayInjuryRollMap`, derselben
 * deterministischen Funktion, die Vorschau, Arena-Kickoff, Auto-Run und Buchung an die Kontexte heften.
 * Vorlauf, Buehne (FoundationBattleArenaHost) und Buchung rechnen ihn deshalb aus demselben Stand
 * gleich. Zwei Absicherungen dafuer, dass die Zahl ueber einen D1-Teil-Commit hinweg stehen bleibt:
 *
 *   1. Liegt fuer den Spieltag schon ein Ergebnis, rechnet die Roll-Map mit `isMatchdayReplay`
 *      (Vor-Spieltags-Ausdauer), genau wie die Buchung selbst (`legacy-matchday-result-apply-service`).
 *   2. Hat ein Spieler fuer diesen Spieltag schon ein gebuchtes `injuryEvent` (seine Seite ist
 *      gebucht), zaehlt dessen Ergebnis. Neu gewuerfelt wird nur, wer noch nicht gebucht ist.
 *
 * Ohne Verletzung und ohne Sperre sind beide Mengen leer, und `buildArenaTeam`/`buildArenaAufstellung`
 * liefern Zeichen fuer Zeichen dasselbe wie vorher. Der Arena-Eingabe-Hash bleibt dann gleich.
 */
export type ArenaVerletzungsstand = {
  heuteVerletzt: ReadonlySet<MatchdayInjuryRollKey>;
  gesperrt: ReadonlySet<MatchdayInjuryRollKey>;
  /** VERLETZUNG ALS MOMENT (Regel `verletzungsMoment`): Plan je Spieler; diese Spieler stehen NICHT in `heuteVerletzt`. Fehlt ohne die Regel. */
  momente?: ReadonlyMap<MatchdayInjuryRollKey, ArenaVerletzungsPlan>;
};

const LEERER_ARENA_VERLETZUNGSSTAND: ArenaVerletzungsstand = { heuteVerletzt: new Set(), gesperrt: new Set() };

/**
 * DIE EINTRAEGE, MIT DENEN EINE BUCHUNG WEITERRECHNET: nur die aktuellen Kader. Eine Verletzung gehoert dem SPIELER
 * (`getPlayerAvailabilityView`): hat ein Verletzter den Klub gewechselt, steht sein Eintrag noch unter dem alten und zieht HIER
 * mit. Ihn nur wegzufiltern heilte den Spieler mit der naechsten Buchung, mitten im Spieltag schon nach Disziplin 1: er durfte
 * in Disziplin 2 wieder ran, und der Arena-Vorlauf passte nicht mehr (`arena_eingabe_divergenz`, 27.12.).
 */
function verfuegbarkeitDesAktuellenKaders(gameState: GameState): PlayerAvailabilityStateRecord[] {
  const eintraege = gameState.seasonState.playerAvailabilityState ?? [];
  let aktuell = eintraege.filter((entry) => isActiveRosterPlayer(gameState, entry.playerId, entry.teamId));
  for (const entry of eintraege) {
    if (entry.injuryStatus === "healthy" || isActiveRosterPlayer(gameState, entry.playerId, entry.teamId)) continue;
    const teamId = getRosterTeamForPlayer(gameState, entry.playerId);
    // Vereinslos: faellt weg wie bisher. Hat der neue Klub schon einen eigenen Befund, gilt der.
    if (!teamId || aktuell.some((e) => e.playerId === entry.playerId && e.teamId === teamId && e.injuryStatus !== "healthy")) continue;
    aktuell = updateAvailability(aktuell, { ...entry, teamId });
  }
  return aktuell;
}

function stelleVerletzungsstatusVorDemSpieltagHer(
  entries: PlayerAvailabilityStateRecord[],
  matchdayId: string,
): PlayerAvailabilityStateRecord[] {
  // Dieselbe Bedingung wie Pass 1 in `restorePreMatchdayAvailability`: der abschliessende Commit von
  // Spieltag N stellt eine Sperre, die bis N lief, auf "recovering". Fuer N selbst war er gesperrt.
  // Vor diesem Commit gibt es den Zustand nicht, die Ruecknahme ist also immer gefahrlos.
  return entries.map((entry) =>
    entry.injuryStatus === "recovering" &&
    entry.injuryUntilMatchday === matchdayId &&
    entry.injuredAtMatchdayId &&
    entry.injuredAtMatchdayId !== matchdayId
      ? { ...entry, injuryStatus: "injured" as const }
      : entry,
  );
}

/**
 * Verfuegbarkeits-Sicht fuer einen schon KOMPLETT GEBUCHTEN Spieltag (18.12., Spieltag 9: ein KI-Team mit 10 von 10 spielfaehigen Spielern
 * galt nach der Buchung als „4 von 5 Hockeyspielern“). Der abschliessende Commit stellt eine Sperre, die bis zu diesem Spieltag lief, auf
 * "recovering"; ein Rueckblick auf den gebuchten Spieltag (Vorschau, Bereitschaft) zaehlte den Gesperrten deshalb als verfuegbar und
 * verlangte eine Aufstellung, die es nie geben konnte. Hier: der Stand VOR dem Commit (wie in `ermittleVerletzungsgesperrteAmSpieltag`).
 * Offener oder nur halb gebuchter Spieltag: der Spielstand bleibt unveraendert.
 */
export function mitVerletzungsstandVorGebuchtemSpieltag(gameState: GameState, matchdayId: string | null | undefined): GameState {
  if (!matchdayId || !gameState.seasonState?.playerAvailabilityState?.length) return gameState;
  if (!isMatchdayFullyCommitted(gameState, matchdayId)) return gameState;
  const hergestellt = stelleVerletzungsstatusVorDemSpieltagHer(gameState.seasonState.playerAvailabilityState, matchdayId);
  return { ...gameState, seasonState: { ...gameState.seasonState, playerAvailabilityState: hergestellt } };
}

/**
 * `teamId::playerId` aller Spieler, die an `matchdayId` wegen einer Verletzung aus einem VORSPIELTAG
 * oder wegen einer Kartensperre gesperrt sind. Wer sich AN diesem Spieltag verletzt, gehoert nicht dazu (er ist gelaufen). Stabil
 * ueber D1-Teil-Commit und Abschluss-Commit (s. `stelleVerletzungsstatusVorDemSpieltagHer`). Liest nur
 * `playerAvailabilityState`; ohne eingetragene Verletzung ist die Menge leer und nichts wird gerechnet.
 */
export function ermittleVerletzungsgesperrteAmSpieltag(
  gameState: GameState,
  matchdayId: string | null | undefined,
): Set<MatchdayInjuryRollKey> {
  // Je Aufstellung und Seite gefragt: im Rechen-Merker-Block (Wertung, Arena-Vorlauf) einmal je Spielstand. Kopie, damit kein Aufrufer die gemerkte Menge aendert.
  return new Set(gemerktJe("verletzungs-gesperrte", gameState, matchdayId ?? "", () => rechneVerletzungsgesperrte(gameState, matchdayId)));
}

function rechneVerletzungsgesperrte(
  gameState: GameState,
  matchdayId: string | null | undefined,
): Set<MatchdayInjuryRollKey> {
  const gesperrt = new Set<MatchdayInjuryRollKey>();
  const eintraege = gameState.seasonState?.playerAvailabilityState ?? [];
  if (!matchdayId || !gameState.season?.matchdayIds) return gesperrt;
  const kandidaten = eintraege.filter(
    (entry) =>
      (entry.injuryStatus === "injured" || entry.injuryStatus === "recovering") &&
      entry.injuredAtMatchdayId != null &&
      entry.injuredAtMatchdayId !== matchdayId,
  );
  // KARTEN-SPERRE: unabhaengig vom Verletzungsstatus. Ohne diesen Zweig fehlte ein gesunder Gesperrter hier, und ein Genesender mit Sperre fiel
  // mit der D1-Buchung ("recovering" wird "healthy") wieder aus der Menge -- der Arena-Vorlauf von Disziplin 2 passte dann nicht mehr.
  for (const sperre of gameState.seasonState?.kartenKonto?.sperren ?? []) {
    if (!sperreFuer(gameState, sperre.spielerId, matchdayId)) continue;
    const team = getRosterTeamForPlayer(gameState, sperre.spielerId);
    if (team) gesperrt.add(buildMatchdayUseKey(team, sperre.spielerId));
  }
  // VERWEIGERUNG wegen eines Leidens: wie die Kartensperre unabhaengig vom Verletzungsstatus.
  for (const v of gameState.seasonState?.leidenStand?.verweigert ?? []) {
    if (v.matchdayId === matchdayId && verweigertAmSpieltag(gameState, v.playerId, v.teamId, matchdayId)) gesperrt.add(buildMatchdayUseKey(v.teamId, v.playerId));
  }
  if (kandidaten.length === 0) return gesperrt;
  const hergestellt: GameState = {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      playerAvailabilityState: stelleVerletzungsstatusVorDemSpieltagHer(eintraege, matchdayId),
    },
  };
  const jeSpieler = new Map<string, typeof eintraege>();
  for (const entry of hergestellt.seasonState.playerAvailabilityState ?? []) {
    const liste = jeSpieler.get(entry.playerId);
    if (liste) liste.push(entry);
    else jeSpieler.set(entry.playerId, [entry]);
  }
  for (const entry of kandidaten) {
    // Gesperrt wird unter dem Team, bei dem der Spieler JETZT im Kader steht (Teamwechsel eines Verletzten).
    const aktuellesTeam = getRosterTeamForPlayer(hergestellt, entry.playerId) ?? entry.teamId;
    const view = getPlayerAvailabilityView(hergestellt, entry.playerId, aktuellesTeam, matchdayId, { matchdayBookkeeping: true, eintraegeDesSpielers: jeSpieler.get(entry.playerId) ?? [] });
    if (view.isUnavailable) gesperrt.add(buildMatchdayUseKey(aktuellesTeam, entry.playerId));
  }
  return gesperrt;
}

/** So viele Spieler muss ein Team im Playoff stellen können, sonst treten auch Gesperrte an. */
const PLAYOFF_MIN_EINSATZFAEHIG = 6;

/**
 * PLAYOFF (22.12.): ein Extra-Spieltag mit derselben Verletzungsregel wie jeder andere (Wurf je Einsatz, Sperre aus Vorspieltagen).
 * Nur Sicherung: kann ein Team sonst nicht antreten, spielen auch seine Gesperrten.
 */
export function ermittlePlayoffVerletzungsstand(
  gameState: GameState,
  saveId: string,
  matchdayId: string,
  teamIds: readonly string[],
): ArenaVerletzungsstand {
  const stand = ermittleSpieltagsVerletzungsstand({
    gameState: playoffSicht(gameState, matchdayId),
    saveId,
    seasonId: gameState.season.id,
    matchdayId,
  });
  const heuteVerletzt = new Set<MatchdayInjuryRollKey>();
  const gesperrt = new Set<MatchdayInjuryRollKey>();
  for (const teamId of teamIds) {
    const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => buildMatchdayUseKey(teamId, r.playerId));
    const genug = kader.filter((key) => !stand.gesperrt.has(key)).length >= PLAYOFF_MIN_EINSATZFAEHIG;
    for (const key of kader) {
      if (stand.heuteVerletzt.has(key)) heuteVerletzt.add(key);
      if (genug && stand.gesperrt.has(key)) gesperrt.add(key);
    }
  }
  return stand.momente ? { heuteVerletzt, gesperrt, momente: stand.momente } : { heuteVerletzt, gesperrt };
}

export function ermittleArenaVerletzungsstand(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string | null | undefined;
}): ArenaVerletzungsstand {
  const { gameState, saveId, seasonId, matchdayId } = input;
  if (!matchdayId || !gameState.season?.matchdayIds || !gameState.seasonState) return LEERER_ARENA_VERLETZUNGSSTAND;
  if (istPlayoffSpieltagId(matchdayId)) return ermittlePlayoffVerletzungsstand(gameState, saveId, matchdayId, gameState.teams.map((t) => t.teamId));
  return ermittleSpieltagsVerletzungsstand({ gameState, saveId, seasonId, matchdayId });
}

/**
 * Die Momente eines Spieltags: offene Spieltage aus dem Wurf, gebuchte aus den Ereignissen (die gebuchte Wahrheit; ein Wurf könnte sich nach dem Spieltag
 * durch neue Gesundheit oder Training verschieben). Nach einem Teil-Commit (nur D1) ergänzt der Wurf, was noch nicht gebucht ist.
 */
function sammleMomente(input: {
  gameState: GameState;
  seasonId: string;
  matchdayId: string;
  rollMap: MatchdayInjuryRollMap;
  isMatchdayReplay: boolean;
  momente: Map<MatchdayInjuryRollKey, ArenaVerletzungsPlan>;
}): void {
  const { gameState, seasonId, matchdayId, rollMap, isMatchdayReplay, momente } = input;
  const ganzGebucht = isMatchdayReplay && getAlreadyAppliedMatchdaySide(gameState, seasonId, matchdayId) === "d2";
  if (!ganzGebucht) {
    for (const [key, vorfall] of VORFAELLE_JE_ROLLMAP.get(rollMap) ?? []) {
      if (vorfall.plan) momente.set(key, vorfall.plan);
    }
  }
  const disziplinFuerSeite = disziplinJeSeite(gameState, matchdayId);
  const angeschlossen = momentDisziplinenFuer(gameState, matchdayId);
  const seitenJeSpieler = new Map(
    collectMatchdayUses(gameState, seasonId, matchdayId).map((use) => [buildMatchdayUseKey(use.teamId, use.playerId), use.seiten] as const),
  );
  for (const event of gameState.seasonState.injuryEvents ?? []) {
    if (event.seasonId !== seasonId || event.matchdayId !== matchdayId || event.result !== "injured") continue;
    if (!event.schwere || !event.ursache || event.ursache === "training" || event.moment == null || !event.disziplinId || !angeschlossen.has(event.disziplinId)) continue;
    const key = buildMatchdayUseKey(event.teamId, event.playerId);
    const wurf: VerletzungsMomentWurf = {
      disziplinId: event.disziplinId,
      ab: event.moment,
      faktor: NACH_DEM_MOMENT[event.schwere],
      name: event.diagnose ?? "",
      schwere: event.schwere,
      ursache: event.ursache,
    };
    momente.set(key, planFuerSpieler(wurf, seitenJeSpieler.get(key) ?? [], disziplinFuerSeite, angeschlossen));
  }
}

function ermittleSpieltagsVerletzungsstand(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
}): ArenaVerletzungsstand {
  const { gameState, saveId, seasonId, matchdayId } = input;
  const gesperrt = ermittleVerletzungsgesperrteAmSpieltag(gameState, matchdayId);
  const hatEntwurf = (gameState.seasonState.lineupDrafts ?? []).some(
    (draft) => draft.seasonId === seasonId && draft.matchdayId === matchdayId && draft.entries.length > 0,
  );
  const heuteVerletzt = new Set<MatchdayInjuryRollKey>();
  const momente = new Map<MatchdayInjuryRollKey, ArenaVerletzungsPlan>();
  if (hatEntwurf) {
    const isMatchdayReplay = (gameState.seasonState.matchdayResults ?? []).some(
      (result) => result.saveId === saveId && result.seasonId === seasonId && result.matchdayId === matchdayId,
    );
    const gebuchteWuerfe = new Map<MatchdayInjuryRollKey, InjuryEventRecord["result"]>();
    for (const event of gameState.seasonState.injuryEvents ?? []) {
      if (event.seasonId !== seasonId || event.matchdayId !== matchdayId) continue;
      gebuchteWuerfe.set(buildMatchdayUseKey(event.teamId, event.playerId), halbiertAmSpieltag(event) ? "injured" : "healthy");
    }
    const rollMap = buildMatchdayInjuryRollMap({ gameState, saveId, seasonId, matchdayId, isMatchdayReplay });
    if (verletzungsMomentAktivFuer(gameState, matchdayId)) {
      sammleMomente({ gameState, seasonId, matchdayId, rollMap, isMatchdayReplay, momente });
    }
    for (const [key, roll] of rollMap.entries()) {
      if (!momente.has(key) && (gebuchteWuerfe.get(key) ?? roll.result) === "injured") heuteVerletzt.add(key);
    }
  }
  if (heuteVerletzt.size === 0 && gesperrt.size === 0 && momente.size === 0) return LEERER_ARENA_VERLETZUNGSSTAND;
  return momente.size > 0 ? { heuteVerletzt, gesperrt, momente } : { heuteVerletzt, gesperrt };
}

function buildInjuryEventId(input: {
  saveId: string;
  seasonId: string;
  matchdayId: string;
  teamId: string;
  playerId: string;
}) {
  return `injury-event__${input.saveId}__${input.seasonId}__${input.matchdayId}__${input.teamId}__${input.playerId}`;
}

function rehaStufeFeld(gameState: GameState, teamId: string, dauer: number): { rehaStufe?: number } {
  if (dauer <= SPANNE_GENAU_BIS) return {};
  const stufe = getFacilityLevel(getTeamFacilityState(gameState, teamId), "recovery_center");
  return stufe > 0 ? { rehaStufe: stufe } : {};
}

function buildInjuryHighlight(event: InjuryEventRecord, playerName: string, matchdayResultId: string) {
  const dauerText = spanneText(
    restSpanne({
      dauer: event.unavailableForMatchdays ?? 1,
      vergangen: 0,
      schluessel: `${event.seasonId}::${event.playerId}::${event.matchdayId}`,
      rehaStufe: event.rehaStufe,
    }),
  );
  return {
    id: `discipline-highlight__${matchdayResultId}__injury_event__${event.teamId}__${event.playerId}`,
    matchdayResultId,
    disciplineId: null,
    highlightType: "injury_event" as const,
    teamId: event.teamId,
    playerId: event.playerId,
    relatedTeamId: null,
    importanceScore: event.result === "injured" ? 72 : 18,
    shortSummary:
      event.result === "injured"
        ? event.ursache === "einsatz" && event.art && event.schwere
          ? `${playerName} verletzt sich: ${event.diagnose ?? ARTEN[event.art as keyof typeof ARTEN]?.name ?? event.art}, ${SCHWERE_NAME[event.schwere]}, ${dauerText} Ausfall.`
          : event.ursache === "training"
            ? `${playerName} verletzt sich beim harten Training: ${event.diagnose}, ${dauerText} Ausfall.`
          : event.diagnose
            ? `${playerName} verletzt sich nach Überlastung: ${event.diagnose}.`
            : `${playerName} verletzt sich nach Überlastung.`
        : `${playerName} übersteht den Injury-Risk-Roll.`,
    payload: {
      fatigueBefore: event.fatigueBefore,
      riskPercent: event.riskPercent,
      roll: event.roll,
      result: event.result,
      unavailableUntil: event.unavailableUntil,
      source: event.source,
    },
    createdAt: event.timestamp,
  };
}

/**
 * Bis zu welcher Disziplin-Seite hat ein FRUEHERER Apply dieses Spieltags die Ausdauer
 * schon fortgeschrieben?
 *
 * Der Spielstand sagt es selbst: Fuer jeden eingesetzten (und verfuegbaren) Spieler legt
 * `applyFatigueAndInjuryAfterMatchday` einen Verletzungswurf als `injuryEvent` ab, und die
 * Events eines Spieltags werden bei jedem Commit komplett ersetzt. Wer also fuer diesen
 * Spieltag ein Event hat, hat seine Belastung bereits aufgeschrieben bekommen.
 *
 * Traegt kein einziger Spieler, der NUR in D2 laeuft, ein Event, dann kam der bisherige
 * Stand aus einem reinen D1-Commit — und nur dessen Belastung darf zurueckgenommen werden.
 * Ohne Events (Alt-Spielstand, gekappte Historie) bleibt es beim bisherigen Verhalten
 * „ganzer Spieltag".
 */
function getAlreadyAppliedMatchdaySide(
  gameState: GameState,
  seasonId: string,
  matchdayId: string,
): "d1" | "d2" {
  const bookedKeys = new Set(
    (gameState.seasonState.injuryEvents ?? [])
      .filter((event) => event.seasonId === seasonId && event.matchdayId === matchdayId)
      .map((event) => `${event.teamId}::${event.playerId}`),
  );
  if (bookedKeys.size === 0) {
    return "d2";
  }
  const d1Keys = new Set(
    collectMatchdayUses(gameState, seasonId, matchdayId, "d1").map((use) => `${use.teamId}::${use.playerId}`),
  );
  const d2OnlyKeys = collectMatchdayUses(gameState, seasonId, matchdayId, "d2")
    .map((use) => `${use.teamId}::${use.playerId}`)
    .filter((key) => !d1Keys.has(key));
  return d2OnlyKeys.some((key) => bookedKeys.has(key)) ? "d2" : "d1";
}

/**
 * Wer laeuft an diesem Spieltag noch, ist aber auf der schon gebuchten Seite nicht dabei?
 *
 * Sein Spieltag ist NICHT vorbei: Nach dem D1-Commit steht D2 noch aus. Erholung waere
 * hier falsch (er hat sich nicht ausgeruht, er ist noch nicht gelaufen) und Belastung
 * ebenso (die kommt mit seiner eigenen Disziplin). Er bleibt deshalb unangetastet, bis
 * seine Seite gebucht wird — und braucht dann auch keine Ruecknahme.
 *
 * Nebenbei loest das die Klemmung an der Null: Ein frischer Spieler (Ausdauer 0) rutschte
 * beim D1-Commit auf 0 (Erholung, geklemmt), und keine Ruecknahme der Welt kann daraus
 * spaeter wieder seinen echten Ausgangswert machen.
 */
function collectPendingLaterSideKeys(
  gameState: GameState,
  seasonId: string,
  matchdayId: string,
  committedSide: "d1" | "d2",
): Set<string> {
  if (committedSide === "d2") {
    return new Set<string>();
  }
  const committedKeys = new Set(
    collectMatchdayUses(gameState, seasonId, matchdayId, committedSide).map(
      (use) => `${use.teamId}::${use.playerId}`,
    ),
  );
  return new Set(
    collectMatchdayUses(gameState, seasonId, matchdayId, "d2")
      .map((use) => `${use.teamId}::${use.playerId}`)
      .filter((key) => !committedKeys.has(key)),
  );
}

/**
 * Rekonstruiert den VOR-Spieltags-Stand der Fatigue (Ausdauer) je Spieler für einen
 * forceReplace-Re-Apply desselben Spieltags.
 *
 * Hintergrund (Idempotenz): Der erste Apply von Spieltag N schreibt den NACH-Spieltags-Wert
 * in `playerAvailabilityState` — Einsatz-Spieler: +Load, Bank/verletzt: -Recovery. Ein
 * `forceReplace`-Re-Apply bekommt genau diesen bereits fortgeschriebenen Stand herein.
 * Ohne Korrektur käme der Load/die Recovery ein zweites Mal drauf (F + 2*Load bzw. doppelte
 * Erholung). Diese Funktion macht den Delta von Spieltag N rückgängig, sodass Roll,
 * event.fatigueBefore und availability.fatigue exakt wie beim ersten Apply herauskommen.
 *
 * Beim NORMALEN Vorrücken (distinct matchdays, isMatchdayReplay=false) wird der State
 * unverändert (identische Referenz) zurückgegeben -> byte-identisches Verhalten des
 * Standard-Sim-Pfades.
 */
function restorePreMatchdayAvailability(input: {
  gameState: GameState;
  seasonId: string;
  matchdayId: string;
  isMatchdayReplay: boolean;
}): GameState {
  if (!input.isMatchdayReplay) {
    return input.gameState;
  }
  const { seasonId, matchdayId } = input;
  // Wurde nach diesem Spieltag schon die Pause gebucht (Belastungsregel v2, Spieltag 10), steht das
  // Konto auf dem Stand NACH der Pause. Zuerst exakt auf den gespeicherten Vor-Pausen-Stand zurück —
  // eine Rücknahme über „+ Erholung“ wäre an der 0 geklemmt falsch —, dann wie immer den Spieltag.
  const gameState = undoBelastungsPause(input.gameState, seasonId, matchdayId);
  const currentAvailability = gameState.seasonState.playerAvailabilityState ?? [];
  if (currentAvailability.length === 0) {
    return gameState;
  }
  // Key -> intensity, so the inversion subtracts the SAME intensity-scaled load the first apply
  // added. Without this the replay would over/under-subtract and break idempotency.
  //
  // ENTSCHEIDEND IST DIE SEITE, DIE SCHON GEBUCHT IST — nicht der ganze Spieltag. Die Arena
  // bucht je Disziplin: Der D1-Commit gibt NUR den D1-Spielern Belastung, alle uebrigen
  // (auch die, die gleich in D2 laufen) bekommen Erholung. Der D2-Commit setzt danach auf
  // den Vor-Spieltags-Stand zurueck. Nahm die Ruecknahme den ganzen Spieltag als Einsatz an,
  // zog sie den D2-Spielern eine Last ab, die ihnen nie aufgeschrieben worden war — und
  // ihre bereits abgezogene Erholung blieb zusaetzlich stehen. Ergebnis: Der D2-Spieler ging
  // mit `F - Erholung` statt `F` in seinen Verletzungswurf, also rund 35-40 Ausdauerpunkte zu
  // frisch. Unter der Schutzzone (Risiko 0 % bis 25) heisst das: kein Wurf trifft mehr, kein
  // Same-Day-Malus, keine Verletzung. Im echten Spielstand exakt so gemessen: 1398 D2-Wuerfe,
  // 0 Verletzungen, mittlere `fatigueBefore` 12,1 gegen 24,5 auf D1.
  const appliedThroughSide = getAlreadyAppliedMatchdaySide(gameState, seasonId, matchdayId);
  const usedByKey = new Map<string, MatchdayUse>(
    collectMatchdayUses(gameState, seasonId, matchdayId, appliedThroughSide).map(
      (use) => [`${use.teamId}::${use.playerId}`, use] as const,
    ),
  );
  // Wer erst auf der NOCH OFFENEN Seite laeuft, wurde vom bisherigen Commit gar nicht
  // angefasst (siehe `collectPendingLaterSideKeys`) — an ihm gibt es folglich auch nichts
  // zurueckzunehmen.
  const pendingLaterSideKeys = collectPendingLaterSideKeys(gameState, seasonId, matchdayId, appliedThroughSide);

  // Pass 1: Den einzigen Verletzungs-Status-Wechsel, den der Recovery-Loop an Spieltag N
  // vornimmt ("injured" -> "recovering", wenn `injuryUntilMatchday === matchdayId`),
  // zurücksetzen. Nur so entspricht die Unavailable-Klassifikation exakt dem ersten Apply
  // und die Fatigue-Inversion trifft denselben Zweig (Load vs. Recovery). Spieler, die AN
  // Spieltag N verletzt wurden (injuredAtMatchdayId === matchdayId, until = nächster
  // Spieltag), bleiben unangetastet: sie waren an N nicht unavailable und werden vom
  // Einsatz-Loop identisch neu erzeugt.
  const restoredInjuryRecords = currentAvailability.map((entry) => {
    if (
      entry.injuryStatus === "recovering" &&
      entry.injuryUntilMatchday === matchdayId &&
      entry.injuredAtMatchdayId &&
      entry.injuredAtMatchdayId !== matchdayId
    ) {
      return { ...entry, injuryStatus: "injured" as const };
    }
    return entry;
  });
  const restoredGameState: GameState = {
    ...gameState,
    seasonState: { ...gameState.seasonState, playerAvailabilityState: restoredInjuryRecords },
  };

  // Pass 2: Fatigue-Delta je Spieler invertieren, basierend auf der (rekonstruierten)
  // Klassifikation des ersten Apply. Die Klemmung auf [0,100] ist unter der Inversion
  // idempotent: clamp(clamp(F + Load) - Load) == clamp(F + Load) und
  // clamp(clamp(F - Rec) + Rec) == clamp(F - Rec).
  const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
  const nextAvailability = restoredInjuryRecords.map((entry) => {
    if (!isActiveRosterPlayer(gameState, entry.playerId, entry.teamId)) {
      return entry;
    }
    const player = playerById.get(entry.playerId);
    if (!player) {
      return entry;
    }
    const view = getPlayerAvailabilityView(restoredGameState, entry.playerId, entry.teamId, matchdayId, {
      matchdayBookkeeping: true,
    });
    const useKey = `${entry.teamId}::${entry.playerId}`;
    const wasUsedLoop = usedByKey.has(useKey) && !view.isUnavailable;
    if (wasUsedLoop) {
      // Einsatz-Spieler: erster Apply hat den NETTO-Delta gerechnet (Last, intensitätsskaliert,
      // abzüglich der aktiven Erholung) -> denselben Delta zurücknehmen. Über
      // `getPlayerMatchdayFatigueDelta` ist das per Konstruktion dieselbe Zahl, auch wenn der
      // Schalter zwischendurch umgelegt würde.
      const use = usedByKey.get(useKey) ?? { intensity: "normal" as const, slots: [] };
      return {
        ...entry,
        fatigue: clampFatigue(
          entry.fatigue -
            getPlayerMatchdayFatigueDelta({ gameState, player, teamId: entry.teamId, use }),
        ),
      };
    }
    if (pendingLaterSideKeys.has(useKey) && !view.isUnavailable) {
      // Startet erst auf der offenen Seite: unangetastet stehen gelassen, also auch nichts
      // zurueckzunehmen. Er steht bereits auf dem Vor-Spieltags-Wert.
      return entry;
    }
    // Bank oder verletzt/unavailable: erster Apply hat Recovery abgezogen -> wieder aufaddieren.
    const recovery = calculatePlayerRecovery(gameState, entry.teamId, player.trainingMode);
    const recoveryValue = view.isUnavailable ? recovery.injuryRecovery : recovery.normalRecovery;
    return { ...entry, fatigue: clampFatigue(entry.fatigue + recoveryValue) };
  });

  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, playerAvailabilityState: nextAvailability },
  };
}

export function applyFatigueAndInjuryAfterMatchday(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  matchdayResultId: string;
  timestamp: string;
  injuryRehearsal?: InjuryRehearsalOptions | null;
  precomputedInjuryRolls?: MatchdayInjuryRollMap | null;
  /**
   * forceReplace-Re-Apply desselben Spieltags: macht den bereits persistierten Fatigue-Delta
   * von Spieltag N rückgängig, bevor Load/Recovery neu angewandt werden. Standard-Vorrücken
   * (distinct matchdays) lässt dieses Flag weg -> unverändertes Verhalten.
   */
  isMatchdayReplay?: boolean;
  /**
   * Bis zu welcher Disziplin-Seite gebucht wurde (siehe `collectMatchdayUses`). Nach
   * einem D1-Commit traegt nur die D1-Belastung; der D2-Commit setzt zurueck und wendet
   * beide Seiten an. Ohne Angabe: ganzer Spieltag wie bisher.
   */
  commitThroughSide?: "d1" | "d2";
  /** VERLETZUNG ALS MOMENT (23.12.): was die Arena dazu erlebt hat (Disziplin-Zeilen der Vorschau); ergaenzt Verursacher und Art am Ereignis. */
  arenaVorfaelle?: ReadonlyArray<{ disciplineId: string; verletzungen?: readonly ArenaVorfall[] | null }> | null;
}): {
  gameState: GameState;
  injuryEvents: InjuryEventRecord[];
  /**
   * Spieler, die diese (Teil-)Buchung GAR NICHT angefasst hat, weil sie erst auf der noch
   * offenen Disziplin-Seite antreten: weder Last noch Erholung, und damit steht ihre
   * `player.fatigue` noch auf dem Vor-Spieltags-Wert statt auf reiner Match-Fatigue.
   * `accumulateMatchdayTrainingProgress` MUSS sie deshalb ueberspringen — siehe dort.
   */
  deferredPlayerIds: Set<string>;
} {
  const gameState = restorePreMatchdayAvailability({
    gameState: input.gameState,
    seasonId: input.seasonId,
    matchdayId: input.matchdayId,
    isMatchdayReplay: Boolean(input.isMatchdayReplay),
  });
  const usedPlayers = collectMatchdayUses(
    gameState,
    input.seasonId,
    input.matchdayId,
    input.commitThroughSide ?? "d2",
  );
  const usedPlayerKeys = new Set(usedPlayers.map((use) => `${use.teamId}::${use.playerId}`));
  // Wer erst in der noch offenen Disziplin antritt, bleibt bei dieser Teil-Buchung komplett
  // aussen vor: keine Last (die kommt mit seiner Seite) und KEINE Erholung (er hat sich nicht
  // ausgeruht, er ist noch nicht gelaufen). So steht er beim naechsten Commit noch exakt auf
  // seinem Vor-Spieltags-Wert, und sein Verletzungswurf findet auf der richtigen Ausdauer statt.
  const pendingLaterSideKeys = collectPendingLaterSideKeys(
    gameState,
    input.seasonId,
    input.matchdayId,
    input.commitThroughSide ?? "d2",
  );
  const nextMatchdayId = getNextMatchdayId(gameState, input.matchdayId);
  // VERLETZUNGS_FOLGEN (V1): Einsatzverletzung neben der Ausdauerverletzung. Ohne Stempel `neu` (alte Spielstaende, Rueckweg, Notbremse) bleibt jede Zeile unten bit-identisch zu vorher.
  const folgenAktiv = verletzungsFolgenAktivFuer(gameState, input.matchdayId);
  // REHA_VERLETZUNG: Reha-Stufe (mal Zustand) senkt Chance und Dauer der Einsatzverletzung relativ. Nur mit Stempel `rehaVerletzung` = "neu".
  const rehaMinderungFuer = rehaLeser(gameState, input.matchdayId);
  const disziplinFuerSeite = folgenAktiv ? disziplinJeSeite(gameState, input.matchdayId) : () => null;
  // VERLETZUNG ALS MOMENT: Einsatzwurf und Moment kommen aus dem Wurf des ganzen Spieltags, damit D1-Teil-Buchung, Vorschau und Arena dasselbe sehen.
  const momentAktiv = verletzungsMomentAktivFuer(gameState, input.matchdayId);
  const injuryRollMap =
    input.precomputedInjuryRolls ??
    buildMatchdayInjuryRollMap({
      gameState,
      saveId: input.saveId,
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      injuryRehearsal: input.injuryRehearsal,
    });
  let nextAvailability = verfuegbarkeitDesAktuellenKaders(gameState);
  const nextPlayers = gameState.players.map((player) => ({ ...player }));
  const playerIndexById = new Map(nextPlayers.map((player, index) => [player.id, index] as const));
  const playerNameById = new Map(gameState.players.map((player) => [player.id, player.name] as const));
  const newEvents: InjuryEventRecord[] = [];
  const vorfaelle = momentAktiv ? VORFAELLE_JE_ROLLMAP.get(injuryRollMap) : undefined;
  // Wird genau dort gefuellt, wo der Recovery-Loop einen Spieler der offenen Seite auslaesst —
  // nicht aus `pendingLaterSideKeys` abgeleitet, denn ein verletzter Spieler aus dieser Menge
  // bekommt sehr wohl seine Erholung und ist damit NICHT ausgelassen.
  const deferredPlayerIds = new Set<string>();
  // Wer zu Beginn dieser Buchung gesperrt war, ist an diesem Spieltag NICHT gelaufen — auch wenn
  // der Erholungs-Loop ihn gleich auf `recovering` stellt (letzter Sperr-Spieltag). Der Einsatz-
  // Loop darf ihn deshalb nicht ueber die frisch geschriebene Verfuegbarkeit wieder "einsatzfaehig"
  // sehen: sonst bekaeme ein gesperrter Spieler, der noch im Entwurf steht, Last UND einen
  // Verletzungswurf (Saisontest 02.11.: Brunhilde, V-V, verletzte sich am Sperr-Spieltag erneut).
  // Die Roll-Map (`buildMatchdayInjuryRollMap`) und die Rueckrechnung (`restorePreMatchdayAvailability`)
  // klassifizieren ihn ebenfalls am Vor-Buchungs-Stand als gesperrt.
  const unavailableAtStartKeys = new Set<string>();

  for (const roster of gameState.rosters) {
    const playerIndex = playerIndexById.get(roster.playerId);
    if (playerIndex == null) continue;
    const player = nextPlayers[playerIndex];
    const usedKey = `${roster.teamId}::${roster.playerId}`;
    const view = getPlayerAvailabilityView(
      { ...gameState, players: nextPlayers, seasonState: { ...gameState.seasonState, playerAvailabilityState: nextAvailability } },
      roster.playerId,
      roster.teamId,
      input.matchdayId,
      { matchdayBookkeeping: true },
    );
    if (view.isUnavailable) unavailableAtStartKeys.add(usedKey);
    // Einsatz-Spieler werden hier weiterhin übersprungen — ihre Erholung ist nicht die volle
    // Bank-Erholung, sondern der aktive Anteil, und der wird unten im Einsatz-Loop VERRECHNET
    // (`getPlayerMatchdayFatigueDelta`), nicht hier als eigener Abzug gebucht. Zwei Buchungen für
    // denselben Spieltag würden dem Wurf und dem Konto verschiedene Zahlen geben.
    if (usedPlayerKeys.has(usedKey) && !view.isUnavailable) continue;
    if (pendingLaterSideKeys.has(usedKey) && !view.isUnavailable) {
      deferredPlayerIds.add(roster.playerId);
      continue;
    }
    const recovery = calculatePlayerRecovery(gameState, roster.teamId, player.trainingMode);
    const currentFatigue = getPlayerCurrentFatigue(
      { ...gameState, players: nextPlayers, seasonState: { ...gameState.seasonState, playerAvailabilityState: nextAvailability } },
      player,
      roster.teamId,
    );
    const recoveryValue = view.isUnavailable ? recovery.injuryRecovery : recovery.normalRecovery;
    const fatigueAfterRecovery = clampFatigue(currentFatigue - recoveryValue);
    /**
     * DIE SPERRE ENDET MIT DEM SPIELTAG, NICHT MIT SEINER ERSTEN DISZIPLIN.
     *
     * `injured -> recovering` am letzten Sperr-Spieltag (`injuryUntilMatchday === matchdayId`) ist
     * richtig, sobald dieser Spieltag KOMPLETT gebucht ist. Die Arena bucht aber nach D1 ein
     * Teil-Ergebnis (`commitThroughSide: "d1"`) — und genau dieser Teil-Commit stellte den Status
     * schon um. Ab da sah jede Verfuegbarkeitspruefung den noch gesperrten Spieler fuer D2 als
     * einsatzfaehig (`isUnavailableInLaterMatchday` verlangt `injured`): Kontext-Loader, KI-Batch,
     * Frischepruefung.
     *
     * SAISONTEST-FUND 02.11. (Battle Mode VW): die KI rechnete im D2-Commit die Aufstellungen
     * duenner Kader neu und stellte so am Vortag Verletzte in D2 auf — 35 gesperrte Plaetze an den
     * Spieltagen 12, 17 und 19, gewertet u. a. Grok-Na (Z-H, Sp. 17), Moonga und Brunhilde (V-V,
     * Sp. 19; Brunhilde verletzte sich am Sperr-Spieltag sogar erneut). Die Score-Engine wertet
     * jeden Entwurfs-Eintrag, sie kennt keine Sperre — die Verfuegbarkeit MUSS also vorher stimmen.
     *
     * Nach einem Teil-Commit bleibt der Status deshalb `injured`; erst der Commit, der den
     * Spieltag abschliesst, stellt auf `recovering`. Die Rueckrechnung beim D2-Commit
     * (`restorePreMatchdayAvailability`, Pass 1) setzt ohnehin auf `injured` zurueck — sie findet
     * jetzt schlicht nichts mehr zu tun.
     */
    const sperreEndetMitDiesemCommit =
      view.injuryUntilMatchday === input.matchdayId && (input.commitThroughSide ?? "d2") === "d2";
    nextAvailability = updateAvailability(nextAvailability, {
      playerId: roster.playerId,
      teamId: roster.teamId,
      fatigue: fatigueAfterRecovery,
      injuryStatus: sperreEndetMitDiesemCommit ? "recovering" : view.injuryStatus,
      injuryUntilMatchday: view.injuryUntilMatchday,
      injuredAtSeasonId: view.injuredAtSeasonId,
      injuredAtMatchdayId: view.injuredAtMatchdayId,
      injuryReason: view.injuryReason,
      injuryRiskLastRoll: view.injuryRiskLastRoll,
    });
    nextPlayers[playerIndex] = { ...player, fatigue: fatigueAfterRecovery };
  }

  for (const use of usedPlayers) {
    const playerIndex = playerIndexById.get(use.playerId);
    if (playerIndex == null) continue;
    const player = nextPlayers[playerIndex];
    const availabilityView = getPlayerAvailabilityView(
      { ...gameState, players: nextPlayers, seasonState: { ...gameState.seasonState, playerAvailabilityState: nextAvailability } },
      use.playerId,
      use.teamId,
      input.matchdayId,
      { matchdayBookkeeping: true },
    );
    if (availabilityView.isUnavailable || unavailableAtStartKeys.has(buildMatchdayUseKey(use.teamId, use.playerId))) continue;

    const recovery = calculatePlayerRecovery(gameState, use.teamId, player.trainingMode);
    /**
     * ZWEI ZAHLEN, WEIL SIE ZWEI DINGE SIND — und genau hier trennt sich der Weg.
     *
     * `matchFatigueNachEinsatz` ist der KONTO-Stand nach diesem Spieltag: Konto + Netto-Delta des
     * Einsatzes (Last minus aktiver Erholung, siehe `getPlayerMatchdayFatigueDelta`), ohne
     * Trainingsschicht. Er wird nach dem Wurf in `playerAvailabilityState` UND in
     * `player.fatigue` zurueckgeschrieben, und die Trainingsschicht legt sich anschliessend
     * wieder darauf. Traege er sie schon, kaeme sie doppelt — der in
     * `matchday-training-accumulator.ts` beschriebene und gemessene Fehler.
     *
     * `risikoFatigue` ist, wie erschoepft der Spieler WIRKLICH in den Spieltag geht. Chris:
     * „Gesamt, ueberall" — Trainingslast soll auf das Verletzungsrisiko wirken, nicht nur
     * angezeigt werden. Der Wurf misst deshalb dagegen.
     */
    const matchFatigueNachEinsatz = clampFatigue(
      getPlayerCurrentFatigue(gameState, player, use.teamId) +
        getPlayerMatchdayFatigueDelta({ gameState, player, teamId: use.teamId, use }),
    );
    const risikoFatigue = clampFatigue(
      matchFatigueNachEinsatz + trainingsSchichtVorSpieltag(gameState, player, use.teamId, input.matchdayId),
    );
    const fatigueBeforeRoll = risikoFatigue;
    const roll =
      injuryRollMap.get(buildMatchdayUseKey(use.teamId, use.playerId)) ??
      resolveMatchdayInjuryRoll({
        saveId: input.saveId,
        seasonId: input.seasonId,
        matchdayId: input.matchdayId,
        playerId: use.playerId,
        fatigueBeforeRoll,
        injuryRehearsal: input.injuryRehearsal,
        quote: verletzungsQuoteWirksam(gameState, input.matchdayId),
      });
    /**
     * Ein gesunder Wurf ist eine BELASTUNGS-MESSUNG, kein Verletzungs-Datensatz — er bekommt die
     * Ausfall- und Genesungsfelder deshalb gar nicht erst. Sie standen dort ausnahmslos auf
     * `null` bzw. `1`, wurden von keiner Lesestelle je angesehen und kosteten im Live-Spielstand
     * 593 KB. Siehe `slimInjuryEvent` in `lib/persistence/save-payload-slimming.ts`, das
     * bestehende Spielstaende beim naechsten Speichern auf denselben Stand bringt.
     */
    const vorfall = vorfaelle?.get(buildMatchdayUseKey(use.teamId, use.playerId)) ?? null;
    let einsatz: Extract<EinsatzWurfErgebnis, { verletzt: true }> | null = null;
    if (momentAktiv && vorfaelle) {
      // Erst buchen, wenn die Seite des Treffers gelaufen ist.
      einsatz = vorfall?.einsatz && use.seiten.includes(vorfall.einsatz.seite) ? vorfall.einsatz : null;
    } else if (folgenAktiv) {
      einsatz = einsatzWurfFuer({
        gameState,
        saveId: input.saveId,
        seasonId: input.seasonId,
        matchdayId: input.matchdayId,
        use,
        health: player.attributeSheetStats?.health,
        erschoepfung: fatigueBeforeRoll,
        rehaMinderungPct: rehaMinderungFuer(use.teamId),
        disziplinFuerSeite,
        katalog: verletzungsKatalogFuer(gameState, input.matchdayId),
      });
    }
    const moment = vorfall?.moment ?? null;
    const verletzt = roll.result === "injured" || einsatz !== null;
    const ausdauerVerletzt = roll.result === "injured";
    const dauer = einsatz?.dauer ?? 1;
    const ende = einsatz ? ausfallEnde(gameState, input.matchdayId, dauer) : { bis: nextMatchdayId, ueberhang: 0 };
    const folgenFelder: Partial<InjuryEventRecord> =
      folgenAktiv && verletzt
        ? einsatz
          ? {
              ursache: "einsatz",
              schwere: einsatz.schwere,
              art: einsatz.art,
              diagnose: einsatz.diagnose,
              ...(ausdauerVerletzt && !moment ? {} : { ohneAbzug: true as const }),
              disziplinId: einsatz.disziplinId,
              moment: einsatz.moment,
              ...(ende.ueberhang > 0 ? { ueberhangSpieltage: ende.ueberhang } : {}),
            }
          : moment
            ? { ursache: moment.ursache, schwere: moment.schwere, diagnose: moment.name, ohneAbzug: true as const, disziplinId: moment.disziplinId, moment: moment.ab }
            : {
              ursache: "ausdauer",
              schwere: "leicht",
              disziplinId: disziplinFuerSeite(use.seiten[use.seiten.length - 1] ?? "d1"),
              diagnose: ausdauerDiagnose({
                saveId: input.saveId,
                seasonId: input.seasonId,
                matchdayId: input.matchdayId,
                playerId: use.playerId,
                disziplinId: disziplinFuerSeite(use.seiten[use.seiten.length - 1] ?? "d1"),
              }),
              moment: ausdauerMoment({ saveId: input.saveId, seasonId: input.seasonId, matchdayId: input.matchdayId, playerId: use.playerId }),
            }
        : {};
    // VERLETZUNG ALS MOMENT: Verursacher und Art des Moments aus der Arena-Rechnung derselben Disziplin.
    const erlebt =
      moment && folgenFelder.disziplinId
        ? input.arenaVorfaelle?.find((z) => z.disciplineId === folgenFelder.disziplinId)?.verletzungen?.find((v) => v.playerId === use.playerId)
        : null;
    const verursacher = erlebt?.verursacherId ? gameState.players.find((p) => p.id === erlebt.verursacherId) : null;
    const event: InjuryEventRecord = slimInjuryEvent({
      eventId: buildInjuryEventId({
        saveId: input.saveId,
        seasonId: input.seasonId,
        matchdayId: input.matchdayId,
        teamId: use.teamId,
        playerId: use.playerId,
      }),
      seasonId: input.seasonId,
      matchdayId: input.matchdayId,
      teamId: use.teamId,
      playerId: use.playerId,
      fatigueBefore: roll.fatigueBefore,
      riskPercent: roll.riskPercent,
      roll: roll.roll,
      result: verletzt ? "injured" : "healthy",
      unavailableForMatchdays: dauer,
      ...(verletzt ? rehaStufeFeld(gameState, use.teamId, dauer) : {}),
      unavailableUntil: verletzt ? ende.bis : null,
      normalRecovery: recovery.normalRecovery,
      injuryRecovery: verletzt ? recovery.injuryRecovery : null,
      fatigueAfterRecovery: null,
      source: roll.source,
      timestamp: input.timestamp,
      ...folgenFelder,
      ...(erlebt ? { vorfallArt: erlebt.art } : {}),
      ...(verursacher ? { verursacherId: verursacher.id, verursacherName: verursacher.name } : {}),
    });
    newEvents.push(event);
    if (verletzt) {
      const historyRecord = injuryEventToPlayerHistoryRecord(event, gameState);
      if (historyRecord) {
        nextPlayers[playerIndex] = appendPlayerInjuryHistory(nextPlayers[playerIndex], historyRecord);
      }
    }
    nextAvailability = updateAvailability(nextAvailability, {
      playerId: use.playerId,
      teamId: use.teamId,
      // Das KONTO bekommt den reinen Match-Stand — siehe die Begruendung an `risikoFatigue`.
      fatigue: matchFatigueNachEinsatz,
      injuryStatus: verletzt ? "injured" : availabilityView.injuryStatus === "recovering" ? "recovering" : "healthy",
      injuryUntilMatchday: verletzt ? ende.bis ?? undefined : availabilityView.injuryUntilMatchday,
      injuredAtSeasonId: verletzt ? input.seasonId : availabilityView.injuredAtSeasonId,
      injuredAtMatchdayId: verletzt ? input.matchdayId : availabilityView.injuredAtMatchdayId,
      injuryReason: verletzt ? (ausdauerVerletzt ? "fatigue_over_30_after_matchday_use" : "einsatz_verletzung") : availabilityView.injuryReason,
      injuryRiskLastRoll: roll,
    });
    // Ebenso `player.fatigue`: reine Match-Fatigue. Der Akkumulator legt die Trainingsschicht
    // direkt danach wieder darauf.
    nextPlayers[playerIndex] = { ...nextPlayers[playerIndex], fatigue: matchFatigueNachEinsatz };
  }

  // TRAININGSVERLETZUNG IM ALTER (Stempel `altersRisiko`): Hart trifft auch die Bank. Erst wenn der Spieltag ganz gebucht ist, nie im Playoff.
  // Bewusst ohne Blick auf den Stand von heute: eine wiederholte Buchung wuerfelt dasselbe Ereignis noch einmal.
  if ((input.commitThroughSide ?? "d2") === "d2" && !istPlayoffSpieltagId(input.matchdayId)) {
    for (const roster of gameState.rosters) {
      const playerIndex = playerIndexById.get(roster.playerId);
      if (playerIndex == null || unavailableAtStartKeys.has(buildMatchdayUseKey(roster.teamId, roster.playerId))) continue;
      const player = nextPlayers[playerIndex];
      const risiko = trainingsVerletzungsRisikoFuer(gameState, player, null, input.matchdayId);
      if (risiko <= 0) continue;
      const vorhanden = newEvents.findIndex((e) => e.playerId === roster.playerId && e.teamId === roster.teamId);
      if (vorhanden >= 0 && newEvents[vorhanden].result === "injured") continue;
      const fall = wuerfleTrainingsVerletzung(`${input.saveId}:${input.seasonId}:${input.matchdayId}:${roster.playerId}`, risiko);
      if (!fall) continue;
      // Ein Spielstand ohne Verletzungsfolgen kennt nur die eintaegige Verletzung.
      const dauerFall = folgenAktiv ? fall.dauer : 1;
      const ende = dauerFall > 1 ? ausfallEnde(gameState, input.matchdayId, dauerFall) : { bis: nextMatchdayId, ueberhang: 0 };
      const recovery = calculatePlayerRecovery(gameState, roster.teamId, player.trainingMode);
      const eintrag = nextAvailability.find((e) => e.playerId === roster.playerId && e.teamId === roster.teamId);
      const fatigue = eintrag?.fatigue ?? player.fatigue ?? 0;
      const event: InjuryEventRecord = slimInjuryEvent({
        eventId: buildInjuryEventId({ saveId: input.saveId, seasonId: input.seasonId, matchdayId: input.matchdayId, teamId: roster.teamId, playerId: roster.playerId }),
        seasonId: input.seasonId,
        matchdayId: input.matchdayId,
        teamId: roster.teamId,
        playerId: roster.playerId,
        fatigueBefore: vorhanden >= 0 ? newEvents[vorhanden].fatigueBefore : fatigue,
        riskPercent: round(risiko * 100, 2),
        roll: round(fall.wurf * 100, 2),
        result: "injured",
        ursache: "training",
        schwere: folgenAktiv ? fall.schwere : "leicht",
        diagnose: fall.diagnose,
        ohneAbzug: true,
        unavailableForMatchdays: dauerFall,
        ...rehaStufeFeld(gameState, roster.teamId, dauerFall),
        unavailableUntil: ende.bis,
        ...(ende.ueberhang > 0 ? { ueberhangSpieltage: ende.ueberhang } : {}),
        normalRecovery: recovery.normalRecovery,
        injuryRecovery: recovery.injuryRecovery,
        fatigueAfterRecovery: null,
        timestamp: input.timestamp,
      });
      if (vorhanden >= 0) newEvents[vorhanden] = event;
      else newEvents.push(event);
      const historyRecord = injuryEventToPlayerHistoryRecord(event, gameState);
      if (historyRecord) nextPlayers[playerIndex] = appendPlayerInjuryHistory(nextPlayers[playerIndex], historyRecord);
      nextAvailability = updateAvailability(nextAvailability, {
        ...eintrag,
        playerId: roster.playerId,
        teamId: roster.teamId,
        fatigue,
        injuryStatus: "injured",
        injuryUntilMatchday: ende.bis ?? undefined,
        injuredAtSeasonId: input.seasonId,
        injuredAtMatchdayId: input.matchdayId,
        injuryReason: "training_verletzung",
      });
    }
  }

  const injuryHighlights = newEvents
    .filter((event) => event.result === "injured")
    .map((event) => buildInjuryHighlight(event, playerNameById.get(event.playerId) ?? event.playerId, input.matchdayResultId));

  // DIE PAUSE NACH SPIELTAG 10 (Belastungsregel v2): erst wenn der Spieltag KOMPLETT gebucht ist.
  const pause = isBelastungsPauseNachSpieltag(gameState, input.matchdayId) && (input.commitThroughSide ?? "d2") === "d2"
    ? bucheBelastungsPause({
        gameState,
        seasonId: input.seasonId,
        matchdayId: input.matchdayId,
        availability: nextAvailability,
        players: nextPlayers,
      })
    : null;
  if (pause) {
    nextAvailability = pause.availability;
  }
  const bisherigePause = gameState.seasonState.belastungsPause;
  const naechstePause = pause
    ? pause.record
    : bisherigePause && bisherigePause.seasonId === input.seasonId && bisherigePause.nachMatchdayId === input.matchdayId
      ? null
      : bisherigePause;

  return {
    injuryEvents: newEvents,
    deferredPlayerIds,
    gameState: {
      ...gameState,
      players: pause ? pause.players : nextPlayers,
      seasonState: {
        ...gameState.seasonState,
        ...(naechstePause !== bisherigePause ? { belastungsPause: naechstePause } : {}),
        playerAvailabilityState: nextAvailability,
        injuryEvents: [
          ...(gameState.seasonState.injuryEvents ?? []).filter(
            (event) => !(event.seasonId === input.seasonId && event.matchdayId === input.matchdayId),
          ),
          ...newEvents,
        ],
        disciplineHighlights: [
          ...(gameState.seasonState.disciplineHighlights ?? []),
          ...injuryHighlights,
        ],
      },
    },
  };
}

/**
 * Rückweg: `OLY_SAISONPAUSE=0` schaltet die Pause nach Spieltag 10 ab (Buchung, Ankündigung in der
 * Einsatzliste, Marken). Die Belastungsregel v2 selbst (Stempel im Spielstand) bleibt unberührt.
 * Notbremse, kein Normalbetrieb: wirkt ab dem nächsten Abschluss, gebuchte Pausen bleiben gebucht.
 */
export function istSaisonpauseAbgeschaltet() {
  const wert = typeof process !== "undefined" ? process.env?.OLY_SAISONPAUSE : undefined;
  return wert === "0" || wert === "aus";
}

/**
 * Liegt nach diesem Spieltag die Pause? Nur unter Belastungsregel v2, nur nach Spieltag 10 und nur,
 * wenn die Saison danach noch weitergeht (bei 10 Spieltagen wäre sie am Saisonende wirkungslos).
 */
export function isBelastungsPauseNachSpieltag(gameState: GameState, matchdayId: string) {
  if (belastungsRegelFuer(gameState) !== "v2") return false;
  if (istSaisonpauseAbgeschaltet()) return false;
  const ids = gameState.season?.matchdayIds ?? [];
  return ids.length > BELASTUNG_PAUSE_NACH_SPIELTAG && ids.indexOf(matchdayId) === BELASTUNG_PAUSE_NACH_SPIELTAG - 1;
}

/** Der Spieltag, nach dem in DIESER Saison die Pause liegt (null ohne Belastungsregel v2). */
export function getBelastungsPauseMatchdayId(gameState: GameState): string | null {
  if (belastungsRegelFuer(gameState) !== "v2") return null;
  if (istSaisonpauseAbgeschaltet()) return null;
  const ids = gameState.season?.matchdayIds ?? [];
  return ids.length > BELASTUNG_PAUSE_NACH_SPIELTAG ? ids[BELASTUNG_PAUSE_NACH_SPIELTAG - 1] ?? null : null;
}

/**
 * DIE PAUSE: jeder Kaderspieler bekommt einmal die Erholung eines spielfreien Spieltags —
 * `calculatePlayerRecovery` (28 + Reha-Zentrum) × Trainingsmodus, Verletzte `injuryRecovery`.
 *
 * Zählt NICHT als Spieltag: Sperren hängen an Spieltags-Indizes und bleiben, wie sie sind (wer an
 * Spieltag 10 verletzt wird, fehlt an Spieltag 11), und die Trainingsschicht wird nicht fortgeschrieben
 * (`accumulateMatchdayTrainingProgress` läuft je Spieltag, nicht hier). Gebucht wird nur das KONTO
 * (Match-Fatigue); die Trainingsschicht bleibt stehen, wie im Mockup.
 */
function bucheBelastungsPause(input: {
  gameState: GameState;
  seasonId: string;
  matchdayId: string;
  availability: PlayerAvailabilityStateRecord[];
  players: Player[];
}) {
  const playerIndexById = new Map(input.players.map((player, index) => [player.id, index] as const));
  const nextPlayers = [...input.players];
  const eintraege: BelastungsPauseRecord["eintraege"] = [];
  const nextAvailability = input.availability.map((entry) => {
    const playerIndex = playerIndexById.get(entry.playerId);
    if (playerIndex == null || !isActiveRosterPlayer(input.gameState, entry.playerId, entry.teamId)) return entry;
    const player = nextPlayers[playerIndex];
    const recovery = calculatePlayerRecovery(input.gameState, entry.teamId, player.trainingMode);
    const verletzt = isPlayerAvailabilityInjured(entry);
    const erholung = verletzt ? recovery.injuryRecovery : recovery.normalRecovery;
    const fatigueVorher = clampFatigue(entry.fatigue);
    const fatigueNachher = clampFatigue(fatigueVorher - erholung);
    eintraege.push({
      playerId: entry.playerId,
      teamId: entry.teamId,
      fatigueVorher,
      erholung,
      fatigueNachher,
      ...(verletzt ? { verletzt: true } : {}),
    });
    nextPlayers[playerIndex] = { ...player, fatigue: fatigueNachher };
    return { ...entry, fatigue: fatigueNachher };
  });
  return {
    availability: nextAvailability,
    players: nextPlayers,
    record: { seasonId: input.seasonId, nachMatchdayId: input.matchdayId, eintraege } satisfies BelastungsPauseRecord,
  };
}

/**
 * Für die Einsatzliste: wann liegt die Pause und ist sie schon gebucht? null ohne Belastungsregel v2.
 * Gebucht: die Einträge DIESES Teams (Erholung je Spieler).
 */
export function buildBelastungsPauseRef(gameState: GameState, teamId: string) {
  const nachMatchdayId = getBelastungsPauseMatchdayId(gameState);
  if (!nachMatchdayId) return null;
  const pause = gameState.seasonState.belastungsPause;
  const gebucht = Boolean(pause && pause.seasonId === gameState.season.id && pause.nachMatchdayId === nachMatchdayId);
  return {
    nachSpieltag: BELASTUNG_PAUSE_NACH_SPIELTAG,
    nachMatchdayId,
    spieltageGesamt: gameState.season.matchdayIds.length,
    gebucht,
    ...(gebucht && pause
      ? {
          eintraege: pause.eintraege
            .filter((entry) => entry.teamId === teamId)
            .map(({ playerId, fatigueVorher, erholung, fatigueNachher, verletzt }) => ({
              playerId,
              fatigueVorher,
              erholung,
              fatigueNachher,
              ...(verletzt ? { verletzt } : {}),
            })),
        }
      : {}),
  };
}

/** Nimmt eine gebuchte Pause nach `matchdayId` exakt zurück (Konto auf den gespeicherten Vor-Stand). */
function undoBelastungsPause(gameState: GameState, seasonId: string, matchdayId: string): GameState {
  const pause = gameState.seasonState.belastungsPause;
  if (!pause || pause.seasonId !== seasonId || pause.nachMatchdayId !== matchdayId) return gameState;
  const vorher = new Map(pause.eintraege.map((entry) => [`${entry.teamId}::${entry.playerId}`, entry.fatigueVorher] as const));
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      playerAvailabilityState: (gameState.seasonState.playerAvailabilityState ?? []).map((entry) => {
        const wert = vorher.get(`${entry.teamId}::${entry.playerId}`);
        return wert == null ? entry : { ...entry, fatigue: wert };
      }),
      belastungsPause: null,
    },
  };
}

export function getLineupInjuryBlockers(gameState: GameState, draft: LineupDraft) {
  return draft.entries.flatMap((entry) => {
    const availability = getPlayerAvailabilityView(gameState, entry.playerId, draft.teamId, draft.matchdayId);
    return availability.isUnavailable
      ? [{
          teamId: draft.teamId,
          playerId: entry.playerId,
          matchdayId: draft.matchdayId,
          blocker: "player_injured_unavailable" as const,
          injuryUntilMatchday: availability.injuryUntilMatchday ?? null,
        }]
      : [];
  });
}
