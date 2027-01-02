/**
 * KENNZAHLEN-VERZEICHNIS (Chris, 02.01.): „Wenn wir eine neue Zahl erfinden, brauchen wir eine einzigartige Definition dafür und die
 * muss auf allen Seiten und in der ganzen App immer gleich sein.“ Jede gezeigte Kennzahl steht genau einmal in `verzeichnis.json`.
 * Regel und Bedienung: docs/regeln/kennzahlen.md. Wächter: tests/kennzahlen-verzeichnis.test.ts (Quelltext) und
 * scripts/zahlen-waechter.mjs (echte Seiten im Browser).
 */
import roh from "./verzeichnis.json";

export type KennzahlEbene = "spieler" | "team" | "liga" | "spiel" | "welt";

export type KennzahlDefinition = {
  /** Eindeutige Kennung, klein mit Bindestrich, zum Beispiel `marktwert`. */
  id: string;
  /** Der eine Name, unter dem die Zahl im Spiel steht. */
  name: string;
  ebene: KennzahlEbene;
  /** Ein Satz für Spieler: was die Zahl sagt. */
  bedeutung: string;
  /** Ein Satz für Spieler: was sie steigen oder fallen lässt. */
  warum: string;
  /** Die eine Rechenstelle: `pfad/datei.ts#funktion`. */
  rechenstelle: string;
  /** `C`, `%`, `Punkte`, `Platz`, `Jahre`, … ; leer = reine Zahl. */
  einheit: string;
  /** Nachkommastellen in der Anzeige. */
  nachkommastellen: number;
  /** Beschriftungen auf den Seiten, die genau diese Zahl meinen (samt Kürzel), je Ebene eindeutig. */
  beschriftungen: string[];
};

export const KENNZAHLEN = roh.kennzahlen as KennzahlDefinition[];
