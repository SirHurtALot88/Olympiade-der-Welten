/**
 * KADER-LANDKARTE (Chris, 20.12.): Alter (x) gegen OVR Liga (y), Kreisgröße = Gehalt. Reine Anzeige auf Team › Kader, keine
 * eigene Rechnung an den Zahlen: Alter, OVR und Gehalt kommen unverändert von den Kader-Karten (gezeigt = gebucht). Hier liegen
 * nur Achsen, Kreisgrößen und die Platzierung der Namen, damit sie sich nicht überdecken.
 */

export type LandkartenSpieler = {
  id: string;
  name: string;
  /** Alter in Jahren; ohne Alter gibt es keinen Platz auf der x-Achse. */
  alter: number | null;
  /** OVR Liga (100 = Bester der Liga, 0 = Schwächster, nie gekappt). */
  ovr: number | null;
  /** Gehalt je Saison in C; `null` bei fremden Teams (Scouting-Nebel), dann ein gleich großer Kreis mit Strichrand. */
  gehalt: number | null;
};

export type LandkartenAchsen = {
  alterMin: number;
  alterMax: number;
  /** Beschriftete Marken der x-Achse (Vielfache von 5). */
  alterMarken: number[];
  ovrMin: number;
  ovrMax: number;
  /** Beschriftete Marken der y-Achse (Vielfache von 25). */
  ovrMarken: number[];
};

/** Achsen aus den Werten: x je nach Kader, y mindestens 0 bis 100 und nur dann weiter, wenn ein Wert (Auslandsstar) darüber oder darunter liegt. */
export function landkartenAchsen(spieler: ReadonlyArray<Pick<LandkartenSpieler, "alter" | "ovr">>): LandkartenAchsen {
  const alter = spieler.map((s) => s.alter).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const ovr = spieler.map((s) => s.ovr).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const aMin = alter.length ? Math.min(...alter) : 20;
  const aMax = alter.length ? Math.max(...alter) : 35;
  // Mindestens 15 Jahre Spannweite, damit wenige Spieler nicht auseinandergezogen werden.
  let alterMin = Math.max(14, Math.floor(aMin - 1.5));
  let alterMax = Math.ceil(aMax + 1.5);
  if (alterMax - alterMin < 15) {
    const mitte = (alterMin + alterMax) / 2;
    alterMin = Math.max(14, Math.floor(mitte - 7.5));
    alterMax = alterMin + 15;
  }
  const ovrMin = Math.min(0, Math.floor((ovr.length ? Math.min(...ovr) : 0) / 25) * 25);
  const ovrMax = Math.max(100, Math.ceil((ovr.length ? Math.max(...ovr) : 100) / 25) * 25);
  const alterMarken: number[] = [];
  for (let a = Math.ceil(alterMin / 5) * 5; a <= alterMax; a += 5) alterMarken.push(a);
  const ovrMarken: number[] = [];
  for (let o = ovrMin; o <= ovrMax; o += 25) ovrMarken.push(o);
  return { alterMin, alterMax, alterMarken, ovrMin, ovrMax, ovrMarken };
}

/** Radius in px: Fläche folgt dem Gehalt (Wurzel), kleinster Kreis nie unter `rMin`. Ohne Gehalt ein mittlerer Kreis. */
export function kreisRadius(gehalt: number | null, gehaltMax: number, rMin: number, rMax: number): number {
  if (gehalt == null || !Number.isFinite(gehalt) || !(gehaltMax > 0)) return (rMin + rMax) / 2;
  const anteil = Math.sqrt(Math.max(0, gehalt) / gehaltMax);
  return rMin + (rMax - rMin) * Math.min(1, anteil);
}

export type PlatzierterKreis = {
  id: string;
  x: number;
  y: number;
  r: number;
};

/**
 * Kreise, die sich überdecken, leicht auseinanderschieben (nur Darstellung, die genauen Werte stehen im Hover). Jeder Kreis
 * wandert höchstens `maxVersatz` px von seinem wahren Platz weg und bleibt im Bild; bleibt es trotzdem eng, ist es ein echter Gleichstand.
 */
