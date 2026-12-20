/**
 * SICHT-WAECHTER (13.12., Chris: "Bild = Wertung"; docs/regeln/sicht-waechter.md).
 *
 * Die normalen Tests sagen nur, dass das Spiel laeuft. Diese Pruefungen sagen, ob das, was man SIEHT, zu dem passt, was gerechnet wird. Sie lesen eine SPUR:
 * die Aufzeichnung eines ganzen Rennens aus dem Node-Motor (window.__arena.zfSichtLauf, arena-engine/64-06; Laufseite scripts/lib/sicht-waechter-lauf.mjs).
 * Die Pruefungen sind reine Funktionen auf der Spur, ohne Bildvergleich, ohne Browser. Jede hat einen Testfall mit einer absichtlich kaputten Spur
 * (tests/arena-sicht-waechter.test.ts), der rot werden MUSS. Eine weitere Disziplin schliesst sich an, indem ihr Motor dieselbe Spur schreibt.
 *
 *  1. pruefeNaehe   Bei jedem Koerperkontakt (Tackle, Sturz durch Gegner, Foul, Anschieben, Hilfe) stehen Akteur und Ziel in der Rechnung UND im Bild
 *                   hoechstens eine Koerperlaenge auseinander.
 *  2. pruefeBlick   Die gezeigte Blickrichtung der Figur passt zur Bewegungsrichtung auf dem Bildschirm (Sektorbreite je nach Zahl der Richtungen).
 *  3. pruefeKamera  Waehrend eines Ereignisses sind Akteur und Ziel im Bildausschnitt.
 *  4. pruefeWeg     Ein Laeufer steht nie ohne Grund neben dem Weg (Grund: Rausschub oder Lava-Sturz).
 *  5. pruefeKarte   Support-Karten (Anschieben, Hilfe): die Karte steht nur, solange Akteur UND Ziel im Bild stehen, und jedes Support-Ereignis, dessen Paar im Bild steht, hat eine Karte.
 */

/** Alle Grenzen an EINER Stelle. Wer eine aendert, begruendet es in docs/regeln/sicht-waechter.md. */
export const SICHT_GRENZEN = Object.freeze({
  /** Koerperlaenge einer Figur in Metern (Rechnung: Laengsabstand u.pos mal Streckenlaenge). */
  koerperlaengeM: 2.0,
  /** Abstand der Fuesse auf dem Boden: Koerperlaenge plus 0,5 m Versatz zwischen zwei Spuren. */
  bodenM: 2.5,
  /** Abstand im Bild in Figurenhoehen (1,0 = eine Figurenhoehe auf dem Schirm). */
  bildFiguren: 1.0,
  /** Blick: Zugabe zur halben Sektorbreite, in Grad (Hysterese 14 Grad der Richtungswahl plus 10 Grad Kurvenschlupf). */
  blickZugabeGrad: 24,
  /** Blick (nur gemischte Spuren): groesste bauartbedingte Abweichung einer Vier-Richtungs-Figur: halber Sektor 22,5 plus 10 Hysterese plus 45 Abbildung der Diagonalen auf eine Achse, aufgerundet. */
  blickVierRichtungenGrad: 78,
  /** Blick: Bewegung ab dieser Strecke in Schirmeinheiten (ohne Kamera) je Messfenster zaehlt als "laeuft" (darunter steht die Figur). 20.12.: 0,5 auf 1,0 (kriechen am steilen Hang, zwei Einheiten je Sekunde: das seitliche Wackeln der Spur bestimmt dann die Richtung, nicht der Weg). */
  blickMinWelt: 1.0,
  /** Blick: dreht die Bewegung zwischen erster und zweiter Fensterhälfte um mehr als so viele Grad, ist es eine Kurve (Haarnadel): dann zählt die Richtung der zweiten Hälfte. */
  blickKurveGrad: 60,
  /** Blick: Messfenster in Bildern (je Bild 0,05 s Rechenzeit, also 0,5 s). */
  blickFenster: 10,
  /** Blick: erst so viele aufeinanderfolgende falsche Bilder sind ein Befund (0,15 s Rechenzeit, etwa 0,65 s Anzeigezeit). */
  blickLauf: 3,
  /** Kamera: Schonfrist nach dem Ereignis in Rechenzeit (0,1 s, etwa 0,44 s Anzeigezeit), danach muessen beide im Bild sein. */
  kameraSchonfristS: 0.1,
  /** Kamera: Anteil der Bilder im Ereignisfenster, in denen beide im Bild sein muessen. */
  kameraAnteil: 0.9,
  /** Kamera: Standarddauer eines Ereignisses in Anzeigesekunden, wenn die Spur keine nennt. */
  ereignisAnzS: 1.0,
  /** Weg: groesster erlaubter Abstand des Fusses vom Wegrand in Metern (0 = Rand, negativ = auf dem Pflaster). */
  wegToleranzM: 0.05,
  /** Karte: Wartezeit in Anzeigesekunden, binnen der die Kamera zum Paar schwenken (und kein anderes Paar im Halt sein) muss, sonst verfaellt die Karte (arena-engine/64-06 ZF_SUP_KARTE.warteS). */
  karteWarteS: 0.8,
  /** Karte: so lange (Anzeigesekunden) darf eine der beiden Figuren fehlen, bevor die Karte weg ist (ZF_SUP_KARTE.aussenS); die Pruefung zaehlt die letzten so viele Sekunden der Karte nicht mit. */
  karteAussenS: 0.35,
});

