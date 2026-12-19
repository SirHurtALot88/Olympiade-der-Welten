/**
 * Markt-Monitor, gemeinsamer Kern (19.12., Chris): Kennzahlen und Ampeln dafür, ob der Transfermarkt gesund ist.
 * Reines Werkzeug ohne Spielwirkung. Zwei Quellen füttern denselben Kern:
 *   - `abbild.ts`  liest das echte Spielstand-Abbild (CLAUDE.md „Spielstände holen“),
 *   - `modell.ts`  liest das Wirtschafts-Modell (`scripts/wirtschafts-modell`) über viele Saisons.
 * Beide liefern je Saison und Liga eine Liste `TeamStand` (ein Eintrag je Team) und eine Zählung `Ereignisse`.
 * Wo eine Quelle eine Zahl nicht kennt, steht `null` (Anzeige „–“, Ampel grau), nie eine geschätzte Null.
 */

export type LigaWahl = "alle" | 1 | 2;

export type TeamStand = {
  team: string;
  liga: 1 | 2 | null;
  /** Kader am Saisonende (Modell: vor den Vertragsenden), im Abbild der heutige Kader. */
  kader: number;
  kasse: number;
  /** Notkredit in der Saison genommen (Modell) bzw. Kasse unter 0 (Abbild). */
  notkredit: boolean;
  /** Jahresgehalt des Kaders und Jahreseinnahmen (Sponsor, Tickets, Marketing, Gebäude); `null`, wenn die Quelle sie nicht liefert. */
  gehalt: number | null;
  einnahmen: number | null;
  /** Für Käufe ausgegebenes Geld in der Saison (Ablöse und Handgeld), Grundlage des Hortens. */
  kaufAusgaben: number;
};

export type Ereignisse = {
  /** Spieler, die den Besitzer wechseln (Käufe zwischen Teams, vom Markt, ablösefrei, ins Ausland). */
  wechselGesamt: number | null;
  zwischenTeams: number | null;
  /** Käufe freier Spieler (vom Markt oder Pool, ablösefrei). */
  freieKaeufe: number | null;
  vermittlerVerkaeufe: number | null;
  verlaengerungen: number | null;
  ausgelaufen: number | null;
};

export type MonitorZeile = {
  saison: number;
  liga: LigaWahl;
  teams: number;
  wechselGesamt: number | null;
  zwischenTeams: number | null;
  freieKaeufe: number | null;
  vermittlerVerkaeufe: number | null;
  verlaengerungen: number | null;
  ausgelaufen: number | null;
  /** Anteil der Verlängerungen an allen Vertragsenden (Verlängerung + Auslauf), `null` ohne beide Zahlen. */
  verlaengerungsQuote: number | null;
  kaderMin: number;
  kaderMittel: number;
  kaderMax: number;
  kaderAusserhalb13bis15: number;
  kasseMin: number;
  kasseMedian: number;
  kasseMax: number;
  kasseSumme: number;
  notkredit: number;
  hortenKader: number;
  hortenKasse: number;
  hortenTeams: string[];
  gehaltSumme: number | null;
  einnahmenSumme: number | null;
  /** Gehaltssumme durch Einnahmensumme, `null` ohne beide Summen. */
  gehaltZuEinnahmen: number | null;
};

/** Schwellen, an einer Stelle (Vorschlag, Chris 19.12.: Kader 13 bis 15, kein Horten, nichts sinkt). */
export const SCHWELLEN = {
  kaderZielMin: 13,
  kaderZielMax: 15,
  /** Ab so vielen Spielern gilt ein Kader als gehortet (Ziel höchstens 15). */
  hortKader: 16,
  /** Kasse ab diesem Vielfachen des Median-Kassenstands … */
  hortKasseVielfaches: 2,
  /** … und mit Käufen unter diesem Anteil der Kasse in der Saison gilt sie als gehortet. */
  hortKasseAusgabeAnteil: 0.1,
};

const runde = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const summe = (l: number[]) => l.reduce((a, b) => a + b, 0);
const median = (l: number[]) => {
  if (!l.length) return 0;
  const s = [...l].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};

