/**
 * NICHTS DOPPELT AUF EINER SEITE (26.12., nur neue Auswahl): kein Witz und keine Satzwendung zweimal in derselben Ausgabe.
 * Verglichen werden je Satz Gruppen aus vier Wörtern. Namen und Zahlen zählen nicht, „er“ und „sie“ gelten als gleich.
 */
import type { Inhalt, Text } from "@/lib/zeitung/typen";

const LAENGE = 4;
/** So viele echte Wörter (kein Name, keine Zahl) braucht eine Gruppe, damit sie eine Wendung ist. */
const ECHTE = 3;

function saetze(t: Text): string[] {
  // Namen von Spielern und Klubs stehen als eigene Teile im Text.
  const roh = t.map((x) => (typeof x === "string" ? x : " # ")).join("");
  return roh.split(/(?<=[.!?])\s+/).filter(Boolean);
}

export function wendungen(inhalt: Inhalt): string[] {
  const texte: Text[] = [inhalt.titel, ...(inhalt.unter ? [inhalt.unter] : []), ...inhalt.text, ...(inhalt.zitat ? [[inhalt.zitat.text]] : [])];
  return texte.flatMap(saetze).flatMap((satz) => {
    const woerter = (satz.toLowerCase().match(/#|\d+(?:[.,:]\d+)*|\p{L}+/gu) ?? []).map((w) => (/^\d/.test(w) ? "0" : w === "sie" ? "er" : w));
    const gruppen: string[] = [];
    for (let i = 0; i + LAENGE <= woerter.length; i += 1) {
      const g = woerter.slice(i, i + LAENGE);
      if (g.filter((w) => w !== "#" && w !== "0").length >= ECHTE) gruppen.push(g.join(" "));
    }
    return gruppen;
  });
}

/** Wie viele Wendungen dieser Meldung schon auf der Seite stehen. */
export const doppelte = (inhalt: Inhalt, seite: ReadonlySet<string>) => wendungen(inhalt).filter((w) => seite.has(w)).length;