/** Welche Ereignisse sind Koerperkontakt (Naehe-Pflicht) und welche muessen zusaetzlich im Bild gezeigt werden (Kamera-Pflicht). Vorbeifahrten (platz, tuer, ueberholt) sind keiner. */
export const KONTAKT_ARTEN: Readonly<Record<string, { naehe: boolean; kamera: boolean }>> = Object.freeze({
  raus: { naehe: true, kamera: true },
  sturz: { naehe: true, kamera: true },
  abprall: { naehe: true, kamera: true },
  anschieben: { naehe: true, kamera: true },
  hilfe: { naehe: true, kamera: true },
  // Grosse Staffel (18.12.): Kontakte im Pulk und die Stabuebergabe (Uebergabe braucht keine Kamera-Pruefung, die Wechselgasse hat eine feste Sicht)
  ellbogen: { naehe: true, kamera: true },
  verhaken: { naehe: true, kamera: true },
  foul: { naehe: true, kamera: true },
  uebergabe: { naehe: true, kamera: false },
  // kommen mit Windschatten und Heilung dazu: windschatten, heilung
});

/**
 * Sektor der Blickrichtung in Grad auf dem Bildschirm (0 = rechts, 90 = nach unten) je Schluessel der Engine (blickAus: 0 hinten, 1 links, 2 vorn, 3 rechts).
 * 10 bis 17: Figuren MIT Diagonal-Streifen zeigen einen von acht Sektoren (10 + k, k = 0 Osten, im Uhrzeigersinn je 45 Grad: 1 SO, 2 S, 3 SW, 4 W, 5 NW, 6 N, 7 NO).
 */
export const BLICK_SCHLUESSEL_WINKEL: Readonly<Record<number, number>> = Object.freeze({ 3: 0, 2: 90, 1: 180, 0: 270, 10: 0, 11: 45, 12: 90, 13: 135, 14: 180, 15: 225, 16: 270, 17: 315 });

