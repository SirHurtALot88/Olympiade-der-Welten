/**
 * „DIE BESTEN DER HALBSERIE“ (L24) als Bausteine: Einstieg, Bestenliste, bester Spieler, Helfer, Blick auf den eigenen Klub.
 * Nur Text: wer geehrt wird und die Moral stehen in `katalog-welt-zwei.ts`.
 */
import { HALBSERIE_ABSAETZE, HALBSERIE_TITEL, type HalbserieAbsatz } from "@/lib/ereignisse/halbserie-texte-daten";
import { fuelleText, waehleText, type TextGedaechtnis } from "@/lib/text/textbausteine";

export type HalbserieTextLage = {
  saat: string;
  halbserie: 1 | 2;
  /** Tabellenplatz des eigenen Klubs in seiner Liga, falls bekannt. */
  rang: number | null;
  /** „Name (Klub)“, beste zuerst. */
  liste: string[];
  beste: { spieler: string; klub: string; punkte: string; eigen: boolean };
  helfer: { name: string; klub: string } | null;
  /** Namen der geehrten eigenen Spieler. */
  eigene: string[];
};

const reihe = (x: string[]) => (x.length < 2 ? (x[0] ?? "") : `${x.slice(0, -1).join(", ")} und ${x[x.length - 1]}`);

export function halbserieTexte(lage: HalbserieTextLage, g: TextGedaechtnis) {
  const tabelle = lage.rang == null ? null : lage.rang <= 6 ? "oben" : lage.rang >= 15 ? "unten" : "mitte";
  const zahl = lage.eigene.length === 0 ? "keiner" : lage.eigene.length === 1 ? "einer" : "mehrere";
  const werte = {
    liste: reihe(lage.liste),
    spieler: lage.beste.spieler,
    klub: lage.beste.klub,
    punkte: lage.beste.punkte,
    helfer: lage.helfer?.name,
    helferKlub: lage.helfer?.klub,
    eigene: reihe(lage.eigene),
  };
  const passt = (b: HalbserieAbsatz) =>
    (b.halbserie === undefined || b.halbserie === lage.halbserie) &&
    (!b.lage || (tabelle !== null && b.lage.includes(tabelle))) &&
    (!b.eigene || b.eigene.includes(zahl)) &&
    (b.eigenerBeste === undefined || b.eigenerBeste === lage.beste.eigen) &&
    fuelleText(b.text, werte) !== null;
  const genau = (b: HalbserieAbsatz) => [b.halbserie, b.lage, b.eigene, b.eigenerBeste].filter((x) => x !== undefined).length;

  const ids: string[] = [];
  const absaetze: string[] = [];
  for (const art of ["E", "T", "S", "H", "K"] as const) {
    // Die Listen-Texte stehen im Plural: ein einzelner Name steht schlicht da.
    if (art === "T" && lage.liste.length < 2) {
      absaetze.push(`Vorn in der Liste steht ${werte.liste}.`);
      continue;
    }
    if (art === "H" && !lage.helfer) continue;
    const b = waehleText(HALBSERIE_ABSAETZE.filter((x) => x.art === art && passt(x)), g, `${lage.saat}|${art}`, genau);
    if (!b) continue;
    ids.push(b.id);
    absaetze.push(fuelleText(b.text, werte)!);
  }
  const titel = waehleText(HALBSERIE_TITEL.filter((t) => t.halbserie === lage.halbserie), g, `${lage.saat}|T`)!;
  ids.push(titel.id);
  return { titel: titel.text, absaetze, ids };
}