export function monitorZeile(saison: number, liga: LigaWahl, alle: TeamStand[], e: Ereignisse): MonitorZeile {
  const t = liga === "alle" ? alle : alle.filter((x) => x.liga === liga);
  const kader = t.map((x) => x.kader);
  const kasse = t.map((x) => x.kasse);
  const med = median(kasse);
  const hortKader = t.filter((x) => x.kader >= SCHWELLEN.hortKader);
  const hortKasse = t.filter(
    (x) => x.kader < SCHWELLEN.hortKader && x.kasse > 0 && x.kasse > SCHWELLEN.hortKasseVielfaches * med && x.kaufAusgaben < SCHWELLEN.hortKasseAusgabeAnteil * x.kasse,
  );
  const hatGehalt = t.length > 0 && t.every((x) => x.gehalt != null && x.einnahmen != null);
  const gehaltSumme = hatGehalt ? summe(t.map((x) => x.gehalt!)) : null;
  const einnahmenSumme = hatGehalt ? summe(t.map((x) => x.einnahmen!)) : null;
  const verl = e.verlaengerungen;
  const ausl = e.ausgelaufen;
  return {
    saison,
    liga,
    teams: t.length,
    wechselGesamt: e.wechselGesamt,
    zwischenTeams: e.zwischenTeams,
    freieKaeufe: e.freieKaeufe,
    vermittlerVerkaeufe: e.vermittlerVerkaeufe,
    verlaengerungen: verl,
    ausgelaufen: ausl,
    verlaengerungsQuote: verl != null && ausl != null && verl + ausl > 0 ? runde(verl / (verl + ausl)) : null,
    kaderMin: kader.length ? Math.min(...kader) : 0,
    kaderMittel: kader.length ? runde(summe(kader) / kader.length) : 0,
    kaderMax: kader.length ? Math.max(...kader) : 0,
    kaderAusserhalb13bis15: t.filter((x) => x.kader < SCHWELLEN.kaderZielMin || x.kader > SCHWELLEN.kaderZielMax).length,
    kasseMin: kasse.length ? runde(Math.min(...kasse), 1) : 0,
    kasseMedian: runde(med, 1),
    kasseMax: kasse.length ? runde(Math.max(...kasse), 1) : 0,
    kasseSumme: runde(summe(kasse), 1),
    notkredit: t.filter((x) => x.notkredit).length,
    hortenKader: hortKader.length,
    hortenKasse: hortKasse.length,
    hortenTeams: [...hortKader, ...hortKasse].map((x) => x.team),
    gehaltSumme: gehaltSumme == null ? null : runde(gehaltSumme, 1),
    einnahmenSumme: einnahmenSumme == null ? null : runde(einnahmenSumme, 1),
    gehaltZuEinnahmen: gehaltSumme != null && einnahmenSumme != null && einnahmenSumme > 0 ? runde(gehaltSumme / einnahmenSumme) : null,
  };
}

// ── Ampeln ───────────────────────────────────────────────────────────────────────────────────────

export type Ampel = "gruen" | "gelb" | "rot" | "grau";
export type Urteil = { ampel: Ampel; text: string };

export const AMPEL_PUNKT: Record<Ampel, string> = { gruen: "🟢", gelb: "🟡", rot: "🔴", grau: "⚪" };