export type SichtLaeufer = {
  id: number;
  /** Fuss auf dem Schirm in logischen Bildpunkten (mit Kamera, fuer die Kamera-Pruefung). */
  x: number;
  y: number;
  /** Fuss in Schirmeinheiten OHNE Kamera und Zoom (fuer die Bewegungsrichtung). */
  wx: number;
  wy: number;
  st: "warte" | "lauf" | "ziel";
  /** Art der laufenden Sperre (raus, sturz, ...) oder null. "gang": Wartende auf dem Weg von der Bank zur Wartestelle (Grosse Staffel), die Wegpruefung laesst sie aus. */
  sperre: string | null;
  /** gezeigte Richtung (Schluessel der Engine) oder null (nicht gezeichnet). */
  blick: number | null;
  /** Abstand des Fusses vom Wegrand in Metern, null wenn die Welt keine Wegmaske hat. */
  dd: number | null;
  pos: number;
};
export type SichtBild = {
  t: number; fig: number; kamera: [number, number]; einstellung: string; stufe: string; laeufer: SichtLaeufer[];
  /** Optional (Zeitfahren): das Paar (Akteur, Ziel), das die Kamera gerade im Kontakt-Halt haelt, sonst null. */
  halt?: [number, number] | null;
};
export type SichtEreignis = {
  t: number; art: string; akteur: number; ziel: number; rechnungM: number; bodenM: number; bildPx: number; dauerAnzS: number;
  /**
   * Optional (Grosse Staffel, 18.12.): die Kamera ist erst NACH dieser Zeit (Anzeigesekunden nach dem Ereignis) gefordert, weil die Regie einen gemeldeten Kontakt
   * mit Ansage und Schnitt erst nach einem festen Verzug filmt (84-05, meldeVerzugS). Fehlt es, gilt die Schonfrist `kameraSchonfristS` wie bisher.
   */
  kameraAbS?: number;
};
/** Eine gezeigte Support-Karte (Zeitfahren, Anschieben und Hilfe): `t` = Beginn, `bis` = Ende (null = bis Rennende), `ereignisT` = Zeitpunkt des gerechneten Ereignisses. */
export type SichtKarte = { t: number; bis: number | null; akteur: number; ziel: number; art: string; ereignisT: number };
export type SichtSpur = {
  saat: number;
  kontakt: string | null;
  iso: boolean;
  welt: string | null;
  gemalt: boolean;
  /** Anzeigesekunden je Rechensekunde (ZEIT_DEHNUNG). */
  ds: number;
  /** Zahl der Blick-Sektoren der Engine (BLICK_STUFEN). */
  blickStufen: number;
  /** Gemischte Figuren (Grosse Staffel): Schluessel 0 bis 3 sind Figuren ohne Diagonal-Streifen mit nur vier Richtungen, fuer sie gilt die Grenze von vier Sektoren. */
  blickGemischt?: boolean;
  bildB: number;
  bildH: number;
  ereignisse: SichtEreignis[];
  bilder: SichtBild[];
  /** Support-Karten, die der Takt (64-06) gezeigt hat; fehlt das Feld (andere Disziplinen), wird die Karten-Pruefung uebersprungen. */
  karten?: SichtKarte[];
  /** Paar-Marken (Ring und Band um Akteur und Ziel einer Karte, 61-12 zfPaarMarkeZeichnen): je Karte, wie oft gezeichnet und die groessten Abstaende. Nur Anzeige, fehlt in anderen Disziplinen. */
  marken?: SichtMarke[];
};

export type SichtMarke = { key: string; art: string; akteur: string; ziel: string; t: number; bis: number | null; gezeichnet: number; nie: number; maxBildFig: number; maxBodenM: number; maxRechnungM: number };

export type Befund = { pruefung: "naehe" | "blick" | "kamera" | "weg" | "karte"; saat: number; t: number; text: string };

const r1 = (x: number) => (Math.round(x * 10) / 10).toString().replace(".", ",");
const r2 = (x: number) => (Math.round(x * 100) / 100).toString().replace(".", ",");

/** 1. Naehe: Rechnung und Bild. */
export function pruefeNaehe(spur: SichtSpur): Befund[] {
  const G = SICHT_GRENZEN, aus: Befund[] = [];
  for (const e of spur.ereignisse) {
    if (!KONTAKT_ARTEN[e.art]?.naehe) continue;
    // Figurenhoehe im Bild ZUM ZEITPUNKT des Ereignisses (die Kamera zoomt: 88 Punkte in der Totalen, 131 in der Naheinstellung), nicht die des ersten Bildes.
    let fig = 88, naechst = Infinity;
    for (const b of spur.bilder) { const d = Math.abs(b.t - e.t); if (d < naechst) { naechst = d; fig = b.fig; } }
    const teile: string[] = [];
    if (e.rechnungM > G.koerperlaengeM) teile.push(`in der Rechnung ${r1(e.rechnungM)} m (erlaubt ${r1(G.koerperlaengeM)} m)`);
    if (e.bodenM > G.bodenM) teile.push(`auf dem Boden ${r1(e.bodenM)} m (erlaubt ${r1(G.bodenM)} m)`);
    if (e.bildPx > G.bildFiguren * fig) teile.push(`im Bild ${Math.round(e.bildPx)} Punkte (erlaubt ${Math.round(G.bildFiguren * fig)})`);
    if (teile.length) aus.push({ pruefung: "naehe", saat: spur.saat, t: e.t, text: `${e.art}: Laeufer ${e.akteur} und ${e.ziel} stehen zu weit auseinander, ${teile.join(", ")}` });
  }
  return aus;
}

function winkelDifferenz(a: number, b: number): number {
  let d = Math.abs(a - b) % 360;
  if (d > 180) d = 360 - d;
  return d;
}

