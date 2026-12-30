import type { PersoenlichkeitsWert } from "@/lib/persoenlichkeit/persoenlichkeit-kern";

/** Spieler-Werkstatt: Vorschläge für neue Figuren (Ramonas Texte), getrennt von der Spielerliste und ohne Wirkung in einem Spielstand. */
export const WERKSTATT_ATTRIBUTE = [
  "power", "health", "stamina", "speed", "dexterity", "intelligence",
  "awareness", "determination", "will", "charisma", "spirit", "torment",
] as const;
export type WerkstattAttribut = (typeof WERKSTATT_ATTRIBUTE)[number];

export const WERKSTATT_BEREICHE: ReadonlyArray<{ id: "power" | "speed" | "mental" | "social"; name: string; attribute: WerkstattAttribut[] }> = [
  { id: "power", name: "Power", attribute: ["power", "health", "stamina"] },
  { id: "speed", name: "Speed", attribute: ["speed", "dexterity"] },
  { id: "mental", name: "Mental", attribute: ["intelligence", "awareness", "determination"] },
  { id: "social", name: "Social", attribute: ["will", "charisma", "spirit", "torment"] },
];

export const WERKSTATT_STATUS = ["zur_pruefung", "geprueft", "zurueckgestellt"] as const;
export type WerkstattStatus = (typeof WERKSTATT_STATUS)[number];

/** Alles, was Chris an einem Vorschlag ändern darf. */
export type WerkstattWerte = {
  race: string;
  alignment: string;
  gender: string;
  height: number;
  subclasses: string[];
  traitsPositive: string[];
  traitsNegative: string[];
  attributes: Record<WerkstattAttribut, number>;
  /** Geschichte in der Spielerakte (beim Freischalten `text` in spieler-lore.json). */
  kurztext: string;
  /** Eine Zeile für die Zeitung (`kurz`). */
  kurzzeile: string;
  /** Nur die festgelegten Netz-Achsen (1 bis 100); alle anderen rechnet das Spiel weiter selbst. */
  persoenlichkeit: Partial<Record<PersoenlichkeitsWert, number>>;
  /** Festgelegter Start im neuen Spiel. Was fehlt, würfelt das Spiel wie bei allen. */
  start?: WerkstattStart;
};

export const WERKSTATT_POTENZIALE = ["niedrig", "mittel", "hoch", "sehr hoch"] as const;
export type WerkstattPotenzial = (typeof WERKSTATT_POTENZIALE)[number];
/** Entwicklungstempo, dieselben Typen wie im Lebenslauf des Spiels (`lib/alter/lebenslauf.ts`). */
export const WERKSTATT_TEMPI = { wunder: "Wunderkind", blitz: "Blitzstart", schnell: "schnell", normal: "normal", langsam: "langsam", stockend: "stockend" } as const;
export type WerkstattTempo = keyof typeof WERKSTATT_TEMPI;
export const WERKSTATT_ALTER = { min: 18, max: 36 } as const;
export type WerkstattStart = { alter?: number; potenzial?: WerkstattPotenzial; entwicklung?: WerkstattTempo };

export type WerkstattVergleich = { id: string; name: string; grund: string };
export type WerkstattAchsenGrund = { feld: PersoenlichkeitsWert; wert: number; zitat?: string; grund?: string; vonChris?: boolean };

export const WERKSTATT_GESCHICHTE = { min: 250, max: 450, zeileMax: 90 } as const;
/** Größe 1 bis 10, „etwa wie“. Chris 26.12.: „zwerge haben größe 3“, „orks 6 7 tauren“. */
export const WERKSTATT_GROESSEN = ["Maus", "Katze", "Zwerg", "kleiner Mensch", "Mensch", "großer Mensch, Ork", "Tauren", "Oger", "Drache", "riesig"] as const;
export type WerkstattOrt = { ort: string; grund: string };
/** Wunsch zum Start aus dem Text; belegt `start` vor. */
export type WerkstattWunsch = { alter?: number; potenzial?: string; entwicklung?: string; grund?: string };
export type WerkstattBeziehung = { zu?: string; name: string; stufe: string; anlass: string };

export type WerkstattBeleg = { feld: string; wert: string | number; zitat?: string; annahme?: boolean; grund?: string; vonChris?: boolean; vorschlag?: string | number };

