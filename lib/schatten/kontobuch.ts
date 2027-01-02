/**
 * KONTOBUCH DER SCHATTEN-WELT (Scheibe W0, 20.12.2026; Konzept `/mnt/project-files/transferwelt/wirtschaftssystem-fable-20-12.md` Abschnitt 4 und 12).
 *
 * Chris 20.12.: Geschlossenes Geldsystem, Kontoauszug je Klub. Dieses Modul MISST nur: es schreibt Buchungszeilen mit, wenn ein Aufrufer es
 * einschaltet (`mitKontobuch`), und wertet sie danach aus. Im Spiel ist es nie eingeschaltet; die Rechenwege (`schatten-kern.ts`,
 * `auslands-kern.ts`, `auslands-angebote.ts`) rufen nur `bucheKonto(...)`, das ohne Aufzeichnung nichts tut. Kein Wert, keine Reihenfolge, kein
 * Zufall ändert sich, der Wertungs-Fingerabdruck bleibt gleich.
 *
 * Jede Buchung hat einen Betrag MIT Vorzeichen (Wirkung auf die Kasse des Klubs) und eine Klasse:
 *  - QUELLE: Geld kommt in die Welt (Einnahmen, Startkasse),
 *  - SENKE: Geld verlässt die Welt (Gehälter, Handgeld, Verwaltung, Zinsen an die Bank),
 *  - UMLAUF: Geld wechselt nur den Besitzer (Ablösen); beide Seiten tragen dieselbe `gruppe` und heben sich auf.
 * LÖCHER sind Quellen ohne Geber, die das Konzept abschafft (Verkauf an den freien Pool für 36 % Marktwert: Rückfederung, Notverkauf, „Ersetzen“).
 *
 * WÄCHTER „Geld bleibt erhalten“ (hart): für jeden Klub muss Kasse nach = Kasse vor + Summe seiner Buchungen gelten (Abweichung = Geld aus dem
 * Nichts oder verschwundenes Geld ohne Buchung), und jede Umlauf-Gruppe, deren beide Seiten in der Welt liegen, muss sich auf null aufheben.
 * Alles andere (Löcher, Quellen minus Senken) sind HINWEISE mit Ampel nach Konzept Abschnitt 9.
 */
import type { SchattenWeltDaten } from "./schatten-typen";

export type KontoKlasse = "quelle" | "senke" | "umlauf";

export type KontoArt =
  | "startkasse"
  | "einnahmen"
  | "gehalt"
  | "verwaltung"
  | "zinsen"
  | "handgeld"
  | "kredit_aufnahme"
  | "kredit_zins"
  | "kredit_tilgung"
  | "klubkredit_aufnahme"
  | "klubkredit_zins"
  | "klubkredit_tilgung"
  | "abfindung"
  | "rueckfluss"
  | "gebaeude_bau"
  | "gebaeude_unterhalt"
  | "abloese_gezahlt"
  | "abloese_erhalten"
  | "apron_gezahlt"
  | "apron_erhalten"
  | "pool_erloes_rueckfederung"
  | "pool_erloes_notverkauf"
  | "pool_erloes_ersetzt";