export function entzerreKreise(kreise: ReadonlyArray<PlatzierterKreis>, maxVersatz: number, bild: { breite: number; hoehe: number }, luft = 2): PlatzierterKreis[] {
  const neu = kreise.map((k) => ({ ...k }));
  const klemme = (k: PlatzierterKreis, i: number) => {
    const o = kreise[i]!;
    const dx = k.x - o.x;
    const dy = k.y - o.y;
    const d = Math.hypot(dx, dy);
    if (d > maxVersatz) {
      k.x = o.x + (dx / d) * maxVersatz;
      k.y = o.y + (dy / d) * maxVersatz;
    }
    k.x = Math.min(bild.breite - k.r, Math.max(k.r, k.x));
    k.y = Math.min(bild.hoehe - k.r, Math.max(k.r, k.y));
  };
  for (let runde = 0; runde < 40; runde++) {
    let bewegt = false;
    for (let i = 0; i < neu.length; i++) {
      for (let j = i + 1; j < neu.length; j++) {
        const a = neu[i]!;
        const b = neu[j]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const soll = a.r + b.r + luft;
        if (d >= soll) continue;
        if (d < 0.01) {
          // Gleicher Platz: senkrecht auseinander, der größere Kreis oben.
          dx = 0;
          dy = a.r >= b.r ? 1 : -1;
          d = 1;
        }
        const schub = (soll - d) / 2;
        a.x -= (dx / d) * schub;
        a.y -= (dy / d) * schub;
        b.x += (dx / d) * schub;
        b.y += (dy / d) * schub;
        bewegt = true;
      }
      klemme(neu[i]!, i);
    }
    if (!bewegt) break;
  }
  return neu;
}

export type Beschriftung = { id: string; x: number; y: number; breite: number; hoehe: number; seite: "rechts" | "links" | "oben" | "unten" } | null;

type Kasten = { x0: number; y0: number; x1: number; y1: number };
const schneidet = (a: Kasten, b: Kasten) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const kreisKasten = (k: PlatzierterKreis): Kasten => ({ x0: k.x - k.r, y0: k.y - k.r, x1: k.x + k.r, y1: k.y + k.r });

/**
 * Namen neben die Kreise: rechts, sonst links, oben, unten; die erste Lage, die weder einen Kreis noch einen schon gesetzten
 * Namen trifft und im Bild bleibt. Findet ein Name keinen Platz, bleibt er weg (Hover zeigt ihn immer). Größere Kreise zuerst,
 * damit die wichtigsten Namen ihre Wunschlage bekommen. `breiteVon` schätzt die Textbreite in px.
 */
export function platziereNamen(
  kreise: ReadonlyArray<PlatzierterKreis>,
  breiteVon: (id: string) => number,
  hoehe: number,
  bild: { breite: number; hoehe: number },
  abstand = 4,
  /** Schon belegte Flächen (z. B. die Beschriftung „Kader-Schnitt“): dort steht kein Name. */
  sperren: ReadonlyArray<{ x0: number; y0: number; x1: number; y1: number }> = [],
): Map<string, Beschriftung> {
  const ergebnis = new Map<string, Beschriftung>();
  const gesetzt: Kasten[] = [...sperren];
  const reihenfolge = [...kreise].sort((a, b) => b.r - a.r || a.id.localeCompare(b.id));
  for (const k of reihenfolge) {
    const breite = breiteVon(k.id);
    const lagen: Array<{ seite: "rechts" | "links" | "oben" | "unten"; kasten: Kasten }> = [
      { seite: "rechts", kasten: { x0: k.x + k.r + abstand, y0: k.y - hoehe / 2, x1: k.x + k.r + abstand + breite, y1: k.y + hoehe / 2 } },
      { seite: "links", kasten: { x0: k.x - k.r - abstand - breite, y0: k.y - hoehe / 2, x1: k.x - k.r - abstand, y1: k.y + hoehe / 2 } },
      { seite: "oben", kasten: { x0: k.x - breite / 2, y0: k.y - k.r - abstand - hoehe, x1: k.x + breite / 2, y1: k.y - k.r - abstand } },
      { seite: "unten", kasten: { x0: k.x - breite / 2, y0: k.y + k.r + abstand, x1: k.x + breite / 2, y1: k.y + k.r + abstand + hoehe } },
    ];
    let gewaehlt: Beschriftung = null;
    for (const lage of lagen) {
      const q = lage.kasten;
      if (q.x0 < 0 || q.y0 < 0 || q.x1 > bild.breite || q.y1 > bild.hoehe) continue;
      if (gesetzt.some((g) => schneidet(q, g))) continue;
      if (kreise.some((o) => schneidet(q, kreisKasten(o)))) continue;
      gewaehlt = { id: k.id, x: q.x0, y: q.y0, breite, hoehe, seite: lage.seite };
      gesetzt.push(q);
      break;
    }
    ergebnis.set(k.id, gewaehlt);
  }
  return ergebnis;
}

/** Zahlen für die Kopfzeile unter der Grafik: wie viele Spieler fehlen (kein Alter oder kein OVR) und der Kader-Schnitt der OVR. */
export function landkartenKenndaten(spieler: ReadonlyArray<LandkartenSpieler>): { gesetzt: LandkartenSpieler[]; ohneAlter: number; schnittOvr: number | null } {
  const gesetzt = spieler.filter((s) => typeof s.alter === "number" && typeof s.ovr === "number");
  const mitOvr = spieler.filter((s) => typeof s.ovr === "number");
  const schnittOvr = mitOvr.length ? mitOvr.reduce((a, s) => a + (s.ovr as number), 0) / mitOvr.length : null;
  return { gesetzt, ohneAlter: spieler.length - gesetzt.length, schnittOvr };
}