/** Datei in `data/werkstatt/vorschlaege/` (Format aus dem Werkstatt-Rezept). */
export type WerkstattVorschlagDatei = WerkstattWerte & {
  /** Wird nicht gelesen: die Klasse ergibt sich aus den zwölf Werten (`klasseAusWerten`). */
  className?: string;
  format: number;
  status: string;
  bild: "fehlt" | "vorhanden";
  /** Bei „vorhanden“: Original, Spielgröße (400×400) und Gesichtsausschnitt, relativ zum Werkstatt-Ordner. */
  bildDatei?: string;
  bildSpiel?: string;
  bildKlein?: string;
  bildAusschnitt?: { x: number; y: number; kante: number };
  original: string;
  name: string;
  nameRamona?: string;
  nameGrund?: string;
  stufen?: Record<string, number>;
  belege?: WerkstattBeleg[];
  uebersetzt?: Array<{ ramona: string; spiel: string; grund?: string }>;
  /** Höchstens drei Aussagen dazu, was wir angenommen haben. Keine Rückfragen an Ramona (Chris, 26.12.). */
  unsicher?: string[];
  abgeleitet?: string[];
  bildPrompt?: string;
  /** Ort im Bild, nur Anzeige über dem Prompt. */
  ort?: WerkstattOrt;
  beziehungen?: WerkstattBeziehung[];
  /** Je festgelegter Netz-Achse ein wörtliches Zitat aus Ramonas Text. */
  persoenlichkeitGrund?: WerkstattAchsenGrund[];
  /** Drei bis fünf ähnliche vorhandene Spieler. */
  vergleich?: WerkstattVergleich[];
  /** Setzt das Einspiel-Skript; die neuesten stehen oben. */
  eingespieltAm?: string;
  /** Nur Probeläufe mit einer Figur, die schon im Spiel ist. */
  bestand?: string;
  /** Wer den Text geschrieben hat; ohne Angabe Ramona. */
  von?: string;
  wunsch?: WerkstattWunsch;
  /** Nur bei `status: "geprueft"`: Stand aus Chris' Prüfung, `vorschlagWerte` sind unsere Ausgangswerte. */
  geprueftVon?: string;
  geprueftAm?: string;
  vorschlagWerte?: Partial<Record<WerkstattAttribut, number>>;
};

/** Auswahllisten: ausschließlich Werte aus dem Spiel, nichts Erfundenes. */
export type WerkstattListen = {
  klassen: string[];
  rassen: string[];
  unterklassen: string[];
  gesinnung: Record<string, string>;
  geschlecht: Record<string, string>;
  guteTraits: Record<string, string>;
  schlechteTraits: Record<string, string>;
};

export type WerkstattRechnung = {
  marktwert: number;
  /** Übliches Vertragsgehalt je Saison (`vertragsgehalt.ts`). */
  gehalt: number;
  /** Was die Figur verlangt, ohne die Gehaltskurve des Spiels. */
  forderung?: number;
  rangMarktwert: number;
  vonSpielern: number;
  besteDisziplinen: Array<{ name: string; wert: number }>;
  /** Die drei nächsten Klassen nach Spielregel, die erste ist die Klasse der Figur. */
  klasseNachWerten: string[];
  andereSpieler: { verschoben: number; groessteAenderung: number };
};

/** Quadratischer Gesichtsausschnitt, als Anteile der Bildbreite (0 bis 1). */
export type WerkstattAusschnitt = { x: number; y: number; kante: number };

/** Nur bei selbst angelegten Figuren („Neue Figur“). */
export type WerkstattEigen = {
  /** Namensprüfung zum gespeicherten Namen: `vergeben` sperrt „Fertig“, `verwandt` ist nur ein Hinweis. */
  namen: { vergeben: string[]; verwandt: string[] };
  /** Ganzes Bild im Quadrat, zum Wählen des Gesichts. */
  bildGrossUrl: string | null;
  ausschnitt: WerkstattAusschnitt | null;
  /** Vom Charakter-Thread direkt abgelegt oder als Text eingefügt. */
  direkt?: boolean;
};