export const BAND_TEXTE: Record<string, string> = {
  Kader: "Kader Ø 13 bis 15 und höchstens 10 % der Teams außerhalb = grün; Ø 12 bis 16 und höchstens 25 % außerhalb = gelb; sonst rot",
  Kaderentwicklung: "Kader Ø gegenüber der Vorsaison: höchstens 0,3 weniger = grün, bis 1,0 weniger = gelb, mehr Verlust = rot",
  Kasse: "Kasse-Median gegenüber der Vorsaison: höchstens 3 % weniger = grün, bis 10 % weniger = gelb, mehr Verlust = rot; Median unter 15 C ist höchstens gelb, unter 8 C rot",
  Notkredit: "Teams im Notkredit: höchstens 10 % = grün, bis 25 % = gelb, mehr = rot",
  Horten: "Teams mit Kader ab 16 oder Kasse über dem Doppelten des Medians bei Käufen unter 10 % der Kasse: höchstens 5 % der Teams = grün, bis 15 % = gelb, mehr = rot",
  Handel: "Wechsel je Team mindestens 3 und davon zwischen Teams mindestens 0,75 je Team = grün; Wechsel je Team mindestens 1,5 = gelb; sonst rot",
  "Gehalt÷Einnahmen": "Gehaltssumme durch Einnahmensumme: bis 1,0 = grün (die Einnahmen decken die Gehälter), bis 1,1 = gelb, darüber rot. Im Abbild sind die Einnahmen der Planungswert der KI (Sponsor-Vorab-Zusage, Tickets, Marketing, Medaillen, ohne Leistungsteil), die Zahl ist dort eher zu hoch",
};

function stufe(_wert: number, gruen: boolean, gelb: boolean): Ampel {
  return gruen ? "gruen" : gelb ? "gelb" : "rot";
}

/** Bewertet eine Zeile; `vorher` ist dieselbe Liga in der Vorsaison (für Verläufe), sonst `null`. */
export function bewerte(z: MonitorZeile, vorher: MonitorZeile | null): Record<string, Urteil> {
  const n = Math.max(1, z.teams);
  const aus: Record<string, Urteil> = {};

  const anteilAussen = z.kaderAusserhalb13bis15 / n;
  aus.Kader = {
    ampel: stufe(z.kaderMittel, z.kaderMittel >= 13 && z.kaderMittel <= 15 && anteilAussen <= 0.1, z.kaderMittel >= 12 && z.kaderMittel <= 16 && anteilAussen <= 0.25),
    text: `Ø ${z.kaderMittel.toFixed(1)} (${z.kaderMin} bis ${z.kaderMax}), ${z.kaderAusserhalb13bis15} von ${z.teams} außerhalb 13 bis 15`,
  };

  if (vorher) {
    const d = runde(z.kaderMittel - vorher.kaderMittel);
    aus.Kaderentwicklung = { ampel: stufe(d, d >= -0.3, d >= -1), text: `${d >= 0 ? "+" : ""}${d.toFixed(2)} gegenüber Vorsaison` };
  } else aus.Kaderentwicklung = { ampel: "grau", text: "keine Vorsaison" };

  let kasseAmpel: Ampel = "grau";
  let kasseText = `Median ${z.kasseMedian.toFixed(1)} C (${z.kasseMin.toFixed(1)} bis ${z.kasseMax.toFixed(1)})`;
  if (vorher && vorher.kasseMedian > 0) {
    const p = ((z.kasseMedian - vorher.kasseMedian) / vorher.kasseMedian) * 100;
    kasseAmpel = stufe(p, p >= -3, p >= -10);
    kasseText += `, ${p >= 0 ? "+" : ""}${p.toFixed(1)} % gegenüber Vorsaison`;
  } else if (!vorher) kasseAmpel = z.kasseMedian >= 15 ? "gruen" : z.kasseMedian >= 8 ? "gelb" : "rot";
  if (z.kasseMedian < 8) kasseAmpel = "rot";
  else if (z.kasseMedian < 15 && kasseAmpel === "gruen") kasseAmpel = "gelb";
  aus.Kasse = { ampel: kasseAmpel, text: kasseText };

  const nk = z.notkredit / n;
  aus.Notkredit = { ampel: stufe(nk, nk <= 0.1, nk <= 0.25), text: `${z.notkredit} von ${z.teams} Teams` };

  const horter = (z.hortenKader + z.hortenKasse) / n;
  aus.Horten = {
    ampel: stufe(horter, horter <= 0.05, horter <= 0.15),
    text: `${z.hortenKader} mit großem Kader, ${z.hortenKasse} mit gehortetem Geld${z.hortenTeams.length ? ` (${z.hortenTeams.slice(0, 6).join(", ")}${z.hortenTeams.length > 6 ? " …" : ""})` : ""}`,
  };

  if (z.wechselGesamt == null) aus.Handel = { ampel: "grau", text: "keine Zahl" };
  else {
    const je = z.wechselGesamt / n;
    const zw = (z.zwischenTeams ?? 0) / n;
    aus.Handel = { ampel: stufe(je, je >= 3 && zw >= 0.75, je >= 1.5), text: `${z.wechselGesamt} Wechsel (${je.toFixed(2)} je Team), davon ${z.zwischenTeams ?? "–"} zwischen Teams` };
  }

  aus["Gehalt÷Einnahmen"] =
    z.gehaltZuEinnahmen == null
      ? { ampel: "grau", text: "keine Zahl" }
      : { ampel: stufe(z.gehaltZuEinnahmen, z.gehaltZuEinnahmen <= 1, z.gehaltZuEinnahmen <= 1.1), text: z.gehaltZuEinnahmen.toFixed(2) };
  return aus;
}

