/**
 * BESETZUNG 2 BIS 6 (Baustein B7, docs/design/bauplan-disziplinen-15-12.md; Chris 15.12.: „die Spiele müssen mit 2 bis 6
 * Personen funktionieren“). Reine Hilfsfunktionen, keine Wertung, kein Stempel, kein Spielstand-Zugriff.
 *
 * Regeln (Chris): jede Disziplin läuft mit 2 bis 6 Spielern je Team, jeder Slot hat eine sichtbare Aufgabe, Rollen sind nur
 * eine NEIGUNG nach Werten, nie eine Quote und nie ein Muss. Die Zuordnung hier ist deterministisch (kein Zufall) und ändert
 * nichts an der Rechnung: wer welche Aufgabe übernimmt, zeigt nur, wofür die Werte am besten passen.
 *
 * ABGRENZUNG ZUM VORHANDENEN (nichts davon wird ersetzt):
 *  - `lib/lineups/matchday-slot-roles.ts` bleibt die Quelle der produktiven Slot-Rollen (Einsatzliste, Arena). `bestandsRollen`
 *    unten liest sie nur und bringt sie in dieselbe Form wie die Tabellen dieses Moduls.
 *  - `lib/lineups/hockey-rollen-anzeige.ts` bleibt die Anzeige der Hockey-Rollenwirkung.
 *  - Die Eignungsmatrix (`official-discipline-weights.ts`) wird nicht gelesen und nicht geändert.
 *
 * TABELLEN: Es gibt eine allgemeine GRUNDTABELLE (Standardrollen je Teamgröße). Eigene Tabellen stehen nur dort, wo ein
 * Konzeptdoc die Besetzung belegt (Schach: docs/design/schach-varianten-15-12.md, Draft-PR #2303; I-Spy:
 * docs/design/ispy-raetsel-pool-15-12.md). Alle anderen Disziplinen fallen auf die Grundtabelle zurück. Jede Disziplin, die
 * später eine belegte Tabelle bekommt, trägt sie in `EIGENE_TABELLEN` ein; die Schnittstelle ändert sich dadurch nicht.
 *
 * SLOT-ZÄHLUNG: `slot` ist 0-basiert wie `slotIndex` in den Aufstellungs-Einträgen; die Anzeige schreibt `slot + 1`.
 */
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { resolveSlotRoleShortId, resolveSlotRolesForDiscipline } from "@/lib/lineups/matchday-slot-roles";
import { type MatrixStand } from "@/lib/player-generator/matrix-stand";

export const BESETZUNG_MIN = 2;
export const BESETZUNG_MAX = 6;

export type BesetzungRolle = {
  /** 0-basierter Slot in Aufstellungs-Reihenfolge. */
  slot: number;
  /** Stabile Kennung der Rolle (kleingeschrieben, ohne Leerzeichen). Zwei Slots dürfen dieselbe Kennung tragen. */
  rolle: string;
  /** Anzeigename für Pille und Liste. */
  titel: string;
  /** Eine Zeile: was der Slot im Bild tut. */
  aufgabeText: string;
  /** Attribute, nach denen die Zuordnung neigt (wichtigstes zuerst). Nie eine Quote, nie eine Pflicht. */
  neigungAttribute: PlayerGeneratorAttributeKey[];
};

/** Werte eines Spielers; passt auch auf `PlayerAttributeSheetStats`. Fehlende Werte zählen als „durchschnittlich“. */
export type BesetzungSpielerWerte = Partial<Record<PlayerGeneratorAttributeKey, number | null | undefined>>;

export type BesetzungSpieler = {
  id: string;
  werte: BesetzungSpielerWerte;
};

export type BesetzungZuweisung = {
  slot: number;
  rolle: string;
  spielerId: string;
  /** Index des Spielers in der übergebenen Liste. */
  spielerIndex: number;
  /** Neigung des Spielers zu dieser Rolle: mittlere Abweichung der Neigungs-Attribute vom eigenen Durchschnitt. */
  passung: number;
};