export const KONTO_ARTEN: Record<KontoArt, { klasse: KontoKlasse; loch: boolean; text: string }> = {
  startkasse: { klasse: "quelle", loch: false, text: "Startkasse (einmalig beim Anlegen der Welt)" },
  einnahmen: { klasse: "quelle", loch: false, text: "Einnahmen der Saison" },
  gehalt: { klasse: "senke", loch: false, text: "Gehälter" },
  verwaltung: { klasse: "senke", loch: false, text: "Verwaltung" },
  zinsen: { klasse: "senke", loch: false, text: "Zinsen auf Schulden" },
  handgeld: { klasse: "senke", loch: false, text: "Handgeld an Spieler aus dem freien Pool" },
  kredit_aufnahme: { klasse: "quelle", loch: false, text: "Bankkredit aufgenommen (Stempel kaderSicherung)" },
  kredit_zins: { klasse: "senke", loch: false, text: "Kreditzins an die Bank" },
  kredit_tilgung: { klasse: "senke", loch: false, text: "Kredittilgung an die Bank" },
  klubkredit_aufnahme: { klasse: "umlauf", loch: false, text: "Kredit von einem unserer Klubs (Stempel geldverleiher)" },
  klubkredit_zins: { klasse: "umlauf", loch: false, text: "Kreditzins an einen unserer Klubs" },
  klubkredit_tilgung: { klasse: "umlauf", loch: false, text: "Kredittilgung an einen unserer Klubs" },
  abfindung: { klasse: "senke", loch: false, text: "Abfindung an einen Spieler mit laufendem Vertrag, den der Klub loswird (Stempel geldKreislauf)" },
  rueckfluss: { klasse: "quelle", loch: false, text: "Handgeld und Abfindungen der Vorsaison fliessen zurueck (Stempel geldLuecken)" },
  gebaeude_bau: { klasse: "senke", loch: false, text: "Ausbaustufe gebaut (Stempel geldVerteilung)" },
  gebaeude_unterhalt: { klasse: "senke", loch: false, text: "Unterhalt und Pflege des Ausbaus" },
  apron_gezahlt: { klasse: "umlauf", loch: false, text: "Apron-Abgabe gezahlt (Stempel apronRegel, Topf bleibt in der Liga)" },
  apron_erhalten: { klasse: "umlauf", loch: false, text: "Apron-Ausgleich erhalten" },
  abloese_gezahlt: { klasse: "umlauf", loch: false, text: "Ablöse gezahlt" },
  abloese_erhalten: { klasse: "umlauf", loch: false, text: "Ablöse erhalten" },
  pool_erloes_rueckfederung: { klasse: "quelle", loch: true, text: "Rückfederung: Verkauf an den Pool zu 36 % Marktwert, Geld aus dem Nichts" },
  pool_erloes_notverkauf: { klasse: "quelle", loch: true, text: "Notverkauf: Verkauf an den Pool zu 36 % Marktwert, Geld aus dem Nichts" },
  pool_erloes_ersetzt: { klasse: "quelle", loch: true, text: "Ersetzen: Verkauf an den Pool zu 36 % Marktwert, Geld aus dem Nichts" },
};

export type Buchung = {
  saison: number;
  /** Klub-Kennung ("AUR-1-01"). */
  klub: string;
  art: KontoArt;
  /** Wirkung auf die Kasse des Klubs (C, mit Vorzeichen). */
  betrag: number;
  /** Gegenseite bei Umlauf: Klub-Kennung, oder `uns:<teamId>` für ein Team von uns (Geld über die Grenze). */
  gegenpartei?: string;
  /** Beide Seiten eines Umlaufs tragen dieselbe Gruppe. */
  gruppe?: string;
};

export type Kontobuch = { saison: number; buchungen: Buchung[] };

export const neuesKontobuch = (saison = 0): Kontobuch => ({ saison, buchungen: [] });

let AKTIV: Kontobuch | null = null;

/** Führt `fn` mit eingeschaltetem Kontobuch aus; danach ist der vorige Zustand wieder da (auch bei einem Fehler). */
export function mitKontobuch<T>(buch: Kontobuch, fn: () => T): T {
  const vorher = AKTIV;
  AKTIV = buch;
  try {
    return fn();
  } finally {
    AKTIV = vorher;
  }
}

export const kontobuchAktiv = (): boolean => AKTIV !== null;

/** Wie `mitKontobuch` mit eigenem Buch; lief schon eine Aufzeichnung (Messlauf), bekommt sie dieselben Buchungen auch. */
export function mitMitschrift<T>(saison: number, fn: () => T): { ergebnis: T; buchungen: Buchung[] } {
  const buch = neuesKontobuch(saison);
  const aussen = AKTIV;
  const ergebnis = mitKontobuch(buch, fn);
  aussen?.buchungen.push(...buch.buchungen);
  return { ergebnis, buchungen: buch.buchungen };
}