export const BAND_NAMEN = Object.keys(BAND_TEXTE);

// ── Ausgabe als Markdown ─────────────────────────────────────────────────────────────────────────

const f = (x: number | null, d = 0) => (x == null ? "–" : x.toFixed(d));

export function markdownZeilen(zeilen: MonitorZeile[]): string {
  const m: string[] = [];
  m.push("| Saison | Liga | Teams | Wechsel | zw. Teams | Freie Käufe | Vermittler | Verlängert | Ausgelaufen | Quote | Kader min/Ø/max | außerh. 13–15 | Kasse min/Median/max | Notkredit | Horten (Kader/Kasse) | Gehalt÷Einn. |");
  m.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const z of zeilen) {
    m.push(
      `| ${z.saison} | ${z.liga} | ${z.teams} | ${f(z.wechselGesamt)} | ${f(z.zwischenTeams)} | ${f(z.freieKaeufe)} | ${f(z.vermittlerVerkaeufe)} | ${f(z.verlaengerungen)} | ${f(z.ausgelaufen)} | ${f(z.verlaengerungsQuote, 2)} | ${z.kaderMin}/${z.kaderMittel.toFixed(1)}/${z.kaderMax} | ${z.kaderAusserhalb13bis15} | ${z.kasseMin.toFixed(0)}/${z.kasseMedian.toFixed(0)}/${z.kasseMax.toFixed(0)} | ${z.notkredit} | ${z.hortenKader}/${z.hortenKasse} | ${f(z.gehaltZuEinnahmen, 2)} |`,
    );
  }
  return m.join("\n");
}

export function markdownAmpeln(zeilen: MonitorZeile[]): string {
  const m: string[] = [];
  m.push(`| Saison | Liga | ${BAND_NAMEN.join(" | ")} |`);
  m.push(`| --- | --- | ${BAND_NAMEN.map(() => "---").join(" | ")} |`);
  for (const z of zeilen) {
    const vorher = zeilen.find((x) => x.liga === z.liga && x.saison === z.saison - 1) ?? null;
    const u = bewerte(z, vorher);
    m.push(`| ${z.saison} | ${z.liga} | ${BAND_NAMEN.map((b) => AMPEL_PUNKT[u[b]!.ampel]).join(" | ")} |`);
  }
  return m.join("\n");
}

/** Detailtext je Band für die letzte Saison jeder Liga. */
export function markdownUrteile(zeilen: MonitorZeile[]): string {
  const m: string[] = [];
  const ligen = [...new Set(zeilen.map((z) => z.liga))];
  for (const liga of ligen) {
    const reihe = zeilen.filter((z) => z.liga === liga).sort((a, b) => a.saison - b.saison);
    const z = reihe[reihe.length - 1]!;
    const u = bewerte(z, reihe.length > 1 ? reihe[reihe.length - 2]! : null);
    m.push(`**Liga ${liga}, Saison ${z.saison}**`, "", ...BAND_NAMEN.map((b) => `- ${AMPEL_PUNKT[u[b]!.ampel]} ${b}: ${u[b]!.text}`), "");
  }
  return m.join("\n");
}

export function markdownBaender(): string {
  return BAND_NAMEN.map((b) => `- **${b}**: ${BAND_TEXTE[b]}`).join("\n");
}