/** 2. Blick: gezeigte Richtung gegen die Bewegung auf dem Schirm. */
export function pruefeBlick(spur: SichtSpur): Befund[] {
  const G = SICHT_GRENZEN, aus: Befund[] = [];
  const grenze = 180 / Math.max(1, spur.blickStufen) + G.blickZugabeGrad;
  const ids = new Set<number>();
  for (const b of spur.bilder) for (const l of b.laeufer) ids.add(l.id);
  for (const id of ids) {
    const reihe = spur.bilder.map((b) => ({ t: b.t, l: b.laeufer.find((q) => q.id === id) }));
    let folge = 0, erstesT = 0, schlimmste = 0, stelle = "";
    const schliesse = () => {
      if (folge >= G.blickLauf) aus.push({ pruefung: "blick", saat: spur.saat, t: erstesT, text: `Laeufer ${id} schaut ${folge} Messbilder lang in die falsche Richtung (${stelle}, bis ${Math.round(schlimmste)} Grad daneben, erlaubt ${Math.round(grenze)} Grad)` });
      folge = 0; schlimmste = 0;
    };
    for (let i = G.blickFenster; i < reihe.length; i++) {
      const jetzt = reihe[i].l, davor = reihe[i - G.blickFenster].l;
      if (!jetzt || !davor || jetzt.blick == null || BLICK_SCHLUESSEL_WINKEL[jetzt.blick] === undefined) { schliesse(); continue; }
      let ruhig = true;
      for (let k = i - G.blickFenster; k <= i; k++) { const q = reihe[k].l; if (!q || q.st !== "lauf" || q.sperre) { ruhig = false; break; } }
      const dx = jetzt.wx - davor.wx, dy = jetzt.wy - davor.wy;
      if (!ruhig || Math.hypot(dx, dy) < G.blickMinWelt) { schliesse(); continue; }
      const soll = (Math.atan2(dy, dx) * 180) / Math.PI, ist = BLICK_SCHLUESSEL_WINKEL[jetzt.blick];
      let d = winkelDifferenz(soll, ist);
      // KURVE (20.12., Feld-Etappe, Haarnadel der Strecke): dreht die Bewegung im Fenster um mehr als blickKurveGrad, hinkt die mittlere Richtung des ganzen Fensters der gezeigten hinterher (die Figur schaut zu Recht dorthin,
      // wohin sie gerade läuft). Dann gilt die Richtung der zweiten Fensterhälfte, wenn sie besser passt. Gerade Läufe (und jede kaputte Spur mit falscher Richtung auf gerader Strecke) bleiben streng.
      const mitte = reihe[i - Math.floor(G.blickFenster / 2)].l;
      if (mitte) {
        const h1 = (Math.atan2(mitte.wy - davor.wy, mitte.wx - davor.wx) * 180) / Math.PI, h2 = (Math.atan2(jetzt.wy - mitte.wy, jetzt.wx - mitte.wx) * 180) / Math.PI;
        if (Math.hypot(jetzt.wx - mitte.wx, jetzt.wy - mitte.wy) >= G.blickMinWelt / 2 && winkelDifferenz(h1, h2) > G.blickKurveGrad) d = Math.min(d, winkelDifferenz(h2, ist));
      }
      // Gemischte Spuren (Grosse Staffel): Figuren ohne Diagonal-Streifen (Schluessel 0 bis 3) zeigen nur vier Richtungen und legen Diagonalen auf eine Achse (BLICK_8_AUF_4): bauartbedingt bis blickVierRichtungenGrad daneben.
      const grenzeFigur = spur.blickGemischt && jetzt.blick < 10 ? Math.max(grenze, G.blickVierRichtungenGrad) : grenze;
      if (d > grenzeFigur) { if (!folge) { erstesT = reihe[i].t; stelle = `Bewegung ${Math.round(((soll % 360) + 360) % 360)} Grad, gezeigt ${ist} Grad`; } folge++; schlimmste = Math.max(schlimmste, d); }
      else schliesse();
    }
    schliesse();
  }
  return aus;
}