/** Saison der folgenden Buchungen (nur wirksam, wenn aufgezeichnet wird). */
export function kontoSaison(saison: number): void {
  if (AKTIV) AKTIV.saison = saison;
}

/** Eine Buchung. Ohne eingeschaltetes Kontobuch passiert nichts (der Spielablauf bleibt unberührt). Nullbeträge werden nicht gebucht. */
export function bucheKonto(klub: string, art: KontoArt, betrag: number, zusatz?: { gegenpartei?: string; gruppe?: string }): void {
  if (!AKTIV || !Number.isFinite(betrag) || betrag === 0) return;
  AKTIV.buchungen.push({ saison: AKTIV.saison, klub, art, betrag, ...(zusatz?.gegenpartei ? { gegenpartei: zusatz.gegenpartei } : {}), ...(zusatz?.gruppe ? { gruppe: zusatz.gruppe } : {}) });
}

/** Rundungsrauschen: jede Kassenänderung im Kern ist auf eine Stelle gerundet (`runde`), also höchstens 0,05 je Änderung. */
export const KONTO_RUNDUNG_JE_BUCHUNG = 0.06;

export type KlubAuszug = {
  klub: string;
  kasseVor: number;
  kasseNach: number;
  /** Summe der Buchungen je Art. */
  jeArt: Partial<Record<KontoArt, number>>;
  summe: number;
  /** kasseNach − kasseVor − summe: ungebuchte Kassenänderung (soll 0 sein, bis auf Rundung). */
  abweichung: number;
  buchungen: number;
};

export type KontobuchAuswertung = {
  auszuege: KlubAuszug[];
  /** Summe je Klasse über alle Klubs (Umlauf ist nur die Welt-Seite, ohne die Gegenseite bei uns). */
  quellen: number;
  senken: number;
  umlaufWelt: number;
  /** Quellen ohne Geber (Löcher), je Art und zusammen. */
  loecher: Partial<Record<KontoArt, number>>;
  loecherSumme: number;
  /** Geld über die Grenze zu unseren Teams, netto aus Sicht der Welt (negativ = die Welt zahlt an uns). */
  grenzeNetto: number;
  /** Einnahmen der Welt (Bezug der Ampeln). */
  einnahmen: number;
  /** Quellen minus Senken geteilt durch die Einnahmen (Ampel: ±2 % grün, ±4 % gelb). */
  quellenMinusSenkenAnteil: number;
  /** Kasse vor/nach (Summe) und Änderung. */
  kasseVor: number;
  kasseNach: number;
  verstoesse: string[];
  warnungen: string[];
};

export const AMPEL_QUELLEN_SENKEN_GRUEN = 0.02;
export const AMPEL_QUELLEN_SENKEN_GELB = 0.04;

/**
 * Wertet ein aufgezeichnetes Kontobuch aus. `vorher` = Welt vor dem gerechneten Schritt (null = Welt wird erst angelegt, Kasse vor = 0),
 * `nachher` = Welt danach. Es zählen nur Buchungen der Saison `saison` (ohne Angabe alle).
 */