const ATTRIBUT_NAME: Record<PlayerGeneratorAttributeKey, string> = {
  power: "Power",
  health: "Health",
  determination: "Determination",
  stamina: "Stamina",
  speed: "Speed",
  dexterity: "Dexterity",
  awareness: "Awareness",
  intelligence: "Intelligence",
  will: "Will",
  charisma: "Charisma",
  spirit: "Spirit",
  torment: "Torment",
};

const ALLE_ATTRIBUTE = Object.keys(ATTRIBUT_NAME) as PlayerGeneratorAttributeKey[];

export function istGueltigeTeamGroesse(teamGroesse: number): boolean {
  return Number.isInteger(teamGroesse) && teamGroesse >= BESETZUNG_MIN && teamGroesse <= BESETZUNG_MAX;
}

function pruefeTeamGroesse(teamGroesse: number): void {
  if (!istGueltigeTeamGroesse(teamGroesse)) {
    throw new RangeError(`Teamgröße ${teamGroesse} ungültig: erlaubt sind ganze Zahlen von ${BESETZUNG_MIN} bis ${BESETZUNG_MAX}.`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Rollen-Bausteine
// ---------------------------------------------------------------------------------------------------------------------

type RollenBaustein = {
  rolle: string;
  titel: string;
  aufgabeText: string;
  neigungAttribute: readonly PlayerGeneratorAttributeKey[];
};

function baustein(
  rolle: string,
  titel: string,
  aufgabeText: string,
  neigungAttribute: readonly PlayerGeneratorAttributeKey[],
): RollenBaustein {
  return { rolle, titel, aufgabeText, neigungAttribute };
}

function ausBausteinen(bausteine: readonly RollenBaustein[]): BesetzungRolle[] {
  return bausteine.map((b, slot) => ({
    slot,
    rolle: b.rolle,
    titel: b.titel,
    aufgabeText: b.aufgabeText,
    neigungAttribute: [...b.neigungAttribute],
  }));
}

// ---------------------------------------------------------------------------------------------------------------------
// Grundtabelle: Standardrollen je Teamgröße. Jede Größe nimmt eine Rolle dazu, die Reihenfolge ist fest.
// ---------------------------------------------------------------------------------------------------------------------

const GRUND_ROLLEN: readonly RollenBaustein[] = [
  baustein("anfuehrer", "Anführer", "Trägt die Hauptlast und gibt den Ton an.", ["will", "determination"]),
  baustein("stuetze", "Stütze", "Hält den Rücken frei und hilft, wo es hakt.", ["spirit", "charisma"]),
  baustein("taktiker", "Taktiker", "Liest die Lage und wählt den Weg.", ["intelligence", "awareness"]),
  baustein("tempomacher", "Tempomacher", "Setzt das Tempo und nutzt Lücken.", ["speed", "dexterity"]),
  baustein("stoerer", "Störer", "Bringt den Gegner aus dem Takt.", ["torment", "power"]),
  baustein("schlussmann", "Schlussmann", "Hält bis zum Schluss durch.", ["health", "stamina"]),
];

function grundTabelle(teamGroesse: number): BesetzungRolle[] {
  return ausBausteinen(GRUND_ROLLEN.slice(0, teamGroesse));
}

// ---------------------------------------------------------------------------------------------------------------------
// Belegte Tabellen aus Konzeptdocs
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Schach (docs/design/schach-varianten-15-12.md, Abschnitt „Besetzung 2 bis 6“, Draft-PR #2303). Neigung: Zuggüte und
 * Zugwahl hängen an Intelligence und Awareness, sauberes Drücken an Dexterity, Zeitnot an Will (Abschnitt „Matrix bleibt
 * gesperrt“); Berater brauchen Auffassungsgabe (Awareness, Intelligence; Chris 16.12.). Ablenker (Torment, Charisma) und
 * Kapitän (Determination) sind im Doc nicht mit Attributen belegt: Vorschlag, nur Neigung.
 */
const SCHACH_ZIEHER = baustein("zieher", "Zieher", "Wählt den Zug und zieht die Steine auf dem Podest.", ["intelligence", "awareness"]);
const SCHACH_WAECHTER = baustein("waechter", "Wächter", "Sitzt an der Uhr und drückt sie nach jedem Zug.", ["dexterity", "will"]);
const SCHACH_ABLENKER = baustein("ablenker", "Ablenker", "Stört den gegnerischen Wächter an der Uhr (Nähe, Gelb mit Zeitgutschrift).", ["torment", "charisma"]);
const SCHACH_KAPITAEN = baustein("kapitaen", "Kapitän", "Zieht auf dem gemeinsamen Brett und entscheidet bei Gleichstand der Stimmen.", ["intelligence", "determination"]);
const SCHACH_BERATER = baustein("berater", "Berater", "Legt Chips auf die Zugkandidaten; die Mehrheit zählt.", ["awareness", "intelligence"]);
const SCHACH_BRETT = baustein("brettspieler", "Brettspieler", "Spielt ein eigenes Brett gegen sein Gegenüber (ein Teampunkt je Brett).", ["intelligence", "awareness"]);

/** Schach A, Lebendschach: Zieher, Wächter, Ablenker; ab 4 ein zweites Brett mit eigenem Zieher, Wächter, Ablenker. */
const SCHACH_LEBENDSCHACH: readonly RollenBaustein[] = [
  SCHACH_ZIEHER,
  SCHACH_WAECHTER,
  SCHACH_ABLENKER,
  { ...SCHACH_ZIEHER, titel: "Zieher (Brett 2)" },
  { ...SCHACH_WAECHTER, titel: "Wächter (Brett 2)" },
  { ...SCHACH_ABLENKER, titel: "Ablenker (Brett 2)" },
];

/** Schach B, Beratungsschach: Kapitän und Berater, ab 4 Ablenker, ab 5 Wächter an der Uhr, bei 6 der dritte Berater. */
const SCHACH_BERATUNG: readonly RollenBaustein[] = [
  SCHACH_KAPITAEN,
  SCHACH_BERATER,
  { ...SCHACH_BERATER, titel: "Berater 2" },
  SCHACH_ABLENKER,
  { ...SCHACH_WAECHTER, titel: "Wächter an der Uhr" },
  { ...SCHACH_BERATER, titel: "Berater 3" },
];

/** Schach C, Brettduelle: jeder ein eigenes Brett (Wellen: `wellenPlan(k, 2)`). */
const SCHACH_BRETTDUELLE: readonly RollenBaustein[] = Array.from({ length: BESETZUNG_MAX }, (_, i) => ({
  ...SCHACH_BRETT,
  titel: `Brett ${i + 1}`,
}));

/**
 * I-Spy (docs/design/ispy-raetsel-pool-15-12.md, „Besetzung 2 bis 6 je Team“). Bei k=2 gibt es keinen Zweitplatz: Löser und
 * Wache (die Wache ist dann auch Späher und Träger). Neigung aus dem Matrix-Absatz des Docs: Intelligence und Awareness lesen,
 * Spirit zu zweit am Rätsel, Torment Wache halten, Awareness Fälschung sehen, Will und Determination Tor eintreten. Träger
 * (Determination, Speed) ist im Doc nicht mit Attributen belegt: Vorschlag, nur Neigung.
 */
const ISPY_LOESER = baustein("loeser", "Löser", "Löst das Rätsel am Fundort.", ["intelligence", "awareness"]);
const ISPY_ZWEITPLATZ = baustein("zweitplatz", "Zweitplatz", "Arbeitet am zweiten Platz des großen Rätsels mit.", ["spirit", "intelligence"]);
const ISPY_WACHE = baustein("wache", "Wache", "Hält Störer vom Löser fern.", ["torment", "will"]);
const ISPY_SPAEHER = baustein("spaeher", "Späher", "Liest Hinweiswand und Fährte.", ["awareness", "speed"]);
const ISPY_TRAEGER = baustein("traeger", "Träger", "Bringt Funde zum Tisch.", ["determination", "speed"]);
const ISPY_BEGLEITSCHUTZ = baustein("begleitschutz", "Begleitschutz", "Deckt den Träger.", ["torment", "determination"]);

const ISPY_JE_GROESSE: Readonly<Record<number, readonly RollenBaustein[]>> = {
  2: [ISPY_LOESER, ISPY_WACHE],
  3: [ISPY_LOESER, ISPY_ZWEITPLATZ, ISPY_WACHE],
  4: [ISPY_LOESER, ISPY_ZWEITPLATZ, ISPY_WACHE, ISPY_SPAEHER],
  5: [ISPY_LOESER, ISPY_ZWEITPLATZ, ISPY_WACHE, ISPY_SPAEHER, ISPY_TRAEGER],
  6: [ISPY_LOESER, ISPY_ZWEITPLATZ, ISPY_WACHE, ISPY_SPAEHER, ISPY_TRAEGER, ISPY_BEGLEITSCHUTZ],
};

type EigeneTabelle = {
  /** Variante, die gilt, wenn der Aufrufer keine nennt. */
  standardVariante: string;
  /** Rollen je Variante und Teamgröße. */
  je: Readonly<Record<string, (teamGroesse: number) => readonly RollenBaustein[]>>;
};

/** Disziplin-Kennung (offizielle Id) -> belegte Tabelle. Alles, was hier fehlt, nimmt die Grundtabelle. */
const EIGENE_TABELLEN: Readonly<Record<string, EigeneTabelle>> = {
  "speed-schach": {
    standardVariante: "lebendschach",
    je: {
      lebendschach: (k) => SCHACH_LEBENDSCHACH.slice(0, k),
      beratung: (k) => SCHACH_BERATUNG.slice(0, k),
      brettduelle: (k) => SCHACH_BRETTDUELLE.slice(0, k),
    },
  },
  "i-spy": {
    standardVariante: "standard",
    je: { standard: (k) => ISPY_JE_GROESSE[k] },
  },
};

/** Wellengröße (Slots je Welle), wo ein Konzeptdoc sie belegt: Takeshi (Vier-Teams-Welle zu je zwei Läufern), Schach C. */
const WELLEN_GROESSE: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  "takeshis-castle": { standard: 2 },
  "speed-schach": { brettduelle: 2 },
};

const DISZIPLIN_ALIAS: Readonly<Record<string, string>> = {
  schach: "speed-schach",
  "speed schach": "speed-schach",
  takeshi: "takeshis-castle",
  "takeshis castle": "takeshis-castle",
  "time trial": "time-trial",
  zeitfahren: "time-trial",
  "mini dm": "mini-dm",
  minidm: "mini-dm",
  "i spy": "i-spy",
  ispy: "i-spy",
  eiskunst: "eiskunstlauf",
};

function normalisiereDisziplin(disziplinId: string): string {
  const roh = (disziplinId ?? "").trim().toLowerCase().replace(/_/g, "-");
  return DISZIPLIN_ALIAS[roh] ?? DISZIPLIN_ALIAS[roh.replace(/-/g, " ")] ?? roh;
}

/** Hat die Disziplin eine belegte eigene Tabelle (sonst gilt die Grundtabelle)? */
export function hatEigeneBesetzung(disziplinId: string, variante?: string | null): boolean {
  const eigene = EIGENE_TABELLEN[normalisiereDisziplin(disziplinId)];
  if (!eigene) return false;
  return (variante ?? eigene.standardVariante) in eigene.je;
}

// ---------------------------------------------------------------------------------------------------------------------
// Schnittstelle
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Rollen je Slot für `teamGroesse` Spieler (2 bis 6, sonst `RangeError`), in Slot-Reihenfolge, jeder Slot eine Rolle.
 * `variante` wählt bei Disziplinen mit mehreren Formaten die Tabelle (Schach: `lebendschach` Standard, `beratung`,
 * `brettduelle`); eine unbekannte Variante nimmt die Grundtabelle.
 */
export function rollenTabelle(disziplinId: string, teamGroesse: number, variante?: string | null): BesetzungRolle[] {
  pruefeTeamGroesse(teamGroesse);
  const eigene = EIGENE_TABELLEN[normalisiereDisziplin(disziplinId)];
  const gewaehlt = eigene?.je[variante ?? eigene.standardVariante];
  return gewaehlt ? ausBausteinen(gewaehlt(teamGroesse)) : grundTabelle(teamGroesse);
}

/** Die vorhandenen Slot-Rollen aus `matchday-slot-roles.ts` in derselben Form (nur Lesen, ersetzt nichts). `null` bei unbekannter Disziplin. */
export function bestandsRollen(disziplinId: string, teamGroesse: number, stand: MatrixStand = "alt"): BesetzungRolle[] | null {
  pruefeTeamGroesse(teamGroesse);
  if (resolveSlotRoleShortId(disziplinId, disziplinId, 0, teamGroesse) === null) return null;
  return resolveSlotRolesForDiscipline(disziplinId, disziplinId, teamGroesse, stand).map((rolle, slot) => ({
    slot,
    rolle: rolle.roleId,
    titel: rolle.label,
    aufgabeText: rolle.description,
    neigungAttribute: [...new Set([rolle.majorPositiveAttribute, rolle.minorPositiveAttribute])],
  }));
}

function mittelwert(zahlen: number[]): number {
  return zahlen.length === 0 ? 0 : zahlen.reduce((summe, wert) => summe + wert, 0) / zahlen.length;
}

function gueltigerWert(wert: number | null | undefined): number | null {
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

/** Neigung eines Spielers zu einer Rolle: Mittel der Neigungs-Attribute minus der eigene Durchschnitt über alle zwölf Attribute. */
function passungVon(werte: BesetzungSpielerWerte, rolle: BesetzungRolle): number {
  const eigene = ALLE_ATTRIBUTE.map((a) => gueltigerWert(werte[a])).filter((w): w is number => w !== null);
  const basis = mittelwert(eigene);
  const abweichungen = rolle.neigungAttribute.map((a) => {
    const wert = gueltigerWert(werte[a]);
    return wert === null ? 0 : wert - basis;
  });
  return mittelwert(abweichungen);
}

/**
 * Ordnet jedem Slot genau einen Spieler zu, so dass die Summe der Neigungen am größten ist (höchstens 6 Spieler, also
 * vollständig durchgerechnet). Deterministisch: bei Gleichstand gewinnt die Zuordnung, die den früheren Spieler in den
 * früheren Slot setzt. Kein Zufall, keine Quote, kein Muss; die Rechnung des Spiels bleibt unberührt.
 * Es müssen genau so viele Spieler wie Rollen sein (sonst `RangeError`).
 */
export function weiseRollenZu(spieler: readonly BesetzungSpieler[], tabelle: readonly BesetzungRolle[]): BesetzungZuweisung[] {
  if (spieler.length !== tabelle.length) {
    throw new RangeError(`Spieler (${spieler.length}) und Rollen (${tabelle.length}) müssen gleich viele sein.`);
  }
  pruefeTeamGroesse(tabelle.length);
  const n = tabelle.length;
  const passung = spieler.map((s) => tabelle.map((rolle) => passungVon(s.werte, rolle)));

  const beste: number[] = [];
  let besteSumme = Number.NEGATIVE_INFINITY;
  const aktuell: number[] = [];
  const benutzt = new Array<boolean>(n).fill(false);

  // Je Slot ein Spieler; Spieler in aufsteigender Reihenfolge, nur strikte Verbesserung ersetzt: frühester Spieler im frühesten Slot gewinnt.
  const suche = (slot: number, summe: number): void => {
    if (slot === n) {
      if (summe > besteSumme + 1e-9) {
        besteSumme = summe;
        beste.splice(0, n, ...aktuell);
      }
      return;
    }
    for (let s = 0; s < n; s += 1) {
      if (benutzt[s]) continue;
      benutzt[s] = true;
      aktuell[slot] = s;
      suche(slot + 1, summe + passung[s][slot]);
      benutzt[s] = false;
    }
  };
  suche(0, 0);

  return tabelle.map((rolle, slot) => {
    const spielerIndex = beste[slot];
    return {
      slot: rolle.slot,
      rolle: rolle.rolle,
      spielerId: spieler[spielerIndex].id,
      spielerIndex,
      passung: Number(passung[spielerIndex][slot].toFixed(3)),
    };
  });
}

/** Bequem: Tabelle für diese Spielerzahl holen und zuordnen. */
export function besetzeDisziplin(disziplinId: string, spieler: readonly BesetzungSpieler[], variante?: string | null): BesetzungZuweisung[] {
  return weiseRollenZu(spieler, rollenTabelle(disziplinId, spieler.length, variante));
}

/**
 * Wellen: die Slots 0..teamGroesse-1 in Gruppen zu je höchstens `anzahlSlotsProWelle`, in Slot-Reihenfolge; die letzte Welle
 * darf kleiner sein (Takeshi k=5: [[0,1],[2,3],[4]]; Schach C: 2+2+1). `anzahlSlotsProWelle` ist eine ganze Zahl von 1 bis 6.
 */
export function wellenPlan(teamGroesse: number, anzahlSlotsProWelle: number): number[][] {
  pruefeTeamGroesse(teamGroesse);
  if (!Number.isInteger(anzahlSlotsProWelle) || anzahlSlotsProWelle < 1 || anzahlSlotsProWelle > BESETZUNG_MAX) {
    throw new RangeError(`Slots je Welle ${anzahlSlotsProWelle} ungültig: erlaubt sind ganze Zahlen von 1 bis ${BESETZUNG_MAX}.`);
  }
  const wellen: number[][] = [];
  for (let start = 0; start < teamGroesse; start += anzahlSlotsProWelle) {
    wellen.push(Array.from({ length: Math.min(anzahlSlotsProWelle, teamGroesse - start) }, (_, i) => start + i));
  }
  return wellen;
}

/** Wellenplan der Disziplin, wo ein Konzeptdoc die Wellengröße belegt (Takeshi, Schach C), sonst `null`. */
export function wellenPlanFuer(disziplinId: string, teamGroesse: number, variante?: string | null): number[][] | null {
  const je = WELLEN_GROESSE[normalisiereDisziplin(disziplinId)];
  const groesse = je?.[variante ?? (normalisiereDisziplin(disziplinId) === "speed-schach" ? "lebendschach" : "standard")];
  return groesse === undefined ? null : wellenPlan(teamGroesse, groesse);
}

/**
 * Reihum (Staffel-Runden, Rundlauf): für jede Runde der Slot, der dran ist, in fester Reihenfolge. Staffel mit zwölf Runden:
 * k=2 sechs Runden je Slot, k=6 zwei; bei k=5 laufen die ersten zwei Slots dreimal (Plan, nicht Wertung).
 */
export function reihumPlan(teamGroesse: number, runden: number): number[] {
  pruefeTeamGroesse(teamGroesse);
  if (!Number.isInteger(runden) || runden < 1) throw new RangeError(`Runden ${runden} ungültig: erlaubt sind ganze Zahlen ab 1.`);
  return Array.from({ length: runden }, (_, runde) => runde % teamGroesse);
}

/** Textliste der Rollen für eine Anzeige (eine Zeile je Slot): „1 · Zieher: Wählt den Zug … (Neigung: Intelligence, Awareness)“. */
export function rollenAnzeigeZeilen(tabelle: readonly BesetzungRolle[]): string[] {
  return tabelle.map((rolle) => {
    const neigung = rolle.neigungAttribute.map((a) => ATTRIBUT_NAME[a]).join(", ");
    return `${rolle.slot + 1} · ${rolle.titel}: ${rolle.aufgabeText} (Neigung: ${neigung})`;
  });
}