/** 3. Kamera: Akteur und Ziel im Bildausschnitt, solange das Ereignis laeuft. */
export function pruefeKamera(spur: SichtSpur): Befund[] {
  const G = SICHT_GRENZEN, aus: Befund[] = [];
  for (const e of spur.ereignisse) {
    if (!KONTAKT_ARTEN[e.art]?.kamera) continue;
    const dauerS = (e.dauerAnzS > 0 ? e.dauerAnzS : G.ereignisAnzS) / Math.max(1e-6, spur.ds);
    const ab = e.kameraAbS != null ? e.kameraAbS : G.kameraSchonfristS;
    const fenster = spur.bilder.filter((b) => b.t >= e.t + ab && b.t <= e.t + dauerS);
    if (!fenster.length) continue;
    let drin = 0, fehlt = "";
    for (const b of fenster) {
      const sichtbar = (id: number) => {
        const l = b.laeufer.find((q) => q.id === id);
        return !!l && l.x >= 0.3 * b.fig && l.x <= spur.bildB - 0.3 * b.fig && l.y - b.fig >= 0 && l.y <= spur.bildH;
      };
      const a = sichtbar(e.akteur), z = sichtbar(e.ziel);
      if (a && z) drin++; else if (!fehlt) fehlt = `${!a ? `Akteur ${e.akteur}` : ""}${!a && !z ? " und " : ""}${!z ? `Ziel ${e.ziel}` : ""}`;
    }
    const anteil = drin / fenster.length;
    if (anteil < G.kameraAnteil) aus.push({ pruefung: "kamera", saat: spur.saat, t: e.t, text: `${e.art}: ${fehlt} liegt waehrend des Ereignisses ausserhalb des Bildes (nur in ${Math.round(anteil * 100)} % der ${fenster.length} Messbilder beide im Bild, verlangt ${Math.round(G.kameraAnteil * 100)} %)` });
  }
  return aus;
}

/** 4. Weg: der Fuss steht auf dem Pflaster, ausser beim Rausschub oder Lava-Sturz. */
export function pruefeWeg(spur: SichtSpur): Befund[] {
  const G = SICHT_GRENZEN, aus: Befund[] = [];
  if (!spur.gemalt) return aus;
  const laufend = new Map<number, { t: number; n: number; max: number }>();
  const meld = (id: number, ende: number) => {
    const l = laufend.get(id); if (!l) return;
    aus.push({ pruefung: "weg", saat: spur.saat, t: l.t, text: `Laeufer ${id} steht ${l.n} Messbilder lang neben dem Weg (bis ${r2(l.max)} m ueber dem Rand, erlaubt ${r2(G.wegToleranzM)} m) ohne Rausschub oder Sturz, bis ${r2(ende)} s` });
    laufend.delete(id);
  };
  for (const b of spur.bilder) for (const l of b.laeufer) {
    const draussen = l.dd != null && l.dd > G.wegToleranzM && l.sperre !== "raus" && l.sperre !== "sturz" && l.sperre !== "gang";
    if (draussen) { const s = laufend.get(l.id); if (s) { s.n++; s.max = Math.max(s.max, l.dd as number); } else laufend.set(l.id, { t: b.t, n: 1, max: l.dd as number }); }
    else meld(l.id, b.t);
  }
  const letzte = spur.bilder.length ? spur.bilder[spur.bilder.length - 1].t : 0;
  for (const id of [...laufend.keys()]) meld(id, letzte);
  return aus;
}

/** Beide Figuren im Bildausschnitt (ganze Figur, Kopf bis Fuss): dieselbe Pruefung wie bei der Kamera. */
function beideImBild(spur: SichtSpur, b: SichtBild, a: number, z: number): boolean {
  const sichtbar = (id: number) => { const l = b.laeufer.find((q) => q.id === id); return !!l && l.x >= 0.3 * b.fig && l.x <= spur.bildB - 0.3 * b.fig && l.y - b.fig >= 0 && l.y <= spur.bildH; };
  return sichtbar(a) && sichtbar(z);
}

/** Das Bild gehoert dem Paar: kein Kontakt-Halt, der Halt dieses Paares oder (Hilfe) der Halt des Geholfenen; sonst haelt die Kamera eine andere Szene. */
function haltFrei(b: SichtBild, art: string, akteur: number, ziel: number): boolean {
  return !b.halt || (b.halt[0] === akteur && b.halt[1] === ziel) || (b.halt[0] === ziel && b.halt[1] === akteur) || (art === "hilfe" && b.halt.includes(ziel));
}

/**
 * 5. Karte (Support, 20.12., Chris: "die Karte nennt Dark Lady und Grizz, die Kamera zeigt SER allein"): Die Support-Karte ("X schiebt Y an", "X zieht Y hoch") steht nur, solange Akteur und Ziel im Bild stehen
 * (Anteil wie bei der Kamera, die letzten `karteAussenS` Sekunden zaehlen nicht: so lange darf eine Figur fehlen, bevor die Karte weg ist). Und: steht das Paar eines Support-Ereignisses binnen `karteWarteS` im Bild,
 * muss es eine Karte geben (die eigene, oder die eines gleichzeitigen Support-Ereignisses, das sie abgeloest hat: eine Karte je Moment). Ohne `karten` in der Spur (andere Disziplinen) nichts zu pruefen.
 */