export function kontobuchAuswerten(eingabe: { vorher: SchattenWeltDaten | null; nachher: SchattenWeltDaten; buch: Kontobuch; saison?: number }): KontobuchAuswertung {
  const { vorher, nachher, buch } = eingabe;
  const zeilen = buch.buchungen.filter((b) => eingabe.saison === undefined || b.saison === eingabe.saison);
  const vorKasse = new Map((vorher?.teams ?? []).map((t) => [t.id, t.kasse] as const));
  const verstoesse: string[] = [];
  const warnungen: string[] = [];

  const jeKlub = new Map<string, Buchung[]>();
  for (const b of zeilen) (jeKlub.get(b.klub) ?? jeKlub.set(b.klub, []).get(b.klub)!).push(b);

  const auszuege: KlubAuszug[] = nachher.teams.map((t) => {
    const liste = jeKlub.get(t.id) ?? [];
    const jeArt: Partial<Record<KontoArt, number>> = {};
    let summe = 0;
    for (const b of liste) {
      jeArt[b.art] = (jeArt[b.art] ?? 0) + b.betrag;
      summe += b.betrag;
    }
    const kasseVor = vorKasse.get(t.id) ?? 0;
    const abweichung = t.kasse - kasseVor - summe;
    const toleranz = KONTO_RUNDUNG_JE_BUCHUNG * Math.max(1, liste.length);
    if (Math.abs(abweichung) > toleranz) {
      verstoesse.push(
        `Klub ${t.id}: Kasse ${kasseVor.toFixed(1)} → ${t.kasse.toFixed(1)} (${(t.kasse - kasseVor).toFixed(1)}), gebucht ${summe.toFixed(1)}, ungebucht ${abweichung.toFixed(2)} C (${abweichung > 0 ? "Geld aus dem Nichts" : "Geld verschwunden"})`,
      );
    }
    return { klub: t.id, kasseVor, kasseNach: t.kasse, jeArt, summe, abweichung, buchungen: liste.length };
  });
  // Buchungen auf Klubs, die es nicht gibt, sind ein Fehler im Aufrufer.
  const bekannt = new Set(nachher.teams.map((t) => t.id));
  for (const klub of jeKlub.keys()) if (!bekannt.has(klub)) verstoesse.push(`Buchung auf unbekannten Klub ${klub}`);

  let quellen = 0;
  let senken = 0;
  let umlaufWelt = 0;
  let einnahmen = 0;
  let grenzeNetto = 0;
  const loecher: Partial<Record<KontoArt, number>> = {};
  let loecherSumme = 0;
  const gruppen = new Map<string, number>();
  for (const b of zeilen) {
    const art = KONTO_ARTEN[b.art];
    if (art.klasse === "quelle") quellen += b.betrag;
    else if (art.klasse === "senke") senken += b.betrag;
    else umlaufWelt += b.betrag;
    if (b.art === "einnahmen") einnahmen += b.betrag;
    if (art.loch) {
      loecher[b.art] = (loecher[b.art] ?? 0) + b.betrag;
      loecherSumme += b.betrag;
    }
    if (art.klasse === "umlauf") {
      if (b.gegenpartei?.startsWith("uns:")) grenzeNetto += b.betrag;
      else if (b.gruppe) gruppen.set(b.gruppe, (gruppen.get(b.gruppe) ?? 0) + b.betrag);
      else verstoesse.push(`Umlauf-Buchung ohne Gruppe bei ${b.klub} (${b.art} ${b.betrag.toFixed(1)})`);
    }
  }
  for (const [gruppe, saldo] of gruppen) {
    if (Math.abs(saldo) > 0.06) verstoesse.push(`Umlauf ${gruppe}: beide Seiten heben sich nicht auf (${saldo.toFixed(2)} C)`);
  }

  const quellenMinusSenkenAnteil = einnahmen > 0 ? (quellen + senken) / einnahmen : 0;
  if (loecherSumme > 0) {
    const teile = (Object.entries(loecher) as Array<[KontoArt, number]>).map(([a, v]) => `${KONTO_ARTEN[a].text.split(":")[0]} ${v.toFixed(0)}`).join(", ");
    warnungen.push(`Geld aus dem Nichts: ${loecherSumme.toFixed(0)} C (${einnahmen > 0 ? ((100 * loecherSumme) / einnahmen).toFixed(1) : "?"} % der Einnahmen; ${teile})`);
  }
  const abs = Math.abs(quellenMinusSenkenAnteil);
  if (einnahmen > 0 && abs > AMPEL_QUELLEN_SENKEN_GRUEN) {
    warnungen.push(`Quellen minus Senken ${(100 * quellenMinusSenkenAnteil).toFixed(1)} % der Einnahmen (${abs > AMPEL_QUELLEN_SENKEN_GELB ? "rot" : "gelb"}; grün bis ±${100 * AMPEL_QUELLEN_SENKEN_GRUEN} %)`);
  }
  const kasseVorSumme = auszuege.reduce((a, z) => a + z.kasseVor, 0);
  const kasseNachSumme = auszuege.reduce((a, z) => a + z.kasseNach, 0);
  return {
    auszuege,
    quellen,
    senken,
    umlaufWelt,
    loecher,
    loecherSumme,
    grenzeNetto,
    einnahmen,
    quellenMinusSenkenAnteil,
    kasseVor: kasseVorSumme,
    kasseNach: kasseNachSumme,
    verstoesse,
    warnungen,
  };
}

