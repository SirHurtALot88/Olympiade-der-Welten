/**
 * KAMERA-WAECHTER FELD (Rundfahrt R7, 15.12., Chris: "Bild = Wertung", docs/regeln/sicht-waechter.md): in einer Feld-Etappe zeigt die Regie zwischen Spitze, Angriff und Hauptfeld.
 * Die Pruefungen laufen auf der Spur `window.__arena.zfFeldLauf` (arena-engine/61-12) und sind reine Funktionen (ohne Browser, ohne Bildvergleich):
 *  - fokus: der gefilmte Laeufer steht ganz im Bildausschnitt (Kopf bis Fuss, nicht unter den Karten und Profilen unten),
 *  - gruppe: in einer Gruppen-Einstellung stehen mindestens 80 % seiner Gruppe im Bild,
 *  - bruecke / trichter: an der Bruecke (Hoellenschlund) und im Trichter (von sechs auf drei Spuren) gilt dasselbe strenger, weil dort die Aufmerksamkeit hingehoert.
 * Jede Pruefung hat einen Selbsttest mit absichtlich kaputter Spur (tests/zeitfahren-feld-waechter.test.ts).
 */
export const FELD_GRENZEN = Object.freeze({
  /** Rand links und rechts (Anteil der Breite), oben ein Stueck Figurhoehe fuer Name und Etikett, unten die Hoehe, ab der Karte und Profil liegen. */
  randSeite: 0.03, randObenFig: 1.1, untenAnteil: 0.8,
  /** Nach einem Schnitt (neuer Gefilmter oder neue Einstellung) darf die Kamera kurz unterwegs sein (Rechensekunden). */
  schonfristS: 0.35,
  anteilFokus: 0.95, anteilGruppe: 0.9, mitgliederImBild: 0.8,
  anteilBesonders: 0.98, minBilder: 20,
});

export type FeldLaeufer = { id: number; x: number; y: number; pos: number; st: string; g: number; aus: boolean; f: number };
export type FeldBild = { t: number; fig: number; kamera: [number, number]; einstellung: string; stufe: string; kamId?: number | null; ansage?: boolean; halt?: boolean; frei?: boolean; fokus: number | null; regel: number; grund: string; gruppen: number[]; laeufer: FeldLaeufer[] };
export type FeldSpur = {
  saat: number; iso: boolean; feld: boolean; bildB: number; bildH: number; welt: string | null; weltM?: number;
  fenster?: { bruecke: [number, number] | null; trichter: [number, number] | null };
  bilder: FeldBild[]; zeichenFehler: number; zaehler: { abloesungen: number; maxGruppe: number; ueberholt?: number; nahePaare?: number; engePaare?: number } | null;
};
export type FeldPruefName = "fokus" | "gruppe" | "bruecke" | "trichter";
export type FeldBefund = { pruefung: FeldPruefName; saat: number; text: string };

const imBild = (s: FeldSpur, b: FeldBild, l: FeldLaeufer) =>
  l.x >= FELD_GRENZEN.randSeite * s.bildB && l.x <= (1 - FELD_GRENZEN.randSeite) * s.bildB && l.y >= FELD_GRENZEN.randObenFig * b.fig && l.y <= FELD_GRENZEN.untenAnteil * s.bildH;

/** Bilder, in denen jemand laeuft und gefilmt wird, ohne die Schonfrist nach einem Schnitt. */
function messbilder(s: FeldSpur): Array<{ b: FeldBild; fokus: FeldLaeufer }> {
  const aus: Array<{ b: FeldBild; fokus: FeldLaeufer }> = [];
  let seit = -1, vorId: number | null = null, vorE = "";
  for (const b of s.bilder) {
    if ((b.kamId ?? b.fokus) !== vorId || b.einstellung !== vorE) { seit = b.t; vorId = b.kamId ?? b.fokus; vorE = b.einstellung; }
    const f = b.laeufer.find((l) => l.id === (b.kamId ?? b.fokus));   // gemessen wird, wen die Kamera wirklich zeigt (bei einer Schnittsperre noch der Vorgaenger)
    // Ausgenommen: die angekuendigte Schnitt-Vorlaufzeit (die Regie kuendigt den Schnitt 1,0 s vorher an, bis dahin zeigt die Kamera noch den Vorgaenger), der Regie-Halt eines Kontakts (da prueft der Sicht-Waechter Akteur und Ziel), Totale und freie Kamera
    if (!f || f.st !== "lauf" || b.t - seit < FELD_GRENZEN.schonfristS || b.ansage || b.halt || b.frei || b.einstellung === "Totale") continue;
    aus.push({ b, fokus: f });
  }
  return aus;
}

function anteilPruefen(s: FeldSpur, name: FeldPruefName, liste: Array<{ b: FeldBild; ok: boolean }>, grenze: number, was: string): FeldBefund[] {
  if (liste.length < FELD_GRENZEN.minBilder) return [];
  const gut = liste.filter((q) => q.ok).length / liste.length;
  return gut >= grenze ? [] : [{ pruefung: name, saat: s.saat, text: `${was}: nur ${(gut * 100).toFixed(1)} % der ${liste.length} Messbilder, verlangt ${(grenze * 100).toFixed(0)} %` }];
}

export function pruefeFokus(s: FeldSpur): FeldBefund[] {
  return anteilPruefen(s, "fokus", messbilder(s).map(({ b, fokus }) => ({ b, ok: imBild(s, b, fokus) })), FELD_GRENZEN.anteilFokus, "Der Gefilmte steht nicht ganz im Bild");
}
export function pruefeGruppe(s: FeldSpur): FeldBefund[] {
  const liste = messbilder(s).filter(({ b }) => b.einstellung === "Gruppenbild").map(({ b, fokus }) => {
    const g = b.laeufer.filter((l) => l.st === "lauf" && l.g === fokus.g && fokus.g >= 0);
    return { b, ok: g.length < 2 || g.filter((l) => imBild(s, b, l)).length / g.length >= FELD_GRENZEN.mitgliederImBild };
  });
  return anteilPruefen(s, "gruppe", liste, FELD_GRENZEN.anteilGruppe, "In der Gruppen-Einstellung fehlen mehr als ein Fuenftel der Gruppe im Bild");
}
function fensterPruefen(s: FeldSpur, name: "bruecke" | "trichter"): FeldBefund[] {
  const f = s.fenster?.[name]; if (!f) return [];
  const liste = messbilder(s).filter(({ fokus }) => fokus.pos >= f[0] && fokus.pos <= f[1]).map(({ b, fokus }) => {
    const g = b.laeufer.filter((l) => l.st === "lauf" && fokus.g >= 0 && l.g === fokus.g);
    return { b, ok: imBild(s, b, fokus) && (g.length < 2 || g.filter((l) => imBild(s, b, l)).length / g.length >= FELD_GRENZEN.mitgliederImBild || b.einstellung !== "Gruppenbild") };
  });
  return anteilPruefen(s, name, liste, FELD_GRENZEN.anteilBesonders, name === "bruecke" ? "An der Bruecke verliert die Kamera den Gefilmten oder seine Gruppe" : "Im Trichter verliert die Kamera den Gefilmten oder seine Gruppe");
}
export const FELD_PRUEFUNGEN: Readonly<Record<FeldPruefName, (s: FeldSpur) => FeldBefund[]>> = Object.freeze({
  fokus: pruefeFokus, gruppe: pruefeGruppe, bruecke: (s) => fensterPruefen(s, "bruecke"), trichter: (s) => fensterPruefen(s, "trichter"),
});