export function pruefeKarte(spur: SichtSpur): Befund[] {
  const G = SICHT_GRENZEN, aus: Befund[] = [], karten = spur.karten;
  if (!karten) return aus;
  const ds = Math.max(1e-6, spur.ds), letzte = spur.bilder.length ? spur.bilder[spur.bilder.length - 1].t : 0;
  for (const k of karten) {
    const bis = (k.bis ?? letzte) - G.karteAussenS / ds;
    const fenster = spur.bilder.filter((b) => b.t >= k.t && b.t <= bis);
    if (!fenster.length) continue;
    const drin = fenster.filter((b) => haltFrei(b, k.art, k.akteur, k.ziel) && beideImBild(spur, b, k.akteur, k.ziel)).length, anteil = drin / fenster.length;
    if (anteil < G.kameraAnteil) aus.push({ pruefung: "karte", saat: spur.saat, t: k.t, text: `Support-Karte ${k.art} (Akteur ${k.akteur}, Ziel ${k.ziel}) steht, obwohl nur in ${Math.round(anteil * 100)} % der ${fenster.length} Messbilder beide im Bild sind und die Kamera kein anderes Paar haelt (verlangt ${Math.round(G.kameraAnteil * 100)} %)` });
  }
  const support = spur.ereignisse.filter((e) => e.art === "anschieben" || e.art === "hilfe");
  for (const e of support) {
    const warte = G.karteWarteS / ds;
    const imBild = spur.bilder.some((b) => b.t >= e.t && b.t <= e.t + warte && haltFrei(b, e.art, e.akteur, e.ziel) && beideImBild(spur, b, e.akteur, e.ziel));
    if (!imBild) continue;
    const eigene = karten.some((k) => Math.abs(k.ereignisT - e.t) < 0.02 && k.akteur === e.akteur && k.ziel === e.ziel);
    const abgeloest = support.some((o) => o !== e && o.t > e.t - 0.02 && o.t <= e.t + warte);
    if (!eigene && !abgeloest) aus.push({ pruefung: "karte", saat: spur.saat, t: e.t, text: `${e.art}: Akteur ${e.akteur} und Ziel ${e.ziel} stehen im Bild, aber die Support-Karte fehlt` });
  }
  return aus;
}

export type PruefName = "naehe" | "blick" | "kamera" | "weg" | "karte";
export const PRUEFUNGEN: Readonly<Record<PruefName, (s: SichtSpur) => Befund[]>> = Object.freeze({ naehe: pruefeNaehe, blick: pruefeBlick, kamera: pruefeKamera, weg: pruefeWeg, karte: pruefeKarte });

export function pruefeAlle(spur: SichtSpur): Record<PruefName, Befund[]> {
  return { naehe: pruefeNaehe(spur), blick: pruefeBlick(spur), kamera: pruefeKamera(spur), weg: pruefeWeg(spur), karte: pruefeKarte(spur) };
}

/**
 * ERWARTET ROT: bekannte Fehler, die der Waechter schon auf main findet. Sie machen die CI nicht rot, solange sie rot SIND; sobald der Fix
 * gemergt ist und die Pruefung gruen wird, wird sie mit "ERWARTET ROT, IST ABER GRUEN" rot, und der Fix-PR streicht den Eintrag hier
 * (und in docs/regeln/sicht-waechter.md). So bleibt kein Eintrag stehen, der nichts mehr schuetzt. Schluessel: `<disziplin>/<lauf>/<pruefung>`.
 */
export const ERWARTET_ROT: Readonly<Record<string, string>> = Object.freeze({
  "staffel-gross/liga/kamera": "Grosse Staffel, Saat 12, t=224,97 s: ein Ellbogen (Akteur 49 gegen Ziel 25) in einem Pulk mehr als eine Bildbreite abseits der Spitzengruppe bleibt ausser Bild, weil die Regie (84-05) in diesem Moment die Spitze und danach einen Fuehrungswechsel filmt (Wichtigkeit). Alle uebrigen Kontakte der drei Saaten sind im Bild. Behebung gehoert in die Regie-Prioritaet (Kontakt-Kamera), nicht in den Anschluss B1.",
});