export type WerkstattEintrag = {
  id: string;
  /** null bei Vorschlägen aus Ramonas Texten. Bei eigenen Figuren steht die Geschichte in `kurztext`. */
  eigen: WerkstattEigen | null;
  von: string;
  wunsch: WerkstattWunsch | null;
  /** Unsere Ausgangswerte, wenn Chris die Figur schon geprüft und verstellt hat. */
  vorschlagWerte: Partial<Record<WerkstattAttribut, number>>;
  name: string;
  nameRamona: string | null;
  nameGrund: string | null;
  bildUrl: string | null;
  /** Gesichtsausschnitt für kleine Vorschauen. */
  bildKleinUrl: string | null;
  originalText: string;
  bildPrompt: string;
  ort: WerkstattOrt | null;
  beziehungen: WerkstattBeziehung[];
  persoenlichkeitGrund: WerkstattAchsenGrund[];
  vergleich: WerkstattVergleich[];
  /** Schnitt der Vergleichsspieler je Wert (blauer Strich am Regler). */
  vergleichSchnitt: Partial<Record<WerkstattAttribut, number>>;
  uebersetzt: Array<{ ramona: string; spiel: string; grund?: string }>;
  unsicher: string[];
  abgeleitet: string[];
  belege: WerkstattBeleg[];
  /** Die Werte aus Ramonas Übersetzung (weißer Strich am Regler). */
  vorschlag: WerkstattWerte;
  /** Vorschlag plus Chris' Änderungen. */
  werte: WerkstattWerte;
  status: WerkstattStatus;
  geaendert: boolean;
  /** Der Vorschlag wurde nach Chris' Prüfung neu eingespielt. */
  neuEingespielt: boolean;
  hinweise: string[];
  /** Freischalt-Stand (`lib/werkstatt/freigabe.ts`); fehlt oder `null` = noch in keinem Spiel. */
  freigabe?: { am: string; playerId: string; veraltet: boolean } | null;
  /** Nur bei Spielern, die schon im Spiel sind: ihre heutige Klasse (sie springt erst um, wenn sich Werte ändern). */
  bestand?: { klasse: string } | null;
  /** Nur bei Ramonas Figuren im Bestand: die offenen Prüfvorschläge. */
  pruefen?: WerkstattPruefVorschlag[];
  /** Chris hat die Punkte entschieden (Passt, So lassen wie bisher oder Freischalten); „Original zurückholen“ nimmt das zurück. */
  abgehakt?: boolean;
};

/**
 * Ein Punkt zum Absegnen. Attribute und Geschlecht sind nur ein Vorschlag, sie ändern sich erst mit „Passt“. Eine Achse der
 * Persönlichkeit gilt in neuen Spielen schon, `heute` ist dort der Wert vor Ramonas Text. Eine gute oder schlechte Seite
 * wird gegen `vorschlag` getauscht, leer heißt: fällt weg. `zitat` ist ein Satz aus unserem Kurztext, `grund` eigene Worte;
 * nie ein Auszug aus Ramonas Original, das Repo ist öffentlich.
 */
export type WerkstattPruefVorschlag = {
  feld: WerkstattAttribut | "gender" | "traitsPositive" | "traitsNegative" | PersoenlichkeitsWert;
  heute: number | string;
  vorschlag: number | string;
  zitat?: string;
  grund?: string;
};

/** Zeile der Liste „Alle Spieler“. `stand`: unverändert, geändert (noch nicht freigeschaltet) oder für neue Spiele freigeschaltet. */
export type WerkstattListenSpieler = {
  id: string;
  name: string;
  rasse: string;
  klasse: string;
  groesse: number;
  marktwert: number;
  bild: string | null;
  /** `neu`: eine freigeschaltete Figur aus der Werkstatt; `id` ist dann ihre Werkstatt-Kennung, nicht die Spielkennung. */
  stand: "" | "geaendert" | "freigeschaltet" | "neu";
  /** Zahl der offenen Prüfvorschläge. */
  pruefen: number;
};
export type WerkstattBestandAktion = "speichern" | "freischalten" | "original" | "passt";

export type WerkstattAktion = "speichern" | "geprueft" | "zurueckstellen" | "oeffnen" | "zuruecksetzen";

/**
 * Wartet die Figur noch auf Chris? Neu angelegt, neu eingespielt, wieder geöffnet oder seit dem Freischalten geändert.
 * Freischalten gilt als geprüft, Zurückgestelltes zählt nicht mit.
 */
export const istUngeprueft = (e: Pick<WerkstattEintrag, "status" | "freigabe">): boolean =>
  e.status === "zur_pruefung" || (e.status === "geprueft" && Boolean(e.freigabe?.veraltet));