/** Kontoauszug eines Klubs als Text (eine Zeile je Art, danach Kasse vor/nach). */
export function klubAuszugAlsText(z: KlubAuszug): string {
  const zeilen = (Object.keys(z.jeArt) as KontoArt[]).map((a) => `  ${KONTO_ARTEN[a].text.padEnd(78)} ${(z.jeArt[a] ?? 0).toFixed(1).padStart(9)}`);
  return [`${z.klub}: Kasse vor ${z.kasseVor.toFixed(1)}`, ...zeilen, `  Kasse nach ${z.kasseNach.toFixed(1)}, ungebucht ${z.abweichung.toFixed(2)}`].join("\n");
}

/** Lesbare Zusammenfassung für das Skript. */
export function kontobuchAlsText(a: KontobuchAuswertung, titel = "Kontobuch der Welt"): string {
  const c = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(0)}`;
  const rows: string[] = [`${titel}: ${a.auszuege.length} Klubs, Kasse ${a.kasseVor.toFixed(0)} → ${a.kasseNach.toFixed(0)} C`];
  rows.push(`  Quellen ${c(a.quellen)} C (davon Löcher ${c(a.loecherSumme)}), Senken ${c(a.senken)} C, Umlauf Welt ${c(a.umlaufWelt)} C, über die Grenze ${c(a.grenzeNetto)} C`);
  const jeArt: Partial<Record<KontoArt, number>> = {};
  for (const z of a.auszuege) for (const [art, v] of Object.entries(z.jeArt) as Array<[KontoArt, number]>) jeArt[art] = (jeArt[art] ?? 0) + v;
  for (const art of Object.keys(KONTO_ARTEN) as KontoArt[]) {
    if (jeArt[art] === undefined) continue;
    rows.push(`  ${KONTO_ARTEN[art].text.padEnd(78)} ${c(jeArt[art]!).padStart(9)} ${KONTO_ARTEN[art].loch ? " <- LOCH" : ""}`);
  }
  rows.push(`  Quellen minus Senken: ${(100 * a.quellenMinusSenkenAnteil).toFixed(1)} % der Einnahmen (${a.einnahmen.toFixed(0)} C)`);
  const ungebucht = a.auszuege.filter((z) => Math.abs(z.abweichung) > KONTO_RUNDUNG_JE_BUCHUNG * Math.max(1, z.buchungen));
  rows.push(ungebucht.length === 0 ? "  Geld bleibt erhalten: JA, jede Kassenänderung ist gebucht" : `  Geld bleibt erhalten: NEIN, ${ungebucht.length} Klubs mit ungebuchter Änderung`);
  if (a.verstoesse.length > 0) rows.push(`VERSTÖSSE (${a.verstoesse.length}):\n  - ${a.verstoesse.slice(0, 20).join("\n  - ")}`);
  if (a.warnungen.length > 0) rows.push(`Hinweise (${a.warnungen.length}):\n  - ${a.warnungen.slice(0, 20).join("\n  - ")}`);
  return rows.join("\n");
}
