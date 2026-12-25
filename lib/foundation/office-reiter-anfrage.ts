/**
 * OFFICE-REITER AUF ANFRAGE (07.12.): Postfach und „Nach dem Spieltag" oeffnen den Office-Reiter „Transfer-Bilanz" direkt.
 * Der Office ist eine dynamisch geladene Komponente mit eigenem Reiter-Zustand, die beim Klick noch nicht gemountet sein muss:
 * die Anfrage liegt deshalb in einem kleinen Modul-Speicher, den `OfficeModern` beim Mounten liest und waehrend er offen ist abonniert.
 */
export type OfficeReiterAnfrage = "transfer" | "vorstand" | "praemien";

let offen: OfficeReiterAnfrage | null = null;
const hoerer = new Set<(anfrage: OfficeReiterAnfrage) => void>();

export function fordereOfficeReiterAn(reiter: OfficeReiterAnfrage) {
  offen = reiter;
  hoerer.forEach((h) => h(reiter));
}

/** Holt und loescht eine wartende Anfrage (Mount). */
export function nimmOfficeReiterAnfrage(): OfficeReiterAnfrage | null {
  const a = offen;
  offen = null;
  return a;
}

/** Abonniert Anfragen waehrend der Office offen ist; gibt die Abmeldung zurueck. Eine Anfrage gilt damit als abgeholt. */
export function hoereAufOfficeReiterAnfrage(fn: (anfrage: OfficeReiterAnfrage) => void): () => void {
  const huelle = (a: OfficeReiterAnfrage) => {
    offen = null;
    fn(a);
  };
  hoerer.add(huelle);
  return () => {
    hoerer.delete(huelle);
  };
}
